import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  LivePostgresWriteThroughAdapter,
  PostgresPoolSqlDriver,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');

describe('Wave-14 Sprint 01 — Opus Audit-11 P0-1..P0-5 (Cayma Immutability, Night Audit Guards, Shadow Write-Through & KBS)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantId = crypto.randomUUID();
  const suf = tenantId.slice(0, 8);
  const startDate = '2026-12-14';
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const profileId = crypto.randomUUID();

  beforeAll(async () => {
    if (!process.env['PANOPTES_PII_BLIND_INDEX_KEY']) {
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
        'wave7-gate-test-key-not-a-secret-000000000000';
    }

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W14S1_${suf}`, `Wave14 Sprint01 Resort ${suf}`, startDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave14 Operator AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `84${String(crypto.randomInt(10_000_000, 99_999_999))}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave14 Block', 'HOTEL_WING')`,
        [blockId, tenantId, `BW14_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite W14', 3, 2)`,
        [categoryId, tenantId, `CW14_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES ($1::uuid, $2::uuid, '1401', $3::uuid, 1, 'SEC-14', $4::uuid, 'VACANT', 'INSPECTED')`,
        [unitId, tenantId, blockId, categoryId],
      );
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, citizenship_country, first_name, last_name, tckn_or_passport, gender, birth_date)
         VALUES ($1::uuid, $2::uuid, 'TR', 'Wave14', 'Buyer', '10000000146', 'E', '1988-05-10')`,
        [profileId, tenantId],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule
           (tenant_id, tax_type_code, rate_percent, effective_from, effective_to)
         VALUES
           ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2026-01-01'::date, NULL),
           ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2026-01-01'::date, NULL)`,
        [tenantId],
      );
    });
  });

  afterAll(async () => {
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(`DELETE FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.night_audit_run_log WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.folio_window WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.statutory_tax_rate_schedule WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.golden_profile WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.physical_unit WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.unit_category WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.campus_building_block WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantId]);
    });
    await driver.close();
  });

  // ---------------------------------------------------------------------------
  // P0-1: Cayma Immutability Trigger + Shadow Write-Through Hardening
  // ---------------------------------------------------------------------------
  it('P0-1: DB trigger rejects transitioning timeshare_deed_contract out of CAYMA_RESCINDED (P0001 TKHK6502_CONTRACT_RESCINDED_IMMUTABLE)', async () => {
    const contractId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
           tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id, construction_permit_ok,
           contract_currency, total_contract_price, signed_at, handwritten_ack_verified,
           cooling_off_ends_at, estate_escrow_hold, contract_status, signing_date
         ) VALUES (
           $1::uuid, $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum,
           $5::uuid, 1, 15, 1, 24, 1, 24000, $6::uuid, true,
           'TRY', 350000.00, NOW(), true, NOW() + interval '14 days', true, 'ACTIVE', $7::date
         )`,
        [contractId, tenantId, vknId, `W14-CAYMA-${suf}`, unitId, profileId, startDate],
      );

      // Valid transition: ACTIVE -> CAYMA_RESCINDED
      await client.query(
        `UPDATE public.timeshare_deed_contract
            SET contract_status = 'CAYMA_RESCINDED'
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantId, contractId],
      );

      // Forbidden resurrection: CAYMA_RESCINDED -> ACTIVE MUST raise P0001 TKHK6502_CONTRACT_RESCINDED_IMMUTABLE
      let errCode = '';
      let errMsg = '';
      try {
        await client.query(`SAVEPOINT sp_cayma_resurrect`);
        await client.query(
          `UPDATE public.timeshare_deed_contract
              SET contract_status = 'ACTIVE'
            WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
          [tenantId, contractId],
        );
        await client.query(`RELEASE SAVEPOINT sp_cayma_resurrect`);
      } catch (err: unknown) {
        const pgErr = err as { code?: string; message?: string };
        errCode = String(pgErr.code ?? '');
        errMsg = String(pgErr.message ?? '');
        await client.query(`ROLLBACK TO SAVEPOINT sp_cayma_resurrect`);
      }

      expect(errCode).toBe('P0001');
      expect(errMsg).toContain('TKHK6502_CONTRACT_RESCINDED_IMMUTABLE');

      // Verify status remained CAYMA_RESCINDED
      const verifyRes = await client.query<{ contract_status: string }>(
        `SELECT contract_status FROM public.timeshare_deed_contract WHERE ts_contract_id = $1::uuid`,
        [contractId],
      );
      expect(verifyRes.rows[0]?.contract_status).toBe('CAYMA_RESCINDED');
    });
  });

  it('P0-1: http-rpc-gateway defaults autoWriteThroughPostgres to false and has zero blind post-mutation flush calls', () => {
    const gwPath = path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts');
    const gwSrc = fs.readFileSync(gwPath, 'utf8');

    // autoWriteThroughPostgres defaults to false when env var is unset
    expect(gwSrc).toMatch(
      /this\.autoWriteThroughPostgres\s*=\s*options\?\.autoWriteThroughPostgres !== undefined\s*\?\s*Boolean\(options\.autoWriteThroughPostgres\)\s*:\s*process\.env\['PANOPTESH_AUTO_PG_WRITE_THROUGH'\] === 'true';/,
    );

    // Zero blind post-mutation flushTenantWriteThroughSafelyAsync invocations remain
    const flushInvocations = gwSrc.match(/await\s+this\.flushTenantWriteThroughSafelyAsync\s*\(/g) ?? [];
    expect(flushInvocations.length).toBe(0);
    expect(gwSrc).not.toContain('this.scheduleAsyncTenantWriteThrough(');
  });

  it('P0-1: write-through adapter never strips minus signs from negative amounts and never fabricates 240000.00 contract price', async () => {
    const adapterPath = path.join(REPO_ROOT, 'packages/db/src/live-postgres-write-through-adapter.ts');
    const adapterSrc = fs.readFileSync(adapterPath, 'utf8');
    expect(adapterSrc).not.toContain("'240000.00'");

    const negLineId = `NEG-REFUND-${suf}`;
    const noPriceContractNo = `NOPRICE-${suf}`;
    const writeThrough = new LivePostgresWriteThroughAdapter(driver);

    await writeThrough.persistTenantSnapshotToPostgresAsync({
      tenantId,
      vknId,
      businessDate: startDate,
      revision: 1,
      lastMutationProcedure: 'wave14.sprint01.test',
      savedAtIso: new Date().toISOString(),
      units: [{ unitNumber: '1401', unitId }],
      folios: [
        {
          folioId: `FOL-NEG-${suf}`,
          windowNumber: 1,
          lines: [
            {
              lineId: negLineId,
              grossAmountTry: '-500.00',
              trxCode: 'REFUND',
              businessDate: startDate,
            },
          ],
        },
      ],
      devremulkContracts: [
        {
          contractNo: noPriceContractNo,
          unitNumber: '1401',
          contractStatus: 'ACTIVE',
          // deliberately omit totalContractPrice / priceTry
        },
      ],
    });

    await driver.withTenantTransaction(tenantId, async (client) => {
      const ledgerRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid AND trx_code = 'REFUND'`,
        [tenantId],
      );
      expect(ledgerRes.rows[0]?.cnt).toBe(0);

      const tsRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid AND contract_no = $2`,
        [tenantId, noPriceContractNo],
      );
      expect(tsRes.rows[0]?.cnt).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // P0-2: Router State Synchronizer Night-Audit & No-Show Fabrication Purged
  // ---------------------------------------------------------------------------
  it('P0-2: router-state-synchronizer.ts has zero 4500.00 night-audit or 4200.00 no-show fabrication', () => {
    const syncPath = path.join(REPO_ROOT, 'apps/edge-api-server/src/state/router-state-synchronizer.ts');
    const syncSrc = fs.readFileSync(syncPath, 'utf8');
    const naStart = syncSrc.indexOf("case 'nightAudit':");
    const naEnd = syncSrc.indexOf("case 'rmsRateGrid':", naStart);
    expect(naStart).toBeGreaterThan(-1);
    expect(naEnd).toBeGreaterThan(naStart);
    const nightAuditSection = syncSrc.slice(naStart, naEnd);
    expect(nightAuditSection).not.toContain("'4500.00'");
    expect(nightAuditSection).not.toContain("'4200.00'");
    expect(nightAuditSection).not.toContain('[7500, 1429, 1071]');
    expect(nightAuditSection).not.toContain('Law 7194 2% Konaklama Vergisi + 10% KDV');
    expect(nightAuditSection).not.toContain('RM-NIGHTLY');
    expect(nightAuditSection).not.toContain('TAX-KV-KDV');
  });

  // ---------------------------------------------------------------------------
  // P0-3: Night Audit Date-Match Trigger, Unique Index, and Duplicate UTC Path Removed
  // ---------------------------------------------------------------------------
  it('P0-3: night_audit_run_log rejects wrong-date insert (P0001 NIGHT_AUDIT_DATE_MISMATCH) and duplicate-date insert (23505)', async () => {
    await driver.withTenantTransaction(tenantId, async (client) => {
      // 1. Wrong date (e.g. UTC tomorrow '2026-12-15' while campus current_business_date is '2026-12-14') -> P0001 NIGHT_AUDIT_DATE_MISMATCH
      let mismatchCode = '';
      let mismatchMsg = '';
      try {
        await client.query(`SAVEPOINT sp_na_mismatch`);
        await client.query(
          `INSERT INTO public.night_audit_run_log (
             tenant_id, business_date_closed, cutoff_partition_ts,
             guest_ledger_balance, city_ledger_balance, deposit_ledger_balance
           ) VALUES ($1::uuid, '2026-12-15'::date, NOW(), 0.00, 0.00, 0.00)`,
          [tenantId],
        );
        await client.query(`RELEASE SAVEPOINT sp_na_mismatch`);
      } catch (err: unknown) {
        const pgErr = err as { code?: string; message?: string };
        mismatchCode = String(pgErr.code ?? '');
        mismatchMsg = String(pgErr.message ?? '');
        await client.query(`ROLLBACK TO SAVEPOINT sp_na_mismatch`);
      }
      expect(mismatchCode).toBe('P0001');
      expect(mismatchMsg).toContain('NIGHT_AUDIT_DATE_MISMATCH');

      // 2. Matching date ('2026-12-14') succeeds inside savepoint, then duplicate same date raises 23505
      await client.query(`SAVEPOINT sp_na_dup_test`);
      await client.query(
        `INSERT INTO public.night_audit_run_log (
           tenant_id, business_date_closed, cutoff_partition_ts,
           guest_ledger_balance, city_ledger_balance, deposit_ledger_balance
         ) VALUES ($1::uuid, $2::date, NOW(), 0.00, 0.00, 0.00)`,
        [tenantId, startDate],
      );

      let dupCode = '';
      try {
        await client.query(`SAVEPOINT sp_na_dup_second`);
        await client.query(
          `INSERT INTO public.night_audit_run_log (
             tenant_id, business_date_closed, cutoff_partition_ts,
             guest_ledger_balance, city_ledger_balance, deposit_ledger_balance
           ) VALUES ($1::uuid, $2::date, NOW(), 0.00, 0.00, 0.00)`,
          [tenantId, startDate],
        );
        await client.query(`RELEASE SAVEPOINT sp_na_dup_second`);
      } catch (err: unknown) {
        const pgErr = err as { code?: string };
        dupCode = String(pgErr.code ?? '');
        await client.query(`ROLLBACK TO SAVEPOINT sp_na_dup_second`);
      }
      expect(dupCode).toBe('23505');
      await client.query(`ROLLBACK TO SAVEPOINT sp_na_dup_test`);
    });

    // 3. Authoritative Postgres rollover succeeds cleanly and advances current_business_date from 2026-12-14 -> 2026-12-15
    const rollover = await folioRepo.executeNightAuditRollover(tenantId);
    expect(rollover.closedBusinessDate).toBe('2026-12-14');
    expect(rollover.nextBusinessDate).toBe('2026-12-15');

    // 4. Verify duplicate UTC nightAudit.* case was removed from http-rpc-gateway.ts
    const gwPath = path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts');
    const gwSrc = fs.readFileSync(gwPath, 'utf8');
    expect(gwSrc).not.toContain("case 'nightAudit.executeNightAuditRollover':");
    expect(gwSrc).not.toContain("case 'nightAudit.executeRollover':");
  });

  // ---------------------------------------------------------------------------
  // P0-4: Per-Connector Credential Gating & Inline KBS Dispatch on Gateway Check-In
  // ---------------------------------------------------------------------------
  it('P0-4: Gateway outbox dispatch gates each connector independently (missing IYS/UETDS does not 503 KBS/Logo) and front-desk check-in triggers inline KBS dispatch', () => {
    const gwPath = path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts');
    const gwSrc = fs.readFileSync(gwPath, 'utf8');

    // All-or-nothing requiredWanEnvVars gate is gone; independent connector checks are in place
    expect(gwSrc).not.toContain('const requiredWanEnvVars = [');
    expect(gwSrc).toContain('const kbsConfigured = missingKbs.length === 0;');
    expect(gwSrc).toContain('const logoConfigured = missingLogo.length === 0;');
    expect(gwSrc).toContain('if (!anyConnectorConfigured)');

    // Gateway front-desk check-in invokes inline dispatchCriticalStatutoryOutboxIfConfigured
    const handlersPath = path.join(REPO_ROOT, 'apps/edge-api-server/src/routers/domain-router-handlers.ts');
    const handlersSrc = fs.readFileSync(handlersPath, 'utf8');
    expect(handlersSrc).toContain('dispatchCriticalStatutoryOutboxIfConfigured(pgTenantUuid');
  });

  // ---------------------------------------------------------------------------
  // P0-5: Zero Fabricated KBS Dispatched Defaults in Production Source
  // ---------------------------------------------------------------------------
  it('P0-5: Zero fabricated DISPATCHED_EGM / DISPATCHED_JANDARMA / EGM_POLIS_AND_JANDARMA_KBS_SYNCED defaults remain in production source', () => {
    let matches = '';
    try {
      matches = execFileSync(
        'grep',
        [
          '-rnE',
          'DISPATCHED_EGM|DISPATCHED_JANDARMA|EGM_POLIS_AND_JANDARMA_KBS_SYNCED',
          'packages',
          'apps',
          '--exclude-dir=__tests__',
          '--exclude-dir=dist',
          '--exclude-dir=node_modules',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );
    } catch (err: unknown) {
      const execErr = err as { status?: number; stdout?: string };
      // grep exits with status 1 when zero matches found
      if (execErr.status !== 1) {
        throw err;
      }
      matches = String(execErr.stdout ?? '');
    }
    expect(matches.trim()).toBe('');
  });
});
