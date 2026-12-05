# Alpha Remediation — Sprint 08: Deeded Timeshare / Devremülk, Aidat & KMK 634 Governance

**Domain:** Pillar 7 — Deeded Timeshare / Devremülk & HOA (`TS-*`, `:4103` Owner Portal)  
**Priority:** P1  
**Goal:** Resolve the active KMK Art. 31 statutory proxy cap contradiction (`40%` vs `5%`), replace hardcoded Timeshare/Senet/Tour RPC fixtures with live PostgreSQL workflows, and implement real monthly Aidat accrual, partial payment FIFO allocation, 14-day TKHK Art. 50 Cayma reversal, and WebTapu 4-gate deed transfer.

---

## Root Problems Addressed (Audit Citations)
1. `apps/edge-api-server/src/routers/domain-router-handlers.ts:2270` vs `apps/guest-owner-superapp/src/index.ts:741`: **Active Statutory Contradiction** — KMK Art. 31 proxy voting cap is enforced as **`40%`** (`proxyFortyPctCap`) in Edge API vs **`5%` (`1/20`, `ONE_TWENTIETH`)** in SuperApp! (Under Turkish KMK Law 634 Art. 31, for properties with >40 independent sections, one person cannot hold proxies exceeding **5%** of total votes — `1/20` is the legal rule; `40%` is illegal!).
2. `apps/edge-api-server/src/routers/domain-router-handlers.ts:1977-2356`: `timeshareTourCark`, `devremulkContractCayma`, `senetVault`, and `rentalPoolMahsup` return hardcoded fixtures (`45/32/28/12/5`, `'DVR-081'`, `240` notes, `23400000.00`, `450` weeks).
3. No automated monthly Aidat accrual batch by `arsaPayi`, no partial payment FIFO allocation (late interest → principal), no direct owner Aidat card/EFT payment, and no executable WebTapu 4-gate resale transfer workflow.

---

## Concrete Implementation Steps

### Step 8.1 — Reconcile KMK Art. 31 Statutory Proxy Cap (`5%` / `1/20`)
- **Files:** `packages/domain/src/timeshare/devremulk-timeshare-engine.ts`, `apps/edge-api-server/src/routers/domain-router-handlers.ts`, `apps/guest-owner-superapp/src/index.ts`
- **Changes:**
  1. Export a single canonical `evaluateKmkArt31ProxyLimit(totalIndependentUnits, heldProxyCount)` from `@panoptesh/domain`:
     - If `totalIndependentUnits > 40`: cap = `Math.floor(totalIndependentUnits * 0.05)` (`5%`, `1/20` per KMK Art. 31).
     - If `totalIndependentUnits <= 40`: cap = `2` proxies per person per KMK Art. 31.
  2. Replace the illegal `40%` cap in `domain-router-handlers.ts:2270` and duplicate constant in `guest-owner-superapp/src/index.ts:741` with this single canonical helper.

### Step 8.2 — Real PG Aidat Accrual Batch, Partial Payment FIFO & Late Interest
- **Files:** `packages/db/src/repositories/timeshare-hoa-repository.ts` (or `devremulk-repository.ts`), `apps/edge-api-server/src/routers/domain-router-handlers.ts`
- **Changes:**
  1. Add `runMonthlyAidatAccrualBatch(tenantId, billingYearMonth, totalBudgetTry)`:
     - Iterates all active `timeshare_deed_contract` rows, allocates each owner's exact share using `@panoptesh/kernel` `RationalShare` (`arsa_payi_numerator / arsa_payi_denominator`) with largest-remainder kuruş balancing (0.00 kuruş rounding leak!), and inserts idempotent `ts_hoa_aidat_ledger` rows.
  2. Add `postAidatPartialPaymentFifo(tenantId, contractId, paidAmountTry, paymentMethod)`:
     - Computes statutory 5%/month daily late interest (`KMK Art. 20`) on overdue periods, allocates payment FIFO (accrued late interest first, then oldest unpaid principal periods), and posts balanced double-entry accounting entries (`102.01.001` / `120.03.001` HOA Receivable).
  3. Wire direct owner Aidat Card/EFT payment (`POST /api/superapp/pay-aidat` on `:4103` Owner Portal) to `postAidatPartialPaymentFifo` via PCI Vault / 3DS so co-owners can pay Aidat directly without waiting for rental-pool Mahsup.
  4. Wire `POST /api/superapp/rci-deposit` to persist the locked week directly into `public.ts_annual_usage_election` (keyed by the authenticated owner's real `ts_contract_id`, removing all RAM/baseline state shortcuts) and mark the period `DEPOSITED_RCI` so it cannot be double-booked or transferred.

### Step 8.3 — Real PG Tour/Çark, TKHK Art. 50 Cayma, Senet Vault & WebTapu 4-Gate Transfer
- **Files:** `packages/db/src/repositories/timeshare-hoa-repository.ts`, `apps/edge-api-server/src/routers/domain-router-handlers.ts`
- **Changes:**
  1. Replace ALL hardcoded fixtures (`45/32/28/12/5`, `'DVR-081'`, `240`, `23400000.00`, `450`) in `domain-router-handlers.ts:1977-2356` with real PostgreSQL queries against `ts_sales_tour_cark_log`, `timeshare_deed_contract`, `promissory_senet_note`, `ts_qa_and_commission_ledger`, and `ts_rental_pool_distribution`.
  2. Implement `executeWebTapuResaleTransfer(tenantId, contractId, buyerProfileId)` enforcing all 4 statutory gates inside a single PG transaction:
     - Gate 1: Zero unpaid Aidat balance (`SUM(aidat_balance) === 0`).
     - Gate 2: Zero unpaid promissory senet notes (`promissory_senet_note` custody check).
     - Gate 3: No active RCI Spacebank lock on upcoming transferred period.
     - Gate 4: Verified WebTapu application reference number -> transfers `buyer_profile_id`, logs `TAPU_TRANSFERRED` audit event.

---

## Verification Gate (Live PostgreSQL 17.11)
1. Unit + PG test for KMK Art. 31 proxy cap on a 100-unit resort: `5` proxies allowed, `6` proxies rejected in BOTH Edge API and SuperApp (zero `40%` references left).
2. Run `runMonthlyAidatAccrualBatch` across 3 deed contracts -> assert sum of allocated owner Aidat equals `totalBudgetTry` to the exact kuruş (`0.00` residual); post partial payment -> verify FIFO interest-first allocation.
3. Attempt `executeWebTapuResaleTransfer` with unpaid Aidat -> **REJECTED (`GATE_1_AIDAT_DEBT_BLOCK`)**; settle Aidat -> **PASS** and `buyer_profile_id` updates cleanly.
4. Grep `domain-router-handlers.ts` for `23400000.00`, `'DVR-081'`, `proxyFortyPctCap` -> **0 hits**.
5. Run `pnpm vitest run` & commit (`fix(alpharemed-08): ...`).
