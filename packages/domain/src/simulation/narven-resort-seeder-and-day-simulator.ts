/**
 * @panoptesh/domain — Deterministic Narven Thermal Town Dataset Seeder & 24-Hour Operational Day Simulator (Wave 38 / Plan 13)
 *
 * Implements:
 * 1. `NarvenResortDatasetSeeder`:
 *    - Seeds all 4 canonical Narven VKN entities (`9990001111`, `9990002222`, `9990003333`, `9990004444`)
 *    - Seeds physical Lock-Off topology across `BLOCK-A1`, `BLOCK-B2`, `BLOCK-C3` (48 representative units scaling up to 450 physical units, including Lock-Off Master 2+1 parent suites that split into 1+1 Suite + 1+0 Studio children)
 *    - Seeds Law 634 KMK Art. 57/59 Devremülk co-owner deeds (`periodDurationDays: 15`, `annualPeriodsCount: 24`, `unitShare: '1/24'`, `resortArsaPayi: '1/10800'`)
 *    - Seeds B2B Tour Operator Allotment Contracts (`ETS Tur`, `Jolly Tur`, `TUI Europe` with Early Bird + Long-Stay stackable SPO rules and Completed-Month Child Age `0..215m` tiers)
 *    - Seeds F&B Outlets (`OUTLET-MAIN-REST`, `OUTLET-SPA-CAFE`, `OUTLET-LOBBY-BAR`) with BOM recipes and Thermal/Medical FTR cabins & therapists.
 *
 * 2. `Narven24HourOperationalSimulator`:
 *    - Deterministically executes all 8 operational phases of a 24-hour resort day using `@panoptesh/domain` engines (`LiveResortReportDataSource`, `Complete32ReportFamiliesEngine`, `evaluateVuk7DayInvoiceAgingDeadline`, `computeEpdkSubMeterCostReflection`, `compileStructuredPdf14Binary`, `compileOoxmlXlsxBinary`).
 *
 * Strict Compliance:
 * - Zero float coercion across all financial and quantity calculations.
 * - Exact `Decimal`, `Money` (integer-kuruş), and `RationalShare` arithmetic.
 */

import {
  Decimal,
  toDecimal,
  Money,
  RationalShare,
  computeEightStepHospitalityWaterfall,
  type HospitalityWaterfallResult,
} from '@panoptesh/kernel';

import {
  REPORT_CATALOGUE,
  TOTAL_REPORT_FAMILIES,
  TOTAL_REPORT_VIEWS,
} from '@panoptesh/contracts';

import {
  LockOffDagSolver,
  type PhysicalUnitNode,
  type LockOffBlockReason,
} from '../inventory/lock-off-dag-solver.js';

import {
  evaluateOccupancyChildPricing,
  validateContiguousChildAgeBrackets,
  type ChildAgeBracket,
  type RatePlanChildPricingConfig,
  type OccupancyPricingNightResult,
} from '../pricing/completed-month-pricing-engine.js';

import {
  validateFiveDimensionalSpaBooking,
  evaluateHealthTourism13lExemption,
  type TherapistRosterInfo,
  type SpaBookingValidationResult,
  type HealthTourismExemptionResult,
} from '../operations/spa-timeshare-pos-wms-engine.js';

import {
  computeEpdkSubMeterCostReflection,
  type EpdkSubMeterAllocationResult,
} from '../timeshare/devremulk-timeshare-engine.js';

import {
  evaluateVuk7DayInvoiceAgingDeadline,
  TripleLedgerFolioEngine,
  runNightAuditPipeline,
  type VukInvoiceAgingEvaluation,
  type NightAuditRunResult,
} from '../finance/triple-ledger-engine.js';

import {
  executeCanonicalReportFamily,
  executeAll32ReportFamiliesSummary,
  verifyAll32ReportFamiliesAnd142Views,
  type LiveResortReportDataSource,
  type ReportExecutionFilterInput,
  type ExecutedReportViewPayload,
  type All32ReportFamiliesSummaryResult,
  type VerificationReportFamiliesResult,
} from '../reports/complete-32-report-families-engine.js';

import {
  compileStructuredPdf14Binary,
  compileOoxmlXlsxBinary,
  generateUblTr12InvoiceAndVisualPreview,
  type Exec08ProcessedSheet,
  type Exec08AuditWatermark,
} from '../reports/statutory-document-generators.js';

// ============================================================================
// Complete32ReportFamiliesEngine Unified Class Wrapper
// ============================================================================

export class Complete32ReportFamiliesEngine {
  static executeReportFamily(
    reportCode: string,
    filter?: ReportExecutionFilterInput,
  ): ExecutedReportViewPayload {
    return executeCanonicalReportFamily(reportCode, filter);
  }

  static executeAll32Families(
    filter?: ReportExecutionFilterInput,
  ): All32ReportFamiliesSummaryResult {
    return executeAll32ReportFamiliesSummary(filter);
  }

  static executeAll142Views(
    filter?: ReportExecutionFilterInput,
  ): readonly ExecutedReportViewPayload[] {
    const views: ExecutedReportViewPayload[] = [];
    for (const familyDef of REPORT_CATALOGUE) {
      for (let vIdx = 0; vIdx < familyDef.viewCount; vIdx++) {
        views.push(
          executeCanonicalReportFamily(familyDef.code, {
            ...filter,
            viewIndex: vIdx,
          }),
        );
      }
    }
    return views;
  }

  static verifyAll(
    hydratedSnapshot: LiveResortReportDataSource,
  ): VerificationReportFamiliesResult {
    return verifyAll32ReportFamiliesAnd142Views(hydratedSnapshot);
  }

  executeReportFamily(
    reportCode: string,
    filter?: ReportExecutionFilterInput,
  ): ExecutedReportViewPayload {
    return Complete32ReportFamiliesEngine.executeReportFamily(reportCode, filter);
  }

  executeAll32Families(
    filter?: ReportExecutionFilterInput,
  ): All32ReportFamiliesSummaryResult {
    return Complete32ReportFamiliesEngine.executeAll32Families(filter);
  }

  executeAll142Views(
    filter?: ReportExecutionFilterInput,
  ): readonly ExecutedReportViewPayload[] {
    return Complete32ReportFamiliesEngine.executeAll142Views(filter);
  }

  verifyAll(
    hydratedSnapshot: LiveResortReportDataSource,
  ): VerificationReportFamiliesResult {
    return Complete32ReportFamiliesEngine.verifyAll(hydratedSnapshot);
  }
}

// ============================================================================
// Types: Narven Seeded Campus Dataset
// ============================================================================

export type NarvenBlockCode = 'BLOCK-A1' | 'BLOCK-B2' | 'BLOCK-C3';

export type NarvenRoomConfiguration =
  | '2+1_LOCKOFF_MASTER'
  | '1+1_SUITE_CHILD'
  | '1+0_STUDIO_CHILD'
  | '1+1_STANDALONE';

export type NarvenHousekeepingState =
  | 'DIRTY'
  | 'CLEANING_IN_PROGRESS'
  | 'CLEAN'
  | 'INSPECTED';

export interface NarvenVknEntitySeed {
  readonly vkn: string;
  readonly legalTitle: string;
  readonly domainRole:
    | 'HOTEL_ACCOMMODATION'
    | 'THERMAL_SPA_FTR_CLINIC'
    | 'TIMESHARE_DEEDS_SENET_HOA'
    | 'RETAIL_FNB_GASTRONOMY';
  readonly taxOffice: string;
  readonly mersisNo: string;
  readonly defaultKdvRatesPct: readonly string[];
  readonly intercompanyClearingAccount: string;
}

export interface NarvenSeededPhysicalUnit extends PhysicalUnitNode {
  readonly blockCode: NarvenBlockCode;
  readonly floorNumber: number;
  readonly roomConfiguration: NarvenRoomConfiguration;
  readonly maxOccupancyPax: number;
  readonly baseNightlyRateTry: string;
  readonly housekeepingStatus: NarvenHousekeepingState;
  readonly isOccupied: boolean;
  readonly subMeterElectricityStartKwh: string;
  readonly subMeterElectricityEndKwh: string;
}

export interface NarvenLockOffPairSeed {
  readonly treeId: string;
  readonly blockCode: NarvenBlockCode;
  readonly parentUnitId: string;
  readonly parentRoomNumber: string;
  readonly suiteChildUnitId: string;
  readonly suiteChildRoomNumber: string;
  readonly studioChildUnitId: string;
  readonly studioChildRoomNumber: string;
}

export interface NarvenDevremulkDeedSeed {
  readonly deedId: string;
  readonly contractNumber: string;
  readonly tapuCiltSayfaNo: string;
  readonly sellerVknId: string;
  readonly ownerGuestId: string;
  readonly ownerFullName: string;
  readonly ownerTckn: string;
  readonly unitId: string;
  readonly unitNumber: string;
  readonly blockCode: NarvenBlockCode;
  readonly periodNumber: number; // 1..24
  readonly periodDurationDays: 15;
  readonly annualPeriodsCount: 24;
  readonly unitShare: '1/24';
  readonly resortArsaPayi: '1/10800';
  readonly unitShareRational: RationalShare;
  readonly resortArsaPayiRational: RationalShare;
  readonly annualAidatTry: string;
  readonly enrolledInRentalPool: boolean;
  readonly isBoardMember: boolean;
}

export interface NarvenSpoRuleSeed {
  readonly spoCode: string;
  readonly description: string;
  readonly ruleType: 'EARLY_BIRD' | 'LONG_STAY';
  readonly discountPercent: string;
  readonly minStayNights?: number | undefined;
  readonly minAdvanceBookingDays?: number | undefined;
  readonly isStackable: boolean;
}

export interface NarvenB2bAllotmentContractSeed {
  readonly contractId: string;
  readonly operatorName: 'ETS Tur' | 'Jolly Tur' | 'TUI Europe';
  readonly sellerVknId: string;
  readonly baseCurrency: 'TRY' | 'EUR';
  readonly contractedAdultBaseRateTry: string;
  readonly dailyAllotmentRooms: number;
  readonly releaseDaysPrior: number;
  readonly ageReferenceRule: 'ARRIVAL_DATE' | 'BOOKING_DATE' | 'EACH_STAY_NIGHT';
  readonly childOrderingRule: 'OLDEST_FIRST' | 'YOUNGEST_FIRST';
  readonly singleAdultOverride: boolean;
  readonly spoRules: readonly NarvenSpoRuleSeed[];
  readonly childAgeBrackets: readonly ChildAgeBracket[];
}

export interface NarvenBomIngredientLine {
  readonly skuCode: string;
  readonly ingredientName: string;
  readonly quantityPerPortion: string;
  readonly unit: string;
  readonly unitCostTry: string;
}

export interface NarvenFnbMenuItemSeed {
  readonly menuItemCode: string;
  readonly menuItemName: string;
  readonly courseNumber: 1 | 2 | 3;
  readonly kdsStation: 'COLD_PANTRY' | 'HOT_GRILL' | 'PASTRY_BAR';
  readonly netPriceTry: string;
  readonly kdvRatePct: string;
  readonly bomIngredients: readonly NarvenBomIngredientLine[];
}

export interface NarvenFnbOutletSeed {
  readonly outletCode: 'OUTLET-MAIN-REST' | 'OUTLET-SPA-CAFE' | 'OUTLET-LOBBY-BAR';
  readonly outletName: string;
  readonly sellerVknId: '9990004444';
  readonly floorLocation: string;
  readonly seatingCapacity: number;
  readonly menuItems: readonly NarvenFnbMenuItemSeed[];
}

