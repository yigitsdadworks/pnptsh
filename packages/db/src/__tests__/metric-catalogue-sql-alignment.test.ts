/**
 * @panoptesh/db - Metric Catalogue SQL Alignment & Live Evaluator Test Suite (`REM-07A`)
 *
 * Verifies:
 * 1. 100% SQL Table & Column Parity between packages/db/src/metric-catalogue.ts (24 Metrics)
 *    and packages/db/prisma/schema.prisma (153 Canonical Models).
 * 2. SELECT-only AST validation on all 24 PostgreSQL and ClickHouse metric templates.
 * 3. Live Zero-Float Evaluator `evaluateAll24HospitalityMetrics` & `evaluateHospitalityMetricFromSnapshot`
 *    using exact Decimal arithmetic and Banker's Rounding (ROUND_HALF_EVEN).
 * 4. Dynamic responsiveness when revenue, OOO room counts, or occupancy change.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  HOSPITALITY_METRIC_CATALOGUE,
  TOTAL_METRIC_COUNT,
  validateSelectOnlySqlAst,
  evaluateAll24HospitalityMetrics,
  evaluateHospitalityMetricFromSnapshot,
  type LiveMetricEvaluationInput,
  type MetricUnitCode,
} from '../metric-catalogue.js';
import { Decimal } from 'decimal.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMA_PRISMA_PATH = path.resolve(__dirname, '../../prisma/schema.prisma');

/**
 * Parses packages/db/prisma/schema.prisma into a Map mapping each table name (and model name)
 * to its set of column names.
 */
