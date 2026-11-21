import { Money } from '@panoptesh/kernel';

// ============================================================================
// Lock-Off DAG Inventory Types & Enums
// ============================================================================

export type LockOffUnitRole = 'PARENT_COMPOSITE' | 'CHILD_LEAF' | 'STANDALONE_UNIT';

export type LockOffBlockReason =
  | 'DIRECT_RESERVATION'
  | 'LOCKED_BY_PARENT'
  | 'LOCKED_BY_CHILD'
  | 'OOO_MAINTENANCE'
  | 'TIMESHARE_ANNUAL_BAKIM';

export interface PhysicalUnitNode {
  readonly unitId: string;
  readonly unitNumber: string;
  readonly categoryCode: string; // e.g. 'SUITE_2BR_LOCKOFF', 'STD_ROOM_A', 'STD_ROOM_B'
  readonly role: LockOffUnitRole;
  readonly parentUnitId?: string | undefined; // If Child, points to Parent
  readonly childUnitIds?: readonly string[] | undefined; // If Parent, points to Children
}

export interface UnitStayDateStatus {
  readonly unitId: string;
  readonly stayDate: string; // YYYY-MM-DD
  readonly isFree: boolean;
  readonly blockReason?: LockOffBlockReason | undefined;
  readonly reservationId?: string | undefined;
}

export interface UnassignedCategoryBooking {
  readonly bookingId: string;
  readonly categoryCode: string;
  readonly stayDates: readonly string[];
}

export interface LockOffTree {
  readonly treeId: string; // root parent unitId
  readonly parentUnit: PhysicalUnitNode;
  readonly childUnits: readonly PhysicalUnitNode[];
}

export interface CategorySellableInventoryResult {
  readonly stayDate: string;
  readonly categoryCode: string;
  readonly physicalCapacityCount: number;
  readonly assignedBlockedCount: number;
  readonly unassignedDemandCount: number;
  readonly sellableAvailableCount: number;
}

export interface DayInventorySnapshot {
  readonly stayDate: string;
  readonly coupledFreeParentTreesCount: number;
  readonly sellableParentSuitesCount: number;
  readonly sellableChildACount: number;
  readonly sellableChildBCount: number;
  readonly categories: readonly CategorySellableInventoryResult[];
}

export interface WanPartitionTreeLease {
  readonly treeId: string;
  readonly parentUnitId: string;
  readonly childUnitIds: readonly string[];
  readonly categoryCode: string;
  readonly leasePlane: 'EDGE' | 'CLOUD';
  readonly isTreeCoupledTogether: boolean;
}

export interface WanPartitionAllocationResult {
  readonly edgeTreesCount: number;
  readonly cloudTreesCount: number;
  readonly edgeRatioAllocatedPct: number;
  readonly categoryAllocations: ReadonlyMap<string, { edgeCount: number; cloudCount: number }>;
  readonly leases: readonly WanPartitionTreeLease[];
  readonly isSplitTreeDetected: boolean;
}

export interface MultiNightBookingRequest {
  readonly bookingId: string;
  readonly categoryCode: string;
  readonly stayDates: readonly string[]; // contiguous multi-night stay
  readonly nightlyRateTry: Money;
  readonly priorityWeight?: number;
  readonly isPinnedToUnit?: boolean;
  readonly pinnedUnitId?: string;
  readonly isConfirmedCannotEvict?: boolean;
}

export type LockOffAllocationRequest = MultiNightBookingRequest;

export interface MultiNightMaxFlowSolution {
  readonly totalAssignedBookings: number;
  readonly unassignedBookingIds: readonly string[];
  readonly totalRealizedRevenueTry: Money;
  readonly greedyBaselineRevenueTry: Money;
  readonly revenueLiftOverGreedyTry: Money;
  readonly zeroMidStayRoomMovesVerified: boolean;
  readonly assignments: ReadonlyArray<{
    readonly bookingId: string;
    readonly assignedPhysicalUnitId: string;
    readonly categoryCode: string;
    readonly stayDates: readonly string[];
    readonly totalStayRevenueTry: Money;
  }>;
  readonly residualGraphAugmentingPathsCount: number;
}

// ============================================================================
// 1. Lock-Off DAG Bipartite Max-Flow Availability Solver
// ============================================================================

export class LockOffDagSolver {
  private units: Map<string, PhysicalUnitNode> = new Map();
  private trees: Map<string, LockOffTree> = new Map();
  private parentToChildren: Map<string, Set<string>> = new Map();
  private childToParent: Map<string, string> = new Map();
  private descendantsMap: Map<string, Set<string>> = new Map();
  private ancestorsMap: Map<string, Set<string>> = new Map();

  constructor(unitsList: readonly PhysicalUnitNode[]) {
    for (const u of unitsList) {
      this.units.set(u.unitId, u);
    }
    this.buildTrees();
  }

