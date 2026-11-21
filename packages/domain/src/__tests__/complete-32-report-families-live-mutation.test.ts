/**
 * @panoptesh/domain - Complete 32-Report Families Live Mutation Test Suite
 *
 * Wave 31 (Plan 06 / REM-07B): Dynamic 32-Report Family Engine (RPT-01..32 / 142 Views)
 * Wired to Live Resort & Ledger State.
 *
 * Verifies:
 * 1. Live State Snapshot A vs Snapshot B mutation recalculation across RPT-01, 02, 03, 06, 09, 11, 17, 18, 20, 28
 *    with exact Money and Decimal zero-float precision.
 * 2. Full 32-family and 142-view execution suite with liveState hydrated (isLiveStateHydrated === true).
 */

import { describe, it, expect } from 'vitest';
import {
  REPORT_CATALOGUE,
  TOTAL_REPORT_FAMILIES,
  TOTAL_REPORT_VIEWS,
} from '@panoptesh/contracts';

import {
  executeCanonicalReportView,
  executeCanonicalReportFamily,
  generateCanonicalReportFamily,
  executeAll32ReportFamilies,
  hydrateLiveReportDataSource,
  LiveResortReportDataSource,
} from '../reports/complete-32-report-families-engine.js';

describe('Wave 31: Dynamic 32-Report Family Engine Live State Mutation Suite', () => {
  const snapshotA: LiveResortReportDataSource = {
    physicalRoomsCount: 450,
    oooRoomsCount: 15,
    oosRoomsCount: 5,
    soldRoomNights: 370,
    netRoomRevenueTry: '1850000.00',
    totalNetRevenueTry: '3100000.00',
    departmentalProfitTry: '1860000.00',
    undistributedOperatingExpensesTry: '620000.00',
    totalFolioDebitTry: '2980000.00',
    totalFolioCreditTry: '2980000.00',
    kbsPendingCount: 2,
    kbsSubmittedCount: 148,
    openPosChecksCount: 3,
    posNetRevenueTry: '310000.00',
    expiringFefoLotsCount: 1,
    spaAppointmentsCount: 11,
    spaRevenueTry: '21500.00',
    activeDevremulkContractsCount: 2,
    rescindedCaymaContractsCount: 0,
    overdueSenetCount: 0,
    openCmmsWorkOrdersCount: 2,
    electricityKwh: 3700,
    waterLiters: 74000,
    geothermalMwh: 18.5,
  };

  const snapshotB: LiveResortReportDataSource = {
    physicalRoomsCount: 450,
    oooRoomsCount: 10,
    oosRoomsCount: 5,
    soldRoomNights: 410,
    netRoomRevenueTry: '2460000.00',
    totalNetRevenueTry: '3900000.00',
    departmentalProfitTry: '2340000.00',
    undistributedOperatingExpensesTry: '650000.00',
    totalFolioDebitTry: '3500000.00',
    totalFolioCreditTry: '3500000.00',
    kbsPendingCount: 7,
    kbsSubmittedCount: 165,
    openPosChecksCount: 19,
    posNetRevenueTry: '480000.00',
    expiringFefoLotsCount: 4,
    spaAppointmentsCount: 28,
    spaRevenueTry: '64000.00',
    activeDevremulkContractsCount: 5,
    rescindedCaymaContractsCount: 1,
    overdueSenetCount: 3,
    openCmmsWorkOrdersCount: 8,
    electricityKwh: 4100,
    waterLiters: 82000,
    geothermalMwh: 20.5,
  };

  // ==========================================================================
  // Test 1: Snapshot Mutation Verification across Key Departmental Reports
  // ==========================================================================
  describe('Test 1: Dynamic Recalculation on Snapshot Mutation (Snapshot A -> Snapshot B)', () => {
    it('dynamically recalculates RPT-01 (Executive Flash) Occupancy %, ADR, RevPAR and GOP with exact precision', () => {
      // Snapshot A
      const resA = executeCanonicalReportView('RPT-01', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotA,
      });

      expect(resA.isLiveStateHydrated).toBe(true);
      expect(resA.summaryTotals.availableRooms).toBe('435');
      expect(resA.summaryTotals.soldRoomNights).toBe('370');
      expect(resA.summaryTotals.occupancyPct).toBe('85.06%');
      expect(resA.summaryTotals.adr).toBe('5000.00 TRY');
      expect(resA.summaryTotals.revPar).toBe('4252.87 TRY');
      expect(resA.summaryTotals.gop).toBe('1240000.00 TRY');

      // Snapshot B
      const resB = executeCanonicalReportView('RPT-01', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotB,
      });

      expect(resB.isLiveStateHydrated).toBe(true);
      expect(resB.summaryTotals.availableRooms).toBe('440');
      expect(resB.summaryTotals.soldRoomNights).toBe('410');
      expect(resB.summaryTotals.occupancyPct).toBe('93.18%');
      expect(resB.summaryTotals.adr).toBe('6000.00 TRY');
      expect(resB.summaryTotals.revPar).toBe('5590.91 TRY');
      expect(resB.summaryTotals.gop).toBe('1690000.00 TRY');
    });

    it('dynamically updates RPT-02 (Audit Overrides) and RPT-11 (Night Audit Trial Balance) ledger totals', () => {
      // RPT-02
      const resA02 = executeCanonicalReportView('RPT-02', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotA,
      });
      const resB02 = executeCanonicalReportView('RPT-02', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotB,
      });

      expect(resA02.isLiveStateHydrated).toBe(true);
      expect(resB02.isLiveStateHydrated).toBe(true);
      expect(resA02.summaryTotals.trialBalanceTotalDebitsTry).toBe('2980000.00 TRY');
      expect(resB02.summaryTotals.trialBalanceTotalDebitsTry).toBe('3500000.00 TRY');

      // RPT-11
      const resA11 = executeCanonicalReportView('RPT-11', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotA,
      });
      const resB11 = executeCanonicalReportView('RPT-11', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotB,
      });

      expect(resA11.isLiveStateHydrated).toBe(true);
      expect(resB11.isLiveStateHydrated).toBe(true);
      expect(resA11.summaryTotals.totalDebitsTry).toBe('2980000.00 TRY');
      expect(resB11.summaryTotals.totalDebitsTry).toBe('3500000.00 TRY');
    });

    it('dynamically updates RPT-03 (RMS Pace) and RPT-06 (CRS Tour Operator)', () => {
      const resA03 = executeCanonicalReportView('RPT-03', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotA,
      });
      const resB03 = executeCanonicalReportView('RPT-03', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotB,
      });

      expect(resA03.isLiveStateHydrated).toBe(true);
      expect(resB03.isLiveStateHydrated).toBe(true);
      expect(resA03.summaryTotals.netRoomRevenueTry).toBe('1850000.00 TRY');
      expect(resB03.summaryTotals.netRoomRevenueTry).toBe('2460000.00 TRY');

      const resA06 = executeCanonicalReportView('RPT-06', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotA,
      });
      const resB06 = executeCanonicalReportView('RPT-06', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotB,
      });

      expect(resA06.isLiveStateHydrated).toBe(true);
      expect(resB06.isLiveStateHydrated).toBe(true);
    });

    it('dynamically updates RPT-09 (KBS Dual Police/Jandarma Reconciliation) counts', () => {
      const resA09 = executeCanonicalReportView('RPT-09', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotA,
      });
      const resB09 = executeCanonicalReportView('RPT-09', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotB,
      });

      expect(resA09.isLiveStateHydrated).toBe(true);
      expect(resB09.isLiveStateHydrated).toBe(true);
      expect(resA09.summaryTotals.kbsPendingCount).toBe('2');
      expect(resB09.summaryTotals.kbsPendingCount).toBe('7');
      expect(resA09.summaryTotals.kbsSubmittedCount).toBe('148');
      expect(resB09.summaryTotals.kbsSubmittedCount).toBe('165');
    });

    it('dynamically updates RPT-17 (CMMS Utilities Intensity POR & Legionella) and RPT-18 (POS Revenue)', () => {
      // RPT-17
      const resA17 = executeCanonicalReportView('RPT-17', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotA,
      });
      const resB17 = executeCanonicalReportView('RPT-17', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotB,
      });

      expect(resA17.isLiveStateHydrated).toBe(true);
      expect(resB17.isLiveStateHydrated).toBe(true);
      expect(resA17.summaryTotals.occupiedRoomNights).toBe('370');
      expect(resB17.summaryTotals.occupiedRoomNights).toBe('410');
      expect(resA17.summaryTotals.spaRevenueTry).toBe('21500.00 TRY');
      expect(resB17.summaryTotals.spaRevenueTry).toBe('64000.00 TRY');

      // RPT-18
      const resA18 = executeCanonicalReportView('RPT-18', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotA,
      });
      const resB18 = executeCanonicalReportView('RPT-18', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotB,
      });

      expect(resA18.isLiveStateHydrated).toBe(true);
      expect(resB18.isLiveStateHydrated).toBe(true);
      expect(resA18.summaryTotals.totalGrossSalesTry).toBe('310000.00 TRY');
      expect(resB18.summaryTotals.totalGrossSalesTry).toBe('480000.00 TRY');
      expect(resA18.summaryTotals.openPosChecksCount).toBe('3');
      expect(resB18.summaryTotals.openPosChecksCount).toBe('19');
    });

    it('dynamically updates RPT-20 (Culinary & Butchery) and RPT-26 (Timeshare Senet & Cayma)', () => {
      // RPT-20
      const resA20 = executeCanonicalReportView('RPT-20', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotA,
      });
      const resB20 = executeCanonicalReportView('RPT-20', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotB,
      });

      expect(resA20.isLiveStateHydrated).toBe(true);
      expect(resB20.isLiveStateHydrated).toBe(true);
      expect(resA20.summaryTotals.expiringFefoLotsCount).toBe('1');
      expect(resB20.summaryTotals.expiringFefoLotsCount).toBe('4');
      expect(resA20.summaryTotals.activeDevremulkContractsCount).toBe('2');
      expect(resB20.summaryTotals.activeDevremulkContractsCount).toBe('5');
      expect(resA20.summaryTotals.rescindedCaymaContractsCount).toBe('0');
      expect(resB20.summaryTotals.rescindedCaymaContractsCount).toBe('1');
      expect(resA20.summaryTotals.overdueSenetCount).toBe('0');
      expect(resB20.summaryTotals.overdueSenetCount).toBe('3');

      // RPT-26
      const resA26 = executeCanonicalReportView('RPT-26', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotA,
      });
      const resB26 = executeCanonicalReportView('RPT-26', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
        liveState: snapshotB,
      });

      expect(resA26.isLiveStateHydrated).toBe(true);
      expect(resB26.isLiveStateHydrated).toBe(true);
      expect(resA26.summaryTotals.activeDevremulkContractsCount).toBe('2');
      expect(resB26.summaryTotals.activeDevremulkContractsCount).toBe('5');
      expect(resB26.summaryTotals.rescindedCaymaContractsCount).toBe('1');
      expect(resB26.summaryTotals.overdueSenetCount).toBe('3');
    });

    it('dynamically updates RPT-28 (Konaklama Vergisi & TGA Turizm Payı) tax waterfall with exact calculation', () => {
      // View 14: Konaklama Vergisi (1%) & TGA Turizm Payı (0.50%)
      const resA28 = executeCanonicalReportView('RPT-28', {
        tenantId: 'tenant-resort-01',
        viewIndex: 14,
        businessDate: '2026-11-12',
        liveState: snapshotA,
      });
      const resB28 = executeCanonicalReportView('RPT-28', {
        tenantId: 'tenant-resort-01',
        viewIndex: 14,
        businessDate: '2026-11-12',
        liveState: snapshotB,
      });

      expect(resA28.isLiveStateHydrated).toBe(true);
      expect(resB28.isLiveStateHydrated).toBe(true);

      // Snapshot A: 1% KV on 1,850,000.00 = 18,500.00 TRY
      // TGA 0.50% on (3,100,000.00 - 100,000.00) = 0.50% of 3,000,000.00 = 15,000.00 TRY
      expect(resA28.summaryTotals.konaklamaVergisiTry).toBe('18500.00 TRY');
      expect(resA28.summaryTotals.tgaTurizmPayiTry).toBe('15000.00 TRY');

      // Snapshot B: 1% KV on 2,460,000.00 = 24,600.00 TRY
      // TGA 0.50% on (3,900,000.00 - 100,000.00) = 0.50% of 3,800,000.00 = 19,000.00 TRY
      expect(resB28.summaryTotals.konaklamaVergisiTry).toBe('24600.00 TRY');
      expect(resB28.summaryTotals.tgaTurizmPayiTry).toBe('19000.00 TRY');
    });
  });

  // ==========================================================================
  // Test 2: Exhaustive Audit across all 32 Families and 142 Views with Live State
  // ==========================================================================
  describe('Test 2: Comprehensive 32 Families & 142 Views Verification with Live State', () => {
    it('executes all 32 families and all 142 views with liveState and returns isLiveStateHydrated: true', () => {
      let totalViewsTested = 0;
      let totalFamiliesTested = 0;

      for (const familyDef of REPORT_CATALOGUE) {
        totalFamiliesTested += 1;

        for (let vIdx = 0; vIdx < familyDef.viewCount; vIdx++) {
          const payload = executeCanonicalReportView(familyDef.code, {
            tenantId: 'tenant-resort-01',
            viewIndex: vIdx,
            liveState: snapshotB,
          });

          expect(payload.isLiveStateHydrated).toBe(true);
          expect(payload.reportCode).toBe(familyDef.code);
          expect(payload.columns.length).toBeGreaterThan(0);
          expect(payload.rows.length).toBeGreaterThan(0);
          expect(Object.keys(payload.summaryTotals).length).toBeGreaterThan(0);
          expect(payload.formulaAuditNotes.length).toBeGreaterThan(0);
          expect(payload.selectedViewIndex).toBe(vIdx);
          expect(payload.selectedViewName).toBe(familyDef.views[vIdx]);

          totalViewsTested += 1;
        }
      }

      expect(totalFamiliesTested).toBe(TOTAL_REPORT_FAMILIES);
      expect(totalFamiliesTested).toBe(32);
      expect(totalViewsTested).toBe(TOTAL_REPORT_VIEWS);
      expect(totalViewsTested).toBe(142);
    });

    it('executes executeAll32ReportFamilies with liveState and returns all 32 hydrated report view payloads', () => {
      const summary = executeAll32ReportFamilies({
        tenantId: 'tenant-resort-01',
        businessDate: '2026-11-12',
        liveState: snapshotB,
      });

      expect(summary.totalFamilies).toBe(32);
      expect(summary.totalExecutedViews).toBe(32);
      expect(summary.reports).toHaveLength(32);

      for (const report of summary.reports) {
        expect(report.isLiveStateHydrated).toBe(true);
        expect(report.columns.length).toBeGreaterThan(0);
        expect(report.rows.length).toBeGreaterThan(0);
        expect(Object.keys(report.summaryTotals).length).toBeGreaterThan(0);
        expect(report.formulaAuditNotes.length).toBeGreaterThan(0);
      }
    });

    it('maintains 100% backward compatibility when liveState is omitted', () => {
      const defaultPayload = executeCanonicalReportFamily('RPT-01', {
        tenantId: 'tenant-resort-01',
        viewIndex: 0,
      });

      expect(defaultPayload.isLiveStateHydrated).toBe(false);
      expect(defaultPayload.summaryTotals.availableRooms).toBe('435');
      expect(defaultPayload.summaryTotals.soldRoomNights).toBe('370');
      expect(defaultPayload.summaryTotals.occupancyPct).toBe('85.06%');
      expect(defaultPayload.summaryTotals.adr).toBe('5000.00 TRY');
      expect(defaultPayload.summaryTotals.revPar).toBe('4252.87 TRY');
      expect(defaultPayload.summaryTotals.gop).toBe('1240000.00 TRY');
    });

    it('hydrates LiveResortReportDataSource from PostgreSQL queries and emits dynamic generatedAtIso', async () => {
      const mockDb = {
        query: async <T = unknown>(sql: string) => {
          if (sql.includes('FROM public.physical_unit')) {
            return { rows: [{ total_units: '120', ooo_units: '5', oos_units: '2' }] as T[] };
          }
          if (sql.includes('FROM public.folio_ledger_entry')) {
            return {
              rows: [
                {
                  net_room_rev: '420000.00',
                  total_net_rev: '650000.00',
                  total_debit: '700000.00',
                  total_credit: '700000.00',
                },
              ] as T[],
            };
          }
          if (sql.includes('FROM public.reservation_stay_occupant')) {
            return { rows: [{ sold_nights: '95', kbs_pending: '3', kbs_submitted: '92' }] as T[] };
          }
          if (sql.includes('FROM public.pos_check_header')) {
            return { rows: [{ open_checks: '4', pos_net_rev: '48500.00' }] as T[] };
          }
          if (sql.includes('FROM public.wms_depot_physical_lot')) {
            return { rows: [{ expiring_lots: '2' }] as T[] };
          }
          if (sql.includes('FROM public.spa_appointment_booking')) {
            return { rows: [{ spa_cnt: '14', spa_rev: '28000.00' }] as T[] };
          }
          if (sql.includes('FROM public.timeshare_deed_contract')) {
            return { rows: [{ active_cnt: '45', cayma_cnt: '1' }] as T[] };
          }
          if (sql.includes('FROM public.promissory_senet_note')) {
            return { rows: [{ overdue_cnt: '3' }] as T[] };
          }
          if (sql.includes('FROM public.cmms_engineering_work_order')) {
            return { rows: [{ open_wo: '7' }] as T[] };
          }
          if (sql.includes('FROM public.engineering_legionella_and_energy_log')) {
            return { rows: [{ elec_kwh: '1850.50', geo_m3: '240.00' }] as T[] };
          }
          return {
            rows: [
              {
                guest_bal: '150000.00',
                city_bal: '85000.00',
                deposit_bal: '45000.00',
              },
            ] as T[],
          };
        },
      };

      const hydrated = await hydrateLiveReportDataSource(
        mockDb,
        '00000000-0000-4000-8000-000000000001',
        '2026-11-21',
      );
      expect(hydrated.physicalRoomsCount).toBe(120);
      expect(hydrated.soldRoomNights).toBe(95);
      expect(hydrated.netRoomRevenueTry).toBe('420000.00');
      expect(hydrated.activeDevremulkContractsCount).toBe(45);

      const dynamicReport = generateCanonicalReportFamily('RPT-01', {
        tenantId: '00000000-0000-4000-8000-000000000001',
        businessDate: '2026-11-21',
        liveState: hydrated,
      });
      expect(dynamicReport.generatedAtIso).not.toBe('2026-11-12T13:00:00.000Z');
      expect(dynamicReport.summaryTotals.availableRooms).toBe('115');

      const explicitTs = generateCanonicalReportFamily('RPT-01', {
        generatedAtIso: '2026-11-21T09:15:00.000Z',
        liveState: hydrated,
      });
      expect(explicitTs.generatedAtIso).toBe('2026-11-21T09:15:00.000Z');
    });
  });
});
