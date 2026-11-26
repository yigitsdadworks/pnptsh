# Round-3 Zero-Fallback Remediation Plan — Part 1 of 3
*(Global Enforcement Rules + System Spots 1, 2, and 3)*
**Authored By**: Blind Post-Round-2 Neon Auditor (`ae87bc7f-dc30-499a-aa2f-40c60fe3ac28`)  
**Target Repository**: `/Users/yigithurulas/Desktop/panoptes-hotel` (`HEAD: 647dedb`)  
**Target Audience**: Zero-context autonomous executor session. Every defect includes exact file paths and line numbers, verbatim broken code, drop-in replacement code, exact call sites, exact existing test assertions that previously forced compatibility shortcuts (and how to update them), and destructive CI verification gates.

---

## Global Zero-Fallback Enforcement Rules (Mandatory Across All 9 Spots)

1. **Zero Silent Security Defaults:** Delete every `requireAuth = false`, `requireAuthenticatedActor = false`, `requireServiceAuth = isProd`, `DEFAULT_AUTHORIZED_GATEWAY_ACTOR`, `DEFAULT_PORTAL_ACTOR`, and unverified header/body impersonation path across `:4100`, `:4101`, `:4102`, `:4103`, `pci-tokenization-vault`, `edge-lan-hardware-service`, and `station-usb-bridge`. Fail closed (`401` / `403`) in **both** dev and production. Update tests to mint signed tokens/cookies via `StaffIamAuthenticator` / `mintSignedSessionToken` rather than leaving auth off.
2. **Zero Uncalled Real Engines:** Every genuine DB/domain worker already built in `packages/db` and `packages/domain` (`LiveReportSqlHydrator` / `hydrateLiveReportDataSource`, `TransactionalOutboxWorker.processBatchAsync`, `invokeRegisteredCopilotTool` with PostgreSQL `ai_copilot_ro` driver, `PostgresPoolSqlDriver`) **MUST** be executed by `apps/edge-api-server` and `apps/web-enterprise` on live request paths. Remove parallel in-memory replacement loops (`liveOutboxItems`, fake `opex = rev * 0.20`, `ScopedAiCopilotService` sample `"42.50"` data).
3. **Zero Call-Site Statutory Overrides:** Fixing a rule in `packages/kernel` is void if call sites override it. Delete every non-statutory `kvRateOverride: new Decimal('0.02')`, `toDecimal('0.02')`, `new Decimal('0.01')` shortcut, and secondary `COMMON_PROCEDURE_ALIASES` semantic shadowing across all packages and apps; compute tax rates purely via `resolveStatutoryKonaklamaTaxRate(stayDate)` (or `Decimal('0')` strictly when `isCode325HealthTourismExempt === true` after passing 8-doc verification).
4. **Zero Phantom Infrastructure / Fake Wire Fallbacks:** Delete dead ClickHouse DDL (`buildClickHouseGodViewDdl`), fake `'SQLite emergency packs'` copy, fake `'HL7 FHIR R4: CONNECTED_ACK'` medical banners, static `'249,800,000.00 TRY'` / `'Hans Gruber'` UI rows, local self-signed KamuSM TSA fallback (`wireDispatched: false`), embedded private keys (`DEV_STATIC_MALI_MUHUR_PKCS8_DER_B64`, `KALE_MASTER_AES_KEY`), synchronous `execFileSync('psql')` shell-outs, and `TotalDebits === TotalCredits` Trial Balance tautologies.
5. **CI Verification Gate (`package.json`):** Add `"audit:zero-fallback": "node scripts/verify-zero-fallback-gates.mjs"` to root `package.json` `"gate"` executing every `! grep` / `grep > 0` / `psql` check listed at the end of each Spot. Any match fails the build.

---

## Spot 1: Domain Math, Financial Kernel & Statutory Rule Engines
*(Scope: `packages/kernel`, `packages/domain`, `packages/contracts`, plus downstream overrides in `packages/ui`, `packages/db`, `apps/*`)*

### Defect 1A — Downstream Call-Site Overrides Bypassing Presidential Decree 11263 (`resolveStatutoryKonaklamaTaxRate`)

#### Exact Files & Verbatim Broken Code
1. **`packages/domain/src/ledger/triple-ledger-engine.ts:587-600`**
```ts
export function decomposePackageNightlyPosting(
  packageCode: HospitalityPackageCode,
  packagePriceGross: Money,
  kvRateOverride?: Decimal | number,
): PackageDecompositionResult {
  ...
  const kvRate = kvRateOverride != null ? new Decimal(kvRateOverride) : new Decimal('0.01'); // Statutory default 1%
```
2. **`packages/ui/src/index.ts:464-468`**
```ts
    const waterfallResult = computeEightStepHospitalityWaterfall({
      baseContractRate: grossTotal,
      kdvRate: new Decimal('0.10'), // Standard 10% accommodation/F&B KDV
      kvRateOverride: new Decimal('0.02'), // Standard 2% Konaklama Vergisi
    });
```
3. **`packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts:1341-1358, 1650-1658`**
```ts
        kvRateOverride: new Decimal('0.02'), // Statutory 2% Konaklama Vergisi on net base
...
      stayDate: businessDateBeforeRoll,
      kvRateOverride: new Decimal('0.02'),
```
4. **`apps/web-enterprise/src/screens/PMSScreens.tsx:2539-2543`**
```ts
              const liveWf = computeEightStepHospitalityWaterfall({
                baseContractRate: liveNetBaseMoney,
                kvRateOverride: toDecimal('0.02'),
                kdvRate: toDecimal('0.10'),
              });
```
5. **`apps/edge-api-server/src/http-rpc-gateway.ts:3991-3996, 7895-7900, 10026-10035`**
```ts
// Line 3991-3996:
        const waterfall = computeEightStepHospitalityWaterfall({
          baseContractRate,
          childSupplements,
          kvRateOverride: new Decimal('0.02'),
          kdvRate: new Decimal('0.10'),
        });
// Line 7895-7900:
    const waterfall = this.folioTaxEngine.computeWaterfall({
      baseContractRate: Money.from('10000.00', 'TRY'),
      kdvRate: new Decimal('0.10'),
      kvRateOverride: new Decimal('0.02'),
      stayDate: previousBusinessDate,
    });
// Line 10026-10035:
        const waterfallInput: HospitalityWaterfallInput = {
          baseContractRate: baseRateMoney,
          ...
          kdvRate: body.kdvRate ? new Decimal(String(body.kdvRate)) : new Decimal('0.10'),
          kvRateOverride: body.konaklamaTaxRate ? new Decimal(String(body.konaklamaTaxRate)) : new Decimal('0.02'),
          stayDate: businessDate,
        };
```
6. **`apps/guest-owner-superapp/src/index.ts:181-187`** (forces `'0.02'` fallback)
7. **`packages/db/src/live-postgres-write-through-adapter.ts:271-275`** duplicates date check inline instead of calling `resolveStatutoryKonaklamaTaxRate(businessDate)` from `@panoptesh/kernel`.
8. **`apps/edge-api-server/src/http-rpc-gateway.ts:6875`** (`statutoryKvRateDecimal: isCode325Requested ? new Decimal('0') : new Decimal('0.02')`) ignores `itemDateObj`.

