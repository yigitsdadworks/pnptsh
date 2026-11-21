# Round-3 Zero-Fallback Remediation Plan — Part 2 of 3
*(System Spots 4, 5, and 6: Front-Office Workstations, 192 Department & Catalogue Screens, and Sister Applications `:4101/:4102/:4103`)*
**Authored By**: Blind Post-Round-2 Neon Auditor (`ae87bc7f-dc30-499a-aa2f-40c60fe3ac28`)  
**Target Repository**: `/Users/yigithurulas/Desktop/panoptes-hotel` (`HEAD: 647dedb`)

---

## Spot 4: Front-Office Core Workstations (`PMS-01`, `PMS-03`, `PMS-05`, `PMS-10`)
*(Scope: `apps/web-enterprise/src/screens/PMSScreens.tsx`, `portal-server.tsx`, `http-rpc-gateway.ts`, `domain-router-handlers.ts`, `router-state-synchronizer.ts`, `stateful-resort-database.ts`)*

### Defect 4A — Hardcoded Static `PMS-01` Lock-Off Pairs & Edge Lease Banner (`PMSScreens.tsx`)

#### Exact File & Verbatim Broken Code
- **`apps/web-enterprise/src/screens/PMSScreens.tsx:401-404, 1041-1043`**
```tsx
  const lockOffPairs = [
    { parent: '101', child: '102', isBlocked: false, desc: 'Block A1: Independent or Combined Sale' },
    { parent: '201', child: '202', isBlocked: true, desc: 'Block A2: Parent 201 Occupied (Child 202 Blocked)' },
  ];
...
            <span className="lease-text">
              WAN Lease: {leaseStatus} | Campus Edge Autonomy Active (718m remaining) | Outbox Sync: 0 tx pending
            </span>
```

#### Exact Drop-In Replacement
1. Derive `lockOffPairs` strictly from PostgreSQL/synchronizer `rooms` (`parentUnitId` / `childUnitIds` + live `foOccupancyStatus` from `public.physical_unit` & `public.lock_off_dag_edge`), rendering an empty-state notice (`"No lock-off pairs configured"`) when empty rather than fake `101/102` / `201/202`.
2. Hydrate `leaseRemainingMinutes` from `/healthz` (`leaseExpiresAt` delta in minutes) and `pendingOutboxCount` from `integration_transactional_outbox` (`WHERE delivery_status IN ('PENDING', 'RETRY_SCHEDULED')`):
```tsx
const leaseRemainingMin = props.leaseRemainingMinutes ??
  Math.max(0, Math.floor((Date.parse(String(liveStateObj['leaseExpiresAt'] ?? 0)) - Date.now()) / 60000));
const pendingOutboxTx = Number(liveStateObj['pendingOutboxTxCount'] ?? 0);
// Render:
WAN Lease: {leaseStatus} | Campus Edge Autonomy ({leaseRemainingMin}m remaining) | Outbox Sync: {pendingOutboxTx} tx pending
```
- **Test Update:** `apps/web-enterprise/src/__tests__/web-enterprise-screens.test.tsx:110` currently asserts `expect(getTextContent(leaseBadge)).toContain('718m remaining')` — update fixture `liveState` to supply `leaseExpiresAt` (`+718m`) or assert dynamic regex `/\d+m remaining \| Outbox Sync: \d+ tx pending/`.

---

### Defect 4B — Hardcoded `PMS-03` Child Cohorts, KBS Timer, & Default Guest Fallbacks (`'Ali Kaya'`, `'12345678901'`, Fake `'KALE_...'`)

#### Exact Files & Verbatim Broken Code
- **`apps/web-enterprise/src/screens/PMSScreens.tsx:1561-1566, 1608-1610`**
```tsx
  const childCohortsTable = [
    { cohort: 'INFANT (0–23m)', range: '0 – 23 Completed Months', multiplier: '0% (100% Free Statutory)', amountTry: '0.00 TRY' },
    { cohort: 'TODDLER (24–71m)', range: '24 – 71 Completed Months', multiplier: '0% First Child Free', amountTry: '0.00 TRY' },
    { cohort: 'JUNIOR (72–143m)', range: '72 – 143 Completed Months', multiplier: '50% Junior Supplement', amountTry: '2,425.00 TRY' },
    { cohort: 'TEEN / ADULT (144–215m+)', range: '144 – 215+ Completed Months', multiplier: '100% Full Adult Tariff', amountTry: '4,850.00 TRY' },
  ];
...
  EGM Polis / Jandarma KBS &lt;20s Statutory Gate: 14s Elapsed (ARMED)
```
- **`apps/edge-api-server/src/routers/domain-router-handlers.ts:683, 775-805`** (`'Ali Kaya'`, `'12345678901'`, `'Hasan'`/`'Ayse'`, `KALE_${sha256}` fabrication without USB encoder)
- **`apps/edge-api-server/src/state/router-state-synchronizer.ts:567, 623, 1488`** (`guestName ?? 'Ali Kaya'`)
- **`apps/edge-api-server/src/http-rpc-gateway.ts:9562, 9932`** (`?? '12345678901'`)

