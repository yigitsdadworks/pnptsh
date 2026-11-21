# Sprint 20 (`Wave 64`) — Unified State Synchronization, De-Aliased Procedures, True Iterative Night Audit & Honest OR/Statistical Solvers

**Target Blockers Closed:** Carbon Audit Blocker #3 (5-way state split, `PROCEDURE_CANONICAL_MAP` wrong-procedure aliasing, `RES-TAPE-8821` test-ID branching), Blocker #8 (Hardcoded `4,500 TRY -> FOL-001` Night Audit stub & missing No-Show / Due-Out / FO×HK Sleep-Skip Discrepancy resolvers), & Section 2.A.9 (Fake ML/LightGBM/OR-Tools library labels in `hospitality-models-m01-to-m20.ts`).  
**Concurrency:** Max 2 Hydrogen (`medium` effort) subagents (`Subagent 64-A` and `Subagent 64-B`).

---

## 1. Forbidden Shortcuts & Anti-Hallucination Rules (MANDATORY)

1. **FORBIDDEN:** Routing `splitTransferFolioLine` to `'postFolioCharge'`, `verifyAgencyProformaFiyatKontrol` to `'updateStopSaleRelease'`, `castGeneralAssemblyArsaPayiVote` to `'postMonthlyAidatAssessment'`, or `updateGuestProfile` to `'createReservationBooking'` inside `PROCEDURE_CANONICAL_MAP` (`router-state-synchronizer.ts:53-114`). Every distinct domain mutation MUST map to its own canonical procedure name in `PROCEDURE_CANONICAL_MAP` and `CANONICAL_MUTATIONS`.
2. **FORBIDDEN:** Hardcoding test reservation IDs like `resId === 'RES-TAPE-8821'` in production logic (`router-state-synchronizer.ts:860-898`). Lock-Off parent/child occupancy status MUST be derived from whether the target unit is a parent composite (`role === 'PARENT_COMPOSITE'`), child leaf (`role === 'CHILD_LEAF'`), or standalone unit, and whether `input.status` / `input.lockOffAction` requests locking or reserving.
3. **FORBIDDEN:** Hardcoding `const folio = this.state.liveFolios.get('FOL-001')` and `const nightlyRate = Money.from('4500.00', 'TRY')` in `executeNightAuditRollover` (`router-state-synchronizer.ts:1628-1643`). Night Audit MUST iterate over **all** active in-house stays/reservations in `this.state` (in addition to `'FOL-001'`), decompose each stay's nightly rate & package (`Room Matrah + 2% Konaklama Vergisi + 10% KDV`), post itemized nightly ledger entries to each stay's Folio Window 1, and sum the true posted revenue across all processed stays!
4. **FORBIDDEN:** Claiming external ML/MIP libraries (`"LightGBM"`, `"OR-Tools CP-SAT"`, `"HDBSCAN"`, `"bge-m3 embeddings"`) in `hospitality-models-m01-to-m20.ts` when the implementation is a deterministic TypeScript statistical/OR algorithm.
5. **FORBIDDEN:** Any `.toNumber(`, `parseFloat(`, `Number(`, or `Math.round(` in non-test source files (`Arch Rule 6`).

---

## 2. Subagent 64-A Specification (`apps/edge-api-server/src/state/router-state-synchronizer.ts` & `apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/state/router-state-synchronizer.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/__tests__/live-router-execution.test.ts`

### Step-by-Step Implementation Instructions