#### Exact Drop-In Replacements
1. Import `resolveStatutoryKonaklamaTaxRate` from `@panoptesh/kernel` at every site above.
2. In **`packages/domain/src/ledger/triple-ledger-engine.ts:587-600`** (and its callers inside `decomposeStay...` at `:936`), add optional `stayDate: string | Date` and replace line `598`:
```ts
export function decomposePackageNightlyPosting(
  packageCode: HospitalityPackageCode,
  packagePriceGross: Money,
  kvRateOverride?: Decimal | number,
  stayDate: string | Date = '2026-11-12',
): PackageDecompositionResult {
  ...
  const kvRate = kvRateOverride != null ? new Decimal(kvRateOverride) : resolveStatutoryKonaklamaTaxRate(stayDate);
```
3. In **`packages/ui/src/index.ts:450-469`** (`computeWindowTotals(windowId: number, stayDate: string | Date = new Date())`), **`narven-resort-seeder-and-day-simulator.ts:1343,1356,1654`**, **`PMSScreens.tsx:2539-2543`**, **`http-rpc-gateway.ts:3991-3996, 7895-7900, 10026-10035`**, and **`guest-owner-superapp/src/index.ts:184`**: **DELETE** `kvRateOverride: ...('0.02')` and pass `stayDate`:
```ts
// PMSScreens.tsx:2539-2543
const liveWf = computeEightStepHospitalityWaterfall({
  baseContractRate: liveNetBaseMoney,
  stayDate: synchronizer?.state?.businessDate ?? '2026-11-12',
  kdvRate: toDecimal('0.10'),
});

// http-rpc-gateway.ts:3991-3996
const waterfall = computeEightStepHospitalityWaterfall({
  baseContractRate,
  childSupplements,
  stayDate: checkInDate,
  kdvRate: new Decimal('0.10'),
});

// http-rpc-gateway.ts:7895-7900
const waterfall = this.folioTaxEngine.computeWaterfall({
  baseContractRate: Money.from('10000.00', 'TRY'),
  kdvRate: new Decimal('0.10'),
  stayDate: previousBusinessDate,
});

// http-rpc-gateway.ts:10026-10035
const waterfallInput: HospitalityWaterfallInput = {
  baseContractRate: baseRateMoney,
  ...(discountAmountMoney ? { earlyBirdDiscountAmount: discountAmountMoney } : {}),
  ...(body.earlyBirdDiscountPercent != null
    ? { earlyBirdDiscountPercent: new Decimal(String(body.earlyBirdDiscountPercent)) }
    : {}),
  kdvRate: body.kdvRate ? new Decimal(String(body.kdvRate)) : new Decimal('0.10'),
  ...(body.konaklamaTaxRate != null ? { kvRateOverride: new Decimal(String(body.konaklamaTaxRate)) } : {}),
  stayDate: businessDate,
};

// http-rpc-gateway.ts:6875
statutoryKvRateDecimal: isCode325Requested ? new Decimal('0') : resolveStatutoryKonaklamaTaxRate(itemDateObj),

// packages/db/src/live-postgres-write-through-adapter.ts:271-274
const kvRate = resolveStatutoryKonaklamaTaxRate(businessDate);
```
4. **Tests to Update:** Inspect & update any hardcoded 2% expectation on 2026 stay dates in `packages/domain/src/__tests__/narven*.test.ts`, `apps/edge-api-server/src/__tests__/http-rpc-gateway.test.ts`, `apps/web-enterprise/src/__tests__/web-enterprise-screens.test.tsx`, `tests/e2e_narven_friday_wave_and_reports.test.ts`, and `packages/ui/src/__tests__/ui-viewmodels.test.ts` so May 1–Dec 31 2026 dates assert `1%` KV and 2025/2027 dates assert `2%` KV. (Keep POS non-accommodation `kvRateOverride: new Decimal('0.00')` in `apps/pos-kds-terminal/src/index.ts:352` since restaurants are exempt from Konaklama Vergisi).

---

### Defect 1B — Hardcoded Static Report Fallback Metrics, Budgets, STLY & History Rows (`complete-32-report-families-engine.ts`)

#### Exact Files & Verbatim Broken Code
- **`packages/domain/src/reports/complete-32-report-families-engine.ts:180-459` (and parallel builders `buildRpt03`..`buildRpt32` through line `2359`):**
```ts
// Lines 219-260:
const buildRpt01: FamilyBuilder = (_def, viewIndex, _viewName, filter, businessDate) => {
  const live = filter.liveState;
  const physicalRoomsCount = live?.physicalRoomsCount ?? 450;
  const oooRoomsCount = live?.oooRoomsCount ?? 15;
  const oosRoomsCount = live?.oosRoomsCount ?? 5;
  const soldRoomNights = live?.soldRoomNights ?? 370;

  const netRoomRevenueTry = parseMoneyInput(live?.netRoomRevenueTry, Money.from('1850000.00', 'TRY'));
  const totalNetRevenueTry = parseMoneyInput(
    live?.totalNetRevenueTry,
    live?.netRoomRevenueTry ? netRoomRevenueTry.add(Money.from('1250000.00', 'TRY')) : Money.from('3100000.00', 'TRY'),
  );
  const departmentalProfitTry = parseMoneyInput(
    live?.departmentalProfitTry,
    live?.netRoomRevenueTry ? netRoomRevenueTry.multiply(toDecimal('0.60')) : Money.from('1860000.00', 'TRY'),
  );
  const undistributedOperatingExpensesTry = parseMoneyInput(live?.undistributedOperatingExpensesTry, Money.from('620000.00', 'TRY'));
  const electricityKwh = live?.electricityKwh ?? 3700;
  const waterLiters = live?.waterLiters ?? 74000;
  const geothermalMwh = live?.geothermalMwh ?? 18.5;
...
// Lines 276-287: hardcoded budget: '80.00%', stly: '78.50%', variance: '+5.06%' ...
// Lines 326-341: hardcoded 2026-11-08..2026-11-11 history (435, 350..365) and hardcoded summary math `1435 + soldRoomNights`, `'7111210.00'`!
// Lines 415-416:
const debitMoney = parseMoneyInput(live?.totalFolioDebitTry, Money.from('13650.00', 'TRY'));
const creditMoney = parseMoneyInput(live?.totalFolioCreditTry ?? live?.totalFolioDebitTry, debitMoney);
// Notice `?? live?.totalFolioDebitTry` masks an unbalanced ledger if credit wasn't hydrated!
```

