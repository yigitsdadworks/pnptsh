import { describe, it, expect } from 'vitest';
import { Money, toDecimal } from '@panoptesh/kernel';
import {
  REPORT_CATALOGUE,
  TOTAL_REPORT_FAMILIES,
  TOTAL_REPORT_VIEWS,
} from '@panoptesh/contracts';

import {
  executeCanonicalReportFamily,
  executeAll32ReportFamiliesSummary,
  verifyAll32ReportFamiliesAnd142Views,
  type LiveResortReportDataSource,
} from '../reports/complete-32-report-families-engine.js';

function buildHydratedFixture(): LiveResortReportDataSource {
  const customRowsByReportCode: Record<string, readonly Record<string, string | number | boolean>[]> = {};
  for (const def of REPORT_CATALOGUE) {
    if (def.code !== 'RPT-01' && def.code !== 'RPT-02') {
      customRowsByReportCode[def.code] = [
        { recordId: `${def.code}-LIVE-1`, status: 'SQL_HYDRATED', businessDate: '2026-11-12' },
      ];
    }
  }
  return {
    physicalRoomsCount: 450,
    oooRoomsCount: 15,
    oosRoomsCount: 5,
    soldRoomNights: 370,
    netRoomRevenueTry: '1850000.00',
    totalNetRevenueTry: '3100000.00',
    departmentalProfitTry: '1860000.00',
    undistributedOperatingExpensesTry: '620000.00',
    totalFolioDebitTry: '2845000.00',
    totalFolioCreditTry: '2845000.00',
    budgetOccupancyPct: '80.00%',
    budgetAdrTry: '4800.00',
    budgetTotalRevenueTry: '2900000.00',
    budgetGopTry: '1150000.00',
    stlyOccupancyPct: '78.50%',
    stlyAdrTry: '4200.00',
    stlyTotalRevenueTry: '2600000.00',
    stlyGopTry: '980000.00',
    electricityKwh: 3700,
    waterLiters: 74000,
    geothermalMwh: 18.5,
    historicalDailyRows: [
      {
        dateIso: '2026-11-11',
        availableRooms: 435,
        soldRooms: 365,
        netRoomRevenueTry: '1821350.00',
        totalNetRevenueTry: '3040000.00',
      },
    ],
    forecastHorizonRows: [
      {
        horizonWindow: '+1..+30 Days (Short Term)',
        forecastAvailableRooms: 13050,
        otbRooms: 10440,
        expectedRevenueTry: '53244000.00',
      },
    ],
    segmentMixRows: [
      {
        segmentName: 'DIRECT_WEB',
        channelCategory: 'DIRECT',
        soldRoomNights: 370,
        netRevenueTry: '1850000.00',
      },
    ],
    auditTrailRows: [
      {
        eventId: 'EVT-SQL-001',
        timestampIso: '2026-11-12T10:15:00Z',
        actionType: 'SUPERVISOR_PIN_OVERRIDE',
        actorUserId: 'staff-01',
        supervisorPinUser: 'staff-mgr-01',
        targetEntity: 'Room 304 / Folio W1',
        originalValueTry: '5200.00 TRY',
        adjustedValueTry: '4400.00 TRY',
        varianceTry: '-800.00 TRY',
        reasonCode: 'SERVICE_RECOVERY_COMPENSATION',
      },
    ],
    customRowsByReportCode,
    customSummaryByReportCode: {
      'RPT-02': {
        guestLedgerBalanceTry: '450000.00',
        cityLedgerBalanceTry: '620000.00',
        depositLedgerBalanceTry: '380000.00',
      },
    },
  };
}