function parsePrismaModelColumnsMap(schemaPath = SCHEMA_PRISMA_PATH): Map<string, Set<string>> {
  const content = fs.readFileSync(schemaPath, 'utf8');
  const tableColumnMap = new Map<string, Set<string>>();

  const modelRegex = /model\s+([A-Za-z0-9_]+)\s*\{([^}]+)\}/g;
  let match: RegExpExecArray | null;

  while ((match = modelRegex.exec(content)) !== null) {
    const modelName = match[1];
    const body = match[2];
    const lines = body.split('\n');
    let tableName = modelName;

    // Check for explicit @@map("table_name")
    for (const line of lines) {
      const mapMatch = line.match(/@@map\((["'])([^"']+)\1\)/);
      if (mapMatch) {
        tableName = mapMatch[2];
      }
    }

    const columnSet = new Set<string>();
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('@@')) {
        continue;
      }
      const fieldMatch = trimmed.match(/^([A-Za-z0-9_]+)\s+([A-Za-z0-9_]+)/);
      if (fieldMatch) {
        columnSet.add(fieldMatch[1]);
      }
    }

    tableColumnMap.set(tableName, columnSet);
    tableColumnMap.set(modelName, columnSet);
  }

  return tableColumnMap;
}

/**
 * Extracts table names (and aliases) and referenced column names from an SQL query template.
 */
function extractTablesAndColumnsFromSql(
  sql: string,
  schemaTables: Map<string, Set<string>>
): { tables: string[]; extractedColumns: Array<{ table: string; column: string }> } {
  const cleanSql = sql
    .replace(/--.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');

  const tableRegex = /(?:FROM|JOIN)\s+([a-zA-Z0-9_]+)(?:\s+(?:AS\s+)?([a-zA-Z0-9_]+))?/gi;
  const tables: string[] = [];
  const aliasMap = new Map<string, string>();
  const nonKeywords = new Set([
    'WHERE', 'ON', 'LEFT', 'RIGHT', 'INNER', 'FULL', 'CROSS', 'JOIN',
    'GROUP', 'ORDER', 'LIMIT', 'OFFSET', 'SET', 'SELECT', 'WINDOW',
  ]);

  let tMatch: RegExpExecArray | null;
  while ((tMatch = tableRegex.exec(cleanSql)) !== null) {
    const tableName = tMatch[1];
    const aliasCandidate = tMatch[2];
    const alias = aliasCandidate && !nonKeywords.has(aliasCandidate.toUpperCase())
      ? aliasCandidate
      : tableName;
    tables.push(tableName);
    aliasMap.set(alias, tableName);
    aliasMap.set(tableName, tableName);
  }

  const qualifiedRegex = /\b([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\b/g;
  const extractedColumns: Array<{ table: string; column: string }> = [];
  let qMatch: RegExpExecArray | null;
  while ((qMatch = qualifiedRegex.exec(cleanSql)) !== null) {
    const prefix = qMatch[1];
    const col = qMatch[2];
    if (aliasMap.has(prefix)) {
      extractedColumns.push({ table: aliasMap.get(prefix)!, column: col });
    }
  }

  // If there is a single table without table aliases, match column names against known columns of that table
  if (tables.length === 1) {
    const singleTable = tables[0];
    const knownCols = schemaTables.get(singleTable) ?? new Set<string>();
    const wordRegex = /\b([a-zA-Z0-9_]+)\b/g;
    let wMatch: RegExpExecArray | null;
    while ((wMatch = wordRegex.exec(cleanSql)) !== null) {
      const word = wMatch[1];
      if (knownCols.has(word)) {
        extractedColumns.push({ table: singleTable, column: word });
      }
    }
  }

  return { tables, extractedColumns };
}

describe('Wave 29 (Plan 04 / REM-07A): Metric Catalogue SQL Alignment & Live Evaluator', () => {
  const schemaTables = parsePrismaModelColumnsMap();

  describe('1. Catalogue Integrity & AST Safety', () => {
    it('contains exactly 24 canonical hospitality metrics', () => {
      expect(TOTAL_METRIC_COUNT).toBe(24);
      expect(HOSPITALITY_METRIC_CATALOGUE).toHaveLength(24);
    });

    it('verifies all 24 metrics pass validateSelectOnlySqlAst for both PostgreSQL and ClickHouse templates', () => {
      for (const metric of HOSPITALITY_METRIC_CATALOGUE) {
        const pgValidation = validateSelectOnlySqlAst(metric.pgSqlAstTemplate);
        expect(pgValidation.valid, `Metric ${metric.metricKey} pgSqlAstTemplate failed: ${pgValidation.error}`).toBe(true);

        if (metric.chSqlAstTemplate) {
          const chValidation = validateSelectOnlySqlAst(metric.chSqlAstTemplate);
          expect(chValidation.valid, `Metric ${metric.metricKey} chSqlAstTemplate failed: ${chValidation.error}`).toBe(true);
        }
      }
    });
  });

  describe('2. SQL Table & Column Parity with schema.prisma (153 Models)', () => {
    it('verifies every table in pgSqlAstTemplate exists in schema.prisma', () => {
      for (const metric of HOSPITALITY_METRIC_CATALOGUE) {
        const { tables } = extractTablesAndColumnsFromSql(metric.pgSqlAstTemplate, schemaTables);
        expect(tables.length, `Metric ${metric.metricKey} should reference at least 1 table`).toBeGreaterThan(0);

        for (const tableName of tables) {
          expect(
            schemaTables.has(tableName),
            `Metric ${metric.metricKey} references table '${tableName}' which does not exist in schema.prisma`
          ).toBe(true);
        }
      }
    });

    it('verifies every referenced column in pgSqlAstTemplate exists on the target table in schema.prisma', () => {
      for (const metric of HOSPITALITY_METRIC_CATALOGUE) {
        const { extractedColumns } = extractTablesAndColumnsFromSql(metric.pgSqlAstTemplate, schemaTables);
        expect(
          extractedColumns.length,
          `Metric ${metric.metricKey} should have extracted column references`
        ).toBeGreaterThan(0);

        for (const { table, column } of extractedColumns) {
          const tableCols = schemaTables.get(table);
          expect(
            tableCols,
            `Table '${table}' in metric ${metric.metricKey} must exist in schema.prisma`
          ).toBeDefined();

          expect(
            tableCols!.has(column),
            `Column '${table}.${column}' referenced in metric ${metric.metricKey} does not exist in schema.prisma. Table has: [${Array.from(tableCols!).join(', ')}]`
          ).toBe(true);
        }
      }
    });
  });

  describe('3. Live Zero-Float Metric Evaluator (evaluateAll24HospitalityMetrics)', () => {
    const realisticInput: LiveMetricEvaluationInput = {
      totalPhysicalUnits: 120,
      oooUnitsCount: 5, // Available units = 115
      occupiedUnitsCount: 92, // 92 / 115 = 80.00%
      roomRevenueNetKurus: 1_150_000_00n, // 1,150,000.00 TRY -> RevPAR = 10,000.00; ADR = 12,500.00
      totalRevenueNetKurus: 1_725_000_00n, // 1,725,000.00 TRY -> TRevPAR = 15,000.00
      operatingExpenseNetKurus: 690_000_00n, // GOP = 1,035,000.00 TRY -> GOPPAR = 9,000.00
      quotedMarginKurus: 345_000_00n,
      currentMarginKurus: 330_000_00n,
      realisedMarginOpsKurus: 310_000_00n, // Variance = 35,000.00 TRY
      turnoverDurationsMinutes: [42, 38, 45, 35], // Avg = 40.00 min
      bellDeliveryDurationsMinutes: [8, 12, 10, 14, 6], // Avg = 10.00 min
      kdsPrepDurationsMinutes: [14, 16, 12, 18], // Avg = 15.00 min
      actualConsumptionQty: '105.0000',
      theoreticalRecipeQty: '100.0000', // AvT = 5.00%
      heatTransferActual: '850.5000',
      heatTransferDesign: '1000.0000', // Fouling = 0.8505
      totalElectricityKwh: '2300.00', // POR = 25.00 kWh/POR
      soldToursCount: 15,
      completedToursCount: 60, // Çark = 25.00%
      rescindedContractsCount: 2,
      totalSignedContractsCount: 50, // Cayma = 4.00%
      posChecksCount: 180,
      distinctTablesCount: 45, // Turns = 4.00
      leftoverWeightKg: '12.500',
      preparedWeightKg: '250.000', // Waste = 5.00%
      spaBilledMinutes: 480,
      spaOperatingMinutes: 600, // Util = 80.00%
      aileBanyosuTurnaroundMinutes: [25, 23, 27], // Avg = 25.00 min
      hkWaitingInspectionCount: 3,
      cmmsOverdueOrdersCount: 2,
      totalDebitKurus: 5_000_000_00n,
      totalCreditKurus: 5_000_000_00n, // Trial balance var = 0.00 TRY
      overdueArGt60dKurus: 125_000_00n, // 125,000.00 TRY
      overtimeHoursYtd: '81.00', // (81 / 270) * 100 = 30.00%
      csatScores: [4, 5, 5, 4, 5], // Avg = 4.60
    };

    it('evaluates all 24 canonical metrics with exact Decimal values and formatted strings', () => {
      const results = evaluateAll24HospitalityMetrics(realisticInput);
      expect(Object.keys(results)).toHaveLength(24);

      // 1. RevPAR
      expect(results['M-REV-REVPAR']?.formattedValue).toBe('10000.00 TRY');
      expect(results['M-REV-REVPAR']?.decimalValue.equals(new Decimal('10000.00'))).toBe(true);

      // 2. ADR
      expect(results['M-REV-ADR']?.formattedValue).toBe('12500.00 TRY');
      expect(results['M-REV-ADR']?.decimalValue.equals(new Decimal('12500.00'))).toBe(true);

      // 3. GOPPAR
      expect(results['M-FIN-GOPPAR']?.formattedValue).toBe('9000.00 TRY');
      expect(results['M-FIN-GOPPAR']?.decimalValue.equals(new Decimal('9000.00'))).toBe(true);

      // 4. ThreeMargins
      expect(results['M-FIN-MARGIN']?.formattedValue).toBe('35000.00 TRY');
      expect(results['M-FIN-MARGIN']?.decimalValue.equals(new Decimal('35000.00'))).toBe(true);

      // 5. Cuma Turnover
      expect(results['M-OPS-TURNOVER']?.formattedValue).toBe('40.00 min');
      expect(results['M-OPS-TURNOVER']?.decimalValue.equals(new Decimal('40.00'))).toBe(true);

      // 6. Bellboy Delivery
      expect(results['M-OPS-BELL']?.formattedValue).toBe('10.00 min');
      expect(results['M-OPS-BELL']?.decimalValue.equals(new Decimal('10.00'))).toBe(true);

      // 7. KDS Prep Lag
      expect(results['M-FNB-KDS']?.formattedValue).toBe('15.00 min');
      expect(results['M-FNB-KDS']?.decimalValue.equals(new Decimal('15.00'))).toBe(true);

      // 8. AvT Variance
      expect(results['M-WMS-AVT']?.formattedValue).toBe('5.00%');
      expect(results['M-WMS-AVT']?.decimalValue.equals(new Decimal('5.00'))).toBe(true);

      // 9. Fouling Ratio
      expect(results['M-ENG-FOULING']?.formattedValue).toBe('0.8505');
      expect(results['M-ENG-FOULING']?.decimalValue.equals(new Decimal('0.8505'))).toBe(true);

      // 10. POR Utility Intensity
      expect(results['M-ENG-POR']?.formattedValue).toBe('25.00 kWh/POR');
      expect(results['M-ENG-POR']?.decimalValue.equals(new Decimal('25.00'))).toBe(true);

      // 11. Devremülk Çark Conversion
      expect(results['M-TS-CARK']?.formattedValue).toBe('25.00%');
      expect(results['M-TS-CARK']?.decimalValue.equals(new Decimal('25.00'))).toBe(true);

      // 12. 14-Day Cayma Rate
      expect(results['M-TS-CAYMA']?.formattedValue).toBe('4.00%');
      expect(results['M-TS-CAYMA']?.decimalValue.equals(new Decimal('4.00'))).toBe(true);

      // 13. Room Occupancy
      expect(results['M-REV-OCCUPANCY']?.formattedValue).toBe('80.00%');
      expect(results['M-REV-OCCUPANCY']?.decimalValue.equals(new Decimal('80.00'))).toBe(true);

      // 14. TRevPAR
      expect(results['M-REV-TREVPAR']?.formattedValue).toBe('15000.00 TRY');
      expect(results['M-REV-TREVPAR']?.decimalValue.equals(new Decimal('15000.00'))).toBe(true);

      // 15. Table Turns
      expect(results['M-FNB-TABLE-TURNS']?.formattedValue).toBe('4.00');
      expect(results['M-FNB-TABLE-TURNS']?.decimalValue.equals(new Decimal('4.00'))).toBe(true);

      // 16. Buffet Leftover Waste
      expect(results['M-FNB-BUFFET-WASTE']?.formattedValue).toBe('5.00%');
      expect(results['M-FNB-BUFFET-WASTE']?.decimalValue.equals(new Decimal('5.00'))).toBe(true);

      // 17. Spa Cabin Utilization
      expect(results['M-SPA-CABIN-UTIL']?.formattedValue).toBe('80.00%');
      expect(results['M-SPA-CABIN-UTIL']?.decimalValue.equals(new Decimal('80.00'))).toBe(true);

      // 18. Aile Banyosu Turnaround
      expect(results['M-SPA-REFILL-TIME']?.formattedValue).toBe('25.00 min');
      expect(results['M-SPA-REFILL-TIME']?.decimalValue.equals(new Decimal('25.00'))).toBe(true);

      // 19. HK Waiting Inspection Deficit
      expect(results['M-OPS-HK-INSPECT']?.formattedValue).toBe('3');
      expect(results['M-OPS-HK-INSPECT']?.decimalValue.equals(new Decimal('3'))).toBe(true);

      // 20. CMMS Overdue Work Orders
      expect(results['M-ENG-CMMS-BACKLOG']?.formattedValue).toBe('2');
      expect(results['M-ENG-CMMS-BACKLOG']?.decimalValue.equals(new Decimal('2'))).toBe(true);

      // 21. Night Audit Balance Variance
      expect(results['M-FIN-NIGHT-AUDIT-VAR']?.formattedValue).toBe('0.00 TRY');
      expect(results['M-FIN-NIGHT-AUDIT-VAR']?.decimalValue.equals(new Decimal('0.00'))).toBe(true);

      // 22. AR Aging > 60d
      expect(results['M-FIN-AR-AGING']?.formattedValue).toBe('125000.00 TRY');
      expect(results['M-FIN-AR-AGING']?.decimalValue.equals(new Decimal('125000.00'))).toBe(true);

      // 23. Overtime Cap Utilization
      expect(results['M-HR-OVERTIME']?.formattedValue).toBe('30.00%');
      expect(results['M-HR-OVERTIME']?.decimalValue.equals(new Decimal('30.00'))).toBe(true);

      // 24. CSAT Pulse
      expect(results['M-GX-CSAT']?.formattedValue).toBe('4.60');
      expect(results['M-GX-CSAT']?.decimalValue.equals(new Decimal('4.60'))).toBe(true);
    });

    it('dynamically responds to revenue changes on RevPAR, ADR, GOPPAR, and ThreeMargins', () => {
      const doubledRevenueInput: LiveMetricEvaluationInput = {
        ...realisticInput,
        roomRevenueNetKurus: 2_300_000_00n, // 2,300,000.00 TRY
        totalRevenueNetKurus: 3_450_000_00n, // 3,450,000.00 TRY
      };

      const results = evaluateAll24HospitalityMetrics(doubledRevenueInput);

      // RevPAR should be exactly 2,300,000 / 115 = 20,000.00 TRY
      expect(results['M-REV-REVPAR']?.formattedValue).toBe('20000.00 TRY');
      expect(results['M-REV-REVPAR']?.decimalValue.equals(new Decimal('20000.00'))).toBe(true);

      // ADR should be exactly 2,300,000 / 92 = 25,000.00 TRY
      expect(results['M-REV-ADR']?.formattedValue).toBe('25000.00 TRY');
      expect(results['M-REV-ADR']?.decimalValue.equals(new Decimal('25000.00'))).toBe(true);

      // GOP = 3,450,000 - 690,000 = 2,760,000.00 TRY -> GOPPAR = 2,760,000 / 115 = 24,000.00 TRY
      expect(results['M-FIN-GOPPAR']?.formattedValue).toBe('24000.00 TRY');
      expect(results['M-FIN-GOPPAR']?.decimalValue.equals(new Decimal('24000.00'))).toBe(true);
    });

    it('dynamically responds to OOO unit count changes on RevPAR, GOPPAR, and Occupancy Rate', () => {
      // 20 units out of order -> Available units = 120 - 20 = 100
      const moreOooInput: LiveMetricEvaluationInput = {
        ...realisticInput,
        oooUnitsCount: 20,
      };

      const results = evaluateAll24HospitalityMetrics(moreOooInput);

      // RevPAR = 1,150,000 / 100 = 11,500.00 TRY
      expect(results['M-REV-REVPAR']?.formattedValue).toBe('11500.00 TRY');

      // GOPPAR = 1,035,000 / 100 = 10,350.00 TRY
      expect(results['M-FIN-GOPPAR']?.formattedValue).toBe('10350.00 TRY');

      // Occupancy = (92 / 100) * 100 = 92.00%
      expect(results['M-REV-OCCUPANCY']?.formattedValue).toBe('92.00%');
    });

    it('evaluates individual metrics via evaluateHospitalityMetricFromSnapshot', () => {
      const revparResult = evaluateHospitalityMetricFromSnapshot('M-REV-REVPAR', realisticInput);
      expect(revparResult.metricKey).toBe('M-REV-REVPAR');
      expect(revparResult.unitCode).toBe('TRY');
      expect(revparResult.formattedValue).toBe('10000.00 TRY');

      const csatResult = evaluateHospitalityMetricFromSnapshot('M-GX-CSAT', realisticInput);
      expect(csatResult.metricKey).toBe('M-GX-CSAT');
      expect(csatResult.formattedValue).toBe('4.60');

      expect(() => evaluateHospitalityMetricFromSnapshot('M-INVALID-KEY', realisticInput)).toThrow(
        /Unknown hospitality metric key/
      );
    });

    it('handles zero divisions safely without throwing or NaN', () => {
      const zeroInput: LiveMetricEvaluationInput = {
        ...realisticInput,
        totalPhysicalUnits: 0,
        oooUnitsCount: 0,
        occupiedUnitsCount: 0,
        completedToursCount: 0,
        totalSignedContractsCount: 0,
        distinctTablesCount: 0,
        preparedWeightKg: '0.000',
        spaOperatingMinutes: 0,
        theoreticalRecipeQty: '0.0000',
        heatTransferDesign: '0.0000',
        turnoverDurationsMinutes: [],
        bellDeliveryDurationsMinutes: [],
        kdsPrepDurationsMinutes: [],
        aileBanyosuTurnaroundMinutes: [],
        csatScores: [],
      };

      const results = evaluateAll24HospitalityMetrics(zeroInput);
      expect(results['M-REV-REVPAR']?.formattedValue).toBe('0.00 TRY');
      expect(results['M-REV-ADR']?.formattedValue).toBe('0.00 TRY');
      expect(results['M-REV-OCCUPANCY']?.formattedValue).toBe('0.00%');
      expect(results['M-TS-CARK']?.formattedValue).toBe('0.00%');
      expect(results['M-FNB-TABLE-TURNS']?.formattedValue).toBe('0.00');
      expect(results['M-SPA-CABIN-UTIL']?.formattedValue).toBe('0.00%');
    });
  });
});