#### Exact Drop-In Replacement & Architectural Wiring
1. **Expand `LiveResortReportDataSource` (`packages/domain/src/reports/complete-32-report-families-engine.ts:57-90`) & `LiveResortReportSqlSnapshot` (`packages/db/src/live-report-sql-hydrator.ts:15-41`)** to include real SQL-hydrated multi-period & departmental datasets (zero canned constants):
```ts
export interface LiveResortReportDataSource {
  readonly physicalRoomsCount: number;
  readonly oooRoomsCount: number;
  readonly oosRoomsCount: number;
  readonly soldRoomNights: number;
  readonly netRoomRevenueTry: string | Money;
  readonly totalNetRevenueTry: string | Money;
  readonly departmentalProfitTry: string | Money;
  readonly undistributedOperatingExpensesTry: string | Money;
  readonly totalFolioDebitTry: string | Money;
  readonly totalFolioCreditTry: string | Money;
  readonly budgetOccupancyPct: string;
  readonly budgetAdrTry: string | Money;
  readonly budgetTotalRevenueTry: string | Money;
  readonly budgetGopTry: string | Money;
  readonly stlyOccupancyPct: string;
  readonly stlyAdrTry: string | Money;
  readonly stlyTotalRevenueTry: string | Money;
  readonly stlyGopTry: string | Money;
  readonly electricityKwh: number;
  readonly waterLiters: number;
  readonly geothermalMwh: number;
  readonly historicalDailyRows: readonly {
    dateIso: string; availableRooms: number; soldRooms: number;
    netRoomRevenueTry: string; totalNetRevenueTry: string;
  }[];
  readonly forecastHorizonRows: readonly {
    horizonWindow: string; forecastAvailableRooms: number;
    otbRooms: number; expectedRevenueTry: string;
  }[];
  readonly segmentMixRows: readonly {
    segmentName: string; channelCategory: string;
    soldRoomNights: number; netRevenueTry: string;
  }[];
  readonly auditTrailRows: readonly Record<string, string | number | boolean>[];
  readonly customRowsByReportCode?: Partial<Record<string, readonly Record<string, string | number | boolean>[]>>;
  readonly customSummaryByReportCode?: Partial<Record<string, Record<string, string>>>;
}
```
2. **Require `filter.liveState` in `executeCanonicalReportFamily` (fail-closed if omitted):**
```ts
if (!filter?.liveState) {
  throw new Error(
    `UNHYDRATED_REPORT_EXECUTION_FORBIDDEN: Report '${reportCode}' requires SQL-hydrated liveState from LiveReportSqlHydrator.`,
  );
}
```
3. **Eliminate all fake defaults, fake `1435` additions, fake STLY/budget/variance constants, and `credit ?? debit` masking in `buildRpt01..buildRpt32`:**
   - Compute `variance` dynamically using `Decimal`/`Money.subtract` against `live.budget*` / `live.stly*` (`0.00` or exact delta when STLY/budget is empty in DB).
   - Build `RPT-01` View 1 rows purely from `live.historicalDailyRows` + current `businessDate` row (zero `'2026-11-08'..'11'` constants, zero `'7111210.00'` constant).
   - Build `RPT-01` View 2 & View 3 purely from `live.forecastHorizonRows` and `live.segmentMixRows`.
   - Build `RPT-02` purely from `live.auditTrailRows` and strictly compute `debitMoney.subtract(creditMoney)` using **independent** `live.totalFolioDebitTry` and `live.totalFolioCreditTry` (NEVER `?? live.totalFolioDebitTry`).
   - Build `RPT-03..RPT-32` using `live.customRowsByReportCode[code]` hydrated by `LiveReportSqlHydrator`, returning empty row sets (`[]` with `"0.00 TRY"` totals) when zero DB records exist for a date rather than fake `usr_rec_01` / `RES-8901` fixture rows.
4. **Update Tests:**
   - `packages/domain/src/__tests__/complete-32-report-families-live-mutation.test.ts` (and `verifyAll32ReportFamiliesAnd142Views()` in `complete-32-report-families-engine.ts:2369-2433`): Pass a complete hydrated `snapshot` fixture into `verifyAll32ReportFamiliesAnd142Views(hydratedSnapshot)` rather than calling `executeCanonicalReportFamily` with `undefined` `liveState`. Update `packages/domain/src/__tests__/complete-32-report-families-live-mutation.test.ts` to populate `budget*`, `stly*`, `historicalDailyRows`, `forecastHorizonRows`, `segmentMixRows`, `auditTrailRows` and assert dynamic recalculation across all of them. Also verify `packages/contracts` / `packages/domain/src/__tests__/` callers of `verifyAll32ReportFamiliesAnd142Views`.

---

### Defect 1C — Unwired AI Copilot Telemetry & Fake `ScopedAiCopilotService` (`'42.50'` / `'TCKN 10000000146'`)

#### Exact Files & Verbatim Broken Code
1. **`packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts:166-234, 1043-1056`**
```ts
function produceReadOnlyTelemetry(...): Record<string, unknown> {
  ...
  switch (toolKey) {
    case 'FO_ARRIVAL_READ': {
      const inspectedUnitsCount = typeof effectiveArgs.inspectedUnitsCount === 'number' ? effectiveArgs.inspectedUnitsCount : 42;
      const totalArrivals = typeof effectiveArgs.totalArrivals === 'number' ? effectiveArgs.totalArrivals : 50;
      const readyRatePct = ... : 84.0;
```
2. **`apps/edge-api-server/src/http-rpc-gateway.ts:760-818` (`ScopedAiCopilotService`) & `:10245-10310` (`/workflows/ai-copilot-query`)**
```ts
// Line 771-785:
    const sampleMetricData = {
      metricCode,
      calculatedAt: new Date().toISOString(),
      sampleValueDecimal: '42.50',
      guestPiiIdentifier: 'TCKN 10000000146',
    };
    const scrubbed = scrubCopilotOutputPii(sampleMetricData);
// Line 10249-10259:
    const copilotActor: StaffSessionContext = (body.actor as StaffSessionContext) ?? { ... };
```

#### Exact Drop-In Replacement & Architectural Wiring
1. **In `packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts`:**
   - **Delete** the hardcoded fallback numbers inside `produceReadOnlyTelemetry` (`42`, `50`, `84.0`, and all sibling fallback blocks across the 45 switch cases). Require EITHER a live PostgreSQL driver (`dbOptions.db`) executing `runCanonicalReadSqlUnderAiRo` (`1532-1565`) OR a registered `activeCopilotLiveTelemetryProvider` (`127`). Otherwise throw/return:
