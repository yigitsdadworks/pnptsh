import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getSharedPostgresPoolDriver } from '../index.js';
import {
  ELEKTRA_OPENING_BALANCE_TRX_CODE,
  importElektraOpeningBalancesAsync,
  runElektraCutoverCliAsync,
  type ElektraOpeningBalanceImportReport,
  type ElektraOpeningBalanceRecord,
} from '../../../../tools/elektra-cutover-cli/src/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

describe('Wave-16 Sprint 05 — Elektra Opening-Balance Cutover, Frozen Base Migrations & CUTOVER-09 (Live PostgreSQL 17.11)', () => {
  const driver = getSharedPostgresPoolDriver();
  const tenantId = randomUUID();
  const hotelVknId = randomUUID();
  const hoaVknId = randomUUID();
  const hotelWindowId = randomUUID();
  const hoaWindowId = randomUUID();
  const cutoverDate = '2026-06-01';
  const tempFiles: string[] = [];

  const writeTempJson = (prefix: string, payload: unknown): string => {
    const filePath = path.join(
      os.tmpdir(),
      `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}.json`,
    );
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
    tempFiles.push(filePath);
    return filePath;
  };

  beforeAll(async () => {
    const suffix = tenantId.slice(0, 8);
    await driver.query(
      `INSERT INTO public.resort_tenant_campus (
         tenant_id, campus_code, campus_name, default_currency, timezone, current_business_date
       ) VALUES ($1::uuid, $2, 'Wave16 Sprint05 Cutover Resort A.S.', 'TRY', 'Europe/Istanbul', '2026-06-02'::date)`,
      [tenantId, `W16S05-${suffix}`],
    );

    await driver.withTenantTransaction(tenantId, async (tx) => {
      await tx.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name,
           entity_role, logo_company_nr, logo_period_nr
         ) VALUES
         ($1::uuid, $3::uuid, $4, 'Wave16 Hotel Operator A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1),
         ($2::uuid, $3::uuid, $5, 'Wave16 Devremulk HOA', 'Bolu VD', 'TIMESHARE_HOA', 2, 1)`,
        [
          hotelVknId,
          hoaVknId,
          tenantId,
          `91${suffix.replace(/[^0-9]/g, '1').padEnd(8, '1').slice(0, 8)}`,
          `92${suffix.replace(/[^0-9]/g, '2').padEnd(8, '2').slice(0, 8)}`,
        ],
      );

      await tx.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number,
           window_purpose, seller_vkn_id, window_status
         ) VALUES
         ($1::uuid, $3::uuid, NULL, 1, 'ACCOMMODATION', $4::uuid, 'OPEN'),
         ($2::uuid, $3::uuid, NULL, 2, 'HOA', $5::uuid, 'OPEN')`,
        [hotelWindowId, hoaWindowId, tenantId, hotelVknId, hoaVknId],
      );
    });
  });

  afterAll(async () => {
    for (const f of tempFiles) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  });

  const buildSampleOpeningBalances = (): ElektraOpeningBalanceRecord[] => [
    {
      sourceRecordId: 'FOL-INHOUSE-DEBIT-001',
      category: 'IN_HOUSE_FOLIO',
      amountTry: '4250.50',
      balanceSide: 'DEBIT',
      sellerVknId: hotelVknId,
      folioWindowId: hotelWindowId,
      description: 'In-house guest folio debit carry-forward',
    },
    {
      sourceRecordId: 'FOL-INHOUSE-CREDIT-002',
      category: 'IN_HOUSE_FOLIO',
      amountTry: '-750.25',
      sellerVknId: hotelVknId,
      folioWindowId: hotelWindowId,
      description: 'In-house guest folio credit balance carry-forward',
    },
    {
      sourceRecordId: 'DEP-ADVANCE-003',
      category: 'ADVANCE_DEPOSIT',
      amountTry: '3000.00',
      sellerVknId: hotelVknId,
      folioWindowId: hotelWindowId,
      description: 'Advance deposit liability carry-forward',
    },
    {
      sourceRecordId: 'CL-AGENCY-004',
      category: 'CITY_LEDGER',
      amountTry: '12500.00',
      sellerVknId: hotelVknId,
      folioWindowId: hotelWindowId,
      description: 'City-ledger agency receivable carry-forward',
    },
    {
      sourceRecordId: 'SENET-DM-005',
      category: 'DEVREMULK_SENET',
      amountTry: '18000.00',
      sellerVknId: hoaVknId,
      folioWindowId: hoaWindowId,
      description: 'Devremulk promissory senet opening balance',
    },
  ];

  it('O-P0-3: --dry-run executes inside a rolled-back transaction with 0.00 TRY per-VKN variance and persists 0 rows', async () => {
    const obFile = writeTempJson('w16-s05-ob-dry', {
      records: buildSampleOpeningBalances(),
      expectedElektraTotalsByVkn: {
        [hotelVknId]: '20500.75',
        [hoaVknId]: '18000.00',
      },
    });

    const cliResult = await runElektraCutoverCliAsync([
      `--opening-balances-file=${obFile}`,
      `--tenant-id=${tenantId}`,
      `--cutover-date=${cutoverDate}`,
      '--dry-run',
    ]);

    expect(cliResult.exitCode).toBe(0);
    expect(cliResult.summary['mode']).toBe('ELEKTRA_OPENING_BALANCES_DRY_RUN');

    const report = cliResult.summary['openingBalancesReport'] as ElektraOpeningBalanceImportReport;
    expect(report.dryRun).toBe(true);
    expect(report.rolledBack).toBe(true);
    expect(report.reconciliationPassed).toBe(true);
    expect(report.totalVarianceTry).toBe('0.00');
    expect(report.totalElektraTry).toBe('38500.75');
    expect(report.totalPgDebitTry).toBe('38500.75');
    expect(report.totalPgCreditTry).toBe('38500.75');
    expect(report.perVknReconciliation).toHaveLength(2);

    const hotelRec = report.perVknReconciliation.find((v) => v.sellerVknId === hotelVknId);
    const hoaRec = report.perVknReconciliation.find((v) => v.sellerVknId === hoaVknId);
    expect(hotelRec?.varianceTry).toBe('0.00');
    expect(hotelRec?.elektraTotalTry).toBe('20500.75');
    expect(hotelRec?.pgDebitTotalTry).toBe('20500.75');
    expect(hotelRec?.pgCreditTotalTry).toBe('20500.75');
    expect(hoaRec?.varianceTry).toBe('0.00');
    expect(hoaRec?.elektraTotalTry).toBe('18000.00');

    // Verify rollback left 0 rows in PostgreSQL
    const countRes = await driver.withTenantTransaction(tenantId, async (tx) =>
      tx.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`,
        [tenantId],
      ),
    );
    expect(countRes.rows[0]?.cnt).toBe(0);
  });

  it('O-P0-3: commits balanced double-entry opening journals per VKN across all 4 categories and is idempotent on re-run', async () => {
    const obFile = writeTempJson('w16-s05-ob-live', {
      records: buildSampleOpeningBalances(),
      expectedElektraTotalsByVkn: {
        [hotelVknId]: '20500.75',
        [hoaVknId]: '18000.00',
      },
    });

    // First run: live commit
    const run1 = await runElektraCutoverCliAsync([
      `--opening-balances-file=${obFile}`,
      `--tenant-id=${tenantId}`,
      `--cutover-date=${cutoverDate}`,
    ]);
    expect(run1.exitCode).toBe(0);
    expect(run1.summary['mode']).toBe('ELEKTRA_OPENING_BALANCES_IMPORTED');
    const report1 = run1.summary['openingBalancesReport'] as ElektraOpeningBalanceImportReport;
    expect(report1.rolledBack).toBe(false);
    expect(report1.reconciliationPassed).toBe(true);
    expect(report1.recordsImported).toBe(5);
    expect(report1.ledgerRowsInserted).toBe(10);
    expect(report1.totalVarianceTry).toBe('0.00');

    // Verify exact GL account pairs & reference_no keys in live PostgreSQL
    const entriesRes = await driver.withTenantTransaction(tenantId, async (tx) =>
      tx.query<{
        reference_no: string;
        entry_direction: string;
        logo_gl_account_code: string;
        gross_amount_try: string;
        trx_code: string;
        business_date: string;
        seller_vkn_id: string;
      }>(
        `SELECT reference_no,
                TRIM(entry_direction) AS entry_direction,
                logo_gl_account_code,
                gross_amount_try::numeric(18,2)::text AS gross_amount_try,
                trx_code,
                business_date::text AS business_date,
                seller_vkn_id::text AS seller_vkn_id
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
          ORDER BY reference_no, entry_direction`,
        [tenantId],
      ),
    );
    expect(entriesRes.rows).toHaveLength(10);
    for (const row of entriesRes.rows) {
      expect(row.trx_code).toBe(ELEKTRA_OPENING_BALANCE_TRX_CODE);
      expect(row.business_date.slice(0, 10)).toBe(cutoverDate);
    }

    const findPair = (sourceId: string) => {
      const ref = `elektra_ob:${sourceId}`;
      const dr = entriesRes.rows.find((r) => r.reference_no === ref && r.entry_direction === 'D');
      const cr = entriesRes.rows.find((r) => r.reference_no === ref && r.entry_direction === 'C');
      return { dr, cr };
    };

    // 1a. In-house folio debit: DR 120.01.001 / CR 399.99.001
    const inHouseDr = findPair('FOL-INHOUSE-DEBIT-001');
    expect(inHouseDr.dr?.logo_gl_account_code).toBe('120.01.001');
    expect(inHouseDr.cr?.logo_gl_account_code).toBe('399.99.001');
    expect(inHouseDr.dr?.gross_amount_try).toBe('4250.50');

    // 1b. In-house folio credit (reversed): DR 399.99.001 / CR 120.01.001
    const inHouseCr = findPair('FOL-INHOUSE-CREDIT-002');
    expect(inHouseCr.dr?.logo_gl_account_code).toBe('399.99.001');
    expect(inHouseCr.cr?.logo_gl_account_code).toBe('120.01.001');
    expect(inHouseCr.dr?.gross_amount_try).toBe('750.25');

    // 2. Advance deposit: DR 399.99.001 / CR 340.01.001
    const dep = findPair('DEP-ADVANCE-003');
    expect(dep.dr?.logo_gl_account_code).toBe('399.99.001');
    expect(dep.cr?.logo_gl_account_code).toBe('340.01.001');
    expect(dep.dr?.gross_amount_try).toBe('3000.00');

    // 3. City ledger: DR 120.02.001 / CR 399.99.001
    const cl = findPair('CL-AGENCY-004');
    expect(cl.dr?.logo_gl_account_code).toBe('120.02.001');
    expect(cl.cr?.logo_gl_account_code).toBe('399.99.001');
    expect(cl.dr?.gross_amount_try).toBe('12500.00');

    // 4. Devremulk senet: DR 121.01.001 / CR 399.99.001
    const senet = findPair('SENET-DM-005');
    expect(senet.dr?.logo_gl_account_code).toBe('121.01.001');
    expect(senet.cr?.logo_gl_account_code).toBe('399.99.001');
    expect(senet.dr?.seller_vkn_id).toBe(hoaVknId);
    expect(senet.dr?.gross_amount_try).toBe('18000.00');

    // Second run: idempotent re-run inserts 0 duplicate rows and still passes 0.00 TRY variance
    const run2 = await runElektraCutoverCliAsync([
      `--opening-balances-file=${obFile}`,
      `--tenant-id=${tenantId}`,
      `--cutover-date=${cutoverDate}`,
    ]);
    expect(run2.exitCode).toBe(0);
    const report2 = run2.summary['openingBalancesReport'] as ElektraOpeningBalanceImportReport;
    expect(report2.recordsImported).toBe(0);
    expect(report2.recordsSkippedIdempotent).toBe(5);
    expect(report2.ledgerRowsInserted).toBe(0);
    expect(report2.reconciliationPassed).toBe(true);
    expect(report2.totalVarianceTry).toBe('0.00');
  });

  it('O-P0-3: fails closed (exitCode=1, rolled back) on non-zero Elektra variance and rejects cutoverDate >= first Night Audit', async () => {
    const badVarianceFile = writeTempJson('w16-s05-ob-mismatch', {
      records: [
        {
          sourceRecordId: 'FOL-MISMATCH-999',
          category: 'IN_HOUSE_FOLIO',
          amountTry: '1000.00',
          sellerVknId: hotelVknId,
          folioWindowId: hotelWindowId,
        },
      ],
      expectedElektraTotalsByVkn: {
        [hotelVknId]: '1000.01',
      },
    });

    const mismatchRes = await runElektraCutoverCliAsync([
      `--opening-balances-file=${badVarianceFile}`,
      `--tenant-id=${tenantId}`,
      `--cutover-date=${cutoverDate}`,
    ]);
    expect(mismatchRes.exitCode).toBe(1);
    const mismatchReport = mismatchRes.summary[
      'openingBalancesReport'
    ] as ElektraOpeningBalanceImportReport;
    expect(mismatchReport.reconciliationPassed).toBe(false);
    expect(mismatchReport.rolledBack).toBe(true);
    expect(mismatchReport.totalVarianceTry).not.toBe('0.00');

    // Verify mismatched record was rolled back and NOT committed
    const checkMismatch = await driver.withTenantTransaction(tenantId, async (tx) =>
      tx.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid AND reference_no = 'elektra_ob:FOL-MISMATCH-999'`,
        [tenantId],
      ),
    );
    expect(checkMismatch.rows[0]?.cnt).toBe(0);

    // Insert a closed Night Audit on 2026-06-02 and verify cutoverDate >= 2026-06-02 is rejected
    await driver.withTenantTransaction(tenantId, async (tx) => {
      await tx.query(
        `INSERT INTO public.night_audit_run_log (
           audit_run_id, tenant_id, business_date_closed, cutoff_partition_ts,
           guest_ledger_balance, city_ledger_balance, deposit_ledger_balance, logo_mahsup_pushed
         ) VALUES (
           gen_random_uuid(), $1::uuid, '2026-06-02'::date, NOW(), 0, 0, 0, FALSE
         )`,
        [tenantId],
      );
    });

    await expect(
      importElektraOpeningBalancesAsync(driver, {
        tenantId,
        cutoverDate: '2026-06-02',
        records: [
          {
            sourceRecordId: 'FOL-AFTER-AUDIT-001',
            category: 'IN_HOUSE_FOLIO',
            amountTry: '100.00',
            sellerVknId: hotelVknId,
            folioWindowId: hotelWindowId,
          },
        ],
      }),
    ).rejects.toThrow(/ELEKTRA_CUTOVER_DATE_NOT_PRIOR_TO_NIGHT_AUDIT/);
  });

  it('O-P1-8: steps 001-004 load strictly from static packages/db/sql/base/*.sql and match live PG SHA-256 checksums byte-for-byte', async () => {
    const migrateMod = await import('../../../../scripts/migrate-prod-db.mjs');
    const plan = migrateMod.buildForwardOnlyMigrationPlan();
    expect(plan.length).toBeGreaterThanOrEqual(53);

    const expectedBaseFiles = [
      '001_extensions.sql',
      '002_canonical_base_tables.sql',
      '003_prisma_indexes.sql',
      '004_canonical_constraints_rls.sql',
    ];
    for (let i = 0; i < expectedBaseFiles.length; i += 1) {
      const filePath = path.join(REPO_ROOT, 'packages/db/sql/base', expectedBaseFiles[i]!);
      expect(fs.existsSync(filePath)).toBe(true);
      const staticContent = fs.readFileSync(filePath, 'utf8');
      expect(staticContent.length).toBeGreaterThan(0);
      expect(plan[i]!.statements).toEqual([staticContent]);
    }

    const migrateScriptText = fs.readFileSync(
      path.join(REPO_ROOT, 'scripts/migrate-prod-db.mjs'),
      'utf8',
    );
    expect(migrateScriptText).not.toMatch(/buildEnumsDdlFromPrismaSchema/);
    expect(migrateScriptText).not.toMatch(/buildBaseTablesDdlFromPrismaSchema/);
    expect(migrateScriptText).not.toMatch(/buildIndexesAndForeignKeysDdlFromPrismaSchema/);
    expect(migrateScriptText).not.toMatch(/buildCanonicalConstraintsSql/);

    const checkResult = await migrateMod.runProdMigration({ checkOnly: true, driver });
    expect(checkResult.ok).toBe(true);
    expect(checkResult.checksumMismatches).toEqual([]);
    expect(checkResult.missingMigrations).toEqual([]);
  });

  it('O-P2-9: CUTOVER-09 forward migration lint passes on 047..050 + frozen 001-004 and blocks destructive/unsafe SQL', async () => {
    const lintMod = await import('../../../../scripts/lint-forward-migrations.mjs');

    const liveLint = lintMod.runForwardMigrationLintGate(REPO_ROOT, { minMigrationNumber: 47 });
    expect(liveLint.passed).toBe(true);
    expect(liveLint.violations).toEqual([]);
    expect(liveLint.scannedFiles.some((f: string) => f.startsWith('047_'))).toBe(true);
    expect(liveLint.scannedFiles.some((f: string) => f.startsWith('050_'))).toBe(true);

    // Must block unbounded DELETE FROM on ledger/audit/night-audit tables
    const deleteViolations = lintMod.lintForwardMigrationSql(
      '051_bad_delete.sql',
      `DELETE FROM public.folio_ledger_entry;\nDELETE FROM public.night_audit_run_log WHERE TRUE;`,
    );
    expect(deleteViolations.length).toBe(2);

    // Must block arbitrary SELECT ... FROM public.legal_entity_vkn ... LIMIT 1 without entity_role & ORDER BY
    const vknViolations = lintMod.lintForwardMigrationSql(
      '051_bad_vkn.sql',
      `SELECT vkn_id FROM public.legal_entity_vkn WHERE tenant_id = '00000000-0000-0000-0000-000000000000' LIMIT 1;`,
    );
    expect(vknViolations.length).toBe(1);

    // Must allow deterministic entity_role + ORDER BY query
    const goodVknViolations = lintMod.lintForwardMigrationSql(
      '051_good_vkn.sql',
      `SELECT vkn_id FROM public.legal_entity_vkn WHERE tenant_id = $1 AND entity_role = 'HOTEL_OPERATOR' ORDER BY created_at ASC LIMIT 1;`,
    );
    expect(goodVknViolations).toEqual([]);

    // Must block dynamic Prisma generation inside steps 001-004
    const dynamicBaseViolations = lintMod.lintFrozenBaseMigrations(REPO_ROOT, {
      migrateScriptContent: `import { buildEnumsDdlFromPrismaSchema } from './rebuild-test-db.mjs';`,
    });
    expect(dynamicBaseViolations.length).toBeGreaterThan(0);
  });
});
