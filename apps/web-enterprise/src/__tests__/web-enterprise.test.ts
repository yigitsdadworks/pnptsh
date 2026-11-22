import { describe, it, expect, beforeEach } from 'vitest';
import {
  EnterpriseWorkspaceRouter,
  FrontDeskExpressCheckInController,
  ExecutiveGodViewAndFrontierController,
} from '../index.js';
import {
  SCREEN_CATALOGUE,
  WORKSPACE_SCREEN_COUNT,
  DRAWER_SCREEN_COUNT,
  TOTAL_SCREEN_COUNT,
  type ExportEnvelope,
} from '@panoptesh/contracts';
import {
  type ActorContext,
} from '@panoptesh/kernel';

describe('@panoptesh/web-enterprise', () => {
  let router: EnterpriseWorkspaceRouter;
  let checkInController: FrontDeskExpressCheckInController;
  let execController: ExecutiveGodViewAndFrontierController;

  const validAdminActor: ActorContext = {
    id: 'usr_admin_001',
    roleCode: 'D01_GENERAL_MANAGER',
    roleIndex: 2,
    roleBitmask: [0xffffffffffffffffn, 0xffffffffffffffffn, 0xffffffffffffffffn],
    isActive: true,
    sgkVerified: true,
    allowedVknIds: ['VKN_HOTEL_OPCO_01', 'VKN_HOA_DEVREMULK_02'],
  };


  beforeEach(() => {
    router = new EnterpriseWorkspaceRouter('WORKSTATION-DESK-01');
    checkInController = new FrontDeskExpressCheckInController('test-web-enterprise-escrow-hmac-2026');
    execController = new ExecutiveGodViewAndFrontierController();
  });

  // ===========================================================================
  // 1. EnterpriseWorkspaceRouter (192 Screen Routes, SGK Gate, YMM Banner, F12)
  // ===========================================================================

  describe('EnterpriseWorkspaceRouter', () => {
    it('verifies exact 192 screen catalogue distribution (129 Workspaces + 63 Drawers)', () => {
      const allScreens = router.getAllScreens();
      const workspaces = router.getWorkspaces();
      const drawers = router.getDrawers();

      expect(allScreens.length).toBe(TOTAL_SCREEN_COUNT);
      expect(allScreens.length).toBe(192);
      expect(workspaces.length).toBe(WORKSPACE_SCREEN_COUNT);
      expect(workspaces.length).toBe(129);
      expect(drawers.length).toBe(DRAWER_SCREEN_COUNT);
      expect(drawers.length).toBe(63);
    });

    it('successfully routes all 192 screens for superuser with active SGK verification', () => {
      for (const screen of SCREEN_CATALOGUE) {
        const result = router.routeTo(validAdminActor, screen.code);
        expect(result.allowed).toBe(true);
        expect(result.screen?.code).toBe(screen.code);
        expect(result.routeType).toBe(screen.type);
      }
    });

    it('enforces SGK pre-shift gate (denies access when sgkVerified is false or isActive is false)', () => {
      const unverifiedActor: ActorContext = {
        ...validAdminActor,
        sgkVerified: false,
      };

      const res = router.routeTo(unverifiedActor, 'PMS-01');
      expect(res.allowed).toBe(false);
      expect(res.reason).toBe('DENIED_SGK_NOT_VERIFIED');

      const inactiveActor: ActorContext = {
        ...validAdminActor,
        isActive: false,
      };

      const resInactive = router.routeTo(inactiveActor, 'PMS-01');
      expect(resInactive.allowed).toBe(false);
      expect(resInactive.reason).toBe('DENIED_SGK_NOT_VERIFIED');
    });

    it('enforces Sworn CPA (YMM) read-only mode and active time window banner', () => {
      const futureDate = new Date(Date.now() + 3600 * 1000); // 1 hour remaining
      const ymmActor: ActorContext = {
        ...validAdminActor,
        isReadonlyYmmAuditor: true,
        auditorAccessUntil: futureDate,
      };

      const res = router.routeTo(ymmActor, 'FIN-01');
      expect(res.allowed).toBe(true);
      expect(res.ymmBanner?.isAuditorMode).toBe(true);
      expect(res.ymmBanner?.isExpired).toBe(false);
      expect(res.ymmBanner?.timeRemainingMinutes).toBeGreaterThan(50);
      expect(res.ymmBanner?.bannerText).toContain('SWORN CPA (YMM) READ-ONLY');
    });

    it('blocks Sworn CPA (YMM) access when audit time window is expired', () => {
      const pastDate = new Date(Date.now() - 1000); // Expired 1 second ago
      const expiredYmmActor: ActorContext = {
        ...validAdminActor,
        isReadonlyYmmAuditor: true,
        auditorAccessUntil: pastDate,
      };

      const res = router.routeTo(expiredYmmActor, 'FIN-01');
      expect(res.allowed).toBe(false);
      expect(res.reason).toBe('DENIED_YMM_TIME_WINDOW_EXPIRED');
    });

    it('executes F12 / Alt+S fast operator switch in < 200 ms SLA', async () => {
      router.registerTerminalStaff({
        badgeUid: 'BADGE_RFID_DEMIR_99',
        employeeId: 'EMP_702',
        name: 'Fatma Demir',
        roleCode: 'D02_FRONT_DESK_SUPERVISOR',
        pin: '1234',
      });

      const res = await router.switchOperatorFast('BADGE_RFID_DEMIR_99', '1234');
      expect(res.success).toBe(true);
      expect(res.operator?.name).toBe('Fatma Demir');
      expect(res.durationMs).toBeLessThan(200);

      const invalidPinRes = await router.switchOperatorFast('BADGE_RFID_DEMIR_99', '9999');
      expect(invalidPinRes.success).toBe(false);
      expect(invalidPinRes.reason).toBe('INVALID_PIN');

      const unknownBadgeRes = await router.switchOperatorFast('UNKNOWN_BADGE', '1234');
      expect(unknownBadgeRes.success).toBe(false);
      expect(unknownBadgeRes.reason).toBe('BADGE_NOT_RECOGNIZED');
    });
  });

  // ===========================================================================
  // 2. FrontDeskExpressCheckInController (< 45s Check-in + Queue Room)
  // ===========================================================================

  describe('FrontDeskExpressCheckInController (PMS-03 & PMS-07)', () => {
    // Valid TD3 Passport MRZ (Fatma Demir, DOB: 1984-05-19)
    const validPassportMrz = [
      'P<TURDEMIR<<FATMA<<<<<<<<<<<<<<<<<<<<<<<<<<<',
      'U123456784TUR8405195F3205194<<<<<<<<<<<<<<02',
    ];

    // Valid TD1 TCKK MRZ (Mehmet Kaya, DOB: 1984-05-19)
    const validTckkMrz = [
      'I<TURA12B345675<<<<<<<<<<<<<<<',
      '8405195F3205194TUR<<<<<<<<<<<6',
      'KAYA<<MEHMET<<<<<<<<<<<<<<<<<<',
    ];

    it('parses TD3 passport and TD1 TCKK MRZ lines with check-digit validation', () => {
      const parsedPassport = FrontDeskExpressCheckInController.parseMrz(validPassportMrz);
      expect(parsedPassport.documentType).toBe('PASSPORT');
      expect(parsedPassport.nationality).toBe('TUR');
      expect(parsedPassport.surname).toBe('DEMIR');
      expect(parsedPassport.givenNames).toBe('FATMA');
      expect(parsedPassport.allCheckDigitsValid).toBe(true);
      expect(parsedPassport.documentNumberMasked).toBe('U1****78');

      const parsedTckk = FrontDeskExpressCheckInController.parseMrz(validTckkMrz);
      expect(parsedTckk.documentType).toBe('TCKK');
      expect(parsedTckk.surname).toBe('KAYA');
      expect(parsedTckk.givenNames).toBe('MEHMET');
      expect(parsedTckk.allCheckDigitsValid).toBe(true);
    });

    it('verifies Completed-Month child age classification (0..215m cohorts)', () => {
      const birthDate = new Date('2022-05-15T00:00:00Z');
      const checkInDate = new Date('2024-06-01T00:00:00Z'); // 24 completed months
      const months = FrontDeskExpressCheckInController.calculateCompletedMonths(birthDate, checkInDate);
      expect(months).toBe(24);

      expect(FrontDeskExpressCheckInController.classifyChildCohort(12)).toBe('INFANT');
      expect(FrontDeskExpressCheckInController.classifyChildCohort(24)).toBe('TODDLER');
      expect(FrontDeskExpressCheckInController.classifyChildCohort(72)).toBe('JUNIOR');
      expect(FrontDeskExpressCheckInController.classifyChildCohort(150)).toBe('ADULT');
    });

    it('executes immediate express check-in when room is VACANT and INSPECTED (PMS-03, ACTIVE)', async () => {
      const checkInDate = new Date('2026-06-01T14:00:00Z');
      const departureDate = new Date('2026-06-05T11:00:00Z');

      const res = await checkInController.executeExpressCheckIn({
        stayId: 'stay_narven_101',
        pnr: 'PNR-884210',
        assignedUnitCode: 'B-204',
        buildingBlock: 'B',
        foOccupancyStatus: 'VACANT',
        hkCondition: 'INSPECTED',
        mrzLines: validPassportMrz,
        actor: validAdminActor,
        wristbandUid: 'DESFIRE_UID_9921',
        checkInDate,
        departureDate,
        keySequenceCounter: 1,
        jurisdiction: 'JANDARMA',
      });

      expect(res.success).toBe(true);
      expect(res.doorActivationState).toBe('ACTIVE');
      expect(res.isQueueRoomHeld).toBe(false);
      expect(res.activePmsScreen).toBe('PMS-03');
      expect(res.completedUnder45Seconds).toBe(true);
      expect(res.cardSectorData.sector1PrimaryDoor).toContain('ACT:ACTIVE');
      expect(res.cardSectorData.keySequenceCounter).toBe(1);
      expect(res.wristbandEscrow.pocketCapTry).toBe('250.00');
      expect(res.kbsOutbox.jurisdiction).toBe('JANDARMA');
      expect(res.kbsOutbox.status).toBe('STAGED_READY_FOR_TRANSMISSION');
    });

    it('auto-routes early arrivals on DIRTY room to PMS-07 Queue Room (HELD_UNTIL_ROOM_READY)', async () => {
      const checkInDate = new Date('2026-06-01T10:30:00Z'); // Early arrival at 10:30 AM
      const departureDate = new Date('2026-06-05T11:00:00Z');

      const res = await checkInController.executeExpressCheckIn({
        stayId: 'stay_narven_102',
        pnr: 'PNR-992341',
        assignedUnitCode: 'C-305',
        buildingBlock: 'C',
        foOccupancyStatus: 'VACANT',
        hkCondition: 'DIRTY', // Housekeeping has not yet cleaned/inspected room
        mrzLines: validTckkMrz,
        actor: validAdminActor,
        wristbandUid: 'DESFIRE_UID_3311',
        checkInDate,
        departureDate,
        keySequenceCounter: 1,
        jurisdiction: 'JANDARMA',
      });

      expect(res.success).toBe(true);
      expect(res.doorActivationState).toBe('HELD_UNTIL_ROOM_READY');
      expect(res.isQueueRoomHeld).toBe(true);
      expect(res.activePmsScreen).toBe('PMS-07');
      expect(res.completedUnder45Seconds).toBe(true);
      expect(res.cardSectorData.sector1PrimaryDoor).toContain('ACT:HELD_UNTIL_ROOM_READY');
      expect(res.wristbandEscrow.pocketCapTry).toBe('250.00');
    });

    it('enforces strictly increasing key_sequence_counter on replacement cards', async () => {
      const checkInDate = new Date('2026-06-01T14:00:00Z');
      const departureDate = new Date('2026-06-05T11:00:00Z');

      // Issue Card 1 with seq = 1
      await checkInController.executeExpressCheckIn({
        stayId: 'stay_narven_103',
        pnr: 'PNR-772111',
        assignedUnitCode: 'A-101',
        buildingBlock: 'A',
        foOccupancyStatus: 'VACANT',
        hkCondition: 'INSPECTED',
        mrzLines: validPassportMrz,
        actor: validAdminActor,
        wristbandUid: 'DESFIRE_UID_1111',
        checkInDate,
        departureDate,
        keySequenceCounter: 1,
      });

      // Attempting to issue with same or lower seq (1) must fail
      await expect(
        checkInController.executeExpressCheckIn({
          stayId: 'stay_narven_103',
          pnr: 'PNR-772111',
          assignedUnitCode: 'A-101',
          buildingBlock: 'A',
          foOccupancyStatus: 'VACANT',
          hkCondition: 'INSPECTED',
          mrzLines: validPassportMrz,
          actor: validAdminActor,
          wristbandUid: 'DESFIRE_UID_1111',
          checkInDate,
          departureDate,
          keySequenceCounter: 1,
        }),
      ).rejects.toThrow('Key sequence counter must be strictly increasing');

      // Success with incremented seq (2)
      const res2 = await checkInController.executeExpressCheckIn({
        stayId: 'stay_narven_103',
        pnr: 'PNR-772111',
        assignedUnitCode: 'A-101',
        buildingBlock: 'A',
        foOccupancyStatus: 'VACANT',
        hkCondition: 'INSPECTED',
        mrzLines: validPassportMrz,
        actor: validAdminActor,
        wristbandUid: 'DESFIRE_UID_1111',
        checkInDate,
        departureDate,
        keySequenceCounter: 2,
      });

      expect(res2.cardSectorData.keySequenceCounter).toBe(2);
    });
  });

  // ===========================================================================
  // 3. ExecutiveGodViewAndFrontierController (EXEC-01B, EXEC-02, EXEC-03, EXEC-06A)
  // ===========================================================================

  describe('ExecutiveGodViewAndFrontierController', () => {
    it('initializes EXEC-01B 18 God View widgets and Time-Machine slider', () => {
      const catalogue = execController.getGodViewCatalogue();
      expect(catalogue.length).toBe(18);
      expect(catalogue[0]?.widgetId).toBe('W01');
      expect(catalogue[17]?.widgetId).toBe('W18');

      const initialFlightState = execController.getFlightRecorderState();
      expect(initialFlightState.isLiveMode).toBe(true);
      expect(initialFlightState.playState).toBe('PAUSED');

      // Scrub historical timeline
      const pastIso = '2026-11-12T01:00:00.000Z';
      execController.seekFlightRecorder(pastIso);
      expect(execController.getFlightRecorderState().isLiveMode).toBe(false);
      expect(execController.getFlightRecorderState().scrubberTimestampIso).toBe(pastIso);

      // Return to live
      execController.returnFlightRecorderToLive();
      expect(execController.getFlightRecorderState().isLiveMode).toBe(true);
    });

    it('dispatches Universal 1-Click Action Drawer actions (@mention, Work Order, DÖF/CAPA)', () => {
      // 1. Collaboration @mention
      const mentionRes = execController.dispatchActionDrawerAction('COLLABORATION_MENTION', {
        entityType: 'ROOM_UNIT',
        entityId: 'B-204',
        authorActorId: 'usr_gm_01',
        targetActorId: 'usr_fom_02',
        comment: 'Please check high priority VIP arrival setup for Room B-204',
      });
      expect(mentionRes.success).toBe(true);
      expect(mentionRes.targetTable).toBe('entity_collaboration_mention');

      // 2. Work Order Dispatch
      const woRes = execController.dispatchActionDrawerAction('WORK_ORDER_DISPATCH', {
        entityType: 'HVAC_FANCOIL',
        entityId: 'FCU-B204',
        roomNumber: 'B-204',
        blockId: 'B',
        faultCode: 'TEMP_OSCILLATION',
        priority: 'HIGH',
        dispatchedBy: 'usr_gm_01',
      });
      expect(woRes.success).toBe(true);
      expect(woRes.targetTable).toBe('cmms_engineering_work_order');

      // 3. Formal DÖF / CAPA Case
      const capaRes = execController.dispatchActionDrawerAction('FORMAL_DOF_CAPA', {
        entityType: 'GEOTHERMAL_HEAT_EXCHANGER',
        entityId: 'HEX-02',
        departmentNo: 13,
        rootCauseCategory: 'SCALING_FOULING_DEGRADATION',
        initialFindings: 'Delta P across Plate Heat Exchanger exceeded 1.8 bar',
        initiatorActorId: 'usr_gm_01',
      });
      expect(capaRes.success).toBe(true);
      expect(capaRes.targetTable).toBe('quality_dof_capa_case');
    });

    it('enforces Maker-Checker (EXEC-03) non-self-approval rule: requestedByUserId !== reviewedByUserId', () => {
      const dummyHash = 'a'.repeat(64);
      const staged = execController.stageActionProposal({
        recommendationId: 'rec_m03_buffet_01',
        proposalActionKey: 'BUFFET_PAN_SWITCH_EXECUTE',
        requestedByUserId: 'usr_chef_101',
        preconditionStateHash: dummyHash,
      });

      expect(staged.status).toBe('PENDING_HUMAN_APPROVAL');

      // Self-approval attempt by usr_chef_101 MUST be rejected!
      expect(() => {
        execController.approveActionProposal(staged.proposalId, 'usr_chef_101', dummyHash);
      }).toThrow('Maker-Checker Self-Approval Violation');

      // Precondition hash mutation mismatch must be rejected!
      const mutatedHash = 'b'.repeat(64);
      expect(() => {
        execController.approveActionProposal(staged.proposalId, 'usr_fnb_director_202', mutatedHash);
      }).toThrow('PRECONDITION_STATE_MUTATED_STALE_PROPOSAL');

      // Legitimate approval by different checker with exact state hash succeeds
      const approved = execController.approveActionProposal(
        staged.proposalId,
        'usr_fnb_director_202',
        dummyHash,
      );
      expect(approved.status).toBe('APPROVED_2FA_VERIFIED');
      expect(approved.reviewedByUserId).toBe('usr_fnb_director_202');
    });

    it('enforces EXEC-06A Daytime 09:00–17:00 TRT Frontier compliance inspection & byte-for-byte SHA-256 verification', () => {
      const validEnvelope: ExportEnvelope = {
        header: {
          installationId: 'narven-bolu-01',
          exportId: 'exp-2026-11-12-001',
          schemaVersion: '1.0.0',
          exportedAt: new Date().toISOString(),
        },
        payload: {
          structuralEntities: {
            TurnoverCycleObservation: [
              {
                id_structural_hash: 'a'.repeat(64),
                dayOfWeekIndex: 5,
                isTimeshareChangeoverWave: true,
                stripDurationMinutes: 12,
                cleanDurationMinutes: 28,
                inspectWaitMinutes: 5,
                totalTurnoverMinutes: 45,
                pantryLinenParRatioPct: 95,
                lobbyWaitPastSlaMinutes: 0,
              },
            ],
          },
        },
      };

      const staged = execController.stageExportEnvelopeForDaytimeInspection(
        validEnvelope,
        'env_test_001',
      );
      expect(staged.status).toBe('STAGED_FOR_INSPECTION');
      expect(staged.payloadSha256.length).toBe(64);

      // Nighttime attempt (e.g. 02:00 TRT = 23:00 UTC previous day) must be rejected
      const nighttimeDate = new Date('2026-11-12T23:00:00.000Z');
      const nighttimeAttempt = execController.approveAndTransmitFrontierExport(
        'env_test_001',
        staged.canonicalPayloadText,
        'usr_compliance_officer_01',
        nighttimeDate,
      );
      expect(nighttimeAttempt.success).toBe(false);
      expect(nighttimeAttempt.message).toContain('daytime 09:00–17:00 TRT');

      // Daytime attempt (e.g. 14:00 TRT = 11:00 UTC) with exact byte match succeeds!
      const daytimeDate = new Date('2026-11-12T11:00:00.000Z');
      const daytimeAttempt = execController.approveAndTransmitFrontierExport(
        'env_test_001',
        staged.canonicalPayloadText,
        'usr_compliance_officer_01',
        daytimeDate,
      );
      expect(daytimeAttempt.success).toBe(true);
      expect(daytimeAttempt.status).toBe('APPROVED_TRANSMITTED');

      // Tampered wire payload with hash mismatch must abort!
      const stagedTampered = execController.stageExportEnvelopeForDaytimeInspection(
        validEnvelope,
        'env_test_002',
      );
      const tamperedWire = stagedTampered.canonicalPayloadText + '/* TAMPERED_BYTE */';
      const tamperedAttempt = execController.approveAndTransmitFrontierExport(
        'env_test_002',
        tamperedWire,
        'usr_compliance_officer_01',
        daytimeDate,
      );
      expect(tamperedAttempt.success).toBe(false);
      expect(tamperedAttempt.status).toBe('ABORTED');
      expect(tamperedAttempt.message).toContain('byte-level SHA-256 mismatch');
    });

    it('verifies EXEC-10 Cutover CLI & Runbook status monitor invariants', () => {
      const status = execController.getCutoverRunbookStatus();
      expect(status.phaseA1MasterCrosswalk.isFrozen).toBe(true);
      expect(status.phaseA1MasterCrosswalk.isReconstructedInvariantEnforced).toBe(true);
      expect(status.phaseA2ShadowReplay.targetParityVarianceTry).toBe('0.00');
      expect(status.phaseBOvernightTimeline.startTimeTrt).toBe('23:30');
      expect(status.phaseBOvernightTimeline.endTimeTrt).toBe('07:00');
    });
  });
});