#### Exact Drop-In Replacement
1. Compute `childCohortsTable` rows dynamically using `evaluateOccupancyChildPricing(...)` (`@panoptesh/domain`) against the selected rate plan's live `adultBaseRate` & `brackets` from `rate_plan_child_age_bracket`, and compute KBS elapsed seconds from live stay check-in/outbox queue timestamp.
2. In `domain-router-handlers.ts:763-805`, `router-state-synchronizer.ts:1488`, and `http-rpc-gateway.ts:9562, 9932`: **Reject missing guest identity with HTTP `400 VALIDATION_ERROR`** instead of falling back to `'Ali Kaya'` or `'12345678901'`! And replace inline `KALE_${sha256}` payload fabrication (`796-805`) with a real HTTP dispatch call to `station-usb-bridge` (`/api/usb/kale-encode`) verifying card encoding ACK (returning `PENDING_USB_ENCODER` / `503` if station bridge is offline).
3. **Tests to Update:** Pass explicit valid TCKN (`validateTurkishTckn` compliant) and `guestName` in `apps/web-enterprise/src/__tests__/live-workbench-hydration.test.tsx:131`, `apps/edge-api-server/src/__tests__/http-rpc-gateway.test.ts:293, 331`, `phase1-to-4-full-integration.test.ts`, `persistent-router-bridge.test.ts`, `tests/e2e_playwright_and_db_verification.test.ts:694`, and `apps/edge-api-server/src/__tests__/edge-api-server.test.ts:865`.

---

### Defect 4C — `PMS-05` Static Folio Fixtures (`14,616.00`) & Duplicate Unauthenticated `portal-server` Fallback Mutations

#### Exact Files & Verbatim Broken Code
- **`apps/web-enterprise/src/screens/PMSScreens.tsx:1975-2047, 2060-2062, 2541`**
  - Hardcodes `DEFAULT_FOLIO_WINDOWS`, `DEFAULT_TAX_WATERFALL` (`14500.00 -> 14616.00`), `WINDOW_ITEMIZED_LINES`, and `kvRateOverride: toDecimal('0.02')`.
- **`apps/web-enterprise/src/portal-server.tsx:5445-5617`**
  - Intercepts `gwRes.status === 404` for `folio-settle-payment` and `folio-void-rebate` and mutates `synchronizer.state` directly in memory **without** calling PostgreSQL write-through OR enforcing Supervisor PIN / RBAC limits (`http-rpc-gateway.ts` ALREADY handles both routes at `:4837` and `:4919`!).

#### Exact Drop-In Replacement
1. **DELETE `DEFAULT_TAX_WATERFALL` and `WINDOW_ITEMIZED_LINES` fallbacks** inside `NWindowFolioScreen` (`PMSScreens.tsx:2002-2062`): hydrate windows & line items exclusively from PostgreSQL (`folio_window` + `folio_ledger_entry`), computing waterfall live using `stayDate` (no `kvRateOverride: toDecimal('0.02')`).
2. **DELETE lines `5445-5617` from `apps/web-enterprise/src/portal-server.tsx`** (`else if (gwRes.status === 404 && pmsSubpath === 'folio-settle-payment')` and `'folio-void-rebate'`) so all `/api/pms/*` calls go strictly through `EdgeHttpRpcGateway` (`http-rpc-gateway.ts:4837, 4919`), where Supervisor PIN verification (`verifyPosSupervisorPin` / `StaffIamAuthenticator`) and PostgreSQL `folio_ledger_entry` append-only persistence MUST execute synchronously before `200 OK` is returned!
3. Also move `DEFAULT_FOLIO_WINDOWS` out of production UI constants: fetch window-to-VKN assignments dynamically from `public.folio_window` / `public.legal_entity_vkn` (`tenant_id` scoped) instead of hardcoding `Narven Otelcilik A.Ş.` (`VKN_HOTEL_OPCO_01`) into `PMSScreens.tsx`.

---

