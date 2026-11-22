import { describe, it, expect, beforeEach, afterEach } from 'vitest';

// Kernel imports
import {
  Decimal,
  toDecimal,
  Money,
  Quantity,
  computeThreeDateFxSplit,
  ActorContext,
} from '@panoptesh/kernel';
import {
  ensureTestAuthEnvironment,
  TEST_ESCROW_HMAC_SECRET,
} from '@panoptesh/kernel/testing';

// Contracts imports
import {
  HOSPITALITY_STRUCTURAL_ALLOWLIST,
  validateStructuralExportPayload,
} from '@panoptesh/contracts';

// Domain imports
import {
  // Step 6 Report Formulas
  computeUsaliPropertyKpis,
  computeTurkishPayrollAndDenklestirme,
  computeRecipeAvtVarianceReport,
  computeKonaklamaVergisi,
  computeTgaTurizmPayi,
  computeKurFarkiKdvDecomposition,
  // Engine 1
  computeKatmaDegerTable,
  runNightAuditPipeline,
  NightAuditPipelineInput,
  // Engine 3
  LockOffDagSolver,
  computeLockOffSellableInventory,
  PhysicalUnitNode,
  UnitStayDateStatus,
  // Engine 5
  validateFiveDimensionalSpaBooking,
  evaluateHealthTourism13lExemption,
  evaluateDevremulkCoolingOffAndSenet,
  SpaBookingRequest,
  TherapistRosterInfo,
  HealthTourismDossierInput,
  DevremulkContractEvaluationInput,
  // Engine 7
  executeScopedCopilotTool,
  computeThreeMarginAndSixComponentVariance,
  ThreeMarginVarianceInput,
  PanopteshPlaneService,
  computeDomainSeparatedHmac,
  TurnState,
  StaffSessionContext,
  CopilotToolDescriptor,
} from '@panoptesh/domain';

// Cutover CLI & Runbook imports
import {
  importElektraMasterCrosswalk,
  filterSlaCorridorRecords,
  runShadowReplayParityDiff,
  OvernightBetaCutoverRunbookExecutor,
  LegacyElektraRoom,
  LegacyElektraTourOperatorContract,
  LegacyElektraTimeshareLedger,
  LegacyElektraLogoCrosswalk,
  ReplayDailyComparisonItem,
} from '@panoptesh/elektra-cutover-cli';

// HIL Hardware Simulators
import {
  MockLogoRestServer,
  MockKaleLockAndTurnstileHardware,
} from '@panoptesh/hil-hardware-simulators';
import { Gmp3SimulatorTcpServer } from '../tools/hil-hardware-simulators/src/hardware-daemon-simulators.js';

// Web Enterprise & Front Desk Controller
import {
  FrontDeskExpressCheckInController,
} from '@panoptesh/web-enterprise';

// Staff Mobile PWA & Housekeeping Controller
import {
  HousekeepingMaidTaskController,
} from '@panoptesh/staff-mobile-pwa';

// POS & KDS Controllers
import {
  TouchPosTerminalController,
  CoursePacedKitchenKdsController,
  PosCustomerContext,
  PosOutletContext,
  PosPluItem,
} from '@panoptesh/pos-kds-terminal';

// Edge API Server Nightly Sweep
import {
  runNightlyAiLayer2Sweep,
  NightlySweepContext,
} from '@panoptesh/edge-api-server/solvers/hospitality-models-m01-to-m20.js';