```ts
if (!dbOptions?.db && !activeCopilotLiveTelemetryProvider && !liveOverride) {
  return {
    modelAvailable: false,
    status: 'MODEL_UNAVAILABLE',
    message: 'Copilot live PostgreSQL telemetry driver or provider is not registered; canned fallback telemetry is forbidden.',
  };
}
```
2. **In `apps/edge-api-server/src/http-rpc-gateway.ts:760-818` & `:10245-10310`:**
   - Replace `ScopedAiCopilotService` mock implementation with real `@panoptesh/domain` + PostgreSQL execution:
```ts
export class ScopedAiCopilotService {
  constructor(private readonly dbDriver: PostgresPoolSqlDriver = getSharedPostgresPoolDriver()) {}

  async executeMetricQuery(
    metricCodeOrToolKey: string,
    actor: StaffSessionContext,
    args: Record<string, unknown> = {},
    turnNonce: string = randomUUID(),
  ) {
    // 1. Validate tool/metric key & execute read-only REPEATABLE READ against ai_ro_* views
    const toolKey = COPILOT_45_SCOPED_TOOLS_CATALOGUE.some((t) => t.toolKey === metricCodeOrToolKey)
      ? metricCodeOrToolKey
      : 'FO_ARRIVAL_READ';
    const env = await invokeRegisteredCopilotTool(
      toolKey,
      actor,
      { metricCode: metricCodeOrToolKey, ...args },
      { taintedByUntrustedFreeText: false, turnNonce },
      {
        db: this.dbDriver,
        tenantUuid: toDeterministicUuid('tenant', actor.tenantId),
        allowedVknUuids: actor.allowedVknIds.map((v) => toDeterministicUuid('vkn', v)),
        isLocalInferenceHealthy: true,
      },
    );
    return env;
  }

  async stageActionProposal(input: {
    actor: StaffSessionContext;
    actionKey: string;
    proposalPayload: unknown;
    isTaintedByUntrustedFreeText?: boolean | undefined;
    preconditionStateHash?: string;
    financialImpactTry?: string;
  }) {
    const turnNonce = randomUUID();
    return invokeRegisteredCopilotTool(
      input.actionKey,
      input.actor,
      {
        ...(typeof input.proposalPayload === 'object' && input.proposalPayload ? (input.proposalPayload as Record<string, unknown>) : {}),
        preconditionStateHash: input.preconditionStateHash,
        financialImpactTry: input.financialImpactTry,
      },
      { taintedByUntrustedFreeText: Boolean(input.isTaintedByUntrustedFreeText), turnNonce },
      { db: this.dbDriver, tenantUuid: toDeterministicUuid('tenant', input.actor.tenantId) },
    );
  }
}
```
   - Additionally, in `EdgeHttpRpcGateway` constructor (`1171-1205`), wire `registerAiStageWriterCallback(async (record) => { await this.pgPoolDriver.withTenantTransaction(..., client => client.query('SELECT stage_ai_action_proposal(...)', [...])); })` and `registerCopilotLiveTelemetryProvider(...)` backed by PostgreSQL so neither tool execution nor proposal staging ever uses volatile memory alone.
   - At `:10245-10310`, **delete** `(body.actor as StaffSessionContext)` and use `const actorRes = this.requireAuthenticatedGatewayActor(req)` (see Spot 9), `await`ing the async `ScopedAiCopilotService` methods.
3. **Tests to Update:**
   - `packages/domain/src/__tests__/copilot-45-scoped-tools.test.ts:903-916` (currently asserts `resetResult.data.readyRatePct === 84.0` and `42` after `clearCopilotLiveTelemetryProvider()` — update to assert `MODEL_UNAVAILABLE` fail-closed refusal when unbacked, while preserving live-provider & live-DB tests!).
   - `apps/edge-api-server/src/__tests__/http-rpc-gateway.test.ts:557-625` & `apps/edge-api-server/src/__tests__/phase1-to-4-full-integration.test.ts:880-960` (`http-rpc-gateway.test.ts:578` asserts `expect(data.sampleValueDecimal).toBe('42.50')` — update to assert real `ai_ro_*` PostgreSQL view output & real `ai_action_proposal` UUID returned from `stage_ai_action_proposal`, passing a valid signed staff cookie).

---

## Spot 2: Database Schema, Foreign Keys & PostgreSQL DDL
*(Scope: `packages/db/prisma/schema.prisma`, `packages/db/src/apply-constraints.ts`, `packages/db/src/index.ts`, `scripts/rebuild-test-db.mjs`, `panoptesh_test`)*

### Defect 2A — Phantom ClickHouse DDL (`buildClickHouseGodViewDdl`) With Zero ClickHouse Runtime

#### Exact Files & Verbatim Broken Code
- **`packages/db/src/apply-constraints.ts:556-598`** (`buildClickHouseGodViewDdl()` emitting ClickHouse `ReplacingMergeTree` DDL strings)
- **`packages/db/src/index.ts:7`** (`* - ClickHouse 24.8 LTS Flight Recorder DDL (buildClickHouseGodViewDdl)`)
- **Coupled Test Assertions:** `packages/db/src/__tests__/db.test.ts:15, 295-310`; `tests/e2e_playwright_and_db_verification.test.ts:52, 265-273`.

#### Exact Drop-In Replacement
1. **DELETE** `buildClickHouseGodViewDdl()` from `packages/db/src/apply-constraints.ts:556-598` and update `packages/db/src/index.ts:7` comment.
2. Replace it inside `buildCanonicalConstraintsSql()` (`packages/db/src/apply-constraints.ts`) with genuine **PostgreSQL 17 `panoptesh_runtime.fact_godview_state_1m` & `panoptesh_runtime.mv_godview_property_15m_rollup` materialized view DDL**:
```ts
statements.push(`CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;`);
statements.push(`CREATE TABLE IF NOT EXISTS panoptesh_runtime.fact_godview_state_1m (
  tenant_id            TEXT NOT NULL,
  snapshot_minute      TIMESTAMPTZ NOT NULL,
  wan_partition_active BOOLEAN NOT NULL DEFAULT FALSE,
  is_reconstructed     BOOLEAN NOT NULL DEFAULT FALSE,
  cdc_lsn_version      BIGINT NOT NULL,
  widget_payloads_gz   TEXT NOT NULL,
  PRIMARY KEY (tenant_id, snapshot_minute)
);`);
statements.push(`CREATE MATERIALIZED VIEW IF NOT EXISTS panoptesh_runtime.mv_godview_property_15m_rollup AS
SELECT
  tenant_id,
  date_trunc('hour', snapshot_minute) + floor(extract(minute FROM snapshot_minute) / 15) * interval '15 minutes' AS rollup_15m,
  BOOL_OR(wan_partition_active) AS wan_partition_active,
  BOOL_OR(is_reconstructed) AS is_reconstructed,
  MAX(cdc_lsn_version) AS max_cdc_lsn,
  (ARRAY_AGG(widget_payloads_gz ORDER BY snapshot_minute DESC))[1] AS latest_widget_payloads_gz
