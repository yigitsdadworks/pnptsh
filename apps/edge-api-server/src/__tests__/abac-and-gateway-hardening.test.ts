import { describe, it, expect, beforeEach } from 'vitest';
import {
  can,
  ActorContext,
} from '@panoptesh/kernel';
import {
  DomainRouterEngine,
  IdempotencyStore,
  PartitionedAuditTrailLedger,
  EdgeRpcRequest,
  EdgeHttpRpcGateway,
  signActorSessionHeader,
  verifyActorSessionSignature,
  PersistentRouterBridge,
  PersistentEdgeStateStore,
} from '../index.js';

describe('Plan 01 (Wave 26): Kernel ABAC Fail-Closed & Edge Gateway Security Hardening (REM-02)', () => {
  // ===========================================================================
  // Test 1: Fail-Closed Kernel ABAC Scope Checks
  // ===========================================================================
  describe('1. Fail-Closed Scope Checks in action-registry can()', () => {
    const baseActor: ActorContext = {
      id: 'actor-rec-1',
      roleCode: 'D05_RECEPTIONIST',
      roleIndex: 35,
      isActive: true,
      sgkVerified: true,
      allowedVknIds: [],
    };

    it('rejects allowedVknIds: [] when context.vknId is supplied with DENIED_VKN_SCOPE_MISMATCH', () => {
      const actorZeroVkn: ActorContext = {
        ...baseActor,
        allowedVknIds: [],
      };

      const res = can(actorZeroVkn, 'FO_ARRIVAL_READ', { vknId: '9990001111' });
      expect(res.allowed).toBe(false);
      expect(res.reason).toBe('DENIED_VKN_SCOPE_MISMATCH');
    });

    it('allows when actor has explicit matching VKN or wildcard (*)', () => {
      const actorWithVkn: ActorContext = {
        ...baseActor,
        allowedVknIds: ['9990001111', '9990002222'],
      };
      expect(can(actorWithVkn, 'FO_ARRIVAL_READ', { vknId: '9990001111' }).allowed).toBe(true);

      const actorWildcard: ActorContext = {
        ...baseActor,
        allowedVknIds: ['*'],
      };
      expect(can(actorWildcard, 'FO_ARRIVAL_READ', { vknId: '9990003333' }).allowed).toBe(true);
    });

    it('rejects allowedBlockIds: [] when context.blockId is supplied with DENIED_BLOCK_SCOPE_MISMATCH', () => {
      const actorZeroBlock: ActorContext = {
        ...baseActor,
        allowedVknIds: ['9990001111'],
        allowedBlockIds: [],
      };

      const res = can(actorZeroBlock, 'FO_ARRIVAL_READ', {
        vknId: '9990001111',
        blockId: 'BLOCK-A1',
      });
      expect(res.allowed).toBe(false);
      expect(res.reason).toBe('DENIED_BLOCK_SCOPE_MISMATCH');
    });

    it('allows all blocks when allowedBlockIds is undefined/omitted or wildcard (*)', () => {
      const actorUnrestrictedBlocks: ActorContext = {
        ...baseActor,
        allowedVknIds: ['9990001111'],
      };
      expect(
        can(actorUnrestrictedBlocks, 'FO_ARRIVAL_READ', {
          vknId: '9990001111',
          blockId: 'BLOCK-B2',
        }).allowed,
      ).toBe(true);

      const actorWildcardBlock: ActorContext = {
        ...baseActor,
        allowedVknIds: ['9990001111'],
        allowedBlockIds: ['*'],
      };
      expect(
        can(actorWildcardBlock, 'FO_ARRIVAL_READ', {
          vknId: '9990001111',
          blockId: 'BLOCK-B2',
        }).allowed,
      ).toBe(true);
    });

    it('rejects allowedOutletIds: [] when context.outletId is supplied with DENIED_OUTLET_SCOPE_MISMATCH', () => {
      const actorZeroOutlet: ActorContext = {
        ...baseActor,
        allowedVknIds: ['9990001111'],
        allowedOutletIds: [],
      };

      const res = can(actorZeroOutlet, 'FO_ARRIVAL_READ', {
        vknId: '9990001111',
        outletId: 'OUTLET-LOBBY-BAR',
      });
      expect(res.allowed).toBe(false);
      expect(res.reason).toBe('DENIED_OUTLET_SCOPE_MISMATCH');
    });
  });

  // ===========================================================================
  // Test 2: Anti-Spoofing of permissionKey in DomainRouterEngine
  // ===========================================================================
  describe('2. Anti-Spoofing of caller-supplied permissionKey in DomainRouterEngine', () => {
    let engine: DomainRouterEngine;

    beforeEach(() => {
      engine = new DomainRouterEngine(new IdempotencyStore(), new PartitionedAuditTrailLedger());
    });

    it('blocks spoofing a benign request.permissionKey on a restricted mutation procedure', async () => {
      const actor: ActorContext = {
        id: 'actor-rec-1',
        roleCode: 'D05_RECEPTIONIST',
        roleIndex: 35,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['9990001111'],
      };

      // Attacker attempts to call executeFrontDeskCheckIn (requires FO_CHECKIN_EXECUTE)
      // but supplies permissionKey: 'FO_ARRIVAL_READ' (which receptionist possesses)
      const spoofedRequest: EdgeRpcRequest = {
        router: 'frontDeskCheckIn',
        procedure: 'executeFrontDeskCheckIn',
        callType: 'MUTATION',
        idempotencyKey: `idem-spoof-${Date.now()}`,
        actor,
        permissionKey: 'FO_ARRIVAL_READ', // SPOOFED benign key!
        scopeContext: { vknId: '9990001111' },
        input: { reservationId: 'RES-SPOOF-01' },
      };

      const res = await engine.dispatch(spoofedRequest);
      expect(res.success).toBe(false);
      expect(res.error).toBe('DENIED_PERMISSION_KEY_SPOOFING_ATTEMPT');
      expect(res.message).toContain('caller-supplied permissionKey does not match canonical');
    });

    it('allows dispatch when request.permissionKey matches canonical permissionKey or is omitted', async () => {
      const authorizedGm: ActorContext = {
        id: 'actor-gm-1',
        roleCode: 'D01_GENERAL_MANAGER',
        roleIndex: 2,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['9990001111'],
      };

      // Matching permissionKey
      const matchRequest: EdgeRpcRequest = {
        router: 'frontDeskCheckIn',
        procedure: 'executeFrontDeskCheckIn',
        callType: 'MUTATION',
        idempotencyKey: `idem-match-${Date.now()}`,
        actor: authorizedGm,
        permissionKey: 'FO_CHECKIN_EXECUTE',
        scopeContext: { vknId: '9990001111' },
        input: { reservationId: 'RES-LEGIT-01', guestName: 'Test Guest', tcknOrPassport: '24681357994' },
      };

      const resMatch = await engine.dispatch(matchRequest);
      expect(resMatch.success).toBe(true);
      expect(resMatch.procedure).toBe('executeFrontDeskCheckIn');

      // Omitted permissionKey (automatically resolved)
      const omittedRequest: EdgeRpcRequest = {
        router: 'frontDeskCheckIn',
        procedure: 'executeFrontDeskCheckIn',
        callType: 'MUTATION',
        idempotencyKey: `idem-omit-${Date.now()}`,
        actor: authorizedGm,
        scopeContext: { vknId: '9990001111' },
        input: { reservationId: 'RES-LEGIT-02', guestName: 'Test Guest 2', tcknOrPassport: '24681357994' },
      };

      const resOmit = await engine.dispatch(omittedRequest);
      expect(resOmit.success).toBe(true);
    });
  });

  // ===========================================================================
  // Test 3: Cross-Tenant Idempotency & Zero Side-Effects on Cached Retries
  // ===========================================================================
  describe('3. Cross-Tenant IdempotencyStore Scoping & PersistentRouterBridge Side-Effect Elimination', () => {
    it('isolates idempotency cache keys across tenants even with identical idempotencyKey', () => {
      const store = new IdempotencyStore();
      const sharedIdempotencyKey = 'shared-idem-batch-101';

      const resTenantA = {
        success: true,
        rpcId: 'rpc_tenant_A',
        router: 'folioBilling',
        procedure: 'postFolioCharge',
        callType: 'MUTATION',
        data: { tenant: 'TENANT-ALPHA', amount: 1500 },
      } as any;

      const resTenantB = {
        success: true,
        rpcId: 'rpc_tenant_B',
        router: 'folioBilling',
        procedure: 'postFolioCharge',
        callType: 'MUTATION',
        data: { tenant: 'TENANT-BETA', amount: 9900 },
      } as any;

      store.set(sharedIdempotencyKey, resTenantA, {
        tenantId: 'TENANT-ALPHA',
        actorId: 'user-1',
        router: 'folioBilling',
        procedure: 'postFolioCharge',
      });

      store.set(sharedIdempotencyKey, resTenantB, {
        tenantId: 'TENANT-BETA',
        actorId: 'user-1',
        router: 'folioBilling',
        procedure: 'postFolioCharge',
      });

      const cachedA = store.get(sharedIdempotencyKey, {
        tenantId: 'TENANT-ALPHA',
        actorId: 'user-1',
        router: 'folioBilling',
        procedure: 'postFolioCharge',
      });
      const cachedB = store.get(sharedIdempotencyKey, {
        tenantId: 'TENANT-BETA',
        actorId: 'user-1',
        router: 'folioBilling',
        procedure: 'postFolioCharge',
      });

      expect(cachedA).toBeDefined();
      expect(cachedA?.rpcId).toBe('rpc_tenant_A');
      expect((cachedA?.data as any).tenant).toBe('TENANT-ALPHA');

      expect(cachedB).toBeDefined();
      expect(cachedB?.rpcId).toBe('rpc_tenant_B');
      expect((cachedB?.data as any).tenant).toBe('TENANT-BETA');
    });

    it('produces 0 duplicate GL journal entries and 0 duplicate outbox items on idempotent mutation retries', async () => {
      const stateStore = new PersistentEdgeStateStore();
      const idempotencyStore = new IdempotencyStore();
      const auditLedger = new PartitionedAuditTrailLedger();
      const bridge = new PersistentRouterBridge(stateStore, idempotencyStore, auditLedger);

      const gmActor: ActorContext = {
        id: 'actor-gm-pers-01',
        roleCode: 'D01_GENERAL_MANAGER',
        roleIndex: 2,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['9990001111', '*'],
      };

      const tenantId = 'TENANT-NARVEN-HOTEL';
      const retryIdempotencyKey = `idem-retry-gl-${Date.now()}`;

      // 1. First execution
      const res1 = await bridge.dispatchMutation({
        tenantId,
        router: 'folioBilling',
        procedure: 'postFolioCharge',
        actor: gmActor,
        idempotencyKey: retryIdempotencyKey,
        sellerVknId: '9990001111',
        scopeContext: { vknId: '9990001111' },
        input: { amountTry: 4500, folioId: 'FOLIO-101' },
      });

      expect(res1.success).toBe(true);
      expect(res1.fromCache).toBe(false);
      expect(res1.persistenceMeta?.persisted).toBe(true);

      const initialJournalCount = stateStore.getMutationJournal(tenantId).length;
      const initialOutboxCount = stateStore.getOutboxItems(tenantId).length;
      expect(initialJournalCount).toBe(1);

      // 2. Retry execution with the same idempotency key (e.g. network timeout retry)
      const res2 = await bridge.dispatchMutation({
        tenantId,
        router: 'folioBilling',
        procedure: 'postFolioCharge',
        actor: gmActor,
        idempotencyKey: retryIdempotencyKey,
        sellerVknId: '9990001111',
        scopeContext: { vknId: '9990001111' },
        input: { amountTry: 4500, folioId: 'FOLIO-101' },
      });

      expect(res2.success).toBe(true);
      expect(res2.fromCache).toBe(true);

      // Verify ZERO duplicate entries were created in mutation journal or outbox queue!
      const finalJournalCount = stateStore.getMutationJournal(tenantId).length;
      const finalOutboxCount = stateStore.getOutboxItems(tenantId).length;

      expect(finalJournalCount).toBe(initialJournalCount);
      expect(finalOutboxCount).toBe(initialOutboxCount);
    });
  });

  // ===========================================================================
  // Test 4: Gateway Authentication, Signature Verification & Maker-Checker Dual Control
  // ===========================================================================
  describe('4. EdgeHttpRpcGateway Auth Hardening & Maker-Checker Lifecycle', () => {
    const testSecret = 'panoptes-hardening-hmac-secret-xyz';
    let gateway: EdgeHttpRpcGateway;

    const activeActor: ActorContext = {
      id: 'actor-maker-101',
      roleCode: 'D01_GENERAL_MANAGER',
      roleIndex: 2,
      isActive: true,
      sgkVerified: true,
      allowedVknIds: ['9990001111'],
      singleActorLimitTry: 50000, // 50,000 TRY limit triggers maker-checker on higher amounts
    };

    beforeEach(() => {
      gateway = new EdgeHttpRpcGateway({
        sessionHmacSecret: testSecret,
      });
    });

    const signedHeadersFor = (actor: ActorContext): Record<string, string> => {
      const payload = JSON.stringify(actor, (_k, v) => (typeof v === 'bigint' ? v.toString() : v));
      return {
        'x-actor-context': payload,
        'x-actor-signature': signActorSessionHeader(payload, testSecret),
      };
    };

    it('rejects unauthenticated requests unconditionally with 401 UNAUTHORIZED', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/trpc/pmsTapeChart.getTapeChartGrid',
        headers: {},
      });

      expect(res.status).toBe(401);
      const body = res.body as Record<string, unknown>;
      expect(body.error).toBe('UNAUTHORIZED');
    });

    it('rejects tampered x-actor-signature with 401 INVALID_ACTOR_SIGNATURE', async () => {
      const rawActorJson = JSON.stringify(activeActor);
      const invalidSignature = 'deadbeef'.repeat(8);

      const res = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/trpc/pmsTapeChart.getTapeChartGrid',
        headers: {
          'x-actor-context': rawActorJson,
          'x-actor-signature': invalidSignature,
        },
      });

      expect(res.status).toBe(401);
      const body = res.body as Record<string, unknown>;
      expect(body.error).toBe('INVALID_ACTOR_SIGNATURE');
    });

    it('authenticates successfully when signed header HMAC signature is valid', async () => {
      const rawActorJson = JSON.stringify(activeActor);
      const validSignature = signActorSessionHeader(rawActorJson, testSecret);
      expect(verifyActorSessionSignature(rawActorJson, validSignature, testSecret)).toBe(true);

      const res = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/trpc/pmsTapeChart.getTapeChartGrid',
        headers: {
          'x-actor-context': rawActorJson,
          'x-actor-signature': validSignature,
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.success).toBe(true);
    });

    it('blocks inactive or unverified-SGK actors on /reports, /documents, /sagas, and /workflows with 403', async () => {
      const inactiveActor: ActorContext = {
        ...activeActor,
        isActive: false,
      };

      const unverifiedSgkActor: ActorContext = {
        ...activeActor,
        sgkVerified: false,
      };

      // 1. Report endpoint blocked
      const reportRes = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/reports/SUMMARY',
        headers: signedHeadersFor(inactiveActor),
      });
      expect(reportRes.status).toBe(403);
      expect((reportRes.body as any).error).toBe('DENIED_INACTIVE_ACTOR');

      // 2. Document endpoint blocked
      const docRes = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/documents/devremulk-notary-pack',
        headers: signedHeadersFor(unverifiedSgkActor),
        body: {},
      });
      expect(docRes.status).toBe(403);
      expect((docRes.body as any).error).toBe('DENIED_SGK_NOT_VERIFIED');

      // 3. Saga endpoint blocked
      const sagaRes = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/sagas/gmp3-fiscal-split',
        headers: signedHeadersFor(unverifiedSgkActor),
        body: {},
      });
      expect(sagaRes.status).toBe(403);
      expect((sagaRes.body as any).error).toBe('DENIED_SGK_NOT_VERIFIED');

      // 4. Workflow endpoint blocked
      const workflowRes = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/express-checkin',
        headers: signedHeadersFor(inactiveActor),
        body: {},
      });
      expect(workflowRes.status).toBe(403);
      expect((workflowRes.body as any).error).toBe('DENIED_INACTIVE_ACTOR');
    });

    it('persists and approves 202_PROPOSAL_STAGED Maker-Checker proposals, strictly rejecting self-approval', async () => {
      // 1. Propose high-impact mutation triggering Maker-Checker
      const highImpactAmount = 150000; // Exceeds activeActor.singleActorLimitTry (50,000 TRY)
      const stageRes = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/trpc/frontDeskCheckIn.executeFrontDeskCheckIn',
        headers: {
          'x-idempotency-key': `idem-mc-stage-${Date.now()}`,
          ...signedHeadersFor(activeActor),
          'x-scope-context': JSON.stringify({
            financialImpactTry: highImpactAmount,
            vknId: '9990001111',
          }),
        },
        body: {
          input: {
            reservationId: 'RES-HIGH-VAL-101',
            guestName: 'Kerem Demir',
            tcknOrPassport: '24681357994',
          },
        },
      });

      expect(stageRes.status).toBe(202);
      expect(stageRes.headers['x-maker-checker-staged']).toBe('true');
      const stageBody = stageRes.body as Record<string, unknown>;
      expect(stageBody.status).toBe('202_PROPOSAL_STAGED');
      const proposalId = String(stageBody.proposalId);
      expect(proposalId).toBeDefined();

      // Verify proposal is persisted in gateway instance map
      expect(gateway.stagedMakerCheckerProposals.has(proposalId)).toBe(true);

      // Verify GET /workflows/maker-checker/proposals exposes it
      const listRes = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/workflows/maker-checker/proposals',
        headers: signedHeadersFor(activeActor),
      });
      expect(listRes.status).toBe(200);
      const listBody = listRes.body as Record<string, unknown>;
      expect(Array.isArray(listBody.proposals)).toBe(true);
      const found = (listBody.proposals as any[]).find((p) => p.proposalId === proposalId);
      expect(found).toBeDefined();
      expect(found.status).toBe('STAGED');

      // 2. Reject self-approval: Proposer attempts to approve their own proposal!
      const selfApproveRes = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/maker-checker/approve',
        headers: signedHeadersFor(activeActor),
        body: {
          proposalId,
          approverActor: activeActor, // SAME ACTOR!
        },
      });

      expect(selfApproveRes.status).toBe(403);
      const selfBody = selfApproveRes.body as Record<string, unknown>;
      expect(selfBody.error).toBe('DENIED_MAKER_CHECKER_SELF_APPROVAL');

      // 2b. Reject spoofed body.approverActor when authenticated caller differs without PIN/signature!
      const spoofedApproverRes = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/maker-checker/approve',
        headers: signedHeadersFor(activeActor),
        body: {
          proposalId,
          approverActor: {
            id: 'actor-spoofed-gm',
            roleCode: 'D01_GENERAL_MANAGER',
            roleIndex: 2,
            isActive: true,
            sgkVerified: true,
            allowedVknIds: ['9990001111', '*'],
            singleActorLimitTry: 1000000,
          },
        },
      });
      expect(spoofedApproverRes.status).toBe(403);
      expect((spoofedApproverRes.body as Record<string, unknown>).error).toBe(
        'CLIENT_APPROVER_OVERRIDE_FORBIDDEN',
      );

      // 3. Dual Authorization: A distinct authorized Checker approves the proposal
      const distinctCheckerActor: ActorContext = {
        id: 'actor-checker-board-member',
        roleCode: 'D01_GENERAL_MANAGER',
        roleIndex: 2,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['9990001111', '*'],
        singleActorLimitTry: 1000000,
      };

      const approveRes = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/maker-checker/approve',
        headers: signedHeadersFor(distinctCheckerActor),
        body: {
          proposalId,
          approverActor: distinctCheckerActor,
        },
      });

      expect(approveRes.status).toBe(200);
      const approveBody = approveRes.body as Record<string, unknown>;
      expect(approveBody.status).toBe('APPROVED_AND_EXECUTED');
      expect(approveBody.proposalId).toBe(proposalId);

      // Staged proposal state updated to APPROVED_AND_EXECUTED
      const updatedProposal = gateway.stagedMakerCheckerProposals.get(proposalId);
      expect(updatedProposal?.status).toBe('APPROVED_AND_EXECUTED');
      expect(updatedProposal?.approvedByActorId).toBe(distinctCheckerActor.id);
    });

    it('rejects unsigned x-actor-context, raw x-panoptesh-actor-id (even known GM), and unsigned body.actor unconditionally with 401', async () => {
      const strictGateway = new EdgeHttpRpcGateway({
        sessionHmacSecret: testSecret,
      });

      const missingSigRes = await strictGateway.handleRpcRequest({
        method: 'GET',
        path: '/trpc/pmsTapeChart.getTapeChartGrid',
        headers: {
          'x-actor-context': JSON.stringify(activeActor),
        },
      });
      expect(missingSigRes.status).toBe(401);
      expect((missingSigRes.body as Record<string, unknown>).error).toBe(
        'MISSING_ACTOR_SIGNATURE',
      );

      // Unknown actor ID header fails closed (401)
      const unknownStrictRes = await strictGateway.handleRpcRequest({
        method: 'GET',
        path: '/trpc/pmsTapeChart.getTapeChartGrid',
        headers: {
          'x-panoptesh-actor-id': 'UNKNOWN-HACKER-77',
        },
      });
      expect(unknownStrictRes.status).toBe(401);
      expect((unknownStrictRes.body as Record<string, unknown>).error).toBe('UNAUTHORIZED');

      // Known privileged staff actor ID header WITHOUT cookie or HMAC signature MUST ALSO return 401
      const knownActorHeaderRes = await strictGateway.handleRpcRequest({
        method: 'GET',
        path: '/trpc/pmsTapeChart.getTapeChartGrid',
        headers: {
          'x-panoptesh-actor-id': 'ACTOR-GM-PORTAL-01',
        },
      });
      expect(knownActorHeaderRes.status).toBe(401);
      expect((knownActorHeaderRes.body as Record<string, unknown>).error).toBe('UNAUTHORIZED');

      // Unsigned body.actor claim WITHOUT cookie or HMAC signature MUST ALSO return 401
      const bodyActorSpoofRes = await strictGateway.handleRpcRequest({
        method: 'POST',
        path: '/trpc/pmsTapeChart.getTapeChartGrid',
        headers: {},
        body: {
          actor: activeActor,
        },
      });
      expect(bodyActorSpoofRes.status).toBe(401);
      expect((bodyActorSpoofRes.body as Record<string, unknown>).error).toBe('UNAUTHORIZED');

      // Direct resolveActor() fails closed on unauthenticated requests
      const resolvedSpoof = gateway.resolveActor({
        method: 'GET',
        path: '/trpc/pmsTapeChart.getTapeChartGrid',
        headers: {
          'x-panoptesh-actor-id': 'ACTOR-GM-PORTAL-01',
        },
      });
      expect(resolvedSpoof.actor).toBeUndefined();
      expect(resolvedSpoof.errorResponse?.status).toBe(401);
    });

    it('enforces 100% handler-to-permission parity and blocks Sworn CPA (YMM) read-only auditors from all extended mutation RPCs', async () => {
      const { DOMAIN_ROUTER_HANDLERS } = await import('../routers/domain-router-handlers.js');
      const { resolveRegisteredProcedureDef } = await import('../routers/domain-routers.js');
      const { ACTION_REGISTRY } = await import('@panoptesh/kernel');

      // 1. Every live handler in DOMAIN_ROUTER_HANDLERS MUST resolve to an explicit registered ProcedureDefinition
      for (const [routerKey, handlers] of Object.entries(DOMAIN_ROUTER_HANDLERS)) {
        for (const procName of Object.keys(handlers)) {
          const def = resolveRegisteredProcedureDef(routerKey as any, procName);
          expect(def, `Missing ProcedureDefinition for ${routerKey}.${procName}`).toBeDefined();
          const permKey = def!.permissionKey ?? def!.defaultPermissionKey;
          const actionDef = ACTION_REGISTRY.get(permKey);
          expect(actionDef, `Missing ACTION_REGISTRY entry for ${permKey}`).toBeDefined();
          if (def!.callType === 'MUTATION') {
            expect(
              actionDef!.mode,
              `Mutation ${routerKey}.${procName} downgraded to READ_ONLY (${permKey})`,
            ).not.toBe('READ_ONLY');
          }
        }
      }

      // 2. A Sworn CPA (YMM) read-only auditor MUST receive 403 DENIED_YMM_READ_ONLY_VIOLATION
      //    on all 10 previously downgraded mutation RPCs!
      const ymmAuditor: ActorContext = {
        id: 'actor-ymm-auditor-999',
        roleCode: 'D01_GENERAL_MANAGER',
        roleIndex: 2,
        isActive: true,
        sgkVerified: true,
        isReadonlyYmmAuditor: true,
        auditorAccessUntil: new Date(Date.now() + 86_400_000).toISOString(),
        allowedVknIds: ['9990001111'],
      };
      const downgradedProcs = [
        'rmsRateGrid.upsertCancellationPolicy',
        'hkEffortCredit.logLoanItemCustody',
        'cmmsAndLegionella.recordLegionellaLog',
        'pmsTapeChart.moveOrResizeTapeChartReservation',
        'folioBilling.splitTransferFolioLine',
        'wmsFefoAndButchery.depleteFefoLot',
        'reservationCrs.syncIysConsentLedger',
        'b2bTourOperator.verifyAgencyProformaFiyatKontrol',
        'timeshareTourCark.issueOpcTourGiftVoucher',
        'hoaAidatAndAssembly.castGeneralAssemblyArsaPayiVote',
        'securityGateAnprMuster.assignSafeDepositBox',
      ];
      for (const pathKey of downgradedProcs) {
        const res = await gateway.handleRpcRequest({
          method: 'POST',
          path: `/trpc/${pathKey}`,
          headers: {
            ...signedHeadersFor(ymmAuditor),
            'x-idempotency-key': `ymm-deny-${pathKey}`,
          },
          body: { input: {} },
        });
        expect(res.status, `YMM auditor was NOT blocked on ${pathKey}`).toBe(403);
        const bodyObj = res.body as Record<string, unknown>;
        expect(bodyObj.error ?? bodyObj.reason).toBe('DENIED_YMM_READ_ONLY_VIOLATION');
      }

      // 3. Unregistered procedure MUST fail closed with 404 UNREGISTERED_PROCEDURE
      const unregRes = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/trpc/pmsTapeChart.nonExistentBackdoorMutation',
        headers: signedHeadersFor(activeActor),
        body: { input: {} },
      });
      expect(unregRes.status).toBe(404);
      expect((unregRes.body as Record<string, unknown>).error).toBe('UNREGISTERED_PROCEDURE');
    });

    it('blocks Sworn CPA (YMM) read-only auditors and unverified-SGK actors across all 8 parallel REST/Workflow/Saga dispatchers and prevents authorizeProcedure() permissionKey spoofing', async () => {
      const { authorizeProcedure } = await import('../routers/domain-routers.js');
      const ymmAuditor: ActorContext = {
        id: 'actor-ymm-rest-999',
        roleCode: 'D01_GENERAL_MANAGER',
        roleIndex: 2,
        isActive: true,
        sgkVerified: true,
        isReadonlyYmmAuditor: true,
        auditorAccessUntil: new Date(Date.now() + 86_400_000).toISOString(),
        allowedVknIds: ['9990001111'],
      };
      const unverifiedSgkActor: ActorContext = {
        ...activeActor,
        id: 'actor-unverified-sgk-01',
        sgkVerified: false,
      };

      const mutatingRestRoutes = [
        '/api/pms/folio-split-transfer',
        '/api/pms/folio-void-rebate',
        '/api/pms/night-audit-action',
        '/api/hardware/gmp3-settle-check',
        '/api/hardware/kale-encode-and-tap',
        '/api/outbox/enqueue',
        '/api/godview/action',
        '/api/offline/toggle-partition',
        '/api/simulation/seed-narven-resort',
        '/sagas/gmp3-fiscal-split',
        '/workflows/maker-checker/approve',
      ];

      for (const routePath of mutatingRestRoutes) {
        const ymmRes = await gateway.handleRpcRequest({
          method: 'POST',
          path: routePath,
          headers: signedHeadersFor(ymmAuditor),
          body: { tenantId: 'default-tenant', sellerVknId: '9990001111' },
        });
        expect(ymmRes.status, `YMM auditor was NOT blocked on ${routePath}`).toBe(403);
        expect((ymmRes.body as Record<string, unknown>).error).toBe('DENIED_YMM_READ_ONLY_VIOLATION');
      }

      const sgkRes = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/api/pms/folio-split-transfer',
        headers: signedHeadersFor(unverifiedSgkActor),
        body: { tenantId: 'default-tenant' },
      });
      expect(sgkRes.status).toBe(403);
      expect((sgkRes.body as Record<string, unknown>).error).toBe('DENIED_SGK_NOT_VERIFIED');

      // authorizeProcedure() MUST reject permissionKey spoofing on extended & core procedures
      const spoofedExt = authorizeProcedure({
        router: 'rmsRateGrid',
        procedure: 'upsertCancellationPolicy',
        callType: 'MUTATION',
        actor: activeActor,
        permissionKey: 'FO_ARRIVAL_READ',
        input: {},
      });
      expect(spoofedExt.allowed).toBe(false);
      expect(spoofedExt.reason).toBe('DENIED_PERMISSION_KEY_SPOOFING_ATTEMPT');

      const unregAuth = authorizeProcedure({
        router: 'pmsTapeChart',
        procedure: 'nonExistentBackdoorProc',
        callType: 'MUTATION',
        actor: activeActor,
        input: {},
      });
      expect(unregAuth.allowed).toBe(false);
      expect(unregAuth.reason).toBe('UNREGISTERED_PROCEDURE');
    });
  });
});
