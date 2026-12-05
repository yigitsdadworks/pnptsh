# Wave-2 Sprint 02: Fix Sprint 10 Operational Workbenches, Accounting Edge Cases & Full W1–W8 Routing

**Re-Audit Blockers Addressed:** P0-5 (`FIN-02`, `WMS-02`, `TS-05` workbenches broken + `TS-05` SQL column crash & missing clawback), P1-4 (`generateBatchAgencyInvoice` window tracking, W1-only Night Audit/POS routing, `transferFolioEntryToWindow` hardcoded GL, Night Audit date filter, checkout `= '120.01.001'`), P2-15, P2-16 (`PMSScreens.tsx` W1–W8 UI).

---

## Step W2-2.1: Fix `FIN-02`, `WMS-02` & `TS-05` Operational Workbenches + `TS-05` SQL Crash
- **Problem:**
  - `apps/web-enterprise/src/screens/LiveOperationalWorkbenches.tsx:41, 51, 97, 143, 251` submits standard `<form method="post">` (URL-encoded, missing `data-pg-crud-form="true"`) to `/api/pms/...` instead of `/api/core-pms/...`.
  - `apps/web-enterprise/src/portal-server.tsx:9693-9697` (`/api/core-pms/timeshare/trigger-cayma-clawback`) queries nonexistent SQL columns `contract_date` and `cooling_off_deadline` (live schema has `signed_at` and `cooling_off_ends_at`), and `L9724` never updates `ts_qa_and_commission_ledger` to claw back sales rep commissions.
- **Fix:**
  1. Update all 5 form actions in `LiveOperationalWorkbenches.tsx` to point at `/api/core-pms/...` and add `data-pg-crud-form="true"` (or dedicated client JSON fetch handlers in `hospitality-client-runtime.ts`) so submissions send valid JSON and render toast + live refresh.
  2. Fix `portal-server.tsx:9693-9724` to query `signed_at` and `cooling_off_ends_at` (with proper 14-day TKHK Art. 50 check), delegate to `TimeshareHoaRepository.exerciseCaymaAndClawback`, and update `public.ts_qa_and_commission_ledger` (`commission_status = 'CLAWED_BACK'`) atomically inside the same PG transaction.

## Step W2-2.2: Fix Core Folio Accounting, Night Audit Date Bounds & W1–W8 Routing
- **Problem:**
  - `CoreFolioAndNightAuditRepository.executeNightAuditRollover` (`packages/db/src/repositories/core-folio-night-audit-repository.ts:941-951`) selects `WHERE reservation_status = 'CHECKED_IN'` without `arrival_date <= closedDate AND departure_date > closedDate`, and forces `ensureWindowTx(..., 1)` instead of honoring `folio_routing_rule` / `folio_routing_rules_jsonb`.
  - `CoreFolioAndNightAuditRepository.postPosRoomChargeByUnit` (`1772-1780`) forces `windowNumber: 1` for POS/outlet charges, violating `folio_routing_rule` (e.g. F&B/Extras routed to W2).
  - `CoreFolioAndNightAuditRepository.transferFolioEntryToWindow` (`1454, 1506`) hardcodes `'120.01.001'` instead of preserving the original receivable GL sub-account.
  - `ReservationLifecycleRepository` checkout balance check (`packages/db/src/repositories/reservation-lifecycle-repository.ts:1628`) filters exact `= '120.01.001'` instead of `LIKE '120.01.%'`.
  - `CoreFolioAndNightAuditRepository.generateBatchAgencyInvoice` (`2640-2667`) only links `primaryWindowId` into `e_document_invoice`, allowing windows 2..N of the same batch to be double-billed.
- **Fix:**
  1. Add `AND rm.arrival_date <= $2::date AND rm.departure_date > $2::date` to `executeNightAuditRollover` and route nightly `ROOM_CHARGE` through `resolveActiveFolioWindowByRoomOrReservation` (honoring `folio_routing_rule` / `folio_routing_rules_jsonb`, defaulting to W1 only when no rule matches).
  2. Update `postPosRoomChargeByUnit` AND `:4102` Staff PWA `persistMinibarPostTx` (`apps/staff-mobile-pwa/src/staff-pwa-server.tsx`) to resolve the target folio window via `resolveActiveFolioWindowByRoomOrReservation` (`trxCode: 'POS_ROOM_CHARGE'` / `'MINIBAR_AR'`) honoring `folio_routing_rule` / `folio_routing_rules_jsonb` (e.g. POS -> W2, Minibar -> W4) instead of forcing `windowNumber: 1`.
  3. Update `transferFolioEntryToWindow` to query and reuse the original debit row's `logo_gl_account_code` (`120.01.%` / `120.02.%`) instead of hardcoding `'120.01.001'`.
  4. Update `reservation-lifecycle-repository.ts:1628` to filter `logo_gl_account_code LIKE '120.01.%'`.
  5. Update `generateBatchAgencyInvoice` to stamp `e_document_invoice_id` (or insert per-window/entry linkage in `city_ledger_ar_settlement` / `folio_ledger_entry`) across ALL included windows so a second batch run cannot double-bill windows 2..N.

## Step W2-2.3: Expand `PMS-05` Folio UI From 4 Windows to Full W1–W8 & Fix Printable PDF Links
- **Problem:** `apps/web-enterprise/src/screens/PMSScreens.tsx:2393-2672` and `hospitality-client-runtime.ts` still render only Windows 1–4, and printable folio/invoice PDF links at `PMSScreens.tsx:2659, 3350` are incomplete/broken.
- **Fix:**
  1. Render all 8 canonical folio windows (`W1` Room & Tax, `W2` Guest Extras/F&B, `W3` Thermal Spa/Medical, `W4` Minibar/Laundry, `W5` Agency/B2B Master, `W6` Corporate/Group Master, `W7` Devremülk/Owner Mahsup, `W8` Deposits/Incidental Hold) in `PMSScreens.tsx` (`PMS-05`), displaying active `folio_routing_rules_jsonb` / `folio_routing_rule` badges and a live routing-rule editor wired to `POST /api/core-pms/reservations/:id/folio-routing`.
  2. Wire the printable folio/invoice links at `PMSScreens.tsx:2659, 3350` to the live PostgreSQL printable statement endpoint (`/api/core-pms/folio/printable-statement` with `reservationId` & `windowNumber`) so front-desk staff can print real guest/agency folio statements.

---

## Acceptance Criteria & Verification Tests
1. Live HTTP + PostgreSQL 17.11 test (`pg-wave2-sprint02-workbenches-and-accounting.test.ts`):
   - Submitting JSON to all 3 workbench endpoints (`FIN-02` outbox dispatch & GİB XML preview, `WMS-02` blind receiving lot creation, `TS-05` Cayma + `ts_qa_and_commission_ledger` `CLAWED_BACK`) succeeds with HTTP `200` and real PG mutations.
   - `postPosRoomChargeByUnit` routes POS charge to `W2` when a `POS_ROOM_CHARGE -> W2` routing rule exists.
   - `executeNightAuditRollover` skips reservations outside `arrival_date <= closedDate < departure_date` and honors W5/W6 agency/group routing rules.
   - `generateBatchAgencyInvoice` across 2 windows rejects/skips both windows on a second run (zero double-billing).
   - `transferFolioEntryToWindow` preserves original `120.01.002` / `120.02.001` GL code.
2. `@panoptesh/db`, `@panoptesh/ui`, `@panoptesh/web-enterprise` builds PASS.
