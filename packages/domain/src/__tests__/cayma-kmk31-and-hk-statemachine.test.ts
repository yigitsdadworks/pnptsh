import { describe, expect, it } from 'vitest';
import { Money } from '@panoptesh/kernel';
import {
  HkTaskCorridorStatusSchema,
  InvalidStateTransitionError,
  assertValidTransition,
  type HkTaskCorridorStatus,
} from '@panoptesh/contracts';
import { VALID_HK_TASK_TRANSITIONS, isHkSupervisorActor } from '@panoptesh/db';
import {
  KmkArt31ProxyLimitExceededError,
  evaluateDevremulkCoolingOffAndSenet,
  evaluateKmkArt31AssemblyVote,
  evaluateKmkArt31ProxyLimit,
} from '../index.js';

describe('@panoptesh/domain — TKHK 6502 Cayma Boundaries, KMK Art. 31 Caps & HK State Machine', () => {
  it('enforces TKHK 6502 14-day Cayma boundaries (day 0 & day 14 allowed; day 15 & day 20 rejected)', () => {
    const signDate = new Date('2026-10-01T10:00:00Z');
    const day0 = new Date('2026-10-01T10:00:00Z');
    const day14 = new Date('2026-10-15T10:00:00Z'); // exact +14d boundary
    const day15 = new Date('2026-10-16T10:00:00Z'); // 15 days elapsed
    const day16 = new Date('2026-10-17T10:00:00Z');
    const day20 = new Date('2026-10-21T10:00:00Z');
    const contractTotal = Money.from('320000.00', 'TRY');

    // Day 0: allowed inside 14-day cooling-off lock
    const resDay0 = evaluateDevremulkCoolingOffAndSenet({
      contractId: 'TS-001',
      contractNumber: 'DVR-001',
      contractStatus: 'SIGNED_14D_COOLING_OFF_LOCKED',
      signDate,
      allThreeDocumentsDeliveredDate: signDate,
      evaluationDate: day0,
      attemptedAction: 'RESCIND_CONTRACT',
      attemptedPaymentAmount: Money.from('0.00', 'TRY'),
      contractTotalAmount: contractTotal,
    });
    expect(resDay0.allowed).toBe(true);
    expect(resDay0.resolvedStatus).toBe('CAYMA_EXERCISED_WITHIN_14D');

    // Day 14 (exact boundary): allowed
    const resDay14 = evaluateDevremulkCoolingOffAndSenet({
      contractId: 'TS-001',
      contractNumber: 'DVR-001',
      contractStatus: 'SIGNED_14D_COOLING_OFF_LOCKED',
      signDate,
      allThreeDocumentsDeliveredDate: signDate,
      evaluationDate: day14,
      attemptedAction: 'RESCIND_CONTRACT',
      contractTotalAmount: contractTotal,
    });
    expect(resDay14.allowed).toBe(true);
    expect(resDay14.resolvedStatus).toBe('CAYMA_EXERCISED_WITHIN_14D');

    // Postmarked on Day 14, received by seller on Day 16 -> allowed & reverses Senets
    const resPostmarkedDay14 = evaluateDevremulkCoolingOffAndSenet({
      contractId: 'TS-001',
      contractNumber: 'DVR-001',
      contractStatus: 'ACTIVE_UNLOCKED',
      signDate,
      allThreeDocumentsDeliveredDate: signDate,
      evaluationDate: day16,
      attemptedAction: 'RESCIND_CONTRACT',
      rescissionPostmarkDate: day14,
      rescissionArrivalDate: day16,
      attemptedPaymentAmount: Money.from('50000.00', 'TRY'),
      senetNotes: [
        {
          noteId: 'SN-1',
          sequenceNumber: 1,
          totalSequence: 2,
          contractNumber: 'DVR-001',
          noteAmount: Money.from('135000.00', 'TRY'),
          dueDate: new Date('2026-12-01T00:00:00Z'),
          senetType: 'NAMA_YAZILI',
          isCiroEdilemez: true,
          status: 'ACTIVE_IN_VAULT',
          isOverdue: false,
        },
        {
          noteId: 'SN-2',
          sequenceNumber: 2,
          totalSequence: 2,
          contractNumber: 'DVR-001',
          noteAmount: Money.from('135000.00', 'TRY'),
          dueDate: new Date('2027-01-01T00:00:00Z'),
          senetType: 'NAMA_YAZILI',
          isCiroEdilemez: true,
          status: 'ACTIVE_IN_VAULT',
          isOverdue: false,
        },
      ],
      contractTotalAmount: contractTotal,
    });
    expect(resPostmarkedDay14.allowed).toBe(true);
    expect(resPostmarkedDay14.resolvedStatus).toBe('CAYMA_AFTER_UNLOCK_POSTMARKED');
    expect(resPostmarkedDay14.caymaAfterUnlockReversal?.voidSenetCount).toBe(2);
    expect(resPostmarkedDay14.caymaAfterUnlockReversal?.refundMandateAmount.format()).toBe('50000.00 TRY');

    // Day 15: rejected (outside statutory 14-day window)
    const resDay15 = evaluateDevremulkCoolingOffAndSenet({
      contractId: 'TS-001',
      contractNumber: 'DVR-001',
      contractStatus: 'ACTIVE_UNLOCKED',
      signDate,
      allThreeDocumentsDeliveredDate: signDate,
      evaluationDate: day15,
      attemptedAction: 'RESCIND_CONTRACT',
      contractTotalAmount: contractTotal,
    });
    expect(resDay15.allowed).toBe(false);
    expect(resDay15.errorCode).toBe('CAYMA_STATUTORY_WINDOW_EXPIRED');

    // Day 20: rejected (outside statutory 14-day window)
    const resDay20 = evaluateDevremulkCoolingOffAndSenet({
      contractId: 'TS-001',
      contractNumber: 'DVR-001',
      contractStatus: 'ACTIVE_UNLOCKED',
      signDate,
      allThreeDocumentsDeliveredDate: signDate,
      evaluationDate: day20,
      attemptedAction: 'RESCIND_CONTRACT',
      contractTotalAmount: contractTotal,
    });
    expect(resDay20.allowed).toBe(false);
    expect(resDay20.errorCode).toBe('CAYMA_STATUTORY_WINDOW_EXPIRED');

    // Missing mandatory documents extends cooling-off lock to 1 year + 14 days
    const day100 = new Date(signDate.getTime() + 100 * 86_400_000);
    const day380 = new Date(signDate.getTime() + 380 * 86_400_000);
    expect(
      evaluateDevremulkCoolingOffAndSenet({
        contractId: 'TS-002',
        contractNumber: 'DVR-002',
        contractStatus: 'SIGNED_14D_COOLING_OFF_LOCKED',
        signDate,
        evaluationDate: day100,
        attemptedAction: 'RESCIND_CONTRACT',
        contractTotalAmount: contractTotal,
      }).allowed,
    ).toBe(true);
    expect(
      evaluateDevremulkCoolingOffAndSenet({
        contractId: 'TS-002',
        contractNumber: 'DVR-002',
        contractStatus: 'ACTIVE_UNLOCKED',
        signDate,
        evaluationDate: day380,
        attemptedAction: 'RESCIND_CONTRACT',
        contractTotalAmount: contractTotal,
      }).errorCode,
    ).toBe('CAYMA_STATUTORY_WINDOW_EXPIRED');

    // Collection & Senet issuance prohibited during 14-day cooling-off
    expect(
      evaluateDevremulkCoolingOffAndSenet({
        contractId: 'TS-001',
        contractNumber: 'DVR-001',
        contractStatus: 'SIGNED_14D_COOLING_OFF_LOCKED',
        signDate,
        allThreeDocumentsDeliveredDate: signDate,
        evaluationDate: day14,
        attemptedAction: 'COLLECT_DOWN_PAYMENT',
        attemptedPaymentAmount: Money.from('10000.00', 'TRY'),
        contractTotalAmount: contractTotal,
      }).errorCode,
    ).toBe('TKHK_ART50_COOLING_OFF_LOCKED');
  });

  it('enforces KMK Art. 31 1/3 Arsa Payı cap, 5% (1/20) proxy limit, and Board İbra conflict exclusion', () => {
    // 1. 5% (1/20) proxy limit on >40 units vs max 2 on <=40 units
    expect(evaluateKmkArt31ProxyLimit(450, 22)).toMatchObject({
      allowed: true,
      maxProxiesAllowed: 22,
      exceededBy: 0,
      statutoryRule: 'KMK_634_ART_31_FIVE_PCT',
    });
    const over450 = evaluateKmkArt31ProxyLimit(450, 23);
    expect(over450.allowed).toBe(false);
    expect(over450.exceededBy).toBe(1);
    expect(() => {
      if (!over450.allowed) throw new KmkArt31ProxyLimitExceededError(over450);
    }).toThrow(KmkArt31ProxyLimitExceededError);

    expect(evaluateKmkArt31ProxyLimit(100, 5).allowed).toBe(true);
    expect(evaluateKmkArt31ProxyLimit(100, 6).allowed).toBe(false);
    expect(evaluateKmkArt31ProxyLimit(41, 2).allowed).toBe(true);
    expect(evaluateKmkArt31ProxyLimit(41, 3).allowed).toBe(false);
    expect(evaluateKmkArt31ProxyLimit(40, 2)).toMatchObject({
      allowed: true,
      maxProxiesAllowed: 2,
      statutoryRule: 'KMK_634_ART_31_MAX_TWO',
    });
    expect(evaluateKmkArt31ProxyLimit(40, 3).allowed).toBe(false);

    // 2. 1/3 Arsa Payı single-owner voting cap
    const cappedVote = evaluateKmkArt31AssemblyVote({
      rawShareVotes: 12,
      totalPoolShares: 24,
      totalIndependentUnits: 24,
      heldProxyCount: 1,
    });
    expect(cappedVote.allowed).toBe(true);
    expect(cappedVote.oneThirdCapApplied).toBe(true);
    expect(cappedVote.oneThirdCapLimit).toBe('8.0000');
    expect(cappedVote.cappedEffectiveVotes).toBe('8.0000');

    const fractionalCapVote = evaluateKmkArt31AssemblyVote({
      rawShareVotes: '400',
      totalPoolShares: '1000',
      totalIndependentUnits: 100,
      heldProxyCount: 5,
    });
    expect(fractionalCapVote.allowed).toBe(true);
    expect(fractionalCapVote.oneThirdCapApplied).toBe(true);
    expect(fractionalCapVote.oneThirdCapLimit).toBe('333.3333');
    expect(fractionalCapVote.cappedEffectiveVotes).toBe('333.3333');

    const uncappedVote = evaluateKmkArt31AssemblyVote({
      rawShareVotes: '200',
      totalPoolShares: '1000',
      totalIndependentUnits: 100,
      heldProxyCount: 4,
    });
    expect(uncappedVote.allowed).toBe(true);
    expect(uncappedVote.oneThirdCapApplied).toBe(false);
    expect(uncappedVote.cappedEffectiveVotes).toBe('200.0000');

    // Proxy cap exceeded inside full assembly evaluator
    const proxyRejectedVote = evaluateKmkArt31AssemblyVote({
      rawShareVotes: '20',
      totalPoolShares: '100',
      totalIndependentUnits: 100,
      heldProxyCount: 6,
    });
    expect(proxyRejectedVote.allowed).toBe(false);
    expect(proxyRejectedVote.errorCode).toBe('KMK_ART_31_PROXY_CAP_EXCEEDED');

    // 3. Board İbra conflict exclusion (board member cannot vote on own discharge)
    const ibraBoardExcluded = evaluateKmkArt31AssemblyVote({
      rawShareVotes: '300',
      totalPoolShares: '1000',
      totalIndependentUnits: 100,
      heldProxyCount: 2,
      isBoardMember: true,
      isIbraResolution: true,
    });
    expect(ibraBoardExcluded.ibraConflictExcluded).toBe(true);
    expect(ibraBoardExcluded.cappedEffectiveVotes).toBe('0.0000');

    // Non-board member voting on İbra resolution retains capped votes
    const ibraRegularOwner = evaluateKmkArt31AssemblyVote({
      rawShareVotes: '300',
      totalPoolShares: '1000',
      totalIndependentUnits: 100,
      heldProxyCount: 2,
      isBoardMember: false,
      isIbraResolution: true,
    });
    expect(ibraRegularOwner.ibraConflictExcluded).toBe(false);
    expect(ibraRegularOwner.cappedEffectiveVotes).toBe('300.0000');

    // Board member voting on non-İbra budget resolution retains capped votes
    const budgetBoardVote = evaluateKmkArt31AssemblyVote({
      rawShareVotes: '300',
      totalPoolShares: '1000',
      totalIndependentUnits: 100,
      heldProxyCount: 2,
      isBoardMember: true,
      isIbraResolution: false,
    });
    expect(budgetBoardVote.ibraConflictExcluded).toBe(false);
    expect(budgetBoardVote.cappedEffectiveVotes).toBe('300.0000');
  });

  it('verifies complete Housekeeping state-machine transition matrix and supervisor authorization rules', () => {
    // 1. Exhaustive 7x7 matrix for @panoptesh/contracts `hk_task_corridor`
    const corridorAllowed: Record<HkTaskCorridorStatus, readonly HkTaskCorridorStatus[]> = {
      QUEUED: ['STRIP_DONE', 'CLEAN_STARTED'],
      STRIP_DONE: ['CLEAN_STARTED'],
      CLEAN_STARTED: ['CLEAN_DONE'],
      CLEAN_DONE: ['INSPECTOR_REQUESTED'],
      INSPECTOR_REQUESTED: ['INSPECTED_PASSED', 'REJECTED_RECLEAN'],
      REJECTED_RECLEAN: ['CLEAN_STARTED'],
      INSPECTED_PASSED: [],
    };
    const allCorridorStates = HkTaskCorridorStatusSchema.options;
    for (const fromState of allCorridorStates) {
      for (const toState of allCorridorStates) {
        const shouldPass = corridorAllowed[fromState].includes(toState);
        if (shouldPass) {
          expect(() => assertValidTransition('hk_task_corridor', fromState, toState)).not.toThrow();
        } else {
          expect(() => assertValidTransition('hk_task_corridor', fromState, toState)).toThrow(
            InvalidStateTransitionError,
          );
        }
      }
    }

    // 2. Exhaustive 10x10 matrix for operational DB `VALID_HK_TASK_TRANSITIONS`
    const dbExpectedAllowed: Record<string, readonly string[]> = {
      QUEUED: ['IN_PROGRESS'],
      DIRTY: ['IN_PROGRESS'],
      FAILED_RECLEAN: ['IN_PROGRESS'],
      IN_PROGRESS: ['CLEAN_DONE'],
      CLEANING_IN_PROGRESS: ['CLEAN_DONE'],
      CLEAN_STARTED: ['CLEAN_DONE'],
      CLEAN_DONE: ['INSPECTED', 'FAILED_RECLEAN'],
      CLEAN: ['INSPECTED', 'FAILED_RECLEAN'],
      CLEAN_UNINSPECTED: ['INSPECTED', 'FAILED_RECLEAN'],
      INSPECTED: [],
    };
    const allDbStates = Object.keys(dbExpectedAllowed);
    expect(Object.keys(VALID_HK_TASK_TRANSITIONS).sort()).toEqual([...allDbStates].sort());

    for (const from of allDbStates) {
      const allowedSet = VALID_HK_TASK_TRANSITIONS[from]!;
      for (const to of allDbStates) {
        const expected = dbExpectedAllowed[from]!.includes(to);
        expect(allowedSet.has(to)).toBe(expected);
      }
    }

    // Explicit forbidden shortcut checks
    expect(VALID_HK_TASK_TRANSITIONS['DIRTY']!.has('INSPECTED')).toBe(false);
    expect(VALID_HK_TASK_TRANSITIONS['QUEUED']!.has('CLEAN_DONE')).toBe(false);
    expect(VALID_HK_TASK_TRANSITIONS['IN_PROGRESS']!.has('INSPECTED')).toBe(false);
    expect(VALID_HK_TASK_TRANSITIONS['INSPECTED']!.size).toBe(0);

    // 3. Supervisor inspection privilege matrix & physical unit occupancy check-in guard
    expect(isHkSupervisorActor({ roleCode: 'HK_ATTENDANT', privilegeTier: 10 })).toBe(false);
    expect(isHkSupervisorActor({ roleCode: 'HOUSEKEEPING_SUPERVISOR', privilegeTier: 30 })).toBe(true);
    expect(isHkSupervisorActor({ roleCode: 'GENERAL_MANAGER', privilegeTier: 40 })).toBe(true);

    expect(() =>
      assertValidTransition('physical_unit_occupancy', 'VACANT', 'OCCUPIED', {
        hkConditionStatus: 'DIRTY',
      }),
    ).toThrow(InvalidStateTransitionError);
    expect(() =>
      assertValidTransition('physical_unit_occupancy', 'VACANT', 'OCCUPIED', {
        hkConditionStatus: 'OOO',
      }),
    ).toThrow(InvalidStateTransitionError);
    expect(() =>
      assertValidTransition('physical_unit_occupancy', 'VACANT', 'OCCUPIED', {
        hkConditionStatus: 'INSPECTED',
      }),
    ).not.toThrow();
    expect(() =>
      assertValidTransition('physical_unit_occupancy', 'VACANT', 'OCCUPIED', {
        hkConditionStatus: 'CLEAN',
        isQueueRoomHeld: true,
      }),
    ).not.toThrow();
  });
});
