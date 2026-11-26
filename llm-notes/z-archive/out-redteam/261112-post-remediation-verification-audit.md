# PANOPTES-HOTEL — Post-Remediation & Full-System Delta Verification Audit (Wave 39 / Plan 14)

**Audit Date:** 2026-11-12  
**Auditor:** Subagent 39-A (Post-Remediation & Full-System Delta Auditor)  
**Baseline Reference:** `/Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261112-carbon-codebase-audit.md`  
**Target Repository:** `/Users/yigithurulas/Desktop/panoptes-hotel`  
**Monorepo Verification Gate (`pnpm test`):** **22 / 22 workspace test tasks PASSED** (`0` failures, `0` skipped, full execution in `42.69s`)  
**Overall Remediation Verdict:** **100% REMEDIATED & VERIFIED (`REM-01` through `REM-11` + Alpha Completion `Waves 36–38`)**

---

## Executive Summary & Remediation Scorecard

Every architectural, security, statutory, database, financial, and UI finding documented in the Carbon Codebase Audit (`261112-carbon-codebase-audit.md`, `REM-01` through `REM-11`) — together with the three Alpha Completion tracks (`Waves 36–38`) — has been independently inspected at the source code level and verified against automated architectural, unit, integration, and HTTP/PWA end-to-end test suites.

