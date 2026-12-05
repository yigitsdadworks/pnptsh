# Alpha Remediation — Sprint 03: Front Office PMS Lifecycle, Sharers, Room Moves & KBS 1774

**Domain:** Pillar 1 — Front Office & PMS (`PMS-01`..`PMS-17`)  
**Priority:** P0 / P1 Day-1 Blocker  
**Goal:** Make core Front Desk shift operations (sharers, mid-stay room moves, split-night stays, check-in room-readiness & KBS 1774 validation, check-out, no-show, early CI/late CO fees, lost key revocation, and rate-plan-bound cancellation penalties) work end-to-end against PostgreSQL 17.11 with zero constraint crashes.

---

## Root Problems Addressed (Audit Citations)
1. `packages/db/src/apply-constraints.ts:227-234`: `reservation_stay_occupant` has `EXCLUDE USING gist (tenant_id WITH =, unit_id WITH =, daterange(arrival_date, departure_date, '[)') WITH &&)`, which **crashes (`23P01`) whenever adding a 2nd guest sharer** to the same room, while `reservation_master` has **no** unit-date overlap GiST constraint!
2. `packages/db/src/repositories/reservation-lifecycle-repository.ts:448-538`: `modifyReservation` never recalculates rates on category upgrade/downgrade, has no `CHECKED_OUT` guard, leaves the vacated room `OCCUPIED` and new room `VACANT` on room moves, and cannot split mid-stay segments.
3. `reservation-lifecycle-repository.ts:567-579` & `apps/edge-api-server/src/routers/domain-router-handlers.ts:801-1039`: `transitionReservationStatus('CHECKED_IN')` ignores room `INSPECTED` state and KBS 1774 required passport fields; Edge `executeFrontDeskCheckIn` defaults `unitFromState` to `'VACANT'`/`'INSPECTED'` and writes KBS only to RAM.
4. `packages/db/src/repositories/external-integration-adapters.ts:307-319`: `evaluateCancellationPolicyPenalty` grabs `LIMIT 1` policy per tenant instead of the reservation's actual `rate_plan_id` / `cancel_policy_id`.
5. `packages/ui/src/hospitality-client-runtime.ts:537-691, 1329-1541`: `openRoomModal` has no Room Move, Check-Out, No-Show, or Lost-Key Re-Encode action; `resizeTapeChartStay` unconditionally toasts `'success'` without checking `res.ok` or rolling back DOM on failure.

---

## Concrete Implementation Steps

### Step 3.1 — SQL Migration: Fix Sharer GiST & Add Primary Unit-Date + Lock-Off Exclusivity
- **Files:** `packages/db/sql/013_fix_sharer_gist_and_unit_overlap.sql` (new forward-only migration registered in `scripts/migrate-prod-db.mjs` & `scripts/rebuild-test-db.mjs`), `packages/db/src/apply-constraints.ts`
- **Changes:**
  1. Drop the broken unit-date GiST constraint on `public.reservation_stay_occupant` (replace with a unique constraint on `(tenant_id, reservation_id, profile_id)` so multiple sharers can occupy the same room/dates cleanly!).
  2. Add a partial GiST exclusion constraint on `public.reservation_master` (`EXCLUDE USING gist (tenant_id WITH =, assigned_unit_id WITH =, daterange(arrival_date, departure_date, '[)') WITH &&) WHERE (assigned_unit_id IS NOT NULL AND reservation_status IN ('CONFIRMED', 'CHECKED_IN'))`) preventing double-selling any physical unit!
  3. Add a `BEFORE INSERT OR UPDATE` trigger enforcing `lock_off_dag_edge` parent/child mutual exclusivity (cannot assign a child unit on overlapping dates while its parent lock-off suite is `CONFIRMED`/`CHECKED_IN`, and vice versa).

### Step 3.2 — Real Room Move, Split-Night Stay & Rate Recalculation (`ReservationLifecycleRepository`)
- **File:** `packages/db/src/repositories/reservation-lifecycle-repository.ts`
- **Changes:**
  1. Add `moveRoomAtomic(tenantId, reservationId, targetUnitId, { recalculateRate, upgradeFeeTry, reason })`:
     - Rejects if reservation is `CHECKED_OUT` or `CANCELLED`.
     - Verifies `targetUnitId` is `VACANT` and `INSPECTED` (and not `OOO`) and free across remaining nights.
     - Updates old unit to `fo_occupancy_status = 'VACANT'`, `hk_condition_status = 'DIRTY'` and spawns a `ROOM_MOVE_CLEAN` HK task; updates new unit to `fo_occupancy_status = 'OCCUPIED'`; updates `reservation_master.assigned_unit_id`.
     - If `recalculateRate` or `upgradeFeeTry > 0`, posts an adjustment entry to the stay's folio and updates `agreed_total_try`.
     - Logs a `ROOM_MOVE` audit event.
  2. Guard `modifyReservation` against `CHECKED_OUT`/`CANCELLED` stays and recalculate `agreed_total_try` when dates or unit category change.