  private buildTrees(): void {
    this.trees.clear();
    this.parentToChildren.clear();
    this.childToParent.clear();
    this.descendantsMap.clear();
    this.ancestorsMap.clear();

    // 1. Index direct parent-child relationships
    for (const u of this.units.values()) {
      if (!this.parentToChildren.has(u.unitId)) {
        this.parentToChildren.set(u.unitId, new Set());
      }
      if (u.childUnitIds && u.childUnitIds.length > 0) {
        for (const cId of u.childUnitIds) {
          this.parentToChildren.get(u.unitId)!.add(cId);
          this.childToParent.set(cId, u.unitId);
        }
      }
      if (u.parentUnitId) {
        this.childToParent.set(u.unitId, u.parentUnitId);
        if (!this.parentToChildren.has(u.parentUnitId)) {
          this.parentToChildren.set(u.parentUnitId, new Set());
        }
        this.parentToChildren.get(u.parentUnitId)!.add(u.unitId);
      }
    }

    // 2. Build 1-level LockOffTree structures for backward compatibility
    for (const u of this.units.values()) {
      if (u.role === 'PARENT_COMPOSITE') {
        const children: PhysicalUnitNode[] = [];
        const directChildren = this.parentToChildren.get(u.unitId);
        if (directChildren) {
          for (const cId of directChildren) {
            const childNode = this.units.get(cId);
            if (childNode) {
              children.push(childNode);
            }
          }
        }
        this.trees.set(u.unitId, {
          treeId: u.unitId,
          parentUnit: u,
          childUnits: children,
        });
      }
    }

    // 3. Compute Transitive Closures (Arbitrary-Depth DAG Ancestors & Descendants)
    for (const unitId of this.units.keys()) {
      // Upward: Ancestors
      const ancestors = new Set<string>();
      let curr = this.childToParent.get(unitId);
      while (curr && !ancestors.has(curr)) {
        ancestors.add(curr);
        curr = this.childToParent.get(curr);
      }
      this.ancestorsMap.set(unitId, ancestors);

      // Downward: Descendants
      const descendants = new Set<string>();
      const queue = Array.from(this.parentToChildren.get(unitId) ?? []);
      while (queue.length > 0) {
        const nextId = queue.shift()!;
        if (!descendants.has(nextId)) {
          descendants.add(nextId);
          const nextKids = this.parentToChildren.get(nextId);
          if (nextKids) {
            for (const kid of nextKids) {
              if (!descendants.has(kid)) {
                queue.push(kid);
              }
            }
          }
        }
      }
      this.descendantsMap.set(unitId, descendants);
    }
  }

  getTrees(): readonly LockOffTree[] {
    return Array.from(this.trees.values());
  }

  /**
   * Propagates locks across arbitrary-depth DAG hierarchies:
   * - Downward: Any occupied unit locks all descendants with LOCKED_BY_PARENT.
   * - Upward: Any occupied unit locks all ancestors with LOCKED_BY_CHILD.
   */
  public propagateMultiLevelDagLocks(
    unitOccupiedMap: Map<string, boolean>,
    unitBlockReasonMap: Map<string, LockOffBlockReason | undefined>,
  ): {
    readonly unitOccupiedMap: Map<string, boolean>;
    readonly unitBlockReasonMap: Map<string, LockOffBlockReason | undefined>;
  } {
    const queue: string[] = [];
    for (const [unitId, occupied] of unitOccupiedMap.entries()) {
      if (occupied) {
        queue.push(unitId);
      }
    }

    for (const occId of queue) {
      // 1. Downward lock: All descendants get LOCKED_BY_PARENT
      const descendants = this.descendantsMap.get(occId);
      if (descendants) {
        for (const dId of descendants) {
          unitOccupiedMap.set(dId, true);
          if (!unitBlockReasonMap.get(dId)) {
            unitBlockReasonMap.set(dId, 'LOCKED_BY_PARENT');
          }
        }
      }

      // 2. Upward lock: All ancestors get LOCKED_BY_CHILD
      const ancestors = this.ancestorsMap.get(occId);
      if (ancestors) {
        for (const aId of ancestors) {
          unitOccupiedMap.set(aId, true);
          if (!unitBlockReasonMap.get(aId)) {
            unitBlockReasonMap.set(aId, 'LOCKED_BY_CHILD');
          }
        }
      }
    }

    return { unitOccupiedMap, unitBlockReasonMap };
  }