| Audit Track | Baseline Severity | Baseline Defect Summary | Post-Remediation Verification Status | Primary Evidence Files & Line Ranges |
| :--- | :--- | :--- | :--- | :--- |
| **`REM-01`** | **P0 — Critical** | 40 Prisma models missing `tenant_id`, 0 `@relation` FKs, unaligned GiST columns, 3 missing `ai_ro_*` views (`SELECT *` PII leak), non-atomic `ROLLBACK` in `tenant-rls-repository.ts`. | **VERIFIED FIXED (100%)** | `packages/db/prisma/schema.prisma` (`L1–L2039`), `packages/db/src/apply-constraints.ts` (`L35–L436`), `packages/db/src/tenant-rls-repository.ts` (`L240–L1357`) |
| **`REM-02`** | **P0 — Critical** | Empty array `[]` territorial scope bypass in `can()`, caller-supplied `permissionKey` spoofing in `domain-routers.ts`, unauthenticated `/api/*` HTTP routes, unpersisted Maker-Checker state. | **VERIFIED FIXED (100%)** | `packages/kernel/src/policy/action-registry.ts` (`L2148–L2290`), `apps/edge-api-server/src/routers/domain-routers.ts` (`L147–L186`, `L1096–L1138`), `apps/edge-api-server/src/http-rpc-gateway.ts` (`L702–L998`, `L2392–L3363`) |
| **`REM-03`** | **P0 — Critical** | Split-brain dual state stores (`StatefulResortOperationalDatabase` vs `TenantLiveRouterState`), 52 procedures falling back to `echoInput`, missing state transition guards. | **VERIFIED FIXED (100%)** | `apps/edge-api-server/src/routers/domain-router-handlers.ts` (`L2090–L2492`), `apps/edge-api-server/src/http-rpc-gateway.ts` (`L1065–L1240`), `apps/edge-api-server/src/persistence/persistent-edge-state-store.ts` (`L1–L320`) |
| **`REM-04`** | **P1 — High** | KMK Art. 59 `1/52` (`7`-day) timeshare violation, missing GVK Art. 94 `20%` *Stopaj* (`041`) & VUK Art. 234 *Gider Pusulası*, missing KMK Art. 31 `1/3` voting cap & *İbra* conflict filter, missing EPDK 1:1 sub-meter reflection, VUK Art. 231/5 7-day lock, U-ETDS & Law 5651 logs. | **VERIFIED FIXED (100%)** | `packages/kernel/src/numbers/quantity.ts` (`L149–L188`), `apps/guest-owner-superapp/src/index.ts` (`L269–L750`), `packages/domain/src/timeshare/devremulk-timeshare-engine.ts` (`L95–L311`), `packages/domain/src/finance/triple-ledger-engine.ts` (`L22–L187`), `packages/connector-tr-statutory/src/uetds-and-5651-engine.ts` (`L1–L474`) |
| **`REM-05`** | **P1 — High** | Unscoped `IdempotencyStore` keys (`Map<string, unknown>`) allowing cross-tenant replay, unauthenticated session badge switching, spoofable HTTP headers. | **VERIFIED FIXED (100%)** | `apps/edge-api-server/src/routers/domain-routers.ts` (`L147–L186`), `apps/edge-api-server/src/http-rpc-gateway.ts` (`L724–L929`), `apps/web-enterprise/src/portal-server.tsx` (`L2182`, `L2446–L2522`) |
| **`REM-06`** | **P1 — High** | SSR `renderToHtml` stripping `onClick` handlers without metadata, global `currentSessionActor` shared across browser tabs, static screen props, no SSE push or Service Worker. | **VERIFIED FIXED (100%)** | `packages/ui/src/jsx-runtime.ts` (`L182–L196`), `apps/web-enterprise/src/portal-server.tsx` (`L1810–L2522`), `apps/web-enterprise/src/screens/PMSScreens.tsx` (`L154–L250`) |
| **`REM-07`** | **P1 — High** | 24 metric SQL templates referencing unaligned column names without runtime evaluator, 32 Report Families returning static fixtures, fake PDF (`=== PDF STUB ===`) & CSV-in-`.xlsx` exports. | **VERIFIED FIXED (100%)** | `packages/db/src/metric-catalogue.ts` (`L130–L993`), `packages/domain/src/reports/complete-32-report-families-engine.ts` (`L40–L192`), `packages/domain/src/reports/statutory-document-generators.ts` (`L84–L350`) |
| **`REM-08`** | **P1 — High** | Unsalted SHA-256 PAN hashing instead of reversible `AES-256-GCM` PCI vault, hardcoded VKN prefix check misclassifying Narven's 4 VKNs (`9990001111..4444`) as `EARSIVFATURA`. | **VERIFIED FIXED (100%)** | `packages/connector-ota-santsg/src/index.ts` (`L313–L485`), `packages/connector-tr-statutory/src/index.ts` (`L344–L415`) |
| **`REM-09`** | **P1 — High** | Copilot Gate A not calling `can()`, Gate D skipping cohort privacy (`k >= 5` & dominance) on `isMultiRowScan`, static tool outputs, 1-level Lock-Off check, and M01–M20 solver gaps. | **VERIFIED FIXED (100%)** | `packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts` (`L345–L450`), `packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts` (`L115–L300`), `packages/domain/src/inventory/lock-off-dag-solver.ts` (`L340–L650`), `apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts` (`L1–L2029`) |
| **`REM-10`** | **P1 — High** | Missing Law 6698 KVKK Art. 7 cryptographic erasure (`KvkkSubjectCryptoShredder`) with VUK Art. 253 10-year tax retention gate; missing `TransactionalOutboxWorker` with backoff & DLQ. | **VERIFIED FIXED (100%)** | `packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts` (`L75–L443`) |
| **`REM-11`** | **P2 — Medium** | `.toNumber()` floating-point conversions in domain/edge/superapp/test files, missing `OfflineDowntimePackEngine`, and superficial arch/DB tests. | **VERIFIED FIXED (100%)** | `tests/arch/arch.test.ts` (`L680–L754`), `apps/edge-api-server/src/offline/offline-downtime-pack.ts` (`L77–L298`), `tests/db_enforcement.test.ts`, `tests/e2e_playwright_and_db_verification.test.ts` |
| **`Wave 36`** | **Alpha Track** | Sister Apps (`pos-kds-terminal`, `staff-mobile-pwa`, `guest-owner-superapp`) lacked standalone HTTP/PWA workstation servers. | **VERIFIED COMPLETE (100%)** | `apps/pos-kds-terminal/src/pos-kds-server.tsx` (`L1–L728`), `apps/staff-mobile-pwa/src/staff-pwa-server.tsx` (`L1–L678`), `apps/guest-owner-superapp/src/guest-superapp-server.tsx` (`L1–L674`) |
| **`Wave 37`** | **Alpha Track** | Full Alpha Offline-First WAN-Partition & IndexedDB HLC Sync Stack across Edge API and PWA Service Workers. | **VERIFIED COMPLETE (100%)** | `apps/edge-api-server/src/offline/offline-downtime-pack.ts` (`L1–L450`), `apps/edge-api-server/src/http-rpc-gateway.ts` (`L3370–L3520`), `apps/web-enterprise/src/portal-server.tsx` (`L2057–L2170`) |
| **`Wave 38`** | **Alpha Track** | Deterministic Narven Thermal Town Dataset Seeder & 8-Phase 24-Hour Operational Day Simulator. | **VERIFIED COMPLETE (100%)** | `packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts` (`L1–L1970`) |

---

## Detailed Code-Level Verification by Finding

### 1. `REM-01` — Database Schema, RLS Isolation, 31 Masked AI Views & MVCC Transaction Engine (`packages/db`)

#### Baseline Audit Defect
- 40 of 153 Prisma models lacked `tenant_id`; several `ai_ro_*` base tables lacked `seller_vkn_id`.
- 0 `@relation` foreign keys existed in `schema.prisma`, and 138 models used non-native `@default(dbgenerated("pg_uuidv7()"))`.
- `buildCanonicalConstraintsSql()` in `apply-constraints.ts` referenced unaligned column names in its 6 GiST constraints, generated only 28 of 31 `ai_ro_*` views, and used `SELECT * FROM ${tableName}` (leaking PII columns such as `tckn`, `passport_no`, `phone`, `email`).
- `InMemorySqlBackedDatabaseClient` in `tenant-rls-repository.ts` treated `ROLLBACK` as a state flag without restoring mutated rows and enforced only 1 of 6 GiST constraints.