FROM panoptesh_runtime.fact_godview_state_1m
GROUP BY 1, 2
WITH DATA;`);
```
3. **Update Tests:** Replace `buildClickHouseGodViewDdl()` assertions in **`packages/db/src/__tests__/db.test.ts:15, 295-310`** and **`tests/e2e_playwright_and_db_verification.test.ts:52, 265-273`** to assert `panoptesh_runtime.fact_godview_state_1m` & `panoptesh_runtime.mv_godview_property_15m_rollup` in `buildCanonicalConstraintsSql()` (and delete ClickHouse imports).

---

### Defect 2B — Only `2` `CHECK` Constraints Across `154` `public` Tables

#### Exact File & Verbatim Broken Code
- **`packages/db/src/apply-constraints.ts:245-261`** currently adds ONLY `chk_kmk_634_min_15_nights` and `chk_folio_entry_direction`.
- **Coupled Test Brittle Count:** **`tests/e2e_playwright_and_db_verification.test.ts:200, 302`** hardcodes `expect([751, 752, 754]).toContain(statements.length);`!

#### Exact Drop-In Replacement (Verified Column Names From `information_schema.columns`)
Add 10 statutory & arithmetic PostgreSQL `CHECK` constraints inside `buildCanonicalConstraintsSql()` immediately after line `260` in **`packages/db/src/apply-constraints.ts`**:
```ts
  statements.push(`ALTER TABLE public.folio_window
    DROP CONSTRAINT IF EXISTS chk_folio_window_number_1_to_8,
    ADD CONSTRAINT chk_folio_window_number_1_to_8 CHECK (window_number BETWEEN 1 AND 8);`);

  statements.push(`ALTER TABLE public.folio_ledger_entry
    DROP CONSTRAINT IF EXISTS chk_folio_entry_amounts_non_negative,
    ADD CONSTRAINT chk_folio_entry_amounts_non_negative CHECK (
      net_amount_try >= 0 AND kdv_amount_try >= 0 AND konaklama_tax_amt_try >= 0 AND gross_amount_try >= 0
    );`);

  statements.push(`ALTER TABLE public.folio_ledger_entry
    DROP CONSTRAINT IF EXISTS chk_folio_entry_statutory_tax_rates,
    ADD CONSTRAINT chk_folio_entry_statutory_tax_rates CHECK (
      kdv_rate_pct IN (0, 1, 10, 20) AND konaklama_tax_rate_pct IN (0, 1, 2)
    );`);

  statements.push(`ALTER TABLE public.pos_menu_plu_item
    DROP CONSTRAINT IF EXISTS chk_pos_plu_non_negative_price_and_86,
    ADD CONSTRAINT chk_pos_plu_non_negative_price_and_86 CHECK (
      sale_price_try >= 0 AND remaining_86_portions >= 0 AND target_prep_minutes >= 0
    );`);

  statements.push(`ALTER TABLE public.rate_plan_child_age_bracket
    DROP CONSTRAINT IF EXISTS chk_child_age_0_to_215_months,
    ADD CONSTRAINT chk_child_age_0_to_215_months CHECK (
      min_completed_months >= 0 AND max_completed_months <= 215 AND min_completed_months <= max_completed_months
    );`);

  statements.push(`ALTER TABLE public.wms_depot_physical_lot
    DROP CONSTRAINT IF EXISTS chk_wms_lot_non_negative_qty_and_dates,
    ADD CONSTRAINT chk_wms_lot_non_negative_qty_and_dates CHECK (
      qty_on_hand_stock_uom >= 0 AND lot_purchase_unit_cost >= 0 AND expiry_date_skt >= received_date
    );`);

  statements.push(`ALTER TABLE public.health_tourism_exemption_dossier
    DROP CONSTRAINT IF EXISTS chk_kdvk_13l_days_in_tr_bounds,
    ADD CONSTRAINT chk_kdvk_13l_days_in_tr_bounds CHECK (days_in_tr_last_365d BETWEEN 0 AND 365);`);

  statements.push(`ALTER TABLE public.rms_daily_rate_restriction_grid
    DROP CONSTRAINT IF EXISTS chk_rms_grid_rates_and_los_valid,
    ADD CONSTRAINT chk_rms_grid_rates_and_los_valid CHECK (
      single_rate >= 0 AND double_rate >= 0 AND extra_adult_rate >= 0
      AND min_los_nights >= 1 AND max_los_nights >= min_los_nights
    );`);

  statements.push(`ALTER TABLE public.b2b_tour_operator_contract
    DROP CONSTRAINT IF EXISTS chk_b2b_contract_free_pax_positive,
    ADD CONSTRAINT chk_b2b_contract_free_pax_positive CHECK (
      (free_pax_group_ratio IS NULL OR free_pax_group_ratio >= 1)
      AND (free_driver_guide_rooms IS NULL OR free_driver_guide_rooms >= 0)
    );`);

  statements.push(`ALTER TABLE public.engineering_legionella_and_energy_log
    DROP CONSTRAINT IF EXISTS chk_eng_energy_meters_non_negative,
    ADD CONSTRAINT chk_eng_energy_meters_non_negative CHECK (
      electricity_kwh >= 0 AND geothermal_intake_m3 >= 0 AND sorted_waste_kg >= 0
    );`);
```
- **Test Update Required:** In **`tests/e2e_playwright_and_db_verification.test.ts:200, 302`**, replace `expect([751, 752, 754]).toContain(...)` with `expect(statements.length).toBeGreaterThanOrEqual(763)` and add explicit `chk_*` presence checks in **`packages/db/src/__tests__/db.test.ts`** & **`tests/db_enforcement.test.ts`**.

---

### Defect 2C — No Production Forward-Only Migration Pipeline (`scripts/rebuild-test-db.mjs`)

#### Exact File & Verbatim Broken Code
- **`scripts/rebuild-test-db.mjs:58-66`** throws `SAFETY VIOLATION` on any non-`panoptesh_test` DB, and **`package.json`** / **`packages/db/package.json`** has zero non-destructive forward migration script.

#### Exact Drop-In Addition
1. Preserve `verifyCurrentDatabase('panoptesh_test')` inside `scripts/rebuild-test-db.mjs` so destructive test-DB rebuilds stay safe AND keep `tests/e2e_playwright_and_db_verification.test.ts:281-285` passing.
2. Add **`scripts/migrate-prod-db.mjs`** + `"db:migrate": "node scripts/migrate-prod-db.mjs"` in root `package.json`:
   - Reads `DATABASE_URL` via `PostgresPoolSqlDriver` (`pg.Pool`, NOT `execFileSync('psql')`), **rejects** `panoptesh_test` accidental mixups only when `--prod-only` flag is passed, otherwise works idempotently on staging/prod/test.
   - Creates `public.panoptesh_schema_migrations (migration_id TEXT PRIMARY KEY, sha256 TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`.
   - Applies non-destructive `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` / idempotent `buildCanonicalConstraintsSql()` statements inside a transaction, recording SHA-256 checksums without ever issuing `DROP TABLE`.