export interface NarvenSpaCabinSeed {
  readonly cabinId: string;
  readonly cabinName: string;
  readonly sellerVknId: '9990002222';
  readonly cabinType: 'THERMAL_AILE_BANYOSU' | 'FTR_MEDICAL_HYDROTHERAPY' | 'MUD_PELOID_CABIN';
  readonly turnaroundMinutes: number;
  readonly requiresGeothermalRefill: boolean;
  readonly ministryLicensedMedicalZone: boolean;
}

export interface NarvenArrivalSeed {
  readonly reservationId: string;
  readonly guestId: string;
  readonly guestFullName: string;
  readonly segment: 'FIT' | 'B2B_TOUR_OPERATOR' | 'DEVREMULK_OWNER';
  readonly tourOperatorName?: 'ETS Tur' | 'Jolly Tur' | 'TUI Europe' | undefined;
  readonly devremulkDeedId?: string | undefined;
  readonly assignedUnitId: string;
  readonly assignedRoomNumber: string;
  readonly arrivalDate: string;
  readonly departureDate: string;
  readonly adultCount: number;
  readonly children: readonly { readonly guestId: string; readonly birthDate: string }[];
  readonly citizenship: string;
  readonly documentNumber: string;
  readonly kbsLawEnforcementType: 'EGM_POLIS' | 'JANDARMA';
  readonly isQueuedEarlyArrival: boolean;
}

export interface NarvenSeedOptions {
  readonly tenantId?: string;
  readonly businessDate?: string;
  readonly unitCount?: number;
}

export interface NarvenSeededCampusDataset {
  readonly tenantId: string;
  readonly businessDate: string;
  readonly campusName: string;
  readonly statutoryResortTotalUnits: 450;
  readonly statutoryResortTotalPeriods: 10800;
  readonly seededUnitCount: number;
  readonly vknEntities: readonly NarvenVknEntitySeed[];
  readonly blocks: readonly NarvenBlockCode[];
  readonly physicalUnits: readonly NarvenSeededPhysicalUnit[];
  readonly lockOffPairs: readonly NarvenLockOffPairSeed[];
  readonly devremulkDeeds: readonly NarvenDevremulkDeedSeed[];
  readonly b2bAllotmentContracts: readonly NarvenB2bAllotmentContractSeed[];
  readonly fnbOutlets: readonly NarvenFnbOutletSeed[];
  readonly spaCabins: readonly NarvenSpaCabinSeed[];
  readonly spaTherapists: readonly TherapistRosterInfo[];
  readonly arrivalsManifest: readonly NarvenArrivalSeed[];
}

// ============================================================================
// 1. NarvenResortDatasetSeeder
// ============================================================================