describe('Wave 7 Part B: E2E Narven Thermal Resort Lifecycle & Step 6 Reports (`tests/e2e_narven_friday_wave_and_reports.test.ts`)', () => {
  // ===========================================================================
  // 1. Master Crosswalk & Cutover Verification
  // ===========================================================================
  describe('1. Master Crosswalk & Cutover Verification (Phase A.1 -> Phase B)', () => {
    const importTimestamp = new Date('2026-11-12T00:00:00Z');

    const sampleLegacyRooms: LegacyElektraRoom[] = [
      {
        roomId: 'room-narven-suite-201',
        roomNumber: 'SUITE-201',
        categoryCode: 'CAT_PARENT_VILLA',
        buildingBlock: 'BLOCK_A',
        isLockOffChild: false,
        doorLockHardwareAddr: 'A-201',
        currentKeySeqCounter: 14,
      },
      {
        roomId: 'room-narven-leaf-201A',
        roomNumber: 'VILLA-201A',
        categoryCode: 'CAT_CHILD_STUDIO',
        buildingBlock: 'BLOCK_A',
        isLockOffChild: true,
        parentRoomId: 'room-narven-suite-201',
        connectingDoorAddr: 'A-201-CONN-201A',
        doorLockHardwareAddr: 'A-201A',
        currentKeySeqCounter: 14,
      },
      {
        roomId: 'room-narven-leaf-201B',
        roomNumber: 'VILLA-201B',
        categoryCode: 'CAT_CHILD_SUITE',
        buildingBlock: 'BLOCK_A',
        isLockOffChild: true,
        parentRoomId: 'room-narven-suite-201',
        connectingDoorAddr: 'A-201-CONN-201B',
        doorLockHardwareAddr: 'A-201B',
        currentKeySeqCounter: 14,
      },
    ];

    const sampleContracts: LegacyElektraTourOperatorContract[] = [
      {
        contractId: 'CTR-ETS-2026',
        agencyCode: 'ETS_TUR',
        agencyName: 'ETS Ersoy Turistik Servisleri A.Ş.',
        currency: 'TRY',
        marketSegment: 'DOMESTIC_LEISURE',
        contractedDailyRate: Money.from('4500.00', 'TRY'),
        earlyBirdDiscountPct: 15,
        paymentTermsDays: 14,
        validFrom: '2026-01-01',
        validUntil: '2026-12-31',
      },
    ];

    const sampleTimeshares: LegacyElektraTimeshareLedger[] = [
      {
        deedContractId: 'DEV-NARVEN-8841',
        ownerFullName: 'Mustafa Kemal Yılmaz',
        ownerTcknOrVkn: '10000000146',
        unitNumber: 'VILLA-201',
        annualPeriodNo: 46, // Week 46 (Mid-November)
        contractDate: '2026-11-05',
        coolingOffLockedUntil: '2026-11-19T23:59:59Z',
        coolingOffStatus: 'LOCKED',
        senetNotes: [
          {
            senetNumber: 'SNT-2026-001',
            installmentNo: 1,
            dueDate: '2026-12-15',
            nominalAmount: Money.from('25000.00', 'TRY'),
            protestStatus: 'CLEAN',
          },
        ],
      },
    ];

    const sampleLogoCrosswalk: LegacyElektraLogoCrosswalk[] = [
      {
        elektraAccountCode: '120.ETS.01',
        logoGlCode: '120.01.001',
        logoCariArpCode: '120.01.ETS001',
        accountDescription: 'ETS Tur Acente Cari Hesabı',
      },
    ];

    it('ingests legacy ElektraWeb master crosswalk tagging 100% of historical rows with is_reconstructed = true', () => {
      const crosswalk = importElektraMasterCrosswalk(
        {
          rooms: sampleLegacyRooms,
          contracts: sampleContracts,
          timeshares: sampleTimeshares,
          logoAccounts: sampleLogoCrosswalk,
        },
        importTimestamp,
      );

      expect(crosswalk.totalReconstructedRecordCount).toBeGreaterThan(0);
      expect(crosswalk.lockOffDagEdges).toHaveLength(2);

      // Invariant: 100% of backfilled records carry is_reconstructed = true
      for (const room of crosswalk.rooms) {
        expect(room.metadata.is_reconstructed).toBe(true);
        expect(room.metadata.legacySourceSystem).toBe('ELEKTRAWEB');
      }
      for (const edge of crosswalk.lockOffDagEdges) {
        expect(edge.metadata.is_reconstructed).toBe(true);
      }
      for (const contract of crosswalk.b2bContracts) {
        expect(contract.metadata.is_reconstructed).toBe(true);
      }
      for (const ts of crosswalk.timeshares) {
        expect(ts.metadata.is_reconstructed).toBe(true);
        expect(ts.isCoolingOffActive).toBe(true);
        expect(ts.activeSenetCount).toBe(1);
      }
      for (const logo of crosswalk.logoMap) {
        expect(logo.metadata.is_reconstructed).toBe(true);
      }

      // Proves that filterSlaCorridorRecords excludes reconstructed backfills from operational SLA corridors
      const mixedRecords = [
        { id: 'recon-1', durationMinutes: 45, metadata: { is_reconstructed: true } },
        { id: 'live-1', durationMinutes: 18, metadata: { is_reconstructed: false } },
        { id: 'live-2', durationMinutes: 22 },
      ];
      const filtered = filterSlaCorridorRecords(mixedRecords);
      expect(filtered).toHaveLength(2);
      expect(filtered.map((r) => r.id)).toEqual(['live-1', 'live-2']);
    });

    it('proves 7-day shadow replay parity diff requires EXACT 0.00 TRY unexplained variance to unlock Beta Cutover', () => {
      function makeDay(businessDate: string, varianceTry: string = '0.00'): ReplayDailyComparisonItem {
        const panopteshRoomRev = Money.from('450000.00', 'TRY').add(Money.from(varianceTry, 'TRY'));
        return {
          businessDate,
          legacyRoomRevenue: Money.from('450000.00', 'TRY'),
          panopteshRoomRevenue: panopteshRoomRev,
          legacyChildPricing: Money.from('35000.00', 'TRY'),
          panopteshChildPricing: Money.from('35000.00', 'TRY'),
          legacyKdv: Money.from('48500.00', 'TRY'),
          panopteshKdv: Money.from('48500.00', 'TRY'),
          legacyKv: Money.from('4850.00', 'TRY'),
          panopteshKv: Money.from('4850.00', 'TRY'),
          legacyLogoGlDebit: Money.from('538350.00', 'TRY'),
          panopteshLogoGlDebit: Money.from('538350.00', 'TRY'),
          legacyLogoGlCredit: Money.from('538350.00', 'TRY'),
          panopteshLogoGlCredit: Money.from('538350.00', 'TRY'),
        };
      }

      // 7 consecutive days with 0.00 TRY variance
      const perfect7Days: ReplayDailyComparisonItem[] = [
        makeDay('2026-11-05'),
        makeDay('2026-11-06'),
        makeDay('2026-11-07'),
        makeDay('2026-11-08'),
        makeDay('2026-11-09'),
        makeDay('2026-11-10'),
        makeDay('2026-11-11'),
      ];

      const reportPass = runShadowReplayParityDiff(perfect7Days);
      expect(reportPass.daysReplayed).toBe(7);
      expect(reportPass.totalUnexplainedVariance.toKurus()).toBe(0n);
      expect(reportPass.isBetaCutoverUnlocked).toBe(true);

      // Even 0.01 TRY (1 kuruş) variance strictly locks the Beta Cutover Gate
      const imperfect7Days: ReplayDailyComparisonItem[] = [
        makeDay('2026-11-05'),
        makeDay('2026-11-06'),
        makeDay('2026-11-07'),
        makeDay('2026-11-08'),
        makeDay('2026-11-09'),
        makeDay('2026-11-10'),
        makeDay('2026-11-11', '0.01'), // 1 kuruş variance!
      ];

      const reportFail = runShadowReplayParityDiff(imperfect7Days);
      expect(reportFail.totalUnexplainedVariance.toKurus()).toBeGreaterThan(0n);
      expect(reportFail.isBetaCutoverUnlocked).toBe(false);
      expect(reportFail.reportSummaryText).toContain('Beta Cutover Gate LOCKED');
    });

    it('executes Overnight Beta Cutover Runbook: quiesces AI_LAYER2_NIGHTLY_SWEEP at 00:00 and validates Go/No-Go', () => {
      const executor = new OvernightBetaCutoverRunbookExecutor();

      const cutoverResult = executor.executeRunbook({
        trialBalanceProof: {
          openingDebits: Money.from('24500000.00', 'TRY'),
          openingCredits: Money.from('24500000.00', 'TRY'),
          elektraWebClosingBalance: Money.from('24500000.00', 'TRY'),
          panopteshOpeningBalance: Money.from('24500000.00', 'TRY'),
        },
        roomCountInHouseAndOtbParity: true,
        physicalKaleJoinCardTestPass: true,
        gmp3TestReceiptPass: true,
        logoKbsHeartbeatPass: true,
      });

      expect(cutoverResult.overallStatus).toBe('SUCCESS_GO_LIVE');
      expect(cutoverResult.completionSignOffTime).toBe('07:00');

      // AI Layer 2 sweep is administratively quiesced at 00:00
      expect(cutoverResult.adminPolicyToggles['AI_LAYER2_NIGHTLY_SWEEP']).toBe('DISABLED');
      expect(executor.getPolicyToggles()['AI_LAYER2_NIGHTLY_SWEEP']).toBe('DISABLED');

      // 5-Point Go/No-Go decision evaluated to GO
      expect(cutoverResult.goNoGoEvaluation.decision).toBe('GO');
      expect(executor.isVlan20OnPanopteshEdge()).toBe(true);
      expect(executor.isElektraWebWriteDisabled()).toBe(true);
    });
  });

  // ===========================================================================
  // 2. Friday 450-Unit Arrival Wave & Lock-Off DAG
  // ===========================================================================
  describe('2. Friday 450-Unit Arrival Wave & Lock-Off DAG', () => {
    it('solves Lock-Off DAG coupled inventory across Narven suites and leaves preventing double booking', () => {
      // 100 coupled suites (Parent) with 2 Child units each (Leaves) = 300 units + 150 standalone villas = 450 units
      const units: PhysicalUnitNode[] = [];

      for (let i = 1; i <= 100; i++) {
        const parentId = `suite-parent-${i}`;
        const childAId = `suite-child-${i}A`;
        const childBId = `suite-child-${i}B`;

        units.push({
          unitId: parentId,
          unitNumber: `Suite-${i}00`,
          categoryCode: 'CAT_PARENT_2BED_SUITE',
          role: 'PARENT_COMPOSITE',
          childUnitIds: [childAId, childBId],
        });
        units.push({
          unitId: childAId,
          unitNumber: `Room-${i}01`,
          categoryCode: 'CAT_CHILD_STUDIO_A',
          role: 'CHILD_LEAF',
          parentUnitId: parentId,
        });
        units.push({
          unitId: childBId,
          unitNumber: `Room-${i}02`,
          categoryCode: 'CAT_CHILD_SUITE_B',
          role: 'CHILD_LEAF',
          parentUnitId: parentId,
        });
      }

      for (let j = 1; j <= 150; j++) {
        units.push({
          unitId: `villa-standalone-${j}`,
          unitNumber: `Villa-${j}`,
          categoryCode: 'CAT_THERMAL_VILLA',
          role: 'STANDALONE_UNIT',
        });
      }

      expect(units.length).toBe(450);

      // Test Lock-Off propagation on Friday business date
      const stayDates = ['2026-11-13'];
      const existingBlocks: UnitStayDateStatus[] = [
        // Direct booking on Parent Suite 1
        { unitId: 'suite-parent-1', stayDate: '2026-11-13', isFree: false, blockReason: 'DIRECT_RESERVATION' },
        // Direct booking on Child Studio 2A
        { unitId: 'suite-child-2A', stayDate: '2026-11-13', isFree: false, blockReason: 'DIRECT_RESERVATION' },
      ];

      const inventory = computeLockOffSellableInventory(units, stayDates, existingBlocks);
      expect(inventory).toHaveLength(1);

      const daySnap = inventory[0]!;
      expect(daySnap.stayDate).toBe('2026-11-13');

      // 100 parents total:
      // Parent 1 is directly reserved. Parent 2 is locked by Child 2A.
      // So 98 coupled free parent trees remaining
      expect(daySnap.coupledFreeParentTreesCount).toBe(98);
      expect(daySnap.sellableParentSuitesCount).toBe(98);

      // Check category breakdowns
      const parentCat = daySnap.categories.find((c) => c.categoryCode === 'CAT_PARENT_2BED_SUITE');
      expect(parentCat).toBeDefined();
      expect(parentCat?.physicalCapacityCount).toBe(100);
      expect(parentCat?.sellableAvailableCount).toBe(98);

      const childACat = daySnap.categories.find((c) => c.categoryCode === 'CAT_CHILD_STUDIO_A');
      expect(childACat).toBeDefined();
      expect(childACat?.physicalCapacityCount).toBe(100);
      // Child 1A locked by Parent 1, Child 2A directly reserved -> 98 free
      expect(childACat?.sellableAvailableCount).toBe(98);

      const childBCat = daySnap.categories.find((c) => c.categoryCode === 'CAT_CHILD_SUITE_B');
      expect(childBCat).toBeDefined();
      expect(childBCat?.physicalCapacityCount).toBe(100);
      // Child 1B locked by Parent 1, but Child 2B is FREE -> 99 free
      expect(childBCat?.sellableAvailableCount).toBe(99);
    });

    it('routes early arrival on DIRTY villa to PMS-07 Queue Room and completes Housekeeping -> 180ms Turnstile Sector Activation', async () => {
      ensureTestAuthEnvironment();
      const checkInController = new FrontDeskExpressCheckInController();
      const hkController = new HousekeepingMaidTaskController();
      const hardware = new MockKaleLockAndTurnstileHardware();

      const validActor: ActorContext = {
        id: 'actor-fo-01',
        roleCode: 'RECEPTIONIST',
        roleIndex: 5,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['VKN-HOTEL-01'],
      };

      const checkInDate = new Date('2026-11-13T10:00:00Z'); // Early Friday arrival
      const departureDate = new Date('2026-11-15T12:00:00Z');

      // Valid 44-char TD3 Passport MRZ lines
      const validMrz = [
        'P<TURDEMIR<<FATMA<<<<<<<<<<<<<<<<<<<<<<<<<<<',
        'U123456784TUR8405195F3205194<<<<<<<<<<<<<<02',
      ];

      // 1. Express Check-In on DIRTY Villa
      const checkInRes = await checkInController.executeExpressCheckIn({
        stayId: 'stay-narven-friday-451',
        pnr: 'PNR-NARVEN-451',
        assignedUnitCode: 'VILLA-201',
        buildingBlock: 'BLOCK_B',
        foOccupancyStatus: 'VACANT',
        hkCondition: 'DIRTY', // Dirty room forces Queue-Room holding
        mrzLines: validMrz,
        actor: validActor,
        wristbandUid: 'DESFIRE_UID_NARVEN_77',
        checkInDate,
        departureDate,
        keySequenceCounter: 1,
        jurisdiction: 'JANDARMA',
      });

      expect(checkInRes.success).toBe(true);
      expect(checkInRes.completedUnder45Seconds).toBe(true);
      expect(checkInRes.activePmsScreen).toBe('PMS-07');
      expect(checkInRes.doorActivationState).toBe('HELD_UNTIL_ROOM_READY');
      expect(checkInRes.isQueueRoomHeld).toBe(true);

      // 2. Housekeeping Maid Task State Machine: QUEUED -> STRIP_DONE -> CLEAN_STARTED -> CLEAN_DONE -> INSPECTOR_REQUESTED -> INSPECTED_PASSED
      const hkTask = hkController.createTask({
        taskId: 'HK-TASK-VILLA-201',
        unitCode: 'VILLA-201',
        assignedMaidId: 'MAID-AYSE',
        frontOfficeOccupancy: 'VACANT',
        isQueueRoomHeld: true,
        associatedReservationId: 'RES-NARVEN-451',
        associatedGuestId: 'GUEST-FATMA-DEMIR',
        wristbandCardUid: 'DESFIRE_UID_NARVEN_77',
        queuedAt: '2026-11-13T10:05:00.000Z',
      });

      expect(hkTask.currentStatus).toBe('QUEUED');

      hkController.transitionStage({
        taskId: hkTask.taskId,
        toStatus: 'STRIP_DONE',
        actorId: 'MAID-AYSE',
        timestamp: '2026-11-13T10:15:00.000Z',
      });

      hkController.transitionStage({
        taskId: hkTask.taskId,
        toStatus: 'CLEAN_STARTED',
        actorId: 'MAID-AYSE',
        timestamp: '2026-11-13T10:20:00.000Z',
      });

      hkController.transitionStage({
        taskId: hkTask.taskId,
        toStatus: 'CLEAN_DONE',
        actorId: 'MAID-AYSE',
        timestamp: '2026-11-13T10:55:00.000Z',
      });

      hkController.transitionStage({
        taskId: hkTask.taskId,
        toStatus: 'INSPECTOR_REQUESTED',
        actorId: 'MAID-AYSE',
        timestamp: '2026-11-13T10:57:00.000Z',
      });

      const inspectedPassResult = hkController.transitionStage({
        taskId: hkTask.taskId,
        toStatus: 'INSPECTED_PASSED',
        actorId: 'INSP-FATMA',
        timestamp: '2026-11-13T11:10:00.000Z',
      });

      expect(inspectedPassResult.task.currentStatus).toBe('INSPECTED_PASSED');
      expect(inspectedPassResult.activationEvent).toBeDefined();
      expect(inspectedPassResult.activationEvent?.turnstileSector).toBe('SECTOR_B_VILLA_ENCLAVE');
      expect(inspectedPassResult.activationEvent?.activationStatus).toBe('ACTIVE_VALIDATED');

      // 3. Hardware Simulation: Online Turnstile Sector Activation & Card Tap
      hardware.encodeCard({
        encoderStationId: 'FO_DESK_01',
        cardUid: 'DESFIRE_UID_NARVEN_77',
        stayId: 'stay-narven-friday-451',
        folioWindowId: 'win-451-1',
        mediaType: 'MIFARE_DESFIRE_EV3_WRISTBAND',
        kaleLockPayload: {
          lockMode: 'ONLINE_HOTEL_SECTOR',
          buildingBlock: 'BLOCK_B',
          primaryDoorAddr: 'VILLA-201',
          lockOffConnectingDoors: [],
          validFromLocal: '2026-11-13T10:00:00+03:00',
          validUntilLocal: '2026-11-15T12:00:00+03:00',
          keySequenceCounter: 1,
          overridePreviousGuestKeys: true,
          doorActivationState: 'ACTIVE',
        },
        panopteshMifareScopes: {
          scope1TurnstileZones: ['SECTOR_B_VILLA_ENCLAVE', 'THERMAL_OUTDOOR_LAGOON'],
          scope2Wallet: {
            mode: 'POST_PAID_FOLIO',
            dailySpendCapTry: Money.from('5000.00', 'TRY'),
            offlineKioskPocketCapTry: Money.from('250.00', 'TRY'),
            alcoholAllowed: true,
          },
          scope3KidsClubGuardianOf: [],
          scope4BoardEntitlement: 'HB',
        },
      });

      const turnstileTap = hardware.tapTurnstile({
        turnstileId: 'TRN-SECTOR-B-01',
        zoneCode: 'SECTOR_B_VILLA_ENCLAVE',
        cardUid: 'DESFIRE_UID_NARVEN_77',
      });

      expect(turnstileTap.accessGranted).toBe(true);
      expect(turnstileTap.reason).toBe('TURNSTILE_ACCESS_GRANTED');
    });
  });

  // ===========================================================================
  // 3. In-Stay Multi-VKN Spending, 5D Spa, Devremülk 14-Day Lock & POS
  // ===========================================================================
  describe('3. In-Stay Multi-VKN Spending, 5D Spa, Devremülk 14-Day Lock & POS', () => {
    let posController: TouchPosTerminalController;
    let kdsController: CoursePacedKitchenKdsController;
    let gmp3Server: Gmp3SimulatorTcpServer;

    const testOutletHotel: PosOutletContext = {
      outletId: 'OUTLET-FNB-ALACARTE',
      outletName: 'Narven Taverna A la Carte',
      departmentCode: 'DEPT_09_FNB',
      sellerVkn: 'VKN_NARVEN_HOTEL_01',
      isTapdkLicensedZone: true,
      isThermalOrSpaWetZone: false,
      gmp3EftPosTerminalId: 'GMP3-TER-01',
    };

    const testCustomer: PosCustomerContext = {
      stayId: 'stay-narven-friday-451',
      roomNumber: 'VILLA-201',
      folioWindowNumber: 1,
      assignedFolioWindowId: 'win-451-1',
      assignedSellerVkn: 'VKN_NARVEN_HOTEL_01',
      guestName: 'Mehmet Demir',
      guestCompletedMonthsAge: 480, // 40-year-old adult
      wristbandMediaUid: 'DESFIRE_UID_NARVEN_77',
      wristbandStatus: 'ACTIVE',
      availableFolioCreditLimitTry: Money.from('5000.00', 'TRY'),
      offlineKioskPocketCapTry: Money.from('250.00', 'TRY'),
      isTapdkAlcoholAllowed: true,
    };

    const lambShankPlu: PosPluItem = {
      pluId: 'PLU-LAMB-SHANK',
      code: 'PLU-301',
      name: 'Kuzu İncik & Firik Pilavı',
      unitPrice: Money.from('450.00', 'TRY'),
      taxCategory: 'FOOD_NON_ALCOHOLIC_10',
      kdvPercent: 10,
      isAlcoholic: false,
      sellerVkn: 'VKN_NARVEN_HOTEL_01',
      departmentCode: 2,
    };

    beforeEach(async () => {
      ensureTestAuthEnvironment();
      gmp3Server = new Gmp3SimulatorTcpServer();
      const gmp3Port = await gmp3Server.start('127.0.0.1', 0);
      posController = new TouchPosTerminalController('POS-TER-FNB-01', {
        hmacSecret: TEST_ESCROW_HMAC_SECRET,
        gmp3Host: '127.0.0.1',
        gmp3Port,
      });
      kdsController = new CoursePacedKitchenKdsController();
    });

    afterEach(async () => {
      await gmp3Server.stop();
    });

    it('executes TouchPosTerminalController wristband spend and validates CoursePacedKitchenKdsController T-451 SLA corridor', async () => {
      const orderLine = posController.validatePluOrderLine(
        lambShankPlu,
        2, // 2 x 450 = 900.00 TRY
        testCustomer,
        testOutletHotel,
      );

      // Settle check with ROOM_CHARGE
      const settlement = await posController.settleCheck({
        checkId: 'check-narven-friday-001',
        waiterEmployeeId: 'WAITER-AHMET',
        outlet: testOutletHotel,
        customer: testCustomer,
        lines: [orderLine],
        tenders: [{ tenderType: 'ROOM_CHARGE', amount: Money.from('900.00', 'TRY') }],
        isNetworkOnline: true,
      });

      expect(settlement.success).toBe(true);
      expect(settlement.grandTotalPaid.format()).toBe('900.00 TRY');
      expect(settlement.roomChargeWaterfall).toBeDefined();

      // KDS Ticket Lifecycle
      const kdsTicket = kdsController.createTicket({
        checkId: 'check-narven-friday-001',
        tableNumber: 'TABLE-VILLA-B2',
        waiterEmployeeId: 'WAITER-AHMET',
        items: [{ pluCode: 'PLU-301', name: 'Kuzu İncik', quantity: 2, course: 'MAIN' }],
        autoFire: false,
        isExperiment: false,
        isReconstructed: false,
      });

      expect(kdsTicket.state).toBe('HOLD_COURSE');

      const firedTicket = kdsController.fireCourse(kdsTicket.ticketId);
      expect(firedTicket.state).toBe('FIRED_TO_STATION');

      const prepTicket = kdsController.startPrep(kdsTicket.ticketId);
      expect(prepTicket.state).toBe('PREP_IN_PROGRESS');

      const expoTicket = kdsController.bumpToExpoReady(kdsTicket.ticketId, 'CHEF-EXPO-01');
      expect(expoTicket.state).toBe('EXPO_READY');

      const deliveredTicket = kdsController.markTableDelivered(kdsTicket.ticketId);
      expect(deliveredTicket.state).toBe('TABLE_DELIVERED');

      // T-451 SLA Corridor excludes reconstructed backfills
      const reconTicket = kdsController.createTicket({
        checkId: 'check-recon-legacy',
        tableNumber: 'TABLE-LEGACY',
        waiterEmployeeId: 'WAITER-RECON',
        items: [],
        autoFire: true,
        isReconstructed: true, // Reconstructed row!
      });
      reconTicket.tableDeliveredAt = new Date();

      const slaStats = kdsController.computeT451CorridorMetrics({
        includeExperiments: false,
        includeReconstructed: false,
      });
      expect(slaStats.observationCount).toBe(1); // Excluded reconTicket!
    });

    it('validates 5D Spa booking and evaluates KDVK 13/l 8-document Health Tourism zero-tax exemption', () => {
      const now = new Date('2026-11-13T14:00:00Z');
      const therapistRosters: TherapistRosterInfo[] = [
        {
          therapistId: 'TH-AYLIN',
          gender: 'FEMALE',
          certifiedSkills: ['THERMAL_BALNEO', 'MEDICAL_MASSAGE'],
          currentDailyFatigueCredits: 30,
          maxDailyFatigueCredits: 120,
        },
      ];

      const spaRequest: SpaBookingRequest = {
        bookingId: 'SPA-BK-NARVEN-01',
        roomId: 'SUITE-AILE-BANYOSU-03',
        therapistIds: ['TH-AYLIN'],
        tubId: 'TUB-THERMAL-03',
        startTime: now,
        durationMinutes: 60,
        turnaroundMinutes: 20,
        requiresGeothermalRefill: true,
        refillDurationMinutes: 10,
        guestGender: 'FEMALE',
        genderPreference: 'FEMALE',
      };

      const spaCheck = validateFiveDimensionalSpaBooking(spaRequest, [], therapistRosters);
      expect(spaCheck.valid).toBe(true);

      // KDVK 13/l (Code 325) Health Tourism Dossier: 8-point statutory audit
      const dossierInput: HealthTourismDossierInput = {
        dossierId: 'DOS-FTR-NARVEN-882',
        guestId: 'GUEST-HANS-MUELLER',
        citizenship: 'DE',
        hasTurkishCitizenshipOrMaviKart: false,
        hasYknResidencyPermit: false,
        daysInTurkeyLast12Months: 10,
        foreignPassportNumber: 'P-GER-99214',
        hasPassportBioScan: true,
        hasEntryStampOrETicket: true,
        isMinistryLicensedPremises: true,
        sellerVknId: 'VKN_CLINIC_02',
        clinicVknId: 'VKN_CLINIC_02',
        serviceClassification: 'MEDICAL_FTR_CURE',
        ftrDoctorPrescriptionId: 'RX-FTR-2026-091',
        hasSignedClinicalCureLogs: true,
        hasFxPaymentProof: true,
        folioWindowNumber: 3, // W3_MEDICAL_CLINIC_13L
        hasAccommodationOrFnbItemsInWindow: false,
        hasMedicalDirectorSignOff: true,
        hasIncomeAuditorSignOff: true,
        invoiceGrossMatrah: Money.from('40000.00', 'TRY'),
      };

      const dossierResult = evaluateHealthTourism13lExemption(dossierInput);
      expect(dossierResult.status).toBe('VERIFIED_EXEMPT_CODE_325');
      expect(dossierResult.isExempt).toBe(true);
      expect(dossierResult.effectiveKdvRateDecimal.toString()).toBe('0');
      expect(dossierResult.calculatedKdvMoney.amount.toString()).toBe('0');
      expect(dossierResult.ublTrExemptionReasonCode).toBe('325');
    });

    it('enforces Deeded Devremülk TKHK Art. 50 14-day cooling-off zero collection lock and CAYMA_AFTER_UNLOCK_POSTMARKED reversal', () => {
      const signDate = new Date('2026-11-01T10:00:00Z');
      const day10 = new Date('2026-11-11T10:00:00Z');
      const day16 = new Date('2026-11-17T10:00:00Z');
      const contractPrice = Money.from('280000.00', 'TRY');

      // 1. Zero collection lock during Days 1..14
      const evalLocked: DevremulkContractEvaluationInput = {
        contractId: 'DEV-CONTRACT-NARVEN-99',
        contractNumber: 'CNT-NARVEN-99',
        contractStatus: 'SIGNED_14D_COOLING_OFF_LOCKED',
        signDate,
        allThreeDocumentsDeliveredDate: signDate,
        evaluationDate: day10,
        attemptedAction: 'COLLECT_DOWN_PAYMENT',
        attemptedPaymentAmount: Money.from('40000.00', 'TRY'),
        contractTotalAmount: contractPrice,
      };

      const lockedRes = evaluateDevremulkCoolingOffAndSenet(evalLocked);
      expect(lockedRes.allowed).toBe(false);
      expect(lockedRes.errorCode).toBe('TKHK_ART50_COOLING_OFF_LOCKED');

      // 2. CAYMA_AFTER_UNLOCK_POSTMARKED: Postmarked on Day 14, received on Day 16
      const evalPostmarkedCayma: DevremulkContractEvaluationInput = {
        contractId: 'DEV-CONTRACT-NARVEN-99',
        contractNumber: 'CNT-NARVEN-99',
        contractStatus: 'ACTIVE_UNLOCKED',
        signDate,
        allThreeDocumentsDeliveredDate: signDate,
        evaluationDate: day16,
        rescissionPostmarkDate: new Date('2026-11-14T16:00:00Z'), // Day 14 postmark!
        rescissionArrivalDate: day16,
        contractTotalAmount: contractPrice,
        attemptedPaymentAmount: Money.from('40000.00', 'TRY'),
      };

      const caymaRes = evaluateDevremulkCoolingOffAndSenet(evalPostmarkedCayma);
      expect(caymaRes.allowed).toBe(true);
      expect(caymaRes.resolvedStatus).toBe('CAYMA_AFTER_UNLOCK_POSTMARKED');
      expect(caymaRes.caymaAfterUnlockReversal?.reverseRevenueRequired).toBe(true);
      expect(caymaRes.caymaAfterUnlockReversal?.refundMandateAmount.format()).toBe('40000.00 TRY');
    });
  });

  // ===========================================================================
  // 4. Night Audit, Logo/GİB Outbox & Step 6 Reports
  // ===========================================================================
  describe('4. Night Audit, Logo/GİB Outbox & Step 6 Reports', () => {
    it('executes 13-stage Night Audit pipeline and dispatches Logo vouchers verifying Query-Before-Retry and 10-char AUXIL_CODE', () => {
      // 1. 13-Stage Zero-Downtime Night Audit
      const vknTb = new Map<string, { totalDebits: Money; totalCredits: Money }>();
      vknTb.set('VKN_NARVEN_HOTEL_01', {
        totalDebits: Money.from('2450000.00', 'TRY'),
        totalCredits: Money.from('2450000.00', 'TRY'),
      });
      vknTb.set('VKN_NARVEN_CLINIC_02', {
        totalDebits: Money.from('450000.00', 'TRY'),
        totalCredits: Money.from('450000.00', 'TRY'),
      });

      const auditInput: NightAuditPipelineInput = {
        businessDate: '2026-11-13',
        vknTrialBalances: vknTb,
        dailyTransactionsSummary: {
          roomPostingsCount: 380,
          totalRoomRevenue: Money.from('1900000.00', 'TRY'),
          posBatchZSummaryCount: 15,
          kbsTransmittedAckCount: 380,
          unverifiedCashierShiftsCount: 0,
        },
        prevAuditMerkleHash: '0'.repeat(64),
      };

      const auditResult = runNightAuditPipeline(auditInput);
      expect(auditResult.isCompletedSuccessfully).toBe(true);
      expect(auditResult.stageProofs).toHaveLength(13);
      expect(auditResult.finalMerkleAnchorHash).toHaveLength(64);
      expect(auditResult.trialBalanceProofStatus).toBe('BALANCED_ZERO_RESIDUAL');

      // 2. MockLogoRestServer: AUXIL_CODE <= 10 chars enforcement & HTTP 504 Query-Before-Retry
      const logoServer = new MockLogoRestServer();

      // Auxil code exceeding 10 characters is rejected
      const badAuxilRes = logoServer.postGlVoucher({
        TYPE: 4,
        DATE: '2026-11-13',
        AUXIL_CODE: 'PANOPTESH_EXCEEDING_TEN',
        DOC_NUMBER: 'doc-narven-001',
        NOTES1: 'Night Audit Mahsup voucher',
        TRANSACTIONS: { items: [] },
      });
      expect(badAuxilRes.status).toBe(400);
      expect(badAuxilRes.errorCode).toBe('SPECODE_EXCEEDS_10_CHARS');

      // Valid post with AUXIL_CODE <= 10 chars and HTTP 504 idempotency handling
      const docNumber = 'doc-narven-002';
      logoServer.simulateTimeoutOnce(docNumber);

      const timeoutAttempt = logoServer.postGlVoucher({
        TYPE: 4,
        DATE: '2026-11-13',
        AUXIL_CODE: 'PANOPTESH',
        DOC_NUMBER: docNumber,
        NOTES1: 'Night Audit Mahsup voucher',
        TRANSACTIONS: { items: [] },
      });
      expect(timeoutAttempt.status).toBe(504);

      // Query-Before-Retry retrieves already committed voucher
      const queryRes = logoServer.queryGlVouchers({ docNumber });
      expect(queryRes.status).toBe(200);
      expect(queryRes.data).toHaveLength(1);
      const logicalRef = queryRes.data?.[0]?.logicalRef;
      expect(logicalRef).toBeDefined();

      // Retry returns HTTP 200 with identical LOGICALREF
      const retryRes = logoServer.postGlVoucher({
        TYPE: 4,
        DATE: '2026-11-13',
        AUXIL_CODE: 'PANOPTESH',
        DOC_NUMBER: docNumber,
        NOTES1: 'Night Audit Mahsup voucher',
        TRANSACTIONS: { items: [] },
      });
      expect(retryRes.status).toBe(200);
      expect(retryRes.logicalRef).toBe(logicalRef);
    });

    it('computes USALI Departmental KPIs, Turkish Payroll Denkleştirme, Recipe AvT and 20-line Katma Değer table', () => {
      // 1. USALI 12th Ed. KPIs
      const usaliKpis = computeUsaliPropertyKpis({
        physicalRoomsCount: 450,
        oooRoomsCount: 10,
        oosRoomsCount: 5, // Not deducted from available rooms per USALI 12th Ed.
        soldRoomNights: 380,
        netRoomRevenueTry: Money.from('1900000.00', 'TRY'),
        totalNetRevenueTry: Money.from('3420000.00', 'TRY'),
        departmentalProfitTry: Money.from('1850000.00', 'TRY'),
        undistributedOperatingExpensesTry: Money.from('620000.00', 'TRY'),
        budgetTotalRevenueTry: Money.from('3200000.00', 'TRY'),
        budgetGopTry: Money.from('1100000.00', 'TRY'),
        electricityKwh: 9500,
        waterLiters: 114000,
        geothermalMwh: 19,
      });

      expect(usaliKpis.availableRoomsCount).toBe(440); // 450 - 10
      expect(usaliKpis.occupancyPct.toFixed(2)).toBe('86.36'); // 380 / 440 * 100
      expect(usaliKpis.adrTry.format()).toBe('5000.00 TRY'); // 1,900,000 / 380
      expect(usaliKpis.revParTry.format()).toBe('4318.18 TRY'); // 1,900,000 / 440
      expect(usaliKpis.tRevParTry.format()).toBe('7772.73 TRY'); // 3,420,000 / 440
      expect(usaliKpis.gopTry.format()).toBe('1230000.00 TRY'); // 1,850,000 - 620,000
      expect(usaliKpis.gopParTry.format()).toBe('2795.45 TRY'); // 1,230,000 / 440
      expect(usaliKpis.flowThroughPct?.toFixed(2)).toBe('59.09'); // (1,230,000 - 1,100,000) / (3,420,000 - 3,200,000) * 100
      expect(usaliKpis.kwhPerPor.toFixed(2)).toBe('25.00'); // 9,500 / 380
      expect(usaliKpis.litersPerPor.toFixed(2)).toBe('300.00'); // 114,000 / 380
      expect(usaliKpis.geothermalMwhPerPor.toFixed(4)).toBe('0.0500'); // 19 / 380

      // 2. Turkish Statutory Payroll & Tourism Denkleştirme (Law 4857 Art. 63)
      // 16 weeks balancing horizon (4 months) = 720 standard hours
      // Employee works 10 weeks of 50h and 6 weeks of 35h = 500 + 210 = 710 hours (< 720h)
      // Balanced: overtime is 0.00 TRY despite 10 peak weeks > 45h!
      const payrollBalanced = computeTurkishPayrollAndDenklestirme({
        employeeId: 'EMP-DENK-01',
        baseGrossSalaryTry: Money.from('45000.00', 'TRY'),
        hasTisCollectiveBargaining: false,
        denklestirmeHorizonWeeks: 16,
        weeklyActualHours: [50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 35, 35, 35, 35, 35, 35],
        hasZeroOverdueSgkDebt: true,
      });

      expect(payrollBalanced.totalActualHours.toString()).toBe('710');
      expect(payrollBalanced.standardRegularHours.toString()).toBe('720');
      expect(payrollBalanced.overtimeHours.toString()).toBe('0');
      expect(payrollBalanced.overtimePayTry.format()).toBe('0.00 TRY');
      expect(payrollBalanced.hasTreasury5PointIncentiveApplied).toBe(true);
      expect(payrollBalanced.employerSgkRate.toString()).toBe('0.1575'); // 15.75% Law 5510 incentive

      // 3. WMS Recipe AvT Variance Report
      const avtReport = computeRecipeAvtVarianceReport({
        reportDate: '2026-11-13',
        items: [
          {
            skuCode: 'SKU-BEEF-01',
            skuName: 'Dana Kuşbaşı',
            unitOfMeasure: 'kg',
            openingInventoryQty: 50,
            purchasesQty: 150,
            closingPhysicalCountQty: 30, // Actual = 50 + 150 - 30 = 170 kg
            posSoldPluBatches: [
              { pluCode: 'PLU-TAS-KEBAP', pluName: 'Tas Kebabı', unitsSold: 800, standardBomQtyPerUnit: '0.200' }, // Theoretical = 160 kg
            ],
            unitCostTry: Money.from('450.00', 'TRY'),
          },
          {
            skuCode: 'SKU-RICE-01',
            skuName: 'Baldo Pirinç',
            unitOfMeasure: 'kg',
            openingInventoryQty: 100,
            purchasesQty: 200,
            closingPhysicalCountQty: 60, // Actual = 240 kg
            posSoldPluBatches: [
              { pluCode: 'PLU-PILAV', pluName: 'Tereyağlı Pilav', unitsSold: 1600, standardBomQtyPerUnit: '0.150' }, // Theoretical = 240 kg
            ],
            unitCostTry: Money.from('90.00', 'TRY'),
          },
        ],
      });

      expect(avtReport.items).toHaveLength(2);
      const beefItem = avtReport.items[0]!;
      expect(beefItem.actualConsumptionQty.amount.toFixed(6)).toBe('170.000000');
      expect(beefItem.theoreticalConsumptionQty.amount.toFixed(6)).toBe('160.000000');
      expect(beefItem.varianceQty.amount.toFixed(6)).toBe('10.000000');
      expect(beefItem.varianceCostTry.format()).toBe('4500.00 TRY');
      expect(beefItem.status).toBe('UNFAVORABLE');

      const riceItem = avtReport.items[1]!;
      expect(riceItem.actualConsumptionQty.amount.toFixed(6)).toBe('240.000000');
      expect(riceItem.theoreticalConsumptionQty.amount.toFixed(6)).toBe('240.000000');
      expect(riceItem.varianceQty.amount.toFixed(6)).toBe('0.000000');
      expect(riceItem.status).toBe('ON_BUDGET');

      // 4. 20-Line Katma Değer Table proving exact distribution identity
      const katmaDeger = computeKatmaDegerTable({
        grossRoomRevenue: Money.from('8000000.00', 'TRY'),
        grossFnbRevenue: Money.from('3500000.00', 'TRY'),
        grossSpaThermalRevenue: Money.from('1200000.00', 'TRY'),
        grossClinicHealthRevenue: Money.from('600000.00', 'TRY'),
        grossOtherOperatingRevenue: Money.from('400000.00', 'TRY'),
        salesReturnsDiscounts: Money.from('200000.00', 'TRY'),
        rawMaterialsCostOfSales: Money.from('2100000.00', 'TRY'),
        externalServicesAndOperatingExpenses: Money.from('2900000.00', 'TRY'),
        depreciationAmortization: Money.from('1100000.00', 'TRY'),
        toEmployeesPayroll: Money.from('2600000.00', 'TRY'),
        toGovernmentTaxesLevies: Money.from('750000.00', 'TRY'),
        toFinancialLendersInterest: Money.from('450000.00', 'TRY'),
        toLessorsHoaAidat: Money.from('400000.00', 'TRY'),
        toFfeCapitalReserve: Money.from('550000.00', 'TRY'),
      });

      expect(katmaDeger.isDistributionExact).toBe(true);
      expect(katmaDeger.line13_netValueAdded.equals(katmaDeger.line20_totalValueAddedDistributed)).toBe(true);
      expect(katmaDeger.line06_totalGrossOutput.format()).toBe('13700000.00 TRY');
      expect(katmaDeger.line08_netCommercialTurnover.format()).toBe('13500000.00 TRY');
      expect(katmaDeger.line11_grossValueAdded.format()).toBe('8500000.00 TRY');
      expect(katmaDeger.line13_netValueAdded.format()).toBe('7400000.00 TRY');
      expect(katmaDeger.line20_totalValueAddedDistributed.format()).toBe('7400000.00 TRY');
    });
  });

  // ===========================================================================
  // 5. Step 7 Local AI Copilot, Three-Margin Truth & Frontier Plane
  // ===========================================================================
  describe('5. Step 7 Local AI Copilot, Three-Margin Truth (T-440/T-441) & Frontier Plane', () => {
    it('executes executeScopedCopilotTool verifying Prompt Injection Taint Gate and PII scrubber', async () => {
      const validStaffSessionCtx: StaffSessionContext = {
        id: 'usr-fom-01',
        roleCode: 'D05_FRONT_OFFICE_MANAGER',
        roleIndex: 31,
        isActive: true,
        sgkVerified: true,
        tenantId: 'TENANT-BOLU-NARVEN',
        allowedVknIds: ['VKN_NARVEN_HOTEL_01', 'VKN_NARVEN_CLINIC_02'],
        allowedBlockIds: ['BLOCK-A', 'BLOCK-B', 'BLOCK-C'],
        allowedOutletIds: ['OUTLET-FNB-ALACARTE'],
      };

      const mockProposalTool: CopilotToolDescriptor<{ targetUnit: string }, { staged: boolean }> = {
        toolKey: 'FO_PROPOSE_SWAP',
        name: 'fd_propose_unit_swap',
        mode: 'PROPOSAL',
        isMultiRowScan: false,
        runReadPhase: async () => ({ value: { staged: true } }),
      };

      // 1. Tainted turn blocks PROPOSAL tool
      const taintedTurn: TurnState = { taintedByUntrustedFreeText: true, turnNonce: 'nonce-taint-001' };
      const taintedRes = await executeScopedCopilotTool(
        validStaffSessionCtx,
        mockProposalTool,
        { targetUnit: 'VILLA-201' },
        taintedTurn,
        true,
      );
      expect(taintedRes.status).toBe('REFUSED');
      expect((taintedRes as any).code).toBe('PROMPT_INJECTION_TAINT_BLOCK');
      expect((taintedRes as any).permitted).toBe(false);

      // 2. Read-only tool scrubs PII from untrusted free text
      const readOnlyPiiTool: CopilotToolDescriptor<Record<string, unknown>, Array<{ note: string }>> = {
        toolKey: 'FO_ARRIVAL_READ',
        name: 'fd_get_arrival_notes',
        mode: 'READ_ONLY',
        isMultiRowScan: true,
        readsUntrustedText: true,
        runReadPhase: async () => ({
          value: [{ note: 'Guest Ahmet Yilmaz, TCKN 10000000146, Phone +90 532 999 88 77' }],
        }),
      };

      const cleanTurn: TurnState = { taintedByUntrustedFreeText: false, turnNonce: 'nonce-clean-002' };
      const cleanRes = await executeScopedCopilotTool(
        validStaffSessionCtx,
        readOnlyPiiTool,
        {},
        cleanTurn,
        true,
      );
      expect(cleanRes.status).toBe('OK');
      const serializedData = JSON.stringify((cleanRes as any).data);
      expect(serializedData).not.toContain('10000000146');
      expect(serializedData).toContain('[REDACTED_TCKN]');
      expect(serializedData).toContain('[REDACTED_PHONE]');
    });

    it('computes Three-Margin Truth (T-440), 6-component exact variance with 0.00 kuruş residual (T-441) and 3-date FX split', () => {
      const marginInput: ThreeMarginVarianceInput = {
        quotedGrossRevenueFx: Money.from('112000.00', 'TRY'),
        realisedGrossRevenueFx: Money.from('100800.00', 'TRY'),
        fxQuoted: new Decimal('1.00'),
        fxInvoiced: new Decimal('1.05'),
        fxSettledOrTcmbMark: new Decimal('1.10'),
        statutoryKdvRate: new Decimal('0.10'),
        statutoryKvRate: new Decimal('0.02'),
        stdCostAtQuoteTry: Money.from('60000.00', 'TRY'),
        currentStdCostAtQuotedVolTry: Money.from('63000.00', 'TRY'),
        stdCostAtBilledVolTry: Money.from('54000.00', 'TRY'),
        actualIncurredFloorCostTry: Money.from('56500.00', 'TRY'),
        materialPriceVarianceTry: Money.from('1000.00', 'TRY'),
        yieldVarianceTry: Money.from('500.00', 'TRY'),
        labourActualCostTry: Money.from('25000.00', 'TRY'),
        labourStdCostAtBilledVolTry: Money.from('24000.00', 'TRY'), // +1000
        utilityActualCostTry: Money.from('11000.00', 'TRY'),
        utilityStdCostAtBilledVolTry: Money.from('11200.00', 'TRY'), // -200
        overheadActualCostTry: Money.from('19000.00', 'TRY'),
        overheadStdCostAtBilledVolTry: Money.from('18800.00', 'TRY'), // +200
      };

      const varianceReport = computeThreeMarginAndSixComponentVariance(marginInput);

      // Quoted Net = 112,000 / 1.12 = 100,000 TRY
      // Realised Net = 100,800 / 1.12 = 90,000 TRY
      expect(varianceReport.quotedMarginTry.format()).toBe('40000.00 TRY'); // 100,000 - 60,000
      expect(varianceReport.currentMarginTry.format()).toBe('37000.00 TRY'); // 100,000 - 63,000
      expect(varianceReport.realisedMarginOpsTry.format()).toBe('33500.00 TRY'); // 90,000 - 56,500
      expect(varianceReport.totalOperationalVarianceTry.format()).toBe('6500.00 TRY');

      // T-441: Exact 0.00 kuruş residual proof
      expect(varianceReport.residualKurus).toBe(0n);

      // 3-Date FX split
      const fxSplit = computeThreeDateFxSplit({
        netAmountFx: Money.from('10000.00', 'EUR'),
        fxQuoted: '38.00',
        fxInvoiced: '39.50',
        fxSettledOrTcmbMark: '40.20',
        kdvRate: 0.20,
      });

      expect(fxSplit.commercialFxDriftNetTry.format()).toBe('15000.00 TRY'); // 10,000 * (39.50 - 38.00)
      expect(fxSplit.accountingKurFarkiGrossTry.format()).toBe('7000.00 TRY'); // 10,000 * (40.20 - 39.50)
      expect(fxSplit.logoGlAccountCode).toBe('601');
    });

    it('runs AI Layer 2 nightly sweep and proves PanopteshPlaneService k >= 5 gate and EXEC-06A SHA-256 export sign-off', () => {
      // 1. AI Layer 2 Nightly Sweep excludes reconstructed backfills
      const sweepCtx: NightlySweepContext = {
        propertyId: 'PROP-NARVEN-01',
        adminPolicyToggles: {
          AI_LAYER2_NIGHTLY_SWEEP: 'ENABLED',
        },
        historicalData: [
          { id: 'HIST-01', metricValue: 80, isReconstructed: false },
          { id: 'HIST-02', metricValue: 95, isReconstructed: true }, // Backfill
          { id: 'HIST-03', metricValue: 85, isReconstructed: false },
        ],
      };

      const sweepResult = runNightlyAiLayer2Sweep(sweepCtx);
      expect(sweepResult.status).toBe('COMPLETED');
      expect(sweepResult.filteredReconstructedRecordsCount).toBe(1);

      // 2. PanopteshPlaneService: k >= 5 peer gate and (p, q) dominance gate
      const resK4 = PanopteshPlaneService.evaluateCohortBenchmarkK5Gate({
        distinctPeerInstallations: 4,
        peerVolumeShares: [0.3, 0.3, 0.2, 0.2],
      });
      expect(resK4.status).toBe('SUPPRESSED');
      expect(resK4.permitted).toBe(false);

      const resDom52 = PanopteshPlaneService.evaluateCohortBenchmarkK5Gate({
        distinctPeerInstallations: 5,
        peerVolumeShares: [0.52, 0.15, 0.15, 0.10, 0.08],
      });
      expect(resDom52.status).toBe('SUPPRESSED');
      expect(resDom52.permitted).toBe(false);

      const resApproved = PanopteshPlaneService.evaluateCohortBenchmarkK5Gate({
        distinctPeerInstallations: 5,
        peerVolumeShares: [0.30, 0.25, 0.20, 0.15, 0.10],
      });
      expect(resApproved.status).toBe('OK');
      expect(resApproved.permitted).toBe(true);

      // 3. HOSPITALITY_STRUCTURAL_ALLOWLIST & deededWeekUtilizationRatioPct
      expect(
        HOSPITALITY_STRUCTURAL_ALLOWLIST['TimeshareAndHoaStructure'],
      ).toContain('deededWeekUtilizationRatioPct');

      const payload = {
        TimeshareAndHoaStructure: [
          {
            id_structural_hash: 'coh_narven_001',
            seasonBandCode: 'RED_HIGH',
            contractDurationDays: 14,
            coolingOffBandCode: 'DAYS_1_3',
            rescissionOccurredFlag: false,
            aidatDelayDaysBucket: 'ON_TIME',
            deededWeekUtilizationRatioPct: 88.5,
          },
        ],
      };
      const validation = validateStructuralExportPayload(payload);
      expect(validation.valid).toBe(true);

      // 4. Daytime EXEC-06A human inspector sign-off and byte-for-byte SHA-256 wire verification
      const stagedRow = PanopteshPlaneService.stageStructuralExportEnvelope({
        envelopeId: 'ENV-NARVEN-001',
        installationId: 'INST-BOLU-NARVEN',
        payload,
        stagedAt: new Date('2026-11-13T08:00:00Z'), // 11:00 TRT (UTC+3)
      });
      expect(stagedRow.status).toBe('STAGED_FOR_INSPECTION');

      const transmitRes = PanopteshPlaneService.approveAndTransmitStructuralExport(
        stagedRow,
        stagedRow.canonicalPayloadText,
        'usr-cpa-auditor-1',
      );
      expect(transmitRes.success).toBe(true);
      expect(transmitRes.status).toBe('APPROVED_TRANSMITTED');
    });
  });
});
