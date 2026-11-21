import { describe, it, expect } from 'vitest';
import { Decimal, Money, Quantity } from '@panoptesh/kernel';
import {
  // Engine 5
  validateFiveDimensionalSpaBooking,
  evaluateHealthTourism13lExemption,
  evaluateDevremulkCoolingOffAndSenet,
  evaluateWristbandSpend,
  executeFefoLotPick,
  allocateButcheryCarcassYieldCost,
  SpaBookingRequest,
  ExistingSpaBooking,
  TherapistRosterInfo,
  GeothermalRefillPoolConfig,
  HealthTourismDossierInput,
  DevremulkContractEvaluationInput,
  WristbandSpendInput,
  InventoryLot,
  ButcheryCarcassYieldInput,

  // Engine 6
  buildLogoRestPayloadAndDeduplicate,
  buildDualJurisdictionKbsPayload,
  reconcileOkcReceiptsOnFinalEFatura,
  sanitizeLogoAuxilCode,
  normalizePanopteshDocNumber,
  LogoVoucherBuildInput,
  KbsDispatchInput,
  OkcFinalReconciliationInput,

  // Engine 7 & Step 7
  executeScopedCopilotTool,
  scrubCopilotOutputPii,
  computeThreeMarginAndSixComponentVariance,
  PanopteshPlaneService,
  computeDomainSeparatedHmac,
  StaffSessionContext,
  CopilotToolDescriptor,
  TurnState,
  ThreeMarginVarianceInput,

  // Step 6 Statutory Reports & Payroll
  computeKonaklamaVergisi,
  computeTurkishPayrollAndDenklestirme,
  STATUTORY_PAYROLL_SCHEDULES,
} from '../index.js';

