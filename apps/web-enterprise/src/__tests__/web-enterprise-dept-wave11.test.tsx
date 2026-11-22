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
  CmmsAndUtilityPlantScreen,
  IndustrialLaundryAndDemirbasScreen,
  SecurityAnprAndMusterScreen,
  TwoTierPolicyGovernanceScreen,
  DEFAULT_WORK_ORDERS,
  DEFAULT_HAKEDIS_LIST,
  OFFLINE_GEOTHERMAL_TELEMETRY,
  DEFAULT_LINEN_BATCHES,
  DEFAULT_PAR_LEVELS,
  DEFAULT_DEMIRBAS_AUDITS,
  DEFAULT_ANPR_MATCHES,
  DEFAULT_KALE_KILIT_AUDITS,
  DEFAULT_MUSTER_RECORDS,
  DEFAULT_OPERATIONAL_POLICIES,
  DEFAULT_STATUTORY_GUARDS,
  CmmsAndUtilityController,
  LaundryAndDemirbasController,
  SecurityAnprAndMusterController,
  TwoTierPolicyGovernanceController,
  renderDept05To08Screen,
  renderLiveDept05To08OperationalSection,
  type Dept05To08LiveStateViewModel,
} from '../index.js';

export { Fragment, type VNode, type FC };

describe('Wave 11: CMMS Engineering, Laundry, Security & Policy Governance Screens', () => {
  // ==========================================================================
  // 1. CmmsAndUtilityPlantScreen (ENG-01..08)
  // ==========================================================================
  describe('ENG-01..08 CmmsAndUtilityPlantScreen', () => {
    it('renders CMMS work order board, bidirectional OOO room-lock interlock, and legionella telemetry', () => {
      const offlineTree = <CmmsAndUtilityPlantScreen />;
      const offlineHtml = renderToHtml(offlineTree);
      expect(offlineHtml).toContain('TELEMETRY_OFFLINE');
      expect(OFFLINE_GEOTHERMAL_TELEMETRY.systemStatus).toBe('TELEMETRY_OFFLINE');

      const liveTelemetry = {
        primarySupplyTemp: '78.4°C',
        exchangerDeltaT: '28.2°C',
        domesticHotWaterLoopTemp: '48.6°C',
        autoFlushActive: true,
        targetDisinfectionTemp: '65.0°C',
        systemStatus: 'ALERT_AUTO_FLUSH' as const,
      };
      const tree = <CmmsAndUtilityPlantScreen telemetry={liveTelemetry} />;
      const html = renderToHtml(tree);

      expect(html).toContain('data-testid="eng-01-cmms-board"');
      expect(html).toContain('data-testid="cmms-ooo-interlock-badge"');
      expect(html).toContain('data-testid="legionella-auto-flush-pill"');
      expect(html).toContain('data-testid="approve-hakedis-btn"');

      const board = queryByTestId(tree, 'eng-01-cmms-board');
      expect(board).toBeDefined();

      const oooBadge = queryByTestId(tree, 'cmms-ooo-interlock-badge');
      expect(oooBadge).toBeDefined();
      expect(getTextContent(oooBadge)).toContain('Bidirectional OOO / OOS Room-Lock Interlock: SYNCHRONIZED WITH FRONT OFFICE (PMS-01)');
      expect(getTextContent(oooBadge)).toContain('Unit 402');

      const legionellaPill = queryByTestId(tree, 'legionella-auto-flush-pill');
      expect(legionellaPill).toBeDefined();
      expect(getTextContent(legionellaPill)).toContain('ENG-05: Geothermal Heat-Exchanger & Legionella Telemetry');
      expect(getTextContent(legionellaPill)).toContain('48.6°C');
      expect(getTextContent(legionellaPill)).toContain('AUTO-FLUSH ACTIVE (< 50°C)');
      expect(liveTelemetry.targetDisinfectionTemp).toBe('65.0°C');
    });

    it('renders all work orders with priorities, assigned technicians, and statuses', () => {
      const tree = <CmmsAndUtilityPlantScreen />;

      for (const wo of DEFAULT_WORK_ORDERS) {
        const row = queryByTestId(tree, `work-order-row-${wo.id}`);
        expect(row).toBeDefined();
        const text = getTextContent(row);
        expect(text).toContain(wo.id);
        expect(text).toContain(wo.priority);
        expect(text).toContain(wo.status);
      }
    });

    it('renders subcontractor progress billing (Taşeron Hakediş) claims with retainage', () => {
      const tree = <CmmsAndUtilityPlantScreen />;

      for (const hakedis of DEFAULT_HAKEDIS_LIST) {
        const row = queryByTestId(tree, `hakedis-row-${hakedis.id}`);
        expect(row).toBeDefined();
        const text = getTextContent(row);
        expect(text).toContain(hakedis.id);
        expect(text).toContain(hakedis.contractorName);
        expect(text).toContain(hakedis.certifiedAmountFormatted);
        expect(text).toContain(hakedis.progressPercentLabel);
      }
    });

    it('triggers interactive callbacks for room lock, auto-flush, dispatch and hakedis certification', () => {
      const onToggleLockMock = vi.fn();
      const onTriggerFlushMock = vi.fn();
      const onApproveHakedisMock = vi.fn();
      const onDispatchMock = vi.fn();

      const tree = (
        <CmmsAndUtilityPlantScreen
          onToggleRoomLock={onToggleLockMock}
          onTriggerAutoFlush={onTriggerFlushMock}
          onApproveHakedis={onApproveHakedisMock}
          onDispatchWorkOrder={onDispatchMock}
        />
      );

      triggerClick(tree, 'toggle-room-lock-btn');
      expect(onToggleLockMock).toHaveBeenCalledTimes(1);

      triggerClick(tree, 'trigger-auto-flush-btn');
      expect(onTriggerFlushMock).toHaveBeenCalledTimes(1);

      triggerClick(tree, 'approve-hakedis-btn');
      expect(onApproveHakedisMock).toHaveBeenCalledWith('HAKEDIS-2026-04');

      triggerClick(tree, 'approve-hakedis-btn-HAKEDIS-2026-04');
      expect(onApproveHakedisMock).toHaveBeenCalledWith('HAKEDIS-2026-04');

      triggerClick(tree, 'dispatch-work-order-btn');
      expect(onDispatchMock).toHaveBeenCalledWith('WO-804', 'Mehmet Usta');
    });

    it('orchestrates CMMS engineering state via CmmsAndUtilityController', () => {
      const controller = new CmmsAndUtilityController();

      expect(controller.isRoomLockEngaged()).toBe(true);
      expect(controller.toggleRoomLock()).toBe(false);
      expect(controller.isRoomLockEngaged()).toBe(false);
      expect(controller.toggleRoomLock()).toBe(true);

      const flushResult = controller.triggerAutoFlush();
      expect(flushResult.status).toBe('TELEMETRY_OFFLINE_RELAY_UNCONFIGURED');
      expect(flushResult.loopTemp).toBe('TELEMETRY_OFFLINE');
      expect(flushResult.targetTemp).toBe('65.0°C');
      expect(flushResult.hardwareRelayDispatched).toBe(false);

      const initialWos = controller.getWorkOrders();
      expect(initialWos.length).toBe(DEFAULT_WORK_ORDERS.length);

      const dispatched = controller.dispatchWorkOrder('WO-804', 'Ahmet Demir (HVAC)');
      expect(dispatched.technician).toBe('Ahmet Demir (HVAC)');
      expect(dispatched.status).toBe('IN_REPAIR');

      const claims = controller.getHakedisClaims();
      expect(claims.length).toBe(DEFAULT_HAKEDIS_LIST.length);

      const approved = controller.approveHakedis('HAKEDIS-2026-04');
      expect(approved.status).toBe('APPROVED_CERTIFIED');

      expect(() => controller.approveHakedis('INVALID_HAKEDIS_ID')).toThrow(
        'Subcontractor hakedis not found: INVALID_HAKEDIS_ID',
      );
    });
  });

  // ==========================================================================
  // 2. IndustrialLaundryAndDemirbasScreen (OPS-04, OPS-06, OPS-07)
  // ==========================================================================
  describe('OPS-04 IndustrialLaundryAndDemirbasScreen', () => {
    it('renders UHF-RFID linen chute counter, par shortage monitor, and demirbaş audit matrix', () => {
      const tree = <IndustrialLaundryAndDemirbasScreen />;
      const html = renderToHtml(tree);

      expect(html).toContain('data-testid="ops-04-industrial-laundry"');
      expect(html).toContain('data-testid="rfid-linen-counter"');
      expect(html).toContain('data-testid="par-shortage-monitor"');
      expect(html).toContain('data-testid="demirbas-audit-matrix"');
      expect(html).toContain('data-testid="flag-missing-demirbas-btn"');

      const chuteCounter = queryByTestId(tree, 'rfid-linen-counter');
      expect(chuteCounter).toBeDefined();
      expect(getTextContent(chuteCounter)).toContain('2480 pieces processed today');
      expect(getTextContent(chuteCounter)).toContain('ANTENNA TUNNEL #3 LIVE');

      const parMonitor = queryByTestId(tree, 'par-shortage-monitor');
      expect(parMonitor).toBeDefined();
      expect(getTextContent(parMonitor)).toContain('Bath Sheet 650GSM');
      expect(getTextContent(parMonitor)).toContain('SHORTAGE_ALERT');
    });

    it('renders linen lifespan batches and alerts on approaching limit items', () => {
      const tree = <IndustrialLaundryAndDemirbasScreen />;

      for (const batch of DEFAULT_LINEN_BATCHES) {
        const row = queryByTestId(tree, `linen-batch-row-${batch.category}`);
        expect(row).toBeDefined();
        const text = getTextContent(row);
        expect(text).toContain(batch.category);
        expect(text).toContain(batch.status);
      }
    });

    it('renders room fixed-asset (Demirbaş) matrix and triggers missing item folio charge', () => {
      const onFlagMissingMock = vi.fn();
      const tree = (
        <IndustrialLaundryAndDemirbasScreen onFlagMissingDemirbas={onFlagMissingMock} />
      );

      for (const demirbas of DEFAULT_DEMIRBAS_AUDITS) {
        const row = queryByTestId(tree, `demirbas-row-${demirbas.id}`);
        expect(row).toBeDefined();
        const text = getTextContent(row);
        expect(text).toContain(demirbas.id);
        expect(text).toContain(demirbas.unitNumber);
        expect(text).toContain(demirbas.condition);
      }

      triggerClick(tree, 'flag-missing-demirbas-btn');
      expect(onFlagMissingMock).toHaveBeenCalledWith('DEM-101-BATHROBE', '1,200.00 TRY');

      triggerClick(tree, 'flag-missing-demirbas-btn-DEM-101-BATHROBE');
      expect(onFlagMissingMock).toHaveBeenCalledWith('DEM-101-BATHROBE', '1,200.00 TRY');
    });

    it('triggers RFID batch scan button callback', () => {
      const onScanMock = vi.fn();
      const tree = <IndustrialLaundryAndDemirbasScreen onScanRfidBatch={onScanMock} />;

      triggerClick(tree, 'scan-rfid-batch-btn');
      expect(onScanMock).toHaveBeenCalledTimes(1);
    });

    it('manages laundry chute counts and demirbaş charges via LaundryAndDemirbasController', () => {
      const controller = new LaundryAndDemirbasController();

      expect(controller.getScannedLinenCount()).toBe(2480);
      const scanRes = controller.scanRfidBatch(50);
      expect(scanRes.totalScanned).toBe(2530);
      expect(controller.getScannedLinenCount()).toBe(2530);

      expect(controller.getLinenBatches().length).toBe(DEFAULT_LINEN_BATCHES.length);
      expect(controller.getParLevels().length).toBe(DEFAULT_PAR_LEVELS.length);

      expect(controller.isDemirbasCharged('DEM-101-BATHROBE')).toBe(false);
      const chargeRes = controller.flagMissingDemirbas('DEM-101-BATHROBE', '1,200.00 TRY');
      expect(chargeRes.folioCharged).toBe(true);
      expect(chargeRes.replacementAmountFormatted).toBe('1,200.00 TRY');
      expect(controller.isDemirbasCharged('DEM-101-BATHROBE')).toBe(true);
    });
  });

  // ==========================================================================
  // 3. SecurityAnprAndMusterScreen (SEC-01..07)
  // ==========================================================================
  describe('SEC-01..07 SecurityAnprAndMusterScreen', () => {
    it('renders main gate ANPR barrier controller, Kale Kilit audit table, and emergency muster board', () => {
      const tree = <SecurityAnprAndMusterScreen />;
      const html = renderToHtml(tree);

      expect(html).toContain('data-testid="sec-01-main-gate-anpr"');
      expect(html).toContain('data-testid="anpr-barrier-open-btn"');
      expect(html).toContain('data-testid="anpr-barrier-status"');
      expect(html).toContain('data-testid="kale-kilit-audit-table"');
      expect(html).toContain('data-testid="sec-05-emergency-muster"');

      const gateScreen = queryByTestId(tree, 'sec-01-main-gate-anpr');
      expect(gateScreen).toBeDefined();

      const barrierStatus = queryByTestId(tree, 'anpr-barrier-status');
      expect(barrierStatus).toBeDefined();
      expect(getTextContent(barrierStatus)).toContain('CLOSED (SECURE MODE)');
    });

    it('renders ANPR recognized license plates across VIP, In-House, B2B Coach, and Blacklist categories', () => {
      const tree = <SecurityAnprAndMusterScreen />;

      for (const anpr of DEFAULT_ANPR_MATCHES) {
        const row = queryByTestId(tree, `anpr-row-${anpr.id}`);
        expect(row).toBeDefined();
        const text = getTextContent(row);
        expect(text).toContain(anpr.licensePlate);
        expect(text).toContain(anpr.matchCategory);
        expect(text).toContain(anpr.gateAction);
      }
    });

    it('renders Kale Kilit offline door-lock forensics records', () => {
      const tree = <SecurityAnprAndMusterScreen />;

      for (const k of DEFAULT_KALE_KILIT_AUDITS) {
        const row = queryByTestId(tree, `kale-kilit-row-${k.id}`);
        expect(row).toBeDefined();
        const text = getTextContent(row);
        expect(text).toContain(k.id);
        expect(text).toContain(k.unitNumber);
        expect(text).toContain(k.eventType);
        expect(text).toContain(k.batteryVoltage);
      }
    });

    it('renders emergency muster evacuation headcount and triggers mark safe action', () => {
      const onMarkSafeMock = vi.fn();
      const onOpenBarrierMock = vi.fn();

      const tree = (
        <SecurityAnprAndMusterScreen
          onMarkPersonSafe={onMarkSafeMock}
          onOpenBarrier={onOpenBarrierMock}
        />
      );

      const musterSection = queryByTestId(tree, 'sec-05-emergency-muster');
      expect(musterSection).toBeDefined();
      expect(getTextContent(musterSection)).toContain('482 Persons');
      expect(getTextContent(musterSection)).toContain('468 Persons');
      expect(getTextContent(musterSection)).toContain('14 Persons');

      triggerClick(tree, 'muster-mark-safe-btn');
      expect(onMarkSafeMock).toHaveBeenCalledWith('MST-01');

      triggerClick(tree, 'muster-mark-safe-btn-MST-01');
      expect(onMarkSafeMock).toHaveBeenCalledWith('MST-01');

      triggerClick(tree, 'anpr-barrier-open-btn');
      expect(onOpenBarrierMock).toHaveBeenCalledTimes(1);
    });

    it('manages gate barrier, audit trail, and emergency roll-call via SecurityAnprAndMusterController', () => {
      const controller = new SecurityAnprAndMusterController();

      expect(controller.isBarrierOpen()).toBe(false);
      expect(controller.openBarrier('VIP_GUEST_RECOGNITION')).toBe(true);
      expect(controller.isBarrierOpen()).toBe(true);
      expect(controller.getLastOpenReason()).toBe('VIP_GUEST_RECOGNITION');
      expect(controller.closeBarrier()).toBe(false);
      expect(controller.isBarrierOpen()).toBe(false);

      expect(controller.getAnprMatches().length).toBe(DEFAULT_ANPR_MATCHES.length);
      expect(controller.getKaleKilitAudits().length).toBe(DEFAULT_KALE_KILIT_AUDITS.length);

      const ratioBefore = controller.getMusterSafetyRatio();
      expect(ratioBefore.totalRegistered).toBe(DEFAULT_MUSTER_RECORDS.length);
      expect(ratioBefore.unaccounted).toBe(2);

      const safeRecord = controller.markPersonSafe('MST-01');
      expect(safeRecord.status).toBe('ACCOUNTED_SAFE');

      const ratioAfter = controller.getMusterSafetyRatio();
      expect(ratioAfter.unaccounted).toBe(1);

      expect(() => controller.markPersonSafe('INVALID_MUSTER_ID')).toThrow(
        'Muster person not found: INVALID_MUSTER_ID',
      );
    });
  });

  // ==========================================================================
  // 4. TwoTierPolicyGovernanceScreen (EXEC-04C)
  // ==========================================================================
  describe('EXEC-04C TwoTierPolicyGovernanceScreen', () => {
    it('renders Founder Two-Tier policy toggle console separating Tier 1 from Tier 2', () => {
      const tree = <TwoTierPolicyGovernanceScreen />;
      const html = renderToHtml(tree);

      expect(html).toContain('data-testid="exec-04c-policy-toggles"');
      expect(html).toContain('data-testid="tier1-operational-toggles"');
      expect(html).toContain('data-testid="tier2-statutory-guards"');

      const consoleEl = queryByTestId(tree, 'exec-04c-policy-toggles');
      expect(consoleEl).toBeDefined();

      const tier1 = queryByTestId(tree, 'tier1-operational-toggles');
      expect(tier1).toBeDefined();
      expect(getTextContent(tier1)).toContain('Tier 1: Operational Hotel Business Policy Toggles');

      const tier2 = queryByTestId(tree, 'tier2-statutory-guards');
      expect(tier2).toBeDefined();
      expect(getTextContent(tier2)).toContain('Tier 2: Protected Statutory Turkish Compliance Guards');
    });

    it('renders all Tier 1 operational policies with active mode badges and switch triggers', () => {
      const onTogglePolicyMock = vi.fn();
      const tree = (
        <TwoTierPolicyGovernanceScreen onTogglePolicyMode={onTogglePolicyMock} />
      );

      for (const policy of DEFAULT_OPERATIONAL_POLICIES) {
        const row = queryByTestId(tree, `tier1-row-${policy.policyCode}`);
        expect(row).toBeDefined();
        const text = getTextContent(row);
        expect(text).toContain(policy.policyCode);
        expect(text).toContain(policy.policyName);

        const badge = queryByTestId(tree, `policy-mode-badge-${policy.policyCode}`);
        expect(badge).toBeDefined();
        expect(getTextContent(badge)).toBe(policy.currentMode);

        const btn = queryByTestId(tree, `toggle-policy-btn-${policy.policyCode}`);
        expect(btn).toBeDefined();
      }

      triggerClick(tree, 'toggle-policy-btn-EARLY_CHECKIN_WAIVER');
      expect(onTogglePolicyMock).toHaveBeenCalledWith('EARLY_CHECKIN_WAIVER');
    });

    it('renders all Tier 2 statutory compliance guards with immutable Turkish legal citations', () => {
      const onAttemptOverrideMock = vi.fn();
      const tree = (
        <TwoTierPolicyGovernanceScreen onAttemptStatutoryOverride={onAttemptOverrideMock} />
      );

      for (const guard of DEFAULT_STATUTORY_GUARDS) {
        const row = queryByTestId(tree, `tier2-row-${guard.guardCode}`);
        expect(row).toBeDefined();
        const text = getTextContent(row);
        expect(text).toContain(guard.guardCode);
        expect(text).toContain(guard.statutoryTitle);
        expect(text).toContain(guard.legalCitation);

        const badge = queryByTestId(tree, `statutory-badge-${guard.guardCode}`);
        expect(badge).toBeDefined();
        expect(getTextContent(badge)).toBe('IMMUTABLE_ENFORCED');

        const btn = queryByTestId(tree, `toggle-policy-btn-${guard.guardCode}`);
        expect(btn).toBeDefined();
      }

      // Verify specific statutory guards from requirements
      expect(DEFAULT_STATUTORY_GUARDS.some((g) => g.guardCode === 'KBS_REPORTING')).toBe(true);
      expect(DEFAULT_STATUTORY_GUARDS.some((g) => g.guardCode === 'TKHK_ART_50')).toBe(true);
      expect(DEFAULT_STATUTORY_GUARDS.some((g) => g.guardCode === 'TKHK_ART_18')).toBe(true);
      expect(DEFAULT_STATUTORY_GUARDS.some((g) => g.guardCode === 'KVKK_MASKING')).toBe(true);
      expect(DEFAULT_STATUTORY_GUARDS.some((g) => g.guardCode === 'MINOR_216M_COSIGN')).toBe(true);

      triggerClick(tree, 'toggle-policy-btn-KBS_REPORTING');
      expect(onAttemptOverrideMock).toHaveBeenCalledWith('KBS_REPORTING');

      triggerClick(tree, 'toggle-policy-btn-TKHK_ART_50');
      expect(onAttemptOverrideMock).toHaveBeenCalledWith('TKHK_ART_50');
    });

    it('manages policy lifecycle and strictly blocks statutory modification via TwoTierPolicyGovernanceController', () => {
      const controller = new TwoTierPolicyGovernanceController();

      const policies = controller.getOperationalPolicies();
      expect(policies.length).toBe(DEFAULT_OPERATIONAL_POLICIES.length);

      const guards = controller.getStatutoryGuards();
      expect(guards.length).toBe(DEFAULT_STATUTORY_GUARDS.length);

      // Verify cycle policy mode: STRICT_BLOCK -> PIN_OVERRIDE -> WARNING_AUDIT -> DISABLED -> STRICT_BLOCK
      expect(controller.getPolicyMode('OPEN_TAB_CEILING')).toBe('STRICT_BLOCK');
      expect(controller.cycleOperationalPolicy('OPEN_TAB_CEILING')).toBe('PIN_OVERRIDE');
      expect(controller.cycleOperationalPolicy('OPEN_TAB_CEILING')).toBe('WARNING_AUDIT');
      expect(controller.cycleOperationalPolicy('OPEN_TAB_CEILING')).toBe('DISABLED');
      expect(controller.cycleOperationalPolicy('OPEN_TAB_CEILING')).toBe('STRICT_BLOCK');

      // Set explicit mode
      expect(controller.setOperationalPolicyMode('OPEN_TAB_CEILING', 'WARNING_AUDIT')).toBe(true);
      expect(controller.getPolicyMode('OPEN_TAB_CEILING')).toBe('WARNING_AUDIT');
      expect(controller.setOperationalPolicyMode('NON_EXISTENT', 'DISABLED')).toBe(false);

      // Fail-closed protection: attempt to cycle or modify Tier 2 statutory guard must fail
      expect(() => controller.cycleOperationalPolicy('KBS_REPORTING')).toThrow(
        "Protected Statutory Compliance Guard 'KBS_REPORTING' is IMMUTABLE and cannot be modified.",
      );
      expect(() => controller.cycleOperationalPolicy('TKHK_ART_50')).toThrow(
        "Protected Statutory Compliance Guard 'TKHK_ART_50' is IMMUTABLE and cannot be modified.",
      );

      const overrideAttempt = controller.attemptModifyStatutoryGuard('TKHK_ART_50');
      expect(overrideAttempt.success).toBe(false);
      expect(overrideAttempt.reason).toBe('STATUTORY_TURKISH_LAW_IMMUTABLE');
      expect(overrideAttempt.legalCitation).toContain('6502 Md. 50');

      const unknownAttempt = controller.attemptModifyStatutoryGuard('NON_EXISTENT');
      expect(unknownAttempt.success).toBe(false);
      expect(unknownAttempt.reason).toBe('UNKNOWN_GUARD');
    });
  });

  // ==========================================================================
  // 5. Wave 58: Live State-Driven Workspaces for Departments 05–08
  // ==========================================================================
  describe('Wave 58: renderDept05To08Screen & renderLiveDept05To08OperationalSection Live State Hydration', () => {
    const customLiveState: Dept05To08LiveStateViewModel = {
      businessDate: '2026-11-16',
      liveStateRevision: 58,
      rooms: [
        {
          unitId: 'UNIT-VILLA-501',
          roomNumber: '501',
          unitType: 'Lock-Off Thermal Villa 4+1',
          role: 'PARENT',
          foOccupancyStatus: 'OCCUPIED',
          hkConditionStatus: 'INSPECTED',
          assignedReservationId: 'RES-WAVE58-501',
          currentGuestName: 'Prof. Dr. İlber Ortaylı',
          folioBalanceTry: '18450.00 TRY',
          attendantId: 'MAID-FATMA-58',
          effortCreditMultiplier: '2.5x Lock-Off Villa',
        },
        {
          unitId: 'UNIT-STD-502',
          roomNumber: '502',
          unitType: 'Standard Thermal Room',
          role: 'STANDALONE',
          foOccupancyStatus: 'VACANT',
          hkConditionStatus: 'DIRTY',
          assignedReservationId: 'RES-WAVE58-502',
          currentGuestName: 'Zeynep Bastık',
          folioBalanceTry: '4200.00 TRY',
          attendantId: 'MAID-AYSE-58',
          effortCreditMultiplier: '1.0x Standard Unit',
        },
      ],
      reservations: [
        {
          reservationId: 'RES-WAVE58-501',
          guestName: 'Prof. Dr. İlber Ortaylı',
          roomNumber: '501',
          assignedUnitId: 'UNIT-VILLA-501',
          status: 'CHECKED_IN',
          vipTier: 'VIP1_PRESIDENTIAL',
          specialTrace: 'Historical Archive Tour + Private Thermal Villa Butler',
          folioBalanceTry: '18450.00 TRY',
        },
        {
          reservationId: 'RES-WAVE58-502',
          guestName: 'Zeynep Bastık',
          roomNumber: '502',
          assignedUnitId: 'UNIT-STD-502',
          status: 'ARRIVING',
          vipTier: 'VIP2_CELEBRITY',
          specialTrace: 'Valet Custody VLT-58-99 + Acoustic Guitar Humidifier',
          folioBalanceTry: '4200.00 TRY',
        },
      ],
      folios: [
        {
          folioId: 'FOLIO-WAVE58-501',
          reservationId: 'RES-WAVE58-501',
          unitId: 'UNIT-VILLA-501',
          roomNumber: '501',
          guestName: 'Prof. Dr. İlber Ortaylı',
          balanceTryString: '18450.00 TRY',
          status: 'OPEN',
        },
        {
          folioId: 'FOLIO-WAVE58-502',
          reservationId: 'RES-WAVE58-502',
          unitId: 'UNIT-STD-502',
          roomNumber: '502',
          guestName: 'Zeynep Bastık',
          balanceTryString: '4200.00 TRY',
          status: 'OPEN',
        },
      ],
      hkTasks: [
        {
          taskId: 'HK-TASK-5801',
          unitId: 'UNIT-VILLA-501',
          roomNumber: '501',
          attendantId: 'MAID-FATMA-58',
          cleaningStage: 'CLEANING_IN_PROGRESS',
          effortCreditMultiplier: '2.5x Lock-Off Villa',
          isLockOffVilla: true,
        },
        {
          taskId: 'HK-TASK-5802',
          unitId: 'UNIT-STD-502',
          roomNumber: '502',
          attendantId: 'MAID-AYSE-58',
          cleaningStage: 'DIRTY',
          effortCreditMultiplier: '1.0x Standard Unit',
          isLockOffVilla: false,
        },
      ],
      cmmsWorkOrders: [
        {
          workOrderId: 'WO-WAVE58-901',
          unitId: 'UNIT-VILLA-501',
          poolId: 'GEOTHERMAL-LOOP-VILLA-SOUTH',
          issueType: 'LEGIONELLA_RETURN_LOOP_INTERLOCK',
          priority: 'P1_CRITICAL',
          slaStatus: 'THERMAL_FLUSH_ACTIVE',
          returnTempCelsius: 48.2,
          oooHoldApplied: true,
        },
        {
          workOrderId: 'WO-WAVE58-902',
          unitId: 'POOL-OLYMPIC-THERMAL-02',
          loopId: 'CHLORINE-DOSING-LOOP-02',
          issueType: 'ORP_REDOX_SENSOR_CALIBRATION',
          priority: 'P2_HIGH',
          slaStatus: 'SLA_WITHIN_15M',
          returnTempCelsius: 55.4,
          oooHoldApplied: false,
        },
      ],
    };

    it('renders Dept 05 live FO operations grid (dept05-live-fo-operations-grid) with rooms, reservations, folios, and action buttons', () => {
      const vnode = renderDept05To08Screen('PMS-03-OUT', customLiveState);
      expect(vnode).not.toBeNull();
      const html = renderToHtml(vnode!);

      expect(html).toContain('data-testid="dept05-live-fo-operations-grid"');
      expect(html).toContain('UNIT-VILLA-501');
      expect(html).toContain('OCCUPIED × INSPECTED');
      expect(html).toContain('RES-WAVE58-501');
      expect(html).toContain('Prof. Dr. İlber Ortaylı');
      expect(html).toContain('FOLIO-WAVE58-501');
      expect(html).toContain('18450.00 TRY');
      expect(html).toContain('Zeynep Bastık');
      expect(html).toContain('4200.00 TRY');

      // Action buttons
      expect(html).toContain('data-action="open-room-modal"');
      expect(html).toContain('Open Room / Check-In');
      expect(html).toContain('data-action="open-folio-split-modal"');
      expect(html).toContain('Post / Split Charge');
      expect(html).toContain('data-action="download-pdf-invoice"');
      expect(html).toContain('Download Folio PDF');

      const gridNode = queryByTestId(vnode!, 'dept05-live-fo-operations-grid');
      expect(gridNode).toBeDefined();
    });

    it('renders Dept 06 live concierge & VIP trace grid (dept06-live-concierge-grid) with guests, VIP tiers, traces, and profile modal button', () => {
      const vnode = renderDept05To08Screen('GX-01', customLiveState);
      expect(vnode).not.toBeNull();
      const html = renderToHtml(vnode!);

      expect(html).toContain('data-testid="dept06-live-concierge-grid"');
      expect(html).toContain('Prof. Dr. İlber Ortaylı');
      expect(html).toContain('VIP1_PRESIDENTIAL');
      expect(html).toContain('501 (UNIT-VILLA-501)');
      expect(html).toContain('Historical Archive Tour + Private Thermal Villa Butler');
      expect(html).toContain('Zeynep Bastık');
      expect(html).toContain('VIP2_CELEBRITY');
      expect(html).toContain('Valet Custody VLT-58-99 + Acoustic Guitar Humidifier');
      expect(html).toContain('data-action="open-guest-profile-modal"');
      expect(html).toContain('Update Guest Trace / Profile');

      const gridNode = queryByTestId(vnode!, 'dept06-live-concierge-grid');
      expect(gridNode).toBeDefined();
    });

    it('renders Dept 07 live housekeeping turnover grid (dept07-live-hk-turnover-grid) with HK stages, maid IDs, 1.0x vs 2.5x multipliers, and inspect action', () => {
      const vnode = renderDept05To08Screen('OPS-01', customLiveState);
      expect(vnode).not.toBeNull();
      const html = renderToHtml(vnode!);

      expect(html).toContain('data-testid="dept07-live-hk-turnover-grid"');
      expect(html).toContain('HK-TASK-5801');
      expect(html).toContain('HK-TASK-5802');
      expect(html).toContain('CLEANING_IN_PROGRESS');
      expect(html).toContain('DIRTY');
      expect(html).toContain('MAID-FATMA-58');
      expect(html).toContain('MAID-AYSE-58');
      expect(html).toContain('2.5x Lock-Off Villa');
      expect(html).toContain('1.0x Standard Unit');
      expect(html).toContain('Mark Room Inspected (Queue Ready)');

      const gridNode = queryByTestId(vnode!, 'dept07-live-hk-turnover-grid');
      expect(gridNode).toBeDefined();
    });

    it('renders Dept 08 live CMMS & geothermal interlock grid (dept08-live-cmms-engineering-grid) with work orders, loop IDs, priorities, SLA, and dispatch button', () => {
      const vnodeOps05 = renderDept05To08Screen('OPS-05', customLiveState);
      expect(vnodeOps05).not.toBeNull();
      const html = renderToHtml(vnodeOps05!);

      expect(html).toContain('data-testid="dept08-live-cmms-engineering-grid"');
      expect(html).toContain('WO-WAVE58-901');
      expect(html).toContain('WO-WAVE58-902');
      expect(html).toContain('UNIT-VILLA-501 / GEOTHERMAL-LOOP-VILLA-SOUTH');
      expect(html).toContain('POOL-OLYMPIC-THERMAL-02 / CHLORINE-DOSING-LOOP-02');
      expect(html).toContain('P1_CRITICAL');
      expect(html).toContain('P2_HIGH');
      expect(html).toContain('THERMAL_FLUSH_ACTIVE');
      expect(html).toContain('SLA_WITHIN_15M');
      expect(html).toContain('Dispatch Engineer / Clear Interlock');

      const gridNode = queryByTestId(vnodeOps05!, 'dept08-live-cmms-engineering-grid');
      expect(gridNode).toBeDefined();

      // Also verify ENG-01 alias and direct helper call
      const vnodeEng01 = renderDept05To08Screen('ENG-01', customLiveState);
      expect(vnodeEng01).not.toBeNull();
      expect(renderToHtml(vnodeEng01!)).toContain('data-testid="dept08-live-cmms-engineering-grid"');

      const directSection = renderLiveDept05To08OperationalSection('OPS-05-LEG', customLiveState);
      expect(renderToHtml(directSection)).toContain('WO-WAVE58-901');
    });
  });
});
