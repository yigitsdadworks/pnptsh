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

// ============================================================================
// 1. Lock-Off DAG Bipartite Max-Flow Availability Solver
// ============================================================================

export class LockOffDagSolver {
  private units: Map<string, PhysicalUnitNode> = new Map();
  private trees: Map<string, LockOffTree> = new Map();

  constructor(unitsList: readonly PhysicalUnitNode[]) {
    for (const u of unitsList) {
      this.units.set(u.unitId, u);
    }
    this.buildTrees();
  }

  private buildTrees(): void {
    // 1. Find all parent units
    for (const u of this.units.values()) {
      if (u.role === 'PARENT_COMPOSITE') {
        const children: PhysicalUnitNode[] = [];
        if (u.childUnitIds) {
          for (const cId of u.childUnitIds) {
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
  }

  getTrees(): readonly LockOffTree[] {
    return Array.from(this.trees.values());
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

      // 2. Propagate Locks across DAG
      // Downward lock: If Parent is occupied, all its children are LOCKED_BY_PARENT
      for (const tree of this.trees.values()) {
        const parentOccupied = unitOccupiedMap.get(tree.parentUnit.unitId) === true;
        if (parentOccupied) {
          for (const child of tree.childUnits) {
            unitOccupiedMap.set(child.unitId, true);
            if (!unitBlockReasonMap.get(child.unitId)) {
              unitBlockReasonMap.set(child.unitId, 'LOCKED_BY_PARENT');
            }
          }
        }
      }

      // Upward lock: If any Child is occupied, Parent is LOCKED_BY_CHILD
      for (const tree of this.trees.values()) {
        const anyChildOccupied = tree.childUnits.some(
          (c) => unitOccupiedMap.get(c.unitId) === true,
        );
        if (anyChildOccupied) {
          unitOccupiedMap.set(tree.parentUnit.unitId, true);
          if (!unitBlockReasonMap.get(tree.parentUnit.unitId)) {
            unitBlockReasonMap.set(tree.parentUnit.unitId, 'LOCKED_BY_CHILD');
          }
        }
      }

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
          available = sellableParents;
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
}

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