---

### Defect 2D — `100` of `154` `public` Domain Tables Empty (`0` Rows in `panoptesh_test`)

#### Verified Empty Tables Inventory (`psql` Direct Audit)
All **`100` empty `public.*` tables** grouped by owning domain/router (zero rows persisted during seeder or live operations):
- **Core Governance, Security & Exports (10):** `admin_policy_toggles`, `ai_action_proposal`, `ai_recommendation`, `durable_saga_state`, `entity_collaboration_mention`, `external_ingest_source_config`, `maker_checker_delegation_rule`, `metric_definition`, `metric_definition_version`, `structural_export_audit_log`.
- **RMS, CRS, B2B & Channels (16):** `agency_ota_statement_recon`, `b2b_allotment_daily_block`, `b2b_contract_eb_tier`, `b2b_contract_spo_offer`, `b2b_eb_advance_cash_pool`, `channel_manager_connection`, `channel_sku_mapping`, `commercial_margin_variance_snapshot`, `corporate_rate_agreement`, `package_allowance_ledger`, `package_allowance_split_line`, `pay_by_link_intent`, `rate_plan_child_age_bracket`, `rms_daily_rate_restriction_grid`, `rms_demand_calendar_day`, `rms_pace_forecast_snapshot`.
- **Front Office, Locking, Routing, Profiles, Finance (16):** `bank_pos_valor_settlement`, `credential_media_pass`, `fiscal_series_registry`, `folio_routing_rule`, `gift_card_stored_value_voucher`, `household_guardian_link`, `income_audit_exception_task`, `lock_off_dag_edge`, `master_reason_code`, `outbound_iys_message_dispatch_log`, `profile_allergy_flag`, `profile_identity_document_history`, `registered_shift_terminal`, `statutory_tax_rate_schedule`, `to_voucher_price_check_queue`, `unit_inventory_day_lock`.
- **MICE / Events (2):** `beo_redline_revision_alert`, `mice_space_dag_edge`.
- **Guest Experience, HK, Bell/Valet, Security, HR (20):** `activity_risk_waiver_log`, `bell_luggage_custody_tag`, `guest_concierge_request`, `hk_demirbas_and_loan_custody`, `hr_isg_safety_certificate`, `hr_leave_accrual_and_request`, `hr_lojman_bed_assignment`, `hr_variable_earning_export_line`, `infirmary_and_muster_log`, `laundry_batch_and_valet_order`, `lost_and_found_item`, `main_gate_access_log`, `master_key_custody_audit`, `quality_dof_capa_case`, `safe_deposit_box_custody`, `security_incident_and_patrol_log`, `shift_handover_logbook`, `transport_manifest_passenger`, `transport_shuttle_manifest`, `valet_vehicle_custody`.
- **Spa, Medical & Recreation (11):** `ftr_clinical_cure_session`, `gender_zone_transition_log`, `geothermal_refill_slot_token`, `medical_insurance_gop_guarantee`, `recreation_rental_and_cabana_booking`, `spa_booking_equipment_lock`, `spa_booking_therapist_lock`, `spa_local_membership_contract`, `spa_locker_towel_custody`, `spa_service_menu_item`, `spa_therapist_roster`.
- **F&B, POS, WMS & Procurement (14):** `bar_shift_bottle_count`, `buffet_pan_replenishment_log`, `butchery_carcass_breakdown`, `culinary_recipe_bom_header`, `culinary_recipe_bom_line`, `haccp_witness_sample_72h`, `pos_dining_table`, `restaurant_table_reservation`, `stewarding_oe_breakage_log`, `wms_blind_receiving_slip`, `wms_requisition_header`, `wms_rfq_bid_comparison`, `wms_stock_movement_ledger`, `wms_three_way_match_voucher`.
- **Timeshare / Devremülk & Engineering/Retail (11):** `rental_pool_consignment_payout`, `retail_tenant_lease_contract`, `ts_annual_usage_election`, `ts_club_points_ledger`, `ts_election_stay_allocation`, `ts_opc_lead_tour`, `ts_qa_and_commission_ledger`, `ts_sales_rep_rotation_wheel`, `ts_tapu_transfer_dossier`, `ts_period_calendar_master`, `utility_sub_meter_reading`.

---

## Spot 3: Live Relational DB Querying & Persistence Architecture
*(Scope: `packages/db/src/pg-pool-driver.ts`, `packages/db/src/live-postgres-write-through-adapter.ts`, `packages/db/src/live-report-sql-hydrator.ts`, `packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts`, `apps/edge-api-server/*`)*

### Defect 3A — Synchronous `execFileSync('psql', ...)` CLI Forking (`live-postgres-write-through-adapter.ts`)

#### Exact File & Verbatim Broken Code
- **`packages/db/src/live-postgres-write-through-adapter.ts:307-362`** (`private executePsql(sql: string)`) and call sites at **`:402, 440, 3393, 3420, 3485, 3895, 4014, 4058, 4120, 4173`**:
```ts
private executePsql(sql: string): string {
  ...
  return execFileSync(this.psqlBin, ['-h', this.host, '-p', this.port, '-d', this.database, '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1'], { input: sql, ... }).trim();
}
```
Notice SQL string interpolation (`'${safeTenantId}'`, `${sqlStatement}`) alongside OS child-process spawning on every DB read/write!

#### Exact Drop-In Replacement
1. **DELETE** `executePsql`, `resolvePostgresPsqlBinary()`, and `import { execFileSync } from 'node:child_process'` from **`packages/db/src/live-postgres-write-through-adapter.ts`**.
2. Inject `PostgresPoolSqlDriver` (`getSharedPostgresPoolDriver(...)`) as `this.poolDriver` in the constructor, using **strictly parameterized SQL queries (`$1, $2, ...`) inside `this.poolDriver.withTenantTransaction(tenantUuid, ...)`**:
   - Convert `verifyLivePostgresConnection()` -> `async verifyLivePostgresConnectionAsync()` (`query('SELECT current_database(), version(), (SELECT count(*) FROM information_schema.tables WHERE table_schema = $1 AND table_type = $2)', ['public', 'BASE TABLE'])`).
   - Convert `persistTenantSnapshotToPostgres` -> delegate/remove sync wrapper so ALL callers call `await adapter.persistTenantSnapshotToPostgresAsync(envelope)` using `executeSqlViaPoolAsync` (`368-396`) wrapped in `BEGIN; SELECT set_config('app.current_tenant_id', $1, true); ... COMMIT;` (never bare `poolDriver.query(sql)` without RLS context!).
   - Convert `queryRelationalTableCountsFromPostgres` (`3414`), `loadTenantSnapshotFromPostgres` (`3478`), `queryRelationalReservationsInPostgres` (`4027`), `queryRuntimeJournalFromPostgres` (`4112`), and `clearTenantRuntimeStateInPostgres` (`4169`) into async parameterized methods (`*Async`) on `this.poolDriver.withTenantTransaction(...)` using JSONB column returns directly from `pg` (no `base64(convert_to(...))` `psql` stdout scraping!).
   - Delete `executeDirectRelationalUpdateSql(tenantId, rawSql)` (`4007`) — replace raw SQL injection surface with typed parameterized methods (`updateRelationalReservationGuestAsync(tenantId, reservationId, guestName)`).