describe('Wave 3 Part B: Core Hospitality Engines 5, 6, 7 & Step 7 Dual-Plane Intelligence', () => {
  // ===========================================================================
  // ENGINE 5: 5D SPA, HEALTH TOURISM 13/L, DEVREMÜLK & WMS
  // ===========================================================================
  describe('Engine 5: Spa, Health Tourism, Devremülk & WMS', () => {
    it('validates 5D non-overlapping booking intervals and respects turnaround windows', () => {
      const now = new Date('2026-11-12T10:00:00Z');
      const therapistRosters: TherapistRosterInfo[] = [
        {
          therapistId: 'TH-01',
          gender: 'FEMALE',
          certifiedSkills: ['THAI_MASSAGE', 'HAMMAM'],
          currentDailyFatigueCredits: 20,
          maxDailyFatigueCredits: 100,
        },
      ];

      const request: SpaBookingRequest = {
        bookingId: 'BK-101',
        roomId: 'SUITE-AILE-01',
        therapistIds: ['TH-01'],
        tubId: 'TUB-01',
        startTime: now,
        durationMinutes: 60,
        turnaroundMinutes: 25,
        requiresGeothermalRefill: true,
        refillDurationMinutes: 10,
        guestGender: 'FEMALE',
        genderPreference: 'FEMALE',
      };

      // 1. Valid booking on empty calendar
      const res1 = validateFiveDimensionalSpaBooking(request, [], therapistRosters);
      expect(res1.valid).toBe(true);
      expect(res1.errors.length).toBe(0);
      expect(res1.turnaroundInterval).toBeDefined();

      // 2. Collision on Dimension 1: Room overlap during turnaround
      const existing: ExistingSpaBooking[] = [
        {
          bookingId: 'BK-099',
          roomId: 'SUITE-AILE-01',
          therapistIds: ['TH-OTHER'],
          sessionInterval: {
            start: new Date(now.getTime() - 40 * 60_000),
            end: new Date(now.getTime() + 20 * 60_000),
          },
          turnaroundInterval: {
            start: new Date(now.getTime() + 20 * 60_000),
            end: new Date(now.getTime() + 45 * 60_000), // turnaround ends after request start!
          },
        },
      ];
      const res2 = validateFiveDimensionalSpaBooking(request, existing, therapistRosters);
      expect(res2.valid).toBe(false);
      expect(res2.conflictDimension).toBe('ROOM');

      // 3. Gender preference mismatch
      const maleTherapistRosters: TherapistRosterInfo[] = [
        {
          therapistId: 'TH-02',
          gender: 'MALE',
          certifiedSkills: ['THAI_MASSAGE'],
          currentDailyFatigueCredits: 0,
          maxDailyFatigueCredits: 100,
        },
      ];
      const requestWithMale = { ...request, therapistIds: ['TH-02'] };
      const res3 = validateFiveDimensionalSpaBooking(requestWithMale, [], maleTherapistRosters);
      expect(res3.valid).toBe(false);
      expect(res3.conflictDimension).toBe('GENDER_MISMATCH');

      // 4. Fatigue cap exceeded
      const tiredTherapistRoster: TherapistRosterInfo[] = [
        {
          therapistId: 'TH-01',
          gender: 'FEMALE',
          certifiedSkills: ['THAI_MASSAGE'],
          currentDailyFatigueCredits: 90, // 90 + 20 > 100
          maxDailyFatigueCredits: 100,
        },
      ];
      const res4 = validateFiveDimensionalSpaBooking(request, [], tiredTherapistRoster);
      expect(res4.valid).toBe(false);
      expect(res4.conflictDimension).toBe('FATIGUE_CAP_EXCEEDED');

      // 5. Dimension 5: Geothermal refill concurrency exceeded
      const refillPool: GeothermalRefillPoolConfig = {
        maxConcurrentRefills: 1,
        activeRefillIntervals: [
          {
            start: new Date(now.getTime() + 70 * 60_000),
            end: new Date(now.getTime() + 85 * 60_000),
          },
        ],
      };
      const res5 = validateFiveDimensionalSpaBooking(request, [], therapistRosters, refillPool);
      expect(res5.valid).toBe(false);
      expect(res5.conflictDimension).toBe('GEOTHERMAL_REFILL_CAPACITY');
    });

    it('enforces all 8 statutory points of KDVK Art. 13/l (Code 325) and auto-downgrades to 20% KDV', () => {
      const validMatrah = Money.from(50000, 'TRY');
      const baseInput: HealthTourismDossierInput = {
        dossierId: 'DOS-2026-001',
        guestId: 'G-GER-8812',
        citizenship: 'DE',
        hasTurkishCitizenshipOrMaviKart: false,
        hasYknResidencyPermit: false,
        daysInTurkeyLast12Months: 14,
        foreignPassportNumber: 'C09481920',
        hasPassportBioScan: true,
        hasEntryStampOrETicket: true,
        isMinistryLicensedPremises: true,
        sellerVknId: 'VKN-CLINIC-01',
        clinicVknId: 'VKN-CLINIC-01',
        serviceClassification: 'MEDICAL_FTR_CURE',
        ftrDoctorPrescriptionId: 'RX-99412',
        hasSignedClinicalCureLogs: true,
        hasFxPaymentProof: true,
        folioWindowNumber: 3, // W3_MEDICAL_CLINIC_13L
        hasAccommodationOrFnbItemsInWindow: false,
        hasMedicalDirectorSignOff: true,
        hasIncomeAuditorSignOff: true,
        invoiceGrossMatrah: validMatrah,
      };

      // 1. All 8 points valid -> 0% KDV Code 325
      const resPass = evaluateHealthTourism13lExemption(baseInput);
      expect(resPass.status).toBe('VERIFIED_EXEMPT_CODE_325');
      expect(resPass.isExempt).toBe(true);
      expect(resPass.effectiveKdvRateDecimal.toString()).toBe('0');
      expect(resPass.calculatedKdvMoney.amount.toString()).toBe('0');
      expect(resPass.ublTrExemptionReasonCode).toBe('325');

      // 2. Turkish citizen attempting exemption -> Downgrades to 20%
      const resFailCitizen = evaluateHealthTourism13lExemption({
        ...baseInput,
        citizenship: 'TR',
        hasTurkishCitizenshipOrMaviKart: true,
      });
      expect(resFailCitizen.status).toBe('DISQUALIFIED_RETROACTIVE_20PCT_KDV');
      expect(resFailCitizen.isExempt).toBe(false);
      expect(resFailCitizen.effectiveKdvRateDecimal.toString()).toBe('0.2');
      expect(resFailCitizen.calculatedKdvMoney.amount.toString()).toBe('10000'); // 50000 * 0.20 = 10000
      expect(resFailCitizen.missingRequirements.length).toBeGreaterThan(0);

      // 3. Folio Window mixing (billed on Window 1 with Accommodation) -> Downgrades to 20%
      const resFailMixing = evaluateHealthTourism13lExemption({
        ...baseInput,
        folioWindowNumber: 1,
        hasAccommodationOrFnbItemsInWindow: true,
      });
      expect(resFailMixing.status).toBe('DISQUALIFIED_RETROACTIVE_20PCT_KDV');
      expect(resFailMixing.calculatedKdvMoney.amount.toString()).toBe('10000');

      // 4. Cosmetic/Wellness service -> Downgrades to 20%
      const resFailCosmetic = evaluateHealthTourism13lExemption({
        ...baseInput,
        serviceClassification: 'AESTHETIC_WELLNESS',
      });
      expect(resFailCosmetic.status).toBe('DISQUALIFIED_RETROACTIVE_20PCT_KDV');
    });

    it('enforces Deeded Devremülk TKHK Art. 50 cooling-off lock, CAYMA_AFTER_UNLOCK_POSTMARKED and TKHK Art. 19 acceleration', () => {
      const signDate = new Date('2026-11-01T10:00:00Z');
      const day10 = new Date('2026-11-11T10:00:00Z');
      const day16 = new Date('2026-11-17T10:00:00Z');
      const contractPrice = Money.from(300000, 'TRY');

      // 1. Down-payment collection during Days 1..14 is HARD-BLOCKED
      const evalDay10: DevremulkContractEvaluationInput = {
        contractId: 'DEV-441',
        contractNumber: 'CNT-2026-441',
        contractStatus: 'SIGNED_14D_COOLING_OFF_LOCKED',
        signDate,
        allThreeDocumentsDeliveredDate: signDate,
        evaluationDate: day10,
        attemptedAction: 'COLLECT_DOWN_PAYMENT',
        attemptedPaymentAmount: Money.from(50000, 'TRY'),
        contractTotalAmount: contractPrice,
      };
      const resLocked = evaluateDevremulkCoolingOffAndSenet(evalDay10);
      expect(resLocked.allowed).toBe(false);
      expect(resLocked.errorCode).toBe('TKHK_ART50_COOLING_OFF_LOCKED');

      // 2. CAYMA_AFTER_UNLOCK_POSTMARKED: Postmarked on Day 14, arrived on Day 16
      const evalLateCayma: DevremulkContractEvaluationInput = {
        contractId: 'DEV-441',
        contractNumber: 'CNT-2026-441',
        contractStatus: 'ACTIVE_UNLOCKED',
        signDate,
        allThreeDocumentsDeliveredDate: signDate,
        evaluationDate: day16,
        rescissionPostmarkDate: new Date('2026-11-14T15:00:00Z'), // Day 14 postmark!
        rescissionArrivalDate: day16,
        contractTotalAmount: contractPrice,
        attemptedPaymentAmount: Money.from(50000, 'TRY'),
      };
      const resCayma = evaluateDevremulkCoolingOffAndSenet(evalLateCayma);
      expect(resCayma.allowed).toBe(true);
      expect(resCayma.resolvedStatus).toBe('CAYMA_AFTER_UNLOCK_POSTMARKED');
      expect(resCayma.caymaAfterUnlockReversal?.reverseRevenueRequired).toBe(true);
      expect(resCayma.caymaAfterUnlockReversal?.refundMandateAmount.amount.toString()).toBe('50000');

      // 3. Emre Yazılı note rejected under TKHK Art. 4(5)
      const evalEmreYazili: DevremulkContractEvaluationInput = {
        contractId: 'DEV-442',
        contractNumber: 'CNT-2026-442',
        contractStatus: 'ACTIVE_UNLOCKED',
        signDate,
        allThreeDocumentsDeliveredDate: signDate,
        evaluationDate: day16,
        attemptedAction: 'ISSUE_SENET',
        contractTotalAmount: contractPrice,
        senetNotes: [
          {
            noteId: 'NOTE-1',
            sequenceNumber: 1,
            totalSequence: 12,
            contractNumber: 'CNT-2026-442',
            noteAmount: Money.from(25000, 'TRY'),
            dueDate: new Date('2026-12-15Z'),
            senetType: 'EMRE_YAZILI', // Prohibited!
            isCiroEdilemez: false,
            status: 'STAGED_POST_14D',
            isOverdue: false,
          },
        ],
      };
      const resEmre = evaluateDevremulkCoolingOffAndSenet(evalEmreYazili);
      expect(resEmre.allowed).toBe(false);
      expect(resEmre.errorCode).toBe('TKHK_ART4_5_EMRE_YAZILI_PROHIBITED');

      // 4. TKHK Art. 19 Acceleration Guard: Requires >= 2 consecutive overdue + >= 10% principal + 30d warning
      const evalAcceleration: DevremulkContractEvaluationInput = {
        contractId: 'DEV-443',
        contractNumber: 'CNT-2026-443',
        contractStatus: 'ACTIVE_UNLOCKED',
        signDate,
        allThreeDocumentsDeliveredDate: signDate,
        evaluationDate: new Date('2027-03-01Z'),
        attemptedAction: 'ACCELERATE_SENET',
        contractTotalAmount: contractPrice, // 300,000 TRY (10% = 30,000 TRY)
        warningNoticeSentDate: new Date('2027-01-20Z'), // > 30 days ago
        senetNotes: [
          {
            noteId: 'NOTE-1',
            sequenceNumber: 1,
            totalSequence: 10,
            contractNumber: 'CNT-2026-443',
            noteAmount: Money.from(20000, 'TRY'),
            dueDate: new Date('2026-12-01Z'),
            senetType: 'NAMA_YAZILI',
            isCiroEdilemez: true,
            status: 'OVERDUE_DEFAULT',
            isOverdue: true,
          },
          {
            noteId: 'NOTE-2',
            sequenceNumber: 2,
            totalSequence: 10,
            contractNumber: 'CNT-2026-443',
            noteAmount: Money.from(20000, 'TRY'), // 20k + 20k = 40k > 30k (10%)
            dueDate: new Date('2027-01-01Z'),
            senetType: 'NAMA_YAZILI',
            isCiroEdilemez: true,
            status: 'OVERDUE_DEFAULT',
            isOverdue: true,
          },
        ],
      };
      const resAcc = evaluateDevremulkCoolingOffAndSenet(evalAcceleration);
      expect(resAcc.allowed).toBe(true);
      expect(resAcc.accelerationApproved).toBe(true);

      // 5. Çark Rotation: Head of queue assigned + Closer assist pairing permitted
      const evalCark: DevremulkContractEvaluationInput = {
        contractId: 'DEV-444',
        contractNumber: 'CNT-2026-444',
        contractStatus: 'ACTIVE_UNLOCKED',
        signDate,
        allThreeDocumentsDeliveredDate: signDate,
        evaluationDate: day16,
        attemptedAction: 'NORMAL_OPERATIONS',
        contractTotalAmount: contractPrice,
        repRotationQueue: ['REP-ALICE', 'REP-BOB', 'REP-CHARLIE'],
        assignedRepId: 'REP-ALICE',
        closerRepId: 'CLOSER-M05-DAVE',
      };
      const resCark = evaluateDevremulkCoolingOffAndSenet(evalCark);
      expect(resCark.allowed).toBe(true);
      expect(resCark.carkAssignment?.assignedRepId).toBe('REP-ALICE');
      expect(resCark.carkAssignment?.closerRepId).toBe('CLOSER-M05-DAVE');
      expect(resCark.carkAssignment?.isAssistedClose).toBe(true);
    });

    it('enforces POS wristband balance, 250 TRY offline floor escrow, TAPDK age guard, FEFO pick & butchery yield cost', () => {
      const now = new Date('2026-11-12T14:00:00Z');
      const balance500 = Money.from(500, 'TRY');

      // 1. Minor attempting alcoholic spend blocked by TAPDK guard
      const minorBirth = new Date('2010-05-15Z'); // 16 years old
      const spendInputMinor: WristbandSpendInput = {
        wristbandId: 'WB-101',
        currentWristbandBalance: balance500,
        requestedSpendAmount: Money.from(80, 'TRY'),
        outletVknId: 'VKN-BAR-01',
        outletType: 'FNB',
        isAlcoholicItem: true,
        guestBirthDate: minorBirth,
        transactionTimestamp: now,
        isOfflineTransaction: false,
      };
      const resMinor = evaluateWristbandSpend(spendInputMinor);
      expect(resMinor.approved).toBe(false);
      expect(resMinor.errorCode).toBe('TAPDK_MINORS_ALCOHOL_PROHIBITED');

      // 2. Offline floor escrow limit: spend > 250 TRY blocked
      const adultBirth = new Date('1990-01-01Z');
      const spendInputOffline: WristbandSpendInput = {
        wristbandId: 'WB-102',
        currentWristbandBalance: balance500,
        requestedSpendAmount: Money.from(200, 'TRY'),
        priorOfflineSpendAmount: Money.from(100, 'TRY'), // 200 + 100 = 300 > 250 TRY
        outletVknId: 'VKN-FNB-01',
        outletType: 'FNB',
        isAlcoholicItem: false,
        guestBirthDate: adultBirth,
        transactionTimestamp: now,
        isOfflineTransaction: true,
      };
      const resOffline = evaluateWristbandSpend(spendInputOffline);
      expect(resOffline.approved).toBe(false);
      expect(resOffline.errorCode).toBe('OFFLINE_FLOOR_LIMIT_EXCEEDED');

      // 3. Successful spend
      const spendInputSuccess: WristbandSpendInput = {
        wristbandId: 'WB-103',
        currentWristbandBalance: balance500,
        requestedSpendAmount: Money.from(150, 'TRY'),
        outletVknId: 'VKN-FNB-01',
        outletType: 'FNB',
        isAlcoholicItem: false,
        guestBirthDate: adultBirth,
        transactionTimestamp: now,
        isOfflineTransaction: false,
      };
      const resSuccess = evaluateWristbandSpend(spendInputSuccess);
      expect(resSuccess.approved).toBe(true);
      expect(resSuccess.remainingWristbandBalance.amount.toString()).toBe('350');

      // 4. Physical FEFO Picking (orders by earliest expiry first, moving weighted average)
      const lots: InventoryLot[] = [
        {
          lotId: 'LOT-C',
          skuCode: 'BEEF-TENDERLOIN',
          quantityOnHand: Quantity.from(10, 'KG'),
          expiryDate: new Date('2026-11-30Z'), // Latest expiry
          receivedDate: new Date('2026-11-01Z'),
          unitCostPrice: Money.from(400, 'TRY'),
        },
        {
          lotId: 'LOT-A',
          skuCode: 'BEEF-TENDERLOIN',
          quantityOnHand: Quantity.from(5, 'KG'),
          expiryDate: new Date('2026-11-15Z'), // Earliest expiry!
          receivedDate: new Date('2026-11-05Z'),
          unitCostPrice: Money.from(380, 'TRY'),
        },
        {
          lotId: 'LOT-B',
          skuCode: 'BEEF-TENDERLOIN',
          quantityOnHand: Quantity.from(10, 'KG'),
          expiryDate: new Date('2026-11-20Z'), // Mid expiry
          receivedDate: new Date('2026-11-03Z'),
          unitCostPrice: Money.from(390, 'TRY'),
        },
      ];

      const pickResult = executeFefoLotPick(Quantity.from(10, 'KG'), lots);
      expect(pickResult.fullyFulfilled).toBe(true);
      expect(pickResult.pickedLots.length).toBe(2);
      expect(pickResult.pickedLots[0]?.lotId).toBe('LOT-A'); // First-expired picked first!
      expect(pickResult.pickedLots[0]?.quantityPicked.amount.toString()).toBe('5');
      expect(pickResult.pickedLots[1]?.lotId).toBe('LOT-B');
      expect(pickResult.pickedLots[1]?.quantityPicked.amount.toString()).toBe('5');

      // Moving weighted avg cost: (5 * 380 + 5 * 390) / 10 = 385.00 TRY
      expect(pickResult.movingWeightedAverageCost.amount.toString()).toBe('385');

      // 5. Butchery Carcass Yield Allocation (WMS-06)
      const carcassInput: ButcheryCarcassYieldInput = {
        carcassLotId: 'CARC-901',
        totalCarcassPurchaseCost: Money.from(54000, 'TRY'), // 120 kg @ 450 TRY/kg = 54,000 TRY
        subCuts: [
          { subCutCode: 'BONFILE', name: 'Tenderloin', yieldedWeightKg: 8, marketValueMultiplier: 2.5 },
          { subCutCode: 'ANTRIKOT', name: 'Ribeye', yieldedWeightKg: 12, marketValueMultiplier: 2.0 },
          { subCutCode: 'KIYMA', name: 'Ground Beef', yieldedWeightKg: 70, marketValueMultiplier: 0.9 },
          { subCutCode: 'KEMIK', name: 'Soup Bones', yieldedWeightKg: 30, marketValueMultiplier: 0.1 },
        ],
      };
      const yieldRes = allocateButcheryCarcassYieldCost(carcassInput);
      expect(yieldRes.residualKurus).toBe(0n);
      expect(yieldRes.totalAllocatedCostMoney.amount.toString()).toBe('54000');
      expect(yieldRes.allocatedSubCuts.length).toBe(4);
      // Prime bonfile unit cost is significantly higher than soup bones
      const bonfile = yieldRes.allocatedSubCuts.find((c) => c.subCutCode === 'BONFILE')!;
      const kemik = yieldRes.allocatedSubCuts.find((c) => c.subCutCode === 'KEMIK')!;
      expect(bonfile.allocatedUnitCostMoney.amount.greaterThan(kemik.allocatedUnitCostMoney.amount)).toBe(true);
    });
  });

  // ===========================================================================
  // ENGINE 6: LOGO REST API, GİB & KBS INTEGRATION BRIDGE
  // ===========================================================================
  describe('Engine 6: Logo REST API, GİB & KBS Integration Bridge', () => {
    it('enforces Logo Tiger 10-char AUXIL_CODE limit and Query-Before-Retry idempotency', () => {
      // 1. Auxil code length limit
      expect(sanitizeLogoAuxilCode('OVER_TEN_CHARACTERS')).toBe('OVER_TEN_C');
      expect(sanitizeLogoAuxilCode('PANOPTESH')).toBe('PANOPTESH');

      // 2. Normalizes 32-char hex DOC_NUMBER
      const uid = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
      expect(normalizePanopteshDocNumber(uid)).toBe('9b1deb4d3b7d4bad9bdd2b0d7b3dcb6d');

      // 3. Query-Before-Retry: Existing logical reference returns ACK_LOGICALREF_LINKED
      const glInput: LogoVoucherBuildInput = {
        voucherType: 'GL_VOUCHER',
        panopteshExtRefUid: uid,
        date: new Date('2026-11-12Z'),
        notes1: 'Night Audit voucher',
        glTransactions: [
          {
            glCode: '100.01.001',
            sign: 0,
            debitAmount: Money.from(1000, 'TRY'),
            creditAmount: Money.zero('TRY'),
            description: 'Kasa Giriş',
          },
        ],
      };
      const resExisting = buildLogoRestPayloadAndDeduplicate(glInput, 849201);
      expect(resExisting.status).toBe('ACK_LOGICALREF_LINKED');
      expect(resExisting.internalReference).toBe(849201);

      // 4. Fresh dispatch: Builds complete payload with DOC_NUMBER and AUXIL_CODE
      const resFresh = buildLogoRestPayloadAndDeduplicate(glInput);
      expect(resFresh.status).toBe('QUERY_BEFORE_RETRY_CHECK');
      expect(resFresh.payload?.DOC_NUMBER).toBe('9b1deb4d3b7d4bad9bdd2b0d7b3dcb6d');
      expect(resFresh.payload?.AUXIL_CODE).toBe('PANOPTESH');

      // 5. Sales Invoice carries 0059_KONAKLAMA add tax and ALREADY_SENT_TO_GIB
      const salesInput: LogoVoucherBuildInput = {
        voucherType: 'SALES_INVOICE',
        panopteshExtRefUid: 'e4d909c2-90d0-43f6-8f8b-9f12c9411201',
        date: new Date('2026-11-12Z'),
        arpCode: '120.02.ETS001',
        notes1: 'Batch Invoicing',
        salesItems: [
          {
            itemType: 4,
            masterCode: 'SRV.KONAKLAMA.10',
            glCode1: '600.01.001',
            glCode2: '391.01.010',
            quantity: 1,
            priceAmount: Money.from(100000, 'TRY'),
            vatRatePercent: 10,
            addTaxCode: '0059_KONAKLAMA',
            addTaxRatePercent: 1.0,
            addTaxAmount: Money.from(1000, 'TRY'),
            addTaxGlCode: '360.04.001',
            description: 'Accommodation',
          },
        ],
      };
      const resSales = buildLogoRestPayloadAndDeduplicate(salesInput);
      expect(resSales.payload?.TYPE).toBe(9);
      expect(resSales.payload?.ALREADY_SENT_TO_GIB).toBe(true);
      expect(resSales.payload?.TRANSACTIONS.items[0]?.ADD_TAX_CODE).toBe('0059_KONAKLAMA');

      // 6. e-Defter Closed Period Lock: routes to prior period adjustment queue
      const lockedInput: LogoVoucherBuildInput = {
        ...glInput,
        date: new Date('2026-09-15Z'),
        companyLockedUntilDate: new Date('2026-09-30Z'), // sealed!
      };
      const resLocked = buildLogoRestPayloadAndDeduplicate(lockedInput);
      expect(resLocked.status).toBe('PRIOR_PERIOD_ADJUSTMENT_ROUTED');
      expect(resLocked.isPeriodLocked).toBe(true);
      expect(resLocked.adjustedPostingDate?.toISOString().slice(0, 10)).toBe('2026-10-01');
    });

    it('builds dual-jurisdiction KBS XML with 4G failover and reconciles prior YN ÖKC cash register receipts', () => {
      // 1. Dual KBS jurisdiction (Jandarma) with 4G failover on primary WAN drop
      const kbsInput: KbsDispatchInput = {
        stayId: '6f9619ff-8b86-d011-b42d-00cf4fc964ff',
        roomNumber: 'B-204',
        buildingBlockId: 'BLOCK-B',
        jurisdiction: 'JANDARMA',
        islemTipi: 'GIRIS_BILDIRIMI',
        accommodationType: 'DEVREMULK_MISAFIR_KULLANDIRIM',
        tesisKodu: '14008921',
        primaryWanHealthy: false, // Fiber drop -> 4G fallback
        guests: [
          {
            tcknOrPassport: '12345678902',
            firstName: 'Ahmet',
            lastName: 'Yilmaz',
            fatherName: 'Mehmet',
            motherName: 'Ayse',
            birthDate: new Date('1984-05-19Z'),
            nationalityCode: 'TUR',
          },
        ],
      };
      const kbsRes = buildDualJurisdictionKbsPayload(kbsInput);
      expect(kbsRes.outboxStatus).toBe('RETRY_4G_FALLBACK');
      expect(kbsRes.isCellular4gFallback).toBe(true);
      expect(kbsRes.xmlPayload).toContain('kbsAuthority="JANDARMA_GENEL_KOMUTANLIGI"');
      expect(kbsRes.xmlPayload).toContain('<TesisKodu>14008921</TesisKodu>');

      // 2. YN ÖKC Final e-Fatura Reconciliation: Deducts prior interim receipts
      const baseMatrah = Money.from(10000, 'TRY');
      const priorReceipts = [
        {
          receiptNumber: '0041',
          zNumber: '012',
          fiscalDate: new Date('2026-11-10Z'),
          amountTry: Money.from(2000, 'TRY'),
          kdvTry: Money.from(200, 'TRY'),
          outletVknId: 'VKN-FNB',
          description: 'Spa Cafe spend',
        },
      ];
      const okcReconInput: OkcFinalReconciliationInput = {
        folioId: 'FOLIO-881',
        grossFolioBaseMatrah: baseMatrah,
        statutoryKdvRate: new Decimal('0.10'), // 10% KDV = 1,000 TRY
        statutoryKvRate: new Decimal('0.02'), // 2% KV = 200 TRY -> Total Gross = 11,200 TRY
        priorOkcReceipts: priorReceipts,
      };

      const reconRes = reconcileOkcReceiptsOnFinalEFatura(okcReconInput);
      expect(reconRes.originalGrossFolioTotalMoney.amount.toString()).toBe('11200');
      expect(reconRes.totalPriorOkcDeductionMoney.amount.toString()).toBe('2000');
      // Net Payable = 11,200 - 2,000 = 9,200 TRY (Zero double reporting)
      expect(reconRes.netPayableOnFinalEFaturaMoney.amount.toString()).toBe('9200');
      expect(reconRes.ublTrPrepaymentXmlFragment).toContain('<cbc:InstructionNote>YN OKC Fis Mahsubu - Tekrarlanan KDV Onleme</cbc:InstructionNote>');
    });
  });

  // ===========================================================================
  // ENGINE 7 & STEP 7: DUAL-PLANE INTELLIGENCE & COPILOT PIPELINE
  // ===========================================================================
  describe('Engine 7 & Step 7: Dual-Plane Intelligence & Scoped Copilot', () => {
    it('executes 4-Gate Copilot Pipeline: Gate A (SGK/YMM), Gate B (Taint), Gate C (Model Liveness) and PII scrubber', async () => {
      const authorizedExecutive: StaffSessionContext = {
        id: 'usr-fom-1',
        roleCode: 'D05_FRONT_OFFICE_MANAGER',
        roleIndex: 31,
        isActive: true,
        sgkVerified: true,
        tenantId: 'TENANT-BOLU-01',
        allowedVknIds: ['VKN-HOTEL-01'],
        allowedBlockIds: ['BLOCK-A', 'BLOCK-B'],
        allowedOutletIds: ['OUT-01'],
      };

      const testProposalTool: CopilotToolDescriptor<{ unitCode: string }, { staged: boolean }> = {
        toolKey: 'FO_PROPOSE_SWAP', // Proposal tool in ACTION_REGISTRY
        name: 'fd_propose_unit_swap',
        mode: 'PROPOSAL',
        isMultiRowScan: false,
        runReadPhase: async () => ({ value: { staged: true } }),
      };

      // 1. Gate C: Local Inference Unavailable short-circuits BEFORE entity lookup and omits "permitted": true
      const turnStateClean: TurnState = { taintedByUntrustedFreeText: false, turnNonce: 'nonce-123' };
      const resOffline = await executeScopedCopilotTool(
        authorizedExecutive,
        testProposalTool,
        { unitCode: 'B-204' },
        turnStateClean,
        false, // inference offline!
      );
      expect(resOffline.status).toBe('MODEL_UNAVAILABLE');
      expect('permitted' in resOffline).toBe(false); // Oracle prevention invariant!

      // 2. Gate B: Tainted by untrusted free text blocks proposal tools
      const turnStateTainted: TurnState = { taintedByUntrustedFreeText: true, turnNonce: 'nonce-456' };
      const resTainted = await executeScopedCopilotTool(
        authorizedExecutive,
        testProposalTool,
        { unitCode: 'B-204' },
        turnStateTainted,
        true,
      );
      expect(resTainted.status).toBe('REFUSED');
      expect(resTainted.code).toBe('PROMPT_INJECTION_TAINT_BLOCK');

      // 3. Gate A: SGK unverified actor is refused with byte-identical refusal
      const unverifiedActor: StaffSessionContext = {
        ...authorizedExecutive,
        sgkVerified: false,
      };
      const resUnverified = await executeScopedCopilotTool(
        unverifiedActor,
        testProposalTool,
        { unitCode: 'B-204' },
        turnStateClean,
        true,
      );
      expect(resUnverified.status).toBe('REFUSED');
      expect(resUnverified.code).toBe('ENTITY_NOT_FOUND_OR_UNAUTHORIZED');

      // 4. PII Scrubber delegates to kernel and removes TCKN, IBAN, phone, email, MRZ, and intl +E.164
      const rawTextWithPii =
        'Guest with TCKN 10000000146, email vip@example.com, IBAN TR330006100519786457841326 called from +90 532 123 45 67 and +44 20 7946 0958; MRZ P<TURKAYA<<MEHMET<<<<<<<<<<<<<<<<<<<<<<<<<<<<\nU123456780TUR8501011M3001015<<<<<<<<<<<<<<04';
      const scrubbed = scrubCopilotOutputPii(rawTextWithPii);
      expect(scrubbed).not.toContain('10000000146');
      expect(scrubbed).not.toContain('vip@example.com');
      expect(scrubbed).not.toContain('TR330006100519786457841326');
      expect(scrubbed).not.toContain('+44 20 7946 0958');
      expect(scrubbed).not.toContain('P<TURKAYA');
      expect(scrubbed).toContain('[REDACTED_TCKN]');
      expect(scrubbed).toContain('[REDACTED_EMAIL]');
      expect(scrubbed).toContain('[REDACTED_IBAN]');
      expect(scrubbed).toContain('[REDACTED_PHONE]');
      expect(scrubbed).toContain('[REDACTED_PASSPORT_MRZ]');
    });

    it('computes Three-Margin Truth (T-440) & 6-component exact variance with 0.00 kuruş residual (T-441)', () => {
      const varianceInput: ThreeMarginVarianceInput = {
        quotedGrossRevenueFx: Money.from(112000, 'TRY'), // Net = 100,000 TRY (10% KDV + 2% KV)
        realisedGrossRevenueFx: Money.from(100800, 'TRY'), // Net = 90,000 TRY
        fxQuoted: new Decimal('1.00'),
        fxInvoiced: new Decimal('1.05'),
        fxSettledOrTcmbMark: new Decimal('1.08'),
        statutoryKdvRate: new Decimal('0.10'),
        statutoryKvRate: new Decimal('0.02'),
        stdCostAtQuoteTry: Money.from(60000, 'TRY'),
        currentStdCostAtQuotedVolTry: Money.from(62000, 'TRY'),
        stdCostAtBilledVolTry: Money.from(55000, 'TRY'),
        actualIncurredFloorCostTry: Money.from(58000, 'TRY'),
        materialPriceVarianceTry: Money.from(1200, 'TRY'),
        yieldVarianceTry: Money.from(800, 'TRY'),
        labourActualCostTry: Money.from(25000, 'TRY'),
        labourStdCostAtBilledVolTry: Money.from(24000, 'TRY'), // +1000
        utilityActualCostTry: Money.from(12000, 'TRY'),
        utilityStdCostAtBilledVolTry: Money.from(11500, 'TRY'), // +500
        overheadActualCostTry: Money.from(20000, 'TRY'),
        overheadStdCostAtBilledVolTry: Money.from(20500, 'TRY'), // -500
      };

      const varianceRes = computeThreeMarginAndSixComponentVariance(varianceInput);

      // Quoted Margin = 100,000 - 60,000 = 40,000 TRY
      expect(varianceRes.quotedMarginTry.amount.toString()).toBe('40000');
      // Realised Ops Margin = 90,000 - 58,000 = 32,000 TRY
      expect(varianceRes.realisedMarginOpsTry.amount.toString()).toBe('32000');
      // Total Operational Variance = 40,000 - 32,000 = 8,000 TRY
      expect(varianceRes.totalOperationalVarianceTry.amount.toString()).toBe('8000');

      // Delta Commercial = (100,000 - 90,000) - (60,000 - 55,000) = 10,000 - 5,000 = 5,000 TRY
      expect(varianceRes.deltaCommercialTry.amount.toString()).toBe('5000');

      // Check sum of components identity:
      // Delta_total = Delta_commercial (15000) + Delta_material (1200) + Delta_yield (800) + Delta_labour (1000) + Delta_utility (500) + Delta_overhead (-500)
      // Note: Delta_material + Delta_yield + Delta_labour + Delta_utility + Delta_overhead = C_actual - C_std_at_billed_vol
      // Total variance = (R_quote - R_realised) + (C_std_quote - C_std_billed) - (C_actual - C_std_billed)
      // EXACT ZERO RESIDUAL KURUŞ GUARANTEE
      expect(varianceRes.residualKurus).toBe(0n);

      // 3-date FX split verified
      expect(varianceRes.threeDateFxSplit.commercialFxDriftNetTry.isPositive()).toBe(true);
      expect(varianceRes.threeDateFxSplit.accountingKurFarkiNetTry.isPositive()).toBe(true);
    });

    it('enforces PanopteshPlaneService k >= 5 gate, (p, q) dominance suppression, HMAC tokens & Two-Hop Quarantine', () => {
      // 1. Cohort k >= 5 gate: k = 4 is suppressed
      const resK4 = PanopteshPlaneService.evaluateCohortBenchmarkK5Gate({
        distinctPeerInstallations: 4,
        peerVolumeShares: [0.25, 0.25, 0.25, 0.25],
      });
      expect(resK4.status).toBe('SUPPRESSED');
      expect(resK4.reasonKey).toBe('metric.empty.cohort_below_k5_threshold');

      // 2. Dominance suppression: single peer > 50%
      const resDominance = PanopteshPlaneService.evaluateCohortBenchmarkK5Gate({
        distinctPeerInstallations: 5,
        peerVolumeShares: [0.55, 0.15, 0.10, 0.10, 0.10],
      });
      expect(resDominance.status).toBe('SUPPRESSED');
      expect(resDominance.reasonKey).toBe('metric.empty.cohort_dominance_suppressed');

      // 3. Clean cohort k = 6 passes
      const resK6 = PanopteshPlaneService.evaluateCohortBenchmarkK5Gate({
        distinctPeerInstallations: 6,
        peerVolumeShares: [0.20, 0.20, 0.18, 0.16, 0.14, 0.12],
      });
      expect(resK6.status).toBe('OK');
      expect(resK6.permitted).toBe(true);

      // 4. Domain-separated epoch HMAC tokens
      const hmac1 = computeDomainSeparatedHmac('PHYSICAL_UNIT', 'epoch-2026-11', 'room-204');
      const hmac2 = computeDomainSeparatedHmac('SPA_SLOT', 'epoch-2026-11', 'room-204');
      expect(hmac1.startsWith('coh_')).toBe(true);
      expect(hmac1.length).toBe(68); // "coh_" + 64 hex chars
      expect(hmac1).not.toBe(hmac2); // Domain separation works!

      // 5. Staging Structural Export: Prohibited keyword "owner_name" rejected and row ABORTED
      const invalidPayload = {
        TimeshareAndHoaStructure: [
          {
            id_structural_hash: 'coh_a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90',
            owner_name: 'John Doe',
          },
        ],
      };
      const stagingInvalid = PanopteshPlaneService.stageStructuralExportEnvelope({
        envelopeId: 'ENV-001',
        installationId: 'INST-BOLU-01',
        payload: invalidPayload,
        stagedAt: new Date(),
      });
      expect(stagingInvalid.status).toBe('ABORTED');
      expect(stagingInvalid.isValid).toBe(false);

      // 6. Valid Structural Export with deededWeekUtilizationRatioPct staged successfully
      const validPayload = {
        TimeshareAndHoaStructure: [
          {
            id_structural_hash: 'coh_a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90',
            seasonBandCode: 'RED_HIGH',
            contractDurationDays: 15,
            coolingOffBandCode: 'DAYS_1_3',
            rescissionOccurredFlag: false,
            aidatDelayDaysBucket: 'ON_TIME',
            deededWeekUtilizationRatioPct: 85.5,
          },
        ],
      };
      const stagingValid = PanopteshPlaneService.stageStructuralExportEnvelope({
        envelopeId: 'ENV-002',
        installationId: 'INST-BOLU-01',
        payload: validPayload,
        stagedAt: new Date(),
      });
      expect(stagingValid.status).toBe('STAGED_FOR_INSPECTION');
      expect(stagingValid.isValid).toBe(true);

      // 7. Approve and Transmit with byte-exact match and human sign-off
      const transmitRes = PanopteshPlaneService.approveAndTransmitStructuralExport(
        stagingValid,
        stagingValid.canonicalPayloadText,
        'usr-compliance-officer-1',
      );
      expect(transmitRes.status).toBe('APPROVED_TRANSMITTED');
      expect(transmitRes.success).toBe(true);

      // 8. Two-Hop Quarantine: Maker-Checker Non-Self-Approval
      expect(() => {
        PanopteshPlaneService.convertRecommendationToProposal({
          recommendationId: 'REC-901',
          proposalActionKey: 'FO_PROPOSE_SWAP',
          requestedByUserId: 'usr-analyst-1',
          reviewedByUserId: 'usr-analyst-1', // Self-approval!
          parametersJson: {},
          currentPreconditionStateHash: 'sha-abc',
        });
      }).toThrow('Self-approval violation');

      const proposal = PanopteshPlaneService.convertRecommendationToProposal({
        recommendationId: 'REC-901',
        proposalActionKey: 'FO_PROPOSE_SWAP',
        requestedByUserId: 'usr-analyst-1',
        reviewedByUserId: 'usr-checker-2', // Clean Maker-Checker
        parametersJson: {},
        currentPreconditionStateHash: 'sha-abc',
      });
      expect(proposal.status).toBe('PENDING_HUMAN_APPROVAL');
      expect(proposal.proposalId.startsWith('prop-')).toBe(true);
    });
  });

  // ===========================================================================
  // ROUND-2 HARDENING: KONAKLAMA VERGİSİ WINDOW & EFFECTIVE-DATED PAYROLL
  // ===========================================================================
  describe('Step 6 Statutory Taxes & Effective-Dated Payroll Hardening', () => {
    it('enforces Presidential Decree 11263 1% KV strictly within 2026-05-01..2026-12-31 and 2% outside', () => {
      const base = Money.from('10000.00', 'TRY');
      expect(
        computeKonaklamaVergisi({ grossPackagePriceExclKdvTry: base, businessDate: '2026-04-30' })
          .ratePercent.toFixed(2),
      ).toBe('0.02');
      expect(
        computeKonaklamaVergisi({ grossPackagePriceExclKdvTry: base, businessDate: '2026-05-01' })
          .ratePercent.toFixed(2),
      ).toBe('0.01');
      expect(
        computeKonaklamaVergisi({ grossPackagePriceExclKdvTry: base, businessDate: '2026-12-31' })
          .ratePercent.toFixed(2),
      ).toBe('0.01');
      expect(
        computeKonaklamaVergisi({ grossPackagePriceExclKdvTry: base, businessDate: '2027-01-01' })
          .ratePercent.toFixed(2),
      ).toBe('0.02');
    });

    it('supports 2024/2025/2026 statutory payroll schedules, cumulative min-wage exemption, and fails closed on SGK discount', () => {
      expect(STATUTORY_PAYROLL_SCHEDULES[2024]).toBeDefined();
      expect(STATUTORY_PAYROLL_SCHEDULES[2025]).toBeDefined();
      expect(STATUTORY_PAYROLL_SCHEDULES[2026]).toBeDefined();

      // Fail-closed when hasZeroOverdueSgkDebt is omitted or explicitly false -> 0.2075
      const omittedDebt = computeTurkishPayrollAndDenklestirme({
        employeeId: 'EMP-SGK-OMIT',
        baseGrossSalaryTry: Money.from('45000.00', 'TRY'),
        taxYear: 2026,
      });
      expect(omittedDebt.employerSgkRate.toFixed(4)).toBe('0.2075');
      expect(omittedDebt.hasTreasury5PointIncentiveApplied).toBe(false);

      const explicitFalseDebt = computeTurkishPayrollAndDenklestirme({
        employeeId: 'EMP-SGK-FALSE',
        baseGrossSalaryTry: Money.from('45000.00', 'TRY'),
        taxYear: 2026,
        hasZeroOverdueSgkDebt: false,
      });
      expect(explicitFalseDebt.employerSgkRate.toFixed(4)).toBe('0.2075');
      expect(explicitFalseDebt.hasTreasury5PointIncentiveApplied).toBe(false);

      // Confirmed zero debt -> 0.1575
      const confirmedZeroDebt = computeTurkishPayrollAndDenklestirme({
        employeeId: 'EMP-SGK-TRUE',
        baseGrossSalaryTry: Money.from('45000.00', 'TRY'),
        taxYear: 2026,
        hasZeroOverdueSgkDebt: true,
        sgkDebtClearanceVerifiedAtIso: '2026-11-21T08:00:00Z',
      });
      expect(confirmedZeroDebt.taxYear).toBe(2026);
      expect(confirmedZeroDebt.employerSgkRate.toFixed(4)).toBe('0.1575');
      expect(confirmedZeroDebt.hasTreasury5PointIncentiveApplied).toBe(true);

      // 2026 schedule vs 2024 schedule brackets differ on cumulative base above 110,000 TRY
      const pay2024 = computeTurkishPayrollAndDenklestirme({
        employeeId: 'EMP-YR-2024',
        baseGrossSalaryTry: Money.from('40000.00', 'TRY'),
        previousCumulativeTaxBaseTry: Money.from('120000.00', 'TRY'),
        taxYear: 2024,
      });
      const pay2026 = computeTurkishPayrollAndDenklestirme({
        employeeId: 'EMP-YR-2026',
        baseGrossSalaryTry: Money.from('40000.00', 'TRY'),
        previousCumulativeTaxBaseTry: Money.from('120000.00', 'TRY'),
        taxYear: 2026,
      });
      // In 2024, 120k..154k falls in 20% bracket; in 2026, 120k..154k falls in 15% bracket
      expect(pay2024.grossIncomeTaxTry.amount.greaterThan(pay2026.grossIncomeTaxTry.amount)).toBe(true);
      // Cumulative min-wage exemption evaluated across brackets in later months (month 9 crosses into 20% in 2024)
      const month9Exemption = computeTurkishPayrollAndDenklestirme({
        employeeId: 'EMP-EXEMPT-M9',
        baseGrossSalaryTry: Money.from('40000.00', 'TRY'),
        previousCumulativeTaxBaseTry: Money.from('136000.00', 'TRY'),
        payrollMonthIndex: 9,
        taxYear: 2024,
      });
      const month1Exemption = computeTurkishPayrollAndDenklestirme({
        employeeId: 'EMP-EXEMPT-M1',
        baseGrossSalaryTry: Money.from('40000.00', 'TRY'),
        previousCumulativeTaxBaseTry: Money.from('136000.00', 'TRY'),
        payrollMonthIndex: 1,
        taxYear: 2024,
      });
      expect(
        month9Exemption.incomeTaxExemptionTry.amount.greaterThan(
          month1Exemption.incomeTaxExemptionTry.amount,
        ),
      ).toBe(true);
    });
  });
});