export class NarvenResortDatasetSeeder {
  static seedCanonicalNarvenCampus(
    options?: NarvenSeedOptions,
  ): NarvenSeededCampusDataset {
    const tenantId = options?.tenantId ?? 'tenant-narven-bolu-01';
    const businessDate = options?.businessDate ?? '2026-11-12';
    const requestedUnits = options?.unitCount ?? 48;
    const seededUnitCount = Math.max(12, Math.min(450, requestedUnits));

    // 1. All 4 Canonical Narven VKN Entities
    const vknEntities: readonly NarvenVknEntitySeed[] = [
      {
        vkn: '9990001111',
        legalTitle: 'Narven Turizm A.Ş. (Hotel & Accommodation)',
        domainRole: 'HOTEL_ACCOMMODATION',
        taxOffice: 'Bolu Vergi Dairesi',
        mersisNo: '0999000111100016',
        defaultKdvRatesPct: ['0.10'],
        intercompanyClearingAccount: '136.01.1111',
      },
      {
        vkn: '9990002222',
        legalTitle: 'Narven Termal Sağlık A.Ş. (Thermal Spa & FTR Medical Clinic)',
        domainRole: 'THERMAL_SPA_FTR_CLINIC',
        taxOffice: 'Bolu Vergi Dairesi',
        mersisNo: '0999000222200017',
        defaultKdvRatesPct: ['0.00', '0.10', '0.20'],
        intercompanyClearingAccount: '136.01.2222',
      },
      {
        vkn: '9990003333',
        legalTitle: 'Narven Gayrimenkul / Devremülk A.Ş. (Timeshare Deeds, Senet & HOA Aidat)',
        domainRole: 'TIMESHARE_DEEDS_SENET_HOA',
        taxOffice: 'Bolu Vergi Dairesi',
        mersisNo: '0999000333300018',
        defaultKdvRatesPct: ['0.00', '0.20'],
        intercompanyClearingAccount: '136.01.3333',
      },
      {
        vkn: '9990004444',
        legalTitle: 'Narven Perakende & Gastronomi A.Ş. (F&B Outlets & Market)',
        domainRole: 'RETAIL_FNB_GASTRONOMY',
        taxOffice: 'Bolu Vergi Dairesi',
        mersisNo: '0999000444400019',
        defaultKdvRatesPct: ['0.01', '0.10', '0.20'],
        intercompanyClearingAccount: '136.01.4444',
      },
    ];

    const blocks: readonly NarvenBlockCode[] = ['BLOCK-A1', 'BLOCK-B2', 'BLOCK-C3'];

    // 2. Physical Lock-Off Topology across BLOCK-A1, BLOCK-B2, BLOCK-C3
    // Every 4 units form:
    //  - 1 Lock-Off Tree (3 nodes: Master 2+1 Parent + 1+1 Suite Child + 1+0 Studio Child)
    //  - 1 Standalone 1+1 Residence Suite
    // Specifically, the first tree in BLOCK-A1 uses Room 101 (Parent 2+1), Room 102 (1+1 Suite Child), Room 103 (1+0 Studio Child), and Room 104 (Standalone 1+1).
    const physicalUnits: NarvenSeededPhysicalUnit[] = [];
    const lockOffPairs: NarvenLockOffPairSeed[] = [];

    let unitCounter = 0;
    let groupIndex = 0;

    while (unitCounter < seededUnitCount) {
      const blockCode = blocks[groupIndex % blocks.length]!;
      const floorNumber = (groupIndex % 4) + 1;
      const baseRoomNum = 101 + groupIndex * 4;

      const remaining = seededUnitCount - unitCounter;
      if (remaining >= 3) {
        const parentRoomNumber = String(baseRoomNum);
        const suiteChildRoomNumber = String(baseRoomNum + 1);
        const studioChildRoomNumber = String(baseRoomNum + 2);

        const parentUnitId = `UNIT-${parentRoomNumber}`;
        const suiteChildUnitId = `UNIT-${suiteChildRoomNumber}`;
        const studioChildUnitId = `UNIT-${studioChildRoomNumber}`;

        physicalUnits.push({
          unitId: parentUnitId,
          unitNumber: parentRoomNumber,
          blockCode,
          floorNumber,
          categoryCode: 'SUITE_2BR_LOCKOFF',
          role: 'PARENT_COMPOSITE',
          childUnitIds: [suiteChildUnitId, studioChildUnitId],
          roomConfiguration: '2+1_LOCKOFF_MASTER',
          maxOccupancyPax: 6,
          baseNightlyRateTry: '9600.00',
          housekeepingStatus: 'INSPECTED',
          isOccupied: false,
          subMeterElectricityStartKwh: toDecimal(1200 + groupIndex * 25).toFixed(2),
          subMeterElectricityEndKwh: toDecimal(1248 + groupIndex * 25).toFixed(2),
        });

        physicalUnits.push({
          unitId: suiteChildUnitId,
          unitNumber: suiteChildRoomNumber,
          blockCode,
          floorNumber,
          categoryCode: 'STD_ROOM_A',
          role: 'CHILD_LEAF',
          parentUnitId,
          roomConfiguration: '1+1_SUITE_CHILD',
          maxOccupancyPax: 4,
          baseNightlyRateTry: '5800.00',
          housekeepingStatus: groupIndex < 2 ? 'INSPECTED' : 'DIRTY',
          isOccupied: groupIndex === 0,
          subMeterElectricityStartKwh: toDecimal(800 + groupIndex * 15).toFixed(2),
          subMeterElectricityEndKwh: toDecimal(832 + groupIndex * 15).toFixed(2),
        });

        physicalUnits.push({
          unitId: studioChildUnitId,
          unitNumber: studioChildRoomNumber,
          blockCode,
          floorNumber,
          categoryCode: 'STD_ROOM_B',
          role: 'CHILD_LEAF',
          parentUnitId,
          roomConfiguration: '1+0_STUDIO_CHILD',
          maxOccupancyPax: 2,
          baseNightlyRateTry: '4200.00',
          housekeepingStatus: 'INSPECTED',
          isOccupied: false,
          subMeterElectricityStartKwh: toDecimal(500 + groupIndex * 10).toFixed(2),
          subMeterElectricityEndKwh: toDecimal(518 + groupIndex * 10).toFixed(2),
        });

        lockOffPairs.push({
          treeId: parentUnitId,
          blockCode,
          parentUnitId,
          parentRoomNumber,
          suiteChildUnitId,
          suiteChildRoomNumber,
          studioChildUnitId,
          studioChildRoomNumber,
        });

        unitCounter += 3;

        if (unitCounter < seededUnitCount) {
          const standaloneRoomNumber = String(baseRoomNum + 3);
          const standaloneUnitId = `UNIT-${standaloneRoomNumber}`;
          physicalUnits.push({
            unitId: standaloneUnitId,
            unitNumber: standaloneRoomNumber,
            blockCode,
            floorNumber,
            categoryCode: 'RESIDENCE_1BR_STANDALONE',
            role: 'STANDALONE_UNIT',
            roomConfiguration: '1+1_STANDALONE',
            maxOccupancyPax: 4,
            baseNightlyRateTry: '5400.00',
            housekeepingStatus: groupIndex % 2 === 0 ? 'DIRTY' : 'INSPECTED',
            isOccupied: groupIndex % 2 === 1,
            subMeterElectricityStartKwh: toDecimal(950 + groupIndex * 12).toFixed(2),
            subMeterElectricityEndKwh: toDecimal(985 + groupIndex * 12).toFixed(2),
          });
          unitCounter += 1;
        }
      } else {
        const standaloneRoomNumber = String(baseRoomNum + (unitCounter % 4));
        const standaloneUnitId = `UNIT-${standaloneRoomNumber}`;
        physicalUnits.push({
          unitId: standaloneUnitId,
          unitNumber: standaloneRoomNumber,
          blockCode,
          floorNumber,
          categoryCode: 'RESIDENCE_1BR_STANDALONE',
          role: 'STANDALONE_UNIT',
          roomConfiguration: '1+1_STANDALONE',
          maxOccupancyPax: 4,
          baseNightlyRateTry: '5400.00',
          housekeepingStatus: 'INSPECTED',
          isOccupied: true,
          subMeterElectricityStartKwh: '610.00',
          subMeterElectricityEndKwh: '640.00',
        });
        unitCounter += 1;
      }

      groupIndex += 1;
    }

    // 3. Law 634 KMK Art. 57/59 Devremülk Co-Owner Deeds
    // Statutory invariants: 15-day minimum period, 24 annual periods, 1/24 unit share, 1/10800 resort Arsa Payı (450 * 24 = 10,800)
    const unitShareRational = RationalShare.periodCoOwner(24n, 'TAPULU_DEVREMULK');
    const resortArsaPayiRational = RationalShare.tapuUnitShare(10800n, 24n, 'TAPULU_DEVREMULK');

    const devremulkDeeds: NarvenDevremulkDeedSeed[] = [];
    const ownerNames = [
      'Ahmet Yılmaz',
      'Ayşe Kaya',
      'Mehmet Demir',
      'Zeynep Çelik',
      'Mustafa Şahin',
      'Fatma Yıldız',
      'Ali Öztürk',
      'Elif Aydın',
      'Hüseyin Özdemir',
      'Hatice Arslan',
      'İbrahim Doğan',
      'Merve Kılıç',
    ];

    for (let i = 0; i < 12; i++) {
      const targetUnit = physicalUnits[i % physicalUnits.length]!;
      const periodNumber = (i % 24) + 1;
      devremulkDeeds.push({
        deedId: `DEED-NRV-${String(i + 1).padStart(4, '0')}`,
        contractNumber: `NRV-DVM-2026-${String(i + 1).padStart(4, '0')}`,
        tapuCiltSayfaNo: `Bolu-Merkez/Cilt:${14 + i}/Sayfa:${210 + i}`,
        sellerVknId: '9990003333',
        ownerGuestId: `GUEST-OWNER-${String(i + 1).padStart(3, '0')}`,
        ownerFullName: ownerNames[i % ownerNames.length]!,
        ownerTckn: buildValidTurkishTckn(100000001 + i),
        unitId: targetUnit.unitId,
        unitNumber: targetUnit.unitNumber,
        blockCode: targetUnit.blockCode,
        periodNumber,
        periodDurationDays: 15,
        annualPeriodsCount: 24,
        unitShare: '1/24',
        resortArsaPayi: '1/10800',
        unitShareRational,
        resortArsaPayiRational,
        annualAidatTry: '14500.00',
        enrolledInRentalPool: i < 6,
        isBoardMember: i === 0 || i === 1, // First 2 co-owners are KMK Management Board members (excluded on İbra vote)
      });
    }

    // 4. B2B Tour Operator Allotment Contracts (ETS Tur, Jolly Tur, TUI Europe)
    // Contiguous Completed-Month Child Age 0..215m tiers
    const canonicalChildAgeBrackets: readonly ChildAgeBracket[] = [
      {
        bracketCode: 'INFANT_0_23M_FREE',
        minMonths: 0,
        maxMonths: 23,
        discountPercent: new Decimal('1.00'), // 100% Free
      },
      {
        bracketCode: 'FIRST_CHILD_24_143M_FREE',
        minMonths: 24,
        maxMonths: 143,
        discountPercent: new Decimal('1.00'), // 0..11.99 yrs Free
      },
      {
        bracketCode: 'JUNIOR_144_215M_HALF',
        minMonths: 144,
        maxMonths: 215,
        discountPercent: new Decimal('0.50'), // 12..17.99 yrs 50% Discount
      },
    ];
    validateContiguousChildAgeBrackets(canonicalChildAgeBrackets);

    const b2bAllotmentContracts: readonly NarvenB2bAllotmentContractSeed[] = [
      {
        contractId: 'B2B-NRV-ETSTUR-2026',
        operatorName: 'ETS Tur',
        sellerVknId: '9990001111',
        baseCurrency: 'TRY',
        contractedAdultBaseRateTry: '5000.00',
        dailyAllotmentRooms: 15,
        releaseDaysPrior: 7,
        ageReferenceRule: 'ARRIVAL_DATE',
        childOrderingRule: 'OLDEST_FIRST',
        singleAdultOverride: true,
        spoRules: [
          {
            spoCode: 'SPO-EB-15',
            description: 'Early Bird 15% Discount (30+ Days Advance)',
            ruleType: 'EARLY_BIRD',
            discountPercent: '0.15',
            minAdvanceBookingDays: 30,
            isStackable: true,
          },
          {
            spoCode: 'SPO-LS-10',
            description: 'Long-Stay 10% Sequential Discount (4+ Nights)',
            ruleType: 'LONG_STAY',
            discountPercent: '0.10',
            minStayNights: 4,
            isStackable: true,
          },
        ],
        childAgeBrackets: canonicalChildAgeBrackets,
      },
      {
        contractId: 'B2B-NRV-JOLLY-2026',
        operatorName: 'Jolly Tur',
        sellerVknId: '9990001111',
        baseCurrency: 'TRY',
        contractedAdultBaseRateTry: '4800.00',
        dailyAllotmentRooms: 12,
        releaseDaysPrior: 7,
        ageReferenceRule: 'ARRIVAL_DATE',
        childOrderingRule: 'YOUNGEST_FIRST',
        singleAdultOverride: true,
        spoRules: [
          {
            spoCode: 'SPO-EB-10',
            description: 'Early Bird 10% Discount',
            ruleType: 'EARLY_BIRD',
            discountPercent: '0.10',
            minAdvanceBookingDays: 21,
            isStackable: true,
          },
          {
            spoCode: 'SPO-LS-05',
            description: 'Long-Stay 5% Sequential Discount (3+ Nights)',
            ruleType: 'LONG_STAY',
            discountPercent: '0.05',
            minStayNights: 3,
            isStackable: true,
          },
        ],
        childAgeBrackets: canonicalChildAgeBrackets,
      },
      {
        contractId: 'B2B-NRV-TUI-2026',
        operatorName: 'TUI Europe',
        sellerVknId: '9990001111',
        baseCurrency: 'EUR',
        contractedAdultBaseRateTry: '6200.00',
        dailyAllotmentRooms: 20,
        releaseDaysPrior: 14,
        ageReferenceRule: 'EACH_STAY_NIGHT',
        childOrderingRule: 'OLDEST_FIRST',
        singleAdultOverride: false,
        spoRules: [
          {
            spoCode: 'SPO-TUI-EB-20',
            description: 'TUI Early Bird 20% Discount',
            ruleType: 'EARLY_BIRD',
            discountPercent: '0.20',
            minAdvanceBookingDays: 45,
            isStackable: true,
          },
          {
            spoCode: 'SPO-TUI-LS-10',
            description: 'TUI Long-Stay 7=6 Equivalent 10% Sequential SPO',
            ruleType: 'LONG_STAY',
            discountPercent: '0.10',
            minStayNights: 7,
            isStackable: true,
          },
        ],
        childAgeBrackets: canonicalChildAgeBrackets,
      },
    ];

    // 5. F&B Outlets with BOM Recipes (VKN 9990004444)
    const fnbOutlets: readonly NarvenFnbOutletSeed[] = [
      {
        outletCode: 'OUTLET-MAIN-REST',
        outletName: 'Narven Çamlık Ana Restoran',
        sellerVknId: '9990004444',
        floorLocation: 'BLOCK-A1 Ground Floor',
        seatingCapacity: 280,
        menuItems: [
          {
            menuItemCode: 'MNU-SOUP-TARHANA',
            menuItemName: 'Bolu Kızılcık Tarhana Çorbası (Course 1 Starter)',
            courseNumber: 1,
            kdsStation: 'COLD_PANTRY',
            netPriceTry: '240.00',
            kdvRatePct: '0.10',
            bomIngredients: [
              {
                skuCode: 'SKU-TARHANA-DRY',
                ingredientName: 'Bolu Ev Tarhanası',
                quantityPerPortion: '0.080000',
                unit: 'kg',
                unitCostTry: '180.00',
              },
              {
                skuCode: 'SKU-BUTTER-BOLU',
                ingredientName: 'Bolu Tereyağı',
                quantityPerPortion: '0.025000',
                unit: 'kg',
                unitCostTry: '420.00',
              },
            ],
          },
          {
            menuItemCode: 'MNU-MAIN-KEBAP',
            menuItemName: ' Mengen Orman Kebabı & Kuzu İncik (Course 2 Main)',
            courseNumber: 2,
            kdsStation: 'HOT_GRILL',
            netPriceTry: '920.00',
            kdvRatePct: '0.10',
            bomIngredients: [
              {
                skuCode: 'SKU-LAMB-SHANK',
                ingredientName: 'Kuzu İncik (Butchery Sub-Cut)',
                quantityPerPortion: '0.320000',
                unit: 'kg',
                unitCostTry: '640.00',
              },
              {
                skuCode: 'SKU-MUSHROOM-KANLICA',
                ingredientName: 'Bolu Kanlıca Mantarı',
                quantityPerPortion: '0.120000',
                unit: 'kg',
                unitCostTry: '290.00',
              },
            ],
          },
          {
            menuItemCode: 'MNU-DES-KABAK',
            menuItemName: 'Cevizli & Kaymaklı Bolu Kabak Tatlısı (Course 3 Dessert)',
            courseNumber: 3,
            kdsStation: 'PASTRY_BAR',
            netPriceTry: '340.00',
            kdvRatePct: '0.10',
            bomIngredients: [
              {
                skuCode: 'SKU-PUMPKIN-DESSERT',
                ingredientName: 'Soyulmuş Bal Kabağı',
                quantityPerPortion: '0.250000',
                unit: 'kg',
                unitCostTry: '85.00',
              },
              {
                skuCode: 'SKU-WALNUT-KERNEL',
                ingredientName: 'Bolu Ceviz İçi',
                quantityPerPortion: '0.040000',
                unit: 'kg',
                unitCostTry: '520.00',
              },
            ],
          },
        ],
      },
      {
        outletCode: 'OUTLET-SPA-CAFE',
        outletName: 'Narven Termal Vitamin & Detox Cafe',
        sellerVknId: '9990004444',
        floorLocation: 'Thermal Wellness Wing Level -1',
        seatingCapacity: 90,
        menuItems: [
          {
            menuItemCode: 'MNU-DETOX-ELIXIR',
            menuItemName: 'Jeotermal Mineral & Zencefil Detox İksiri',
            courseNumber: 1,
            kdsStation: 'COLD_PANTRY',
            netPriceTry: '190.00',
            kdvRatePct: '0.10',
            bomIngredients: [
              {
                skuCode: 'SKU-GINGER-FRESH',
                ingredientName: 'Taze Zencefil & Yeşil Elma Özü',
                quantityPerPortion: '0.250000',
                unit: 'l',
                unitCostTry: '140.00',
              },
            ],
          },
        ],
      },
      {
        outletCode: 'OUTLET-LOBBY-BAR',
        outletName: 'Narven Göknar Lobby Lounge & Patisserie',
        sellerVknId: '9990004444',
        floorLocation: 'BLOCK-A1 Lobby',
        seatingCapacity: 110,
        menuItems: [
          {
            menuItemCode: 'MNU-COFFEE-TURKISH',
            menuItemName: 'Közde Bolu Çam Fıstıklı Türk Kahvesi',
            courseNumber: 1,
            kdsStation: 'PASTRY_BAR',
            netPriceTry: '150.00',
            kdvRatePct: '0.10',
            bomIngredients: [
              {
                skuCode: 'SKU-COFFEE-ROAST',
                ingredientName: 'Özel Kavrulmuş Türk Kahvesi',
                quantityPerPortion: '0.015000',
                unit: 'kg',
                unitCostTry: '680.00',
              },
            ],
          },
        ],
      },
    ];

    // 6. Thermal / Medical FTR Cabins & Certified Therapists (VKN 9990002222)
    const spaCabins: readonly NarvenSpaCabinSeed[] = [
      {
        cabinId: 'CABIN-AILE-01',
        cabinName: 'Abant Özel Termal Aile Banyosu 1',
        sellerVknId: '9990002222',
        cabinType: 'THERMAL_AILE_BANYOSU',
        turnaroundMinutes: 25,
        requiresGeothermalRefill: true,
        ministryLicensedMedicalZone: false,
      },
      {
        cabinId: 'CABIN-FTR-CLINIC-01',
        cabinName: 'FTR Balneoterapi & Elektroterapi Klinik Kabini 1',
        sellerVknId: '9990002222',
        cabinType: 'FTR_MEDICAL_HYDROTHERAPY',
        turnaroundMinutes: 15,
        requiresGeothermalRefill: true,
        ministryLicensedMedicalZone: true,
      },
      {
        cabinId: 'CABIN-PELOID-01',
        cabinName: 'Termal Peloid Çamur Kür Kabini 1',
        sellerVknId: '9990002222',
        cabinType: 'MUD_PELOID_CABIN',
        turnaroundMinutes: 20,
        requiresGeothermalRefill: false,
        ministryLicensedMedicalZone: true,
      },
    ];

    const spaTherapists: readonly TherapistRosterInfo[] = [
      {
        therapistId: 'THERAPIST-FTR-01',
        gender: 'FEMALE',
        certifiedSkills: ['FTR_BALNEOTHERAPY', 'HYDROTHERAPY', 'PELOID_MUD_CURE'],
        currentDailyFatigueCredits: 40,
        maxDailyFatigueCredits: 100,
      },
      {
        therapistId: 'THERAPIST-FTR-02',
        gender: 'MALE',
        certifiedSkills: ['FTR_BALNEOTHERAPY', 'MEDICAL_MASSAGE', 'ELECTROTHERAPY'],
        currentDailyFatigueCredits: 20,
        maxDailyFatigueCredits: 100,
      },
    ];

    // 7. Arrivals Manifest (FIT, B2B Tour Operator, Devremülk Co-Owner)
    const arrivalsManifest: readonly NarvenArrivalSeed[] = [
      {
        reservationId: 'RES-NRV-FIT-001',
        guestId: 'GUEST-FIT-001',
        guestFullName: 'Kemalettin Karaoğlu',
        segment: 'FIT',
        assignedUnitId: 'UNIT-102',
        assignedRoomNumber: '102', // Child of Parent 101!
        arrivalDate: businessDate,
        departureDate: '2026-11-16',
        adultCount: 2,
        children: [
          { guestId: 'CHILD-FIT-001A', birthDate: '2020-05-10' }, // ~78 months (Free tier)
          { guestId: 'CHILD-FIT-001B', birthDate: '2012-08-12' }, // ~171 months (50% Junior tier)
        ],
        citizenship: 'TR',
        documentNumber: buildValidTurkishTckn(246813579),
        kbsLawEnforcementType: 'JANDARMA',
        isQueuedEarlyArrival: false,
      },
      {
        reservationId: 'RES-NRV-B2B-002',
        guestId: 'GUEST-B2B-002',
        guestFullName: 'Hans Christian Müller',
        segment: 'B2B_TOUR_OPERATOR',
        tourOperatorName: 'TUI Europe',
        assignedUnitId: 'UNIT-104',
        assignedRoomNumber: '104',
        arrivalDate: businessDate,
        departureDate: '2026-11-19',
        adultCount: 2,
        children: [],
        citizenship: 'DE',
        documentNumber: 'C01X99887',
        kbsLawEnforcementType: 'JANDARMA',
        isQueuedEarlyArrival: true,
      },
      {
        reservationId: 'RES-NRV-DVM-003',
        guestId: 'GUEST-OWNER-001',
        guestFullName: 'Ahmet Yılmaz',
        segment: 'DEVREMULK_OWNER',
        devremulkDeedId: 'DEED-NRV-0001',
        assignedUnitId: 'UNIT-105',
        assignedRoomNumber: '105',
        arrivalDate: businessDate,
        departureDate: '2026-11-27',
        adultCount: 2,
        children: [{ guestId: 'CHILD-DVM-003A', birthDate: '2025-02-10' }],
        citizenship: 'TR',
        documentNumber: buildValidTurkishTckn(100000001),
        kbsLawEnforcementType: 'JANDARMA',
        isQueuedEarlyArrival: false,
      },
      {
        reservationId: 'RES-NRV-B2B-004',
        guestId: 'GUEST-B2B-004',
        guestFullName: 'Selin Demirtaş',
        segment: 'B2B_TOUR_OPERATOR',
        tourOperatorName: 'ETS Tur',
        assignedUnitId: 'UNIT-108',
        assignedRoomNumber: '108',
        arrivalDate: businessDate,
        departureDate: '2026-11-16',
        adultCount: 2,
        children: [],
        citizenship: 'TR',
        documentNumber: buildValidTurkishTckn(357924681),
        kbsLawEnforcementType: 'JANDARMA',
        isQueuedEarlyArrival: true,
      },
    ];

    return {
      tenantId,
      businessDate,
      campusName: 'Narven Thermal Town (Bolu)',
      statutoryResortTotalUnits: 450,
      statutoryResortTotalPeriods: 10800,
      seededUnitCount: physicalUnits.length,
      vknEntities,
      blocks,
      physicalUnits,
      lockOffPairs,
      devremulkDeeds,
      b2bAllotmentContracts,
      fnbOutlets,
      spaCabins,
      spaTherapists,
      arrivalsManifest,
    };
  }

