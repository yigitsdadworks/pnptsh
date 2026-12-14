import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getSharedPostgresPoolDriver } from '@panoptesh/db';
import { runElektraCutoverCliAsync } from '../index.js';

describe('Wave-2 Sprint 06 — Elektra Cutover CLI --pg-source verify flag propagation (Live PostgreSQL 17.11)', () => {
  let legacyJsonPath = '';
  let liveTenantId = '';

  beforeAll(async () => {
    const driver = getSharedPostgresPoolDriver();

    const tenantRes = await driver.query<{ tenant_id: string }>(
      `SELECT tenant_id::text AS tenant_id
         FROM public.physical_unit
        GROUP BY tenant_id
        ORDER BY COUNT(*) DESC
        LIMIT 1`,
    );
    expect(tenantRes.rows.length).toBeGreaterThan(0);
    liveTenantId = tenantRes.rows[0]!.tenant_id;

    // Query real live PostgreSQL 17.11 ledger & child pricing totals to build an external ElektraWeb export file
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
        LIMIT 7`,
    );

    expect(ledgerRes.rows.length).toBeGreaterThan(0);

    const childPricingRes = await driver.query<{
      business_date: string;
      child_pricing_total: string;
    }>(
      `SELECT COALESCE(elem->>'stayDate', TO_CHAR(rm.arrival_date, 'YYYY-MM-DD')) AS business_date,
              COALESCE(SUM(COALESCE((elem->>'childSurchargeTry')::numeric, 0)), 0)::numeric(18,2)::text AS child_pricing_total
         FROM public.reservation_master rm
         LEFT JOIN LATERAL jsonb_array_elements(
           CASE
             WHEN jsonb_typeof(rm.agreed_nightly_breakdown_jsonb) = 'array' THEN rm.agreed_nightly_breakdown_jsonb
             ELSE '[]'::jsonb
           END
         ) elem ON TRUE
        WHERE rm.child_count > 0
          AND rm.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT')
        GROUP BY 1`,
    );
    const childPricingByDate = new Map(
      childPricingRes.rows.map((r) => [r.business_date.slice(0, 10), r.child_pricing_total]),
    );

    const dailyTotals = ledgerRes.rows.map((r) => {
      const dateKey = r.business_date.slice(0, 10);
      return {
        businessDate: dateKey,
        legacyRoomRevenue: r.room_rev,
        legacyChildPricing: childPricingByDate.get(dateKey) ?? '0.00',
        legacyKdv: r.kdv_total,
        legacyKv: r.kv_total,
        legacyLogoGlDebit: r.gl_debit,
        legacyLogoGlCredit: r.gl_credit,
      };
    });

    legacyJsonPath = path.join(
      os.tmpdir(),
      `elektra-wave2-s06-legacy-${Date.now()}-${Math.random().toString(16).slice(2)}.json`,
    );
    fs.writeFileSync(legacyJsonPath, JSON.stringify({ dailyTotals }, null, 2), 'utf8');
  });

  afterAll(() => {
    if (legacyJsonPath && fs.existsSync(legacyJsonPath)) {
      fs.unlinkSync(legacyJsonPath);
    }
  });

  it('fails closed (exitCode = 1, NO_GO_ABORT) when --verify-* flags are omitted on --pg-source', async () => {
    const result = await runElektraCutoverCliAsync([
      '--pg-source',
      `--legacy-file=${legacyJsonPath}`,
      `--tenant-id=${liveTenantId}`,
      '--vkn-id=VKN-LIVE-TEST',
    ]);

    expect(result.exitCode).toBe(1);
    expect(result.summary['decision']).toBe('NO_GO_ABORT');
    expect(result.summary['isBetaCutoverUnlocked']).toBe(true);
  });

  it('fails closed (exitCode = 1, NO_GO_ABORT) when any single --verify-* flag is missing or false', async () => {
    const missingOne = await runElektraCutoverCliAsync([
      '--pg-source',
      `--legacy-file=${legacyJsonPath}`,
      `--tenant-id=${liveTenantId}`,
      '--vkn-id=VKN-LIVE-TEST',
      '--verify-otb',
      '--verify-kale',
      '--verify-gmp3',
    ]);
    expect(missingOne.exitCode).toBe(1);
    expect(missingOne.summary['decision']).toBe('NO_GO_ABORT');

    const explicitFalse = await runElektraCutoverCliAsync([
      '--pg-source',
      `--legacy-file=${legacyJsonPath}`,
      `--tenant-id=${liveTenantId}`,
      '--vkn-id=VKN-LIVE-TEST',
      '--verify-otb',
      '--verify-kale',
      '--verify-gmp3=false',
      '--verify-logo-kbs',
    ]);
    expect(explicitFalse.exitCode).toBe(1);
    expect(explicitFalse.summary['decision']).toBe('NO_GO_ABORT');
  });

  it('exits 0 (GO) when all 4 --verify-* flags and matching live PostgreSQL parity data are supplied', async () => {
    const result = await runElektraCutoverCliAsync([
      '--pg-source',
      `--legacy-file=${legacyJsonPath}`,
      `--tenant-id=${liveTenantId}`,
      '--vkn-id=VKN-LIVE-TEST',
      '--verify-otb',
      '--verify-kale',
      '--verify-gmp3',
      '--verify-logo-kbs',
    ]);

    expect(result.exitCode).toBe(0);
    expect(result.summary['decision']).toBe('GO');
    expect(result.summary['isBetaCutoverUnlocked']).toBe(true);
    expect(typeof result.summary['persistedAuditJournalId']).toBe('string');
  });
});
