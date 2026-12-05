# Wave-2 Sprint 01: Kill `:4100` RAM Gateway Split-Brain, Snapshot PG Clobber & Look-to-Book Math

**Re-Audit Blockers Addressed:** P0-1 (`P2.3` static gate), P0-2 (`:4100` RAM split-brain + snapshot clobber), P0-7 (Look-to-Book `boardBasis` & child surcharge math), P0-8 (`:4100` embedded `/express-checkout` calling `postFolioCharge`), P1-9 (lost-key re-encode in `openRoomModal`, `moveRoomAtomic` rate math), P1-14 (`:4100` `PMS-10` HK discrepancy routing).

---

## Step W2-1.1: Eliminate `P2.3` Static Gate Failure & Rewire `PMS-05` Folio Modals to `/api/core-pms/*`
- **Problem:** `apps/web-enterprise/src/portal-server.tsx:7089` literally contains `if (req.method === 'POST' && pmsSubpath === 'folio-void-rebate')`, tripping `scripts/verify-zero-fallback-gates.mjs:129-133` (`P2.3`). Meanwhile `packages/ui/src/hospitality-client-runtime.ts:2079, 2356, 2493` still post `PMS-05` folio split, payment, and void/rebate actions to `/api/pms/*` (RAM Gateway).
- **Fix:**
  1. Rewire `hospitality-client-runtime.ts` (`openFolioPaymentModal`, `openFolioVoidRebateModal`, `openFolioSplitModal`) to call canonical PG endpoints under `/api/core-pms/folio/...` (`/api/core-pms/folio/payments`, `/api/core-pms/folio/entries/:entryId/reverse`, `/api/core-pms/folio/entries/:entryId/transfer`).
  2. Remove the legacy `pmsSubpath === 'folio-void-rebate'` and `pmsSubpath === 'folio-settle-payment'` proxy branches in `apps/web-enterprise/src/portal-server.tsx` (`~L7085-7160`) while keeping supervisor PIN/badge override enforcement on `/api/core-pms/folio/entries/:entryId/reverse`.
  3. Verify `node scripts/verify-zero-fallback-gates.mjs` passes **`P2.3`** with 0 hits.

## Step W2-1.2: Rewire `PMS-01` Drag-Drop, Group Rooming & `PMS-10` Night Audit / Discrepancy to `/api/core-pms/*` + Disable Snapshot PG Clobber
- **Problem:**
  - `PMS-01` drag-drop (`hospitality-client-runtime.ts:1475` -> `/api/pms/tape-chart-move`), Group Rooming (`3011`), and `PMS-10` Night Audit / HK discrepancy actions (`4242` -> `/api/pms/night-audit-action`) hit Gateway RAM (`http-rpc-gateway.ts:5234-6125`, `router-state-synchronizer.ts:2108-2400`) with hardcoded `'4500.00'`/`'6200.00'` rates.
  - Background snapshot flush (`packages/db/src/live-postgres-write-through-adapter.ts:431-433, 465-467`) issues `ON CONFLICT ... DO UPDATE` overwriting live `physical_unit` and `reservation_master` statuses modified by `:4102` Staff PWA and `:4103` Guest SuperApp.
- **Fix:**
  1. Rewire `PMS-01` drag-drop (`resizeTapeChartStay` / move handler) to call `POST /api/core-pms/reservations/:id/move-room` (`ReservationLifecycleRepository.moveRoomAtomic`).
  2. Rewire Group Rooming import modal (`hospitality-client-runtime.ts:3011`) to call `POST /api/core-pms/groups/:id/rooming-list`.
  3. Rewire `PMS-10` Night Audit actions (precheck, rollover, no-show batch, HK discrepancy resolution) to call `/api/core-pms/night-audit/...`, `/api/core-pms/reservations/no-show-batch`, and `/api/core-pms/hk/discrepancies/:id/resolve`.
  4. In `packages/db/src/live-postgres-write-through-adapter.ts` (`~L420-480`), change `physical_unit` and `reservation_master` snapshot sync from `ON CONFLICT DO UPDATE` to `ON CONFLICT DO NOTHING` (never overwrite live operational columns written by normalized repositories or `:4101`–`:4103`).

