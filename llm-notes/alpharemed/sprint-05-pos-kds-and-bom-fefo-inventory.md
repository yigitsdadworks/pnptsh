# Alpha Remediation — Sprint 05: F&B Touch POS, KDS & WMS BOM/FEFO Stock Depletion

**Domain:** Pillar 4 — F&B Touch POS, KDS & Inventory/Cost Control (`:4101`, `FNB-*`, `WMS-*`)  
**Priority:** P0 / P1 Day-1 Blocker  
**Goal:** Make `:4101` Touch POS survive a real restaurant dinner rush — exact line-item voids with manager PIN, tenderable split sub-checks, table transfer & merge, real BOM recipe → FEFO stock depletion (strictly filtered by `WHERE sku_id`), graceful offline GMP-3 fiscal queueing, and blind-drop Z-report reconciliation.

---

## Root Problems Addressed (Audit Citations)
1. `apps/pos-kds-terminal/src/pos-kds-server.tsx:265-269`: `resolvePosBomRecipeIngredients()` unconditionally returns `[]` (zero kitchen inventory depletion on POS sales!).
2. `apps/edge-api-server/src/routers/domain-router-handlers.ts:2610-2614`: `wmsFefoAndButchery.depleteFefoLot` queries `ORDER BY expiry_date_skt ASC LIMIT 1` **without `WHERE sku_id`** — depleting whichever random lot expires soonest!
3. `apps/pos-kds-terminal/src/pos-kds-server.tsx:2745-2869` & `PosAndKdsScreens.tsx:646-656`: `void-or-comp-item` voids only `existingChk?.items[0]?.lineId` and UI binds only `effectiveOrderLines[0]`.
4. `pos-kds-server.tsx:2551-2719, 2450-2491`: `/api/pos/split-check` creates `SPLIT_*` sub-checks, but `/api/pos/settle-check` has **no `subCheckId` parameter** — split sub-checks cannot be paid individually!
5. `pos-kds-server.tsx` & `PosAndKdsScreens.tsx`: Zero Table Transfer or Table Merge endpoints/UI.
6. `apps/pos-kds-terminal/src/index.ts:486-505`: `TouchPosTerminalController.settleCheck` throws `503 GMP3_DEVICE_OFFLINE` blocking guest payment whenever TCP `10.10.0.10:4444` is unreachable.

---

## Concrete Implementation Steps

### Step 5.1 — Exact Line-Item Void With Manager PIN & Kitchen Void Ticket
- **Files:** `apps/pos-kds-terminal/src/pos-kds-server.tsx`, `apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx`
- **Changes:**
  1. In `PosAndKdsScreens.tsx`: render a compact per-line `Void` trigger (`data-line-id={item.lineId}`) on every check item row (never hardcoded to `effectiveOrderLines[0]`), opening a modal asking for `reasonCode` (`GUEST_CHANGED_MIND`, `KITCHEN_ERROR`, `WAIT_TIME`, `COMP_VIP`) + **Manager Badge/PIN**.
  2. In `POST /api/pos/void-or-comp-item`: require exact `lineId` (reject if missing/not found on check), verify Manager Badge/PIN via `verifyStaffBadgeSwitchAsync` (must have supervisor privilege tier), mark ONLY that exact line `VOIDED` in PG, recalculate check totals, and emit a `VOID_ALERT` KDS ticket if the line was already fired!

### Step 5.2 — Tenderable Split Sub-Checks (`subCheckId`) + Table Transfer & Table Merge
- **Files:** `apps/pos-kds-terminal/src/pos-kds-server.tsx`, `apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx`
- **Changes:**
  1. Add optional `subCheckId` to `POST /api/pos/settle-check`: when provided, tender ONLY that sub-check's exact amount (cash/card/room-charge), mark that sub-check `SETTLED`, and close the parent check only when all sub-checks have `balance === 0`. Add a `Pay Sub-Check` button on every split row in the UI.
  2. Add `POST /api/pos/transfer-table` (`{ checkId, targetTableId }`): atomically moves an open check (preserving all fired items, KDS references, and seat assignments) to an available table in PG.
  3. Add `POST /api/pos/merge-tables` (`{ sourceCheckId, targetCheckId }`): atomically merges all open lines from `sourceCheckId` into `targetCheckId`, marks `sourceCheckId` `MERGED_CLOSED`, frees the source table, and recalculates totals.
  4. Add clean `Transfer Table` & `Merge Table` controls in the `:4101` Check header/footer.