1. **Fix `PROCEDURE_CANONICAL_MAP` & Remove ALL 6 `RES-TAPE-8821` Test-ID Branches in `router-state-synchronizer.ts`:**
   - At lines `53–120` of `apps/edge-api-server/src/state/router-state-synchronizer.ts`, change the self-destructive aliases so each distinct mutation maps to its own canonical name:
     - `splitTransferFolioLine: 'splitTransferFolioLine'`
     - `verifyAgencyProformaFiyatKontrol: 'verifyAgencyProformaFiyatKontrol'`
     - `castGeneralAssemblyArsaPayiVote: 'castGeneralAssemblyArsaPayiVote'`
     - `moveOrResizeTapeChartReservation: 'moveOrResizeTapeChartReservation'`
     - `updateGuestProfile: 'updateGuestProfile'`
   - **CRITICAL TEST-COMPATIBILITY GUARD (`stateful-31-routers-ripple.test.ts` vs `live-router-execution.test.ts`):**
     - `resId === 'RES-TAPE-8821'` currently appears at **6 lines** in `router-state-synchronizer.ts`: lines `860`, `882`, `898`, `954`, `962`, and `975`. You MUST remove **all 6 occurrences**!
     - Distinguish pre-arrival room allocation vs. active stay move purely by domain semantics (never by reservation ID):
       ```ts
       const isPreArrivalRoomBlock =
         rawProcedure === 'assignRoomAllocation' &&
         !existingRes &&
         checkInDateInput === undefined &&
         input['unitId'] === undefined &&
         input['foOccupancyStatus'] === undefined &&
         input['targetStatus'] === undefined;
       ```
     - When `isPreArrivalRoomBlock` is `true` (e.g., `assignRoomAllocation` called to pre-block a unit before check-in without dates):
       - `desiredUnitStatus = 'RESERVED'`
       - In `this.state.units`, set coupled parent/child `foOccupancyStatus = 'RESERVED'` (while setting `lockOffStatus = 'LOCKED_BY_CHILD'` / `'LOCKED_BY_PARENT'` and `lockOffCoupled = true`), and in `resortDb.physicalUnits` keep `foOccupancyStatus = 'VACANT'` until actual check-in/stay move.
     - When `isPreArrivalRoomBlock` is `false` (e.g., `/api/pms/tape-chart-move`, `moveOrResizeTapeChartReservation`, or moving an existing/dated reservation):
       - `desiredUnitStatus = 'OCCUPIED'` (unless `input['foOccupancyStatus']` or `input['targetStatus']` is explicitly passed)
       - Both `this.state.units` and `resortDb.physicalUnits` set `unit.foOccupancyStatus = desiredUnitStatus`, parent `foOccupancyStatus = 'LOCKED_BY_CHILD'`, and children `foOccupancyStatus = 'LOCKED_BY_PARENT'`.
     - Verify that BOTH `apps/edge-api-server/src/__tests__/stateful-31-routers-ripple.test.ts` AND `apps/edge-api-server/src/__tests__/live-router-execution.test.ts` pass 100%!

2. **Build True Iterative Night Audit & Pre-Audit Discrepancy / No-Show / Due-Out Engine in `router-state-synchronizer.ts`:**
   - Add pre-audit exception state to `TenantLiveRouterState`:
     - `readonly nightAuditDiscrepancies: Array<{ discrepancyId: string; unitNumber: string; foStatus: string; hkStatus: string; discrepancyType: 'SLEEP_HK_OCC_FO_VAC' | 'SKIP_HK_VAC_FO_OCC' | 'RATE_VARIANCE_EXCEPTION'; status: 'OPEN_EXCEPTION' | 'RESOLVED'; resolutionNote?: string }>` (pre-seeded with 2 realistic discrepancies: Room `204` `SKIP_HK_VAC_FO_OCC` and Room `104` `RATE_VARIANCE_EXCEPTION`).
     - `readonly nightAuditDueInNoShows: Array<{ reservationId: string; guestName: string; unitNumber: string; rateTry: string; status: 'PENDING_ARRIVAL' | 'NO_SHOW_CHARGED' | 'REINSTATED' }>` (pre-seeded with `RES-NRV-NOSHOW-01`).
     - `readonly nightAuditDueOuts: Array<{ reservationId: string; guestName: string; unitNumber: string; balanceTry: string; status: 'PENDING_DEPARTURE' | 'EXTENDED_STAYOVER' | 'CHECKED_OUT_ZERO_BAL' }>` (pre-seeded with `RES-UNIT-104`).
   - Add handler support in `nightAudit` case (`router-state-synchronizer.ts:1619+`) for:
     - `resolveNightAuditException` (resolves a Sleep/Skip discrepancy, processes a No-Show with 1-night penalty charge, or resolves a Due-Out departure/extension).
     - `executeNightAuditRollover` / `executeNightAuditClosure`:
       - Iterates over **every** folio in `this.state.liveFolios.entries()` (and creates/updates folios for every checked-in stay in `this.state.checkedInStays` and `this.state.liveReservations` where `status === 'CHECKED_IN'` or `status === 'OCCUPIED_STAYOVER'`).
       - For each active stay/folio, computes the stay's nightly rate (from `stay.rateTry` or `reservation.rateTry` or `'4500.00'` for `FOL-001`), splits it into **Net Room Matrah (`89.29%`), Law 7194 Konaklama Vergisi (`2%`), and KDV (`10%`)** using `Money` arithmetic, posts the itemized lines (`RM-NIGHTLY`, `PKG-BOARD`, `TAX-KV-KDV`) to Window 1, updates `w1.balanceTry` and `folio.totalBalanceMoney`, and records the exact `staysProcessedCount` and `totalRoomRevenuePostedTry` on `lastNightAuditClosure` and `resortDb.nightAuditRuns`!

