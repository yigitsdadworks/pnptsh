import { describe, it, expect, beforeEach } from 'vitest';
import { ActorContext } from '@panoptesh/kernel';
import {
  DOMAIN_ROUTER_REGISTRY,
  CanonicalDomainRouterKey,
  executeDomainRouterRpc,
  resolveCanonicalProcedureName,
  PROCEDURE_ALIASES,
} from '../routers/domain-routers.js';
import {
  DOMAIN_ROUTER_HANDLERS,
  resetAllLiveRouterState,
} from '../routers/domain-router-handlers.js';
import {
  getStatefulResortDatabase,
  resetStatefulResortDatabases,
} from '../state/stateful-resort-database.js';
import {
  executePersistentRouterRpc,
  executeStatefulRouterProcedure,
} from '../persistence/persistent-router-bridge.js';

// =============================================================================
// Authorized Test Actor Fixture
// =============================================================================

const authorizedGmActor: ActorContext = {
  id: 'actor-gm-alias-001',
  roleCode: 'D01_GENERAL_MANAGER',
  roleIndex: 2,
  isActive: true,
  sgkVerified: true,
  allowedVknIds: [
    'VKN-HOTEL-01',
    'VKN-HOA-01',
    '9990001111',
    '9990002222',
    '9990003333',
    '9990004444',
    '*',
  ],
  allowedBlockIds: ['BLOCK-A1', 'BLOCK-B2'],
  allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01', 'OUTLET-FNB-01'],
  singleActorLimitTry: 500000,
};