### Step 5.3 — Real BOM Recipe Depletion & `WHERE sku_id` FEFO Guard
- **Files:** `apps/pos-kds-terminal/src/pos-kds-server.tsx`, `apps/edge-api-server/src/routers/domain-router-handlers.ts`
- **Changes:**
  1. Implement `resolvePosBomRecipeIngredients(tx, tenantId, menuItemId)` querying `public.fnb_recipe_bom_line` (joined with `wms_inventory_sku`) for the real ingredient quantities of every sold `menuItemId` (removing `return []`!).
  2. On check settlement (or course fire), deplete each ingredient across `wms_depot_physical_lot` using `CanonicalFnbSpaRepository.depleteFefoLotAtomic` ordered by `expiry_date_skt ASC` (`FOR UPDATE SKIP LOCKED`), filtered strictly by **`WHERE tenant_id = $1 AND sku_id = $2`**.
  3. Fix `wmsFefoAndButchery.depleteFefoLot` in `domain-router-handlers.ts:2610-2614` to require `skuId` and enforce `AND sku_id = $2::uuid` + `FOR UPDATE` (never deplete an unrelated SKU!).

### Step 5.4 — Offline-Resilient GMP-3 Queueing & Blind-Drop Z-Report
- **Files:** `apps/pos-kds-terminal/src/index.ts`, `apps/pos-kds-terminal/src/pos-kds-server.tsx`
- **Changes:**
  1. When GMP-3 fiscal device (`10.10.0.10:4444`) is unreachable, do NOT block guest settlement with `503`: complete payment in PG and enqueue a `PENDING` `GMP3_FISCAL_RECEIPT` retry row in `public.integration_transactional_outbox` with `fiscalSyncStatus: 'QUEUED_OFFLINE_RETRY'`.
  2. Add `POST /api/pos/z-report/blind-drop` (`{ shiftId, declaredCashTry, declaredCardTry }`): compares blind cashier count against PG settled totals for that shift, records exact over/short variance in `pos_cashier_shift_session`, and closes the shift.

### Step 5.5 — Course Hold/Fire State Machine, Forced Modifiers/Allergies & Tip Handling
- **Files:** `apps/pos-kds-terminal/src/pos-kds-server.tsx`, `apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx`
- **Changes:**
  1. Persist per-line `course_number` (`1 | 2 | 3`), `fire_status` (`HELD | FIRED | BUMPED | VOIDED`), `modifiers_jsonb`, and `allergy_notes` on POS check lines; enforce required modifiers on items marked `requires_modifier` before firing, and highlight `allergy_notes` prominently on `:4101/kds`.
  2. Add `POST /api/pos/fire-course` (`{ checkId, courseNumber }`) to release held Course 2/3 items to KDS stations on demand.
  3. Add optional `tipAmountTry` on `POST /api/pos/settle-check`, posting tip cleanly to a dedicated tip liability GL (`335.02.001` Staff Tip Pool) separate from F&B revenue (`600.02.001`).

---

## Verification Gate (Live PostgreSQL 17.11)
1. Open a check with 3 distinct items (`A`, `B`, `C`) -> void item `B` with manager PIN -> assert ONLY item `B` is `VOIDED` while `A` and `C` remain active (and invalid PIN returns `403`).
2. Split check 2-way -> settle `subCheckId #1` (Cash) -> assert parent check remains `OPEN` with remaining balance; settle `subCheckId #2` (Room Charge) -> assert parent check closes cleanly.
3. Transfer an open check from Table 14 to Table 15, then merge Table 15 into Table 16 -> verify PG lines & totals match exactly.
4. Configure a BOM recipe for a menu item (`200g` of `SKU-BEEF`) + another lot (`SKU-SOAP` expiring sooner) -> settle check -> assert ONLY `SKU-BEEF` lot decreased by `200g` and `SKU-SOAP` is untouched!
5. Run `pnpm --filter @panoptesh/pos-kds-terminal build && pnpm vitest run` & commit (`fix(alpharemed-05): ...`).