### Defect 4D — Rigged Night Audit Trial Balance (`TotalDebits === TotalCredits` Tautology) & Hardcoded `'COMPLETED'` Stages + Phantom SQLite Pack (`PMS-10`)

#### Exact Files & Verbatim Broken Code
- **`apps/web-enterprise/src/screens/PMSScreens.tsx:2843-2953, 2971`**
```tsx
// Lines 2843-2953: ALL 13 stages hardcoded status: 'COMPLETED' with fake proofNote:
// '482 occupied rooms posted successfully', '1,248 registered guests match KBS',
// 'Encrypted PDF & SQLite emergency packs distributed to local edge nodes'
// Line 2971:
const imbalance = props.trialBalanceImbalance ?? '0.00';
```
- **`apps/edge-api-server/src/routers/domain-router-handlers.ts:1186-1200, 1239-1250`**
```ts
// Line 1190-1192:
totalDebitMoney = totalDebitMoney.add(bal);
totalCreditMoney = totalCreditMoney.add(bal); // CHEAT: identical value added to both sides!
// Line 1246-1249:
trialBalances.set(vkn, {
  totalDebits: cur.totalDebits.add(amt),
  totalCredits: cur.totalCredits.add(amt), // CHEAT: impossible to detect ledger corruption!
});
```
- **`apps/edge-api-server/src/http-rpc-gateway.ts:8187-8195`** (`const totalDebitMoney = liveDebitSum.isZero() ? Money.from('37216.00', 'TRY') : liveDebitSum; const totalCreditMoney = totalDebitMoney;`)

#### Exact Drop-In Replacement
1. **Replace `PMSScreens.tsx:2843-2972`**:
   - Default `CANONICAL_NIGHT_AUDIT_STAGES` stages to `status: 'PENDING'`, `proofNote: 'Awaiting live Night Audit execution'` unless hydrated from `night_audit_run_log` / `synchronizer.state.nightAuditRun`.
   - **DELETE `'Encrypted PDF & SQLite emergency packs'`** (`2930`) -> replace with accurate description of actual artifact: `'AES-256-GCM Encrypted JSON + WinAnsi PDF Six-Pack emergency bundle generated'`.
   - Compute `imbalance` strictly from PostgreSQL `public.folio_ledger_entry` query (never default `'0.00'` silently when unqueried: display `'UNVERIFIED'` or actual residual!).
2. **Replace Trial Balance logic in `domain-router-handlers.ts:1186-1285` and `http-rpc-gateway.ts:8175-8196`**:
   - Execute **independent** `D` vs `C` SQL aggregation over `public.folio_ledger_entry` (`entry_direction = 'D'` vs `'C'`) per `seller_vkn_id` under `PostgresPoolSqlDriver.withTenantTransaction`:
```ts
const tbRes = await poolDriver.withTenantTransaction(tenantUuid, (client) =>
  client.query<{ vkn_id: string; debit_sum: string; credit_sum: string }>(
    `SELECT
       seller_vkn_id::text AS vkn_id,
       COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'D'), 0)::numeric(18,2)::text AS debit_sum,
       COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'C'), 0)::numeric(18,2)::text AS credit_sum
     FROM public.folio_ledger_entry
     WHERE tenant_id = $1::uuid AND business_date = $2::date
     GROUP BY seller_vkn_id`,
    [tenantUuid, targetBusinessDate],
  ),
);
```
   - Fail `executeNightAuditRollover` with HTTP `409 TRIAL_BALANCE_IMBALANCE` if ANY VKN's `debit_sum !== credit_sum`, and remove the `'37216.00'` fallback (`http-rpc-gateway.ts:8188`).
   - Make Stage 11 call `OfflineDowntimePackEngine.generateEncryptedDowntimePack(...)` (`apps/edge-api-server/src/offline/offline-downtime-pack.ts`) + `generateSixPackOfflineDowntimeReportBundle(...)` (`@panoptesh/domain`) and verify checksum on disk/DB.
3. **Tests to Update:** Ensure all Night Audit integration tests (`tests/e2e_narven_friday_wave_and_reports.test.ts`, `apps/edge-api-server/src/__tests__/http-rpc-gateway.test.ts`) post balanced `'D'` and `'C'` pairs into `folio_ledger_entry` (no unbalanced stub folios), and add a negative test proving corrupt `'D' != 'C'` rows block rollover with `409`.

---