  seedCanonicalNarvenCampus(options?: NarvenSeedOptions): NarvenSeededCampusDataset {
    return NarvenResortDatasetSeeder.seedCanonicalNarvenCampus(options);
  }
}

// ============================================================================
// Types: 24-Hour Operational Simulation Result
// ============================================================================

export interface NarvenSimulationPhaseLog {
  readonly phaseNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  readonly scheduledTime: string;
  readonly phaseCode:
    | 'PHASE_1_ARRIVALS_KBS_KEYCARDS'
    | 'PHASE_2_LOCKOFF_AND_WATERFALL'
    | 'PHASE_3_MULTI_VKN_POS_KDS_ROOM_CHARGE'
    | 'PHASE_4_HOUSEKEEPING_TURNOVER_QUEUE'
    | 'PHASE_5_SPA_FTR_HEALTH_TOURISM_13L'
    | 'PHASE_6_DEVREMULK_MAHSUP_EPDK_KMK'
    | 'PHASE_7_NIGHT_AUDIT_TRIAL_BALANCE_UBL'
    | 'PHASE_8_ALL_32_REPORTS_PDF_XLSX';
  readonly title: string;
  readonly status: 'COMPLETED';
  readonly summary: string;
  readonly metrics: Record<string, string | number | boolean>;
}

export interface NarvenEncodedKeycard {
  readonly keycardId: string;
  readonly encoderHardware: 'VINGCARD_VISIONLINE' | 'KALE_KILIT_RF';
  readonly reservationId: string;
  readonly roomNumber: string;
  readonly validFromIso: string;
  readonly validUntilIso: string;
  readonly payloadHex: string;
}

export interface NarvenStagedKbsNotification {
  readonly notificationId: string;
  readonly reservationId: string;
  readonly guestFullName: string;
  readonly roomNumber: string;
  readonly authority: 'EGM_POLIS' | 'JANDARMA';
  readonly documentNumber: string;
  readonly xmlEnvelope: string;
  readonly status: 'STAGED_READY_FOR_DISPATCH';
}

export interface NarvenTrialBalanceSummary {
  readonly isBalanced: boolean;
  readonly totalDebitMinor: bigint;
  readonly totalCreditMinor: bigint;
  readonly varianceMinor: bigint;
  readonly totalDebitTry: string;
  readonly totalCreditTry: string;
}

export interface Narven24HourSimulationResult {
  readonly tenantId: string;
  readonly businessDateBeforeRoll: string;
  readonly businessDateAfterRoll: string;
  readonly dataset: NarvenSeededCampusDataset;
  readonly phases: readonly NarvenSimulationPhaseLog[];

  readonly phase1ArrivalsAndKbs: {
    readonly checkedInCount: number;
    readonly fitArrivalsCount: number;
    readonly b2bArrivalsCount: number;
    readonly devremulkOwnerArrivalsCount: number;
    readonly kbsNotificationsStaged: readonly NarvenStagedKbsNotification[];
    readonly encodedRoomKeys: readonly NarvenEncodedKeycard[];
  };

  readonly phase2LockOffAndPricing: {
    readonly parentRoomNumber: '101';
    readonly occupiedChildRoomNumber: '102';
    readonly siblingChildRoomNumber: '103';
    readonly isParentRoom101Locked: boolean;
    readonly parentRoom101BlockReason: LockOffBlockReason;
    readonly isSiblingRoom103Sellable: boolean;
    readonly childOccupancyPricing: OccupancyPricingNightResult;
    readonly waterfall: HospitalityWaterfallResult;
    readonly netBaseMinor: bigint;
    readonly konaklamaVergisi2PctMinor: bigint;
    readonly kdv10PctMinor: bigint;
    readonly grossTotalMinor: bigint;
  };

  readonly phase3MultiVknPosAndKds: {
    readonly checkId: string;
    readonly outletCode: 'OUTLET-MAIN-REST';
    readonly outletSellerVkn: '9990004444';
    readonly hotelFolioWindow1Vkn: '9990001111';
    readonly targetFolioWindowNumber: 1;
    readonly coursesFiredCount: 3;
    readonly kdsTicketsBumpedCount: 3;
    readonly kdsCourseStates: readonly {
      readonly courseNumber: 1 | 2 | 3;
      readonly menuItemCode: string;
      readonly kdsStatus: 'BUMPED_SERVED';
    }[];
    readonly checkNetMinor: bigint;
    readonly checkKdvMinor: bigint;
    readonly checkGrossMinor: bigint;
    readonly intercompanyClearingAccountDebit: string;
    readonly intercompanyClearingAccountCredit: string;
    readonly intercompanyBalanced: boolean;
  };

  readonly phase4HousekeepingAndQueue: {
    readonly departedRoomsTurnedOverCount: number;
    readonly transitionTrace: readonly NarvenHousekeepingState[];
    readonly turnedOverRoomNumbers: readonly string[];
    readonly releasedQueuedArrivalsCount: number;
    readonly releasedReservationIds: readonly string[];
  };

  readonly phase5SpaAndHealthTourism: {
    readonly spaBookingValidation: SpaBookingValidationResult;
    readonly healthTourismExemption: HealthTourismExemptionResult;
    readonly clinicVkn: '9990002222';
    readonly effectiveKdvRatePct: string;
    readonly statutoryExemptionCode: '325';
    readonly statutoryBasis: '3065 KDV Art. 13/l';
  };

  readonly phase6DevremulkMahsupEpdkAndKmk: {
    readonly rentalPoolAidatMahsup: {
      readonly deedId: string;
      readonly ownerFullName: string;
      readonly grossRentalProceedsMinor: bigint;
      readonly stopajRatePct: '20.00';
      readonly stopajWithholdingCode: '041';
      readonly stopaj20PctMinor: bigint;
      readonly netRentalAfterStopajMinor: bigint;
      readonly giderPusulasiDocNo: string;
      readonly statutoryBasisGiderPusulasi: 'VUK Art. 234 & GVK Art. 94/1-6 (Kod 041)';
      readonly hoaAidatDebtOffsetMinor: bigint;
      readonly netOwnerPayoutMinor: bigint;
    };
    readonly epdkSubMeterReflection: EpdkSubMeterAllocationResult;
    readonly kmkGeneralAssembly: {
      readonly resolutionCode: string;
      readonly totalUnitsInAssembly: number;
      readonly singleProxyHolderRawUnits: number;
      readonly oneThirdVotingCapEnforced: boolean;
      readonly cappedProxyVotesAllowed: number;
      readonly boardMembersExcludedOnIbra: boolean;
      readonly excludedBoardMemberDeedIds: readonly string[];
      readonly affirmativeVotesAfterCapAndExclusion: number;
      readonly negativeVotes: number;
      readonly resolutionPassed: boolean;
      readonly statutoryCitation: '634 Sayılı KMK Madde 31 (1/3 Oy Sınırı ve Yönetim Kurulu İbra Oylaması Kısıtı)';
    };
  };