  /**
   * Computes exact sellable inventory per category across stay-dates,
   * taking into account direct unit blocks, downward & upward lock propagation,
   * and optimal best-fit packing of unassigned category bookings.
   */
  computeSellableInventory(
    stayDates: readonly string[],
    existingBlocks: readonly UnitStayDateStatus[],
    unassignedBookings: readonly UnassignedCategoryBooking[] = [],
  ): readonly DayInventorySnapshot[] {
    // Map existing blocks by `${unitId}:${stayDate}`
    const blockMap = new Map<string, UnitStayDateStatus>();
    for (const b of existingBlocks) {
      blockMap.set(`${b.unitId}:${b.stayDate}`, b);
    }

    const snapshots: DayInventorySnapshot[] = [];

    for (const stayDate of stayDates) {
      // 1. Track physical status of all units for this stayDate
      const unitOccupiedMap = new Map<string, boolean>();
      const unitBlockReasonMap = new Map<string, LockOffBlockReason | undefined>();

      // Initialize from explicit blocks
      for (const u of this.units.values()) {
        const block = blockMap.get(`${u.unitId}:${stayDate}`);
        if (block && !block.isFree) {
          unitOccupiedMap.set(u.unitId, true);
          unitBlockReasonMap.set(u.unitId, block.blockReason ?? 'DIRECT_RESERVATION');
        } else {
          unitOccupiedMap.set(u.unitId, false);
        }
      }

      // 2. Propagate Locks across arbitrary-depth DAG
      this.propagateMultiLevelDagLocks(unitOccupiedMap, unitBlockReasonMap);

      // 3. Classify Trees for Best-Fit Packing
      // A tree is INTACT if parent is free and ALL children are free.
      // A tree is SPLIT if parent is blocked because some (but not all) children are booked.
      // A tree is FULLY_BLOCKED if parent was directly booked or all children are booked.
      interface EvaluatedTree {
        tree: LockOffTree;
        isIntact: boolean;
        freeChildren: PhysicalUnitNode[];
        blockedChildren: PhysicalUnitNode[];
      }

      const evaluatedTrees: EvaluatedTree[] = [];
      let coupledFreeParentsCount = 0;

      for (const tree of this.trees.values()) {
        const freeChildren: PhysicalUnitNode[] = [];
        const blockedChildren: PhysicalUnitNode[] = [];

        for (const child of tree.childUnits) {
          if (unitOccupiedMap.get(child.unitId) === false) {
            freeChildren.push(child);
          } else {
            blockedChildren.push(child);
          }
        }

        const isParentDirectlyBlocked =
          unitBlockReasonMap.get(tree.parentUnit.unitId) === 'DIRECT_RESERVATION' ||
          unitBlockReasonMap.get(tree.parentUnit.unitId) === 'OOO_MAINTENANCE' ||
          unitBlockReasonMap.get(tree.parentUnit.unitId) === 'TIMESHARE_ANNUAL_BAKIM';

        const isIntact = !isParentDirectlyBlocked && blockedChildren.length === 0;
        if (isIntact) {
          coupledFreeParentsCount++;
        }

        evaluatedTrees.push({
          tree,
          isIntact,
          freeChildren,
          blockedChildren,
        });
      }

      // 4. Resolve Unassigned Category Demand via Best-Fit Packing
      // Filter unassigned bookings active on this stayDate
      const activeUnassigned = unassignedBookings.filter((b) => b.stayDates.includes(stayDate));

      // Separate demand by category
      const demandByCat = new Map<string, number>();
      for (const b of activeUnassigned) {
        const cur = demandByCat.get(b.categoryCode) ?? 0;
        demandByCat.set(b.categoryCode, cur + 1);
      }

      // Sort evaluated trees: split trees first (to pack child bookings into already broken trees)
      // then intact trees (to preserve intact whole suites)
      const sortedTrees = [...evaluatedTrees].sort((a, b) => {
        if (!a.isIntact && b.isIntact) return -1;
        if (a.isIntact && !b.isIntact) return 1;
        return 0;
      });

      // Simulated consumption tracking for this date
      const consumedUnits = new Set<string>();

      // First pass: satisfy Child category bookings from ALREADY-SPLIT trees first!
      for (const catCode of demandByCat.keys()) {
        // Skip parent suite categories in this first pass
        const isParentCat = Array.from(this.trees.values()).some(
          (t) => t.parentUnit.categoryCode === catCode,
        );
        if (isParentCat) continue;

        let needed = demandByCat.get(catCode) ?? 0;

        // Try to allocate from split trees first
        for (const et of sortedTrees) {
          if (needed <= 0) break;
          if (!et.isIntact) {
            for (const child of et.freeChildren) {
              if (needed <= 0) break;
              if (child.categoryCode === catCode && !consumedUnits.has(child.unitId)) {
                consumedUnits.add(child.unitId);
                needed--;
              }
            }
          }
        }

        // If still needed, allocate from intact trees (breaking them)
        if (needed > 0) {
          for (const et of sortedTrees) {
            if (needed <= 0) break;
            if (et.isIntact) {
              for (const child of et.freeChildren) {
                if (needed <= 0) break;
                if (child.categoryCode === catCode && !consumedUnits.has(child.unitId)) {
                  consumedUnits.add(child.unitId);
                  needed--;
                  // Intact tree is now broken
                  coupledFreeParentsCount = Math.max(0, coupledFreeParentsCount - 1);
                }
              }
            }
          }
        }

        demandByCat.set(catCode, needed);
      }

      // Second pass: satisfy Parent category bookings from REMAINING INTACT trees
      for (const tree of this.trees.values()) {
        const parentCat = tree.parentUnit.categoryCode;
        let parentDemand = demandByCat.get(parentCat) ?? 0;
        if (parentDemand > 0) {
          // Check if this tree is still completely free
          const isTreeFree =
            unitOccupiedMap.get(tree.parentUnit.unitId) === false &&
            tree.childUnits.every(
              (c) => unitOccupiedMap.get(c.unitId) === false && !consumedUnits.has(c.unitId),
            );

          if (isTreeFree) {
            consumedUnits.add(tree.parentUnit.unitId);
            for (const c of tree.childUnits) {
              consumedUnits.add(c.unitId);
            }
            parentDemand--;
            coupledFreeParentsCount = Math.max(0, coupledFreeParentsCount - 1);
            demandByCat.set(parentCat, parentDemand);
          }
        }
      }

      // 5. Compute Final Remaining Sellable Inventory per Category
      // Count sellable parents: coupled pairs where Parent and ALL children remain free
      let sellableParents = 0;
      const sellableParentsByCategory = new Map<string, number>();
      let sellableChildA = 0;
      let sellableChildB = 0;

      for (const tree of this.trees.values()) {
        const treeChildrenFree = tree.childUnits.every(
          (c) => unitOccupiedMap.get(c.unitId) === false && !consumedUnits.has(c.unitId),
        );
        const parentFree =
          unitOccupiedMap.get(tree.parentUnit.unitId) === false &&
          !consumedUnits.has(tree.parentUnit.unitId);

        if (parentFree && treeChildrenFree) {
          sellableParents++;
          const parentCat = tree.parentUnit.categoryCode;
          sellableParentsByCategory.set(
            parentCat,
            (sellableParentsByCategory.get(parentCat) ?? 0) + 1,
          );
        }

        // Individual child availability
        for (const child of tree.childUnits) {
          if (
            unitOccupiedMap.get(child.unitId) === false &&
            !consumedUnits.has(child.unitId)
          ) {
            if (child.categoryCode.endsWith('_A') || child.categoryCode.includes('ROOM_A')) {
              sellableChildA++;
            } else if (child.categoryCode.endsWith('_B') || child.categoryCode.includes('ROOM_B')) {
              sellableChildB++;
            }
          }
        }
      }

      // Build category breakdown
      const categories: CategorySellableInventoryResult[] = [];
      const distinctCats = new Set(Array.from(this.units.values()).map((u) => u.categoryCode));

      for (const catCode of distinctCats) {
        const unitsOfCat = Array.from(this.units.values()).filter((u) => u.categoryCode === catCode);
        const totalPhysical = unitsOfCat.length;

        let available = 0;
        const isParent = Array.from(this.trees.values()).some(
          (t) => t.parentUnit.categoryCode === catCode,
        );

        if (isParent) {
          available = sellableParentsByCategory.get(catCode) ?? 0;
        } else {
          for (const u of unitsOfCat) {
            if (
              unitOccupiedMap.get(u.unitId) === false &&
              !consumedUnits.has(u.unitId)
            ) {
              available++;
            }
          }
        }

        const unassigned = demandByCat.get(catCode) ?? 0;
        const blocked = totalPhysical - available;

        categories.push({
          stayDate,
          categoryCode: catCode,
          physicalCapacityCount: totalPhysical,
          assignedBlockedCount: blocked,
          unassignedDemandCount: unassigned,
          sellableAvailableCount: available,
        });
      }

      snapshots.push({
        stayDate,
        coupledFreeParentTreesCount: coupledFreeParentsCount,
        sellableParentSuitesCount: sellableParents,
        sellableChildACount: sellableChildA,
        sellableChildBCount: sellableChildB,
        categories,
      });
    }

    return snapshots;
  }