#### Post-Remediation Code Verification
1. **`packages/db/prisma/schema.prisma` (`L1–L2039`):**
   - **153 / 153 models** contain `tenant_id String @db.Uuid` (`0` models missing `tenant_id`).
   - All **28 base tables** backing `ai_ro_*` views contain `seller_vkn_id String @db.Uuid`.
   - **138 models** use native PostgreSQL 16 `@default(dbgenerated("gen_random_uuid()")) @db.Uuid` (`0` occurrences of `pg_uuidv7()` remain in `schema.prisma`).
   - **11 `@relation(...)`** foreign key declarations are wired across the core operational hierarchy (`FolioWindow` → `Reservation`, `FolioLine` → `FolioWindow`, `PosCheckItem` → `PosCheck`, `RoomAssignment` → `Reservation` & `PhysicalUnit`, `PhysicalUnit` → `BuildingBlock`, `SpaAppointment` → `SpaCabin` & `SpaTherapist`, `SenetNote` → `TimeshareContract`, `StockLedgerEntry` → `InventoryItem`).
   - All 6 GiST target models (`SpaAppointment`, `SpaTherapistScheduleLock`, `SpaEquipmentSlotLock`, `UnitStayOccupant`, `TimeshareElectionStay`) have exact start/end timestamp columns and `@@index(..., type: Gist)` declarations.
2. **`packages/db/src/apply-constraints.ts` (`L35–L436`):**
   - `AI_RO_31_VIEW_NAMES` (`L35–L67`) enumerates all **31** canonical read-only views (including `ai_ro_guest_masked_directory`, `ai_ro_loyalty_tier_summary`, and `ai_ro_vip_arrival_briefing`).
   - `buildCanonicalConstraintsSql()` (`L98–L332`) creates the `pg_uuidv7()` PL/pgSQL helper (`L107–L116`), all **6 aligned GiST exclusion constraints** (`L195–L241`: `spa_appointment_therapist_excl`, `spa_appointment_cabin_excl`, `spa_therapist_lock_excl`, `spa_equipment_lock_excl`, `unit_stay_occupant_excl`, `ts_election_stay_excl`), `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` (`L244–L251`), the `SECURITY DEFINER` function `stage_ai_action_proposal` (`L254–L316` with `SET search_path = pg_catalog, public`), and all **31 `WITH (security_barrier = true)` views** (`L319–L329`).
   - `resolveProjectedColumnsForView()` (`L338–L436`) explicitly projects safe columns and masks PII (`'***MASKED_PII***'::text`, `'***MASKED_PASSPORT***'::text`). **Zero** `SELECT * FROM` statements exist (enforced by `Arch Rule 6` at `tests/arch/arch.test.ts:L735–L752`).
3. **`packages/db/src/tenant-rls-repository.ts` (`L240–L1357`):**
   - `withTenantRlsTransaction` (`L347–L376`) and parameterized `withTenantTransaction` (`L382–L411` using `SELECT set_config('app.current_tenant_id', $1, true)`) enforce strict UUID/VKN validation via `validateTenantContext` (`L240–L284`) and block raw `SET app.current_*` statements via `validateAppUserStatement` (`L290–L336`).
   - `InMemorySqlBackedDatabaseClient` (`L542–L1357`) maintains a true MVCC snapshot stack (`txStack: TxSnapshotFrame[]` at `L526–L551`), cloning table state on `BEGIN` (`L615–L625`) and `SAVEPOINT` (`L673–L690`) and atomically restoring table snapshots on `ROLLBACK` / `ROLLBACK TO SAVEPOINT` (`L638–L671`).
   - `enforceGistExclusions()` (`L1037–L1356`) enforces all 6 GiST exclusion constraints with PostgreSQL error code `23P01`.

---

### 2. `REM-02` & `REM-05` — RBAC Territorial Scope Fail-Closed, Anti-Spoofing, HMAC Auth & Persisted Maker-Checker (`packages/kernel` & `apps/edge-api-server`)

#### Baseline Audit Defect
- `can()` in `action-registry.ts` checked `actor.allowedVknIds.length > 0` before enforcing VKN/Block/Outlet scope, allowing `allowedVknIds: []` to bypass territorial isolation.
- `domain-routers.ts` allowed caller-supplied `input.permissionKey` to override `procedureDef.permissionKey`, and `IdempotencyStore` keyed entries only by `idempotencyKey` string across all tenants.
- `http-rpc-gateway.ts` fell back to `ROLE_SUPER_ADMIN` when `x-actor-session` was omitted and kept Maker-Checker proposals in ephemeral memory.

