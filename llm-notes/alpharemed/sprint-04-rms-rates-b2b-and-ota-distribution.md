# Alpha Remediation — Sprint 04: RMS Rate Restrictions, Child Pricing, B2B & Two-Way OTA

**Domain:** Pillar 3 — Revenue Management, Rates & OTA Distribution (`PMS-11`, `PMS-12*`, `PMS-14*`)  
**Priority:** P0 / P1  
**Goal:** Enforce CTA/CTD/MinLOS/Stop-Sale restrictions and child-age bracket pricing live on every reservation quote/creation, fix the `singleRateTry * 0.85` OTA polling bug, replace hardcoded RMS/B2B stubs with real PostgreSQL queries, and make `/api/ota/webhook/reservation-ingest` a real HMAC/BasicAuth public webhook handling Create, Modify, and Cancel.

---

## Root Problems Addressed (Audit Citations)
1. `packages/db/src/repositories/reservation-lifecycle-repository.ts:296-411`: `createReservation` never enforces `stop_sell`, `closed_to_arrival` (CTA), `closed_to_departure` (CTD), or `min_los` from `rms_daily_rate_restriction_grid`.
2. `apps/edge-api-server/src/routers/domain-router-handlers.ts:1633-1668, 1687-1703`: `rmsRateGrid.getDynamicRateGrid` returns `[]`, `updateRateHurdle` returns fake `minLosUpdated: 2`, `b2bTourOperator.getAgencyAllotmentStatus` returns `[]`, and `updateStopSaleRelease` returns hardcoded `'0.00'` / `'0.1925'` / `true`.
3. `apps/web-enterprise/src/portal-server.tsx:8496-8550`: `/api/ota/webhook/reservation-ingest` requires a **staff session cookie + RBAC**, making external Booking.com/Expedia/SanTSG webhooks impossible, and only handles new bookings (no Modify or Cancel).
4. `packages/connector-ota-santsg/src/index.ts:1202`: `OtaChannelPollingCoordinator.persistPolledRatesAndAllotments` multiplies explicit `singleRateTry` by `0.85`!
5. `packages/db/src/repositories/ota-channel-manager-repository.ts:348-371`: `pushAriInventoryUpdate` queues only `availableUnits` and `rateMultiplierPct` without full per-date daily rates & CTA/CTD/MinLOS restrictions.

---

## Concrete Implementation Steps

### Step 4.1 — Live CTA/CTD/MinLOS/Stop-Sale & Child-Age Bracket Pricing Engine
- **Files:** `packages/db/src/repositories/reservation-lifecycle-repository.ts`, `packages/db/src/repositories/core-rate-grid-repository.ts`
- **Changes:**
  1. Add `quoteAndValidateStayPricing(tx, tenantId, { categoryId, ratePlanId, arrivalDate, departureDate, adultCount, childAgesMonths })`:
     - Queries `rms_daily_rate_restriction_grid` for every night in `[arrivalDate, departureDate)`.
     - Enforces `stop_sell = false`, `closed_to_arrival = false` on `arrivalDate`, `closed_to_departure = false` on `departureDate`, and `nights >= min_los` (throws structured `422 RESTRICTION_VIOLATION: CTA|CTD|MIN_LOS|STOP_SELL`).
     - Queries `rate_plan_child_age_bracket` (from `006_child_brackets_and_spa_slots.sql`) to price each child in `childAgesMonths` accurately (free vs `%` supplement vs fixed supplement) using `@panoptesh/kernel` integer kuruş math.
     - Returns exact `agreedNightlyBreakdownJsonb` + `agreedTotalTry`.
  2. **Derived Rate Plan Inheritance**: when a rate plan has `parent_rate_plan_id` + `derivation_offset_pct` / `derivation_offset_try` (e.g., `NR = BAR * 0.90`, `HB = BB + 1200 TRY`), resolve derived nightly rates dynamically in `quoteAndValidateStayPricing` and cascade parent BAR updates in `rmsRateGrid.updateRateHurdle`.
  3. Call `quoteAndValidateStayPricing` inside `createReservation` (unless explicit supervisor `overrideRestrictions: true` with audit log) and persist `agreed_nightly_breakdown_jsonb` + `agreed_total_try`.