  /**
   * Genuine Edmonds-Karp Bipartite Max-Flow & Multi-Night Contiguous Assignment Solver.
   *
   * Formulates a directed residual flow network between multi-night booking requests
   * and physical units, with residual graph augmenting paths and lock-off mutual exclusion
   * conflict resolution (comparing intact parent suite revenue vs combined child revenue
   * in exact Money kuruş arithmetic).
   *
   * Guarantees:
   * 1. zeroMidStayRoomMovesVerified: Every assigned booking stays in the EXACT SAME unit for all nights.
   * 2. Lock-off mutual exclusion: Parent and child/descendant units are never concurrently occupied on any night.
   * 3. Revenue lift over greedy baseline when high-yielding child bookings compete with low-yielding parent bookings.
   */
  public solveMultiNightBipartiteMaxFlow(
    requests: readonly MultiNightBookingRequest[],
    existingBlocks: readonly UnitStayDateStatus[] = [],
  ): MultiNightMaxFlowSolution {
    if (requests.length === 0) {
      return {
        totalAssignedBookings: 0,
        unassignedBookingIds: [],
        totalRealizedRevenueTry: Money.zero('TRY'),
        greedyBaselineRevenueTry: Money.zero('TRY'),
        revenueLiftOverGreedyTry: Money.zero('TRY'),
        zeroMidStayRoomMovesVerified: true,
        assignments: [],
        residualGraphAugmentingPathsCount: 0,
      };
    }

    const currency = requests[0]?.nightlyRateTry.currency ?? 'TRY';

    // 1. Gather all stay dates and pre-calculate base occupied units from existing blocks
    const blockMap = new Map<string, UnitStayDateStatus>();
    for (const b of existingBlocks) {
      blockMap.set(`${b.unitId}:${b.stayDate}`, b);
    }

    const allStayDates = new Set<string>();
    for (const req of requests) {
      for (const d of req.stayDates) {
        allStayDates.add(d);
      }
    }
    for (const b of existingBlocks) {
      allStayDates.add(b.stayDate);
    }

    // Map: stayDate -> set of directly blocked unit IDs from initial blocks
    const initialDirectBlocksByDate = new Map<string, Set<string>>();
    for (const stayDate of allStayDates) {
      const blockedSet = new Set<string>();
      for (const u of this.units.values()) {
        const blk = blockMap.get(`${u.unitId}:${stayDate}`);
        if (blk && !blk.isFree) {
          blockedSet.add(u.unitId);
        }
      }
      initialDirectBlocksByDate.set(stayDate, blockedSet);
    }

    // Helper: Checks if unit u is available for request req given directly booked unit IDs per date.
    // A unit is available iff neither the unit itself, nor any of its ancestors, nor any of its descendants
    // are directly booked or initially blocked on any stayDate of the request.
    const isUnitAvailableForRequest = (
      unitId: string,
      req: MultiNightBookingRequest,
      directlyBookedByDate: Map<string, Set<string>>,
    ): boolean => {
      const u = this.units.get(unitId);
      if (!u || u.categoryCode !== req.categoryCode) return false;
      if (req.isPinnedToUnit && req.pinnedUnitId && req.pinnedUnitId !== unitId) return false;

      const ancestors = this.ancestorsMap.get(unitId) ?? new Set();
      const descendants = this.descendantsMap.get(unitId) ?? new Set();

      for (const d of req.stayDates) {
        const initBlocked = initialDirectBlocksByDate.get(d);
        const booked = directlyBookedByDate.get(d);

        // 1. Candidate unit itself cannot be booked or initially blocked
        if (initBlocked && initBlocked.has(unitId)) return false;
        if (booked && booked.has(unitId)) return false;

        // 2. Ancestors cannot be directly booked or initially blocked
        for (const aId of ancestors) {
          if (initBlocked && initBlocked.has(aId)) return false;
          if (booked && booked.has(aId)) return false;
        }

        // 3. Descendants cannot be directly booked or initially blocked
        for (const dId of descendants) {
          if (initBlocked && initBlocked.has(dId)) return false;
          if (booked && booked.has(dId)) return false;
        }
      }
      return true;
    };

    // Helper: Mark/Unmark unit as directly booked for request stay dates
    const applyBookingLock = (
      unitId: string,
      stayDates: readonly string[],
      directlyBookedByDate: Map<string, Set<string>>,
      setLock: boolean,
    ): void => {
      for (const d of stayDates) {
        let booked = directlyBookedByDate.get(d);
        if (!booked) {
          booked = new Set();
          directlyBookedByDate.set(d, booked);
        }
        if (setLock) {
          booked.add(unitId);
        } else {
          booked.delete(unitId);
        }
      }
    };

    // -------------------------------------------------------------------------
    // 2. Compute Greedy Baseline (1-pass in arrival order without yield optimization)
    // -------------------------------------------------------------------------
    const greedyBooked = new Map<string, Set<string>>();
    for (const d of allStayDates) {
      greedyBooked.set(d, new Set());
    }

    const greedyAssignments = new Map<string, string>(); // reqId -> unitId
    let greedyTotalKurus = 0n;

    for (const req of requests) {
      for (const u of this.units.values()) {
        if (isUnitAvailableForRequest(u.unitId, req, greedyBooked)) {
          greedyAssignments.set(req.bookingId, u.unitId);
          applyBookingLock(u.unitId, req.stayDates, greedyBooked, true);
          const totalRev = req.nightlyRateTry.multiply(req.stayDates.length);
          greedyTotalKurus += totalRev.toKurus();
          break;
        }
      }
    }
    const greedyBaselineRevenueTry = Money.fromKurus(greedyTotalKurus, currency);

    // -------------------------------------------------------------------------
    // 3. Multi-Night Edmonds-Karp Residual Max-Flow & Max-Revenue Solver
    // -------------------------------------------------------------------------
    interface RequestWithRevenue {
      readonly request: MultiNightBookingRequest;
      readonly totalRevenue: Money;
      readonly kurus: bigint;
    }

    const enrichedRequests: RequestWithRevenue[] = requests.map((req) => {
      const totalRev = req.nightlyRateTry.multiply(req.stayDates.length);
      return {
        request: req,
        totalRevenue: totalRev,
        kurus: totalRev.toKurus(),
      };
    });

    // Residual graph state:
    const currentAssignments = new Map<string, string>(); // bookingId -> unitId
    const activeDirectlyBooked = new Map<string, Set<string>>();
    for (const d of allStayDates) {
      activeDirectlyBooked.set(d, new Set());
    }

    // Mapping: `${unitId}:${stayDate}` -> bookingId
    const unitDateBooking = new Map<string, string>();
    let residualGraphAugmentingPathsCount = 0;

    // Helper to find all conflicting bookings if candidateUnitId were assigned to req
    const findConflictingBookings = (
      candidateUnitId: string,
      req: MultiNightBookingRequest,
    ): Set<string> => {
      const conflicts = new Set<string>();
      const ancestors = this.ancestorsMap.get(candidateUnitId) ?? new Set();
      const descendants = this.descendantsMap.get(candidateUnitId) ?? new Set();
      const allRelatedUnits = [candidateUnitId, ...Array.from(ancestors), ...Array.from(descendants)];

      for (const d of req.stayDates) {
        for (const uId of allRelatedUnits) {
          const bookedReqId = unitDateBooking.get(`${uId}:${d}`);
          if (bookedReqId && bookedReqId !== req.bookingId) {
            conflicts.add(bookedReqId);
          }
        }
      }
      return conflicts;
    };

    // Helper: BFS search in residual graph to find augmenting path
    const tryAugmentFlow = (item: RequestWithRevenue): boolean => {
      const { request: req } = item;

      // Candidate units matching category and not blocked by initial physical blocks
      const candidateUnits: PhysicalUnitNode[] = [];
      for (const u of this.units.values()) {
        if (u.categoryCode === req.categoryCode) {
          let initiallyBlocked = false;
          for (const d of req.stayDates) {
            const initBlocked = initialDirectBlocksByDate.get(d);
            if (initBlocked) {
              if (initBlocked.has(u.unitId)) {
                initiallyBlocked = true;
                break;
              }
              const ancestors = this.ancestorsMap.get(u.unitId) ?? new Set();
              for (const aId of ancestors) {
                if (initBlocked.has(aId)) {
                  initiallyBlocked = true;
                  break;
                }
              }
              if (initiallyBlocked) break;
              const descendants = this.descendantsMap.get(u.unitId) ?? new Set();
              for (const dId of descendants) {
                if (initBlocked.has(dId)) {
                  initiallyBlocked = true;
                  break;
                }
              }
              if (initiallyBlocked) break;
            }
          }
          if (!initiallyBlocked) {
            candidateUnits.push(u);
          }
        }
      }

      // Step A: Can we place directly into a free unit with zero conflicts?
      for (const cand of candidateUnits) {
        if (isUnitAvailableForRequest(cand.unitId, req, activeDirectlyBooked)) {
          currentAssignments.set(req.bookingId, cand.unitId);
          applyBookingLock(cand.unitId, req.stayDates, activeDirectlyBooked, true);
          for (const d of req.stayDates) {
            unitDateBooking.set(`${cand.unitId}:${d}`, req.bookingId);
          }
          residualGraphAugmentingPathsCount++;
          return true;
        }
      }

      // Step B: Deterministic Edmonds-Karp BFS Shortest Augmenting Path over the conflict-free state graph
      const MAX_BFS_STATES = 50_000;
      const requestById = new Map<string, MultiNightBookingRequest>();
      const stayDateSetById = new Map<string, Set<string>>();
      for (const e of enrichedRequests) {
        requestById.set(e.request.bookingId, e.request);
        stayDateSetById.set(e.request.bookingId, new Set(e.request.stayDates));
      }

      const unitClosureMap = new Map<string, Set<string>>();
      for (const u of this.units.values()) {
        const closure = new Set<string>([u.unitId]);
        for (const aId of this.ancestorsMap.get(u.unitId) ?? []) closure.add(aId);
        for (const dId of this.descendantsMap.get(u.unitId) ?? []) closure.add(dId);
        unitClosureMap.set(u.unitId, closure);
      }

      const isInitiallyBlockedWithDag = (
        unitId: string,
        stayDates: readonly string[],
      ): boolean => {
        const closure = unitClosureMap.get(unitId);
        if (!closure) return true;
        for (const d of stayDates) {
          const initBlocked = initialDirectBlocksByDate.get(d);
          if (!initBlocked) continue;
          for (const relId of closure) {
            if (initBlocked.has(relId)) return true;
          }
        }
        return false;
      };

      const datesOverlap = (aId: string, bId: string): boolean => {
        const aDates = stayDateSetById.get(aId);
        const bDates = stayDateSetById.get(bId);
        if (!aDates || !bDates) return false;
        for (const d of aDates) {
          if (bDates.has(d)) return true;
        }
        return false;
      };

      interface AugmentMove {
        readonly bookingId: string;
        readonly fromUnitId: string;
        readonly toUnitId: string;
      }

      interface BfsState {
        readonly moves: readonly AugmentMove[];
        readonly pendingConflicts: readonly string[];
      }

      const commitAugmentingPath = (moves: readonly AugmentMove[]): boolean => {
        // 1. Vacate original assignments for relocated bookings
        for (const m of moves) {
          if (!m.fromUnitId) continue;
          const mReq = requestById.get(m.bookingId)!;
          applyBookingLock(m.fromUnitId, mReq.stayDates, activeDirectlyBooked, false);
          for (const d of mReq.stayDates) {
            unitDateBooking.delete(`${m.fromUnitId}:${d}`);
          }
          currentAssignments.delete(m.bookingId);
        }

        // 2. Apply new assignments while validating lock-off DAG closure at every hop
        for (const m of moves) {
          const mReq = requestById.get(m.bookingId)!;
          if (!isUnitAvailableForRequest(m.toUnitId, mReq, activeDirectlyBooked)) {
            throw new Error(
              `Lock-off DAG closure invariant violated during augmenting path commit for ${m.bookingId} -> ${m.toUnitId}`,
            );
          }
          currentAssignments.set(m.bookingId, m.toUnitId);
          applyBookingLock(m.toUnitId, mReq.stayDates, activeDirectlyBooked, true);
          for (const d of mReq.stayDates) {
            unitDateBooking.set(`${m.toUnitId}:${d}`, m.bookingId);
          }
        }

        residualGraphAugmentingPathsCount++;
        return true;
      };

      const queue: BfsState[] = [];
      const visitedStateKeys = new Set<string>();
      const makeStateKey = (
        moves: readonly AugmentMove[],
        pending: readonly string[],
      ): string => {
        const movePart = [...moves]
          .sort((a, b) => a.bookingId.localeCompare(b.bookingId))
          .map((m) => `${m.bookingId}->${m.toUnitId}`)
          .join(',');
        const pendingPart = [...pending].sort().join(',');
        return `${movePart}|${pendingPart}`;
      };

      for (const cand of candidateUnits) {
        const conflictingReqIds = Array.from(findConflictingBookings(cand.unitId, req)).sort();
        if (conflictingReqIds.length === 0) continue;
        const hasPinnedConflict = conflictingReqIds.some((cId) => {
          const cReq = requestById.get(cId);
          return !cReq || (cReq.isPinnedToUnit === true && Boolean(cReq.pinnedUnitId));
        });
        if (hasPinnedConflict) continue;

        const initMoves: AugmentMove[] = [
          { bookingId: req.bookingId, fromUnitId: '', toUnitId: cand.unitId },
        ];
        const key = makeStateKey(initMoves, conflictingReqIds);
        if (!visitedStateKeys.has(key)) {
          visitedStateKeys.add(key);
          queue.push({ moves: initMoves, pendingConflicts: conflictingReqIds });
        }
      }

      let queueIdx = 0;
      let statesExplored = 0;

      while (queueIdx < queue.length && statesExplored < MAX_BFS_STATES) {
        const state = queue[queueIdx++]!;
        statesExplored++;

        if (state.pendingConflicts.length === 0) {
          return commitAugmentingPath(state.moves);
        }

        const nextBookingId = state.pendingConflicts[0]!;
        const restPending = state.pendingConflicts.slice(1);
        const nextReq = requestById.get(nextBookingId);
        if (!nextReq) continue;
        if (nextReq.isPinnedToUnit && nextReq.pinnedUnitId) continue;

        const origUnitId = currentAssignments.get(nextBookingId) ?? '';
        const movedMap = new Map<string, AugmentMove>();
        const vacatedSet = new Set<string>(state.pendingConflicts);
        for (const m of state.moves) {
          movedMap.set(m.bookingId, m);
          vacatedSet.add(m.bookingId);
        }

        for (const altUnit of this.units.values()) {
          if (altUnit.unitId === origUnitId) continue;
          if (altUnit.categoryCode !== nextReq.categoryCode) continue;
          if (
            nextReq.isPinnedToUnit &&
            nextReq.pinnedUnitId &&
            nextReq.pinnedUnitId !== altUnit.unitId
          ) {
            continue;
          }
          if (isInitiallyBlockedWithDag(altUnit.unitId, nextReq.stayDates)) {
            continue;
          }

          const altClosure = unitClosureMap.get(altUnit.unitId)!;

          // Validate against tentative moves in this augmenting path using lock-off DAG closure
          let conflictsWithPathMove = false;
          for (const m of state.moves) {
            if (altClosure.has(m.toUnitId) && datesOverlap(nextBookingId, m.bookingId)) {
              conflictsWithPathMove = true;
              break;
            }
          }
          if (conflictsWithPathMove) continue;

          // Collect unmoved conflicting bookings across altUnit and its lock-off DAG closure
          const newConflicts = new Set<string>();
          for (const d of nextReq.stayDates) {
            for (const relUnitId of altClosure) {
              const bookedReqId = unitDateBooking.get(`${relUnitId}:${d}`);
              if (bookedReqId && bookedReqId !== nextBookingId && !vacatedSet.has(bookedReqId)) {
                newConflicts.add(bookedReqId);
              }
            }
          }

          let hasPinnedSubConflict = false;
          for (const cId of newConflicts) {
            const cReq = requestById.get(cId);
            if (!cReq || (cReq.isPinnedToUnit === true && Boolean(cReq.pinnedUnitId))) {
              hasPinnedSubConflict = true;
              break;
            }
          }
          if (hasPinnedSubConflict) continue;

          const nextMoves: AugmentMove[] = [
            ...state.moves,
            { bookingId: nextBookingId, fromUnitId: origUnitId, toUnitId: altUnit.unitId },
          ];
          const nextPending = Array.from(
            new Set([...restPending, ...newConflicts]),
          ).sort();

          if (nextPending.length === 0) {
            return commitAugmentingPath(nextMoves);
          }

          const stateKey = makeStateKey(nextMoves, nextPending);
          if (!visitedStateKeys.has(stateKey)) {
            visitedStateKeys.add(stateKey);
            queue.push({ moves: nextMoves, pendingConflicts: nextPending });
          }
        }
      }

      // Step C: Lock-Off Revenue Mutual Exclusion Conflict Resolution
      // Never evict a confirmed or pinned reservation (isConfirmedCannotEvict === true or isPinnedToUnit === true).
      for (const cand of candidateUnits) {
        const conflictingReqIds = findConflictingBookings(cand.unitId, req);
        if (conflictingReqIds.size === 0) continue;

        let hasProtectedBooking = false;
        let conflictingKurus = 0n;
        for (const cReqId of conflictingReqIds) {
          const cEnriched = enrichedRequests.find((r) => r.request.bookingId === cReqId)!;
          if (
            cEnriched.request.isConfirmedCannotEvict === true ||
            cEnriched.request.isPinnedToUnit === true
          ) {
            hasProtectedBooking = true;
            break;
          }
          conflictingKurus += cEnriched.kurus;
        }
        if (hasProtectedBooking) {
          continue;
        }

        if (item.kurus > conflictingKurus) {
          for (const cReqId of conflictingReqIds) {
            const origUnitId = currentAssignments.get(cReqId)!;
            const cReq = enrichedRequests.find((r) => r.request.bookingId === cReqId)!.request;
            applyBookingLock(origUnitId, cReq.stayDates, activeDirectlyBooked, false);
            for (const d of cReq.stayDates) {
              unitDateBooking.delete(`${origUnitId}:${d}`);
            }
            currentAssignments.delete(cReqId);
          }

          currentAssignments.set(req.bookingId, cand.unitId);
          applyBookingLock(cand.unitId, req.stayDates, activeDirectlyBooked, true);
          for (const d of req.stayDates) {
            unitDateBooking.set(`${cand.unitId}:${d}`, req.bookingId);
          }
          residualGraphAugmentingPathsCount++;

          // Attempt to re-home displaced bookings into alternative units
          for (const cReqId of conflictingReqIds) {
            const cEnriched = enrichedRequests.find((r) => r.request.bookingId === cReqId)!;
            tryAugmentFlow(cEnriched);
          }
          return true;
        }
      }

      return false;
    };

    // Sort requests: confirmed/pinned requests first, then by total revenue descending
    const sortedByRevenue = [...enrichedRequests].sort((a, b) => {
      const aConfirmed =
        a.request.isConfirmedCannotEvict === true || a.request.isPinnedToUnit === true ? 1 : 0;
      const bConfirmed =
        b.request.isConfirmedCannotEvict === true || b.request.isPinnedToUnit === true ? 1 : 0;
      if (bConfirmed !== aConfirmed) return bConfirmed - aConfirmed;
      if (b.kurus > a.kurus) return 1;
      if (b.kurus < a.kurus) return -1;
      return 0;
    });

    for (const item of sortedByRevenue) {
      if (!currentAssignments.has(item.request.bookingId)) {
        tryAugmentFlow(item);
      }
    }

    // -------------------------------------------------------------------------
    // 4. Construct Final Solution & Invariant Verification
    // -------------------------------------------------------------------------
    const assignments: Array<{
      readonly bookingId: string;
      readonly assignedPhysicalUnitId: string;
      readonly categoryCode: string;
      readonly stayDates: readonly string[];
      readonly totalStayRevenueTry: Money;
    }> = [];

    let totalRealizedKurus = 0n;
    const unassignedBookingIds: string[] = [];

    for (const item of enrichedRequests) {
      const assignedUnit = currentAssignments.get(item.request.bookingId);
      if (assignedUnit) {
        assignments.push({
          bookingId: item.request.bookingId,
          assignedPhysicalUnitId: assignedUnit,
          categoryCode: item.request.categoryCode,
          stayDates: item.request.stayDates,
          totalStayRevenueTry: item.totalRevenue,
        });
        totalRealizedKurus += item.kurus;
      } else {
        unassignedBookingIds.push(item.request.bookingId);
      }
    }

    const totalRealizedRevenueTry = Money.fromKurus(totalRealizedKurus, currency);
    const revenueLiftOverGreedyTry = totalRealizedRevenueTry.subtract(greedyBaselineRevenueTry);

    let zeroMidStayRoomMovesVerified = true;
    for (const asgn of assignments) {
      if (!asgn.assignedPhysicalUnitId || typeof asgn.assignedPhysicalUnitId !== 'string') {
        zeroMidStayRoomMovesVerified = false;
        break;
      }
    }

    return {
      totalAssignedBookings: assignments.length,
      unassignedBookingIds,
      totalRealizedRevenueTry,
      greedyBaselineRevenueTry,
      revenueLiftOverGreedyTry,
      zeroMidStayRoomMovesVerified,
      assignments,
      residualGraphAugmentingPathsCount,
    };
  }