3. **Call Sites & Tests to Update:**
   - **`apps/edge-api-server/src/http-rpc-gateway.ts:3256`**: change `this.pgWriteThrough.verifyLivePostgresConnection()` inside `handleHealthz` / `handlePersistenceRoute` to `await this.pgWriteThrough.verifyLivePostgresConnectionAsync()`, and search every `.persistTenantSnapshotToPostgres(` / `.loadTenantSnapshotFromPostgres(` across `apps/edge-api-server/src/http-rpc-gateway.ts` to call the `*Async` pool methods!
   - **`packages/db/src/__tests__/live-postgres-write-through-adapter.test.ts:192, 277`**: convert sync `persistTenantSnapshotToPostgres` / `executeDirectRelationalUpdateSql` assertions to `await ...Async(...)`.
   - **`tests/e2e_4_app_cluster_playwright.test.ts:1212, 1290-1305`**: replace `executeDirectRelationalUpdateSql` raw SQL test call with `await pgAdapter.updateRelationalReservationGuestAsync(...)` and `await pgAdapter.persistTenantSnapshotToPostgresAsync(...)`.

---

### Defect 3B — `EdgeHttpRpcGateway.handleReport` Never Calls `LiveReportSqlHydrator` & Fabricates Synthetic KPIs

#### Exact File & Verbatim Broken Code
- **`apps/edge-api-server/src/http-rpc-gateway.ts:8528-8744`**:
  - Line `8535-8724` reads ONLY volatile `getStatefulResortDatabase(tenantId)` / `getRouterStateSynchronizer(tenantId)` and fabricates:
```ts
    // Lines 8660-8664:
    const baseOpexMoney = totalNetRevenueMoney.multiply(new Decimal('0.20'));
    const undistributedOpexMoney = purchaseCostMoney.isZero()
      ? baseOpexMoney
      : baseOpexMoney.add(purchaseCostMoney);
    const departmentalProfitMoney = totalNetRevenueMoney.multiply(new Decimal('0.60'));
...
    // Lines 8721-8723:
      electricityKwh: utilityRoomsBasis * 10,
      waterLiters: utilityRoomsBasis * 200,
      geothermalMwh: Number((utilityRoomsBasis * 0.05).toFixed(2)),
```
  - **Meanwhile `packages/db/src/live-report-sql-hydrator.ts:236-238, 269` ITSELF still has two leftover approximations:** `deptProfitStr = totalNetDec.times(0.60)`, `undistribExpStr = totalNetDec.times(0.20)`, and `waterLiters: soldNights * 200`!

#### Exact Drop-In Replacement
1. **Fix `packages/db/src/live-report-sql-hydrator.ts:103-282`** to query REAL ledger accounts & metered utilities (zero hardcoded multipliers):
   - In `folioRes` query (`103-120`): aggregate real revenue (`is_revenue = TRUE`), real departmental expenses (`is_operating_expense = TRUE AND usali_schedule_code LIKE 'SCH-%-EXP'`), real undistributed expenses (`is_operating_expense = TRUE AND usali_schedule_code IN ('SCH-ADMIN', 'SCH-IT', 'SCH-SALES', 'SCH-POMEC', 'SCH-UTILITIES')`), real debit (`FILTER (WHERE entry_direction = 'D')`), and real credit (`FILTER (WHERE entry_direction = 'C')`)!
   - Compute `departmentalProfit = totalNetRev - deptExp` (not `* 0.60`!) and `undistributedOpex = undistributedExp` (not `* 0.20`!).
   - In `engRes` (`196-204`), join/query `public.utility_sub_meter_reading` (`water_liters` / `m3`) for `waterLiters` rather than `soldNights * 200`!
   - Add parallel SQL queries in `LiveReportSqlHydrator.hydrate(...)` for `historicalDailyRows` (`folio_ledger_entry` + `night_audit_run_log` grouped by `business_date` over trailing 30d), `budget` & `stly` (`night_audit_run_log` for `businessDate - INTERVAL '1 year'` & `metric_definition` / `rms_demand_calendar_day`), `forecastHorizonRows` (`rms_pace_forecast_snapshot`), `segmentMixRows` (`reservation_master` grouped by segment), and `auditTrailRows` (`audit_trail_events` ordered `DESC LIMIT 100`).
2. **Replace `apps/edge-api-server/src/http-rpc-gateway.ts:8535-8744`** inside `handleReport`:
```ts
    const effectiveTenantId = tenantId;
    const targetBizDate =
      businessDate ?? getRouterStateSynchronizer(effectiveTenantId).state.businessDate ?? new Date().toISOString().slice(0, 10);
    const tenantUuid = toDeterministicUuid('tenant', effectiveTenantId);
    const sqlSnapshot = await hydrateLiveReportDataSource(
      getSharedPostgresPoolDriver(),
      tenantUuid,
      targetBizDate,
    );
    const callerLiveState =
      bodyFilter.liveState && typeof bodyFilter.liveState === 'object'
        ? (bodyFilter.liveState as Partial<LiveResortReportDataSource>)
        : undefined;
    const liveState: LiveResortReportDataSource = {
      ...sqlSnapshot,
      ...(callerLiveState ?? {}),
    };
```
   - **Delete** lines `8535-8725` from `http-rpc-gateway.ts` completely (`baseOpexMoney`, `departmentalProfitMoney`, `utilityRoomsBasis * 10`, `* 200`, `* 0.05` MUST NOT EXIST).

---

### Defect 3C — `EdgeHttpRpcGateway.handleOutboxRoute` Ignores `TransactionalOutboxWorker` (`FOR UPDATE SKIP LOCKED`)

#### Exact File & Verbatim Broken Code
- **`apps/edge-api-server/src/http-rpc-gateway.ts:6204-6476`** reads/mutates `synchronizer.state.liveOutboxItems` array and auto-fabricates 7 fake baseline items (`6286-6426`) on empty queue! Never instantiates `TransactionalOutboxWorker` (`packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts:696-925`).

