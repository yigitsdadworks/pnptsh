import { describe, it, expect, beforeEach } from 'vitest';
import {
  OmniboxCommandJumper,
  TapeChartViewModel,
  NWindowFolioViewModel,
  GodViewTimeMachineViewModel,
} from '../index.js';
import { Money, type ActorContext } from '@panoptesh/kernel';

describe('packages/ui (High-Density Hospitality UI View-Models & Command Jumper)', () => {
  // ==========================================================================
  // 1. OmniboxCommandJumper (Cmd/Ctrl+K Instant Jumper)
  // ==========================================================================
  describe('OmniboxCommandJumper', () => {
    let jumper: OmniboxCommandJumper;
    let executiveActor: ActorContext;
    let frontDeskActor: ActorContext;

    beforeEach(() => {
      jumper = new OmniboxCommandJumper();

      executiveActor = {
        id: 'actor-gm',
        roleCode: 'GENERAL_MANAGER',
        roleIndex: 2,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      };

      frontDeskActor = {
        id: 'actor-fo',
        roleCode: 'RECEPTIONIST',
        roleIndex: 32,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      };
    });

    it('returns empty array when query is empty string', () => {
      expect(jumper.search(executiveActor, '   ')).toEqual([]);
    });

    it('performs direct jump for room numbers (#204 / Room 204)', () => {
      const results = jumper.search(frontDeskActor, '#204');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0]?.type).toBe('DIRECT_JUMP');
      expect(results[0]?.code).toBe('ROOM-204');
      expect(results[0]?.targetUrl).toContain('/screens/pms-01?room=204');
    });

    it('performs direct jump for reservations (PNR-1029)', () => {
      const results = jumper.search(frontDeskActor, 'PNR-1029');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0]?.type).toBe('DIRECT_JUMP');
      expect(results[0]?.code).toBe('PNR-1029');
      expect(results[0]?.targetUrl).toContain('/screens/pms-03?pnr=PNR-1029');
    });

    it('filters screens based on staff actor permissions via can()', () => {
      // General manager can see executive screens (e.g. EXEC-01A, EXEC-01B)
      const gmResults = jumper.search(executiveActor, 'EXEC-01');
      const hasExecScreen = gmResults.some((r) => r.code.startsWith('EXEC-01'));
      expect(hasExecScreen).toBe(true);

      // Search for Tape Chart PMS-01
      const tapeResults = jumper.search(frontDeskActor, 'PMS-01');
      expect(tapeResults.some((r) => r.code === 'PMS-01')).toBe(true);
    });

    it('filters across 32 report families', () => {
      const results = jumper.search(executiveActor, 'RPT-01');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0]?.type).toBe('REPORT');
      expect(results[0]?.code).toBe('RPT-01');
    });

    it('searches AI Copilot tools permitted for the actor', () => {
      const results = jumper.search(executiveActor, 'FO_ARRIVAL_READ');
      expect(results.length).toBeGreaterThan(0);
      expect(results.some((r) => r.type === 'TOOL')).toBe(true);
    });
  });

  // ==========================================================================
  // 2. TapeChartViewModel (PMS-01 500+ Unit Virtualized Grid)
  // ==========================================================================
  describe('TapeChartViewModel', () => {
    it('computes coupled Lock-Off DAG visual connectors', () => {
      const parentUnit = 'RES_B_204_205';
      const childUnits = ['RES_B_204', 'RES_B_205'];

      // Scenario A: Neither occupied -> Both unlocked
      const connA = TapeChartViewModel.computeLockOffDagConnector(parentUnit, childUnits, new Set());
      expect(connA.isParentLocked).toBe(false);
      expect(connA.isChildLocked).toBe(false);

      // Scenario B: Parent unit occupied -> Children locked by parent
      const connB = TapeChartViewModel.computeLockOffDagConnector(
        parentUnit,
        childUnits,
        new Set([parentUnit]),
      );
      expect(connB.isChildLocked).toBe(true);
      expect(connB.isParentLocked).toBe(false);
      expect(connB.activeBlockingUnitCode).toBe(parentUnit);

      // Scenario C: Child unit B-204 occupied -> Parent locked by child
      const connC = TapeChartViewModel.computeLockOffDagConnector(
        parentUnit,
        childUnits,
        new Set(['RES_B_204']),
      );
      expect(connC.isParentLocked).toBe(true);
      expect(connC.isChildLocked).toBe(false);
      expect(connC.activeBlockingUnitCode).toBe('RES_B_204');
    });

    it('computes orthogonal FO Occupancy x HK Condition composite matrix badges', () => {
      // 1. Ready for Check-in: VACANT x INSPECTED
      const readyBadge = TapeChartViewModel.computeOrthogonalBadge('VACANT', 'INSPECTED');
      expect(readyBadge.compositeText).toBe('VACANT × INSPECTED');
      expect(readyBadge.badgeTone).toBe('green');
      expect(readyBadge.isReadyForCheckIn).toBe(true);
      expect(readyBadge.isTurnoverRequired).toBe(false);

      // 2. Turnover Needed: VACANT x DIRTY
      const turnoverBadge = TapeChartViewModel.computeOrthogonalBadge('VACANT', 'DIRTY');
      expect(turnoverBadge.compositeText).toBe('VACANT × DIRTY');
      expect(turnoverBadge.badgeTone).toBe('amber');
      expect(turnoverBadge.isReadyForCheckIn).toBe(false);
      expect(turnoverBadge.isTurnoverRequired).toBe(true);

      // 3. Stayover: OCCUPIED_STAYOVER x DIRTY
      const stayoverBadge = TapeChartViewModel.computeOrthogonalBadge('OCCUPIED_STAYOVER', 'DIRTY');
      expect(stayoverBadge.badgeTone).toBe('blue');
      expect(stayoverBadge.isReadyForCheckIn).toBe(false);

      // 4. Out of Order: VACANT x OUT_OF_ORDER
      const oooBadge = TapeChartViewModel.computeOrthogonalBadge('VACANT', 'OUT_OF_ORDER');
      expect(oooBadge.badgeTone).toBe('red');
      expect(oooBadge.isReadyForCheckIn).toBe(false);
    });

    it('evaluates WAN Partition Lease status (EDGE vs CLOUD vs EXPIRED)', () => {
      const futureDate = new Date(Date.now() + 3600 * 1000).toISOString();
      const pastDate = new Date(Date.now() - 3600 * 1000).toISOString();

      expect(TapeChartViewModel.evaluateLeaseStatus('EDGE', futureDate)).toBe('LEASE_HOLDER_EDGE');
      expect(TapeChartViewModel.evaluateLeaseStatus('CLOUD', futureDate)).toBe('LEASE_HOLDER_CLOUD');
      expect(TapeChartViewModel.evaluateLeaseStatus('EDGE', pastDate)).toBe('LEASE_EXPIRED');
    });
  });

  // ==========================================================================
  // 3. NWindowFolioViewModel (PMS-05 Multi-VKN Split Folio Studio)
  // ==========================================================================
  describe('NWindowFolioViewModel', () => {
    let folioVm: NWindowFolioViewModel;

    beforeEach(() => {
      folioVm = new NWindowFolioViewModel();
    });

    it('enforces 1 Window = 1 Seller VKN drag-and-drop routing rule', () => {
      // Window 1 is assigned to 'VKN_HOTEL_OPCO_01'
      const opCoCharge = {
        itemId: 'ITEM_01',
        description: 'Room Charge - Suite B-204',
        sellerVkn: 'VKN_HOTEL_OPCO_01',
        departmentCode: 5,
        grossCharge: Money.from('2500.00', 'TRY'),
        kdvPercent: 10,
      };

      // Successfully routes to Window 1
      folioVm.routeCharge(1, opCoCharge);

      // Attempt to route Window 3 (Clinic VKN) charge to Window 1 -> Must throw rule violation error
      const clinicCharge = {
        itemId: 'ITEM_02',
        description: 'Thermal Therapy Treatment',
        sellerVkn: 'VKN_CLINIC_HEALTH_03',
        departmentCode: 4,
        grossCharge: Money.from('1800.00', 'TRY'),
        kdvPercent: 10,
      };

      expect(() => folioVm.routeCharge(1, clinicCharge)).toThrow(
        /1 WINDOW = 1 SELLER VKN RULE VIOLATION/,
      );

      // Successfully routes clinic charge to Window 3
      folioVm.routeCharge(3, clinicCharge);
    });

    it('computes live 8-step tax waterfall totals for a folio window with zero float coercion', () => {
      folioVm.routeCharge(1, {
        itemId: 'CHG_01',
        description: 'Room Night 1',
        sellerVkn: 'VKN_HOTEL_OPCO_01',
        departmentCode: 5,
        grossCharge: Money.from('3000.00', 'TRY'),
        kdvPercent: 10,
      });
      folioVm.routeCharge(1, {
        itemId: 'CHG_02',
        description: 'Room Night 2',
        sellerVkn: 'VKN_HOTEL_OPCO_01',
        departmentCode: 5,
        grossCharge: Money.from('3000.00', 'TRY'),
        kdvPercent: 10,
      });

      // Verify 8-step waterfall breakdown using statutory date-resolved Konaklama Vergisi:
      // On 2026-11-12 (Presidential Decree 11263: 2026-05-01..2026-12-31), KV is 1% on 6000 = 60.00 TRY
      const totals = folioVm.computeWindowTotals(1, '2026-11-12');

      expect(totals.windowId).toBe(1);
      expect(totals.sellerVkn).toBe('VKN_HOTEL_OPCO_01');
      expect(totals.itemCount).toBe(2);
      expect(totals.grossTotal.amount.toString()).toBe('6000');

      expect(totals.waterfallResult.step1BaseRate.amount.toString()).toBe('6000');
      expect(totals.waterfallResult.step5NetAccommodationBase.amount.toString()).toBe('6000');
      expect(totals.waterfallResult.step6KonaklamaVergisi.amount.toString()).toBe('60');
      // 10% KDV on 6000 = 600.00 TRY
      expect(totals.waterfallResult.step7Kdv.amount.toString()).toBe('600');
      // Step 8: Gross Total = 6000 + 60 + 600 = 6660.00 TRY
      expect(totals.waterfallResult.step8GrossFolioTotal.amount.toString()).toBe('6660');

      // Outside Presidential Decree 11263 window (2027-01-15), statutory KV reverts to 2% = 120.00 TRY
      const totals2027 = folioVm.computeWindowTotals(1, '2027-01-15');
      expect(totals2027.waterfallResult.step6KonaklamaVergisi.amount.toString()).toBe('120');
      expect(totals2027.waterfallResult.step8GrossFolioTotal.amount.toString()).toBe('6720');

      // Test zero-residual lump discount allocation across charges
      const discountShares = folioVm.allocateLumpDiscountAcrossCharges(
        1,
        Money.from('100.00', 'TRY'),
      );
      expect(discountShares.length).toBe(2);
      expect(discountShares[0]?.amount.toString()).toBe('50');
      expect(discountShares[1]?.amount.toString()).toBe('50');
      expect(discountShares[0]!.add(discountShares[1]!).amount.toString()).toBe('100');
    });
  });

  // ==========================================================================
  // 4. GodViewTimeMachineViewModel (EXEC-01B 18-Widget Flight Recorder)
  // ==========================================================================
  describe('GodViewTimeMachineViewModel', () => {
    let godViewVm: GodViewTimeMachineViewModel;

    beforeEach(() => {
      godViewVm = new GodViewTimeMachineViewModel();
    });

    it('initializes in Live Mode with playback paused', () => {
      const state = godViewVm.getState();
      expect(state.isLiveMode).toBe(true);
      expect(state.playState).toBe('PAUSED');
      expect(state.bannerTone).toBe('NORMAL');
      expect(state.activeDrawer.isOpen).toBe(false);
    });

    it('transitions to historical scrubbing and returns to live', () => {
      const historicalIso = '2026-11-12T02:00:00Z';
      godViewVm.seekToTimestamp(historicalIso);

      let state = godViewVm.getState();
      expect(state.isLiveMode).toBe(false);
      expect(state.scrubberTimestampIso).toBe(historicalIso);

      godViewVm.setPlaybackSpeed(10);
      godViewVm.setPlayState('PLAYING');
      state = godViewVm.getState();
      expect(state.playbackSpeed).toBe(10);
      expect(state.playState).toBe('PLAYING');

      godViewVm.returnToLive();
      state = godViewVm.getState();
      expect(state.isLiveMode).toBe(true);
      expect(state.playState).toBe('PAUSED');
    });

    it('manages WAN Partition Amber Banner states during network outage', () => {
      // 1. Active WAN partition with plenty of edge autonomy (> 60m)
      godViewVm.updateWanPartitionState(true, 15, 300, 42);
      let state = godViewVm.getState();
      expect(state.isWanPartitioned).toBe(true);
      expect(state.bannerTone).toBe('AMBER_PARTITION_ACTIVE');
      expect(state.pendingOutboxTxCount).toBe(42);

      // 2. Critical lease expiring (< 60m remaining)
      godViewVm.updateWanPartitionState(true, 300, 45, 120);
      state = godViewVm.getState();
      expect(state.bannerTone).toBe('CRITICAL_LEASE_EXPIRING');

      // 3. Partition resolved
      godViewVm.updateWanPartitionState(false);
      state = godViewVm.getState();
      expect(state.bannerTone).toBe('NORMAL');
    });

    it('manages Universal 1-Click Action Drawer open/close state', () => {
      godViewVm.openActionDrawer('PMS-04', 'STAY_991', {
        roomNumber: 'B-204',
        mediaType: 'WRISTBAND',
      });

      let state = godViewVm.getState();
      expect(state.activeDrawer.isOpen).toBe(true);
      expect(state.activeDrawer.drawerCode).toBe('PMS-04');
      expect(state.activeDrawer.contextId).toBe('STAY_991');
      expect(state.activeDrawer.payload['roomNumber']).toBe('B-204');

      godViewVm.closeActionDrawer();
      state = godViewVm.getState();
      expect(state.activeDrawer.isOpen).toBe(false);
      expect(state.activeDrawer.drawerCode).toBe('');
    });
  });
});