describe('Wave 19A: Complete 32-Report Family & 142-View Execution Engine', () => {
  // ==========================================================================
  // 1. Comprehensive Catalogue Verification (All 32 Families & 142 Views)
  // ==========================================================================
  describe('Master 32-Family & 142-View Engine Audit', () => {
    it('fails closed with UNHYDRATED_REPORT_EXECUTION_FORBIDDEN when liveState is omitted', () => {
      expect(() => executeCanonicalReportFamily('RPT-01')).toThrow(
        /UNHYDRATED_REPORT_EXECUTION_FORBIDDEN/,
      );
    });

    it('verifies that all 32 families and all 142 views execute cleanly with hydrated liveState', () => {
      const result = verifyAll32ReportFamiliesAnd142Views(buildHydratedFixture());

      expect(result.executionErrors).toEqual([]);
      expect(result.totalFamiliesVerified).toBe(TOTAL_REPORT_FAMILIES);
      expect(result.totalFamiliesVerified).toBe(32);
      expect(result.totalViewsVerified).toBe(TOTAL_REPORT_VIEWS);
      expect(result.totalViewsVerified).toBe(142);
      expect(result.allValid).toBe(true);
    });

    it('executes executeAll32ReportFamiliesSummary and returns all 32 report view payloads', () => {
      const summary = executeAll32ReportFamiliesSummary({
        tenantId: 'tenant-narven-01',
        businessDate: '2026-11-12',
        sellerVknId: '9876543210',
        liveState: buildHydratedFixture(),
      });

      expect(summary.totalFamilies).toBe(32);
      expect(summary.totalExecutedViews).toBe(32);
      expect(summary.tenantId).toBe('tenant-narven-01');
      expect(summary.businessDate).toBe('2026-11-12');
      expect(summary.reports).toHaveLength(32);

      for (let i = 0; i < 32; i++) {
        const expectedCode = `RPT-${String(i + 1).padStart(2, '0')}`;
        const report = summary.reports[i];
        expect(report?.reportCode).toBe(expectedCode);
        expect(report?.sellerVknId).toBe('9876543210');
        expect(report?.columns.length).toBeGreaterThan(0);
        expect(report?.rows.length).toBeGreaterThan(0);
        expect(Object.keys(report?.summaryTotals ?? {}).length).toBeGreaterThan(0);
        expect(report?.formulaAuditNotes.length).toBeGreaterThan(0);
      }
    });

    it('resolves reports by code (RPT-01) or by familyId (RPT-EXEC-FLASH)', () => {
      const liveState = buildHydratedFixture();
      const byCode = executeCanonicalReportFamily('RPT-01', { liveState });
      const byFamilyId = executeCanonicalReportFamily('RPT-EXEC-FLASH', { liveState });

      expect(byCode.reportCode).toBe('RPT-01');
      expect(byFamilyId.reportCode).toBe('RPT-01');
      expect(byCode.familyId).toBe('RPT-EXEC-FLASH');
      expect(byFamilyId.familyId).toBe('RPT-EXEC-FLASH');
    });

    it('resolves views by viewIndex and by viewName case-insensitively', () => {
      const liveState = buildHydratedFixture();
      const byIndex = executeCanonicalReportFamily('RPT-01', { viewIndex: 1, liveState });
      expect(byIndex.selectedViewIndex).toBe(1);
      expect(byIndex.selectedViewName).toBe('30-Day History Analysis');

      const byName = executeCanonicalReportFamily('RPT-01', { viewName: '30-Day History Analysis', liveState });
      expect(byName.selectedViewIndex).toBe(1);
      expect(byName.selectedViewName).toBe('30-Day History Analysis');

      const byPartialName = executeCanonicalReportFamily('RPT-01', { viewName: 'history', liveState });
      expect(byPartialName.selectedViewIndex).toBe(1);
    });

    it('throws meaningful error on unknown report code or invalid viewIndex/viewName', () => {
      const liveState = buildHydratedFixture();
      expect(() => executeCanonicalReportFamily('RPT-999', { liveState })).toThrow(
        /Unknown report family code or familyId: 'RPT-999'/,
      );
      expect(() => executeCanonicalReportFamily('RPT-01', { viewIndex: 99, liveState })).toThrow(
        /Invalid viewIndex 99 for report family 'RPT-01'/,
      );
      expect(() => executeCanonicalReportFamily('RPT-01', { viewName: 'NonExistentView', liveState })).toThrow(
        /View 'NonExistentView' not found in report family 'RPT-01'/,
      );
    });
  });

  // ==========================================================================
  // 2. Mathematical Assertions on Key Report Families
  // ==========================================================================

  describe('RPT-01 (USALI Flash & KPIs)', () => {
    it('evaluates exact USALI 12th Ed. KPIs with zero float error', () => {
      const payload = executeCanonicalReportFamily('RPT-01', {
        viewIndex: 0,
        liveState: buildHydratedFixture(),
      });

      expect(payload.reportCode).toBe('RPT-01');
      expect(payload.departmentNo).toBe(1);
      expect(payload.selectedViewName).toBe('Manager Morning Flash (Yönetim Özeti)');

      expect(payload.summaryTotals.availableRooms).toBe('435');
      expect(payload.summaryTotals.soldRoomNights).toBe('370');
      expect(payload.summaryTotals.occupancyPct).toBe('85.06%');
      expect(payload.summaryTotals.adr).toBe('5000.00 TRY');
      expect(payload.summaryTotals.revPar).toBe('4252.87 TRY');
      expect(payload.summaryTotals.tRevPar).toBe('7126.44 TRY');
      expect(payload.summaryTotals.gop).toBe('1240000.00 TRY');
      expect(payload.summaryTotals.gopPar).toBe('2850.57 TRY');
      expect(payload.summaryTotals.flowThroughPct).toBe('45.00%');

      expect(payload.formulaAuditNotes.some((n) => n.includes('U_phys (450) - U_ooo (15) = 435'))).toBe(true);
      expect(payload.formulaAuditNotes.some((n) => n.includes('ADR = Net Room Revenue'))).toBe(true);
      expect(payload.formulaAuditNotes.some((n) => n.includes('Flow-Through %') && n.includes('45.0000%'))).toBe(true);
    });
  });

  describe('RPT-11 (Night Audit Trial Balance)', () => {
    it('verifies exact Debit == Credit proof and exposes imbalances without masking', () => {
      const payload = executeCanonicalReportFamily('RPT-11', {
        viewIndex: 0,
        liveState: buildHydratedFixture(),
      });

      expect(payload.reportCode).toBe('RPT-11');
      expect(payload.selectedViewName).toBe('Night Audit Trial Balance (Guest, City & Deposit Ledgers)');
      expect(payload.summaryTotals.totalDebitsTry).toBe('2845000.00 TRY');
      expect(payload.summaryTotals.totalCreditsTry).toBe('2845000.00 TRY');
      expect(payload.summaryTotals.trialBalanceVarianceTry).toBe('0.00 TRY');
      expect(payload.summaryTotals.mathematicalProofStatus).toBe('DEBIT_EQUALS_CREDIT_EXACT_ZERO_RESIDUAL');

      expect(payload.rows).toHaveLength(3);
      for (const row of payload.rows) {
        expect(row.trialBalanceProof).toBe('BALANCED');
      }

      // Verify imbalanced ledger is NOT masked by debit fallback
      const unbalanced = executeCanonicalReportFamily('RPT-11', {
        viewIndex: 0,
        liveState: {
          ...buildHydratedFixture(),
          totalFolioDebitTry: '2845000.00',
          totalFolioCreditTry: '2800000.00',
        },
      });
      expect(unbalanced.summaryTotals.trialBalanceVarianceTry).toBe('45000.00 TRY');
      expect(unbalanced.summaryTotals.mathematicalProofStatus).toBe('TRIAL_BALANCE_OUT_OF_BALANCE');
    });
  });

  describe('RPT-25 (WMS Recipe AvT Variance & Logo Preview)', () => {
    it('computes exact Recipe AvT (Actual vs. Theoretical) variance from hydrated items', () => {
      const payload = executeCanonicalReportFamily('RPT-25', {
        viewIndex: 1,
        liveState: buildHydratedFixture(),
        customParams: {
          avtItems: [
            {
              skuCode: 'SKU-BEEF-TENDER',
              skuName: 'Beef Tenderloin (Dana Bonfile)',
              unitOfMeasure: 'kg',
              openingInventoryQty: 50,
              purchasesQty: 120,
              closingPhysicalCountQty: 30,
              posSoldPluBatches: [
                { pluCode: 'PLU-STEAK-01', pluName: 'Prime Tenderloin Steak', unitsSold: 600, standardBomQtyPerUnit: toDecimal('0.22') },
              ],
              unitCostTry: Money.from('650.00', 'TRY'),
            },
            {
              skuCode: 'SKU-OIL-EVOO',
              skuName: 'Extra Virgin Olive Oil (Soğuk Sıkım Zeytinyağı)',
              unitOfMeasure: 'L',
              openingInventoryQty: 80,
              purchasesQty: 100,
              closingPhysicalCountQty: 65,
              posSoldPluBatches: [
                { pluCode: 'PLU-SALAD-01', pluName: 'Thermal Aegean Salad', unitsSold: 2400, standardBomQtyPerUnit: toDecimal('0.05') },
              ],
              unitCostTry: Money.from('320.00', 'TRY'),
            },
          ],
        },
      });

      expect(payload.reportCode).toBe('RPT-25');
      expect(payload.summaryTotals.totalActualCostTry).toBe('127800.00 TRY');
      expect(payload.summaryTotals.totalTheoreticalCostTry).toBe('124200.00 TRY');
      expect(payload.summaryTotals.totalVarianceCostTry).toBe('3600.00 TRY');
      expect(payload.summaryTotals.overallVariancePct).toBe('2.90%');
      expect(payload.summaryTotals.voucherPreview).toContain('GL 150.01 -> 740.01');

      const beefItem = payload.rows.find((r) => r.skuCode === 'SKU-BEEF-TENDER');
      expect(beefItem?.actualConsumptionQty).toBe('140.000000 kg');
      expect(beefItem?.theoreticalConsumptionQty).toBe('132.000000 kg');
      expect(beefItem?.varianceQty).toBe('8.000000 kg');
      expect(beefItem?.varianceCostTry).toBe('5200.00 TRY');
      expect(beefItem?.status).toBe('UNFAVORABLE');
    });
  });

  describe('RPT-28 (All 16 USALI 12th Ed. Schedules & Statutory Tax Views)', () => {
    it('executes all 16 views of RPT-28 and verifies Konaklama Vergisi and TGA worksheets', () => {
      const liveState = {
        ...buildHydratedFixture(),
        netRoomRevenueTry: '2500000.00',
        totalNetRevenueTry: '3000000.00',
        customSummaryByReportCode: {
          ...buildHydratedFixture().customSummaryByReportCode,
          'RPT-28': { passiveLeaseRentTry: '100000.00' },
        },
      };

      const familyDef = REPORT_CATALOGUE.find((r) => r.code === 'RPT-28');
      expect(familyDef?.viewCount).toBe(16);

      for (let vIdx = 0; vIdx < 16; vIdx++) {
        const payload = executeCanonicalReportFamily('RPT-28', { viewIndex: vIdx, liveState });
        expect(payload.selectedViewIndex).toBe(vIdx);
        expect(payload.selectedViewName).toBe(familyDef?.views[vIdx]);
        expect(payload.columns.length).toBeGreaterThan(0);
        expect(payload.rows.length).toBeGreaterThan(0);
      }

      const taxPayload = executeCanonicalReportFamily('RPT-28', {
        viewIndex: 14,
        businessDate: '2026-11-12',
        liveState,
      });
      expect(taxPayload.summaryTotals.konaklamaVergisiTry).toBe('25000.00 TRY');
      expect(taxPayload.summaryTotals.tgaTurizmPayiTry).toBe('14500.00 TRY');
    });
  });

  describe('RPT-29 (City Ledger AR & Gross-Bucket Kur Farkı)', () => {
    it('decomposes foreign currency Kur Farkı into exact KDV buckets (KDVK 24/c)', () => {
      const payload = executeCanonicalReportFamily('RPT-29', {
        viewIndex: 3,
        liveState: buildHydratedFixture(),
        customParams: {
          kurFarkiBuckets: [
            { kdvRate: toDecimal('0.20'), grossFxAmount: 10000, fxInvoiced: '36.00', fxPaymentOrMark: '38.00' },
            { kdvRate: toDecimal('0.10'), grossFxAmount: 5000, fxInvoiced: '36.00', fxPaymentOrMark: '38.00' },
            { kdvRate: toDecimal('0.01'), grossFxAmount: 2000, fxInvoiced: '36.00', fxPaymentOrMark: '38.00' },
            { kdvRate: toDecimal('0.00'), grossFxAmount: 1000, fxInvoiced: '36.00', fxPaymentOrMark: '38.00' },
          ],
        },
      });

      expect(payload.summaryTotals.totalGrossKurFarkiTry).toBe('36000.00 TRY');
      expect(payload.summaryTotals.totalExtractedKdvTry).toBe('4282.02 TRY');
      expect(payload.summaryTotals.totalNetKurFarkiGainTry).toBe('31717.98 TRY');

      const b20 = payload.rows.find((r) => r.kdvBucketLabel === '20% KDV Bucket');
      expect(b20?.deltaGrossTry).toBe('20000.00 TRY');
      expect(b20?.extractedKdvTry).toBe('3333.33 TRY');
      expect(b20?.netBaseTry).toBe('16666.67 TRY');
    });
  });

  describe('RPT-30 (Law 4857 4m/6m Denkleştirme)', () => {
    it('evaluates Tourism Denkleştirme: balanced peak weeks incur zero overtime when <= 45h/wk average', () => {
      const payload = executeCanonicalReportFamily('RPT-30', {
        viewIndex: 1,
        liveState: buildHydratedFixture(),
        customParams: {
          payrollInputs: [
            {
              employeeId: 'EMP-HR-001',
              employeeName: 'Ahmet Karaca',
              baseGrossSalaryTry: Money.from('36000.00', 'TRY'),
              hasTisCollectiveBargaining: false,
              weeklyActualHours: [54, 52, 48, 46, 45, 45, 42, 40, 38, 38, 40, 42, 44, 46, 45, 45],
            },
            {
              employeeId: 'EMP-HR-002',
              employeeName: 'Zeynep Yılmaz',
              baseGrossSalaryTry: Money.from('36000.00', 'TRY'),
              hasTisCollectiveBargaining: false,
              denklestirmeHorizonWeeks: 16,
              totalActualHoursInHorizon: 765,
            },
          ],
        },
      });

      const emp1 = payload.rows.find((r) => r.employeeId === 'EMP-HR-001');
      expect(emp1?.totalActualHours).toBe('710.0 h');
      expect(emp1?.overtimeHours).toBe('0.0 h');
      expect(emp1?.totalGrossWageTry).toBe('36000.00 TRY');

      const emp2 = payload.rows.find((r) => r.employeeId === 'EMP-HR-002');
      expect(emp2?.totalActualHours).toBe('765.0 h');
      expect(emp2?.overtimeHours).toBe('45.0 h');
      expect(emp2?.overtimePayTry).toBe('10800.00 TRY');
      expect(emp2?.totalGrossWageTry).toBe('46800.00 TRY');
    });
  });
});
