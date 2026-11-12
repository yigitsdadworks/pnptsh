/**
 * @panoptesh/ui — Workstation Badge/PIN Session Switcher, Keyboard Chord Dispatcher
 * & 192-Screen RPC Action Bridge Test Suite
 */

import { describe, it, expect, vi } from 'vitest';
import {
  h,
  Fragment,
  renderToHtml,
  queryByTestId,
  triggerClick,
  TerminalBadgeSessionManager,
  SgkPreShiftGateBlockedError,
  type WorkstationMtlsBinding,
  type RegisteredStaffBadge,
  HospitalityKeyboardChordDispatcher,
  CANONICAL_HOSPITALITY_CHORDS,
  getScreenRpcBinding,
  verifyAll192ScreenRpcBindings,
  TerminalBadgeAndChordBar,
} from '../index.js';
import { SCREEN_CATALOGUE } from '@panoptesh/contracts';
import { type ActorContext } from '@panoptesh/kernel';

void Fragment;

describe('Wave 18A: Workstation Session, Keyboard Chords & 192-Screen RPC Bridge', () => {
  // Actors
  const superAdminActor: ActorContext = {
    id: 'STAFF-GM-001',
    roleCode: 'D01_GENERAL_MANAGER',
    roleIndex: 2,
    roleBitmask: [0xffffffffffffffffn, 0xffffffffffffffffn, 0xffffffffffffffffn],
    isActive: true,
    sgkVerified: true,
    allowedVknIds: ['VKN-PANOPTESH-CORP'],
  };

  const frontDeskAgentActor: ActorContext = {
    id: 'STAFF-FD-101',
    roleCode: 'D04_FRONT_DESK_AGENT',
    roleIndex: 30,
    roleBitmask: [0x0000000000000000n, 0x0000000000000000n, 0x0000000000000000n],
    isActive: true,
    sgkVerified: true,
    allowedVknIds: ['VKN-PANOPTESH-CORP'],
  };

  const housekeeperActor: ActorContext = {
    id: 'STAFF-HK-201',
    roleCode: 'D07_ROOM_ATTENDANT',
    isActive: true,
    sgkVerified: true,
    allowedVknIds: ['VKN-PANOPTESH-CORP'],
  };

  const sgkBlockedActor: ActorContext = {
    id: 'STAFF-BLOCKED-001',
    roleCode: 'D04_FRONT_DESK_AGENT',
    roleIndex: 30,
    roleBitmask: [0xffffffffffffffffn, 0xffffffffffffffffn, 0xffffffffffffffffn],
    isActive: true,
    sgkVerified: false, // SGK pre-shift gate blocked
    allowedVknIds: ['VKN-PANOPTESH-CORP'],
  };

  const inactiveActor: ActorContext = {
    id: 'STAFF-INACTIVE-001',
    roleCode: 'D04_FRONT_DESK_AGENT',
    roleIndex: 30,
    roleBitmask: [0xffffffffffffffffn, 0xffffffffffffffffn, 0xffffffffffffffffn],
    isActive: false, // Terminated / Inactive
    sgkVerified: true,
    allowedVknIds: ['VKN-PANOPTESH-CORP'],
  };

  const stationBinding: WorkstationMtlsBinding = {
    stationId: 'WS-FD-TERM-01',
    mtlsCertFingerprint: 'SHA256:7B:A2:89:C4:4F:9E:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23',
    vlanId: 'VLAN-20',
    terminalType: 'FRONT_DESK',
  };

  const registeredBadges: RegisteredStaffBadge[] = [
    {
      badgeUid: 'NFC-STAFF-001',
      pinHashOrCode: '1234',
      actor: superAdminActor,
      staffName: 'Mustafa Bey (GM)',
      assignedDepts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    },
    {
      badgeUid: 'NFC-STAFF-101',
      pinHashOrCode: '5678',
      actor: frontDeskAgentActor,
      staffName: 'Zeynep Kaya (Front Desk)',
      assignedDepts: [4, 5, 6],
    },
    {
      badgeUid: 'NFC-STAFF-201',
      pinHashOrCode: '4321',
      actor: housekeeperActor,
      staffName: 'Fatma Demir (Housekeeping)',
      assignedDepts: [7],
    },
    {
      badgeUid: 'NFC-STAFF-BLOCKED',
      pinHashOrCode: '9999',
      actor: sgkBlockedActor,
      staffName: 'Ahmet Yılmaz (SGK Pending)',
      assignedDepts: [4],
    },
    {
      badgeUid: 'NFC-STAFF-INACTIVE',
      pinHashOrCode: '0000',
      actor: inactiveActor,
      staffName: 'Mehmet Celik (Former Staff)',
      assignedDepts: [4],
    },
  ];

  // ==========================================================================
  // 1. TerminalBadgeSessionManager Tests (< 200 ms Fast Session Switch)
  // ==========================================================================
  describe('TerminalBadgeSessionManager (< 200ms Fast Session Switch)', () => {
    it('initializes workstation mTLS binding and registers staff badges', () => {
      const manager = new TerminalBadgeSessionManager(stationBinding, frontDeskAgentActor, registeredBadges);
      expect(manager.getStationBinding().stationId).toBe('WS-FD-TERM-01');
      expect(manager.getActiveActor()?.id).toBe('STAFF-FD-101');
      expect(manager.getDraftStateSnapshot()).toEqual({});
      expect(manager.getAuditLog()).toHaveLength(0);
    });

    it('swaps active actor in memory in < 200 ms and preserves draft form state', () => {
      const manager = new TerminalBadgeSessionManager(stationBinding, frontDeskAgentActor, registeredBadges);

      const draftState = {
        guestFolioId: 'FOLIO-2026-9901',
        roomNo: '402',
        pendingCharges: [{ amount: 1500, description: 'Thermal Spa Hydrotherapy' }],
      };

      const result = manager.switchBadgeFast({
        badgeUid: 'NFC-STAFF-001',
        pinCode: '1234',
        preserveDraftState: draftState,
      });

      expect(result.switched).toBe(true);
      expect(result.reason).toBe('SUCCESS');
      expect(result.activeActor?.id).toBe('STAFF-GM-001');
      expect(result.previousActor?.id).toBe('STAFF-FD-101');
      expect(result.elapsedMs).toBeLessThan(200); // Strict requirement: < 200 ms
      expect(result.preservedDraftState).toEqual(draftState);

      // Verify draft state in manager snapshot
      expect(manager.getDraftStateSnapshot()).toEqual(draftState);
      expect(manager.getActiveActor()?.id).toBe('STAFF-GM-001');

      // Verify audit log
      const audit = manager.getAuditLog();
      expect(audit).toHaveLength(1);
      const firstEntry = audit[0]!;
      expect(firstEntry.previousActorId).toBe('STAFF-FD-101');
      expect(firstEntry.newActorId).toBe('STAFF-GM-001');
      expect(firstEntry.stationId).toBe('WS-FD-TERM-01');
      expect(firstEntry.badgeUid).toBe('NFC-STAFF-001');
      expect(firstEntry.reason).toBe('SUCCESS');
      expect(firstEntry.preservedDraftKeyCount).toBe(3);
      expect(firstEntry.elapsedMs).toBeLessThan(200);
      expect(firstEntry.timestampIso).toBeDefined();
    });

    it('blocks session swap when SGK pre-shift gate is unverified', () => {
      const manager = new TerminalBadgeSessionManager(stationBinding, frontDeskAgentActor, registeredBadges);

      const result = manager.switchBadgeFast({
        badgeUid: 'NFC-STAFF-BLOCKED',
        pinCode: '9999',
      });

      expect(result.switched).toBe(false);
      expect(result.reason).toBe('SGK_NOT_VERIFIED');
      expect(manager.getActiveActor()?.id).toBe('STAFF-FD-101'); // Not swapped

      const audit = manager.getAuditLog();
      expect(audit).toHaveLength(1);
      expect(audit[0]!.reason).toBe('SGK_NOT_VERIFIED');
      expect(audit[0]!.newActorId).toBe('STAFF-BLOCKED-001');
    });

    it('throws SgkPreShiftGateBlockedError when throwOnBlocked is true', () => {
      const manager = new TerminalBadgeSessionManager(stationBinding, frontDeskAgentActor, registeredBadges);

      expect(() => {
        manager.switchBadgeFast({
          badgeUid: 'NFC-STAFF-BLOCKED',
          pinCode: '9999',
          throwOnBlocked: true,
        });
      }).toThrowError(SgkPreShiftGateBlockedError);
    });

    it('rejects switch when badge is unknown', () => {
      const manager = new TerminalBadgeSessionManager(stationBinding, frontDeskAgentActor, registeredBadges);

      const result = manager.switchBadgeFast({
        badgeUid: 'NFC-UNKNOWN-999',
      });

      expect(result.switched).toBe(false);
      expect(result.reason).toBe('BADGE_NOT_FOUND');
    });

    it('rejects switch when PIN code does not match', () => {
      const manager = new TerminalBadgeSessionManager(stationBinding, frontDeskAgentActor, registeredBadges);

      const result = manager.switchBadgeFast({
        badgeUid: 'NFC-STAFF-001',
        pinCode: 'WRONG-PIN',
      });

      expect(result.switched).toBe(false);
      expect(result.reason).toBe('PIN_MISMATCH');
    });

    it('rejects switch when staff member is inactive / terminated', () => {
      const manager = new TerminalBadgeSessionManager(stationBinding, frontDeskAgentActor, registeredBadges);

      const result = manager.switchBadgeFast({
        badgeUid: 'NFC-STAFF-INACTIVE',
        pinCode: '0000',
      });

      expect(result.switched).toBe(false);
      expect(result.reason).toBe('ACTOR_INACTIVE');
    });

    it('validates station mTLS certificate binding when certificate fingerprint is provided', () => {
      const manager = new TerminalBadgeSessionManager(stationBinding, frontDeskAgentActor, registeredBadges);

      // Wrong station certificate fingerprint
      const resultInvalid = manager.switchBadgeFast(
        { badgeUid: 'NFC-STAFF-001', pinCode: '1234' },
        'SHA256:INVALID:CERT:FINGERPRINT',
      );
      expect(resultInvalid.switched).toBe(false);
      expect(resultInvalid.reason).toBe('STATION_MTLS_INVALID');

      // Correct station certificate fingerprint
      const resultValid = manager.switchBadgeFast(
        { badgeUid: 'NFC-STAFF-001', pinCode: '1234' },
        stationBinding.mtlsCertFingerprint,
      );
      expect(resultValid.switched).toBe(true);
      expect(resultValid.reason).toBe('SUCCESS');
    });
  });

  // ==========================================================================
  // 2. HospitalityKeyboardChordDispatcher Tests (F1–F12 + Alt Chords)
  // ==========================================================================
  describe('HospitalityKeyboardChordDispatcher (F1–F12 + Alt Chords)', () => {
    const dispatcher = new HospitalityKeyboardChordDispatcher();

    it('defines all 18 canonical chords (F1–F12 + Alt+S, Alt+N, Alt+C, Alt+F, Alt+P, Alt+K)', () => {
      expect(CANONICAL_HOSPITALITY_CHORDS).toHaveLength(18);
      const chords = dispatcher.getAllChords();
      expect(chords).toHaveLength(18);

      const chordKeys = chords.map((c) => c.chordKey);
      expect(chordKeys).toContain('F1');
      expect(chordKeys).toContain('F2');
      expect(chordKeys).toContain('F3');
      expect(chordKeys).toContain('F4');
      expect(chordKeys).toContain('F5');
      expect(chordKeys).toContain('F6');
      expect(chordKeys).toContain('F7');
      expect(chordKeys).toContain('F8');
      expect(chordKeys).toContain('F9');
      expect(chordKeys).toContain('F10');
      expect(chordKeys).toContain('F11');
      expect(chordKeys).toContain('F12');
      expect(chordKeys).toContain('ALT+S');
      expect(chordKeys).toContain('ALT+N');
      expect(chordKeys).toContain('ALT+C');
      expect(chordKeys).toContain('ALT+F');
      expect(chordKeys).toContain('ALT+P');
      expect(chordKeys).toContain('ALT+K');
    });

    it('dispatches F1..F12 and Alt chords successfully for authorized actor', () => {
      // F1 -> PMS-01 Tape Chart
      const rF1 = dispatcher.dispatchKeyChord('F1', superAdminActor);
      expect(rF1.handled).toBe(true);
      expect(rF1.actionType).toBe('NAVIGATE_SCREEN');
      expect(rF1.targetScreenCode).toBe('PMS-01');

      // F2 -> PMS-02 Res Studio
      const rF2 = dispatcher.dispatchKeyChord('f2', superAdminActor);
      expect(rF2.handled).toBe(true);
      expect(rF2.actionType).toBe('NAVIGATE_SCREEN');
      expect(rF2.targetScreenCode).toBe('PMS-02');

      // F3 -> PMS-09 Guest Profile
      const rF3 = dispatcher.dispatchKeyChord('F3', superAdminActor);
      expect(rF3.handled).toBe(true);
      expect(rF3.targetScreenCode).toBe('PMS-09');

      // F4 -> PMS-03 Express Check-In
      const rF4 = dispatcher.dispatchKeyChord('F4', superAdminActor);
      expect(rF4.handled).toBe(true);
      expect(rF4.targetScreenCode).toBe('PMS-03');

      // F5 -> PMS-05 Folio Studio
      const rF5 = dispatcher.dispatchKeyChord('F5', superAdminActor);
      expect(rF5.handled).toBe(true);
      expect(rF5.targetScreenCode).toBe('PMS-05');

      // F6 -> PMS-06 Cashier Shift
      const rF6 = dispatcher.dispatchKeyChord('F6', superAdminActor);
      expect(rF6.handled).toBe(true);
      expect(rF6.targetScreenCode).toBe('PMS-06');

      // F7 -> OPS-01 HK Dispatch Board
      const rF7 = dispatcher.dispatchKeyChord('F7', superAdminActor);
      expect(rF7.handled).toBe(true);
      expect(rF7.targetScreenCode).toBe('OPS-01');

      // F8 -> SPA-01 5D Spa Grid
      const rF8 = dispatcher.dispatchKeyChord('F8', superAdminActor);
      expect(rF8.handled).toBe(true);
      expect(rF8.targetScreenCode).toBe('SPA-01');

      // F9 -> PMS-10 Night Audit
      const rF9 = dispatcher.dispatchKeyChord('F9', superAdminActor);
      expect(rF9.handled).toBe(true);
      expect(rF9.targetScreenCode).toBe('PMS-10');

      // F10 -> Omnibox Jumper
      const rF10 = dispatcher.dispatchKeyChord('F10', superAdminActor);
      expect(rF10.handled).toBe(true);
      expect(rF10.actionType).toBe('OPEN_OMNIBOX');

      // F11 -> Toggle Fullscreen POS/KDS
      const rF11 = dispatcher.dispatchKeyChord('F11', superAdminActor);
      expect(rF11.handled).toBe(true);
      expect(rF11.actionType).toBe('TOGGLE_FULLSCREEN');
      expect(rF11.targetScreenCode).toBe('FNB-01');

      // F12 -> Fast Badge Switch
      const rF12 = dispatcher.dispatchKeyChord('F12', superAdminActor);
      expect(rF12.handled).toBe(true);
      expect(rF12.actionType).toBe('BADGE_SWITCH');

      // Alt+S -> Fast Badge Switch
      const rAltS = dispatcher.dispatchKeyChord('Alt+S', superAdminActor);
      expect(rAltS.handled).toBe(true);
      expect(rAltS.actionType).toBe('BADGE_SWITCH');

      // Alt+N -> Quick Walk-In (PMS-02-WLK)
      const rAltN = dispatcher.dispatchKeyChord('alt+n', superAdminActor);
      expect(rAltN.handled).toBe(true);
      expect(rAltN.targetScreenCode).toBe('PMS-02-WLK');

      // Alt+C -> Express Checkout (PMS-03-OUT)
      const rAltC = dispatcher.dispatchKeyChord('ALT+C', superAdminActor);
      expect(rAltC.handled).toBe(true);
      expect(rAltC.targetScreenCode).toBe('PMS-03-OUT');

      // Alt+F -> Folio Split (PMS-05-SPL)
      const rAltF = dispatcher.dispatchKeyChord('alt+f', superAdminActor);
      expect(rAltF.handled).toBe(true);
      expect(rAltF.targetScreenCode).toBe('PMS-05-SPL');

      // Alt+P -> POS Wristband Tap (FNB-01)
      const rAltP = dispatcher.dispatchKeyChord('Alt+P', superAdminActor);
      expect(rAltP.handled).toBe(true);
      expect(rAltP.targetScreenCode).toBe('FNB-01');

      // Alt+K -> Encode Kale Kilit Key (PMS-04)
      const rAltK = dispatcher.dispatchKeyChord('Alt+K', superAdminActor);
      expect(rAltK.handled).toBe(true);
      expect(rAltK.targetScreenCode).toBe('PMS-04');
    });

    it('enforces RBAC denial when an unauthorized role presses a restricted chord', () => {
      // Housekeeper presses F9 (Night Audit: FIN_AUDIT_VERIFY) -> Denied
      const rF9 = dispatcher.dispatchKeyChord('F9', housekeeperActor);
      expect(rF9.handled).toBe(false);
      expect(rF9.deniedReason).toBe('DENIED_ROLE_NOT_PERMITTED');

      // Housekeeper presses Alt+K (Kale Kilit Key Issue: FO_KEYCARD_ISSUE) -> Denied
      const rAltK = dispatcher.dispatchKeyChord('Alt+K', housekeeperActor);
      expect(rAltK.handled).toBe(false);
      expect(rAltK.deniedReason).toBe('DENIED_ROLE_NOT_PERMITTED');

      // Housekeeper presses F7 (OPS-01 HK Dispatch: HK_TURNOVER_READ) -> Allowed!
      const rF7 = dispatcher.dispatchKeyChord('F7', housekeeperActor);
      expect(rF7.handled).toBe(true);
      expect(rF7.targetScreenCode).toBe('OPS-01');
    });

    it('enforces SGK pre-shift gate denial when staff is unverified', () => {
      // Any chord pressed by an SGK unverified actor is immediately rejected
      const result = dispatcher.dispatchKeyChord('F1', sgkBlockedActor);
      expect(result.handled).toBe(false);
      expect(result.deniedReason).toBe('DENIED_SGK_NOT_VERIFIED');
    });

    it('returns unhandled for unrecognized chord key', () => {
      const result = dispatcher.dispatchKeyChord('CTRL+ALT+DEL', superAdminActor);
      expect(result.handled).toBe(false);
      expect(result.deniedReason).toBe('CHORD_NOT_RECOGNIZED');
    });
  });

  // ==========================================================================
  // 3. ScreenRpcActionBridge Tests (192/192 Screen Bindings)
  // ==========================================================================
  describe('ScreenRpcActionBridge (192/192 Canonical Action Bindings)', () => {
    it('verifies all 192 screens in SCREEN_CATALOGUE map to valid RPC endpoints and SSE topics', () => {
      expect(SCREEN_CATALOGUE).toHaveLength(192);
      const verification = verifyAll192ScreenRpcBindings();

      expect(verification.totalScreenCount).toBe(192);
      expect(verification.verifiedCount).toBe(192);
      expect(verification.allValid).toBe(true);
      expect(verification.issues).toHaveLength(0);
    });

    it('verifies key flagship hospitality screens map to deterministic RPC endpoints', () => {
      // 1. PMS-01 (Interactive Tape Chart & Lock-Off Rack)
      const pms01 = getScreenRpcBinding('PMS-01');
      expect(pms01.screenCode).toBe('PMS-01');
      expect(pms01.departmentNo).toBe(5);
      expect(pms01.router).toBe('pmsTapeChart');
      expect(pms01.queryProcedure).toBe('getTapeChartGrid');
      expect(pms01.mutationProcedure).toBe('assignRoomAllocation');
      expect(pms01.queryEndpoint).toBe('/trpc/pmsTapeChart.getTapeChartGrid');
      expect(pms01.mutationEndpoint).toBe('/trpc/pmsTapeChart.assignRoomAllocation');
      expect(pms01.sseTopic).toBe('pms-tape-chart');

      // 2. PMS-05 (8-Window Multi-VKN Folio Studio)
      const pms05 = getScreenRpcBinding('PMS-05');
      expect(pms05.screenCode).toBe('PMS-05');
      expect(pms05.departmentNo).toBe(5);
      expect(pms05.router).toBe('folioBilling');
      expect(pms05.queryEndpoint).toBe('/trpc/folioBilling.getGuestFolioBalance');
      expect(pms05.mutationEndpoint).toBe('/trpc/folioBilling.postFolioCharge');
      expect(pms05.sseTopic).toBe('folio-ledger');

      // 3. OPS-01 (Housekeeping Effort-Credit Dispatch Board)
      const ops01 = getScreenRpcBinding('OPS-01');
      expect(ops01.screenCode).toBe('OPS-01');
      expect(ops01.departmentNo).toBe(7);
      expect(ops01.router).toBe('hkEffortCredit');
      expect(ops01.queryEndpoint).toBe('/trpc/hkEffortCredit.getHousekeeperWorkBoard');
      expect(ops01.mutationEndpoint).toBe('/trpc/hkEffortCredit.updateRoomHousekeepingStatus');
      expect(ops01.sseTopic).toBe('hk-room-turnover');

      // 4. SPA-01 (5D Thermal Spa & Balneotherapy Grid)
      const spa01 = getScreenRpcBinding('SPA-01');
      expect(spa01.screenCode).toBe('SPA-01');
      expect(spa01.departmentNo).toBe(11);
      expect(spa01.router).toBe('spaFiveDGrid');
      expect(spa01.queryEndpoint).toBe('/trpc/spaFiveDGrid.getSpaAvailableSlots');
      expect(spa01.mutationEndpoint).toBe('/trpc/spaFiveDGrid.bookSpaTreatment');
      expect(spa01.sseTopic).toBe('spa-5d-grid');

      // 5. FNB-01 (Touch POS Terminal)
      const fnb01 = getScreenRpcBinding('FNB-01');
      expect(fnb01.screenCode).toBe('FNB-01');
      expect(fnb01.departmentNo).toBe(9);
      expect(fnb01.router).toBe('posTouchTerminal');
      expect(fnb01.queryEndpoint).toBe('/trpc/posTouchTerminal.getOutletActiveChecks');
      expect(fnb01.mutationEndpoint).toBe('/trpc/posTouchTerminal.closeAdisyonCheckToFolio');
      expect(fnb01.sseTopic).toBe('pos-terminal-orders');

      // 6. FNB-02 (Kitchen Display System Course Pacing)
      const fnb02 = getScreenRpcBinding('FNB-02');
      expect(fnb02.screenCode).toBe('FNB-02');
      expect(fnb02.departmentNo).toBe(10);
      expect(fnb02.router).toBe('kitchenCourseKds');
      expect(fnb02.queryEndpoint).toBe('/trpc/kitchenCourseKds.getKdsActiveOrders');
      expect(fnb02.mutationEndpoint).toBe('/trpc/kitchenCourseKds.advanceCourseFiring');
      expect(fnb02.sseTopic).toBe('kds-station-events');

      // 7. EXEC-01B (Campus Command Wall Flight Recorder)
      const exec01b = getScreenRpcBinding('EXEC-01B');
      expect(exec01b.screenCode).toBe('EXEC-01B');
      expect(exec01b.departmentNo).toBe(1);
      expect(exec01b.router).toBe('step7IntelligenceAndGodView');
      expect(exec01b.queryEndpoint).toBe('/trpc/step7IntelligenceAndGodView.getOmniscientGodViewFrame');
      expect(exec01b.mutationEndpoint).toBe('/trpc/step7IntelligenceAndGodView.triggerLayer2NightlySweep');
      expect(exec01b.sseTopic).toBe('god-view-telemetry');

      // 8. EXEC-03 (Maker-Checker Governance)
      const exec03 = getScreenRpcBinding('EXEC-03');
      expect(exec03.screenCode).toBe('EXEC-03');
      expect(exec03.departmentNo).toBe(1);
      expect(exec03.router).toBe('execGovernanceMakerChecker');
      expect(exec03.queryEndpoint).toBe('/trpc/execGovernanceMakerChecker.getPendingMakerCheckerQueues');
      expect(exec03.mutationEndpoint).toBe('/trpc/execGovernanceMakerChecker.approveMakerCheckerProposal');
      expect(exec03.sseTopic).toBe('maker-checker-governance');
    });

    it('resolves virtual drawer sub-actions (PMS-02-WLK, PMS-05-SPL) to appropriate routers', () => {
      const wlk = getScreenRpcBinding('PMS-02-WLK');
      expect(wlk.router).toBe('reservationCrs');
      expect(wlk.queryEndpoint).toBe('/trpc/reservationCrs.fetchReservation');

      const spl = getScreenRpcBinding('PMS-05-SPL');
      expect(spl.router).toBe('folioBilling');
      expect(spl.queryEndpoint).toBe('/trpc/folioBilling.getGuestFolioBalance');
    });

    it('throws error when querying an unmapped screen code', () => {
      expect(() => {
        getScreenRpcBinding('INVALID-SCREEN-999');
      }).toThrowError(/not recognized/);
    });
  });

  // ==========================================================================
  // 4. <TerminalBadgeAndChordBar /> Component Tests
  // ==========================================================================
  describe('<TerminalBadgeAndChordBar /> Component', () => {
    it('renders station mTLS bar, active operator role chip, fast switch trigger, chord strip and active screen RPC badge', () => {
      const sessionManager = new TerminalBadgeSessionManager(stationBinding, superAdminActor, registeredBadges);
      const onBadgeSwitchTrigger = vi.fn();
      const onChordTrigger = vi.fn();

      const vnode = (
        <TerminalBadgeAndChordBar
          stationId={stationBinding.stationId}
          mtlsCertFingerprint={stationBinding.mtlsCertFingerprint}
          activeActor={superAdminActor}
          activeScreenCode="PMS-01"
          onBadgeSwitchTrigger={onBadgeSwitchTrigger}
          onChordTrigger={onChordTrigger}
          sessionManager={sessionManager}
        />
      );

      // Verify VNode test IDs
      expect(queryByTestId(vnode, 'terminal-badge-and-chord-bar')).toBeDefined();
      expect(queryByTestId(vnode, 'station-badge-info')).toBeDefined();
      expect(queryByTestId(vnode, 'station-id')).toBeDefined();
      expect(queryByTestId(vnode, 'mtls-status')).toBeDefined();
      expect(queryByTestId(vnode, 'active-operator-chip')).toBeDefined();
      expect(queryByTestId(vnode, 'operator-id')).toBeDefined();
      expect(queryByTestId(vnode, 'operator-role')).toBeDefined();
      expect(queryByTestId(vnode, 'operator-sgk-status')).toBeDefined();
      expect(queryByTestId(vnode, 'fast-badge-switch-btn')).toBeDefined();
      expect(queryByTestId(vnode, 'keyboard-chord-strip')).toBeDefined();
      expect(queryByTestId(vnode, 'active-screen-rpc-badge')).toBeDefined();
      expect(queryByTestId(vnode, 'rpc-screen-code')).toBeDefined();
      expect(queryByTestId(vnode, 'rpc-router-name')).toBeDefined();
      expect(queryByTestId(vnode, 'rpc-query-endpoint')).toBeDefined();
      expect(queryByTestId(vnode, 'rpc-mutation-endpoint')).toBeDefined();
      expect(queryByTestId(vnode, 'rpc-sse-topic')).toBeDefined();

      // Verify HTML output
      const html = renderToHtml(vnode);
      expect(html).toContain('STATION: WS-FD-TERM-01');
      expect(html).toContain('mTLS: BOUND');
      expect(html).toContain('STAFF-GM-001');
      expect(html).toContain('D01_GENERAL_MANAGER');
      expect(html).toContain('SGK_VERIFIED');
      expect(html).toContain('F12 / Alt+S');
      expect(html).toContain('/trpc/pmsTapeChart.getTapeChartGrid');
      expect(html).toContain('/trpc/pmsTapeChart.assignRoomAllocation');
      expect(html).toContain('pms-tape-chart');

      // Test click events
      triggerClick(vnode, 'fast-badge-switch-btn');
      expect(onBadgeSwitchTrigger).toHaveBeenCalledTimes(1);

      triggerClick(vnode, 'chord-btn-f1');
      expect(onChordTrigger).toHaveBeenCalledWith('F1');
    });

    it('renders SGK_BLOCKED chip when active actor has unverified SGK status', () => {
      const vnode = (
        <TerminalBadgeAndChordBar
          stationId={stationBinding.stationId}
          activeActor={sgkBlockedActor}
          activeScreenCode="PMS-03"
        />
      );

      const html = renderToHtml(vnode);
      expect(html).toContain('SGK_BLOCKED');
      expect(html).toContain('mTLS: UNBOUND');
      expect(html).toContain('STAFF-BLOCKED-001');
    });
  });
});
