# Wave-2 Sprint 05: Spa `Europe/Istanbul` Timezone Parity, Legacy OTA Route Purge & Edge Router Stub Elimination

**Re-Audit Blockers Addressed:** P1-5 (Spa UTC-vs-TRT 3-hour therapist roster mismatch), P2-2 (shadowed legacy `/api/ota/webhook/reservation-ingest` inside authenticated `/api/ota/` block), P2-18 & remaining Edge router stubs (`ftrClinic13l`, `aileBanyosuTurnaround`, `queueRoom`, `rmsRateGrid`, `b2bTourOperator`, `logoAndGibOutbox`).

---

## Step W2-5.1: Fix Thermal Spa `Europe/Istanbul` (`UTC+3`) Therapist Roster Timezone Drift
- **Problem:** `packages/db/src/repositories/fnb-spa-repository.ts` extracts `.toISOString().slice(11, 19)` (UTC) and compares it directly against `public.spa_therapist_roster.shift_start_time` / `shift_end_time` (stored in local hotel time `Europe/Istanbul`, `UTC+3`), causing a 3-hour shift mismatch where valid 09:00–12:00 TRT bookings fail with `THERAPIST_OFF_SHIFT`!
- **Fix:**
  1. Add a deterministic helper `formatTimeInPropertyTimezone(isoTs: string, timeZone = 'Europe/Istanbul'): string` using `Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })` (reading property timezone from `resort_tenant_campus` if present, defaulting to `'Europe/Istanbul'`).
  2. Use this helper in `bookSpaAppointmentAtomic` and `getSpaAvailableSlots` whenever comparing appointment start/end times against `spa_therapist_roster` shift windows.

## Step W2-5.2: Remove Shadowed Legacy `/api/ota/webhook/reservation-ingest` Route
- **Problem:** `apps/web-enterprise/src/portal-server.tsx:8752-8805` still contains a shadowed legacy `/api/ota/webhook/reservation-ingest` handler inside the staff-authenticated `pathname.startsWith('/api/ota/')` block, duplicating the real public HMAC-SHA256 handler at `L8526-8682`.
- **Fix:**
  1. Remove the dead/shadowed legacy branch at `portal-server.tsx:8752-8805` so there is exactly ONE canonical HMAC-SHA256 / BasicAuth `POST /api/ota/webhook/reservation-ingest` route in the entire codebase.

## Step W2-5.3: Audit & Eliminate Any Remaining Edge Router RAM Stubs in `domain-router-handlers.ts`
- **Problem:** The re-audit flagged remaining RAM/stub handlers in `apps/edge-api-server/src/routers/domain-router-handlers.ts` across `ftrClinic13l`, `aileBanyosuTurnaround`, `queueRoom`, `rmsRateGrid`, `b2bTourOperator`, and `logoAndGibOutbox`.
- **Fix:**
  1. Inspect every handler in `domain-router-handlers.ts` for `ftrClinic13l`, `aileBanyosuTurnaround`, `spaFiveDGrid`, `queueRoom`, `rmsRateGrid`, `b2bTourOperator`, and `logoAndGibOutbox`.
  2. Replace every remaining in-memory array / hardcoded fixture (`db.spaAppointments`, fabricated therapist objects, hardcoded counts, empty `return []` stubs) with real PostgreSQL queries/mutations backed by `CanonicalFnbSpaRepository`, `RmsRateCalendarRepository`, `OtaChannelManagerRepository`, `ExternalIntegrationHubRepository`, and `CoreFolioAndNightAuditRepository`.
  3. Ensure `aileBanyosuTurnaround` writes real sanitization tasks to `public.spa_cabin_sanitization_task` and updates `public.spa_treatment_cabin`, and `ftrClinic13l` reads/writes `public.health_tourism_13l_dossier` + `evaluateHealthTourism13lExemption`.

---

## Acceptance Criteria & Verification Tests
1. Live PostgreSQL 17.11 integration test (`pg-wave2-sprint05-spa-tz-ota-and-edge.test.ts`):
   - Therapist with `shift_start_time = '09:00:00'`, `shift_end_time = '17:00:00'` (`Europe/Istanbul`): booking at `09:30+03:00` (`06:30:00Z`) SUCCEEDS (previously failed due to UTC drift), while booking at `18:00+03:00` (`15:00:00Z`) fails with `THERAPIST_OFF_SHIFT`.
   - `git grep -c "reservation-ingest" apps/web-enterprise/src/portal-server.tsx` confirms only the single public HMAC route exists (shadowed legacy branch deleted).
   - Edge RPC `ftrClinic13l`, `aileBanyosuTurnaround`, `queueRoom`, `logoAndGibOutbox` read/write live PostgreSQL 17.11 with zero in-memory stubs.
2. `@panoptesh/db`, `@panoptesh/edge-api-server`, `@panoptesh/web-enterprise` builds PASS.
