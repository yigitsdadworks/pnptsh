# Wave-2 Sprint 04: Fix `:4101` POS Sub-Check VAT & Line/Floor UI + `:4102` Phantom Units & CMMS OOO

**Re-Audit Blockers Addressed:** P0-6 (`:4101` sub-check hardcoded `1.10` KDV), P1-1 (`:4101` POS UI voided-line rendering, grouped-line void/modifier/allergy/seat loss, missing floor transfer/merge JS, `'1400.00'` split fallback), P1-2 (`:4102` `toShortUnitNumberKey` phantom `"U-<12hex>"` units & `persistCmmsWorkOrderTx` missing `OUT_OF_ORDER` update).

---

## Step W2-4.1: Fix `:4101` POS Split Sub-Check Item-Weighted Statutory VAT & Remove `'1400.00'` Fallback
- **Problem:**
  - `apps/pos-kds-terminal/src/pos-kds-server.tsx:2369-2388` hardcodes `dividedBy('1.10')` (`kdvPercent: 10`) on split sub-check settlement, illegally under-reporting 20% VAT on alcohol or over-reporting 1% staple VAT.
  - `apps/pos-kds-terminal/src/pos-kds-server.tsx:3171` still retains a hardcoded `'1400.00'` fallback during `split-check`.
- **Fix:**
  1. In `POST /api/pos/settle-check` (`subCheckId` path), compute exact item-level or pro-rata weighted KDV breakdown across the active (non-voided) `pos_check_line` rows (`kdv_rate_pct` joined from `pos_menu_plu_item` / `statutory_tax_rate_schedule`: 1%, 10%, 20%) using `@panoptesh/kernel` `Money`/`Decimal`, posting exact net (`600.02.001`) + VAT (`391.01.xxx`) legs.
  2. Remove the `'1400.00'` fallback in `POST /api/pos/split-check` (`~L3171`); if the check has `0.00` balance or no active lines, return HTTP `422 EMPTY_CHECK_CANNOT_SPLIT`.

## Step W2-4.2: Fix `:4101` `PosAndKdsScreens.tsx` Voided Lines, Ungrouped Line IDs/Modifiers & Floor Transfer/Merge Controls
- **Problem:**
  - `apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx:312-342` does not filter voided items (`is_voided` / negative reversal lines) out of `derivedLinesFromLiveCheck`.
  - `groupedOrderLines` (`384-410`) collapses lines by PLU name, hiding distinct seat numbers, modifiers, and allergy notes, and binds the `Void` button (`826`) only to the group's first `lineId`, while `pos-manager-void-btn` (`719`) starts with `data-line-id=""`.
  - `apps/pos-kds-terminal/src/pos-kds-server.tsx:742-756` floor-table selection JS omits wiring for `pos-transfer-table-btn` and `pos-merge-tables-btn`.
- **Fix:**
  1. Filter voided/reversed lines out of active check totals and active line rows in `derivedLinesFromLiveCheck` (displaying voided lines only in an optional collapsed audit section or crossed-out badge, never as active voidable items).
  2. Render each distinct `lineId` (or group ONLY when `pluId`, `seatNo`, `courseNo`, `modifiers`, and `allergyNotes` are identical) with visible seat, course, modifier, and allergy badges, binding each row's `Void` button to its exact `data-line-id={line.lineId}`.
  3. Wire `pos-transfer-table-btn` and `pos-merge-tables-btn` cleanly in both `PosAndKdsScreens.tsx` and the inline/client JS (`pos-kds-server.tsx:742-756`) to `POST /api/pos/transfer-table` and `POST /api/pos/merge-tables` using the live selected check & target table.

## Step W2-4.3: Fix `:4102` Staff PWA `toShortUnitNumberKey` Phantom Units & `OOO_BLOCKING` `physical_unit` Update
- **Problem:**
  - `apps/staff-mobile-pwa/src/staff-pwa-server.tsx:139-143, 202, 2555, 2607` hashes any room/unit label longer than 16 characters via `toShortUnitNumberKey` into `"U-<12hex>"`, creating phantom `public.physical_unit` rows instead of matching the real unit!
  - `apps/staff-mobile-pwa/src/staff-pwa-server.tsx:408-438` (`persistCmmsWorkOrderTx`) inserts `OOO_BLOCKING` work orders without updating `public.physical_unit SET hk_condition_status = 'OUT_OF_ORDER'`.
- **Fix:**
  1. Eliminate `toShortUnitNumberKey` auto-creating phantom `"U-<12hex>"` `physical_unit` rows: resolve existing `public.physical_unit` by `unit_id`, exact `unit_number`, or normalized `unit_number` lookup; reject unknown rooms with `404 UNIT_NOT_FOUND` rather than fabricating synthetic units.
  2. In `persistCmmsWorkOrderTx`, when `severity === 'OOO_BLOCKING'` (or `workOrderType === 'OOO'`), atomically update `public.physical_unit SET hk_condition_status = 'OUT_OF_ORDER', updated_at = NOW() WHERE tenant_id = $1 AND unit_id = $2` (delegating to `CoreHkAndCmmsRepository.createWorkOrder` so OOO/OOS behavior is 100% unified with `:4100`).

---

## Acceptance Criteria & Verification Tests
1. Live HTTP + PostgreSQL 17.11 test (`pg-wave2-sprint04-pos-vat-ui-and-hk-cmms.test.ts`):
   - Split check containing a 20% VAT cocktail (600 TRY) + 10% VAT food item (440 TRY): settling sub-check #1 computes exact weighted 20% + 10% VAT split (NOT flat `1.10`!).
   - `split-check` on an empty check returns `422` (no `'1400.00'` fallback).
   - SSR `/pos` HTML renders distinct modifiers/allergies and exact per-line `data-line-id`, excludes voided lines from active items, and includes wired `pos-transfer-table-btn` / `pos-merge-tables-btn` controls.
   - `:4102` Staff PWA `POST /api/staff/create-cmms-ticket` with `severity: 'OOO_BLOCKING'` updates `physical_unit.hk_condition_status = 'OUT_OF_ORDER'` in PostgreSQL, and rejects unknown >16-char unit labels without creating `"U-*"` phantom rows.
2. `@panoptesh/pos-kds-terminal` and `@panoptesh/staff-mobile-pwa` builds PASS.