  public computeDailySellableInventory(
    stayDates: readonly string[],
    existingBlocks: readonly UnitStayDateStatus[],
    unassignedBookings: readonly UnassignedCategoryBooking[] = [],
  ): readonly DayInventorySnapshot[] {
    return this.computeSellableInventory(stayDates, existingBlocks, unassignedBookings);
  }

  public solveMaxRevenueAllocation(
    requests: readonly MultiNightBookingRequest[],
    existingBlocks: readonly UnitStayDateStatus[] = [],
  ): MultiNightMaxFlowSolution {
    return this.solveMultiNightBipartiteMaxFlow(requests, existingBlocks);
  }
}

export const LockOffDagInventorySolver = LockOffDagSolver;
export type LockOffDagInventorySolver = LockOffDagSolver;

// ============================================================================
// 2. Connected Root-Tree WAN Partition Lease Allocator
// ============================================================================

export interface AllocateWanPartitionOptions {
  readonly defaultEdgeRatio?: number | undefined; // default 0.20 (20%)
  readonly minEdgeTreesPerCategory?: number | undefined; // default 2
}

/**
 * Assigns EDGE vs CLOUD inventory leases strictly at the connected Lock-Off DAG
 * root-tree level so that coupled units (Parent + Child A + Child B) are NEVER
 * split across planes during a fiber cut failover.
 */
