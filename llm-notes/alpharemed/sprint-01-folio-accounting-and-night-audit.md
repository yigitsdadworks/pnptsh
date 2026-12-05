# Alpha Remediation — Sprint 01: Folio Accounting, Night Audit & Turkish Statutory GL

**Domain:** Pillar 2 — Folio Accounting, Night Audit & Turkish Statutory (`PMS-05`, `PMS-10`, `FIN-*`)  
**Priority:** P0 Day-1 Blocker  
**Goal:** Eliminate every mathematical accounting corruption bug in the double-entry ledger, make Night Audit post real agreed/child-bracket room rates and auto-dirty occupied rooms, and replace hardcoded City Ledger / Kur Farkı / Night Audit Readiness stubs with real PostgreSQL queries and postings.

---

## Root Problems Addressed (Audit Citations)
1. `packages/db/src/repositories/core-folio-night-audit-repository.ts:284-296` & `719-725`: `getReservationBalanceTry` and `executeNightAuditRollover` sum `debit_amount_try - credit_amount_try` across ALL `folio_ledger_entry` rows without filtering `logo_gl_account_code`, causing every balanced double-entry stay balance and `guest_ledger_balance` to mathematically equal **`0.00 TRY`**.
2. `core-folio-night-audit-repository.ts:729-734`: `city_ledger_balance`, `deposit_ledger_balance`, and `logo_mahsup_pushed` are hardcoded to `(0.00, 0.00, false)`.
3. `core-folio-night-audit-repository.ts:815-859`: `reverseFolioEntry` hardcodes `'600.01.001'` on the debit reversal leg even when reversing F&B (`600.02.001`) or Spa (`600.03.001`) postings.
4. `core-folio-night-audit-repository.ts:346-349` & `652-668`: `postFolioCharge` treats input amounts as GROSS while Night Audit treats `double_rate` as NET, uses IEEE-754 `Math.round`, ignores `reservation_master.agreed_total_try`, `agreed_nightly_breakdown_jsonb`, `child_ages_months`, and `statutory_tax_rate_schedule`, and **never transitions occupied `physical_unit` rows to `DIRTY`** or spawns stayover HK tasks.
5. `apps/edge-api-server/src/routers/domain-router-handlers.ts:1395-1396, 1518, 1593-1596`: `getNightAuditReadiness` hardcodes `openCashierShiftsCount: 0`, `unbatchedEftPosTerminalsCount: 0`, and empty six-packs `[]`.
6. `domain-router-handlers.ts:1780-1821, 1888-1916`: `cityLedgerAr.getCityLedgerAging`, `generateBatchAgencyInvoice` (hardcoded `'6428.57'`, `'1285.71'`, `settledStaysCount: 3`), and `kurFarkiSettlement.postKurFarkiInvoice` (returns `'POSTED_TO_GL'` with zero DB write).
7. `packages/ui/src/hospitality-client-runtime.ts:2245-2352`: Folio void/rebate modal requires `reasonCode` but performs no manager PIN / supervisor override check.

---

## Concrete Implementation Steps

### Step 1.1 — Fix Receivable Control Account Balance Calculation (`120.01.001`)
- **File:** `packages/db/src/repositories/core-folio-night-audit-repository.ts`
- **Changes:**
  1. In `getReservationBalanceTry(tenantId, reservationId)` (and per-window balance queries): filter strictly to Guest Ledger receivable control account rows (`WHERE logo_gl_account_code = '120.01.001'`, or `LIKE '120.01.%'` if unified to `120.01.001`). Return exact signed decimal `SUM(debit_amount_try - credit_amount_try)` formatted to 2 decimals.
  2. In `executeNightAuditRollover`: compute real:
     - `guest_ledger_balance`: `SUM(debit_amount_try - credit_amount_try)` where `logo_gl_account_code LIKE '120.01.%'`
     - `city_ledger_balance`: `SUM(debit_amount_try - credit_amount_try)` where `logo_gl_account_code LIKE '120.02.%'`
     - `deposit_ledger_balance`: `SUM(credit_amount_try - debit_amount_try)` where `logo_gl_account_code LIKE '340.%'`
     - `logo_mahsup_pushed`: derived from real `integration_transactional_outbox` ACK state (not hardcoded `false`, and enqueue a real `PENDING` `LOGO_REST` daily mahsup outbox row for the audited business date!).

### Step 1.2 — Preserve Original Revenue GL on `reverseFolioEntry` & Unify Decimal Tax Math
- **File:** `packages/db/src/repositories/core-folio-night-audit-repository.ts`
- **Changes:**
  1. In `reverseFolioEntry`: query the original paired credit/revenue leg (same `posting_batch_id` / `reference_no` / `folio_window_id` where `logo_gl_account_code LIKE '600.%'`) so the reversal debits the **exact original revenue GL** (`600.01.001` Rooms, `600.02.001` F&B, `600.03.001` Spa, etc.) and credits the exact original AR control account (`120.01.001`) and tax GLs (`391.01.%`, `360.04.%`).
  2. Replace all `Math.round(amount * 100)` IEEE-754 float math in `postFolioCharge` and `executeNightAuditRollover` with integer kuruş / `@panoptesh/kernel` `Money` arithmetic.
  3. Read KDV (`10%` / `20%`) and Konaklama Vergisi (`2%`) rates from `public.statutory_tax_rate_schedule` for the active `business_date` instead of hardcoding `0.10` / `0.02`.