## Spot 5: The 192 Department & Catalogue Screens
*(Scope: `Depts01To04..17To20CompleteScreens.tsx`, `FinanceAndStatutoryScreens.tsx`, `MedicalAndRecreationScreens.tsx`, `EngineeringSecurityAndGovernanceScreens.tsx`, `drawer-overlay-engine.tsx`, `live-workbench-hydrator.tsx`, `domain-router-handlers.ts`, `router-state-synchronizer.ts`, `hospitality-models-m01-to-m20.ts`)*

### Defect 5A — Static Fake Financial KPIs & Hardcoded Preview Metrics (`249,800,000.00 TRY`, `403,150,000.00 TRY`, `84.2%`)

#### Exact Files & Verbatim Broken Code
- **`apps/web-enterprise/src/screens/FinanceAndStatutoryScreens.tsx:300, 309, 329`** (`249,800,000.00 TRY`, `0.00 TRY Variance`, `403,150,000.00 TRY` static JSX strings)
- **`apps/web-enterprise/src/screens/FinanceAndStatutoryScreens.tsx:1404-1437`** (`84.2%`, `5,420.00 TRY`, `4,563.64 TRY`, `384,200.00 TRY` hardcoded preview table in `ReportCatalogueStudioScreen`)
- **`apps/web-enterprise/src/screens/Depts17To20CompleteScreens.tsx:1071, 1299, 1474`** (`'249,800,000.00 TRY Consolidated Group Revenue'`)

#### Exact Drop-In Replacement
1. **In `FinanceAndStatutoryScreens.tsx:295-335`:** Compute Consolidated Multi-VKN Revenue, Inter-Company `136/336` elimination variance, and Group Equity dynamically from `entities` + SQL-hydrated `liveFolio` / `folio_ledger_entry` / `night_audit_run_log` sums via `Money.add` (defaulting to `'0.00 TRY'` when unseeded, NEVER `'249,800,000.00 TRY'`).
2. **In `FinanceAndStatutoryScreens.tsx:1395-1442` (`ReportCatalogueStudioScreen`):** Replace static `<tr>` KPI cells (`84.2%`, `5,420.00 TRY`, `384,200.00 TRY`) by rendering live rows returned by `executeCanonicalReportView(activeFamily.code, { tenantId, viewIndex, liveState })` sourced from `LiveReportSqlHydrator`.
3. **In `Depts17To20CompleteScreens.tsx:1071, 1299, 1474`:** Hydrate `RPT-01` & FIN summary details dynamically from live `reportResult` / `liveState` totals rather than static strings.
4. **Tests to Update:** **`apps/web-enterprise/src/__tests__/depts-01-to-04-screens.test.tsx:183`** (`expect(html).toContain('84.2%')`) — pass seeded `liveState` fixture into `ReportCatalogueStudioScreen` (or assert live computed `occupancyPct` matching `liveState`), and add negative check proving `'249,800,000.00'` does NOT appear when ledger is empty.

---

### Defect 5B — Phantom `HL7 FHIR R4: CONNECTED_ACK`, Hardcoded `'Hans Gruber'`, and Fake BMS (`78.4°C`)

#### Exact Files & Verbatim Broken Code
- **`apps/web-enterprise/src/screens/MedicalAndRecreationScreens.tsx:372-405, 740, 779, 938-950`** (`'Hans Gruber'`, `'FTR-DOS-801'`, `'HL7 FHIR R4: CONNECTED_ACK (VKN 9990002222)'`, `'42.0°C Peloid | HL7 FHIR R4'`)
- **`apps/web-enterprise/src/screens/Depts09To12CompleteScreens.tsx:4044, 4216` & `Depts17To20CompleteScreens.tsx:3933`** (`'Hans Gruber'`)
- **`apps/edge-api-server/src/state/stateful-resort-database.ts:908, 923`** (`guestName: 'Hans Gruber'`)
- **`apps/web-enterprise/src/screens/EngineeringSecurityAndGovernanceScreens.tsx:331-414, 2256-2453`** (`DEFAULT_WORK_ORDERS`, `DEFAULT_HAKEDIS_LIST`, `DEFAULT_GEOTHERMAL_TELEMETRY` (`78.4°C`), and in-memory `triggerAutoFlush()` / `openBarrier()`)

#### Exact Drop-In Replacement
1. **HL7/FHIR Truthfulness + Real Implementation or Explicit Removal:**
   - Because zero HL7/FHIR integration exists: EITHER implement a real `@panoptesh/connector-moh-fhir` client posting valid FHIR R4 `Bundle` (`Patient`, `Condition` ICD-10, `Procedure`) to `process.env['PANOPTESH_MOH_USS_FHIR_URL']` with circuit-breaker health status (`CONNECTED` only when `/metadata` returns HTTP `200`, otherwise `DISCONNECTED_NOT_CONFIGURED`), **OR** delete the fake `'HL7 FHIR R4: CONNECTED_ACK'` UI copy completely and display true local status from `health_tourism_exemption_dossier` (`CLINIC_LOCAL_DOSSIER_ONLY | FHIR_DISCONNECTED`). Never display `CONNECTED_ACK` statically!