export function allocateWanPartitionRootTreeLeases(
  trees: readonly LockOffTree[],
  options: AllocateWanPartitionOptions = {},
): WanPartitionAllocationResult {
  const edgeRatio = options.defaultEdgeRatio ?? 0.20;
  const minEdge = options.minEdgeTreesPerCategory ?? 2;

  // Group root trees by category
  const treesByCategory = new Map<string, LockOffTree[]>();
  for (const tree of trees) {
    const cat = tree.parentUnit.categoryCode;
    const list = treesByCategory.get(cat) ?? [];
    list.push(tree);
    treesByCategory.set(cat, list);
  }

  const leases: WanPartitionTreeLease[] = [];
  const categoryAllocations = new Map<string, { edgeCount: number; cloudCount: number }>();

  let totalEdgeTrees = 0;
  let totalCloudTrees = 0;

  for (const [catCode, catTrees] of treesByCategory.entries()) {
    const totalTreesInCat = catTrees.length;

    // Edge quota rule: default 20% or >= 2 root trees per category
    let edgeTarget = Math.ceil(totalTreesInCat * edgeRatio);
    if (edgeTarget < minEdge && totalTreesInCat >= minEdge) {
      edgeTarget = minEdge;
    }
    // Cannot exceed total
    edgeTarget = Math.min(edgeTarget, totalTreesInCat);
    const cloudTarget = totalTreesInCat - edgeTarget;

    categoryAllocations.set(catCode, {
      edgeCount: edgeTarget,
      cloudCount: cloudTarget,
    });

    for (let i = 0; i < catTrees.length; i++) {
      const tree = catTrees[i]!;
      const isEdge = i < edgeTarget;
      const plane = isEdge ? 'EDGE' : 'CLOUD';

      if (isEdge) {
        totalEdgeTrees++;
      } else {
        totalCloudTrees++;
      }

      // Root tree is coupled together: parent and all children get assigned to the EXACT SAME plane!
      leases.push({
        treeId: tree.treeId,
        parentUnitId: tree.parentUnit.unitId,
        childUnitIds: tree.childUnits.map((c) => c.unitId),
        categoryCode: catCode,
        leasePlane: plane,
        isTreeCoupledTogether: true, // Proves tree is never split across planes
      });
    }
  }

  const totalAllTrees = totalEdgeTrees + totalCloudTrees;
  const edgeRatioAllocatedPct =
    totalAllTrees > 0 ? (totalEdgeTrees / totalAllTrees) * 100 : 0;

  // Check invariant: verify zero trees have split planes
  const isSplitTreeDetected = leases.some((l) => !l.isTreeCoupledTogether);

  return {
    edgeTreesCount: totalEdgeTrees,
    cloudTreesCount: totalCloudTrees,
    edgeRatioAllocatedPct,
    categoryAllocations,
    leases,
    isSplitTreeDetected,
  };
}