### Step 4.2 — Replace Hardcoded RMS & B2B Agency Stubs With Real PG Queries
- **File:** `apps/edge-api-server/src/routers/domain-router-handlers.ts`
- **Changes:**
  1. `rmsRateGrid.getDynamicRateGrid` -> query live `rms_daily_rate_restriction_grid` joined with `unit_category` & `rate_plan`.
  2. `rmsRateGrid.updateRateHurdle` -> execute real `UPDATE/UPSERT` on `rms_daily_rate_restriction_grid` and trigger `OtaChannelManagerRepository.pushAriInventoryUpdate`.
  3. `b2bTourOperator.getAgencyAllotmentStatus` -> query real `b2b_agency_allotment_block` minus active `reservation_master` count per agency/date/release-days.
  4. `b2bTourOperator.updateStopSaleRelease` & `verifyAgencyProformaFiyatKontrol` -> compare real agency contract rates (`b2b_agency_contract_rate`) against live reservation totals for that agency and return actual variance (remove `'0.00'`/`'0.1925'` fixtures).

### Step 4.3 — Fix `singleRateTry * 0.85` Bug & Full Daily-Rate ARI Push
- **Files:** `packages/connector-ota-santsg/src/index.ts`, `packages/db/src/repositories/ota-channel-manager-repository.ts`
- **Changes:**
  1. In `packages/connector-ota-santsg/src/index.ts:1202`: use explicit `singleRateTry` directly when provided (only derive `doubleRateTry * 0.85` when `singleRateTry` is null/undefined!).
  2. In `ota-channel-manager-repository.ts` (`pushAriInventoryUpdate`): include per-date `doubleRateTry`, `singleRateTry`, `stopSell`, `cta`, `ctd`, and `minLos` from `rms_daily_rate_restriction_grid` in the `OTA_ARI` outbox payload alongside `availableUnits`.

### Step 4.4 — Secure Public HMAC/BasicAuth OTA Webhook (Create, Modify & Cancel)
- **Files:** `apps/web-enterprise/src/portal-server.tsx`, `packages/db/src/repositories/ota-channel-manager-repository.ts`
- **Changes:**
  1. Update `/api/ota/webhook/reservation-ingest`:
     - Authenticate external OTA requests via **HMAC-SHA256 (`X-OTA-Signature` verified with `crypto.timingSafeEqual` against encrypted channel webhook secret)** OR `Authorization: Basic` matching the configured channel credential (while still allowing authenticated ERP staff testing from `PMS-11`).
     - Support `action: 'CREATE' | 'MODIFY' | 'CANCEL'` idempotently keyed by `(channel_code, external_reservation_id)`:
       - `CREATE`: resolves `channel_sku_mapping`, validates availability, creates `reservation_master`.
       - `MODIFY`: updates dates/guests/totals via `modifyReservation`.
       - `CANCEL`: transitions reservation to `CANCELLED`, evaluates penalty, releases unit.

---

## Verification Gate (Live PostgreSQL 17.11)
1. Configure a date with `closed_to_arrival = true` -> attempt `createReservation` arriving on that date -> **REJECTED** (`RESTRICTION_VIOLATION: CTA`).
2. Configure child bracket (`0-24m` free, `25-143m` 50%) -> quote 2 adults + 1 child (60m) -> verify exact `agreed_total_try` and `agreed_nightly_breakdown_jsonb`.
3. Call `POST /api/ota/webhook/reservation-ingest` with valid HMAC signature and **NO staff cookie** for `CREATE`, then `MODIFY`, then `CANCEL` -> all 3 succeed and update PostgreSQL cleanly; call with bad signature -> `401`.
4. Verify `persistPolledRatesAndAllotments` preserves explicit `singleRateTry` without `* 0.85`.
5. Run `pnpm vitest run` & commit (`fix(alpharemed-04): ...`).
