# Alpha Remediation — Sprint 10: Statutory Outbox Workers, W1–W8 Routing UI & Cutover CLI

**Domain:** Cross-Cutting Production Readiness — Statutory Connectors, Full W1–W8 Folio Routing, Queue Room SMS, Cutover CLI & Final E2E Certification  
**Priority:** P1 / P2  
**Goal:** Wire the existing real Turkish statutory XML builders (`connector-tr-statutory`, `connector-logo-rest`) into live PostgreSQL outbox dispatch workers, expose full W1–W8 folio routing in the ERP UI, replace the last hardcoded `queueRoom` & `logoAndGibOutbox` stubs, fix `elektra-cutover-cli` self-blindness, and lock everything down with a comprehensive zero-mock PG integration test suite.

---

## Root Problems Addressed (Audit Citations)
1. `apps/edge-api-server/src/routers/domain-router-handlers.ts:1923-1938`: `logoAndGibOutbox.getOutboxQueueStatus` returns hardcoded `{ stagedCount: 2, dispatchedCount: 145, ackLinkedCount: 140, failedPendingRetryCount: 3 }`.
2. `packages/connector-tr-statutory/src/index.ts:1518-1887` & `packages/connector-logo-rest/src/index.ts:668-854`: Real UBL-TR/KBS XML builders and Logo REST clients exist, but runtime outbox workers are not invoking them on `PENDING` `GIB_UBL_TR`, `KBS_EGM`, and `LOGO_REST` outbox rows.
3. `packages/ui/src/hospitality-client-runtime.ts:2101-2352`: Folio payment/void/transfer modals only expose windows `1..4` instead of full `W1`–`W8` plus automated charge-code routing rules (`ROOM -> W1`, `FNB -> W2`, `SPA -> W3`, `AGENCY -> W8`).
4. `apps/edge-api-server/src/routers/domain-router-handlers.ts:1046-1082`: `queueRoom.getQueuedArrivals` returns `[]` and `escalateQueuePriority` returns hardcoded `queueId: 'Q-002'`, `escalatedScore: 150`.
5. `tools/elektra-cutover-cli/src/index.ts:1384, 1465-1468`: Hardcodes `panopteshChildPricing: '0.00'` and defaults KALE/GMP-3/Logo/OTB hardware parity flags to `?? true`.

---

## Concrete Implementation Steps

### Step 10.1 — Wire Real Statutory Outbox Dispatch Workers (`GIB_UBL_TR`, `KBS_EGM`, `LOGO_REST`)
- **Files:** `packages/db/src/repositories/external-integration-adapters.ts`, `apps/edge-api-server/src/routers/domain-router-handlers.ts`, `apps/web-enterprise/src/portal-server.tsx`
- **Changes:**
  1. Wire `TransactionalOutboxWorker` / `dispatchPendingOutboxBatch` to route:
     - `GIB_UBL_TR` rows -> `connector-tr-statutory` UBL-TR XML builder + configured GİB integrator endpoint (or explicit `PENDING_EXTERNAL_TRANSPORT` if endpoint env unset, saving generated XML preview cleanly).
     - `KBS_EGM` / `KBS_CIKIS` rows -> `connector-tr-statutory` KBS 1774 XML builder + configured EGM/Jandarma endpoint.
     - `LOGO_REST` rows -> `connector-logo-rest` accounting mahsup client + configured Logo REST endpoint.
  2. Replace hardcoded `{ stagedCount: 2, dispatchedCount: 145, ackLinkedCount: 140, failedPendingRetryCount: 3 }` in `logoAndGibOutbox.getOutboxQueueStatus` (`domain-router-handlers.ts:1923-1938`) with a live `SELECT delivery_status, COUNT(*) FROM public.integration_transactional_outbox GROUP BY delivery_status` query!