2. **Delete `'Hans Gruber'` defaults** from `MedicalAndRecreationScreens.tsx`, `Depts09To12CompleteScreens.tsx`, `Depts17To20CompleteScreens.tsx`, and `stateful-resort-database.ts:908, 923` — render rows exclusively from SQL/router state (`ftr_clinical_cure_session`, `infirmary_and_muster_log`, `health_tourism_exemption_dossier`), displaying an empty-state row when unseeded.
3. **Wire Engineering & Security Screens (`EngineeringSecurityAndGovernanceScreens.tsx:331-414, 2256-2453`):** Remove static `DEFAULT_GEOTHERMAL_TELEMETRY` / `triggerAutoFlush()` local state mutation — call `edge-api-server` `cmmsAndLegionella` / `securityGateAnprMuster` RPCs which persist `cmms_engineering_work_order` & `engineering_legionella_and_energy_log` to PostgreSQL and dispatch physical relay commands via `edge-lan-hardware-service` (Modbus/MQTT/TCP telemetry client when configured, explicit `TELEMETRY_OFFLINE` state otherwise).
4. **Tests to Update:** Update **`apps/web-enterprise/src/__tests__/web-enterprise-screens.test.tsx:1582`**, **`depts-09-to-12-screens.test.tsx:418`**, **`depts-17-to-20-screens.test.tsx:957`**, and **`apps/edge-api-server/src/__tests__/stateful-resort-database.test.ts:119`** to assert real seeded patient/dossier records rather than `'Hans Gruber'` or static `'CONNECTED_ACK'`.

---

### Defect 5C — Generic Screen Fallback (`pmsTapeChart`), Generic Drawer Form, & Secondary Alias Semantic Shadowing

#### Exact Files & Verbatim Broken Code
1. **`apps/web-enterprise/src/live-workbench-hydrator.tsx:739-744, 1368-1455`**:
```ts
    default:
      if (norm.startsWith('RPT-')) {
        return { router: 'step7IntelligenceAndGodView', queryProc: 'getOmniscientGodViewFrame', mutationProc: 'triggerLayer2NightlySweep' };
      }
      return { router: 'pmsTapeChart', queryProc: 'getTapeChartGrid', mutationProc: 'assignRoomAllocation' };
```
   - `~49` workspace codes fall through into `pmsTapeChart` or `step7IntelligenceAndGodView`, and `1368-1455` renders generic JSON key/value/6-column tables!
2. **`apps/web-enterprise/src/drawer-overlay-engine.tsx:870-960`** wraps all 63 drawers in one generic form with `operationalNote`, `operationalAmount`, `operationalStatus`.
3. **`apps/edge-api-server/src/routers/domain-router-handlers.ts:3315-3414`** & **`apps/edge-api-server/src/state/router-state-synchronizer.ts:53-117`**:
```ts
// domain-router-handlers.ts:3320-3338 & 3356-3363:
  pmsTapeChart: {
    assignRoom: 'assignRoomAndEncodeKey',
    assignRoomAndEncodeKey: 'assignRoomAllocation',
    moveOrResizeTapeChartReservation: 'assignRoomAllocation',
  },
  folioBilling: {
    splitTransferWindow: 'splitTransferFolioLine',
    splitTransferFolioLine: 'postFolioCharge', // SHADOWS splitTransferFolioLine into postFolioCharge!
  },
  wmsFefoAndButchery: {
    depleteFefoLot: 'getExpiringLotsReport', // SHADOWS mutation depleteFefoLot (line 2280) into READ report!
    allocateCarcassYield: 'recordButcheryYieldBreakdown',
  },
```

