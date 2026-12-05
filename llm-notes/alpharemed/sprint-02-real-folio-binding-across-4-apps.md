# Alpha Remediation — Sprint 02: Eliminate `FOL-DEFAULT-W1` & `baseline.*` Shortcuts Across All 4 Apps

**Domain:** Cross-App Financial & Identity Integrity (`:4100` ERP, `:4101` POS, `:4102` Staff PWA, `:4103` Guest/Owner SuperApp)  
**Priority:** P0 Day-1 Blocker  
**Goal:** Eradicate every fallback write to `baseline.folioWindowUuid` (`FOL-DEFAULT-W1`), `baseline.profileUuid`, and `baseline.tsContractUuid` across all secondary apps, unify all guest-facing receivable GL codes onto canonical `'120.01.001'`, and eliminate all client-trusted prices, balances, and `arsaPayi` shares.

---

## Root Problems Addressed (Audit Citations)
1. `apps/pos-kds-terminal/src/pos-kds-server.tsx:2450-2491`: `SETTLED_ROOM_CHARGE` posts PG ledger rows directly to `baseline.folioWindowUuid` (`FOL-DEFAULT-W1`) instead of resolving the target room's live `CHECKED_IN` reservation and folio window, relying on a fire-and-forget bridge call.
2. `apps/staff-mobile-pwa/src/staff-pwa-server.tsx:252-273`: `persistMinibarPostTx` posts minibar charges to `baseline.folioWindowUuid` using non-canonical GL `'120.01.010'` (invisible to Core folio `'120.01.001'`).
3. `apps/guest-owner-superapp/src/guest-superapp-server.tsx:131-237, 3537-3658, 3758-3866, 3990, 4242, 4496`:
   - `persistThermalBathBookingTx` writes to `baseline.profileUuid`, `baseline.folioWindowUuid` (GL `'120.01.020'`), and deterministic fake therapist UUIDs.
   - Express Checkout settles global RAM `store.folioBalanceTry` against `FOL-DEFAULT-W1`.
   - `/book-bath`, `/aidat-mahsup`, and `/assembly-vote` trust client-submitted `priceTry`, `grossRentalShareTry`, `aidatDueTry`, and `arsaPayi`, writing to `baseline.tsContractUuid` / `baseline.profileUuid`.

---

## Concrete Implementation Steps

### Step 2.1 — Shared Canonical Resolution Helper (`packages/db`)
- **File:** `packages/db/src/repositories/core-folio-night-audit-repository.ts` (or a new exported helper `resolveInHouseFolioWindowByUnit` / `resolveReservationFolioWindow`)
- **Changes:**
  1. Add `resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, { unitNumber?, reservationId?, departmentCode? })`:
     - Looks up the active `CHECKED_IN` `public.reservation_master` for `unitNumber` (via `physical_unit.unit_number`) or exact `reservationId`.
     - Rejects with `422 ROOM_NOT_OCCUPIED_OR_NO_POST` if no active `CHECKED_IN` stay exists or if `no_post_flag = true`.
     - Resolves the stay's routing window (`W1`–`W8` based on charge department routing rule, defaulting to the stay's primary `W1` `folio_window_id`, creating it cleanly if absent).
     - **NEVER** falls back to `FOL-DEFAULT-W1` or any global baseline folio window!

### Step 2.2 — Fix POS Room Charge Posting (`:4101`)
- **File:** `apps/pos-kds-terminal/src/pos-kds-server.tsx`
- **Changes:**
  1. In `POST /api/pos/settle-check` when `paymentMethod === 'ROOM_CHARGE'` / `SETTLED_ROOM_CHARGE`:
     - Require `roomNumber` (or `wristbandId` resolved via `credential_media_pass` -> `reservation_id`).
     - Call `resolveActiveFolioWindowByRoomOrReservation` inside the same PG transaction as closing the check.
     - Post balanced double-entry rows into `folio_ledger_entry` on the guest's **actual** `folio_window_id` with canonical receivable GL **`'120.01.001'`** and F&B revenue GL **`'600.02.001'`** + statutory KDV (`391.01.%`) from `statutory_tax_rate_schedule`.
     - Remove `baseline.folioWindowUuid` fallback completely.

