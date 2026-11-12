import { describe, it, expect, vi } from 'vitest';
import {
  h,
  Fragment,
  type VNode,
  type FC,
  renderToHtml,
  queryByTestId,
  getTextContent,
  triggerClick,
} from '@panoptesh/ui';
import {
  TapeChartScreen,
  ExpressCheckInScreen,
  NWindowFolioScreen,
  NightAuditScreen,
  DEFAULT_TAPE_CHART_ROOMS,
  DEFAULT_TAX_WATERFALL,
  CANONICAL_NIGHT_AUDIT_STAGES,
} from '../screens/PMSScreens.js';
import {
  GodViewCommandWallScreen,
  BiStudioAndCopilotScreen,
  DepartmentHubScreens,
} from '../screens/ExecutiveAndDeptScreens.js';
import {
  TapeChartScreenController,
  ExpressCheckInScreenController,
  FolioWindowScreenController,
  NightAuditScreenController,
  GodViewDashboardController,
  MakerCheckerConsoleController,
  AiCopilotDrawerController,
  CutoverReconciliationScreenController,
} from '../index.js';
import { type ActorContext } from '@panoptesh/kernel';

export { Fragment, type VNode, type FC };

describe('Enterprise PMS & Executive .tsx Screen Suite', () => {
  // ==========================================================================
  // 1. TapeChartScreen (PMS-01)
  // ==========================================================================
  describe('PMS-01 TapeChartScreen', () => {
    it('renders 500+ unit virtualized lock-off tape chart & room rack with WAN lease badge', () => {
      const tree = <TapeChartScreen />;
      const html = renderToHtml(tree);

      expect(html).toContain('data-testid="pms-01-tape-chart"');
      expect(html).toContain('data-testid="wan-lease-badge"');
      expect(html).toContain('PMS-01: 500+ Unit Virtualized Lock-Off Tape Chart &amp; Room Rack');

      const tapeChart = queryByTestId(tree, 'pms-01-tape-chart');
      expect(tapeChart).toBeDefined();

      const leaseBadge = queryByTestId(tree, 'wan-lease-badge');
      expect(leaseBadge).toBeDefined();
      expect(getTextContent(leaseBadge)).toContain('WAN Lease: LEASE_HOLDER_EDGE');
      expect(getTextContent(leaseBadge)).toContain('718m remaining');
    });

    it('renders Lock-Off DAG parent/child connector brackets', () => {
      const tree = <TapeChartScreen />;

      // Bracket 101-102 (Independent or joint booking ready)
      const bracket101 = queryByTestId(tree, 'lockoff-connector-101-102');
      expect(bracket101).toBeDefined();
      expect(getTextContent(bracket101)).toContain('Unit 101 (Parent Master) ↔ Unit 102 (Child Studio)');
      expect(getTextContent(bracket101)).toContain('READY');

      // Bracket 201-202 (Child blocked by active parent reservation)
      const bracket201 = queryByTestId(tree, 'lockoff-connector-201-202');
      expect(bracket201).toBeDefined();
      expect(getTextContent(bracket201)).toContain('LOCKED: Child 202 blocked by active Parent reservation');
    });

    it('renders room cells with orthogonal FO Occupancy x HK Condition badges and fires onSelectRoom', () => {
      const onSelectRoomMock = vi.fn();
      const tree = (
        <TapeChartScreen
          initialRooms={DEFAULT_TAPE_CHART_ROOMS}
          selectedRoomNumber="101"
          onSelectRoom={onSelectRoomMock}
        />
      );

      const cell101 = queryByTestId(tree, 'room-cell-101');
      expect(cell101).toBeDefined();
      expect(getTextContent(cell101)).toContain('101');
      expect(getTextContent(cell101)).toContain('Lock-Off Master 2+1');
      expect(getTextContent(cell101)).toContain('VACANT × INSPECTED');
      expect(getTextContent(cell101)).toContain('✓ Ready for Check-In');

      const cell201 = queryByTestId(tree, 'room-cell-201');
      expect(cell201).toBeDefined();
      expect(getTextContent(cell201)).toContain('OCCUPIED_STAYOVER × CLEAN');

      // Trigger interactive room selection
      triggerClick(tree, 'room-cell-101');
      expect(onSelectRoomMock).toHaveBeenCalledTimes(1);
      expect(onSelectRoomMock).toHaveBeenCalledWith('101');
    });

    it('manages room rack and lease state via TapeChartScreenController', () => {
      const controller = new TapeChartScreenController();
      expect(controller.getRooms().length).toBeGreaterThanOrEqual(10);
      expect(controller.getLeaseStatus()).toBe('LEASE_HOLDER_EDGE');

      controller.selectRoom('204');
      expect(controller.getSelectedRoom()).toBe('204');

      controller.updateLeaseStatus('LEASE_HOLDER_CLOUD');
      expect(controller.getLeaseStatus()).toBe('LEASE_HOLDER_CLOUD');

      const conn = controller.findLockOffConnection('101', '102');
      expect(conn).toBeDefined();
      expect(conn?.parentUnitCode).toBe('101');
    });
  });

  // ==========================================================================
  // 2. ExpressCheckInScreen (PMS-03 & PMS-07)
  // ==========================================================================
  describe('PMS-03 & PMS-07 ExpressCheckInScreen', () => {
    it('renders optical scan summary, KBS pill, Bellboy tag badge, and keycard encoder button', () => {
      const onEncodeMock = vi.fn();
      const onSmsMock = vi.fn();

      const tree = (
        <ExpressCheckInScreen
          pnr="PNR-2026-9901"
          guestName="DEMIR / MEHMET"
          documentNumberMasked="TR****54"
          nationality="TUR"
          birthDateIso="1992-06-15"
          childCohort="ADULT"
          completedMonths={408}
          assignedRoomNumber="101"
          buildingBlock="Block A1"
          foStatus="VACANT"
          hkCondition="INSPECTED"
          kbsStatus="STAGED_READY_FOR_TRANSMISSION"
          onEncodeKeycard={onEncodeMock}
          onSendQueueRoomSms={onSmsMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="pms-03-express-checkin"');

      // KBS status pill
      const kbsPill = queryByTestId(tree, 'kbs-status-pill');
      expect(kbsPill).toBeDefined();
      expect(getTextContent(kbsPill)).toContain('KBS STATUTORY STATUS: STAGED_READY_FOR_TRANSMISSION');

      // Bellboy custody tag badge (PMS-08)
      const bellboyBadge = queryByTestId(tree, 'bellboy-tag-badge');
      expect(bellboyBadge).toBeDefined();
      expect(getTextContent(bellboyBadge)).toContain('PMS-08 Bellboy Custody Tag: #BB-2026-9041');

      // Kale Kilit keycard encoder button
      const encodeBtn = queryByTestId(tree, 'encode-keycard-btn');
      expect(encodeBtn).toBeDefined();
      triggerClick(tree, 'encode-keycard-btn');
      expect(onEncodeMock).toHaveBeenCalledTimes(1);

      // Queue-Room SMS button
      const smsBtn = queryByTestId(tree, 'queue-room-sms-btn');
      expect(smsBtn).toBeDefined();
      triggerClick(tree, 'queue-room-sms-btn');
      expect(onSmsMock).toHaveBeenCalledTimes(1);
    });

    it('renders PMS-07 Queue-Room board layout when room is held until ready', () => {
      const tree = (
        <ExpressCheckInScreen
          isQueueRoomHeld={true}
          assignedRoomNumber="204"
          foStatus="VACANT"
          hkCondition="DIRTY"
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('PMS-07: Queue-Room Early Arrival Board');
      expect(html).toContain('VACANT × DIRTY');
    });

    it('executes express check-in workflow through ExpressCheckInScreenController', async () => {
      const controller = new ExpressCheckInScreenController();

      const actor: ActorContext = {
        id: 'usr_frontdesk_01',
        roleCode: 'D02_RECEPTIONIST',
        roleIndex: 12,
        roleBitmask: [0xffffffffffffffffn, 0xffffffffffffffffn, 0xffffffffffffffffn],
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      };

      const validPassportMrz = [
        'P<TURDEMIR<<FATMA<<<<<<<<<<<<<<<<<<<<<<<<<<<',
        'U123456784TUR8405195F3205194<<<<<<<<<<<<<<02',
      ];

      const res = await controller.processCheckIn({
        stayId: 'stay_test_101',
        pnr: 'PNR-TEST-101',
        assignedUnitCode: '101',
        buildingBlock: 'Block A1',
        foOccupancyStatus: 'VACANT',
        hkCondition: 'INSPECTED',
        mrzLines: validPassportMrz,
        actor,
        wristbandUid: '04:11:22:33:44:55:66',
        checkInDate: new Date('2026-11-12T14:00:00Z'),
        departureDate: new Date('2026-11-15T11:00:00Z'),
        keySequenceCounter: 1,
      });

      expect(res.success).toBe(true);
      expect(res.doorActivationState).toBe('ACTIVE');
      expect(controller.getActiveScreen()).toBe('PMS-03');
      expect(controller.getLastResult()?.stayId).toBe('stay_test_101');
    });
  });

  // ==========================================================================
  // 3. NWindowFolioScreen (PMS-05)
  // ==========================================================================
  describe('PMS-05 NWindowFolioScreen', () => {
    it('renders 1 Window = 1 Seller VKN headers and GİB e-Fatura readiness badge', () => {
      const onSelectWinMock = vi.fn();
      const tree = <NWindowFolioScreen onSelectWindow={onSelectWinMock} />;
      const html = renderToHtml(tree);

      expect(html).toContain('data-testid="pms-05-folio-studio"');
      expect(html).toContain('data-testid="gib-efatura-badge"');

      // Verify all 4 legal entity windows
      const win1 = queryByTestId(tree, 'folio-window-1');
      expect(win1).toBeDefined();
      expect(getTextContent(win1)).toContain('VKN_HOTEL_OPCO_01');
      expect(getTextContent(win1)).toContain('Narven Otelcilik A.Ş.');

      const win2 = queryByTestId(tree, 'folio-window-2');
      expect(win2).toBeDefined();
      expect(getTextContent(win2)).toContain('VKN_HOA_DEVREMULK_02');
      expect(getTextContent(win2)).toContain('Narven Termal Devremülk İşletme Koop.');

      const win3 = queryByTestId(tree, 'folio-window-3');
      expect(win3).toBeDefined();
      expect(getTextContent(win3)).toContain('VKN_CLINIC_HEALTH_03');

      const win4 = queryByTestId(tree, 'folio-window-4');
      expect(win4).toBeDefined();
      expect(getTextContent(win4)).toContain('VKN_RETAIL_OUTLETS_04');

      // Test window selection
      triggerClick(tree, 'folio-window-2');
      expect(onSelectWinMock).toHaveBeenCalledWith(2);
    });

    it('renders exact 8-Step Turkish Hospitality Tax Waterfall breakdown as exact decimal strings', () => {
      expect(DEFAULT_TAX_WATERFALL.grandTotal).toBe('14616.00');
      const tree = (
        <NWindowFolioScreen
          taxWaterfall={{
            grossAmount: '14500.00',
            discountAmount: '1450.00',
            netTaxableBase: '13050.00',
            accommodationTax2Pct: '261.00',
            vatAmount: '1305.00',
            grandTotal: '14616.00',
          }}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('14500.00');
      expect(html).toContain('-1450.00');
      expect(html).toContain('13050.00');
      expect(html).toContain('261.00');
      expect(html).toContain('1305.00');
      expect(html).toContain('14616.00');
      expect(html).toContain('Konaklama Vergisi %2');
      expect(html).toContain('Statutory KDV (%10)');
    });

    it('enforces 1 Window = 1 Seller VKN rule via FolioWindowScreenController', () => {
      const controller = new FolioWindowScreenController();
      expect(controller.getActiveWindowId()).toBe(1);

      controller.setActiveWindowId(2);
      expect(controller.getActiveWindowId()).toBe(2);

      const gibReadiness = controller.verifyGibReadiness(1);
      expect(gibReadiness.ready).toBe(true);
      expect(gibReadiness.vkn).toBe('VKN_HOTEL_OPCO_01');
      expect(gibReadiness.schemaVersion).toBe('UBL-TR 1.2.1');
    });
  });

  // ==========================================================================
  // 4. NightAuditScreen (PMS-10)
  // ==========================================================================
  describe('PMS-10 NightAuditScreen', () => {
    it('renders all 13 stage rows, 0.00 TRY trial balance badge, and run night audit button', () => {
      const onRunMock = vi.fn();
      const tree = (
        <NightAuditScreen
          businessDate="2026-11-12"
          trialBalanceImbalance="0.00"
          stages={CANONICAL_NIGHT_AUDIT_STAGES}
          onRunNightAudit={onRunMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="pms-10-night-audit"');
      expect(html).toContain('data-testid="trial-balance-badge"');
      expect(html).toContain('data-testid="run-night-audit-btn"');

      // Verify trial balance badge text
      const trialBadge = queryByTestId(tree, 'trial-balance-badge');
      expect(trialBadge).toBeDefined();
      expect(getTextContent(trialBadge)).toContain('0.00 TRY Imbalance');
      expect(getTextContent(trialBadge)).toContain('ZERO VARIANCE INVARIANT ENFORCED');

      // Verify all 13 stages exist
      for (let i = 1; i <= 13; i++) {
        const stageRow = queryByTestId(tree, `audit-stage-${i}`);
        expect(stageRow).toBeDefined();
      }

      // Verify specific stage names
      const stage1 = queryByTestId(tree, 'audit-stage-1');
      expect(getTextContent(stage1)).toContain('1. Preflight System Health');

      const stage7 = queryByTestId(tree, 'audit-stage-7');
      expect(getTextContent(stage7)).toContain('7. FIN-02 Triple-Ledger Trial Balance Proof');

      const stage12 = queryByTestId(tree, 'audit-stage-12');
      expect(getTextContent(stage12)).toContain('12. Merkle Root Hash Ledger Anchor Seal');

      const stage13 = queryByTestId(tree, 'audit-stage-13');
      expect(getTextContent(stage13)).toContain('13. Night Audit Pipeline Final Closure');

      // Click run night audit
      triggerClick(tree, 'run-night-audit-btn');
      expect(onRunMock).toHaveBeenCalledTimes(1);
    });

    it('executes 13-stage Night Audit pipeline via NightAuditScreenController', async () => {
      const controller = new NightAuditScreenController('2026-11-12');
      expect(controller.getStages().length).toBe(13);
      expect(controller.getTrialBalanceVariance()).toBe('0.00');

      const result = await controller.runNightAudit();
      expect(result.success).toBe(true);
      expect(result.completedStagesCount).toBe(13);
      expect(result.variance).toBe('0.00');
    });
  });

  // ==========================================================================
  // 5. GodViewCommandWallScreen (EXEC-01B)
  // ==========================================================================
  describe('EXEC-01B GodViewCommandWallScreen', () => {
    it('renders 18 telemetry widget cards (W01..W18), time-machine scrubber, and WAN banner', () => {
      const onReturnLiveMock = vi.fn();
      const onMentionMock = vi.fn();
      const onWorkOrderMock = vi.fn();
      const onCapaMock = vi.fn();

      const tree = (
        <GodViewCommandWallScreen
          onReturnToLive={onReturnLiveMock}
          onTriggerMention={onMentionMock}
          onTriggerWorkOrder={onWorkOrderMock}
          onTriggerCapa={onCapaMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="exec-01b-god-view"');
      expect(html).toContain('data-testid="god-view-wan-banner"');
      expect(html).toContain('data-testid="time-machine-scrubber"');
      expect(html).toContain('data-testid="universal-action-drawer"');

      // Verify all 18 widgets W01..W18
      const expectedWidgets = [
        'W01', 'W02', 'W03', 'W04', 'W05', 'W06',
        'W07', 'W08', 'W09', 'W10', 'W11', 'W12',
        'W13', 'W14', 'W15', 'W16', 'W17', 'W18',
      ];
      for (const wCode of expectedWidgets) {
        const widgetCard = queryByTestId(tree, `god-view-widget-${wCode}`);
        expect(widgetCard).toBeDefined();
      }

      // Test return to live button
      triggerClick(tree, 'return-to-live-btn');
      expect(onReturnLiveMock).toHaveBeenCalledTimes(1);

      // Test universal action drawer buttons
      triggerClick(tree, 'action-mention-btn');
      expect(onMentionMock).toHaveBeenCalledTimes(1);

      triggerClick(tree, 'action-workorder-btn');
      expect(onWorkOrderMock).toHaveBeenCalledTimes(1);

      triggerClick(tree, 'action-capa-btn');
      expect(onCapaMock).toHaveBeenCalledTimes(1);
    });

    it('renders WAN partition amber banner when campus network is partitioned', () => {
      const tree = (
        <GodViewCommandWallScreen
          timeMachineState={{
            isLiveMode: false,
            scrubberTimestampIso: '2026-11-12T10:15:00.000Z',
            playState: 'PAUSED',
            playbackSpeed: 1,
            isWanPartitioned: true,
            partitionDurationMinutes: 45,
            edgeAutonomousLeaseRemainingMinutes: 675,
            pendingOutboxTxCount: 14,
            bannerTone: 'AMBER_PARTITION_ACTIVE',
            activeDrawer: {
              isOpen: true,
              drawerCode: 'WORK_ORDER_DISPATCH',
              contextId: 'CTX-PUMP-ROOM-02',
              payload: {},
            },
          }}
        />
      );

      const banner = queryByTestId(tree, 'god-view-wan-banner');
      expect(banner).toBeDefined();
      expect(getTextContent(banner)).toContain('WAN PARTITION ACTIVE');
      expect(getTextContent(banner)).toContain('675m lease remaining');
      expect(getTextContent(banner)).toContain('14 outbox tx staged');
    });

    it('controls flight recorder and widgets via GodViewDashboardController', () => {
      const controller = new GodViewDashboardController();
      expect(controller.getWidgets().length).toBe(18);
      expect(controller.getFlightRecorderState().isLiveMode).toBe(true);

      controller.seekHistorical('2026-11-11T12:00:00.000Z');
      expect(controller.getFlightRecorderState().isLiveMode).toBe(false);

      controller.returnToLive();
      expect(controller.getFlightRecorderState().isLiveMode).toBe(true);
    });
  });

  // ==========================================================================
  // 6. BiStudioAndCopilotScreen (EXEC-02, EXEC-03, EXEC-06A)
  // ==========================================================================
  describe('BiStudioAndCopilotScreen (EXEC-02, EXEC-03, EXEC-06A)', () => {
    it('renders USALI Three-Margin Waterfall, Maker-Checker Queue, Frontier Plane Inspector, and AI Omnibox', () => {
      const onApproveMock = vi.fn();
      const onRejectMock = vi.fn();
      const onCopilotMock = vi.fn();

      const tree = (
        <BiStudioAndCopilotScreen
          onApproveProposal={onApproveMock}
          onRejectProposal={onRejectMock}
          onExecuteCopilotTool={onCopilotMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="bi-studio-and-copilot"');
      expect(html).toContain('data-testid="usali-three-margin-waterfall"');
      expect(html).toContain('data-testid="maker-checker-queue"');
      expect(html).toContain('data-testid="frontier-plane-inspector"');
      expect(html).toContain('data-testid="ai-copilot-omnibox"');

      // USALI Three-Margin Waterfall
      const usaliCard = queryByTestId(tree, 'usali-three-margin-waterfall');
      expect(usaliCard).toBeDefined();
      expect(getTextContent(usaliCard)).toContain('1. Commercial Margin');
      expect(getTextContent(usaliCard)).toContain('2. Operational Margin');
      expect(getTextContent(usaliCard)).toContain('3. Statutory Margin');
      expect(getTextContent(usaliCard)).toContain('0.00 kuruş (0n)');

      // Maker-Checker Queue
      const queueCard = queryByTestId(tree, 'maker-checker-queue');
      expect(queueCard).toBeDefined();
      expect(getTextContent(queueCard)).toContain('requestedByUserId !== reviewedByUserId');

      triggerClick(tree, 'approve-proposal-btn');
      expect(onApproveMock).toHaveBeenCalledTimes(1);

      triggerClick(tree, 'reject-proposal-btn');
      expect(onRejectMock).toHaveBeenCalledTimes(1);

      // Frontier Plane Inspector
      const frontierCard = queryByTestId(tree, 'frontier-plane-inspector');
      expect(frontierCard).toBeDefined();
      expect(getTextContent(frontierCard)).toContain('DAYTIME COMPLIANCE WINDOW OPEN (UTC+3)');
      expect(getTextContent(frontierCard)).toContain('✓ PASSED (0 prohibited tokens, valid allowlist)');

      // Copilot Omnibox
      const copilotCard = queryByTestId(tree, 'ai-copilot-omnibox');
      expect(copilotCard).toBeDefined();
      triggerClick(tree, 'copilot-execute-btn');
      expect(onCopilotMock).toHaveBeenCalledWith('FIN_AUDIT_VERIFY');
    });

    it('stages, approves, and rejects proposals via MakerCheckerConsoleController', () => {
      const controller = new MakerCheckerConsoleController();
      const dummyHash = 'a'.repeat(64);

      const proposal = controller.stageProposal({
        recommendationId: 'rec_99',
        proposalActionKey: 'AI_DYNAMIC_PRICE_RECOMMENDATION_APPROVE',
        requestedByUserId: 'usr_scheduler_01',
        preconditionStateHash: dummyHash,
      });

      expect(proposal.status).toBe('PENDING_HUMAN_APPROVAL');

      // Requester cannot approve their own proposal
      expect(() => {
        controller.approveProposal(proposal.proposalId, 'usr_scheduler_01', dummyHash);
      }).toThrow(/Maker-Checker Self-Approval Violation/);

      // Checker can approve
      const approved = controller.approveProposal(proposal.proposalId, 'usr_director_02', dummyHash);
      expect(approved.status).toBe('APPROVED_2FA_VERIFIED');
      expect(approved.reviewedByUserId).toBe('usr_director_02');
    });

    it('verifies AI Copilot permissions via AiCopilotDrawerController', () => {
      const controller = new AiCopilotDrawerController('FIN_AUDIT_VERIFY');
      expect(controller.getActiveTool()).toBe('FIN_AUDIT_VERIFY');

      const actorAllowed: ActorContext = {
        id: 'usr_cfo_01',
        roleCode: 'D01_GENERAL_MANAGER',
        roleIndex: 2,
        roleBitmask: [0xffffffffffffffffn, 0xffffffffffffffffn, 0xffffffffffffffffn],
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      };

      const actorDenied: ActorContext = {
        id: 'usr_guest_01',
        roleCode: 'GUEST',
        isActive: false,
        sgkVerified: false,
        allowedVknIds: [],
      };

      expect(controller.canExecute(actorAllowed)).toBe(true);
      expect(controller.canExecute(actorDenied)).toBe(false);
    });
  });

  // ==========================================================================
  // 7. DepartmentHubScreens (SPA-01, TS-02/TS-04, WMS-04, OPS-01)
  // ==========================================================================
  describe('DepartmentHubScreens (SPA-01, TS-02/TS-04, WMS-04, OPS-01)', () => {
    it('renders all four department operational specialization modules', () => {
      const onSpaMock = vi.fn();
      const onTsMock = vi.fn();
      const onWmsMock = vi.fn();
      const onHkMock = vi.fn();

      const tree = (
        <DepartmentHubScreens
          onSpaScheduleSlot={onSpaMock}
          onTsCoolingOffWithdraw={onTsMock}
          onWmsLotPick={onWmsMock}
          onHkDispatchRoom={onHkMock}
        />
      );

      const html = renderToHtml(tree);
      expect(html).toContain('data-testid="department-hub-screens"');
      expect(html).toContain('data-testid="spa-01-gantt"');
      expect(html).toContain('data-testid="ts-04-contract-vault"');
      expect(html).toContain('data-testid="wms-04-butchery"');
      expect(html).toContain('data-testid="ops-01-hk-board"');

      // SPA-01 Gantt
      const spaCard = queryByTestId(tree, 'spa-01-gantt');
      expect(spaCard).toBeDefined();
      expect(getTextContent(spaCard)).toContain('SPA-01: 5D Thermal Spa');
      expect(getTextContent(spaCard)).toContain('Suite AB-01: Aile Banyosu');
      expect(getTextContent(spaCard)).toContain('Legionella Safe');

      // TS-04 Devremülk Vault
      const tsCard = queryByTestId(tree, 'ts-04-contract-vault');
      expect(tsCard).toBeDefined();
      expect(getTextContent(tsCard)).toContain('14-Day Cayma Countdown: Day 4 of 14');
      expect(getTextContent(tsCard)).toContain('Senet Vault: 12 Promissory Notes');

      // WMS-04 Butchery Yield
      const wmsCard = queryByTestId(tree, 'wms-04-butchery');
      expect(wmsCard).toBeDefined();
      expect(getTextContent(wmsCard)).toContain('Yield: 74.2% Prime Cuts');
      expect(getTextContent(wmsCard)).toContain('72h Witness Sample (#SN-8812) Staged');

      // OPS-01 Housekeeping Board
      const hkCard = queryByTestId(tree, 'ops-01-hk-board');
      expect(hkCard).toBeDefined();
      expect(getTextContent(hkCard)).toContain('Fatma Yılmaz');
      expect(getTextContent(hkCard)).toContain('Effort Credits: 18 / 24 Credits Completed');
      expect(getTextContent(hkCard)).toContain('ZERO SLEEP/SKIP DISCREPANCIES');
    });

    it('verifies CutoverReconciliationScreenController runbook and parity gate status', () => {
      const controller = new CutoverReconciliationScreenController();
      const status = controller.getStatus();

      expect(status.phaseA1MasterCrosswalk.isFrozen).toBe(true);
      expect(status.phaseA2ShadowReplay.targetParityVarianceTry).toBe('0.00');
      expect(status.phaseA2ShadowReplay.gatePassed).toBe(true);
      expect(status.phaseBOvernightTimeline.startTimeTrt).toBe('23:30');
    });
  });
});