#### Exact Drop-In Replacement
1. **Unify & Purify Procedure Routing (`domain-router-handlers.ts` & `router-state-synchronizer.ts`):**
   - **DELETE `COMMON_PROCEDURE_ALIASES` (`3313-3339`)** and **DELETE the duplicate `PROCEDURE_CANONICAL_MAP` (`router-state-synchronizer.ts:53-117`)**, importing ONE single canonical router map from `apps/edge-api-server/src/routers/domain-routers.ts`.
   - Implement distinct non-shadowed dedicated handlers in `DOMAIN_ROUTER_HANDLERS` and export them directly for:
     - `folioBilling.splitTransferFolioLine` & `splitTransferWindow` -> genuine cross-window debit/credit balance transfer with same-VKN check (NEVER routed to `postFolioCharge`).
     - `pmsTapeChart.moveOrResizeTapeChartReservation` -> distinct room/date change with PostgreSQL GiST overlap check (`unit_stay_occupant_excl`).
     - `wmsFefoAndButchery.depleteFefoLot` -> keep bound strictly to its mutation handler (`line 2280`) + persist `wms_depot_physical_lot` & `wms_stock_movement_ledger` to PostgreSQL (NEVER resolve to `getExpiringLotsReport`).
   - Update **`apps/edge-api-server/src/__tests__/unified-state-and-52-aliases.test.ts:162, 201, 230`** so `depleteFefoLot` verifies stock depletion movement rows and `splitTransferWindow` verifies debit+credit window transfer balance deltas!
2. **Explicit 129-Workspace Mapping (`live-workbench-hydrator.tsx:739-744`):**
   - Map ALL 129 `WORKSPACE` codes in `SCREEN_CATALOGUE` explicitly (add missing `CRM-*`, `MICE-*`, `B2B-*` sub-pages, `QUAL-*`, `PURCH-*`, `RET-*`, `RPT-01..RPT-32` -> `executeCanonicalReportView(norm)` instead of `step7IntelligenceAndGodView`), and replace the silent `default: return { router: 'pmsTapeChart' }` with `throw new Error(\`UNMAPPED_WORKSPACE_SCREEN: \${norm}\`)` enforced by a unit test iterating all `SCREEN_CATALOGUE` codes!
3. **Domain-Typed Drawer Components (`drawer-overlay-engine.tsx`):**
   - Replace the single catch-all `operationalNote`/`operationalAmount` form for financial/statutory drawers (`PMS-05` split/void/settle, `TS-*` Cayma/Senet, `MED-*` 13/l dossier, `EXEC-03` maker-checker, `WMS-*` receiving) with strictly validated Zod schemas matching backend `DOMAIN_ROUTER_REGISTRY` input contracts, keeping generic inspector metadata strictly out of mutation payloads.
4. **Upgrade `M01..M20` Solver Persistence (`hospitality-models-m01-to-m20.ts`):**
   - Wire solver inputs to PostgreSQL historical/live tables (`rms_demand_calendar_day`, `rms_pace_forecast_snapshot`, `hk_room_cleaning_task`, `ts_opc_lead_tour`) and persist recommended proposals to `public.ai_recommendation` + `public.ai_action_proposal` (`PROPOSAL_STAGED`), closing 2 more empty tables while preserving deterministic auditability.

---

## Spot 6: Sister Applications (`:4101` POS/KDS, `:4102` Staff Mobile PWA, `:4103` Guest/Co-Owner SuperApp)
*(Scope: `apps/pos-kds-terminal/src/*`, `apps/staff-mobile-pwa/src/*`, `apps/guest-owner-superapp/src/*`)*

### Defect 6A — Zero / Partial PostgreSQL Persistence Across `:4101`, `:4102`, `:4103` (100% Volatile Stores)

#### Exact Files & Verbatim Broken Code
- **`apps/pos-kds-terminal/src/pos-kds-server.tsx:779-784, 912, 1161, 1573-1599, 1627, 1741`**:
  - `pgWriteThrough` is `undefined` unless explicitly passed or `PANOPTESH_AUTO_PG_WRITE_THROUGH === 'true'`; even when set, it is ONLY called in `/api/pos/settle-check` (`1573-1599`)! `/api/pos/open-check` (`912`), `/api/pos/fire-course` (`1161`), `/api/pos/split-check` (`1627`), and `/api/pos/void-or-comp-item` (`1741`) NEVER persist to PostgreSQL, and server restart loses all open checks.
- **`apps/staff-mobile-pwa/src/staff-pwa-server.tsx:1-1740`**: Zero `@panoptesh/db` import; 100% in-memory `store`; hardcodes baseline effort credits at line `1229`:
```ts
store.completedEffortCredits = cumulativeCredits > 0 ? 12.0 + cumulativeCredits : 14.5;
```
- **`apps/guest-owner-superapp/src/guest-superapp-server.tsx:1-2286`**: Zero `@panoptesh/db` import; 100% in-memory `store`.