### Step 2.3 — Fix Staff PWA Minibar Posting (`:4102`)
- **File:** `apps/staff-mobile-pwa/src/staff-pwa-server.tsx`
- **Changes:**
  1. In `persistMinibarPostTx`:
     - Resolve the target room's live `CHECKED_IN` stay via `resolveActiveFolioWindowByRoomOrReservation`.
     - Look up the minibar SKU price server-side from `public.fnb_menu_item` / `public.wms_inventory_sku` (never trust client price!).
     - Post balanced double-entry rows with canonical receivable GL **`'120.01.001'`** (replacing `'120.01.010'`) and revenue GL `'600.02.002'` (Minibar) onto the guest's real `folio_window_id`.
     - Return `422 ROOM_NOT_OCCUPIED` if the room has no active `CHECKED_IN` guest.

### Step 2.4 — Fix Guest & Owner SuperApp Identity Binding & Server-Side Pricing (`:4103`)
- **File:** `apps/guest-owner-superapp/src/guest-superapp-server.tsx`
- **Changes:**
  1. **Thermal Bath Booking (`POST /api/superapp/book-bath`)**:
     - Require authenticated guest session (`reservation_id` + `profile_id` from verified signed session cookie — NEVER `baseline.profileUuid` / `baseline.folioWindowUuid`).
     - Look up the real service price from `public.spa_service_menu_item` server-side (ignore any client-sent `priceTry`).
     - Resolve a real active therapist from `public.iam_staff_user` (or leave `therapist_user_id = NULL` if self-service private bath — never generate a fake deterministic UUID).
     - Post charge to the guest's real `folio_window_id` with canonical GL **`'120.01.001'`** (replacing `'120.01.020'`) and Spa revenue GL `'600.03.001'`.
  2. **Owner Aidat Mahsup (`POST /api/superapp/aidat-mahsup`)**:
     - Resolve the authenticated owner's real `ts_contract_id` from `public.timeshare_deed_contract` via verified owner session (`buyer_profile_id`).
     - Compute `grossRentalShareTry` and `aidatDueTry` strictly from PostgreSQL (`ts_rental_pool_distribution` / `ts_hoa_aidat_ledger`) — reject/ignore any client-submitted monetary overrides!
  3. **General Assembly Voting (`POST /api/superapp/assembly-vote`)**:
     - Resolve `ts_contract_id` and statutory `arsa_payi_numerator / arsa_payi_denominator` strictly from `public.timeshare_deed_contract` for the authenticated owner — NEVER trust client-submitted `arsaPayi` or write to `baseline.tsContractUuid`!

---

## Verification Gate (Live PostgreSQL 17.11)
1. Grep across `apps/pos-kds-terminal/src/`, `apps/staff-mobile-pwa/src/`, and `apps/guest-owner-superapp/src/` confirms **0** ledger writes using `baseline.folioWindowUuid`, `'120.01.010'`, `'120.01.020'`, or `baseline.tsContractUuid`.
2. Live E2E test:
   - Post a POS room charge to Room `101` (`CHECKED_IN`) -> verify `CoreFolioAndNightAuditRepository.getReservationBalanceTry` for Room `101`'s reservation increases by the exact POS amount.
   - Post a Minibar item to Room `101` -> verify Room `101`'s real reservation balance increases by the DB SKU price.
   - Attempt to post a POS room charge or Minibar item to a `VACANT` room -> assert HTTP `422`.
   - Submit `POST /api/superapp/book-bath` with tampered `priceTry: "0.01"` -> assert DB ledger charges the real `spa_service_menu_item` price, NOT `0.01`.
   - Submit `POST /api/superapp/assembly-vote` with tampered `arsaPayi: "99/100"` -> assert DB vote records the owner's real deed share from `timeshare_deed_contract`.
3. Rebuild all 4 apps, run `pnpm vitest run`, and commit (`fix(alpharemed-02): ...`).
