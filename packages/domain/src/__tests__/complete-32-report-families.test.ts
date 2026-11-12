import { describe, it, expect } from 'vitest';
import {
  REPORT_CATALOGUE,
  TOTAL_REPORT_FAMILIES,
  TOTAL_REPORT_VIEWS,
} from '@panoptesh/contracts';

import {
  executeCanonicalReportFamily,
  executeAll32ReportFamiliesSummary,
  verifyAll32ReportFamiliesAnd142Views,
} from '../reports/complete-32-report-families-engine.js';

describe('Wave 19A: Complete 32-Report Family & 142-View Execution Engine', () => {
  // ==========================================================================
  // 1. Comprehensive Catalogue Verification (All 32 Families & 142 Views)
  // ==========================================================================
  describe('Master 32-Family & 142-View Engine Audit', () => {
    it('verifies that all 32 families and all 142 views execute cleanly with non-empty payloads', () => {
      const result = verifyAll32ReportFamiliesAnd142Views();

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
      });

      expect(summary.totalFamilies).toBe(32);
      expect(summary.totalExecutedViews).toBe(32);
      expect(summary.tenantId).toBe('tenant-narven-01');
      expect(summary.businessDate).toBe('2026-11-12');
      expect(summary.reports).toHaveLength(32);

      // Verify each report has valid metadata and non-empty content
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
      const byCode = executeCanonicalReportFamily('RPT-01');
      const byFamilyId = executeCanonicalReportFamily('RPT-EXEC-FLASH');

      expect(byCode.reportCode).toBe('RPT-01');
      expect(byFamilyId.reportCode).toBe('RPT-01');
      expect(byCode.familyId).toBe('RPT-EXEC-FLASH');
      expect(byFamilyId.familyId).toBe('RPT-EXEC-FLASH');
    });

    it('resolves views by viewIndex and by viewName case-insensitively', () => {
      const byIndex = executeCanonicalReportFamily('RPT-01', { viewIndex: 1 });
      expect(byIndex.selectedViewIndex).toBe(1);
      expect(byIndex.selectedViewName).toBe('30-Day History Analysis');

      const byName = executeCanonicalReportFamily('RPT-01', { viewName: '30-Day History Analysis' });
      expect(byName.selectedViewIndex).toBe(1);
      expect(byName.selectedViewName).toBe('30-Day History Analysis');

      const byPartialName = executeCanonicalReportFamily('RPT-01', { viewName: 'history' });
      expect(byPartialName.selectedViewIndex).toBe(1);
    });

    it('throws meaningful error on unknown report code or invalid viewIndex/viewName', () => {
      expect(() => executeCanonicalReportFamily('RPT-999')).toThrow(
        /Unknown report family code or familyId: 'RPT-999'/,
      );
      expect(() => executeCanonicalReportFamily('RPT-01', { viewIndex: 99 })).toThrow(
        /Invalid viewIndex 99 for report family 'RPT-01'/,
      );
      expect(() => executeCanonicalReportFamily('RPT-01', { viewName: 'NonExistentView' })).toThrow(
        /View 'NonExistentView' not found in report family 'RPT-01'/,
      );
    });
  });

  // ==========================================================================
  // 2. Mathematical Assertions on Key Report Families
  // ==========================================================================

  describe('RPT-01 (USALI Flash & KPIs)', () => {
    it('evaluates exact USALI 12th Ed. KPIs with zero float error', () => {
      const payload = executeCanonicalReportFamily('RPT-01', { viewIndex: 0 });

      expect(payload.reportCode).toBe('RPT-01');
      expect(payload.departmentNo).toBe(1);
      expect(payload.selectedViewName).toBe('Manager Morning Flash (Yönetim Özeti)');

      // Summary assertions
      expect(payload.summaryTotals.availableRooms).toBe('435');
      expect(payload.summaryTotals.soldRoomNights).toBe('370');
      expect(payload.summaryTotals.occupancyPct).toBe('85.06%');
      expect(payload.summaryTotals.adr).toBe('5000.00 TRY');
      expect(payload.summaryTotals.revPar).toBe('4252.87 TRY');
      expect(payload.summaryTotals.tRevPar).toBe('7126.44 TRY');
      expect(payload.summaryTotals.gop).toBe('1240000.00 TRY');
      expect(payload.summaryTotals.gopPar).toBe('2850.57 TRY');
      expect(payload.summaryTotals.flowThroughPct).toBe('45.00%');

      // Formula audit notes verify USALI rules
      expect(payload.formulaAuditNotes.some((n) => n.includes('U_phys (450) - U_ooo (15) = 435'))).toBe(true);
      expect(payload.formulaAuditNotes.some((n) => n.includes('ADR = Net Room Revenue'))).toBe(true);
      expect(payload.formulaAuditNotes.some((n) => n.includes('Flow-Through %') && n.includes('45.0000%'))).toBe(true);
    });
  });

  describe('RPT-11 (Night Audit Trial Balance)', () => {
    it('verifies exact Debit == Credit proof with zero kuruş residual across Triple Ledgers', () => {
      const payload = executeCanonicalReportFamily('RPT-11', { viewIndex: 0 });

      expect(payload.reportCode).toBe('RPT-11');
      expect(payload.selectedViewName).toBe('Night Audit Trial Balance (Guest, City & Deposit Ledgers)');

      expect(payload.summaryTotals.totalDebitsTry).toBe('2,845,000.00 TRY');
      expect(payload.summaryTotals.totalCreditsTry).toBe('2,845,000.00 TRY');
      expect(payload.summaryTotals.trialBalanceVarianceTry).toBe('0.00 TRY');
      expect(payload.summaryTotals.mathematicalProofStatus).toBe('DEBIT_EQUALS_CREDIT_EXACT_ZERO_RESIDUAL');

      // Verify all 3 ledgers are present and marked BALANCED
      expect(payload.rows).toHaveLength(3);
      for (const row of payload.rows) {
        expect(row.trialBalanceProof).toBe('BALANCED');
      }
    });
  });

  describe('RPT-25 (WMS Recipe AvT Variance & Logo Preview)', () => {
    it('computes exact Recipe AvT (Actual vs. Theoretical) variance and 150->740 Logo preview', () => {
      const payload = executeCanonicalReportFamily('RPT-25', { viewIndex: 1 });

      expect(payload.reportCode).toBe('RPT-25');
      expect(payload.selectedViewName).toBe('Monthly Actual vs. Theoretical (AvT) Recipe Consumption Variance');

      expect(payload.summaryTotals.totalActualCostTry).toBe('127800.00 TRY');
      expect(payload.summaryTotals.totalTheoreticalCostTry).toBe('124200.00 TRY');
      expect(payload.summaryTotals.totalVarianceCostTry).toBe('3600.00 TRY');
      expect(payload.summaryTotals.overallVariancePct).toBe('2.90%');
      expect(payload.summaryTotals.voucherPreview).toContain('GL 150.01 -> 740.01');

      // Item-level assertions
      const beefItem = payload.rows.find((r) => r.skuCode === 'SKU-BEEF-TENDER');
      expect(beefItem?.actualConsumptionQty).toBe('140.000000 kg');
      expect(beefItem?.theoreticalConsumptionQty).toBe('132.000000 kg');
      expect(beefItem?.varianceQty).toBe('8.000000 kg');
      expect(beefItem?.varianceCostTry).toBe('5200.00 TRY');
      expect(beefItem?.status).toBe('UNFAVORABLE');

      const oilItem = payload.rows.find((r) => r.skuCode === 'SKU-OIL-EVOO');
      expect(oilItem?.actualConsumptionQty).toBe('115.000000 l');
      expect(oilItem?.theoreticalConsumptionQty).toBe('120.000000 l');
      expect(oilItem?.varianceQty).toBe('-5.000000 l');
      expect(oilItem?.varianceCostTry).toBe('-1600.00 TRY');
      expect(oilItem?.status).toBe('FAVORABLE');
    });
  });

  describe('RPT-27 (TS-HOA Dönem Takvimi, Aidat Mahsup & 634 KMK)', () => {
    it('evaluates Rental Pool Aidat Mahsup and 634 KMK 5%/mo delay compensation', () => {
      // View 2: Rental Pool Mahsup
      const mahsupPayload = executeCanonicalReportFamily('RPT-27', { viewIndex: 2 });
      expect(mahsupPayload.selectedViewName).toBe('Rental Pool Consignment Payout & Aidat Mahsup Settlement Statement');
      expect(mahsupPayload.summaryTotals.totalGrossRentalTry).toBe('42,000.00 TRY');
      expect(mahsupPayload.summaryTotals.totalManagementFeeTry).toBe('8,400.00 TRY');
      expect(mahsupPayload.summaryTotals.totalAidatMahsupOffsetTry).toBe('14,500.00 TRY');
      expect(mahsupPayload.summaryTotals.totalNetOwnerPayoutTry).toBe('10,700.00 TRY');

      // View 3: 634 KMK Delay Compensation (12,000 principal * 5% * 3 months = 1,800 TRY)
      const kmkPayload = executeCanonicalReportFamily('RPT-27', { viewIndex: 3 });
      expect(kmkPayload.selectedViewName).toBe('634 KMK Aidat Arrears Aging & 5% Monthly Delay Compensation');
      expect(kmkPayload.summaryTotals.totalOverduePrincipalTry).toBe('12,000.00 TRY');
      expect(kmkPayload.summaryTotals.totalDelayCompensationTry).toBe('1,800.00 TRY');
      expect(kmkPayload.summaryTotals.totalEnforceableClaimTry).toBe('13,800.00 TRY');
    });
  });

  describe('RPT-28 (All 16 USALI 12th Ed. Schedules & Statutory Tax Views)', () => {
    it('executes all 16 views of RPT-28 and verifies Konaklama Vergisi, TGA and KDV-2 worksheets', () => {
      const familyDef = REPORT_CATALOGUE.find((r) => r.code === 'RPT-28');
      expect(familyDef?.viewCount).toBe(16);

      // Verify all 16 views execute cleanly
      for (let vIdx = 0; vIdx < 16; vIdx++) {
        const payload = executeCanonicalReportFamily('RPT-28', { viewIndex: vIdx });
        expect(payload.selectedViewIndex).toBe(vIdx);
        expect(payload.selectedViewName).toBe(familyDef?.views[vIdx]);
        expect(payload.columns.length).toBeGreaterThan(0);
        expect(payload.rows.length).toBeGreaterThan(0);
        expect(Object.keys(payload.summaryTotals).length).toBeGreaterThan(0);
      }

      // View 14: Konaklama Vergisi & TGA Turizm Payı
      const taxPayload = executeCanonicalReportFamily('RPT-28', {
        viewIndex: 14,
        businessDate: '2026-11-12',
      });
      expect(taxPayload.selectedViewName).toContain('Konaklama Vergisi');
      expect(taxPayload.summaryTotals.konaklamaVergisiTry).toBe('25000.00 TRY'); // 1% of 2,500,000 TRY
      expect(taxPayload.summaryTotals.tgaTurizmPayiTry).toBe('14500.00 TRY'); // 0.50% of 2,900,000 TRY

      // View 15: Reverse-Charge KDV-2 on Foreign OTA Commissions
      const kdv2Payload = executeCanonicalReportFamily('RPT-28', { viewIndex: 15 });
      expect(kdv2Payload.selectedViewName).toContain('Reverse-Charge KDV-2');
      expect(kdv2Payload.summaryTotals.totalForeignCommissionsTry).toBe('193,400.00 TRY');
      expect(kdv2Payload.summaryTotals.totalKdv2WithholdingTry).toBe('38,680.00 TRY');
    });
  });

  describe('RPT-29 (City Ledger AR & Gross-Bucket Kur Farkı)', () => {
    it('decomposes foreign currency Kur Farkı into exact KDV buckets (KDVK 24/c)', () => {
      const payload = executeCanonicalReportFamily('RPT-29', { viewIndex: 3 });

      expect(payload.selectedViewName).toBe('Foreign-Currency Gross-Bucket Kur Farkı KDV Decomposition Register');
      expect(payload.summaryTotals.totalGrossKurFarkiTry).toBe('36000.00 TRY');
      expect(payload.summaryTotals.totalExtractedKdvTry).toBe('4282.02 TRY');
      expect(payload.summaryTotals.totalNetKurFarkiGainTry).toBe('31717.98 TRY');

      // Check the 20% KDV bucket
      const b20 = payload.rows.find((r) => r.kdvBucketLabel === '20% KDV Bucket');
      expect(b20?.deltaGrossTry).toBe('20000.00 TRY');
      expect(b20?.extractedKdvTry).toBe('3333.33 TRY');
      expect(b20?.netBaseTry).toBe('16666.67 TRY');

      // Check the 10% KDV bucket
      const b10 = payload.rows.find((r) => r.kdvBucketLabel === '10% KDV Bucket');
      expect(b10?.deltaGrossTry).toBe('10000.00 TRY');
      expect(b10?.extractedKdvTry).toBe('909.09 TRY');
      expect(b10?.netBaseTry).toBe('9090.91 TRY');
    });
  });

  describe('RPT-30 (Law 4857 4m/6m Denkleştirme)', () => {
    it('evaluates Tourism Denkleştirme: balanced peak weeks incur zero overtime when <= 45h/wk average', () => {
      const payload = executeCanonicalReportFamily('RPT-30', { viewIndex: 1 });

      expect(payload.selectedViewName).toBe('Tourism Law 4857 4-6 Month Equalization (Denkleştirme) Hour Banks');

      // Employee 1: Balanced (peak weeks up to 54h, but total 710h < 720h standard over 16 weeks)
      const emp1 = payload.rows.find((r) => r.employeeId === 'EMP-HR-001');
      expect(emp1?.totalActualHours).toBe('710.0 h');
      expect(emp1?.standardRegularHours).toBe('720.0 h');
      expect(emp1?.overtimeHours).toBe('0.0 h');
      expect(emp1?.overtimePayTry).toBe('0.00 TRY');
      expect(emp1?.totalGrossWageTry).toBe('36000.00 TRY');

      // Employee 2: Overtime (total 765h > 720h standard over 16 weeks)
      const emp2 = payload.rows.find((r) => r.employeeId === 'EMP-HR-002');
      expect(emp2?.totalActualHours).toBe('765.0 h');
      expect(emp2?.standardRegularHours).toBe('720.0 h');
      expect(emp2?.overtimeHours).toBe('45.0 h');
      expect(emp2?.overtimePayTry).toBe('10800.00 TRY'); // 45h * (36,000/225 * 1.5 = 240) = 10,800 TRY
      expect(emp2?.totalGrossWageTry).toBe('46800.00 TRY');
    });
  });
});