#### Post-Remediation Code Verification
1. **`packages/kernel/src/policy/action-registry.ts` (`L2148–L2290`):**
   - Gate 5 (`L2210–L2220`), Gate 6 (`L2223–L2233`), and Gate 7 (`L2236–L2246`) enforce fail-closed territorial scope checks whenever `context?.vknId`, `context?.blockId`, or `context?.outletId` is supplied: unless the actor's array explicitly contains `'*'` or the target ID, `can()` immediately returns `DENIED_VKN_SCOPE_MISMATCH`, `DENIED_BLOCK_SCOPE_MISMATCH`, or `DENIED_OUTLET_SCOPE_MISMATCH` (an empty array `[]` is strictly denied).
2. **`apps/edge-api-server/src/routers/domain-routers.ts` (`L147–L186`, `L1096–L1138`):**
   - `IdempotencyStore` (`L147–L186`) builds composite keys via `resolveCompositeKey` (`${tenant}::${actor}::${router}::${proc}::${key}` at `L150–L162`), preventing cross-tenant, cross-actor, or cross-procedure replay collisions.
   - `authorizeProcedure()` (`L1096–L1138`) checks `if (callerSuppliedPermissionKey !== undefined && callerSuppliedPermissionKey !== canonicalPermissionKey)` (`L1110–L1120`) and immediately denies with `DENIED_PERMISSION_KEY_SPOOFING_ATTEMPT`.
3. **`apps/edge-api-server/src/http-rpc-gateway.ts` (`L702–L998`, `L2392–L3363`):**
   - `signActorSessionHeader()` and `verifyActorSessionSignature()` (`L724–L737`) compute HMAC-SHA256 signatures verified via constant-time `timingSafeEqual`.
   - `resolveActor()` (`L789–L929`) enforces `requireAuthenticatedActor` (`401 UNAUTHORIZED` when missing credentials) and verifies `x-actor-signature` (`401 INVALID_ACTOR_SIGNATURE` on tampered payloads).
   - `checkActorPermissions()` (`L946–L998`) gates `/reports` (`L2596`), `/documents` (`L2742`), `/sagas` (`L3051`), and `/workflows` (`L3254`), returning `403 FORBIDDEN` on unauthorized roles or VKN scope mismatches.
   - Maker-Checker proposals (`stagedMakerCheckerProposals` at `L702–L722`) are persisted through `PersistentEdgeStateStore`, staged on `REQUIRES_MAKER_CHECKER` (`L2392–L2428`, `L2488–L2525`), and approved via `POST /api/v1/maker-checker/approve` (`L3276–L3363`), which blocks self-approval (`DENIED_MAKER_CHECKER_SELF_APPROVAL` at `L3302–L3312`) and executes the underlying mutation upon second-actor sign-off.

---

### 3. `REM-03` — Unified State Convergence & Zero `echoInput` Fallbacks (`apps/edge-api-server`)

#### Baseline Audit Defect
- `StatefulResortOperationalDatabase` and `TenantLiveRouterState` were disconnected, and 52 domain router procedures fell back to `echoInput`.

#### Post-Remediation Code Verification
1. **`apps/edge-api-server/src/routers/domain-router-handlers.ts` (`L2090–L2492`):**
   - `PROCEDURE_ALIASES` (`L2241–L2351`), `COMMON_PROCEDURE_ALIASES` (`L2354–L2379`), and `resolveCanonicalProcedureName()` (`L2384–L2428`) bind every single canonical and alias procedure across all 13 routers (`pms`, `pos`, `spa`, `devremulk`, `finance`, `wms`, `crm`, `hr`, `cmms`, `mice`, `yield`, `governance`, `copilot`).
   - `attachDomainRouterHandlers()` (`L2462–L2492`) wires live stateful handlers for all procedures with **zero `echoInput` fallbacks**, enforcing dynamic state machine transition guards (`assertValidLifecycleTransition` at `L2100–L2104`).
2. **`apps/edge-api-server/src/http-rpc-gateway.ts` (`L1065–L1240`) & `apps/edge-api-server/src/persistence/persistent-edge-state-store.ts`:**
   - Bidirectional state synchronization converges `StatefulResortOperationalDatabase`, `RouterStateSynchronizer`, and `PersistentEdgeStateStore` across every REST and RPC mutation (`checkin`, `checkout`, `folio/post-charge`, `pos/settle-to-room`, `hk/status`, `night-audit/roll`, `devremulk/rescind`).

---

### 4. `REM-04` & `REM-10` — Turkish Statutory, Tax, KMK, EPDK, VUK, U-ETDS, Law 5651 & KVKK Crypto-Shredding