### Step 1.3 — Fix Night Audit Room-Charge Engine & Auto-Dirtying Occupied Rooms
- **File:** `packages/db/src/repositories/core-folio-night-audit-repository.ts`
- **Changes:**
  1. For each `CHECKED_IN` stay during `executeNightAuditRollover`:
     - Resolve the nightly gross/net charge in strict priority order: (a) `agreed_nightly_breakdown_jsonb[businessDate]`, (b) `agreed_total_try / totalNights` if `agreed_total_try > 0`, (c) `rms_daily_rate_restriction_grid` rate + child-age bracket adjustments from `child_ages_months` & `rate_plan_child_age_bracket`.
     - Post consistently using the unified GROSS-inclusive or NET-exclusive tax calculator (matching `postFolioCharge` so statement & trial balance reconcile to 0.00 kuruş).
  2. Inside the same Night Audit rollover transaction:
     - Transition all `OCCUPIED` / `OCCUPIED_STAYOVER` `public.physical_unit` rows to `hk_condition_status = 'DIRTY'`.
     - Insert morning `STAYOVER_REFRESH` rows into `public.hk_room_cleaning_task` for the new `business_date` (idempotent on `(tenant_id, unit_id, business_date, task_type)`).

### Step 1.4 — Replace Hardcoded Night Audit Readiness, City Ledger AR & Kur Farkı Stubs
- **File:** `apps/edge-api-server/src/routers/domain-router-handlers.ts`
- **Changes:**
  1. `getNightAuditReadiness`: query real PostgreSQL counts for `openCashierShiftsCount` (from `pos_cashier_shift_session` where `closed_at IS NULL`), `unbatchedEftPosTerminalsCount` (unsettled card payment lines), pending due-ins (`CONFIRMED` with `arrival_date = business_date`), and pending due-outs (`CHECKED_IN` with `departure_date = business_date`).
  2. `cityLedgerAr.getCityLedgerAging`: query real `folio_ledger_entry` (`120.02.%`) grouped into `0-30`, `31-60`, `61-90`, `90+` day buckets by corporate/agency account.
  3. `cityLedgerAr.generateBatchAgencyInvoice`: query real uninvoiced `120.02.%` entries for the selected agency, compute exact KDV & Konaklama tax sums via `@panoptesh/kernel`, insert a real `e_document_invoice` + `integration_transactional_outbox` row (remove hardcoded `'6428.57'`, `'1285.71'`, `settledStaysCount: 3`).
  4. `kurFarkiSettlement.postKurFarkiInvoice`: persist real balanced `601`/`646`/`656` FX variance journal entries into `folio_ledger_entry` + `e_document_invoice` inside a PG transaction before returning `POSTED_TO_GL`.
  5. **Advance Deposits (`340 Avanslar`)**: add `postAdvanceDeposit` (`DR 102.01.001 / CR 340.01.001`) and `applyDepositToStayFolio` (`DR 340.01.001 / CR 120.01.001`) + partial refund support so pre-arrival deposits reconcile cleanly into `deposit_ledger_balance` during Night Audit.

### Step 1.5 — Enforce Supervisor PIN on Folio Void / Rebate Modal
- **Files:** `packages/ui/src/hospitality-client-runtime.ts`, `apps/web-enterprise/src/portal-server.tsx`
- **Changes:**
  1. Add a `supervisorPin` / `badgeUidHex` input field to `openFolioVoidRebateModal` when the reversal exceeds the actor's `supervisor_override_cap` (or for any posted charge void).
  2. Validate the supervisor PIN via `verifyStaffBadgeSwitchAsync` on the server endpoint before executing `reverseFolioEntry`.

---

## Verification Gate (Live PostgreSQL 17.11)
1. Post a `1,120.00 TRY` gross room charge (`1,000.00` net + `20.00` KV + `100.00` KDV) to a reservation folio -> assert `getReservationBalanceTry` returns **`"1120.00"`** (NOT `"0.00"`).
2. Post a `500.00 TRY` payment -> assert `getReservationBalanceTry` returns **`"620.00"`**.
3. Post an F&B charge (`600.02.001`) and reverse it -> assert reversal debit leg uses **`600.02.001`** (NOT `600.01.001`) and folio balance returns to prior exact kuruş.
4. Execute `executeNightAuditRollover` with 1 `CHECKED_IN` stay in an `INSPECTED` room -> assert:
   - Nightly rate matches `agreed_nightly_breakdown_jsonb` / `agreed_total_try`.
   - `night_audit_run_log.guest_ledger_balance` equals the true `120.01.%` balance (> 0).
   - The occupied `physical_unit` transitions to `hk_condition_status = 'DIRTY'` and a `STAYOVER_REFRESH` `hk_room_cleaning_task` row is created for the new business date.
   - An `integration_transactional_outbox` `LOGO_REST` mahsup row is enqueued.
5. Run `pnpm --filter @panoptesh/db build && pnpm vitest run packages/db/src/__tests__/pg-accounting-and-inventory.test.ts` — 100% PASS.
6. Commit with detailed notes (`fix(alpharemed-01): ...`).
