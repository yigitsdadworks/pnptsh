# Alpha Remediation — Sprint 07: Thermal Spa 5D Scheduling, 25m Buffer & Medical Code 325

**Domain:** Pillar 6 — Thermal Spa, Medical Cure (Code 325) & Recreation (`SPA-*`, `GX-*`)  
**Priority:** P1  
**Goal:** Enforce the mandatory 25-minute thermal sanitization & refill buffer directly in PostgreSQL GiST exclusion constraints, replace RAM-only `db.spaAppointments` and fabricated therapist objects with real PG therapist rosters/skills/fatigue/commissions, and gate thermal/medical cures on real `SPA-06`/`SPA-12` medical contraindication clearance.

---

## Root Problems Addressed (Audit Citations)
1. `packages/db/src/apply-constraints.ts:191-208`: PG GiST constraints `spa_appointment_therapist_excl` and `spa_appointment_cabin_excl` only lock `tstzrange(appointment_start_ts, appointment_end_ts, '[)')` — omitting the mandatory **25-minute thermal suite sanitization & refill buffer**!
2. `apps/edge-api-server/src/routers/domain-router-handlers.ts:2741-2910`: Edge spa booking handler validates only against in-memory `db.spaAppointments` using a fabricated therapist (`certifiedSkills: ['BALI_MASSAGE', 'MEDICAL_THERMAL_MASSAGE']`, `currentDailyFatigueCredits: 20`), never writes to PG, and never calculates therapist commissions.
3. `apps/web-enterprise/src/screens/screen-pg-table-map.tsx:170-177`: `SPA-06` & `SPA-12` medical intake/contraindication clearances are disconnected CRUD tables that never block booking of hypertension/cardiac guests into 40°C thermal baths.

---

## Concrete Implementation Steps

### Step 7.1 — SQL Migration: Extend Spa GiST Constraint With 25-Minute Thermal Buffer
- **Files:** `packages/db/sql/014_spa_25m_buffer_gist_and_therapist_roster.sql` (new forward-only migration registered in `scripts/migrate-prod-db.mjs` & `scripts/rebuild-test-db.mjs`), `packages/db/src/apply-constraints.ts`
- **Changes:**
  1. Add a generated or stored column `effective_block_end_ts` (or trigger-maintained column = `appointment_end_ts + CASE WHEN thermal_refill_required THEN interval '25 minutes' ELSE interval '0 minutes' END`) on `public.spa_appointment_booking`.
  2. Recreate `spa_appointment_cabin_excl` as:
     `EXCLUDE USING gist (tenant_id WITH =, cabin_id WITH =, tstzrange(appointment_start_ts, effective_block_end_ts, '[)') WITH &&) WHERE (booking_status NOT IN ('CANCELLED', 'NO_SHOW'))`.
  3. Ensure `spa_appointment_therapist_excl` enforces non-overlapping therapist appointments (`WHERE therapist_user_id IS NOT NULL AND booking_status NOT IN ('CANCELLED', 'NO_SHOW')`).

### Step 7.2 — Real PG Therapist Roster, Fatigue Credits, Contraindication Gate & Commission Ledger
- **Files:** `packages/db/src/repositories/fnb-spa-repository.ts`, `apps/edge-api-server/src/routers/domain-router-handlers.ts`
- **Changes:**
  1. Add `bookSpaAppointmentAtomic(tenantId, input)` in `CanonicalFnbSpaRepository`:
     - Queries the real therapist row (`iam_staff_user` + `spa_therapist_skill_matrix`) and computes real today's fatigue credits (`SUM(therapist_fatigue_points)` from today's `spa_appointment_booking` rows) — rejecting with `422 THERAPIST_FATIGUE_LIMIT_EXCEEDED` or `THERAPIST_SKILL_MISMATCH`.
     - For thermal/medical cures (`requires_medical_clearance = true`), verifies a valid signed medical clearance exists for `guest_profile_id` (`health_intake_signed = true` and no uncleared hypertension/cardiac contraindication flag) — rejecting with `422 MEDICAL_CONTRAINDICATION_CLEARANCE_REQUIRED`.
     - Inserts into `public.spa_appointment_booking` (relying on the new 25-min GiST exclusion constraint to prevent cabin overlap atomically!).
     - Posts the treatment charge to the guest's real in-house folio window (`120.01.001` / `600.03.001`) if in-house, calling `evaluateHealthTourism13lExemption` (`packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts:281-416`) so verified foreign health-tourism medical cures (`Code 325`) post with 0% KDV exemption and link to the clinical cure dossier.
  2. Add `completeSpaAppointmentAndAccrueCommission(tenantId, bookingId)`: marks booking `COMPLETED`, accrues the therapist's commission percentage into `spa_therapist_commission_ledger` (or `hr_payroll_allowance_ledger`), and spawns a `25m` cabin sanitization turnaround task if `thermal_refill_required = true`.
  3. Replace the RAM-only handler in `domain-router-handlers.ts:2741-2910` to delegate directly to `CanonicalFnbSpaRepository.bookSpaAppointmentAtomic`.

---

## Verification Gate (Live PostgreSQL 17.11)
1. Apply migration `014` cleanly to `panoptesh_test`.
2. Book Thermal Cabin A from `10:00` to `11:00` with `thermal_refill_required = true` -> attempt to book Thermal Cabin A at `11:15` (inside the 25-min sanitization buffer `11:00–11:25`) -> **REJECTED (`23P01`)** by PostgreSQL GiST!
3. Book Thermal Cabin A at `11:25` -> **PASS**.
4. Attempt to book a medical thermal cure for a guest without medical clearance -> **REJECTED (`MEDICAL_CONTRAINDICATION_CLEARANCE_REQUIRED`)**; after signing clearance -> **PASS** + guest's real folio balance increases.
5. Complete the appointment -> assert therapist commission row is persisted in PostgreSQL.
6. Run `pnpm vitest run` & commit (`fix(alpharemed-07): ...`).