### Step 3.3 — Enforce Check-In Room Readiness Gate, Full KBS 1774 Validation & No-Show / Early-CI / Late-CO
- **Files:** `packages/db/src/repositories/reservation-lifecycle-repository.ts`, `packages/db/src/repositories/external-integration-adapters.ts`
- **Changes:**
  1. In `transitionReservationStatus('CHECKED_IN')`:
     - Verify assigned `physical_unit` is `hk_condition_status = 'INSPECTED'` (unless explicit supervisor `overrideDirtyCheckIn: true` with audit log) and NOT `OOO`.
     - Validate KBS 1774 required identity fields (`citizenship_country`, `tckn_or_passport`, `birth_date`, `first_name`, `last_name`) on the primary occupant and enqueue a real `PENDING` `KBS_EGM` row in `public.integration_transactional_outbox` (not RAM!).
  2. In `transitionReservationStatus('CHECKED_OUT')`:
     - Reject if `getReservationBalanceTry > 0` (unless `allowCityLedgerTransfer: true` with corporate/agency target).
     - Set `physical_unit` to `VACANT` + `DIRTY`, spawn `DEPARTURE_CLEAN` HK task, revoke active `credential_media_pass` keys for the stay, and enqueue `KBS_CIKIS` in `integration_transactional_outbox`.
  3. Add `processNoShowBatch(tenantId, businessDate)`: marks past-due `CONFIRMED` reservations `NO_SHOW`, evaluates cancellation/no-show penalty using the reservation's actual `rate_plan_id` / `cancel_policy_id`, posts penalty if applicable, and releases `RESERVED` units to `VACANT`.
  4. Fix `evaluateCancellationPolicyPenalty` (`external-integration-adapters.ts:307-319`) to join `reservation_master` -> `rate_plan` -> `cancellation_deposit_policy` (never `ORDER BY ... LIMIT 1` across the whole tenant).
  5. Fix Edge `executeFrontDeskCheckIn` (`apps/edge-api-server/src/routers/domain-router-handlers.ts:801-1039`) and `/workflows/express-checkin` (`apps/edge-api-server/src/http-rpc-gateway.ts:11447-11600`): remove default `unitFromState = 'VACANT'` / `hkCondition = 'INSPECTED'` bypasses, read real unit state from PostgreSQL, update `reservation_master` in PostgreSQL, and enqueue KBS to `public.integration_transactional_outbox` instead of in-memory `db.outboxEvents`.
  6. **Group Master Folios & Rooming List Import (`PMS-12-GRP`, `PMS-08`)**: wire group block header creation + batch rooming-list import to create linked `reservation_master` records attached to a shared `group_master_folio_id` with default group charge-routing (Room & Tax → Group Master Window, Incidentals → Guest Window).

### Step 3.4 — Upgrade Front Desk Room Modal & Tape Chart Resize (`packages/ui` + `portal-server.tsx`)
- **Files:** `packages/ui/src/hospitality-client-runtime.ts`, `apps/web-enterprise/src/portal-server.tsx`
- **Changes:**
  1. Add **Room Move**, **Check-Out**, **Mark No-Show**, **Post Early CI / Late CO Fee**, and **Revoke & Re-Encode Keycard** actions into `openRoomModal` wired to real `/api/core-pms/*` endpoints.
  2. Fix `resizeTapeChartStay`: check `res.ok`, show `'error'` toast and restore original bar width/dates in the DOM whenever the server rejects the resize (e.g. `23P01` overlap or `CHECKED_OUT`).

---

## Verification Gate (Live PostgreSQL 17.11)
1. Apply migration `013` cleanly to `panoptesh_test`.
2. Add 2 guest sharers (`reservation_stay_occupant`) to the same reservation & room -> **PASS** (no `23P01` crash!).
3. Attempt to book two overlapping `CONFIRMED` reservations into the same `assigned_unit_id` -> **REJECTED** (`23P01` GiST exclusion).
4. Attempt to book a Lock-Off parent suite overlapping its child room -> **REJECTED** by Lock-Off exclusivity trigger.
5. Execute `moveRoomAtomic` from Room 101 to Room 102 -> assert Room 101 becomes `VACANT` + `DIRTY` (+ HK task created) and Room 102 becomes `OCCUPIED`.
6. Attempt `CHECKED_IN` into a `DIRTY` room without override -> **REJECTED**; into an `INSPECTED` room with valid KBS fields -> **PASS** + `KBS_EGM` outbox row created.
7. Attempt `CHECKED_OUT` with non-zero folio balance -> **REJECTED**; after full payment -> **PASS**, unit `VACANT`/`DIRTY`, keys revoked.
8. Run `pnpm vitest run` & commit (`fix(alpharemed-03): ...`).