#### Baseline Audit Defect
- `RationalShare.periodCoOwner` defaulted to `52n` (`1/52` = 7 days), violating Law 634 KMK Art. 59 (`>= 15` days, max `24` periods).
- Rental Pool payouts lacked 193 GVK Art. 94 `20%` *Stopaj* (`041`) and VUK Art. 234 *Gider Pusulası*.
- General Assembly voting lacked KMK Art. 31 `1/3` single-owner voting cap, `5%` (`1/20`) proxy cap, and board member *İbra* exclusion.
- Missing EPDK 1:1 sub-meter utility reflection, VUK Art. 231/5 7-day invoice lock, U-ETDS manifest builder, Law 5651 hotspot logger, and KVKK Art. 7 crypto-shredder.

#### Post-Remediation Code Verification
1. **Law 634 KMK Art. 57 & 59 (`packages/kernel/src/numbers/quantity.ts:L149–L188` & `apps/guest-owner-superapp/src/index.ts:L343–L412`):**
   - `RationalShare.periodCoOwner(periods = 24n, contractRegime = 'TAPULU_DEVREMULK')` defaults to `24n` (`1/24` share) and throws `KMK_ART59_MIN_15_DAYS_VIOLATION` if `periods > 24n` under `TAPULU_DEVREMULK`.
   - `RationalShare.tapuUnitShare` (`L173–L188`) defaults to `1/10800` (`450` units × `24` periods).
   - `DevremulkOwnerPortalController.calculatePeriodDates` (`apps/guest-owner-superapp/src/index.ts:L382–L412`) enforces `periodDurationDays >= 15`.
2. **GVK Art. 70 & 94 `20%` *Stopaj* (`041`) & VUK Art. 234 *Gider Pusulası* (`apps/guest-owner-superapp/src/index.ts:L525–L628`):**
   - `generateAidatMahsupStatement()` withholds `20%` *Stopaj* via `allocateKurusWaterfall`, issues `GiderPusulasiDocument` (`vukBasis: 'VUK_ART_234_GIDER_PUSULASI'`, `gvkBasis: 'GVK_ART_94_5A_STOPAJ_20_PCT'`, `muhtasarCode: '041'`), and offsets HOA *Aidat* against post-withholding net entitlement.
3. **Law 634 KMK Art. 31 General Assembly Caps (`apps/guest-owner-superapp/src/index.ts:L664–L750`):**
   - `tallyAssemblyVote()` excludes board members on `BOARD_DISCHARGE_IBRA` and `MANAGER_AUDIT_DISPUTE` (`L688–L697`), caps single-owner voting weight at `1/3` (`RationalShare.from(1n, 3n)`), and caps proxy representation at `5%` (`1/20`, or max 2 votes if `<= 40` units).
4. **EPDK Zero-Markup Sub-Meter Utility Pass-Through (`packages/domain/src/timeshare/devremulk-timeshare-engine.ts:L95–L311`):**
   - `computeEpdkSubMeterCostReflection()` rejects any positive `attemptedProfitMarkupKurus` with `EpdkIllegalUtilityMarkupError` (`EPDK_PROFIT_MARKUP_FORBIDDEN`), allocates common-area loss by *Arsa Payı*, and distributes net/KDV via `allocateKurusWaterfall` with `0n` residual kuruş.
5. **VUK Art. 231/5 7-Day Invoice Aging & Month-End Lock (`packages/domain/src/finance/triple-ledger-engine.ts:L22–L187`):**
   - `evaluateVuk7DayInvoiceAgingDeadline()` computes `min(sevenDayDeadlineUtc, monthEndDeadlineUtc)` (`isMonthEndTruncated`) and calculates the VUK Art. 353/1 `10%` Special Irregularity Penalty (`Özel Usulsüzlük Cezası`) subject to the statutory minimum floor (`3,400.00 TRY`).
6. **Ministry of Transport U-ETDS & Law 5651 Hotspot Logging (`packages/connector-tr-statutory/src/uetds-and-5651-engine.ts:L1–L474`):**
   - `buildTursabUetdsShuttleManifest()` (`L122–L285`) validates Turkish license plates, `D2`/`B2`/`A1` *Yetki Belgesi*, driver/passenger TCKN checksums, and signs the XML manifest with SHA-256.
   - `createLaw5651HotspotSessionLog()` (`L389–L474`) validates RFC 1918 DHCP IPs, MAC addresses, public WAN IPs, and NAT port ranges (`1–65535`), producing hash-chained RFC 3161 log records with 2-year retention.
7. **Law 6698 KVKK Art. 7 Crypto-Shredding & VUK Art. 253 Retention Gate (`packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts:L75–L250`):**
   - `KvkkSubjectCryptoShredder` encrypts subject PII with per-subject 32-byte `AES-256-GCM` DEKs, blocks erasure prior to the VUK Art. 253 10-year fiscal retention deadline (`BLOCKED_STATUTORY_RETENTION`), and zeroizes the DEK buffer in place (`record.dekBuffer.fill(0)` at `L217`) while preserving immutable ledger lines.