### Step 10.2 — Expand Folio UI to Full W1–W8 & Charge-Code Routing Engine
- **Files:** `packages/ui/src/hospitality-client-runtime.ts`, `packages/db/src/repositories/core-folio-night-audit-repository.ts`, `apps/web-enterprise/src/screens/LiveCorePmsSpinePanels.tsx`
- **Changes:**
  1. Expand window selectors in `openFolioPaymentModal`, `openFolioVoidRebateModal`, and `transferFolioEntryToWindow` UI from `1..4` to full **`W1`–`W8`** (W1 Guest Personal, W2 Extras/F&B, W3 Spa/Wellness, W4 Minibar, W5 Deposit/Advance, W6 Group Master, W7 Corporate, W8 Agency/City Ledger).
  2. Add per-reservation charge-code routing rules (`folio_routing_instruction` or JSONB rules on `reservation_master`) honored automatically by `resolveActiveFolioWindowByRoomOrReservation` (from Sprint 02) so POS/Spa/Night Audit charges land in the configured window automatically!

### Step 10.3 — Real PostgreSQL Queue Room & Fix Elektra Cutover CLI Self-Blindness
- **Files:** `apps/edge-api-server/src/routers/domain-router-handlers.ts`, `tools/elektra-cutover-cli/src/index.ts`
- **Changes:**
  1. Replace `queueRoom.getQueuedArrivals` (`return []`) and `escalateQueuePriority` (`'Q-002'`, `150`) with real PostgreSQL queries over `reservation_master` (`reservation_status = 'CONFIRMED'` with `arrival_date = business_date` and assigned unit not yet `INSPECTED`), linked to HK `INSPECTED` events + `integration_transactional_outbox` SMS notification enqueue.
  2. In `tools/elektra-cutover-cli/src/index.ts`:
     - Replace hardcoded `panopteshChildPricing: '0.00'` (`L1384`) with a real live quote via `quoteAndValidateStayPricing` (Sprint 04).
     - Remove `?? true` defaults on KALE/GMP-3/Logo/OTB cutover parity gates (`L1465-1468`) — fail closed (`false`) unless explicitly verified!

### Step 10.4 — Upgrade High-Traffic CRUD Workbenches & Confirm Zero `"ALPHA MODULE"` Fallbacks
- **Files:** `apps/web-enterprise/src/screens/screen-pg-table-map.tsx`, `apps/web-enterprise/src/screens/Depts13To16CompleteScreens.tsx`
- **Changes:**
  1. Audit `screen-pg-table-map.tsx` to ensure `0` registered screens ever hit the `"ALPHA MODULE — NOT YET BUILT"` fallback.
  2. Upgrade the highest-traffic secondary CRUD screens (`FIN-02` E-Document Hub with GİB status & XML/PDF download actions, `WMS-02` Blind Receiving Dock with PO variance & lot creation, and `TS-05` Cayma/Senet Workbench with live 14-day countdown & clawback trigger) from raw single-table editors to operational action workbenches.

### Step 10.5 — Full Zero-Mock PostgreSQL Operational Readiness Certification Suite
- **File:** `packages/db/src/__tests__/pg-alpharemed-day1-shift.test.ts` (NEW)
- **Coverage:** End-to-end automated shift simulation against live PostgreSQL 17.11:
  - Create reservation with child-age bracket + CTA/MinLOS check + 2 guest sharers -> Check-In (INSPECTED gate + KBS outbox) -> POS order + line void + split check + BOM FEFO depletion + Room Charge to real folio -> Minibar post -> Spa booking with 25m buffer GiST check -> Mid-stay Room Move -> Night Audit rollover (agreed rate + auto-dirty occupied rooms + real `120.01.001` balance) -> Maid clean -> Supervisor fail → re-clean → Supervisor approve `INSPECTED` -> Express Checkout (`CHECKED_OUT` + `VACANT`/`DIRTY` + key revoke + e-Arşiv outbox).

---

## Verification Gate (Final Day-1 Shift Certification)
1. `DATABASE_URL="postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test" pnpm vitest run` -> **100% PASS** (including `pg-alpharemed-day1-shift.test.ts` and all 4 existing Sprint 8 suites).
2. `DATABASE_URL="postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test" node scripts/verify-zero-fallback-gates.mjs` -> **100% PASS**.
3. Re-run the blind real-world readiness audit to confirm every pillar scores **≥ 85%**.
4. Commit (`feat(alpharemed-10): ...`).