#### Exact Drop-In Replacement
1. Inject `PostgresPoolSqlDriver` + `LivePostgresWriteThroughAdapter` unconditionally into all 3 sister apps (`createPosKdsTerminalServer`, `createStaffMobilePwaServer`, `createGuestOwnerSuperAppServer`) whenever `DATABASE_URL` or local PG config is active (startup DB rehydration `loadTenantSnapshotFromPostgresAsync` + per-route `withTenantTransaction` writes; throw `503 POSTGRES_PERSISTENCE_UNAVAILABLE` if DB connection fails instead of silent RAM-only fallback!).
2. **In `:4101` `pos-kds-server.tsx`:** Persist inside `withTenantTransaction` on **all 5 mutating routes**:
   - `/api/pos/open-check` -> `INSERT` `pos_check_header` + `pos_check_line` + `pos_dining_table` (`OCCUPIED`)
   - `/api/pos/fire-course` -> `INSERT`/`UPDATE` `pos_kds_ticket_state` (`FIRED`)
   - `/api/pos/split-check` -> `INSERT` sub-check split lines (`pos_check_line`)
   - `/api/pos/void-or-comp-item` -> append immutable negative reversal `pos_check_line` (`reverses_check_line_id`, `void_classification`, `void_reason_code`, `void_authorizer_id`) + `audit_trail_events` (NEVER overwrite mutable line amounts)
   - `/api/pos/settle-check` -> `UPDATE pos_check_header` (`closed_at`, `settlement_tender`), `wms_stock_movement_ledger` FEFO depletions, `folio_ledger_entry` room charges!
3. **In `:4102` `staff-pwa-server.tsx`:**
   - **DELETE `12.0 + cumulativeCredits : 14.5`** (`line 1229`). Query `SUM(effort_credits) FILTER (WHERE task_status IN ('CLEAN', 'INSPECTED') AND business_date = $2::date)` from `public.hk_room_cleaning_task` (returns exact `0.0` when 0 rooms cleaned!).
   - Persist `/api/staff/hk-room-status` -> `hk_room_cleaning_task` + `physical_unit`, `/api/staff/minibar-post` -> `folio_ledger_entry` + `wms_stock_movement_ledger`, `/api/staff/pool-telemetry` -> `pool_thermal_water_quality_log`, `/api/staff/valet-dispatch` -> `valet_vehicle_custody`, `/api/staff/create-cmms-ticket` -> `cmms_engineering_work_order`, `/api/staff/log-preventive-maintenance` -> `engineering_legionella_and_energy_log`.
4. **In `:4103` `guest-superapp-server.tsx`:**
   - Persist `/api/superapp/mobile-checkin` -> `reservation_stay_occupant` + `credential_media_pass`, `/api/superapp/rci-deposit` -> `ts_annual_usage_election` + `timeshare_deed_contract`, `/api/superapp/aidat-mahsup` -> `hoa_aidat_installment_accrual` + `rental_pool_consignment_payout`, `/api/superapp/assembly-vote` -> `hoa_assembly_resolution_vote` + `hoa_general_assembly_proxy_vote`, `/api/superapp/book-thermal-bath` / `book-bath` -> `spa_appointment_booking` + `geothermal_refill_slot_token` (using PostgreSQL GiST exclusion!).

---

### Defect 6B — Simulated `BLE-KALE-...` Door Key Minting & Fake `express-checkout` (No PCI Vault / VPOS / 3DS) in `:4103`

#### Exact Files & Verbatim Broken Code
- **`apps/guest-owner-superapp/src/guest-superapp-server.tsx:1325-1358`**
```ts
const hashPayload = `${reservationId}:${unitNumber}:${Date.now()}`;
const bleKeyTokenId = String(
  body.bleKeyToken ||
    body.bleKeyTokenId ||
    `BLE-KALE-${unitNumber.replace(/\s+/g, '')}-${createHash('sha256').update(hashPayload).digest('hex').slice(0, 8).toUpperCase()}`,
);
```
- **`apps/guest-owner-superapp/src/guest-superapp-server.tsx:2032-2214`**
  - Validates only `allowedPaymentMethods.has(rawPaymentMethod)` (`SAVED_VCC_TOKEN`, `APPLE_GOOGLE_PAY`, `3DS_CREDIT_CARD`) + `body.paymentToken !== 'INVALID'`, then unconditionally sets `remainingFolioBalanceTry: '0.00'` without ever contacting `pci-tokenization-vault` (`/api/pci/detokenize` or `/api/pci/authorize-and-charge`), 3DS/bank VPOS, or GİB outbox worker!
- **`apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx:275, 448`** (`'BLE-KALE-402-SEED-9A1F'` hardcoded seed)