#### Exact Drop-In Replacement
1. Add `private readonly outboxWorker = new TransactionalOutboxWorker(getSharedPostgresPoolDriver());` on `EdgeHttpRpcGateway` (`1156`).
2. Whenever any router/workflow (`checkIn`, `checkout`, `folio`, `nightly`, `audit`) stages a statutory event, call `await this.outboxWorker.enqueueAsync(...)` which writes into `public.integration_transactional_outbox` (`idempotency_key`, `target_system`, `payload_jsonb`, `delivery_status = 'PENDING'`).
3. Replace `/outbox/status` (`6235-6247`) to `SELECT` real rows from `public.integration_transactional_outbox` via `getSharedPostgresPoolDriver().withTenantTransaction(...)`.
4. Replace `/outbox/dispatch-pending` & `dispatch-all` (`6249-6476`):
   - **DELETE** the fake baseline auto-seeding block (`lines 6281-6426`) so an empty outbox dispatches 0 items instead of inventing fake events.
   - Delegate batch selection & concurrency locking directly to `await this.outboxWorker.processBatchAsync(async (env) => { /* dispatch env.topic to KBS / GIB / Logo / SanTSG / UETDS / IYS / KamuSM */ }, { tenantId: effectiveTenantId, limit: 100 })`, guaranteeing `FOR UPDATE SKIP LOCKED`, exponential backoff retries, and `DEAD_LETTER_QUEUE` transitions persisted in PostgreSQL!
   - Expose `/outbox/replay-dlq` calling `await this.outboxWorker.replayFromDlqAsync(...)`.

---

### Defect 3D — `GodViewFlightRecorder` & `100` Empty Tables & Volatile Sub-App Stores

#### Exact Files & Required Fixes
1. **`apps/edge-api-server/src/godview/godview-flight-recorder.ts:1-684`:** Add `recordSnapshotToPostgresAsync(poolDriver, snapshot)` & `replayMinuteFromPostgresAsync(poolDriver, tenantId, targetIso)` reading/writing `panoptesh_runtime.fact_godview_state_1m` + refreshing `panoptesh_runtime.mv_godview_property_15m_rollup`, and persist `COLLABORATION_MENTION` -> `public.entity_collaboration_mention`, `WORK_ORDER_DISPATCH` -> `public.cmms_engineering_work_order`, `FORMAL_DOF_CAPA` -> `public.quality_dof_capa_case` inside `executeGodViewEntityAction` (`606-684`).
2. **`packages/db/src/live-postgres-write-through-adapter.ts` + `packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts`:**
   - Extend transactional PostgreSQL persistence methods across **all remaining `100` empty `public.*` domain tables** (see Defect 2D grouping) so Narven campus seeder (`seed-narven-resort`) + all 31 domain routers persist directly to their canonical `public.*` tables instead of skipping 64.9% of the schema.
3. **Trial Balance Database Proof (`apps/edge-api-server/src/http-rpc-gateway.ts:8150-8205` & `domain-router-handlers.ts:1185-1285`):**
   - Replace the tautological debit/credit additions with a direct PostgreSQL query over `public.folio_ledger_entry`:
```sql
SELECT
  COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'D'), 0)::numeric(18,2)::text AS total_debits,
  COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'C'), 0)::numeric(18,2)::text AS total_credits
FROM public.folio_ledger_entry
WHERE tenant_id = $1::uuid AND business_date = $2::date;
```
   - Compute `varianceMoney = Money.from(total_debits, 'TRY').subtract(Money.from(total_credits, 'TRY'))`. **Fail Night Audit Rollover with HTTP `409 TRIAL_BALANCE_IMBALANCE`** whenever `varianceMoney.toKurus() !== 0n` (and remove fallback `Money.from('37216.00', 'TRY')` at `http-rpc-gateway.ts:8188`).

---

## Mandatory Destructive-Grep & Call-Site Verification Gates (Part 1: Global & Spots 1–3)

Every gate below **MUST** exit `0` cleanly after remediation:

```bash
# 1. Zero non-statutory kvRateOverride('0.02') shortcuts left in production src/
! grep -rnE "kvRateOverride:.*['\"]0\.02['\"]" packages/*/src/ apps/*/src/ --exclude-dir=__tests__

# 2. Zero fake sampleMetricData / '42.50' / 'TCKN 10000000146' / unbacked 84.0 copilot telemetry defaults in prod
! grep -rnE "sampleValueDecimal|TCKN 10000000146|buildClickHouseGodViewDdl" packages/*/src/ apps/*/src/ --exclude-dir=__tests__

# 3. Zero synchronous CLI psql process spawning or execFileSync in @panoptesh/db runtime
! grep -rnE "executePsql|execFileSync" packages/db/src/ --exclude-dir=__tests__

# 4. Zero synthetic report ratio/utility multipliers or hardcoded 1,850,000 / 7,111,210 constants
! grep -rnE "utilityRoomsBasis \*|totalNetRevenueMoney\.multiply\(new Decimal\('0\.(20|60)'\)\)|Money\.from\('37216\.00'|7111210\.00" packages/*/src/ apps/*/src/ --exclude-dir=__tests__

# 5. Confirm real DB hydrator, PG outbox worker (SKIP LOCKED), and copilot DB wiring have > 0 live call sites in apps/
test "$(grep -rn "hydrateLiveReportDataSource" apps/*/src/ --exclude-dir=__tests__ | wc -l)" -gt 0
test "$(grep -rn "processBatchAsync" apps/*/src/ --exclude-dir=__tests__ | wc -l)" -gt 0
test "$(grep -rn "invokeRegisteredCopilotTool" apps/*/src/ --exclude-dir=__tests__ | wc -l)" -gt 0
test "$(grep -rn "PostgresPoolSqlDriver" apps/*/src/ --exclude-dir=__tests__ | wc -l)" -gt 0

# 6. PostgreSQL panoptesh_test schema + empty-table + Trial Balance gate (after rebuild + full cluster seed)
psql -d panoptesh_test -v ON_ERROR_STOP=1 -c "
DO \$\$
DECLARE
  v_chk_cnt int;
  v_empty_cnt int;
BEGIN
  SELECT count(*) INTO v_chk_cnt FROM pg_constraint WHERE contype = 'c' AND connamespace = 'public'::regnamespace;
  IF v_chk_cnt < 12 THEN
    RAISE EXCEPTION 'Expected >= 12 public CHECK constraints, got %', v_chk_cnt;
  END IF;

  SELECT count(*) INTO v_empty_cnt FROM pg_tables t
  WHERE t.schemaname = 'public'
    AND (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) AS cnt FROM public.%I', t.tablename), false, true, '')))[1]::text::int = 0;
  IF v_empty_cnt > 0 THEN
    RAISE EXCEPTION 'Found % empty public tables in panoptesh_test (must be 0 after domain seed + suite)', v_empty_cnt;
  END IF;
END \$\$;
"
```
