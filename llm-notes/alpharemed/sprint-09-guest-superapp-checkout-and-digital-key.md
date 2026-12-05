# Alpha Remediation — Sprint 09: Guest & Owner SuperApp Real Journey (`:4103`)

**Domain:** Pillar 8 — Guest & Owner SuperApp (`:4103`)  
**Priority:** P0 / P1 Day-1 Blocker  
**Goal:** Make `:4103` genuinely usable by real resort guests and co-owners — fix the broken Express Checkout payment dropdown (`400` mismatch), make Express Checkout settle real PostgreSQL folio balances and properly check out the reservation + dirty the room + revoke digital keys + emit e-Arşiv, and make Mobile Pre-Check-In capture ID/passport info, enforce HK `INSPECTED` room readiness, and queue real KBS 1774 XML.

---

## Root Problems Addressed (Audit Citations)
1. `apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx:1075-1092` & `guest-superapp-server.tsx:1753-1757, 4454-4710`:
   - UI `<select>` sends `CARD_3DS_TOKEN` or `EFT_IBAN_REF` and asks the guest to manually type a `"PCI Vault Payment Token"`, while the server `allowedPaymentMethods` only accepts `SAVED_VCC_TOKEN | APPLE_GOOGLE_PAY | 3DS_CREDIT_CARD` (immediately returning `400 PAYMENT_SETTLEMENT_VALIDATION_FAILED`!).
   - Even when valid, Express Checkout settles global RAM `store.folioBalanceTry`, writes to `FOL-DEFAULT-W1`, only updates `reservation_stay_occupant`, and leaves `reservation_master` **`CHECKED_IN`** and `physical_unit` **`OCCUPIED`** with active keys!
2. `apps/guest-owner-superapp/src/guest-superapp-server.tsx:3014-3325`:
   - `/api/superapp/mobile-checkin` captures zero ID/passport fields or document upload, blindly sets `physical_unit` to `OCCUPIED` without checking HK `INSPECTED` or availability, hardcodes 3-day dates, hardcodes `kbs_arrival_status = 'SENT_CONFIRMED'` without queueing real KBS XML, and has zero digital key revocation endpoint.

---

## Concrete Implementation Steps

### Step 9.1 — Fix Express Checkout Payment UX & Full End-to-End PG Checkout Lifecycle
- **Files:** `apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx`, `apps/guest-owner-superapp/src/guest-superapp-server.tsx`
- **Changes:**
  1. Align UI payment options with server `allowedPaymentMethods` (`3DS_CREDIT_CARD`, `SAVED_VCC_TOKEN`, `APPLE_GOOGLE_PAY`) and replace the raw `"Enter PCI Vault Payment Token"` input with a clean card-entry / saved-card selector (tokenizing via `pci-tokenization-vault` `/api/pci/tokenize` before settlement — never asking a hotel guest to type a raw vault token!).
  2. In `POST /api/superapp/express-checkout`:
     - Resolve the authenticated guest's real `reservation_id` from the signed guest session cookie.
     - Query the true balance from `CoreFolioAndNightAuditRepository.getReservationBalanceTry` (from Sprint 01 — never global RAM `store.folioBalanceTry`!).
     - If balance > 0, authorize & charge via PCI Vault / 3DS adapter and post balanced payment entry (`102.01.001` / `120.01.001`) to the guest's real `folio_window_id`.
     - Inside the same PG transaction:
       - Update `reservation_master.reservation_status = 'CHECKED_OUT'` and all `reservation_stay_occupant` rows to `CHECKED_OUT`.
       - Update `physical_unit` to `fo_occupancy_status = 'VACANT'`, `hk_condition_status = 'DIRTY'`, and insert a `DEPARTURE_CLEAN` `hk_room_cleaning_task`.
       - Revoke all active `credential_media_pass` BLE/RFID keys for that reservation (`scope_1_door_status = 'REVOKED'`).
       - Enqueue `GIB_UBL_TR` (`e-Arşiv`) and `KBS_CIKIS` rows in `public.integration_transactional_outbox`.

### Step 9.2 — Fix Mobile Pre-Check-In & Add Lost Digital Key Revocation
- **Files:** `apps/guest-owner-superapp/src/guest-superapp-server.tsx`, `apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx`
- **Changes:**
  1. In `POST /api/superapp/mobile-checkin`:
     - Require real stay lookup from the authenticated guest's `reservation_id` (using actual `arrival_date` / `departure_date` from `reservation_master` — zero hardcoded 3-day dates!).
     - Require KBS 1774 identity fields (`tcknOrPassport`, `citizenshipCountry`, `birthDate`, optional base64/uploaded ID document reference) and persist them to `golden_profile`.
     - Check `physical_unit.hk_condition_status === 'INSPECTED'` and `fo_occupancy_status IN ('VACANT', 'RESERVED')`:
       - If room is NOT ready yet (`DIRTY`/`CLEANING`/`OOO`), mark pre-check-in as `PRE_CHECKED_IN_AWAITING_ROOM` (do NOT blindly flip `physical_unit` to `OCCUPIED`!).
       - If room IS `INSPECTED`, transition reservation to `CHECKED_IN`, unit to `OCCUPIED`, issue `credential_media_pass` key, and enqueue a real `PENDING` `KBS_EGM` outbox row (NEVER hardcode `kbs_arrival_status = 'SENT_CONFIRMED'`!).
  2. Add `POST /api/superapp/digital-key/revoke` (and UI `"Report Lost Phone / Revoke Key"` button on `/guest`) that immediately sets `credential_media_pass.scope_1_door_status = 'REVOKED'` and logs a Front Desk key-reissue ticket.

---

## Verification Gate (Live PostgreSQL 17.11)
1. Authenticated guest with a `1,120.00 TRY` real folio balance executes Express Checkout on `:4103/folio-checkout`:
   - Payment method from UI dropdown is accepted (no `400`).
   - PG folio balance drops to `0.00 TRY`.
   - `reservation_master.reservation_status === 'CHECKED_OUT'`.
   - `physical_unit` becomes `VACANT` + `DIRTY` (+ `DEPARTURE_CLEAN` HK task created).
   - Active `credential_media_pass` keys are `REVOKED`.
   - `GIB_UBL_TR` and `KBS_CIKIS` outbox rows are enqueued.
2. Mobile Pre-Check-In when assigned room is `DIRTY` -> returns `PRE_CHECKED_IN_AWAITING_ROOM` (room stays `VACANT`/`DIRTY`); when room is `INSPECTED` with valid KBS fields -> checks in, enqueues `PENDING` `KBS_EGM` outbox row (never fake `SENT_CONFIRMED`).
3. Call `POST /api/superapp/digital-key/revoke` -> assert key status is `REVOKED` in PostgreSQL.
4. Rebuild `:4103`, run `pnpm vitest run`, and commit (`fix(alpharemed-09): ...`).