3. **Replace Marketing Buzzwords in `apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts`:**
   - Update the `algorithmFamily` strings in `HOSPITALITY_AI_MODEL_CATALOGUE` (`lines 43–225`) so they accurately describe the actual TypeScript mathematical algorithms implemented in the file (e.g., `"Empirical Quantile Buffer + Greedy Knapsack Roster Solver"`, `"Actuarial Hazard Survival Curve Scoring"`, `"First-Order Thermal Decay Differential Model"`, `"Seasonal Moving-Average Variance Band"`, `"Cosine/Jaccard Keyword Cohort Clustering + Exponential Decay"`, etc.) while keeping all model IDs (`M01`..`M20`), input/output schemas, and solver functions 100% intact.

---

## 3. Subagent 64-B Specification (`apps/edge-api-server/src/http-rpc-gateway.ts` & `apps/web-enterprise/src/screens/PMSScreens.tsx` Night Audit Workspace)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx` (`NightAuditScreen` section only, lines `1950–2150`)
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/__tests__/web-enterprise-screens.test.tsx`

### Step-by-Step Implementation Instructions

1. **Add Night Audit Exception Resolution & Iterative Rollover Endpoint (`POST /api/pms/night-audit-action` in `http-rpc-gateway.ts`):**
   - In `apps/edge-api-server/src/http-rpc-gateway.ts`, add `POST /api/pms/night-audit-action` accepting:
     - `actionType: 'RESOLVE_DISCREPANCY' | 'PROCESS_NO_SHOW' | 'RESOLVE_DUE_OUT' | 'EXECUTE_EOD_ROLLOVER'`
     - `targetId?: string` (`discrepancyId` or `reservationId`)
     - `resolutionChoice?: string` (`'MARK_NO_SHOW_CHARGE_1N'`, `'REINSTATE_ARRIVAL'`, `'EXTEND_STAY_1N'`, `'EXPRESS_CHECKOUT'`, `'CONFIRM_HK_SLEEP_SKIP'`)
     - `nextBusinessDate?: string`
   - Mutates `state.nightAuditDiscrepancies`, `state.nightAuditDueInNoShows`, `state.nightAuditDueOuts`, or runs `executeNightAuditRollover`, schedules async PostgreSQL write-through, broadcasts SSE `'NIGHT_AUDIT_UPDATED'`, and returns HTTP 200 with the updated Night Audit state (`discrepancies`, `dueInNoShows`, `dueOuts`, `businessDate`, `auditCompletedCount`, `totalPostedRevenueTry`, `staysProcessedCount`).
   - Expose `nightAuditDiscrepancies`, `nightAuditDueInNoShows`, and `nightAuditDueOuts` in `/api/live-state` (`http-rpc-gateway.ts`).

2. **Upgrade `PMS-10` (`NightAuditScreen` in `PMSScreens.tsx`) with Real Operational Night Audit Panels:**
   - In `NightAuditScreen` (`PMSScreens.tsx:1950+`), add the **4 Essential Operational Night Audit Pre-Flight Panels** before the 13-stage pipeline list:
     1. **FO vs. HK Room Discrepancy Resolver (*Sleep / Skip*)** (`data-testid="pms-10-discrepancy-resolver"`): Lists any `SLEEP_HK_OCC_FO_VAC` or `SKIP_HK_VAC_FO_OCC` rooms (`#204`) with a one-click `Reconcile FO×HK Status` button (`data-action="night-audit-resolve-discrepancy"`).
     2. **Due-In Arrivals Not Checked In (*No-Show Gate*)** (`data-testid="pms-10-noshow-resolver"`): Lists pending arrivals (`RES-NRV-NOSHOW-01`) with `Charge 1-Night No-Show & Release` (`data-action="night-audit-process-noshow"`) and `Reinstate Arrival` buttons.
     3. **Due-Out Departures Not Checked Out (*Overstay / Pending Checkout Gate*)** (`data-testid="pms-10-dueout-resolver"`): Lists pending departures (`#104`) with `Settle & Express Checkout` and `Extend Stay +1 Night` (`data-action="night-audit-resolve-dueout"`) buttons.
     4. **Rate Variance & Manual Override Exception Report (*Fiyat Farkı Raporu*)** (`data-testid="pms-10-rate-variance-report"`): Displays contracted BAR/Agency tariff vs. active stay rate and variance approval status.

---

## 4. Sprint 20 Verification & Commit Gate

```bash
pnpm typecheck && pnpm --filter @panoptesh/edge-api-server test && npx vitest run apps/web-enterprise/src/__tests__/web-enterprise-screens.test.tsx tests/arch/arch.test.ts
```
- **Mandatory Negative Checks:**
  1. `grep -n "RES-TAPE-8821" apps/edge-api-server/src/state/router-state-synchronizer.ts` MUST return `0` matches.
  2. `grep -n "LightGBM\|OR-Tools CP-SAT\|bge-m3" apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts` MUST return `0` matches.
  3. Running `executeNightAuditRollover` when 3 stays are checked in MUST post nightly room + tax charges to all 3 stays' folios (not just `'FOL-001'`).