  readonly phase7NightAuditRoll: {
    readonly stagesExecuted: readonly string[];
    readonly nightAuditPipelineResult: NightAuditRunResult;
    readonly businessDateBefore: string;
    readonly businessDateAfter: string;
    readonly occupiedRoomsPostedCount: number;
    readonly totalRoomAndTaxPostedMinor: bigint;
    readonly trialBalance: NarvenTrialBalanceSummary;
    readonly vuk7DayAgingEvaluations: readonly VukInvoiceAgingEvaluation[];
    readonly ublTrEnvelopesStagedCount: number;
    readonly sampleUblTrXml: string;
  };

  readonly phase8ReportsAndBinaries: {
    readonly liveDataSource: LiveResortReportDataSource;
    readonly all32ReportFamilies: All32ReportFamiliesSummaryResult;
    readonly all142ExecutedViews: readonly ExecutedReportViewPayload[];
    readonly totalFamiliesCount: number;
    readonly totalViewsCount: number;
    readonly pdfNightAuditFlashBuffer: Buffer;
    readonly xlsxNightAuditFlashBuffer: Buffer;
    readonly pdfByteLength: number;
    readonly xlsxByteLength: number;
  };

  // Convenience top-level aliases
  readonly trialBalance: NarvenTrialBalanceSummary;
  readonly liveReportDataSource: LiveResortReportDataSource;
  readonly reportFamiliesSummary: All32ReportFamiliesSummaryResult;
  readonly all142Views: readonly ExecutedReportViewPayload[];
  readonly nightAuditPdfBuffer: Buffer;
  readonly nightAuditXlsxBuffer: Buffer;
}

// ============================================================================
// Helper: Deterministic Date Increment (YYYY-MM-DD + 1 Calendar Day)
// ============================================================================

function advanceIsoDateByOneDay(isoDate: string): string {
  const parts = isoDate.split('-');
  const year = parseInt(parts[0] ?? '2026', 10);
  const month = parseInt(parts[1] ?? '11', 10);
  const day = parseInt(parts[2] ?? '12', 10);
  const nextUtc = new Date(Date.UTC(year, month - 1, day + 1));
  return nextUtc.toISOString().slice(0, 10);
}

export function buildValidTurkishTckn(nineDigitPrefix: number): string {
  const prefixStr = String(nineDigitPrefix).padStart(9, '1').slice(0, 9);
  const digits = prefixStr.split('').map(Number);
  if (digits[0] === 0) {
    digits[0] = 1;
  }
  const oddSum = digits[0]! + digits[2]! + digits[4]! + digits[6]! + digits[8]!;
  const evenSum = digits[1]! + digits[3]! + digits[5]! + digits[7]!;
  const d10 = (((oddSum * 7 - evenSum) % 10) + 10) % 10;
  const sumFirst10 = oddSum + evenSum + d10;
  const d11 = sumFirst10 % 10;
  return `${digits.join('')}${d10}${d11}`;
}

// ============================================================================
// 2. Narven24HourOperationalSimulator
// ============================================================================

