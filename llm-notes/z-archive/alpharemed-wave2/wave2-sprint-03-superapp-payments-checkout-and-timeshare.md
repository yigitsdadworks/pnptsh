# Wave-2 Sprint 03: Close `:4103` SuperApp Payment Fraud, Multi-Window Checkout, Pre-Arrival & Timeshare Gaps

**Re-Audit Blockers Addressed:** P0-3 (`EFT_IBAN_REF` zero-verification checkout fraud hole), P0-4 (multi-window over-settlement & missing `e_document_invoice` / `cashier_shift_session`), P1-3 (mobile check-in pre-arrival bypass, `aidat-mahsup` double-count/0-GL, `assembly-vote` missing `proxy_holder_profile_id` & RAM proxy check, absent Owner Portal `pay-aidat` & voting UI).

---

## Step W2-3.1: Close `EFT_IBAN_REF` Free-Stay Fraud Hole & Fix Express Checkout Scope + e-Document / Cashier Linkage
- **Problem:**
  - `apps/guest-owner-superapp/src/guest-superapp-server.tsx:6258-6274` accepts ANY string matching `/^(TR\d{8,24}|EFT[-_A-Za-z0-9]{4,48}|...)$/i` on `EFT_IBAN_REF` and immediately marks the guest paid and checked out with zero bank verification.
  - `guest-superapp-server.tsx:6445-6566` settles ALL open `folio_window` rows on the reservation (potentially charging the guest for corporate/agency W1 or clinic W3 windows!), hardcodes GL `'120.01.001'`, and never creates `public.e_document_invoice` or links `public.cashier_shift_session`.
- **Fix:**
  1. For `EFT_IBAN_REF` in `POST /api/superapp/express-checkout`: NEVER settle or check out immediately on an unverified self-attested string. Require a verified `pay_by_link_intent` (`webhook_status = 'VERIFIED'` / `BANK_CONFIRMED`) or return HTTP `202 PENDING_BANK_VERIFICATION` while persisting a `PENDING_VERIFICATION` payment intent + Front Desk notification ticket — keeping the stay `CHECKED_IN` and balance open until verified!
  2. Scope Express Checkout strictly to **guest-payable windows** (`window_payer_type = 'GUEST'` or `window_number IN (2, 4)` + W1 only when not `AGENCY`/`CORPORATE`/`GROUP_MASTER`). Never charge a guest's personal card for a `CITY_LEDGER` / `AGENCY` / `CORPORATE` window; filter balances by `logo_gl_account_code LIKE '120.01.%'`.
  3. Inside the atomic Express Checkout transaction: insert a real `public.e_document_invoice` row (`E_ARSIV_INVOICE` or `E_FATURA_INVOICE`) linked to the settled windows, enqueue the matching `GIB_UBL_TR` outbox row referencing `e_document_invoice_id`, and attach/credit the active online/self-service `public.cashier_shift_session`.

## Step W2-3.2: Enforce `businessDate >= arrivalDate` & Companion Support on Mobile Pre-Check-In
- **Problem:** `guest-superapp-server.tsx:4050-4583` (`POST /api/superapp/mobile-checkin`) allows a guest to flip `reservation_status = 'CHECKED_IN'` and receive a digital door key **days before `arrival_date`**, and ignores companion/sharer occupants.
- **Fix:**
  1. Compare live tenant `business_date` (`resolveBusinessDateTx`) against `reservation_master.arrival_date`. If `businessDate < arrivalDate`, ALWAYS save KBS/KVKK pre-check-in data and return `PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE` without flipping `reservation_status = 'CHECKED_IN'` or activating door keys.
  2. Accept optional `companions: Array<{ firstName, lastName, tcknOrPassport, citizenshipCountry, birthDate }>` and persist each sharer cleanly into `golden_profile` + `reservation_stay_occupant` + `KBS_EGM` outbox.

## Step W2-3.3: Fix `:4103` `aidat-mahsup`, `assembly-vote` PG Persistence & Owner Portal UI
- **Problem:**
  - `guest-superapp-server.tsx:5020-5100` (`POST /api/superapp/aidat-mahsup`) sums cumulative historical payouts (double-counting prior settlements), inserts a brand-new `hoa_aidat_installment_accrual` row instead of settling existing unpaid rows, and writes zero GL entries.
  - `guest-superapp-server.tsx:5294-5396` (`POST /api/superapp/assembly-vote`) checks KMK Art. 31 proxy counts from RAM/body instead of PostgreSQL and inserts into `hoa_general_assembly_proxy_vote` **without `proxy_holder_profile_id`**.
  - `apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx:880-1480` lacks Owner Portal UI forms for `POST /api/superapp/pay-aidat` and `POST /api/superapp/assembly-vote`.
- **Fix:**
  1. Refactor `POST /api/superapp/aidat-mahsup` to delegate directly to `TimeshareHoaRepository.executeRentalPoolMahsup` (processing only `UNSETTLED` consignment payouts, applying FIFO to existing unpaid `hoa_aidat_installment_accrual` rows via `postAidatPartialPaymentFifo`, and posting balanced `hoa_gl_journal_entry` rows).
  2. Refactor `POST /api/superapp/assembly-vote` to persist `proxy_holder_profile_id` in `public.hoa_general_assembly_proxy_vote` and enforce the KMK Art. 31 `5%` (`1/20`) cap by counting live rows in PostgreSQL `WHERE assembly_session_id = $1 AND proxy_holder_profile_id = $2` inside the transaction.
  3. Add clean, working Owner Portal UI cards & forms in `GuestSuperAppScreens.tsx` for **Direct Aidat Payment** (`/api/superapp/pay-aidat`) and **General Assembly Arsa Payı / Proxy Voting** (`/api/superapp/assembly-vote`), wired in `hospitality-client-runtime.ts`.

---

## Acceptance Criteria & Verification Tests
1. Live HTTP + PostgreSQL 17.11 test (`pg-wave2-sprint03-superapp-security-and-timeshare.test.ts`):
   - `POST /api/superapp/express-checkout` with unverified `EFT_IBAN_REF: "TR1234567890"` returns `202 PENDING_BANK_VERIFICATION` and leaves `reservation_status = 'CHECKED_IN'` & balance untouched; only after HMAC-verified bank webhook does checkout settle, create `e_document_invoice`, and close the stay.
   - Reservation with W1 (`AGENCY`, 5,000 TRY) + W2 (`GUEST`, 400 TRY): Express Checkout settles ONLY W2 (400 TRY), leaving W1 agency balance untouched.
   - `POST /api/superapp/mobile-checkin` when `businessDate < arrivalDate` returns `PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE` and does NOT set `CHECKED_IN` or issue active door key.
   - `POST /api/superapp/aidat-mahsup` settles existing unpaid `hoa_aidat_installment_accrual` rows once (idempotent on replay, zero double-count) and creates balanced `hoa_gl_journal_entry` rows.
   - `POST /api/superapp/assembly-vote` persists `proxy_holder_profile_id` in PG and rejects the 6th proxy for a 100-unit resort purely from live PG counts (even after server restart).
2. `@panoptesh/db`, `@panoptesh/ui`, `@panoptesh/guest-owner-superapp` builds PASS.