#### Exact Drop-In Replacement
1. **In `/api/superapp/mobile-checkin` (`guest-superapp-server.tsx:1318-1358`):**
   - Reject unverified check-ins unless KBS/passport identity (`tckn` or `passportNo`) is verified in `reservation_stay_occupant`.
   - Call `station-usb-bridge` / Kale BLE Cloud Lock Provisioning endpoint (`process.env['PANOPTESH_KALE_BLE_API_URL'] ?? options?.hardwareDaemons?.usbBridgeUrl`) to issue a signed/diversified AN10922 key credential (`DESFire/BLE`). Fail or mark `status: 'PENDING_FRONT_DESK_ENCODER'` (`bleKeyTokenId: null`) if the lock encoder daemon is offline — NEVER accept client-supplied `body.bleKeyToken` or fabricate local SHA-256 `BLE-KALE-...` tokens!
2. **In `/api/superapp/express-checkout` (`guest-superapp-server.tsx:2014-2214`):**
   - Require `paymentToken` matching vault token format (`tok_...` or verified 3DS transaction reference).
   - Execute real HTTP `POST` to `pci-tokenization-vault` (`/api/pci/authorize-and-charge` with `x-pci-service-token`, `amount: settledAmountTry`, `merchantTransactionRef: folioId`) -> if `res.status !== 200`, abort checkout with `402 PAYMENT_DECLINED` (zero folio balance change!).
   - On verified VPOS/Vault authorization `vposAuthCode`, write `folio_ledger_entry` (`entry_direction: 'C'`, `PAYMENT`) + enqueue `E_ARSIV_INVOICE` into PostgreSQL `TransactionalOutboxWorker` (`integration_transactional_outbox`) inside the same transaction!
3. **Tests to Update:** Update **`apps/guest-owner-superapp/src/__tests__/sister-apps-standalone-servers.test.ts:148-185`** and **`apps/web-enterprise/src/__tests__/alpha-4-app-cluster-launcher.test.tsx:275-305`** to boot `pci-tokenization-vault` + `station-usb-bridge` handles (as `start-alpha-cluster.mjs` already starts them!), tokenize a real Luhn PAN to get `tok_...`, pass signed tokens, and assert real vault authorization codes & real lock-bridge issuance instead of arbitrary `'BLE-KALE-'` hashes! (Also remove auth-bypass defaults on `:4101/:4102/:4103` — covered completely with exact test token updates in Part 3 Spot 9.)

---

## Mandatory Destructive-Grep & Call-Site Verification Gates (Part 2: Spots 4–6)

```bash
# 1. Zero hardcoded fake UI copy / personas / telemetry / preview tables left in screens or state DB
! grep -rnE "SQLite emergency packs|718m remaining|14s Elapsed|482 occupied|1,248 registered guests|HL7 FHIR R4: CONNECTED_ACK|249,800,000\.00 TRY|403,150,000\.00 TRY|Hans Gruber" packages/*/src/ apps/*/src/ --exclude-dir=__tests__

# 2. Zero rigged Trial Balance debit=credit tautologies or fallback '37216.00' / '12.0 + cumulativeCredits' / 'Ali Kaya' / '12345678901'
! grep -rnE "totalCreditMoney = totalCreditMoney\.add\(bal\)|totalCredits: cur\.totalCredits\.add\(amt\)|12\.0 \+ cumulativeCredits|'Ali Kaya'|'12345678901'|COMMON_PROCEDURE_ALIASES" apps/*/src/ --exclude-dir=__tests__

# 3. Zero duplicate unauthenticated folio mutations in portal-server & zero direct sha256 BLE-KALE minting in SuperApp
! grep -rnE "pmsSubpath === 'folio-settle-payment'|pmsSubpath === 'folio-void-rebate'|BLE-KALE-402-SEED" apps/*/src/ --exclude-dir=__tests__

# 4. Verify all 3 sister apps wire PostgreSQL & SuperApp wires PCI Vault authorize-and-charge
test "$(grep -rn "withTenantTransaction\|PostgresPoolSqlDriver\|LivePostgresWriteThroughAdapter" apps/pos-kds-terminal/src/ apps/staff-mobile-pwa/src/ apps/guest-owner-superapp/src/ --exclude-dir=__tests__ | wc -l)" -ge 3
test "$(grep -rn "/api/pci/authorize-and-charge" apps/guest-owner-superapp/src/ --exclude-dir=__tests__ | wc -l)" -gt 0
test "$(grep -rn "FROM public.folio_ledger_entry" apps/edge-api-server/src/ --exclude-dir=__tests__ | wc -l)" -gt 0
```
