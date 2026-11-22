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
  const allCustomRowsB = Object.fromEntries(
    REPORT_CATALOGUE.filter((d) => d.code !== 'RPT-01' && d.code !== 'RPT-02').map((d) => [
      d.code,
      [{ recordId: `${d.code}-LIVE-B`, status: 'SQL_HYDRATED' }],
    ]),
  );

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
    budgetOccupancyPct: '80.00%',
    budgetAdrTry: '4800.00',
    budgetTotalRevenueTry: '2900000.00',
    budgetGopTry: '1150000.00',
    stlyOccupancyPct: '78.50%',
    stlyAdrTry: '4200.00',
    stlyTotalRevenueTry: '2600000.00',
    stlyGopTry: '980000.00',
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
    historicalDailyRows: [
      {
        dateIso: '2026-11-11',
        availableRooms: 435,
        soldRooms: 350,
        netRoomRevenueTry: '1750000.00',
        totalNetRevenueTry: '2950000.00',
      },
    ],
    forecastHorizonRows: [
      {
        horizonWindow: '+1..+30 Days (Short Term)',
        forecastAvailableRooms: 13050,
        otbRooms: 9000,
        expectedRevenueTry: '45000000.00',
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
        eventId: 'EVT-A-01',
        actionType: 'RATE_OVERRIDE',
        originalValueTry: '5000.00 TRY',
        adjustedValueTry: '4500.00 TRY',
        varianceTry: '-500.00 TRY',
      },
    ],
    customSummaryByReportCode: {
      'RPT-28': { passiveLeaseRentTry: '100000.00' },
    },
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
    budgetOccupancyPct: '82.00%',
    budgetAdrTry: '5100.00',
    budgetTotalRevenueTry: '3100000.00',
    budgetGopTry: '1250000.00',
    stlyOccupancyPct: '79.00%',
    stlyAdrTry: '4400.00',
    stlyTotalRevenueTry: '2800000.00',
    stlyGopTry: '1050000.00',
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
    historicalDailyRows: [
      {
        dateIso: '2026-11-11',
        availableRooms: 440,
        soldRooms: 400,
        netRoomRevenueTry: '2200000.00',
        totalNetRevenueTry: '3500000.00',
      },
    ],
    forecastHorizonRows: [
      {
        horizonWindow: '+1..+30 Days (Short Term)',
        forecastAvailableRooms: 13200,
        otbRooms: 11200,
        expectedRevenueTry: '61600000.00',
      },
    ],
    segmentMixRows: [
      {
        segmentName: 'DIRECT_WEB',
        channelCategory: 'DIRECT',
        soldRoomNights: 250,
        netRevenueTry: '1500000.00',
      },
      {
        segmentName: 'B2B_CORP',
        channelCategory: 'DIRECT',
        soldRoomNights: 160,
        netRevenueTry: '960000.00',
      },
    ],
    auditTrailRows: [
      {
        eventId: 'EVT-B-01',
        actionType: 'REBATE',
        originalValueTry: '6000.00 TRY',
        adjustedValueTry: '5200.00 TRY',
        varianceTry: '-800.00 TRY',
      },
      {
        eventId: 'EVT-B-02',
        actionType: 'POST_FIRE_VOID',
        originalValueTry: '1000.00 TRY',
        adjustedValueTry: '0.00 TRY',
        varianceTry: '-1000.00 TRY',
      },
    ],
    customRowsByReportCode: allCustomRowsB,
    customSummaryByReportCode: {
      'RPT-28': { passiveLeaseRentTry: '100000.00' },
    },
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

    it('fails closed when liveState is omitted and hydrates real SQL aggregations without synthetic multipliers', async () => {
      expect(() =>
        executeCanonicalReportFamily('RPT-01', {
          tenantId: 'tenant-resort-01',
          viewIndex: 0,
        }),
      ).toThrow(/UNHYDRATED_REPORT_EXECUTION_FORBIDDEN/);

      // Also verify RPT-01 Views 1..3 recalculate dynamically across Snapshot A -> B
      const histA = executeCanonicalReportView('RPT-01', { viewIndex: 1, businessDate: '2026-11-12', liveState: snapshotA });
      const histB = executeCanonicalReportView('RPT-01', { viewIndex: 1, businessDate: '2026-11-12', liveState: snapshotB });
      expect(histA.summaryTotals.totalSoldRooms).toBe('720'); // 350 + 370
      expect(histB.summaryTotals.totalSoldRooms).toBe('810'); // 400 + 410

      const paceA = executeCanonicalReportView('RPT-01', { viewIndex: 2, liveState: snapshotA });
      const paceB = executeCanonicalReportView('RPT-01', { viewIndex: 2, liveState: snapshotB });
      expect(paceA.summaryTotals.totalOtbRooms).toBe('9000');
      expect(paceB.summaryTotals.totalOtbRooms).toBe('11200');

      const segB = executeCanonicalReportView('RPT-01', { viewIndex: 3, liveState: snapshotB });
      expect(segB.rows).toHaveLength(2);
      expect(segB.summaryTotals.totalRoomNights).toBe('410');
    });

    it('hydrates LiveResortReportDataSource from PostgreSQL queries with real departmental profit, undistributed opex, and metered water', async () => {
      const mockDb = {
        query: async <T = unknown>(sql: string) => {
          if (sql.includes('hydrate:units')) {
            return { rows: [{ total_units: '120', ooo_units: '5', oos_units: '2' }] as T[] };
          }
          if (sql.includes('hydrate:folio_summary')) {
            return {
              rows: [
                {
                  net_room_rev: '420000.00',
                  total_net_rev: '650000.00',
                  dept_exp: '140000.00',
                  undistrib_exp: '95000.00',
                  total_debit: '700000.00',
                  total_credit: '700000.00',
                },
              ] as T[],
            };
          }
          if (sql.includes('hydrate:stays')) {
            return { rows: [{ sold_nights: '95', kbs_pending: '3', kbs_submitted: '92' }] as T[] };
          }
          if (sql.includes('hydrate:pos')) {
            return { rows: [{ open_checks: '4', pos_net_rev: '48500.00' }] as T[] };
          }
          if (sql.includes('hydrate:wms')) {
            return { rows: [{ expiring_lots: '2' }] as T[] };
          }
          if (sql.includes('hydrate:spa')) {
            return { rows: [{ spa_cnt: '14', spa_rev: '28000.00' }] as T[] };
          }
          if (sql.includes('hydrate:timeshare')) {
            return { rows: [{ active_cnt: '45', cayma_cnt: '1' }] as T[] };
          }
          if (sql.includes('hydrate:senet')) {
            return { rows: [{ overdue_cnt: '3' }] as T[] };
          }
          if (sql.includes('hydrate:cmms')) {
            return { rows: [{ open_wo: '7' }] as T[] };
          }
          if (sql.includes('hydrate:engineering_energy')) {
            return { rows: [{ elec_kwh: '1850.50', geo_m3: '240.00' }] as T[] };
          }
          if (sql.includes('hydrate:utility_sub_meter')) {
            return { rows: [{ water_liters: '19450.00', meter_elec_kwh: '0.00' }] as T[] };
          }
          if (sql.includes('hydrate:night_audit')) {
            return {
              rows: [{ guest_bal: '150000.00', city_bal: '85000.00', deposit_bal: '45000.00' }] as T[],
            };
          }
          if (sql.includes('hydrate:historical_daily')) {
            return {
              rows: [
                { date_iso: '2026-11-20', available_rooms: 115, sold_rooms: 90, net_room_rev: '400000.00', total_net_rev: '610000.00' },
              ] as T[],
            };
          }
          if (sql.includes('hydrate:stly_summary')) {
            return {
              rows: [{ stly_sold_rooms: '80', stly_net_room_rev: '320000.00', stly_total_net_rev: '500000.00', stly_dept_exp: '110000.00', stly_undistrib_exp: '80000.00' }] as T[],
            };
          }
          if (sql.includes('hydrate:budget_summary')) {
            return { rows: [{ budget_rooms: '100', budget_rev: '600000.00', demand_weight_index: '1.10' }] as T[] };
          }
          if (sql.includes('hydrate:forecast_horizons')) {
            return { rows: [{ horizon_window: '+1..+30 Days (Short Term)', forecast_available_rooms: 3450, otb_rooms: 2100, expected_revenue_try: '10500000.00' }] as T[] };
          }
          if (sql.includes('hydrate:segment_mix')) {
            return { rows: [{ segment_name: 'DIRECT_WEB', channel_category: 'DIRECT', sold_room_nights: 95, net_revenue_try: '420000.00' }] as T[] };
          }
          if (sql.includes('hydrate:audit_trail')) {
            return {
              rows: [
                {
                  event_id: 'EVT-901',
                  timestamp_iso: '2026-11-21T08:00:00Z',
                  action_type: 'OVERRIDE',
                  actor_user_id: 'staff-1',
                  supervisor_pin_user: 'mgr-1',
                  target_entity: 'folio/1',
                  original_value_try: '1000.00 TRY',
                  adjusted_value_try: '900.00 TRY',
                  variance_try: '-100.00 TRY',
                  reason_code: 'RECOVERY',
                },
              ] as T[],
            };
          }
          return { rows: [] as T[] };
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
      // 650,000.00 - 140,000.00 = 510,000.00 (real SQL subtraction, NOT * 0.60!)
      expect(hydrated.departmentalProfitTry).toBe('510000.00');
      expect(hydrated.undistributedOperatingExpensesTry).toBe('95000.00');
      // Metered from utility_sub_meter_reading (NOT 95 * 200 = 19,000!)
      expect(hydrated.waterLiters).toBe(19450);
      expect(hydrated.activeDevremulkContractsCount).toBe(45);
      expect(hydrated.historicalDailyRows).toHaveLength(1);
      expect(hydrated.forecastHorizonRows).toHaveLength(1);
      expect(hydrated.segmentMixRows).toHaveLength(1);
      expect(hydrated.auditTrailRows).toHaveLength(1);

      const dynamicReport = generateCanonicalReportFamily('RPT-01', {
        tenantId: '00000000-0000-4000-8000-000000000001',
        businessDate: '2026-11-21',
        liveState: hydrated,
      });
      expect(dynamicReport.generatedAtIso).not.toBe('2026-11-12T13:00:00.000Z');
      expect(dynamicReport.summaryTotals.availableRooms).toBe('115');
      expect(dynamicReport.summaryTotals.gop).toBe('415000.00 TRY'); // 510,000 - 95,000

      const explicitTs = generateCanonicalReportFamily('RPT-01', {
        generatedAtIso: '2026-11-21T09:15:00.000Z',
        liveState: hydrated,
      });
      expect(explicitTs.generatedAtIso).toBe('2026-11-21T09:15:00.000Z');
    });
  });
});