## Step W2-1.3: Fix `:4100` Embedded `/api/superapp/*` Routes (`L7932-7940`), Look-to-Book Math & `moveRoomAtomic` Rate Math
- **Problem:**
  - `apps/web-enterprise/src/portal-server.tsx:7932-7940` maps embedded `/api/superapp/*` routes to broken/stub handlers — including `'/api/superapp/express-checkout'` routing to `folioBilling.postFolioCharge` (`L7939`, adding a new charge instead of checking out!) and the embedded thermal bath route hitting a stub.
  - Look-to-Book client (`hospitality-client-runtime.ts:2786-2794`) sends `boardBasis` while Gateway (`http-rpc-gateway.ts:4462`) reads `boardBasisCode` (defaulting to `'BB'`), and `http-rpc-gateway.ts:4485` multiplies child `%` against the entire multi-adult stay `baseContractRate` instead of per-adult/child bracket base (diverging from Night Audit).
  - `ReservationLifecycleRepository.moveRoomAtomic` (`packages/db/src/repositories/reservation-lifecycle-repository.ts:1299-1307`) writes `adjustmentTry` delta into `nightly_rate_try` instead of actual nightly rate and uses JS float math.
  - `openRoomModal` (`hospitality-client-runtime.ts:707-804`) needs clean lost-key re-encode trigger wired to `POST /api/core-pms/reservations/:id/reissue-keycard`.
- **Fix:**
  1. Rewire ALL embedded `/api/superapp/*` routes at `portal-server.tsx:7932-7940` (both embedded express-checkout and embedded bath booking) to real PostgreSQL repository logic (or clean proxy to `:4103` handlers — never `postFolioCharge` or RAM stubs).
  2. Rewire Look-to-Book quote & book in `hospitality-client-runtime.ts` to `/api/core-pms/rms/quote` & `POST /api/core-pms/reservations` using `RmsRateCalendarRepository.quoteStayPricing` (and also accept `boardBasis || boardBasisCode` + fix child surcharge math in `http-rpc-gateway.ts:4462-4486` so both paths match Night Audit kuruş-for-kuruş).
  3. Fix `moveRoomAtomic` (`reservation-lifecycle-repository.ts:1299-1307`) to use `@panoptesh/kernel` `Money` / `Decimal` and persist the true `newNightlyRateTry` (base nightly rate + upgrade delta) on `reservation_stay_segment`.
  4. Verify `openRoomModal` exposes and calls `POST /api/core-pms/reservations/:id/reissue-keycard` cleanly.

---

## Acceptance Criteria & Verification Tests
1. `node scripts/verify-zero-fallback-gates.mjs` passes **`P2.3`** (0 matches on `folio-void-rebate` proxy).
2. Live PostgreSQL 17.11 + HTTP integration test (`pg-wave2-sprint01-kill-ram-splitbrain.test.ts`):
   - Snapshot write-through flush does NOT clobber a `physical_unit` marked `CLEAN_UNINSPECTED`/`INSPECTED` by `:4102` or a `reservation_master` marked `CHECKED_OUT` by `:4103`.
   - Look-to-Book quote with `boardBasis: 'HB'` and 1 child (age 72m) returns exact `HB` supplement + per-child bracket math matching `RmsRateCalendarRepository.quoteStayPricing` and Night Audit.
   - `moveRoomAtomic` persists exact `Decimal` `nightly_rate_try` (not just delta) on `reservation_stay_segment`.
   - `:4100` embedded `/api/superapp/express-checkout` never posts a new charge.
3. `@panoptesh/db`, `@panoptesh/ui`, `@panoptesh/web-enterprise` typecheck/build PASS.