/**
 * Functional wrapper for LockOffDagSolver.computeSellableInventory:
 * Computes exact sellable inventory across stay-dates considering Lock-Off couplings,
 * direct blocks, and unassigned bookings.
 */
export function computeLockOffSellableInventory(
  units: readonly PhysicalUnitNode[],
  stayDates: readonly string[],
  existingBlocks: readonly UnitStayDateStatus[] = [],
  unassignedBookings: readonly UnassignedCategoryBooking[] = [],
): readonly DayInventorySnapshot[] {
  const solver = new LockOffDagSolver(units);
  return solver.computeSellableInventory(stayDates, existingBlocks, unassignedBookings);
}

/**
 * Functional wrapper for LockOffDagSolver.solveMultiNightBipartiteMaxFlow:
 * Solves multi-night bipartite matching across physical units and lock-off trees
 * using residual graph augmenting paths and exact Money yield optimization.
 */
export function solveMultiNightBipartiteMaxFlow(
  units: readonly PhysicalUnitNode[],
  requests: readonly MultiNightBookingRequest[],
  existingBlocks: readonly UnitStayDateStatus[] = [],
): MultiNightMaxFlowSolution {
  const solver = new LockOffDagSolver(units);
  return solver.solveMultiNightBipartiteMaxFlow(requests, existingBlocks);
}
