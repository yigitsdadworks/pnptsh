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
  DEFAULT_GEOTHERMAL_TELEMETRY,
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
} from '../index.js';

export { Fragment, type VNode, type FC };

describe('Wave 11: CMMS Engineering, Laundry, Security & Policy Governance Screens', () => {
  // ==========================================================================
  // 1. CmmsAndUtilityPlantScreen (ENG-01..08)
  // ==========================================================================
  describe('ENG-01..08 CmmsAndUtilityPlantScreen', () => {
    it('renders CMMS work order board, bidirectional OOO room-lock interlock, and legionella telemetry', () => {
      const tree = <CmmsAndUtilityPlantScreen />;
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
      expect(DEFAULT_GEOTHERMAL_TELEMETRY.targetDisinfectionTemp).toBe('65.0°C');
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

      expect(controller.isAutoFlushActive()).toBe(true);
      const flushResult = controller.triggerAutoFlush();
      expect(flushResult.status).toBe('AUTO_FLUSH_TRIGGERED');
      expect(flushResult.loopTemp).toBe('48.6°C');
      expect(flushResult.targetTemp).toBe('65.0°C');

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
});