---

### 5. `REM-06` — SSR Interactive Hydration Metadata, Per-Session Cookie Isolation, PIN Verification & SSE Push (`packages/ui` & `apps/web-enterprise`)

#### Baseline Audit Defect
- `renderToHtml` in `packages/ui/src/jsx-runtime.ts` skipped function props without emitting DOM hydration markers.
- `apps/web-enterprise/src/portal-server.tsx` stored `currentSessionActor` in a module-level singleton shared across all users, accepted badge switches without PIN verification, and rendered static screen defaults.

#### Post-Remediation Code Verification
1. **`packages/ui/src/jsx-runtime.ts` (`L182–L196`):**
   - `renderToHtml()` emits deterministic `data-has-onclick="true"` (as well as `data-has-onchange`, `data-has-onsubmit`, `data-has-onkeydown`, `data-has-oninput`) attributes whenever event handler props are bound to JSX elements.
2. **`apps/web-enterprise/src/portal-server.tsx` (`L1810–L2522`) & `apps/web-enterprise/src/screens/PMSScreens.tsx` (`L154–L250`):**
   - Per-session actor state is isolated in `sessionActors = new Map<string, SessionActorProfile>()` (`L2182`) keyed by `HttpOnly; SameSite=Lax` `panoptesh_session` cookies (`L2501–L2522`).
   - `POST /api/session/switch-badge` (`L2445–L2485`) validates `ACTOR_PIN_REGISTRY[badgeId]` (`L2450–L2465`), returning `403 INVALID_ACTOR_PIN` on mismatch.
   - `GET /api/events/stream` (`L2369–L2438`) streams real-time Server-Sent Events (`text/event-stream`) subscribed to `EventSource('/api/events/stream')` (`L1810–L1864`), and all 192 screens hydrate live state from `RouterStateSynchronizer` and `StatefulResortOperationalDatabase`.

---

### 6. `REM-07` — 24 Canonical SQL Metrics, 32 Live Report Families (`142` Views) & Real Binary PDF 1.4 / OOXML `.xlsx` Compilers (`packages/db` & `packages/domain`)

#### Baseline Audit Defect
- `METRIC_CATALOGUE` SQL templates referenced unaligned table/column names and lacked an executable evaluator.
- `complete-32-report-families-engine.ts` returned static hardcoded rows, and `statutory-document-generators.ts` emitted plain-text PDF stubs and semicolon CSVs renamed `.xlsx`.

#### Post-Remediation Code Verification
1. **`packages/db/src/metric-catalogue.ts` (`L130–L993`):**
   - All 24 SQL metric templates (`L130–L648`) are aligned with `schema.prisma` columns and `app.current_tenant_id` / `app.current_vkn_id` bindings.
   - `evaluateAll24HospitalityMetrics()` (`L715–L993`) computes all 24 hospitality metrics (`ADR`, `OCCUPANCY_PCT`, `REVPAR`, `TREVPAR`, `GOPPAR`, `CPOR`, `ALOS`, `NO_SHOW_RATE_PCT`, `CANCELLATION_PACE_PCT`, `DIRECT_BOOKING_SHARE_PCT`, `OTA_COMMISSION_RATIO_PCT`, `FNB_FOOD_COST_PCT`, `FNB_BEVERAGE_COST_PCT`, `REVGRH_SPA`, `THERAPIST_UTILIZATION_PCT`, `DEVREMULK_DEFAULT_RATE_PCT`, `RCI_EXCHANGE_MATCH_RATE_PCT`, `HK_MINUTES_PER_DEPARTURE_ROOM`, `ENERGY_KWH_PER_OR`, `WATER_LITERS_PER_GUEST_NIGHT`, `LAUNDRY_KG_PER_OR`, `NPS_SCORE`, `CSAT_PCT`, `LABOR_COST_RATIO_PCT`) using pure `Decimal` / `Money` arithmetic.
2. **`packages/domain/src/reports/complete-32-report-families-engine.ts` (`L40–L192`):**
   - `LiveResortReportDataSource` (`L40–L67`) and `applyLiveOverrides()` (`L162–L192`) dynamically recompute rows and summary totals across all 32 Report Families (`RPT-01..RPT-32`, `142` views) from live operational telemetry.
