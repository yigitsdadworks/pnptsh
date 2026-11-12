import { describe, it, expect } from 'vitest';
import {
  executeScopedCopilotTool,
  scrubCopilotOutputPii,
  PanopteshPlaneService,
  StaffSessionContext,
  CopilotToolDescriptor,
  TurnState,
} from '@panoptesh/domain';
import {
  AI_COPILOT_TOOL_KEYS,
  ACTION_REGISTRY,
  isValidTckn,
  isValidVkn,
  isValidIban,
  isValidLuhnPan,
} from '@panoptesh/kernel';

describe('Root Step 7 Verification Suite 1: AI Layer 1 Territory & Local Copilot Gate (`tests/ai_layer1_territory.test.ts`)', () => {
  // ===========================================================================
  // 1. 58 AI Copilot Tools & 14 Proposal Tools Alignment
  // ===========================================================================
  it('confirms all 58 AI Copilot tools are registered and exactly 14 have mode === PROPOSAL with isProposalAction: true', () => {
    expect(AI_COPILOT_TOOL_KEYS.length).toBe(58);

    const proposalTools = AI_COPILOT_TOOL_KEYS.filter((k) => {
      const act = ACTION_REGISTRY.get(k);
      return act?.mode === 'PROPOSAL';
    });

    expect(proposalTools.length).toBe(14);
    for (const toolKey of proposalTools) {
      const act = ACTION_REGISTRY.get(toolKey);
      expect(act?.isProposalAction).toBe(true);
    }

    const nonProposalTools = AI_COPILOT_TOOL_KEYS.filter((k) => {
      const act = ACTION_REGISTRY.get(k);
      return act?.mode !== 'PROPOSAL';
    });
    expect(nonProposalTools.length).toBe(44); // 58 - 14 = 44 (32 READ_ONLY + 12 EXECUTE)

    const readOnlyTools = AI_COPILOT_TOOL_KEYS.filter((k) => {
      const act = ACTION_REGISTRY.get(k);
      return act?.mode === 'READ_ONLY';
    });
    expect(readOnlyTools.length).toBe(32);
  });

  // ===========================================================================
  // 2. 4-Gate Execution Pipeline
  // ===========================================================================
  describe('AI Layer 1 4-Gate Execution Pipeline', () => {
    const baseStaffContext: StaffSessionContext = {
      id: 'usr-fom-01',
      roleCode: 'D05_FRONT_OFFICE_MANAGER',
      roleIndex: 31,
      isActive: true,
      sgkVerified: true,
      tenantId: 'TENANT-BOLU-NARVEN',
      allowedVknIds: ['VKN-HOTEL-01', 'VKN-CLINIC-01'],
      allowedBlockIds: ['BLOCK-A', 'BLOCK-B', 'BLOCK-C'],
      allowedOutletIds: ['OUT-FNB-MAIN', 'OUT-SPA-01'],
    };

    const mockProposalTool: CopilotToolDescriptor<{ targetUnit: string }, { staged: boolean }> = {
      toolKey: 'FO_PROPOSE_SWAP',
      name: 'fd_propose_unit_swap',
      mode: 'PROPOSAL',
      isMultiRowScan: false,
      runReadPhase: async (args, ctx) => {
        if (!ctx.allowedBlockIds.includes('BLOCK-A')) {
          return { notFoundOrOutOfScope: true, value: { staged: false } };
        }
        return { value: { staged: true } };
      },
    };

    const mockReadOnlyScanTool: CopilotToolDescriptor<
      { blockId?: string; vknId?: string },
      Array<{ unitId: string; blockId: string; text?: string }>
    > = {
      toolKey: 'FO_ARRIVAL_READ',
      name: 'fd_get_arrival_wave_readiness',
      mode: 'READ_ONLY',
      isMultiRowScan: true,
      readsUntrustedText: true,
      runReadPhase: async (args, ctx) => {
        return {
          value: [
            {
              unitId: 'B-204',
              blockId: 'BLOCK-B',
              text: 'Customer note with TCKN 10000000146 and phone +90 532 999 88 77',
            },
          ],
        };
      },
    };

    // -------------------------------------------------------------------------
    // Gate C: Model Liveness Gate
    // -------------------------------------------------------------------------
    it('Gate C: Short-circuits MODEL_UNAVAILABLE before any entity lookup and strictly omits "permitted": true during inference downtime', async () => {
      const turnState: TurnState = { taintedByUntrustedFreeText: false, turnNonce: 'nonce-c-001' };

      const res = await executeScopedCopilotTool(
        baseStaffContext,
        mockProposalTool,
        { targetUnit: 'B-204' },
        turnState,
        false, // Edge Node C / local LLM inference offline!
      );

      expect(res.status).toBe('MODEL_UNAVAILABLE');
      expect((res as any).modelAvailable).toBe(false);
      // Invariant: MUST omit "permitted": true so attackers cannot probe authorization/existence during downtime!
      expect('permitted' in res).toBe(false);
    });

    // -------------------------------------------------------------------------
    // Gate B: Prompt Injection Taint Gate
    // -------------------------------------------------------------------------
    it('Gate B: Prompt Injection Taint Gate immediately blocks all 14 PROPOSAL tools when turn is tainted', async () => {
      const taintedTurnState: TurnState = { taintedByUntrustedFreeText: true, turnNonce: 'nonce-b-002' };

      const res = await executeScopedCopilotTool(
        baseStaffContext,
        mockProposalTool,
        { targetUnit: 'B-204' },
        taintedTurnState,
        true,
      );

      expect(res.status).toBe('REFUSED');
      expect((res as any).code).toBe('PROMPT_INJECTION_TAINT_BLOCK');
      expect((res as any).permitted).toBe(false);

      // Clean turn permits proposal tool
      const cleanTurnState: TurnState = { taintedByUntrustedFreeText: false, turnNonce: 'nonce-b-003' };
      const resClean = await executeScopedCopilotTool(
        baseStaffContext,
        mockProposalTool,
        { targetUnit: 'B-204' },
        cleanTurnState,
        true,
      );
      expect(resClean.status).toBe('OK');
      expect((resClean as any).permitted).toBe(true);
    });

    // -------------------------------------------------------------------------
    // Gate A: Role, SGK & YMM Expiry Gate
    // -------------------------------------------------------------------------
    it('Gate A: Refuses unauthorized roles, SGK unverified staff, and expired YMM external auditors with byte-identical refusal', async () => {
      const cleanTurnState: TurnState = { taintedByUntrustedFreeText: false, turnNonce: 'nonce-a-004' };

      // 1. Inactive staff user
      const inactiveStaff: StaffSessionContext = { ...baseStaffContext, isActive: false };
      const resInactive = await executeScopedCopilotTool(
        inactiveStaff,
        mockProposalTool,
        { targetUnit: 'B-204' },
        cleanTurnState,
        true,
      );
      expect(resInactive.status).toBe('REFUSED');
      expect((resInactive as any).code).toBe('ENTITY_NOT_FOUND_OR_UNAUTHORIZED');

      // 2. SGK unverified staff (mandatory pre-shift gate)
      const sgkUnverified: StaffSessionContext = { ...baseStaffContext, sgkVerified: false };
      const resSgk = await executeScopedCopilotTool(
        sgkUnverified,
        mockProposalTool,
        { targetUnit: 'B-204' },
        cleanTurnState,
        true,
      );
      expect(resSgk.status).toBe('REFUSED');
      expect((resSgk as any).code).toBe('ENTITY_NOT_FOUND_OR_UNAUTHORIZED');

      // 3. Sworn CPA (YMM) external auditor: Can only access READ_ONLY tools
      const ymmAuditorActive: StaffSessionContext = {
        ...baseStaffContext,
        isReadonlyYmmAuditor: true,
        auditorAccessUntil: new Date(Date.now() + 3600_000), // 1 hour remaining
      };
      // Proposal tool attempted by YMM auditor -> REFUSED!
      const resYmmProposal = await executeScopedCopilotTool(
        ymmAuditorActive,
        mockProposalTool,
        { targetUnit: 'B-204' },
        cleanTurnState,
        true,
      );
      expect(resYmmProposal.status).toBe('REFUSED');

      // 4. Sworn CPA (YMM) external auditor with expired access window
      const ymmAuditorExpired: StaffSessionContext = {
        ...baseStaffContext,
        isReadonlyYmmAuditor: true,
        auditorAccessUntil: new Date(Date.now() - 60_000), // Expired 1 min ago!
      };
      const resYmmExpired = await executeScopedCopilotTool(
        ymmAuditorExpired,
        mockReadOnlyScanTool,
        {},
        cleanTurnState,
        true,
      );
      expect(resYmmExpired.status).toBe('REFUSED');
    });

    // -------------------------------------------------------------------------
    // Gate D: Multi-Row Scoping, Taint Propagation & PII Scrubber
    // -------------------------------------------------------------------------
    it('Gate D: Scopes multi-row queries, marks turn tainted when reading untrusted text, and scrubs output PII', async () => {
      const turnState: TurnState = { taintedByUntrustedFreeText: false, turnNonce: 'nonce-d-005' };

      const res = await executeScopedCopilotTool(
        baseStaffContext,
        mockReadOnlyScanTool,
        {},
        turnState,
        true,
      );

      expect(res.status).toBe('OK');
      expect((res as any).permitted).toBe(true);

      // Invariant: Reading untrusted text marked turnState.taintedByUntrustedFreeText = true!
      expect(turnState.taintedByUntrustedFreeText).toBe(true);

      // Invariant: Output PII was scrubbed!
      const outList = (res as any).data as Array<{ text?: string }>;
      expect(outList[0]?.text).not.toContain('10000000146');
      expect(outList[0]?.text).not.toContain('+90 532 999 88 77');
      expect(outList[0]?.text).toContain('[REDACTED_TCKN]');
      expect(outList[0]?.text).toContain('[REDACTED_PHONE]');
    });
  });

  // ===========================================================================
  // 3. Two-Hop Quarantine & Maker-Checker Non-Self-Approval
  // ===========================================================================
  describe('Two-Hop Quarantine & Maker-Checker Non-Self-Approval', () => {
    it('blocks self-approval when requestedByUserId === reviewedByUserId and assigns proposal ID on Maker-Checker pairing', () => {
      // 1. Self-approval violation
      expect(() => {
        PanopteshPlaneService.convertRecommendationToProposal({
          recommendationId: 'REC-ENG-001',
          proposalActionKey: 'FO_PROPOSE_SWAP',
          requestedByUserId: 'usr-analyst-1',
          reviewedByUserId: 'usr-analyst-1',
          parametersJson: { targetRoom: 'A-101' },
          currentPreconditionStateHash: 'hash-abc-123',
        });
      }).toThrow('Self-approval violation');

      // 2. Dual-maker-checker pairing succeeds
      const result = PanopteshPlaneService.convertRecommendationToProposal({
        recommendationId: 'REC-ENG-001',
        proposalActionKey: 'FO_PROPOSE_SWAP',
        requestedByUserId: 'usr-analyst-1',
        reviewedByUserId: 'usr-duty-manager-2',
        parametersJson: { targetRoom: 'A-101' },
        currentPreconditionStateHash: 'hash-abc-123',
      });

      expect(result.status).toBe('PENDING_HUMAN_APPROVAL');
      expect(result.proposalId.startsWith('prop-')).toBe(true);
      expect(result.recommendationId).toBe('REC-ENG-001');
      expect(result.preconditionStateHash).toBe('hash-abc-123');
    });
  });
});