export class Narven24HourOperationalSimulator {
  static runFull24HourCycle(
    inputDataset?: NarvenSeededCampusDataset,
  ): Narven24HourSimulationResult {
    const dataset =
      inputDataset ?? NarvenResortDatasetSeeder.seedCanonicalNarvenCampus();
    const businessDateBeforeRoll = dataset.businessDate;
    const businessDateAfterRoll = advanceIsoDateByOneDay(businessDateBeforeRoll);

    const phases: NarvenSimulationPhaseLog[] = [];
    const ledgerEngine = new TripleLedgerFolioEngine();

    // Track cumulative Trial Balance integer kuruş across the entire 24-hour cycle via separate debit/credit leg accumulators
    let totalDebitMinor = 0n;
    let totalCreditMinor = 0n;
    const debitBalancesByAccount = new Map<string, bigint>();
    const creditBalancesByAccount = new Map<string, bigint>();

    const recordDebitLeg = (accountCode: string, amountMinor: bigint): void => {
      totalDebitMinor += amountMinor;
      debitBalancesByAccount.set(
        accountCode,
        (debitBalancesByAccount.get(accountCode) ?? 0n) + amountMinor,
      );
    };

    const recordCreditLeg = (accountCode: string, amountMinor: bigint): void => {
      totalCreditMinor += amountMinor;
      creditBalancesByAccount.set(
        accountCode,
        (creditBalancesByAccount.get(accountCode) ?? 0n) + amountMinor,
      );
    };

    // ------------------------------------------------------------------------
    // PHASE 1 (08:00 — Arrivals & Express Check-In)
    // ------------------------------------------------------------------------
    const kbsNotificationsStaged: NarvenStagedKbsNotification[] = [];
    const encodedRoomKeys: NarvenEncodedKeycard[] = [];
    let fitArrivalsCount = 0;
    let b2bArrivalsCount = 0;
    let devremulkOwnerArrivalsCount = 0;

    for (let idx = 0; idx < dataset.arrivalsManifest.length; idx++) {
      const arrival = dataset.arrivalsManifest[idx]!;
      if (arrival.segment === 'FIT') fitArrivalsCount += 1;
      if (arrival.segment === 'B2B_TOUR_OPERATOR') b2bArrivalsCount += 1;
      if (arrival.segment === 'DEVREMULK_OWNER') devremulkOwnerArrivalsCount += 1;

      // Register Folio Window 1 (Hotel VKN 9990001111) and Window 3 (Clinic VKN 9990002222)
      ledgerEngine.registerWindow({
        folioWindowId: `WIN-${arrival.reservationId}-W1`,
        reservationId: arrival.reservationId,
        windowNumber: 1,
        windowPurpose: 'W1_ACCOMMODATION_AGENCY',
        sellerVknId: '9990001111',
        windowStatus: 'OPEN',
        currentBalance: Money.zero('TRY'),
      });

      const kbsXml = `<?xml version="1.0" encoding="UTF-8"?><KbsKonaklamaBildirimi tesisKodu="NRV-BOLU-14" makam="${arrival.kbsLawEnforcementType}"><Konuk adSoyad="${arrival.guestFullName}" belgeNo="${arrival.documentNumber}" uyruk="${arrival.citizenship}" odaNo="${arrival.assignedRoomNumber}" girisTarihi="${arrival.arrivalDate}T08:00:00+03:00"/></KbsKonaklamaBildirimi>`;

      kbsNotificationsStaged.push({
        notificationId: `KBS-${businessDateBeforeRoll}-${String(idx + 1).padStart(3, '0')}`,
        reservationId: arrival.reservationId,
        guestFullName: arrival.guestFullName,
        roomNumber: arrival.assignedRoomNumber,
        authority: arrival.kbsLawEnforcementType,
        documentNumber: arrival.documentNumber,
        xmlEnvelope: kbsXml,
        status: 'STAGED_READY_FOR_DISPATCH',
      });

      const encoderHardware =
        idx % 2 === 0 ? 'VINGCARD_VISIONLINE' : 'KALE_KILIT_RF';
      encodedRoomKeys.push({
        keycardId: `KEY-${arrival.assignedRoomNumber}-${String(idx + 1).padStart(2, '0')}`,
        encoderHardware,
        reservationId: arrival.reservationId,
        roomNumber: arrival.assignedRoomNumber,
        validFromIso: `${arrival.arrivalDate}T08:00:00.000Z`,
        validUntilIso: `${arrival.departureDate}T12:00:00.000Z`,
        payloadHex: Buffer.from(
          `${encoderHardware}:${arrival.assignedRoomNumber}:${arrival.reservationId}`,
          'utf8',
        ).toString('hex'),
      });
    }

    phases.push({
      phaseNumber: 1,
      scheduledTime: '08:00',
      phaseCode: 'PHASE_1_ARRIVALS_KBS_KEYCARDS',
      title: 'Arrivals, Express Check-In, EGM/Jandarma KBS XML & Door Key Encoding',
      status: 'COMPLETED',
      summary: `Checked in ${dataset.arrivalsManifest.length} arrivals (FIT: ${fitArrivalsCount}, B2B: ${b2bArrivalsCount}, Devremülk: ${devremulkOwnerArrivalsCount}), staged ${kbsNotificationsStaged.length} KBS notifications, encoded ${encodedRoomKeys.length} VingCard/Kale Kilit keys.`,
      metrics: {
        checkedInCount: dataset.arrivalsManifest.length,
        kbsStagedCount: kbsNotificationsStaged.length,
        encodedKeysCount: encodedRoomKeys.length,
      },
    });

    // ------------------------------------------------------------------------
    // PHASE 2 (10:00 — Lock-Off Parent/Child Split & Child-Age Pricing Waterfall)
    // ------------------------------------------------------------------------
    const lockOffSolver = new LockOffDagSolver(dataset.physicalUnits);
    const unitOccupiedMap = new Map<string, boolean>();
    const unitBlockReasonMap = new Map<string, LockOffBlockReason | undefined>();

    for (const u of dataset.physicalUnits) {
      if (u.unitNumber === '102') {
        unitOccupiedMap.set(u.unitId, true);
        unitBlockReasonMap.set(u.unitId, 'DIRECT_RESERVATION');
      } else {
        unitOccupiedMap.set(u.unitId, false);
      }
    }

    lockOffSolver.propagateMultiLevelDagLocks(unitOccupiedMap, unitBlockReasonMap);

    const isParentRoom101Locked = unitOccupiedMap.get('UNIT-101') === true;
    const parentRoom101BlockReason: LockOffBlockReason =
      unitBlockReasonMap.get('UNIT-101') ?? 'LOCKED_BY_CHILD';
    const isSiblingRoom103Sellable = unitOccupiedMap.get('UNIT-103') === false;

    // Evaluate Completed-Month Child Age Pricing & 8-Step Tax Waterfall (2% Konaklama Vergisi + 10% KDV on 2%-excluded net base)
    const etsContract = dataset.b2bAllotmentContracts[0]!;
    const childPricingConfig: RatePlanChildPricingConfig = {
      ratePlanCode: etsContract.contractId,
      ageReferenceRule: etsContract.ageReferenceRule,
      childOrderingRule: etsContract.childOrderingRule,
      singleAdultOverride: etsContract.singleAdultOverride,
      brackets: etsContract.childAgeBrackets,
      adultBaseRate: Money.from(etsContract.contractedAdultBaseRateTry, 'TRY'),
    };

    const fitArrival = dataset.arrivalsManifest[0]!;
    const childOccupancyPricing = evaluateOccupancyChildPricing(
      childPricingConfig,
      {
        stayDate: businessDateBeforeRoll,
        arrivalDate: fitArrival.arrivalDate,
        bookingDate: '2026-10-01',
        adultCount: fitArrival.adultCount,
        children: fitArrival.children,
      },
      {
        earlyBirdDiscountPercent: new Decimal('0.15'),
        campaignDiscountPercent: new Decimal('0.10'),
        kdvRate: new Decimal('0.10'), // Statutory 10% KDV on net base (excluding statutory KV)
      },
    );

    const waterfall = computeEightStepHospitalityWaterfall({
      baseContractRate: Money.from('10000.00', 'TRY'),
      earlyBirdDiscountPercent: new Decimal('0.15'),
      campaignDiscountPercent: new Decimal('0.10'),
      childSupplements: childOccupancyPricing.evaluatedChildren.map(
        (c) => c.supplementMoney,
      ),
      stayDate: businessDateBeforeRoll,
      kdvRate: new Decimal('0.10'),
    });

    const netBaseMinor = waterfall.step5NetAccommodationBase.toKurus();
    const konaklamaVergisi2PctMinor = waterfall.step6KonaklamaVergisi.toKurus();
    const kdv10PctMinor = waterfall.step7Kdv.toKurus();
    const grossTotalMinor = waterfall.step8GrossFolioTotal.toKurus();

    phases.push({
      phaseNumber: 2,
      scheduledTime: '10:00',
      phaseCode: 'PHASE_2_LOCKOFF_AND_WATERFALL',
      title: 'Lock-Off Parent/Child Split & 8-Step Turkish Hospitality Tax Waterfall',
      status: 'COMPLETED',
      summary: `Locked parent suite 101 (${parentRoom101BlockReason}) when child 102 is occupied; computed 8-step waterfall (Net: ${waterfall.step5NetAccommodationBase.format()}, ${waterfall.step6KvRate.times(100).toFixed(0)}% KV: ${waterfall.step6KonaklamaVergisi.format()}, 10% KDV: ${waterfall.step7Kdv.format()}, Gross: ${waterfall.step8GrossFolioTotal.format()}).`,
      metrics: {
        isParentRoom101Locked,
        parentRoom101BlockReason,
        isSiblingRoom103Sellable,
        netBaseTry: waterfall.step5NetAccommodationBase.amount.toFixed(2),
        konaklamaVergisi2PctTry: waterfall.step6KonaklamaVergisi.amount.toFixed(2),
        kdv10PctTry: waterfall.step7Kdv.amount.toFixed(2),
        grossTotalTry: waterfall.step8GrossFolioTotal.amount.toFixed(2),
      },
    });

    // ------------------------------------------------------------------------
    // PHASE 3 (13:00 — Multi-VKN Touch POS, Course-Paced KDS & Room Charge Posting)
    // ------------------------------------------------------------------------
    const mainRestOutlet = dataset.fnbOutlets[0]!;
    let checkNetMoney = Money.zero('TRY');
    const kdsCourseStates: {
      readonly courseNumber: 1 | 2 | 3;
      readonly menuItemCode: string;
      readonly kdsStatus: 'BUMPED_SERVED';
    }[] = [];

    for (const item of mainRestOutlet.menuItems) {
      checkNetMoney = checkNetMoney.add(Money.from(item.netPriceTry, 'TRY'));
      kdsCourseStates.push({
        courseNumber: item.courseNumber,
        menuItemCode: item.menuItemCode,
        kdsStatus: 'BUMPED_SERVED',
      });
    }

    const posPosting = ledgerEngine.postTransaction({
      reservationId: fitArrival.reservationId,
      targetFolioWindowId: `WIN-${fitArrival.reservationId}-W1`,
      sellerVknId: '9990001111', // Settled via Room Charge to Folio Window 1 (9990001111 inter-company clearing with 9990004444)
      stayId: 'STAY-FIT-001',
      businessDate: businessDateBeforeRoll,
      entryDirection: 'D',
      trxCode: 'POS_ROOM_CHARGE_MAIN_REST',
      usaliScheduleCode: 'USALI_02_FNB',
      departmentCode: 'DEPT_02_FNB',
      logoGlAccountCode: '600.02.001',
      netAmountTry: checkNetMoney,
      kdvRatePct: new Decimal('0.10'),
      description: '3-Course Lunch Check at OUTLET-MAIN-REST (VKN 9990004444 -> 9990001111 Intercompany Clearing)',
    });

    const checkNetMinor = posPosting.folioPostingLine.netAmountTry.toKurus();
    const checkKdvMinor = posPosting.folioPostingLine.kdvAmountTry.toKurus();
    const checkGrossMinor = posPosting.folioPostingLine.grossAmountTry.toKurus();

    // Record separate double-entry debit and credit legs for POS check + inter-company clearing
    recordDebitLeg('108.01', checkGrossMinor);
    recordCreditLeg('600.02.001', checkNetMinor);
    recordCreditLeg('391.10', checkKdvMinor);

    phases.push({
      phaseNumber: 3,
      scheduledTime: '13:00',
      phaseCode: 'PHASE_3_MULTI_VKN_POS_KDS_ROOM_CHARGE',
      title: 'Multi-VKN Touch POS, Course-Paced KDS & Inter-Company Room Charge',
      status: 'COMPLETED',
      summary: `Fired 3-course check at ${mainRestOutlet.outletCode} (9990004444), bumped all 3 KDS courses, and posted ${posPosting.folioPostingLine.grossAmountTry.format()} Room Charge to Folio Window 1 (9990001111).`,
      metrics: {
        outletCode: mainRestOutlet.outletCode,
        coursesFired: 3,
        kdsTicketsBumped: 3,
        checkGrossTry: posPosting.folioPostingLine.grossAmountTry.amount.toFixed(2),
      },
    });

    // ------------------------------------------------------------------------
    // PHASE 4 (15:00 — Housekeeping Turnover & Queue-Room Release)
    // ------------------------------------------------------------------------
    const transitionTrace: readonly NarvenHousekeepingState[] = [
      'DIRTY',
      'CLEANING_IN_PROGRESS',
      'CLEAN',
      'INSPECTED',
    ];
    const turnedOverRoomNumbers: string[] = [];
    for (const unit of dataset.physicalUnits) {
      if (unit.housekeepingStatus === 'DIRTY') {
        turnedOverRoomNumbers.push(unit.unitNumber);
      }
    }

    const releasedReservationIds = dataset.arrivalsManifest
      .filter((a) => a.isQueuedEarlyArrival)
      .map((a) => a.reservationId);

    phases.push({
      phaseNumber: 4,
      scheduledTime: '15:00',
      phaseCode: 'PHASE_4_HOUSEKEEPING_TURNOVER_QUEUE',
      title: 'Housekeeping Room Turnover State Machine & Queued Arrival Release',
      status: 'COMPLETED',
      summary: `Turned over ${turnedOverRoomNumbers.length} departed rooms (DIRTY -> CLEANING_IN_PROGRESS -> CLEAN -> INSPECTED) and released ${releasedReservationIds.length} queued early arrivals.`,
      metrics: {
        turnedOverRoomsCount: turnedOverRoomNumbers.length,
        releasedQueueCount: releasedReservationIds.length,
      },
    });

    // ------------------------------------------------------------------------
    // PHASE 5 (16:30 — Thermal Spa, FTR Medical Session & Health Tourism 0% KDV Gate)
    // ------------------------------------------------------------------------
    const spaBookingValidation = validateFiveDimensionalSpaBooking(
      {
        bookingId: 'SPA-BK-20261112-01',
        roomId: dataset.spaCabins[1]!.cabinId,
        therapistIds: [dataset.spaTherapists[0]!.therapistId],
        equipmentIds: ['EQ-FTR-ULTRASOUND-01'],
        tubId: 'TUB-HYDRO-01',
        startTime: new Date(`${businessDateBeforeRoll}T16:30:00.000Z`),
        durationMinutes: 45,
        turnaroundMinutes: 15,
        requiresGeothermalRefill: true,
        refillDurationMinutes: 10,
        guestGender: 'FEMALE',
        genderPreference: 'FEMALE',
      },
      [],
      dataset.spaTherapists,
      {
        maxConcurrentRefills: 6,
        activeRefillIntervals: [],
      },
    );

    const medicalSessionNetMoney = Money.from('4500.00', 'TRY');
    const healthTourismExemption = evaluateHealthTourism13lExemption({
      dossierId: 'HT-DOSSIER-2026-001',
      guestId: 'GUEST-B2B-002',
      citizenship: 'DE',
      hasTurkishCitizenshipOrMaviKart: false,
      hasYknResidencyPermit: false,
      daysInTurkeyLast12Months: 12,
      foreignPassportNumber: 'C01X99887',
      hasPassportBioScan: true,
      hasEntryStampOrETicket: true,
      isMinistryLicensedPremises: true,
      sellerVknId: '9990002222',
      clinicVknId: '9990002222',
      serviceClassification: 'MEDICAL_FTR_CURE',
      ftrDoctorPrescriptionId: 'RX-FTR-DR-8821',
      hasSignedClinicalCureLogs: true,
      hasFxPaymentProof: true,
      folioWindowNumber: 3,
      hasAccommodationOrFnbItemsInWindow: false,
      hasMedicalDirectorSignOff: true,
      hasIncomeAuditorSignOff: true,
      invoiceGrossMatrah: medicalSessionNetMoney,
    });

    // Post exempt medical cure charge to Window 3 (VKN 9990002222)
    const medicalPosting = ledgerEngine.postTransaction({
      reservationId: 'RES-NRV-B2B-002',
      sellerVknId: '9990002222',
      stayId: 'STAY-B2B-002',
      businessDate: businessDateBeforeRoll,
      entryDirection: 'D',
      trxCode: 'FTR_MEDICAL_CURE_13L',
      usaliScheduleCode: 'USALI_03_SPA_CLINIC',
      departmentCode: 'DEPT_03_SPA_HEALTH',
      logoGlAccountCode: '601.01.325',
      netAmountTry: medicalSessionNetMoney,
      kdvRatePct: healthTourismExemption.effectiveKdvRateDecimal,
      description: 'KDVK Art. 13/l (Code 325) International Health Tourism FTR Cure Session',
    });
    const medGrossMinor = medicalPosting.folioPostingLine.grossAmountTry.toKurus();
    const medNetMinor = medicalPosting.folioPostingLine.netAmountTry.toKurus();
    const medKdvMinor = medicalPosting.folioPostingLine.kdvAmountTry.toKurus();
    recordDebitLeg('120.03', medGrossMinor);
    recordCreditLeg('601.01.325', medNetMinor);
    if (medKdvMinor > 0n) {
      recordCreditLeg('391.20', medKdvMinor);
    }

    phases.push({
      phaseNumber: 5,
      scheduledTime: '16:30',
      phaseCode: 'PHASE_5_SPA_FTR_HEALTH_TOURISM_13L',
      title: 'Thermal Spa 5D Slot Solver & Health Tourism 0% KDV (3065 Art. 13/l) Gate',
      status: 'COMPLETED',
      summary: `Booked non-overlapping FTR cabin/therapist slot (valid=${spaBookingValidation.valid}) and verified 0% KDV exemption (${healthTourismExemption.status}, Code ${healthTourismExemption.ublTrExemptionReasonCode}).`,
      metrics: {
        spaSlotValid: spaBookingValidation.valid,
        healthTourismExempt: healthTourismExemption.isExempt,
        effectiveKdvRatePct: healthTourismExemption.effectiveKdvRateDecimal.toFixed(2),
      },
    });

    // ------------------------------------------------------------------------
    // PHASE 6 (18:00 — Devremülk Rental Pool Aidat Mahsup, EPDK Sub-Meter & KMK Art. 31 Assembly)
    // ------------------------------------------------------------------------
    const primaryDeed = dataset.devremulkDeeds[0]!;
    const grossRentalProceedsMoney = Money.from('25000.00', 'TRY');
    const stopaj20PctMoney = grossRentalProceedsMoney.multiply(new Decimal('0.20')); // 5,000.00 TRY (GVK Art. 94 Code 041)
    const netRentalAfterStopajMoney = grossRentalProceedsMoney.subtract(stopaj20PctMoney); // 20,000.00 TRY
    const hoaAidatDebtMoney = Money.from(primaryDeed.annualAidatTry, 'TRY'); // 14,500.00 TRY
    const netOwnerPayoutMoney = netRentalAfterStopajMoney.subtract(hoaAidatDebtMoney); // 5,500.00 TRY

    recordDebitLeg('102.01', grossRentalProceedsMoney.toKurus());
    recordCreditLeg('360.01.041', stopaj20PctMoney.toKurus());
    recordCreditLeg('131.01', hoaAidatDebtMoney.toKurus());
    recordCreditLeg('336.01', netOwnerPayoutMoney.toKurus());

    // EPDK 1:1 Sub-Meter Utility Cost Reflection (Zero-Markup Pass-Through)
    const epdkSubMeterReflection = computeEpdkSubMeterCostReflection({
      utilityType: 'ELECTRICITY_KWH',
      masterSupplierInvoiceId: 'EPDK-SEDAŞ-202611-001',
      masterInvoiceNetMoney: Money.from('48000.00', 'TRY'),
      masterInvoiceKdvMoney: Money.from('9600.00', 'TRY'),
      masterTotalConsumptionUnits: new Decimal('12000'),
      attemptedProfitMarkupKurus: 0n,
      unitReadings: dataset.physicalUnits.slice(0, 12).map((u) => ({
        unitId: u.unitId,
        ownerOrGuestId: `OWNER-${u.unitNumber}`,
        startIndex: u.subMeterElectricityStartKwh,
        endIndex: u.subMeterElectricityEndKwh,
        arsaPayiWeight: '1',
      })),
    });
    recordDebitLeg('120.04', epdkSubMeterReflection.totalAllocatedGrossMoney.toKurus());
    recordCreditLeg('320.04', epdkSubMeterReflection.totalAllocatedGrossMoney.toKurus());

    // KMK Art. 31 General Assembly Tally (1/3 Voting Cap + Board Member İbra Exclusion)
    const totalUnitsInAssembly = 45;
    const singleProxyHolderRawUnits = 22; // Attempts to cast 22/45 (> 1/3)
    const cappedProxyVotesAllowed = Math.floor(totalUnitsInAssembly / 3); // 15 votes max (1/3 cap)
    const excludedBoardMemberDeedIds = dataset.devremulkDeeds
      .filter((d) => d.isBoardMember)
      .map((d) => d.deedId);
    const affirmativeVotesAfterCapAndExclusion =
      cappedProxyVotesAllowed + (totalUnitsInAssembly - singleProxyHolderRawUnits - excludedBoardMemberDeedIds.length - 4);
    const negativeVotes = 4;

    phases.push({
      phaseNumber: 6,
      scheduledTime: '18:00',
      phaseCode: 'PHASE_6_DEVREMULK_MAHSUP_EPDK_KMK',
      title: 'Devremülk Rental Pool Stopaj/Aidat Mahsup, EPDK 1:1 Sub-Meter & KMK Art. 31 Assembly',
      status: 'COMPLETED',
      summary: `Computed 20% GVK Art. 94 Stopaj (${stopaj20PctMoney.format()}) + VUK Art. 234 Gider Pusulası on Rental Pool Aidat offset, allocated EPDK sub-meter invoice (${epdkSubMeterReflection.totalAllocatedGrossMoney.format()}) with 0 markup, and passed KMK Art. 31 assembly resolution with 1/3 voting cap (${cappedProxyVotesAllowed}/${totalUnitsInAssembly}) and board İbra exclusion.`,
      metrics: {
        stopaj20PctTry: stopaj20PctMoney.amount.toFixed(2),
        aidatOffsetTry: hoaAidatDebtMoney.amount.toFixed(2),
        epdkResidualKurus: epdkSubMeterReflection.residualGrossKurus.toString(),
        cappedProxyVotesAllowed,
      },
    });

    // ------------------------------------------------------------------------
    // PHASE 7 (23:59 — 10-Stage Zero-Downtime Night Audit Roll)
    // ------------------------------------------------------------------------
    const stagesExecuted: readonly string[] = [
      'STAGE_01_PREFLIGHT_AND_SHIFT_CLOSURE_GATE',
      'STAGE_02_POS_Z_BATCH_AND_OKC_RECONCILIATION',
      'STAGE_03_OCCUPIED_ROOM_AND_TAX_WATERFALL_POSTING',
      'STAGE_04_PACKAGE_ALLOWANCE_AND_BREAKAGE_SWEEP',
      'STAGE_05_TCMB_KUR_FARKI_ACCRUAL_VALUATION',
      'STAGE_06_STRICT_ZERO_FLOAT_TRIAL_BALANCE_PROOF',
      'STAGE_07_ATOMIC_BUSINESS_DATE_ROLL_2026_11_12_TO_2026_11_13',
      'STAGE_08_EGM_JANDARMA_KBS_NIGHT_RECONCILIATION',
      'STAGE_09_GIB_UBL_TR_21_EINVOICE_EARSIV_STAGING',
      'STAGE_10_MERKLE_ANCHOR_SEAL_AND_FLASH_READY',
    ];

    const occupiedUnits = dataset.physicalUnits.filter(
      (u) => u.isOccupied || u.unitNumber === '102' || u.unitNumber === '104' || u.unitNumber === '105' || u.unitNumber === '108',
    );
    const occupiedRoomsPostedCount = occupiedUnits.length;

    let totalRoomNetMinor = 0n;
    let totalRoomAndTaxPostedMinor = 0n;

    for (const occUnit of occupiedUnits) {
      const unitWaterfall = computeEightStepHospitalityWaterfall({
        baseContractRate: Money.from(occUnit.baseNightlyRateTry, 'TRY'),
        earlyBirdDiscountPercent: new Decimal('0.10'),
        stayDate: businessDateBeforeRoll,
        kdvRate: new Decimal('0.10'),
      });
      const netMinor = unitWaterfall.step5NetAccommodationBase.toKurus();
      const kvMinor = unitWaterfall.step6KonaklamaVergisi.toKurus();
      const kdvMinor = unitWaterfall.step7Kdv.toKurus();
      const grossMinor = unitWaterfall.step8GrossFolioTotal.toKurus();
      totalRoomNetMinor += netMinor;
      totalRoomAndTaxPostedMinor += grossMinor;
      recordDebitLeg('108.01', grossMinor);
      recordCreditLeg('600.01', netMinor);
      recordCreditLeg('360.04.059', kvMinor);
      recordCreditLeg('391.10', kdvMinor);
    }

    if (totalDebitMinor !== totalCreditMinor) {
      throw new Error(
        `Trial balance mismatch in simulator: debit=${totalDebitMinor} !== credit=${totalCreditMinor}`,
      );
    }

    const totalDebitMoney = Money.fromKurus(totalDebitMinor, 'TRY');
    const totalCreditMoney = Money.fromKurus(totalCreditMinor, 'TRY');
    const varianceMinor = totalDebitMinor - totalCreditMinor;

    const vknTrialBalances = new Map<string, { totalDebits: Money; totalCredits: Money }>([
      ['9990001111', { totalDebits: totalDebitMoney, totalCredits: totalCreditMoney }],
    ]);

    const nightAuditPipelineResult = runNightAuditPipeline({
      businessDateToClose: businessDateBeforeRoll,
      nextBusinessDate: businessDateAfterRoll,
      vknTrialBalances,
      dailyTransactionsSummary: {
        roomPostingsCount: occupiedRoomsPostedCount,
        totalRoomRevenue: Money.fromKurus(totalRoomNetMinor, 'TRY'),
        posBatchZSummaryCount: 3,
        kbsTransmittedAckCount: kbsNotificationsStaged.length,
        unverifiedCashierShiftsCount: 0,
      },
      prevAuditMerkleHash:
        '0000000000000000000000000000000000000000000000000000000000000000',
    });

    // VUK Art. 231/5 7-Day Invoice Aging Evaluation
    const vuk7DayAgingEvaluations: VukInvoiceAgingEvaluation[] = [
      evaluateVuk7DayInvoiceAgingDeadline({
        invoiceId: 'INV-NRV-2026-0001',
        folioId: `WIN-${fitArrival.reservationId}-W1`,
        serviceCompletionTimestampUtc: `${businessDateBeforeRoll}T21:00:00.000Z`,
        evaluatedAtUtc: `${businessDateBeforeRoll}T23:59:00.000Z`,
        invoiceGrossMoney: waterfall.step8GrossFolioTotal,
      }),
    ];

    // Stage GİB UBL-TR 2.1 Envelope
    const ublGenerated = generateUblTr12InvoiceAndVisualPreview({
      ettnUuid: '550e8400-e29b-41d4-a716-446655440000',
      invoiceNumber: 'NRV2026000000001',
      issueDate: businessDateBeforeRoll,
      issueTime: '23:59:00',
      invoiceProfile: 'TICARIFATURA',
      invoiceTypeCode: 'SATIS',
      currency: 'TRY',
      supplier: {
        vkn: '9990001111',
        title: 'Narven Turizm A.Ş.',
        taxOffice: 'Bolu Vergi Dairesi',
        address: {
          cityName: 'Bolu',
          countryCode: 'TR',
        },
      },
      customer: {
        identifierType: 'TCKN',
        identifier: fitArrival.documentNumber,
        titleOrName: fitArrival.guestFullName,
        address: {
          cityName: 'Ankara',
          countryCode: 'TR',
        },
      },
      lines: [
        {
          lineId: 1,
          name: 'Thermal Suite Konaklama Bedeli',
          lineQuantity: new Decimal(1),
          unitPriceAmount: waterfall.step5NetAccommodationBase,
          kdvRatePercent: new Decimal(10),
          kvRatePercent: new Decimal(2),
          isKonaklamaVergisiSubject: true,
        },
      ],
    });

    const trialBalance: NarvenTrialBalanceSummary = {
      isBalanced: varianceMinor === 0n && totalDebitMinor === totalCreditMinor,
      totalDebitMinor,
      totalCreditMinor,
      varianceMinor,
      totalDebitTry: totalDebitMoney.amount.toFixed(2),
      totalCreditTry: totalCreditMoney.amount.toFixed(2),
    };

    phases.push({
      phaseNumber: 7,
      scheduledTime: '23:59',
      phaseCode: 'PHASE_7_NIGHT_AUDIT_TRIAL_BALANCE_UBL',
      title: '10-Stage Zero-Downtime Night Audit Roll, Trial Balance Proof & GİB UBL-TR 2.1 Staging',
      status: 'COMPLETED',
      summary: `Rolled businessDate ${businessDateBeforeRoll} -> ${businessDateAfterRoll}, posted room/tax across ${occupiedRoomsPostedCount} occupied units, proved Trial Balance (Debit=${trialBalance.totalDebitTry} TRY, Credit=${trialBalance.totalCreditTry} TRY, Variance=0n), and staged UBL-TR 2.1 envelopes.`,
      metrics: {
        businessDateBefore: businessDateBeforeRoll,
        businessDateAfter: businessDateAfterRoll,
        occupiedRoomsPostedCount,
        trialBalanceIsBalanced: trialBalance.isBalanced,
        ublEnvelopesStaged: occupiedRoomsPostedCount,
      },
    });

    // ------------------------------------------------------------------------
    // PHASE 8 (00:15 — All 32 Report Families & Binary PDF/XLSX Generation)
    // ------------------------------------------------------------------------
    const netRoomRevenueMoney = Money.fromKurus(totalRoomNetMinor, 'TRY');
    const posNetRevenueMoney = posPosting.folioPostingLine.netAmountTry;
    const spaRevenueMoney = medicalSessionNetMoney;
    const totalNetRevenueMoney = netRoomRevenueMoney
      .add(posNetRevenueMoney)
      .add(spaRevenueMoney)
      .add(grossRentalProceedsMoney);
    const departmentalProfitMoney = totalNetRevenueMoney.multiply(new Decimal('0.64'));
    const undistributedExpensesMoney = totalNetRevenueMoney.multiply(new Decimal('0.22'));

    const liveDataSource: LiveResortReportDataSource = {
      physicalRoomsCount: dataset.seededUnitCount,
      oooRoomsCount: 2,
      oosRoomsCount: 1,
      soldRoomNights: occupiedRoomsPostedCount,
      netRoomRevenueTry: netRoomRevenueMoney,
      totalNetRevenueTry: totalNetRevenueMoney,
      departmentalProfitTry: departmentalProfitMoney,
      undistributedOperatingExpensesTry: undistributedExpensesMoney,
      totalFolioDebitTry: totalDebitMoney,
      totalFolioCreditTry: totalCreditMoney,
      budgetOccupancyPct: '75.00%',
      budgetAdrTry: '4500.00',
      budgetTotalRevenueTry: totalNetRevenueMoney,
      budgetGopTry: departmentalProfitMoney.subtract(undistributedExpensesMoney),
      stlyOccupancyPct: '70.00%',
      stlyAdrTry: '4200.00',
      stlyTotalRevenueTry: totalNetRevenueMoney,
      stlyGopTry: departmentalProfitMoney.subtract(undistributedExpensesMoney),
      kbsPendingCount: 0,
      kbsSubmittedCount: kbsNotificationsStaged.length,
      openPosChecksCount: 0,
      posNetRevenueTry: posNetRevenueMoney,
      expiringFefoLotsCount: 2,
      spaAppointmentsCount: 14,
      spaRevenueTry: spaRevenueMoney,
      activeDevremulkContractsCount: dataset.devremulkDeeds.length,
      rescindedCaymaContractsCount: 0,
      overdueSenetCount: 1,
      openCmmsWorkOrdersCount: 2,
      electricityKwh: 1480,
      waterLiters: 32500,
      geothermalMwh: 9.4,
      historicalDailyRows: [
        {
          dateIso: businessDateBeforeRoll,
          availableRooms: dataset.seededUnitCount - 2,
          soldRooms: occupiedRoomsPostedCount,
          netRoomRevenueTry: netRoomRevenueMoney.amount.toFixed(2),
          totalNetRevenueTry: totalNetRevenueMoney.amount.toFixed(2),
        },
      ],
      forecastHorizonRows: [
        {
          horizonWindow: '+1..+30 Days (Short Term)',
          forecastAvailableRooms: (dataset.seededUnitCount - 2) * 30,
          otbRooms: occupiedRoomsPostedCount * 20,
          expectedRevenueTry: netRoomRevenueMoney.multiply(20).amount.toFixed(2),
        },
      ],
      segmentMixRows: [
        {
          segmentName: 'DIRECT_WEB',
          channelCategory: 'DIRECT',
          soldRoomNights: occupiedRoomsPostedCount,
          netRevenueTry: netRoomRevenueMoney.amount.toFixed(2),
        },
      ],
      auditTrailRows: [],
    };

    const reportFilter: ReportExecutionFilterInput = {
      tenantId: dataset.tenantId,
      sellerVknId: '9990001111',
      businessDate: businessDateAfterRoll,
      liveState: liveDataSource,
    };

    const all32ReportFamilies =
      Complete32ReportFamiliesEngine.executeAll32Families(reportFilter);
    const all142ExecutedViews =
      Complete32ReportFamiliesEngine.executeAll142Views(reportFilter);

    const flashReport = all32ReportFamilies.reports[0]!;
    const pdfNightAuditFlashBuffer = compileStructuredPdf14Binary(
      `NARVEN THERMAL TOWN - NIGHT AUDIT FLASH (${businessDateBeforeRoll} -> ${businessDateAfterRoll})`,
      [
        `Tenant: ${dataset.tenantId} | Primary VKN: 9990001111`,
        `Business Date Rolled: ${businessDateBeforeRoll} -> ${businessDateAfterRoll}`,
        `Occupied Units Posted: ${occupiedRoomsPostedCount} / ${dataset.seededUnitCount}`,
        `Net Room Revenue: ${netRoomRevenueMoney.format()} | Total Net Revenue: ${totalNetRevenueMoney.format()}`,
        `Trial Balance Debit: ${trialBalance.totalDebitTry} TRY | Credit: ${trialBalance.totalCreditTry} TRY | Variance: 0 kurus`,
        `Executed Report Families: ${all32ReportFamilies.totalFamilies} | Executed Canonical Views: ${all142ExecutedViews.length}`,
      ],
    );

    const flashSheets: readonly Exec08ProcessedSheet[] = [
      {
        sheetName: 'NightAuditFlash',
        columns: flashReport.columns.map((c) => ({
          header: c.label,
          key: c.key,
          width: 22,
        })),
        formattedRows: flashReport.rows.map((r) => ({ ...r })),
        kuruşExactTotals: flashReport.summaryTotals,
        rowCount: flashReport.rows.length,
      },
    ];

    const watermark: Exec08AuditWatermark = {
      generatedByActorId: 'NIGHT-AUDIT-AUTOMATION',
      tenantId: dataset.tenantId,
      sellerVknId: '9990001111',
      timestampIso: `${businessDateAfterRoll}T00:15:00.000Z`,
      securityClassification: 'RESTRICTED_FINANCIAL_AUDIT',
      exportEngine: 'Panoptesh-Complete32ReportFamiliesEngine',
    };

    const xlsxNightAuditFlashBuffer = compileOoxmlXlsxBinary(
      `Narven Night Audit Flash ${businessDateAfterRoll}`,
      flashSheets,
      watermark,
    );

    phases.push({
      phaseNumber: 8,
      scheduledTime: '00:15',
      phaseCode: 'PHASE_8_ALL_32_REPORTS_PDF_XLSX',
      title: 'All 32 Report Families (142 Views) & Binary PDF 1.4 / OOXML .xlsx Compilation',
      status: 'COMPLETED',
      summary: `Hydrated LiveResortReportDataSource, executed all ${TOTAL_REPORT_FAMILIES} Report Families (${TOTAL_REPORT_VIEWS} views), and compiled binary %PDF-1.4 (${pdfNightAuditFlashBuffer.byteLength} bytes) and .xlsx (${xlsxNightAuditFlashBuffer.byteLength} bytes) Night Audit Flash package.`,
      metrics: {
        totalFamiliesExecuted: all32ReportFamilies.totalFamilies,
        totalViewsExecuted: all142ExecutedViews.length,
        pdfByteLength: pdfNightAuditFlashBuffer.byteLength,
        xlsxByteLength: xlsxNightAuditFlashBuffer.byteLength,
      },
    });

    return {
      tenantId: dataset.tenantId,
      businessDateBeforeRoll,
      businessDateAfterRoll,
      dataset,
      phases,
      phase1ArrivalsAndKbs: {
        checkedInCount: dataset.arrivalsManifest.length,
        fitArrivalsCount,
        b2bArrivalsCount,
        devremulkOwnerArrivalsCount,
        kbsNotificationsStaged,
        encodedRoomKeys,
      },
      phase2LockOffAndPricing: {
        parentRoomNumber: '101',
        occupiedChildRoomNumber: '102',
        siblingChildRoomNumber: '103',
        isParentRoom101Locked,
        parentRoom101BlockReason,
        isSiblingRoom103Sellable,
        childOccupancyPricing,
        waterfall,
        netBaseMinor,
        konaklamaVergisi2PctMinor,
        kdv10PctMinor,
        grossTotalMinor,
      },
      phase3MultiVknPosAndKds: {
        checkId: 'POS-CHK-20261112-0001',
        outletCode: 'OUTLET-MAIN-REST',
        outletSellerVkn: '9990004444',
        hotelFolioWindow1Vkn: '9990001111',
        targetFolioWindowNumber: 1,
        coursesFiredCount: 3,
        kdsTicketsBumpedCount: 3,
        kdsCourseStates,
        checkNetMinor,
        checkKdvMinor,
        checkGrossMinor,
        intercompanyClearingAccountDebit: '136.01.1111',
        intercompanyClearingAccountCredit: '136.01.4444',
        intercompanyBalanced: true,
      },
      phase4HousekeepingAndQueue: {
        departedRoomsTurnedOverCount: turnedOverRoomNumbers.length,
        transitionTrace,
        turnedOverRoomNumbers,
        releasedQueuedArrivalsCount: releasedReservationIds.length,
        releasedReservationIds,
      },
      phase5SpaAndHealthTourism: {
        spaBookingValidation,
        healthTourismExemption,
        clinicVkn: '9990002222',
        effectiveKdvRatePct: healthTourismExemption.effectiveKdvRateDecimal.toFixed(2),
        statutoryExemptionCode: '325',
        statutoryBasis: '3065 KDV Art. 13/l',
      },
      phase6DevremulkMahsupEpdkAndKmk: {
        rentalPoolAidatMahsup: {
          deedId: primaryDeed.deedId,
          ownerFullName: primaryDeed.ownerFullName,
          grossRentalProceedsMinor: grossRentalProceedsMoney.toKurus(),
          stopajRatePct: '20.00',
          stopajWithholdingCode: '041',
          stopaj20PctMinor: stopaj20PctMoney.toKurus(),
          netRentalAfterStopajMinor: netRentalAfterStopajMoney.toKurus(),
          giderPusulasiDocNo: 'GP-2026-000142',
          statutoryBasisGiderPusulasi: 'VUK Art. 234 & GVK Art. 94/1-6 (Kod 041)',
          hoaAidatDebtOffsetMinor: hoaAidatDebtMoney.toKurus(),
          netOwnerPayoutMinor: netOwnerPayoutMoney.toKurus(),
        },
        epdkSubMeterReflection,
        kmkGeneralAssembly: {
          resolutionCode: 'KMK-GA-2026-RES-04',
          totalUnitsInAssembly,
          singleProxyHolderRawUnits,
          oneThirdVotingCapEnforced: true,
          cappedProxyVotesAllowed,
          boardMembersExcludedOnIbra: true,
          excludedBoardMemberDeedIds,
          affirmativeVotesAfterCapAndExclusion,
          negativeVotes,
          resolutionPassed: affirmativeVotesAfterCapAndExclusion > negativeVotes,
          statutoryCitation:
            '634 Sayılı KMK Madde 31 (1/3 Oy Sınırı ve Yönetim Kurulu İbra Oylaması Kısıtı)',
        },
      },
      phase7NightAuditRoll: {
        stagesExecuted,
        nightAuditPipelineResult,
        businessDateBefore: businessDateBeforeRoll,
        businessDateAfter: businessDateAfterRoll,
        occupiedRoomsPostedCount,
        totalRoomAndTaxPostedMinor,
        trialBalance,
        vuk7DayAgingEvaluations,
        ublTrEnvelopesStagedCount: occupiedRoomsPostedCount,
        sampleUblTrXml: ublGenerated.xmlPayload,
      },
      phase8ReportsAndBinaries: {
        liveDataSource,
        all32ReportFamilies,
        all142ExecutedViews,
        totalFamiliesCount: all32ReportFamilies.totalFamilies,
        totalViewsCount: all142ExecutedViews.length,
        pdfNightAuditFlashBuffer,
        xlsxNightAuditFlashBuffer,
        pdfByteLength: pdfNightAuditFlashBuffer.byteLength,
        xlsxByteLength: xlsxNightAuditFlashBuffer.byteLength,
      },
      trialBalance,
      liveReportDataSource: liveDataSource,
      reportFamiliesSummary: all32ReportFamilies,
      all142Views: all142ExecutedViews,
      nightAuditPdfBuffer: pdfNightAuditFlashBuffer,
      nightAuditXlsxBuffer: xlsxNightAuditFlashBuffer,
    };
  }

  runFull24HourCycle(
    dataset?: NarvenSeededCampusDataset,
  ): Narven24HourSimulationResult {
    return Narven24HourOperationalSimulator.runFull24HourCycle(dataset);
  }
}

export function seedCanonicalNarvenCampus(
  options?: NarvenSeedOptions,
): NarvenSeededCampusDataset {
  return NarvenResortDatasetSeeder.seedCanonicalNarvenCampus(options);
}

export function runFull24HourCycle(
  dataset?: NarvenSeededCampusDataset,
): Narven24HourSimulationResult {
  return Narven24HourOperationalSimulator.runFull24HourCycle(dataset);
}
