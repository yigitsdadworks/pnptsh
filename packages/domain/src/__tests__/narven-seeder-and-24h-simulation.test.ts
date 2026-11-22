import { describe, expect, it } from 'vitest';
import {
  NarvenResortDatasetSeeder,
  Narven24HourOperationalSimulator,
  Complete32ReportFamiliesEngine,
  extractZipEntriesFromXlsxBuffer,
} from '../index.js';

describe('Wave 38: Deterministic Narven Thermal Town Dataset Seeder & 24-Hour Operational Day Simulator', () => {
  it('1. seeds all 4 canonical Narven VKN entities with statutory roles and intercompany accounts', () => {
    const dataset = NarvenResortDatasetSeeder.seedCanonicalNarvenCampus();

    expect(dataset.tenantId).toBe('tenant-narven-bolu-01');
    expect(dataset.businessDate).toBe('2026-11-12');
    expect(dataset.vknEntities).toHaveLength(4);

    const vkns = dataset.vknEntities.map((e) => e.vkn);
    expect(vkns).toEqual([
      '9990001111',
      '9990002222',
      '9990003333',
      '9990004444',
    ]);
  });

  it('2. seeds physical Lock-Off topology across BLOCK-A1, BLOCK-B2, BLOCK-C3 scaling from 48 to 450 units', () => {
    const defaultSeed = NarvenResortDatasetSeeder.seedCanonicalNarvenCampus();
    expect(defaultSeed.seededUnitCount).toBe(48);
    expect(defaultSeed.physicalUnits).toHaveLength(48);
    expect(defaultSeed.blocks).toEqual(['BLOCK-A1', 'BLOCK-B2', 'BLOCK-C3']);
    expect(defaultSeed.lockOffPairs.length).toBeGreaterThanOrEqual(12);

    const firstPair = defaultSeed.lockOffPairs[0]!;
    expect(firstPair.parentRoomNumber).toBe('101');
    expect(firstPair.suiteChildRoomNumber).toBe('102');
    expect(firstPair.studioChildRoomNumber).toBe('103');

    const fullScaleSeed = NarvenResortDatasetSeeder.seedCanonicalNarvenCampus({
      unitCount: 450,
    });
    expect(fullScaleSeed.seededUnitCount).toBe(450);
    expect(fullScaleSeed.physicalUnits).toHaveLength(450);
  });

  it('3. seeds Law 634 KMK Art. 57/59 Devremülk co-owner deeds (15d period, 24 annual periods, 1/24 share, 1/10800 Arsa Payı)', () => {
    const dataset = NarvenResortDatasetSeeder.seedCanonicalNarvenCampus();
    expect(dataset.devremulkDeeds.length).toBeGreaterThanOrEqual(12);

    for (const deed of dataset.devremulkDeeds) {
      expect(deed.sellerVknId).toBe('9990003333');
      expect(deed.periodDurationDays).toBe(15);
      expect(deed.annualPeriodsCount).toBe(24);
      expect(deed.unitShare).toBe('1/24');
      expect(deed.resortArsaPayi).toBe('1/10800');
      expect(deed.unitShareRational.toFractionString()).toBe('1/24');
      expect(deed.resortArsaPayiRational.toFractionString()).toBe('1/10800');
    }
  });

  it('4. seeds B2B Tour Operator Allotment Contracts (ETS Tur, Jolly Tur, TUI Europe) and F&B/Spa topology', () => {
    const dataset = NarvenResortDatasetSeeder.seedCanonicalNarvenCampus();

    expect(dataset.b2bAllotmentContracts.map((c) => c.operatorName)).toEqual([
      'ETS Tur',
      'Jolly Tur',
      'TUI Europe',
    ]);
    for (const contract of dataset.b2bAllotmentContracts) {
      expect(contract.spoRules.length).toBeGreaterThanOrEqual(2);
      expect(contract.childAgeBrackets[0]?.minMonths).toBe(0);
      expect(
        contract.childAgeBrackets[contract.childAgeBrackets.length - 1]?.maxMonths,
      ).toBe(215);
    }

    expect(dataset.fnbOutlets.map((o) => o.outletCode)).toEqual([
      'OUTLET-MAIN-REST',
      'OUTLET-SPA-CAFE',
      'OUTLET-LOBBY-BAR',
    ]);
    expect(dataset.spaCabins.length).toBeGreaterThanOrEqual(3);
    expect(dataset.spaTherapists.length).toBeGreaterThanOrEqual(2);
  });

  it('5. executes Phases 1..4 of the 24-hour simulator (Arrivals/KBS/Keys, Lock-Off & 8-Step Waterfall, POS/KDS Room Charge, Housekeeping)', () => {
    const sim = Narven24HourOperationalSimulator.runFull24HourCycle();

    expect(sim.phases).toHaveLength(8);

    // Phase 1
    expect(sim.phase1ArrivalsAndKbs.checkedInCount).toBe(4);
    expect(sim.phase1ArrivalsAndKbs.kbsNotificationsStaged).toHaveLength(4);
    expect(sim.phase1ArrivalsAndKbs.encodedRoomKeys).toHaveLength(4);

    // Phase 2
    expect(sim.phase2LockOffAndPricing.parentRoomNumber).toBe('101');
    expect(sim.phase2LockOffAndPricing.occupiedChildRoomNumber).toBe('102');
    expect(sim.phase2LockOffAndPricing.isParentRoom101Locked).toBe(true);
    expect(sim.phase2LockOffAndPricing.parentRoom101BlockReason).toBe(
      'LOCKED_BY_CHILD',
    );
    expect(sim.phase2LockOffAndPricing.isSiblingRoom103Sellable).toBe(true);
    expect(sim.phase2LockOffAndPricing.netBaseMinor > 0n).toBe(true);
    // Business date 2026-11-12 falls under Presidential Decree 11263 (1% KV = netBase / 100)
    expect(sim.phase2LockOffAndPricing.konaklamaVergisi2PctMinor * 100n).toBe(
      sim.phase2LockOffAndPricing.netBaseMinor,
    );
    expect(sim.phase2LockOffAndPricing.kdv10PctMinor * 10n).toBe(
      sim.phase2LockOffAndPricing.netBaseMinor,
    );

    // Phase 3
    expect(sim.phase3MultiVknPosAndKds.outletCode).toBe('OUTLET-MAIN-REST');
    expect(sim.phase3MultiVknPosAndKds.outletSellerVkn).toBe('9990004444');
    expect(sim.phase3MultiVknPosAndKds.hotelFolioWindow1Vkn).toBe('9990001111');
    expect(sim.phase3MultiVknPosAndKds.coursesFiredCount).toBe(3);
    expect(sim.phase3MultiVknPosAndKds.kdsTicketsBumpedCount).toBe(3);
    expect(sim.phase3MultiVknPosAndKds.intercompanyBalanced).toBe(true);

    // Phase 4
    expect(sim.phase4HousekeepingAndQueue.transitionTrace).toEqual([
      'DIRTY',
      'CLEANING_IN_PROGRESS',
      'CLEAN',
      'INSPECTED',
    ]);
    expect(sim.phase4HousekeepingAndQueue.departedRoomsTurnedOverCount).toBeGreaterThan(0);
    expect(sim.phase4HousekeepingAndQueue.releasedQueuedArrivalsCount).toBe(2);
  });

  it('6. executes Phases 5..6 (Spa 5D & Health Tourism 0% KDV 13/l Gate, Devremülk Stopaj/Aidat Mahsup, EPDK 1:1 Sub-Meter & KMK Art. 31 Assembly)', () => {
    const sim = Narven24HourOperationalSimulator.runFull24HourCycle();

    // Phase 5
    expect(sim.phase5SpaAndHealthTourism.spaBookingValidation.valid).toBe(true);
    expect(sim.phase5SpaAndHealthTourism.healthTourismExemption.isExempt).toBe(
      true,
    );
    expect(sim.phase5SpaAndHealthTourism.effectiveKdvRatePct).toBe('0.00');
    expect(sim.phase5SpaAndHealthTourism.statutoryExemptionCode).toBe('325');
    expect(sim.phase5SpaAndHealthTourism.statutoryBasis).toBe(
      '3065 KDV Art. 13/l',
    );

    // Phase 6
    const mahsup = sim.phase6DevremulkMahsupEpdkAndKmk.rentalPoolAidatMahsup;
    expect(mahsup.stopajWithholdingCode).toBe('041');
    expect(mahsup.stopaj20PctMinor * 5n).toBe(mahsup.grossRentalProceedsMinor);
    expect(
      mahsup.netRentalAfterStopajMinor - mahsup.hoaAidatDebtOffsetMinor,
    ).toBe(mahsup.netOwnerPayoutMinor);

    const epdk = sim.phase6DevremulkMahsupEpdkAndKmk.epdkSubMeterReflection;
    expect(epdk.statutoryCompliance.epdkZeroMarkupEnforced).toBe(true);
    expect(epdk.residualGrossKurus).toBe(0n);

    const kmk = sim.phase6DevremulkMahsupEpdkAndKmk.kmkGeneralAssembly;
    expect(kmk.oneThirdVotingCapEnforced).toBe(true);
    expect(kmk.cappedProxyVotesAllowed).toBe(15);
    expect(kmk.boardMembersExcludedOnIbra).toBe(true);
    expect(kmk.excludedBoardMemberDeedIds).toHaveLength(2);
    expect(kmk.resolutionPassed).toBe(true);
  });

  it('7. executes Phase 7 Night Audit Roll (2026-11-12 -> 2026-11-13) with strict zero-float Trial Balance and UBL-TR 2.1 staging', () => {
    const sim = Narven24HourOperationalSimulator.runFull24HourCycle();

    expect(sim.businessDateBeforeRoll).toBe('2026-11-12');
    expect(sim.businessDateAfterRoll).toBe('2026-11-13');
    expect(sim.phase7NightAuditRoll.stagesExecuted).toHaveLength(10);
    expect(
      sim.phase7NightAuditRoll.nightAuditPipelineResult.isCompletedSuccessfully,
    ).toBe(true);

    expect(sim.trialBalance.isBalanced).toBe(true);
    expect(sim.trialBalance.varianceMinor).toBe(0n);
    expect(sim.trialBalance.totalDebitMinor).toBe(
      sim.trialBalance.totalCreditMinor,
    );
    expect(sim.trialBalance.totalDebitMinor > 0n).toBe(true);

    expect(sim.phase7NightAuditRoll.vuk7DayAgingEvaluations[0]?.status).toBe(
      'COMPLIANT_OPEN',
    );
    expect(sim.phase7NightAuditRoll.sampleUblTrXml).toContain(
      '<cbc:UBLVersionID>2.1</cbc:UBLVersionID>',
    );
  });

  it('8. executes Phase 8 populating all 32 Report Families (142 views) and compiling valid %PDF-1.4 and PK\\x03\\x04 .xlsx buffers', () => {
    const sim = Narven24HourOperationalSimulator.runFull24HourCycle();

    expect(sim.phase8ReportsAndBinaries.totalFamiliesCount).toBe(32);
    expect(sim.phase8ReportsAndBinaries.totalViewsCount).toBe(142);
    expect(sim.reportFamiliesSummary.reports).toHaveLength(32);
    expect(sim.all142Views).toHaveLength(142);

    const flashReport = sim.reportFamiliesSummary.reports[0]!;
    expect(flashReport.reportCode).toBe('RPT-01');
    expect(flashReport.isLiveStateHydrated).toBe(true);
    expect(flashReport.rows.length).toBeGreaterThan(0);

    // Verify %PDF-1.4 header and %%EOF footer
    const pdfStr = sim.nightAuditPdfBuffer.toString('latin1');
    expect(pdfStr.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfStr.includes('%%EOF')).toBe(true);

    // Verify PK\x03\x04 .xlsx archive header and inner worksheet XML
    expect(sim.nightAuditXlsxBuffer.subarray(0, 4).toString('binary')).toBe(
      'PK\x03\x04',
    );
    const entries = extractZipEntriesFromXlsxBuffer(sim.nightAuditXlsxBuffer);
    expect(entries.has('xl/workbook.xml')).toBe(true);
    expect(entries.has('xl/worksheets/sheet1.xml')).toBe(true);

    const allCodes = Array.from({ length: 30 }, (_, idx) => `RPT-${String(idx + 3).padStart(2, '0')}`);
    const customRowsByReportCode = Object.fromEntries(
      allCodes.map((code) => [code, [{ code, status: 'HYDRATED', businessDate: sim.businessDateAfterRoll }]]),
    );
    const verification = Complete32ReportFamiliesEngine.verifyAll({
      physicalRoomsCount: 48,
      oooRoomsCount: 2,
      oosRoomsCount: 1,
      soldRoomNights: 12,
      netRoomRevenueTry: '60000.00',
      totalNetRevenueTry: '95000.00',
      departmentalProfitTry: '60800.00',
      undistributedOperatingExpensesTry: '20900.00',
      totalFolioDebitTry: sim.trialBalance.totalDebitTry,
      totalFolioCreditTry: sim.trialBalance.totalCreditTry,
      electricityKwh: 1480,
      waterLiters: 32500,
      geothermalMwh: 9.4,
      historicalDailyRows: [
        { dateIso: sim.businessDateBeforeRoll, availableRooms: 46, soldRooms: 12, netRoomRevenueTry: '60000.00', totalNetRevenueTry: '95000.00' },
      ],
      forecastHorizonRows: [
        { horizonWindow: '+1..+30 Days (Short Term)', forecastAvailableRooms: 1380, otbRooms: 900, expectedRevenueTry: '4500000.00' },
      ],
      segmentMixRows: [
        { segmentName: 'DIRECT_WEB', channelCategory: 'DIRECT', soldRoomNights: 12, netRevenueTry: '60000.00' },
      ],
      auditTrailRows: [
        { eventId: 'AUD-1', actionType: 'NIGHT_AUDIT_SEAL', originalValueTry: '0.00 TRY', adjustedValueTry: '0.00 TRY', varianceTry: '0.00 TRY' },
      ],
      customRowsByReportCode,
    });
    expect(verification.allValid).toBe(true);
    expect(verification.totalFamiliesVerified).toBe(32);
    expect(verification.totalViewsVerified).toBe(142);
  });
});