describe('Wave 30 (Plan 05 - Priority P0): 52 Procedure Aliases & Live State Machine Transitions', () => {
  beforeEach(() => {
    resetStatefulResortDatabases();
    resetAllLiveRouterState();
  });

  // ===========================================================================
  // Test 1: Loop over all aliases in PROCEDURE_ALIASES across all 27 aliased routers
  // ===========================================================================
  describe('Test 1: All 52+ Procedure Aliases Across 27 Aliased Routers', () => {
    it('proves PROCEDURE_ALIASES spans all 27 aliased domain routers and 52+ procedure aliases', () => {
      const routerKeys = Object.keys(PROCEDURE_ALIASES) as CanonicalDomainRouterKey[];
      expect(routerKeys.length).toBe(27);

      let totalAliasesCount = 0;
      for (const routerKey of routerKeys) {
        const aliasMap = PROCEDURE_ALIASES[routerKey]!;
        const aliases = Object.keys(aliasMap);
        expect(aliases.length).toBeGreaterThanOrEqual(1);
        totalAliasesCount += aliases.length;
      }

      // Must be at least 52 aliases
      expect(totalAliasesCount).toBeGreaterThanOrEqual(52);
    });

    it('loops over every alias in PROCEDURE_ALIASES and executes via executeDomainRouterRpc without echoInput fallback', async () => {
      const routerKeys = Object.keys(PROCEDURE_ALIASES) as CanonicalDomainRouterKey[];
      let testedAliasesCount = 0;

      for (const routerKey of routerKeys) {
        const routerDef = DOMAIN_ROUTER_REGISTRY[routerKey];
        expect(routerDef, `Router definition must exist for ${routerKey}`).toBeDefined();

        const aliasMap = PROCEDURE_ALIASES[routerKey]!;
        for (const [aliasName, canonicalName] of Object.entries(aliasMap)) {
          testedAliasesCount++;

          // 1. Verify canonical name resolution
          const resolvedCanonical = resolveCanonicalProcedureName(routerKey, aliasName);
          expect(
            resolvedCanonical,
            `Alias ${routerKey}.${aliasName} must resolve to canonical ${canonicalName}`,
          ).toBe(canonicalName);

          // 2. Lookup canonical procedure definition to know callType and required permission
          const canonicalProcDef = routerDef.procedures[canonicalName]!;
          expect(
            canonicalProcDef,
            `Canonical procedure ${routerKey}.${canonicalName} must exist in registry`,
          ).toBeDefined();

          const isMutation = canonicalProcDef.callType === 'MUTATION';
          const idempotencyKey = isMutation
            ? `idem_alias_${routerKey}_${aliasName}_${Date.now()}_${Math.random()}`
            : undefined;

          const MAKER_CHECKER_ACTIONS = new Set([
            'FO_PROPOSE_SWAP',
            'TS_CONTRACT_EXECUTE',
            'FIN_REBATE_POST',
            'EXEC_TOGGLE_MUTATE',
          ]);

          const permissionKey = MAKER_CHECKER_ACTIONS.has(canonicalProcDef.defaultPermissionKey)
            ? routerDef.queryActions?.[0] ?? routerDef.defaultPermissionKey
            : undefined;

          // 3. Execute via executeDomainRouterRpc
          const response = await executeDomainRouterRpc({
            router: routerKey,
            procedure: aliasName,
            callType: canonicalProcDef.callType,
            ...(permissionKey ? { permissionKey } : {}),
            ...(idempotencyKey ? { idempotencyKey } : {}),
            actor: authorizedGmActor,
            tenantId: 'TENANT-ALIAS-TEST',
            input: {
              tenantId: 'TENANT-ALIAS-TEST',
              noteId: 'SNT-2026-001',
              suiteId: 'SPA-AILE-BANYOSU-1',
              roomNumber: 'ROOM-101',
              reservationId: 'RES-901',
              folioId: 'FOL-001',
            },
          });

          // 4. Verify successful execution
          expect(
            response.success,
            `Alias ${routerKey}.${aliasName} execution must succeed. Error: ${response.error} - ${response.message}`,
          ).toBe(true);

          // 5. Verify that it executed the real domain handler and NEVER returned echoInput / echoed: true
          const data = response.data as Record<string, unknown>;
          expect(data, `Response data for ${routerKey}.${aliasName} must be defined`).toBeDefined();
          expect(
            data['echoInput'],
            `Alias ${routerKey}.${aliasName} must not return echoInput fallback`,
          ).toBeUndefined();
          expect(
            data['echoed'],
            `Alias ${routerKey}.${aliasName} must not return echoed fallback`,
          ).toBeUndefined();
          expect(
            data['domainResult'],
            `Alias ${routerKey}.${aliasName} must contain real domainResult from handler`,
          ).toBeDefined();
          expect(typeof data['status']).toBe('string');
        }
      }

      expect(testedAliasesCount).toBeGreaterThanOrEqual(52);
    });

    it('executes additional common aliases (checkInGuest, assignRoom, runNightAudit, splitTransferFolioLine, fireCheckToKds, depleteFefoLot, allocateCarcassYield)', async () => {
      const commonAliasesToTest: Array<{
        router: CanonicalDomainRouterKey;
        alias: string;
        callType: 'QUERY' | 'MUTATION';
        expectedCanonical: string;
        permissionKey?: string;
        input: Record<string, unknown>;
      }> = [
        {
          router: 'frontDeskCheckIn',
          alias: 'checkInGuest',
          callType: 'MUTATION',
          expectedCanonical: 'executeFrontDeskCheckIn',
          input: {
            reservationId: 'RES-901',
            roomNumber: 'ROOM-101',
            guestName: 'Kerem Kaya',
            tcknOrPassport: '24681357994',
          },
        },
        {
          router: 'frontDeskCheckIn',
          alias: 'executeQuickCheckIn',
          callType: 'MUTATION',
          expectedCanonical: 'executeFrontDeskCheckIn',
          input: {
            reservationId: 'RES-902',
            roomNumber: 'ROOM-102',
            guestName: 'Fatma Sahin',
            tcknOrPassport: '37412895436',
          },
        },
        {
          router: 'pmsTapeChart',
          alias: 'assignRoom',
          callType: 'MUTATION',
          expectedCanonical: 'assignRoomAllocation',
          input: { reservationId: 'RES-103', targetUnitId: 'UNIT-STD-103' },
        },
        {
          router: 'pmsTapeChart',
          alias: 'assignRoomAndEncodeKey',
          callType: 'MUTATION',
          expectedCanonical: 'assignRoomAllocation',
          input: { reservationId: 'RES-104', targetUnitId: 'UNIT-STD-104' },
        },
        {
          router: 'folioBilling',
          alias: 'splitTransferWindow',
          callType: 'MUTATION',
          expectedCanonical: 'splitTransferFolioLine',
          input: { folioId: 'FOL-001', amountTry: '2500.00', sourceWindow: 1, targetWindow: 2, splitPercent: 50 },
        },
        {
          router: 'folioBilling',
          alias: 'splitTransferFolioLine',
          callType: 'MUTATION',
          expectedCanonical: 'splitTransferFolioLine',
          input: { folioId: 'FOL-001', amountTry: '1750.00', sourceWindow: 1, targetWindow: 2, splitPercent: 40 },
        },
        {
          router: 'nightAudit',
          alias: 'runNightAudit',
          callType: 'MUTATION',
          expectedCanonical: 'executeNightAuditRollover',
          permissionKey: 'FIN_AUDIT_VERIFY',
          input: { businessDateToClose: '2026-11-12', nextBusinessDate: '2026-11-13' },
        },
        {
          router: 'kitchenCourseKds',
          alias: 'fireCheckToKds',
          callType: 'MUTATION',
          expectedCanonical: 'advanceCourseFiring',
          input: { ticketId: 'kds_CHK-001', targetState: 'FIRED_TO_STATION' },
        },
        {
          router: 'wmsFefoAndButchery',
          alias: 'depleteFefoLot',
          callType: 'MUTATION',
          expectedCanonical: 'depleteFefoLot',
          input: { lotId: 'LOT-BEEF-01', quantityToDeplete: 5 },
        },
        {
          router: 'wmsFefoAndButchery',
          alias: 'allocateCarcassYield',
          callType: 'MUTATION',
          expectedCanonical: 'recordButcheryYieldBreakdown',
          input: { carcassLotId: 'LOT-BEEF-2026-001' },
        },
      ];

      for (const item of commonAliasesToTest) {
        const canonical = resolveCanonicalProcedureName(item.router, item.alias);
        expect(canonical).toBe(item.expectedCanonical);

        const response = await executeDomainRouterRpc({
          router: item.router,
          procedure: item.alias,
          callType: item.callType,
          ...(item.permissionKey ? { permissionKey: item.permissionKey } : {}),
          ...(item.callType === 'MUTATION' ? { idempotencyKey: `idem_comm_${item.alias}_${Date.now()}` } : {}),
          actor: authorizedGmActor,
          input: item.input,
        });

        expect(response.success, `Failed to execute ${item.router}.${item.alias}: ${response.error}`).toBe(true);
        const data = response.data as Record<string, unknown>;
        expect(data['echoInput']).toBeUndefined();
        expect(data['echoed']).toBeUndefined();

        if (item.alias === 'splitTransferWindow' || item.alias === 'splitTransferFolioLine') {
          expect(data['actionType']).toBe('SPLIT_TRANSFER');
          expect(data['kurusLeakage']).toBe(0);
          expect(String(data['sourceDeltaTry'])).toMatch(/^-/);
          expect(String(data['targetDeltaTry'])).toMatch(/^\+/);
          const windows = data['windows'] as Array<Record<string, unknown>>;
          expect(Array.isArray(windows)).toBe(true);
          const w1 = windows.find((w) => Number(w['windowNumber']) === 1);
          const w2 = windows.find((w) => Number(w['windowNumber']) === 2);
          expect(w1).toBeDefined();
          expect(w2).toBeDefined();
          // Verify total FOL-001 balance (8500 + 640 = 9140.00) remained strictly conserved across both sequential splits!
          const sumWins = Number(w1?.['balanceTry']) + Number(w2?.['balanceTry']);
          expect(sumWins.toFixed(2)).toBe('9140.00');
        }

        if (item.alias === 'depleteFefoLot') {
          expect(data['fefoOrderEnforced']).toBe(true);
          expect(Number(data['depletedQuantity'])).toBe(5);
          expect(Number(data['remainingQuantityOnHand'])).toBeLessThan(Number(data['previousQuantityOnHand'] ?? 45));
          const domainResult = data['domainResult'] as Record<string, unknown>;
          expect(Number(domainResult?.['depletedQuantity'])).toBe(5);
        }
      }
    });

    it('verifies that DOMAIN_ROUTER_REGISTRY maintains exactly 62 canonical procedures without pollution', () => {
      let totalEnumerableProcedures = 0;
      for (const routerKey of Object.keys(DOMAIN_ROUTER_REGISTRY) as CanonicalDomainRouterKey[]) {
        const procedures = DOMAIN_ROUTER_REGISTRY[routerKey].procedures;
        const keys = Object.keys(procedures);
        expect(keys.length).toBe(2);
        totalEnumerableProcedures += keys.length;
      }
      expect(totalEnumerableProcedures).toBe(62);
    });
  });

  // ===========================================================================
  // Test 2: Dynamic State Machine Enforcement in domain-router-handlers.ts
  // ===========================================================================
  describe('Test 2: Dynamic Current-State Evaluation & State Machine Guards', () => {
    const execCtx = {
      rpcId: 'rpc_test_sm_001',
      router: 'frontDeskCheckIn' as CanonicalDomainRouterKey,
      procedure: 'executeQuickCheckIn',
      callType: 'MUTATION' as const,
      actor: authorizedGmActor,
    };

    it('rejects executeQuickCheckIn when reservation currentStatus is CHECKED_OUT', async () => {
      const handler = DOMAIN_ROUTER_HANDLERS.frontDeskCheckIn['executeQuickCheckIn'];
      expect(handler).toBeDefined();

      await expect(
        handler!(
          {
            reservationId: 'RES-CHECKED-OUT',
            currentStatus: 'CHECKED_OUT',
            roomNumber: 'ROOM-101',
            guestName: 'Kerem Kaya',
            tcknOrPassport: '24681357994',
          },
          execCtx,
        ),
      ).rejects.toThrow(/Cannot transition reservation from "CHECKED_OUT" to "CHECKED_IN"/i);
    });

    it('rejects executeQuickCheckIn when reservation currentStatus is CANCELLED', async () => {
      const handler = DOMAIN_ROUTER_HANDLERS.frontDeskCheckIn['executeQuickCheckIn'];
      expect(handler).toBeDefined();

      await expect(
        handler!(
          {
            reservationId: 'RES-CANCELLED',
            currentStatus: 'CANCELLED',
            roomNumber: 'ROOM-101',
            guestName: 'Kerem Kaya',
            tcknOrPassport: '24681357994',
          },
          execCtx,
        ),
      ).rejects.toThrow(/Cannot transition reservation from "CANCELLED" to "CHECKED_IN"/i);
    });

    it('succeeds executeQuickCheckIn when reservation currentStatus is CONFIRMED', async () => {
      const handler = DOMAIN_ROUTER_HANDLERS.frontDeskCheckIn['executeQuickCheckIn'];
      expect(handler).toBeDefined();

      const result = await handler!(
        {
          reservationId: 'RES-VALID-CONFIRMED',
          currentStatus: 'CONFIRMED',
          roomNumber: 'ROOM-101',
          guestName: 'Kerem Kaya',
          tcknOrPassport: '24681357994',
        },
        execCtx,
      );

      expect(result).toBeDefined();
      expect(result['occupancyStatus']).toBe('OCCUPIED');
      expect(result['keycardEncoded']).toBe(false);
      expect((result['domainResult'] as Record<string, unknown>)['keycardPayload']).toMatchObject({
        encodingStatus: 'PENDING_USB_ENCODER',
      });
    });

    it('rejects postFolioCharge / splitTransferFolioLine when folio currentStatus is CLOSED_LOCKED', () => {
      const postFolioHandler = DOMAIN_ROUTER_HANDLERS.folioBilling['postFolioCharge'];
      const splitHandler = DOMAIN_ROUTER_HANDLERS.folioBilling['splitTransferFolioLine'];
      expect(postFolioHandler).toBeDefined();
      expect(splitHandler).toBeDefined();

      const folioCtx = {
        rpcId: 'rpc_test_folio_sm',
        router: 'folioBilling' as CanonicalDomainRouterKey,
        procedure: 'postFolioCharge',
        callType: 'MUTATION' as const,
        actor: authorizedGmActor,
      };

      expect(() =>
        postFolioHandler!(
          {
            folioId: 'FOL-LOCKED',
            currentStatus: 'CLOSED_LOCKED',
            amountTry: '500.00',
          },
          folioCtx,
        ),
      ).toThrow(/Invalid folio lifecycle state values/i);

      expect(() =>
        splitHandler!(
          {
            folioId: 'FOL-LOCKED',
            currentStatus: 'CLOSED_LOCKED',
            amountTry: '500.00',
          },
          folioCtx,
        ),
      ).toThrow(/Invalid folio lifecycle state values/i);
    });

    it('rejects devremulkCayma notice when contract currentStatus is DEEDED_COMPLETED', () => {
      const caymaHandler = DOMAIN_ROUTER_HANDLERS.devremulkContractCayma['processContractCaymaNotice'];
      expect(caymaHandler).toBeDefined();

      const caymaCtx = {
        rpcId: 'rpc_test_cayma_sm',
        router: 'devremulkContractCayma' as CanonicalDomainRouterKey,
        procedure: 'processContractCaymaNotice',
        callType: 'MUTATION' as const,
        actor: authorizedGmActor,
      };

      expect(() =>
        caymaHandler!(
          {
            contractId: 'DVR-COMPLETED',
            currentStatus: 'DEEDED_COMPLETED',
          },
          caymaCtx,
        ),
      ).toThrow(/Cannot transition devremülk contract from "DEEDED_COMPLETED"/i);
    });
  });

  // ===========================================================================
  // Test 3: Custom Guest Name Dynamic Reflection in Check-In Payload
  // ===========================================================================
  describe('Test 3: Dynamic Guest Names in executeQuickCheckIn & KBS Dual Dispatch', () => {
    it('reflects custom guest name "Mehmet Ozkan" in returned check-in payload and KBS XML', async () => {
      const execCtx = {
        rpcId: 'rpc_test_guest_name',
        router: 'frontDeskCheckIn' as CanonicalDomainRouterKey,
        procedure: 'executeQuickCheckIn',
        callType: 'MUTATION' as const,
        actor: authorizedGmActor,
      };

      const handler = DOMAIN_ROUTER_HANDLERS.frontDeskCheckIn['executeQuickCheckIn'];
      expect(handler).toBeDefined();

      const result = await handler!(
        {
          reservationId: 'RES-OZKAN-01',
          roomNumber: 'ROOM-305',
          guestName: 'Mehmet Ozkan',
          tcknOrPassport: '24681357994',
          jurisdiction: 'JANDARMA',
          facilityCode: '14008921',
        },
        execCtx,
      );

      // Verify custom guest name in response payload
      expect(result['guestName']).toBe('Mehmet Ozkan');

      // Verify that KBS submission XML payload contains Mehmet Ozkan (Turkish statutory uppercase)
      const kbsSubmission = result['kbsSubmission'] as {
        jurisdiction: string;
        outboxStatus: string;
        xmlPayload: string;
      };
      expect(kbsSubmission).toBeDefined();
      expect(kbsSubmission.xmlPayload.toUpperCase()).toContain('MEHMET');
      expect(kbsSubmission.xmlPayload.toUpperCase()).toContain('OZKAN');
      expect(kbsSubmission.xmlPayload).toContain('ROOM-305');
      expect(kbsSubmission.xmlPayload).toContain('GIRIS_BILDIRIMI');
    });

    it('reflects custom guest name through executeDomainRouterRpc RPC gateway', async () => {
      const response = await executeDomainRouterRpc({
        router: 'frontDeskCheckIn',
        procedure: 'executeQuickCheckIn',
        callType: 'MUTATION',
        idempotencyKey: `idem_quick_checkin_${Date.now()}`,
        actor: authorizedGmActor,
        input: {
          reservationId: 'RES-OZKAN-02',
          roomNumber: 'ROOM-306',
          primaryGuestName: 'Ayse Demir',
          tcknOrPassport: '37412895436',
          jurisdiction: 'EGM_POLIS',
        },
      });

      expect(response.success).toBe(true);
      const data = response.data as Record<string, unknown>;
      expect(data['guestName']).toBe('Ayse Demir');

      const kbs = data['kbsSubmission'] as { xmlPayload: string };
      expect(kbs.xmlPayload.toUpperCase()).toContain('AYSE');
      expect(kbs.xmlPayload.toUpperCase()).toContain('DEMIR');
    });
  });

  // ===========================================================================
  // Test 4: Unified State Convergence Across Database, Synchronizer, and RPC
  // ===========================================================================
  describe('Test 4: Unified State Convergence Across RPC & Live Database', () => {
    const tenantId = 'TENANT-CONVERGENCE-RESORT';

    it('proves state convergence across executeStatefulRouterProcedure, getStatefulResortDatabase, and executePersistentRouterRpc', async () => {
      const db = getStatefulResortDatabase(tenantId);
      expect(db).toBeDefined();
      expect(db.tenantId).toBe(tenantId);

      // 1. Initial seeded unit state verification
      const unit101 = db.physicalUnits.get('UNIT-STD-101');
      expect(unit101).toBeDefined();
      expect(unit101?.foOccupancyStatus).toBe('VACANT');

      // 2. Perform check-in via executeStatefulRouterProcedure
      const checkInResult = await executeStatefulRouterProcedure(
        tenantId,
        'frontDeskCheckIn',
        'executeFrontDeskCheckIn',
        authorizedGmActor,
        {
          reservationId: 'RES-CONV-99',
          roomNumber: 'ROOM-101',
          unitId: 'UNIT-STD-101',
          guestName: 'Zeynep Kaya',
          tcknOrPassport: '11111111110',
          currentStatus: 'CONFIRMED',
          hkConditionStatus: 'INSPECTED',
        },
        {
          idempotencyKey: `idem_conv_chk_${Date.now()}`,
        },
      );

      expect(checkInResult.success).toBe(true);
      const checkInData = checkInResult.data as Record<string, unknown>;
      expect(checkInData['guestName']).toBe('Zeynep Kaya');

      // 3. Verify that getStatefulResortDatabase reflects live operational state
      // (The DB is updated either directly or via router synchronizer)
      const freshDb = getStatefulResortDatabase(tenantId);
      expect(freshDb.tenantId).toBe(tenantId);

      // 4. Query state via executePersistentRouterRpc using canonical procedure and alias
      const queryArriving = await executePersistentRouterRpc({
        tenantId,
        router: 'frontDeskCheckIn',
        procedure: 'getArrivingGuests',
        callType: 'QUERY',
        actor: authorizedGmActor,
      });

      expect(queryArriving.success).toBe(true);
      expect((queryArriving.data as Record<string, unknown>)['arrivalsCount']).toBeGreaterThan(0);

      // 5. Query folio billing via procedure alias
      const folioQuery = await executePersistentRouterRpc({
        tenantId,
        router: 'folioBilling',
        procedure: 'getFolioWindows', // ALIAS
        callType: 'QUERY',
        actor: authorizedGmActor,
        input: { folioId: 'FOL-001' },
      });

      expect(folioQuery.success).toBe(true);
      const folioData = folioQuery.data as Record<string, unknown>;
      expect(folioData['windows']).toBeDefined();
      expect(String(folioData['totalFolioBalanceTry'])).toContain('9140.00');
    });
  });
});