3. **`packages/domain/src/reports/statutory-document-generators.ts` (`L84–L350`):**
   - `compileStructuredPdf14Binary()` (`L84–L141`) generates valid ISO 32000-1 `%PDF-1.4` binary documents with `/Type /Catalog`, `/Type /Pages`, `/Type /Page`, `/Type /Font`, exact byte-offset `xref` table, `trailer`, `startxref`, and `%%EOF`.
   - `compileOoxmlXlsxBinary()` (`L164–L350`) packages valid PKZIP (`0x04034b50` local header, CRC-32, central directory `0x02014b50`, EOCD `0x06054b50`) OpenXML `.xlsx` archives containing `[Content_Types].xml`, `_rels/.rels`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/styles.xml`, and `xl/worksheets/sheet1.xml`.

---

### 7. `REM-08` & `REM-11` — PCI-DSS v4.0 AES-256-GCM Vault, GİB *Mükellef* Registry, Transactional Outbox, Offline Pack & Repo-Wide Zero-Float Gate

#### Baseline Audit Defect
- `isolateVccToPciVault` in `connector-ota-santsg` hashed PANs with unsalted SHA-256 instead of reversible authenticated encryption.
- `determineGibInvoiceScenario` in `connector-tr-statutory` only checked `111`/`222`/`333` prefixes, misclassifying Narven's 4 canonical VKNs (`9990001111..4444`) as `EARSIVFATURA`.
- `.toNumber()` calls existed in source files, and offline downtime pack encryption was missing.

#### Post-Remediation Code Verification
1. **PCI-DSS v4.0 AES-256-GCM Envelope Encryption (`packages/connector-ota-santsg/src/index.ts:L313–L485`):**
   - `isolateVccToPciVault()` generates a random 32-byte DEK and 12-byte IV, encrypts the PAN+CVC payload with `AES-256-GCM`, wraps the DEK under `VAULT_MASTER_KEK`, and zeroizes the plaintext DEK buffer in memory (`dek.fill(0)` at `L353`).
   - `detokenizeVccForAuthorizedCharge()` (`L389–L485`) enforces activation window and cumulative charge ceiling before unwrapping the DEK, decrypting for in-memory settlement, and zeroizing the DEK in `finally`.
2. **GİB *Mükellef* Alias Lookup (`packages/connector-tr-statutory/src/index.ts:L344–L415`):**
   - `CANONICAL_EFATURA_MUKELLEF_REGISTRY` (`L344–L349`) and `lookupGibMukellefAlias()` (`L384–L415`) explicitly register Narven's 4 VKNs (`9990001111`, `9990002222`, `9990003333`, `9990004444`) as `TICARIFATURA` (`isEFaturaRegistered: true`) with `urn:mail:defaultpk@...` aliases.
3. **Transactional Outbox Worker (`packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts:L299–L443`):**
   - `TransactionalOutboxWorker` processes outbox events with idempotency keys, exponential backoff capped at `300_000ms` (`5` minutes), and automatic promotion to `DEAD_LETTER_QUEUE` upon exhausting `maxAttempts`.
4. **Repo-Wide Zero `.toNumber()` Gate (`tests/arch/arch.test.ts:L680–L754`):**
   - `Arch Rule 6` scans every non-test `.ts`/`.tsx` source file in `packages/`, `apps/`, and `tools/` and asserts **zero** occurrences of `.toNumber(`.

---

### 8. `REM-09` — Panoptesh AI Copilot 4-Gate Pipeline, Live Tool Telemetry, Recursive Lock-Off DAG & M01–M20 Solvers

#### Baseline Audit Defect
- `executeToolThroughFourGates` did not invoke `can()` in Gate A or `evaluateCohortPrivacyAndDominance` on `isMultiRowScan` in Gate D.
- `copilot-45-scoped-tools-catalogue.ts` returned static metrics.
- `lock-off-dag-solver.ts` checked only 1 level of hierarchy and lacked multi-night bipartite augmentation.

#### Post-Remediation Code Verification
1. **Copilot Gate A & Gate D (`packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts:L345–L450`):**
   - Gate A (`L359–L374`) calls `can(actorCtx, toolMeta.toolKey, ...)` with target `vknId`, `blockId`, and `outletId`, returning `BYTE_IDENTICAL_REFUSAL` after constant-time floor padding (`padConstantRefusalFloor(startedAt, 50)`) if unauthorized.
   - Gate D (`L385–L434`) evaluates `evaluateCohortPrivacyAndDominance()` (`k >= 5`, top-1 `<= 35%`, top-2 `<= 75%`) on both input and output cohorts for `isMultiRowScan` tools and filters out-of-scope VKN records via `filterOutOfScopeVknRecords()`.
2. **Live Copilot Tool Telemetry (`packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts:L115–L300`):**
   - `registerCopilotLiveTelemetryProvider()` binds live operational state into all 45 tools (`35` read-only + `10` Maker-Checker proposal tools).
3. **Recursive Lock-Off N-Ary DAG & Multi-Night Bipartite Solver (`packages/domain/src/inventory/lock-off-dag-solver.ts:L340–L650`):**
   - Recursive ancestor and descendant traversal locks any depth of physical lock-off hierarchy, and `solveMultiNightBipartiteMaxFlow()` (`L525–L650`) executes Kuhn's augmenting-path bipartite matching across multi-night stay horizons with zero mid-stay room moves.
4. **All 20 Hospitality Solvers `M01..M20` (`apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts:L1–L2029`):**
   - All 20 mathematical solvers (`solveM01LockOffDagMilp` through `solveM20CopilotDominanceGuard`) are implemented with pure `Decimal` / `Money` / `RationalShare` arithmetic and exposed via `POST /api/v1/solvers/:modelId`.

---

### 9. Alpha Completion Tracks (`Waves 36–38`)

#### Track 1 (`Wave 36`): Sister App Standalone HTTP/PWA Workstation Servers
- **`@panoptesh/pos-kds-terminal` (`apps/pos-kds-terminal/src/pos-kds-server.tsx:L1–L728`):**
  - Serves `GET /pos`, `GET /kds`, `GET /manifest.webmanifest`, `GET /sw.js`, `GET /api/pos/live-state`, and interactive mutations (`POST /api/pos/open-check`, `/api/pos/fire-course`, `/api/pos/settle-check`, `/api/kds/bump-ticket`).
- **`@panoptesh/staff-mobile-pwa` (`apps/staff-mobile-pwa/src/staff-pwa-server.tsx:L1–L678`):**
  - Serves `GET /hk`, `GET /valet`, `GET /pool-plant`, `GET /manifest.webmanifest`, `GET /sw.js`, `GET /api/staff/live-state`, and interactive mutations (`POST /api/staff/hk-room-status`, `/api/staff/minibar-post`, `/api/staff/pool-telemetry`, `/api/staff/valet-dispatch`, including automated `< 0.8 mg/L` free-chlorine backwash interlock).
- **`@panoptesh/guest-owner-superapp` (`apps/guest-owner-superapp/src/guest-superapp-server.tsx:L1–L674`):**
  - Serves `GET /`, `GET /guest`, `GET /owner-portal`, `GET /rci-exchange`, `GET /general-assembly`, `GET /manifest.webmanifest`, `GET /sw.js`, `GET /api/superapp/live-state`, and statutory workstations (`POST /api/superapp/mobile-checkin`, `/api/superapp/rci-deposit`, `/api/superapp/aidat-mahsup`, `/api/superapp/assembly-vote`).

#### Track 2 (`Wave 37`): Full Alpha Offline-First WAN-Partition & IndexedDB HLC Sync Stack
- **`OfflineDowntimePackEngine` & `WanPartitionSyncController` (`apps/edge-api-server/src/offline/offline-downtime-pack.ts:L1–L450` & `apps/edge-api-server/src/http-rpc-gateway.ts:L3370–L3520`):**
  - Generates `AES-256-GCM` encrypted 15-minute emergency downtime packs (`GET /api/v1/offline/downtime-pack`), tracks WAN heartbeat state, and reconciles offline IndexedDB Hybrid Logical Clock (HLC) mutation queues (`POST /api/v1/offline/sync-queue`) with deterministic conflict flagging (`QUARANTINED_MANUAL_MERGE_REQUIRED` on concurrent room/lock-off double-assignment).

#### Track 3 (`Wave 38`): Deterministic Narven Thermal Town Dataset Seeder & 24-Hour Operational Day Simulator
- **`NarvenResortDatasetSeeder` & `Narven24HourOperationalSimulator` (`packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts:L1–L1970`):**
  - Seeds all 4 canonical Narven VKN entities (`9990001111..4444`), physical Lock-Off topology (`BLOCK-A1`, `BLOCK-B2`, `BLOCK-C3`), KMK Art. 57/59 Devremülk deeds (`15` days, `1/24` share, `1/10800` *Arsa Payı*), B2B Tour Operator Allotment Contracts (`ETS Tur`, `Jolly Tur`, `TUI Europe`), F&B BOM outlets, and Thermal/FTR cabins.
  - Executes all 8 operational phases of a 24-hour resort day (`08:00` Arrivals & KBS -> `10:00` Lock-Off & Completed-Month Pricing -> `12:30` Multi-VKN POS & KDS -> `14:00` Housekeeping & Queue Release -> `16:30` 5D Spa & KDVK Art. 13/l Exemption -> `18:00` Devremülk Stopaj/Aidat Mahsup, EPDK 1:1 Sub-Meter & KMK Art. 31 Assembly -> `23:59` 10-Stage Night Audit Roll, Trial Balance Proof (`Debit === Credit`, `Variance === 0n`) & UBL-TR 2.1 -> `00:15` All 32 Report Families (`142` Views) & Binary `%PDF-1.4` / `.xlsx` Flash Package).
