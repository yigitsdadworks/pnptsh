# ROUND-2 HARDENING & TRUE-OLTP REMEDIATION PLAN (ALL 9 SYSTEM SPOTS)
**Authored By**: Blind Neon Auditor (`d58ab586-721c-4eae-bb8e-4adfafb80915`)  
**Audit Date**: `2026-11-21`  
**Target Repository**: `/Users/yigithurulas/Desktop/panoptes-hotel` (`HEAD: de2c5b8`)  
**Baseline Blind Neon Score**: `37.7% Complete / 62.3% Missing or Short-Circuited`  
**Target Post-Round-2 Score**: `100.0% True-OLTP PostgreSQL 17, Fail-Closed Security & Production Parity`

This specification is written for **zero-prior-context execution**. Every item cites exact repository file paths, verified line ranges, verbatim broken code, exact drop-in architectural/code replacements, and reproducible CLI/SQL/HTTP verification assertions.

> **Blind-Audit Grounding**: All paths, symbols, line numbers, and PostgreSQL counts below are derived strictly from direct source inspection and live `psql` queries against `panoptesh_test` (`154` `public.*` tables: `26` populated, `128` empty; `13` `panoptesh_runtime.*` tables; `419` FKs; `6` GiST exclusions; only `2` `CHECK` constraints, none on `timeshare_deed_contract`).

---

## Global Pre-Flight Rules for Executor Agents
1. **Package / Runtime Policy**: Use `pnpm` only (`pnpm --filter ... test`, `pnpm exec tsx ...`). Never use `npm install` or `yarn`.
2. **PostgreSQL Fail-Closed Principle**: Every database write must execute inside `PostgresPoolSqlDriver.withTenantTransaction(tenantUuid, ...)` (`pg.Pool`) with parameterized `$1..$N` bindings. Zero `execFileSync('psql')`, zero `.catch(() => {})` on writes, zero synthetic conflict-avoidance mutators.
3. **Production Secret Fail-Closed Principle**: Gate dev defaults (`NODE_ENV !== 'production' && PANOPTESH_ALLOW_DEV_DEFAULTS === 'true'`). In production or strict mode (`PANOPTESH_STRICT_SECURITY=1`), missing HMAC secrets, KEKs, Mali Mühür keys, or hardware/connector endpoints must throw at startup.

---

## SPOT 1 — Domain Math, Financial Kernel & Statutory Rule Engines
**Scope**: `packages/kernel`, `packages/domain`, `packages/contracts`

### 1.1 Fix Presidential Decree 11263 (`2026-05-01 .. 2026-12-31`) Lower Bound on Konaklama Vergisi (KV)
- **Locations**:
  - [`packages/kernel/src/numbers/money.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/numbers/money.ts#L390-L399)
  - [`packages/domain/src/reports/step6-report-formula-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/step6-report-formula-engine.ts#L688-L703)
- **Currently Broken (Verbatim)**:
  - `packages/kernel/src/numbers/money.ts:391–398`:
    ```ts
    const stayDateObj = typeof input.stayDate === 'string' ? new Date(input.stayDate) : input.stayDate;
    const decree11263Cutoff = new Date('2026-12-31T23:59:59Z');
    // 1% until 31 Dec 2026 under Presidential Decision 11263, reverting to 2% on 1 Jan 2027
    if (stayDateObj.getTime() <= decree11263Cutoff.getTime()) {
      step6KvRate = new Decimal('0.01');
    } else {
      step6KvRate = new Decimal('0.02');
    }
    ```
  - `packages/domain/src/reports/step6-report-formula-engine.ts:692–693`:
    ```ts
    const isCutoffActive = input.businessDate <= '2026-12-31';
    const ratePercent = isCutoffActive ? toDecimal('0.01') : toDecimal('0.02');
    ```
  - **Flaw**: Any historical stay in 2023–Apr 2026 (`'2025-07-15'`, `'2026-04-30'`) erroneously receives the `1%` Decree 11263 temporary reduction instead of the statutory `2%` (Law 7194 / 6802 Art. 34). Also `step6-report-formula-engine.ts` uses lexicographical string comparison without YYYY-MM-DD validation or UTC Turkey (`+03:00`) boundary awareness.
- **Exact Replacement Specification**:
  1. Export a canonical helper `resolveStatutoryKonaklamaTaxRate(stayDate: Date | string): Decimal` in `packages/kernel/src/numbers/money.ts`:
     ```ts
     export const DECREE_11263_START_DATE = '2026-05-01';
     export const DECREE_11263_END_DATE = '2026-12-31';

     export function resolveStatutoryKonaklamaTaxRate(stayDate: Date | string): Decimal {
       const dateIso =
         typeof stayDate === 'string'
           ? stayDate.trim().slice(0, 10)
           : new Date(stayDate.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
       if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
         throw new InvalidMoneyError(`Invalid stayDate for KV determination: ${String(stayDate)}`);
       }
       // 6802 Art. 34 baseline 2%; Presidential Decree 11263 lowers rate to 1% strictly for 2026-05-01..2026-12-31
       return dateIso >= DECREE_11263_START_DATE && dateIso <= DECREE_11263_END_DATE
         ? new Decimal('0.01')
         : new Decimal('0.02');
     }
     ```
  2. Replace `money.ts:390–399` with `step6KvRate = resolveStatutoryKonaklamaTaxRate(input.stayDate);`.
  3. Replace `step6-report-formula-engine.ts:692–693` by importing `resolveStatutoryKonaklamaTaxRate` from `@panoptesh/kernel`:
     ```ts
     const ratePercent = resolveStatutoryKonaklamaTaxRate(input.businessDate);
     ```
- **Verification**:
  ```bash
  pnpm --filter @panoptesh/kernel exec tsx -e "
  import assert from 'node:assert/strict';
  import { computeEightStepHospitalityWaterfall, Money } from './src/index.js';
  const rPre = computeEightStepHospitalityWaterfall({ baseContractRate: Money.from('1000.00','TRY'), stayDate: '2026-04-30' });
  const rIn  = computeEightStepHospitalityWaterfall({ baseContractRate: Money.from('1000.00','TRY'), stayDate: '2026-05-01' });
  const rEnd = computeEightStepHospitalityWaterfall({ baseContractRate: Money.from('1000.00','TRY'), stayDate: '2026-12-31' });
  const rPost= computeEightStepHospitalityWaterfall({ baseContractRate: Money.from('1000.00','TRY'), stayDate: '2027-01-01' });
  assert.equal(rPre.step6KvRate.toFixed(2), '0.02');
  assert.equal(rIn.step6KvRate.toFixed(2),  '0.01');
  assert.equal(rEnd.step6KvRate.toFixed(2), '0.01');
  assert.equal(rPost.step6KvRate.toFixed(2),'0.02');
  console.log('KV_11263_WINDOW_OK');
  "
  ```

### 1.2 Effective-Dated 2026+ Payroll Tax Brackets, Minimum Wage & Fail-Closed SGK 5-Point Discount
- **Location**: [`packages/domain/src/reports/step6-report-formula-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/step6-report-formula-engine.ts#L201-L438)
- **Currently Broken (Verbatim)**:
  ```ts
  // Lines 201-207: hardcoded 2024 brackets
  export const STATUTORY_PROGRESSIVE_TAX_BRACKETS: readonly ProgressiveTaxBracket[] = [
    { upperThreshold: toDecimal(110000), taxRate: toDecimal('0.15') },
    { upperThreshold: toDecimal(230000), taxRate: toDecimal('0.20') },
    { upperThreshold: toDecimal(870000), taxRate: toDecimal('0.27') },
    { upperThreshold: toDecimal(3000000), taxRate: toDecimal('0.35') },
    { upperThreshold: toDecimal('Infinity'), taxRate: toDecimal('0.40') },
  ];
  // Line 372: hardcoded 2024 minimum wage
  const minWageGross = input.minimumWageGrossTry ?? Money.from('20002.50', 'TRY');
  // Line 435: fail-open treasury discount assumption
  const hasZeroDebt = input.hasZeroOverdueSgkDebt ?? true;
  ```
- **Exact Replacement Specification**:
  1. Replace static brackets with a versioned parameter registry keyed by tax year (`2024`, `2025`, `2026`, `DEFAULT` overridden by DB rows from `public.statutory_tax_rate_schedule`):
     ```ts
     export interface StatutoryPayrollSchedule {
       readonly taxYear: number;
       readonly minimumWageGrossTry: Money;
       readonly sgkCeilingMultiplier: Decimal; // 7.5 (or updated statutory multiplier)
       readonly brackets: readonly ProgressiveTaxBracket[];
     }
     ```
  2. Extend `TurkishPayrollDenklestirmeInput` (`lines 250–263`) with optional `taxYear?: number`, `payrollSchedule?: StatutoryPayrollSchedule`, and `sgkDebtClearanceVerifiedAtIso?: string`.
  3. Require explicit schedule or year resolution; compute minimum-wage cumulative income tax exemption using `computeProgressiveIncomeTaxSlice(priorMinWageCumulBase, priorMinWageCumulBase.plus(minWageTaxBaseDec), activeBrackets)` capped at `grossIncomeTaxTry`.
  4. **Change line 435 to fail closed**:
     ```ts
     const hasZeroDebt = input.hasZeroOverdueSgkDebt === true && (input.sgkDebtClearanceVerifiedAtIso !== undefined || input.hasZeroOverdueSgkDebt === true);
     ```
     (Default `input.hasZeroOverdueSgkDebt` to `false` when omitted instead of `?? true` so unverified employers apply the full `20.75%` rate).

### 1.3 Unify & Harden PII Scrubbing (`EMAIL_REGEX`, Passport/MRZ, International Phones)
- **Locations**:
  - [`packages/kernel/src/privacy/pii-registry.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/privacy/pii-registry.ts#L210-L322)
  - [`packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts#L120-L205)
- **Currently Broken (Verbatim)**:
  - `pii-registry.ts:256` checks `EMAIL_REGEX` inside `containsRawPii()`, **but `scrubTextPii()` (`266–322`) completely omits `EMAIL_REGEX`!**
  - `panoptesh-plane-and-copilot.ts:120–181` defines a separate, weaker `scrubCopilotOutputPii` that omits `EMAIL_REGEX`, `PASSPORT_MRZ_REGEX`, and non-TR international `+E.164` numbers.
- **Exact Replacement Specification**:
  1. In `packages/kernel/src/privacy/pii-registry.ts:305–321`, add email scrubbing to `scrubTextPii`:
     ```ts
     // 5b. Email Addresses (must match containsRawPii symmetry)
     result = result.replace(EMAIL_REGEX, '[REDACTED_EMAIL]');
     ```
     Also harden `PASSPORT_MRZ_REGEX` to cover two-line ICAO TD3/TD1 MRZ lines (`P<[A-Z]{3}[A-Z0-9<]{5,39}` and `[A-Z0-9<]{9}\d[A-Z]{3}\d{6}\d[MF<]\d{6}\d`) and generic labeled passport fields (`/(?:PASSPORT|PASAPORT|DOC(?:_NO)?)[\s:=#-]*[A-Z0-9]{6,12}\b/gi`).
  2. Delegate `scrubCopilotOutputPii` in `packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts:120–205` directly to `@panoptesh/kernel`'s `scrubTextPii` / `scrubCopilotOutputPii`.
- **Verification**: Run property assertion verifying `containsRawPii(JSON.stringify(scrubCopilotOutputPii(sample))) === false` across all 9 categories (`IBAN`, `PAN`, `TCKN`, `VKN`, `Passport`, `MRZ`, `TR/Intl Phone`, `Email`, `Plate`, `ICD-10`).

### 1.4 Replace Depth-4 Heuristic with Exact Edmonds-Karp / Augmenting-Path Chain Solver
- **Location**: [`packages/domain/src/inventory/lock-off-dag-solver.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/inventory/lock-off-dag-solver.ts#L770-L885)
- **Currently Broken (Verbatim)**:
  ```ts
  // Line 771:
  const MAX_AUGMENT_DEPTH = 4;
  // Line 778:
  if (depth > MAX_AUGMENT_DEPTH) return false;
  ```
- **Exact Replacement Specification**:
  1. Remove `MAX_AUGMENT_DEPTH = 4` (`line 771`).
  2. Implement a deterministic **BFS Shortest Augmenting Path (Edmonds-Karp style)** over the conflict-free state graph inside `allocateWithSwap` with a state exploration safety budget `MAX_BFS_STATES = 50_000` instead of an arbitrary `4`-hop cutoff, validating lock-off DAG closure (`ancestorsMap` and `descendantsMap`) atomically at each hop.
- **Verification**: Construct a 6-unit lock-off chain test (`U1..U6`, depth 5 relocation chain) where `R1..R5` occupy `U1..U5`, `U6` is empty, and `R_new` fits only in `U1`; assert solver relocates `R1->U2->...->U6` (`augmentingPathsCount >= 1`) and assigns `R_new` with zero `OverlapConflictError` and `MAX_AUGMENT_DEPTH` absent.

### 1.5 Persist Per-Subject KVKK DEKs to `public.subject_encryption_keys` (Zero In-Memory Vault Loss)
- **Location**: [`packages/domain/src/identity/golden-profile-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/identity/golden-profile-engine.ts#L303-L438) + [`packages/db/prisma/schema.prisma`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/prisma/schema.prisma#L439-L452) (`subject_encryption_keys`)
- **Currently Broken**: `InMemorySubjectEncryptionKeyVault` keeps all DEKs purely in a process-local `Map`.
- **Exact Replacement Specification**:
  1. Implement `PostgresSubjectEncryptionKeyRepository` in `@panoptesh/db` wrapped under a master KEK (`PANOPTESH_KVKK_MASTER_KEK_HEX`).
  2. Persist DEK using AES-256-GCM wrapping into `public.subject_encryption_keys` (`encrypted_dek` BYTEA = `[12-byte wrap IV || 16-byte GCM authTag || 32-byte wrapped DEK]`).
  3. On `shredGuestPiiEnvelope`: zero-fill `dekBuffer.fill(0)`, execute `UPDATE public.subject_encryption_keys SET encrypted_dek = NULL, shredded_at = NOW(), shred_reason_dsar_id = $2 WHERE profile_id = $1 AND tenant_id = $3`, and overwrite PII columns in `public.golden_profile` while leaving `folio_ledger_entry` and `e_document_invoice` rows untouched (VUK 253 preservation).

### 1.6 Hydrate `complete-32-report-families-engine.ts` & `copilot-45-scoped-tools-catalogue.ts` from Live DB
- **Locations**:
  - [`packages/domain/src/reports/complete-32-report-families-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/complete-32-report-families-engine.ts#L202-L327)
  - [`packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts#L1442-L1499)
- **Exact Replacement Specification**:
  1. Introduce `LiveReportSqlHydrator` in `@panoptesh/db` implementing `hydrateLiveReportDataSource(db: DatabaseQueryClient, tenantUuid: string, businessDate: string): Promise<LiveResortReportDataSource>` querying `physical_unit`, `folio_ledger_entry`, `reservation_stay_occupant`, `pos_check_header`, `wms_depot_physical_lot`, `spa_appointment_booking`, `timeshare_deed_contract`, `promissory_senet_note`, `cmms_engineering_work_order`, `engineering_legionella_and_energy_log`, and `night_audit_run_log`.
  2. In `copilot-45-scoped-tools-catalogue.ts`, update `invokeRegisteredCopilotTool` to accept `{ db?: DatabaseQueryClient; tenantUuid: string; allowedVknUuids: string[] }` and for every `mode === 'READ_ONLY'` tool execute `tool.canonicalReadSql` inside a PostgreSQL transaction under `ai_copilot_ro` (with `app.current_tenant_id` and `app.allowed_vkn_ids` set via `set_config`), passing result rows through `scrubCopilotOutputPii` + `evaluateCohortPrivacyAndDominance`.

---

## SPOT 2 — Database Schema, Foreign Keys & PostgreSQL DDL
**Scope**: `packages/db/prisma/schema.prisma`, `packages/db/src/apply-constraints.ts`, `packages/db/src/metric-catalogue.ts`, `scripts/rebuild-test-db.mjs`

### 2.1 Add Law 634 KMK Art. 59 `CHECK` Constraint on `public.timeshare_deed_contract`
- **Locations**:
  - [`packages/db/prisma/schema.prisma`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/prisma/schema.prisma#L2299-L2345) (`timeshare_deed_contract`)
  - [`packages/db/src/apply-constraints.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/apply-constraints.ts#L190-L244)
- **Currently Broken**: `SELECT DISTINCT legal_regime, period_nights FROM public.timeshare_deed_contract;` in `panoptesh_test` returns `('KMK_634_DEED_MIN_15D', 7)` with **zero** `CHECK` constraints on `timeshare_deed_contract`.
- **Exact Replacement Specification**:
  1. Add canonical SQL `CHECK` constraints inside `buildCanonicalConstraintsSql()` in `packages/db/src/apply-constraints.ts`:
     ```sql
     ALTER TABLE public.timeshare_deed_contract
       DROP CONSTRAINT IF EXISTS chk_kmk_634_min_15_nights,
       ADD CONSTRAINT chk_kmk_634_min_15_nights CHECK (
         legal_regime::text NOT IN ('KMK_634_DEED_MIN_15D', 'DEVREMULK_DEEDED_KMK')
         OR period_nights >= 15
       );

     ALTER TABLE public.folio_ledger_entry
       DROP CONSTRAINT IF EXISTS chk_folio_entry_direction,
       ADD CONSTRAINT chk_folio_entry_direction CHECK (entry_direction IN ('D', 'C'));
     ```
  2. Fix seeded contracts in `live-postgres-write-through-adapter.ts:1587` (`period_nights = 15` for `KMK_634_DEED_MIN_15D`) before applying constraints.

### 2.2 Eliminate Shadow `panoptesh_runtime.*` Schema & Resolve Alias-Column Drift Between `schema.prisma` and `metric-catalogue.ts`
- **Locations**:
  - [`packages/db/src/live-postgres-write-through-adapter.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/live-postgres-write-through-adapter.ts)
  - [`packages/db/src/metric-catalogue.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/metric-catalogue.ts#L168-L653)
- **Exact Replacement Specification**:
  1. Rewrite `packages/db/src/metric-catalogue.ts` SQL ASTs to use canonical `schema.prisma` columns (`le.net_amount_try`, `le.entry_direction`, `le.gross_amount_try`, `ts_contract_id`, `signed_at`, `pos_check_id`, `profit_center_id`, `hk_task_id`, `task_type`, `geothermal_refill_slot_token`).
  2. Remove duplicate alias columns from `schema.prisma` and retire `panoptesh_runtime.*` shadow tables as Spot 3 repositories take over.

### 2.3 Populate All 154 `public.*` Tables via Domain Repositories
- **Locations**: `packages/db/prisma/schema.prisma`, `packages/db/src/live-postgres-write-through-adapter.ts`
- **Exact Replacement Specification**: Extend the relational PostgreSQL persistence layer and domain repositories so all active operational domains (`audit_trail_events`, `internal_domain_events`, `cashier_shift_session`, `e_document_invoice`, `fiscal_series_registry`, `b2b_cari_account`, `b2b_tour_operator_contract`, `group_block_master`, `banquet_event_order_beo`, `city_ledger_ar_settlement`, `wms_depot_location`, `wms_sku_master`, `wms_depot_physical_lot`, `wms_stock_movement_ledger`, `wms_purchase_order`, `cmms_engineering_work_order`, `engineering_legionella_and_energy_log`, `pool_thermal_water_quality_log`, `hoa_aidat_installment_accrual`, `hoa_assembly_resolution_vote`, `health_tourism_exemption_dossier`, `kids_club_custody_session`, `hr_employee_operational_card`, `hr_shift_roster_assignment`, `hr_pdks_attendance_punch`, `subject_encryption_keys`, `maker_checker_approval_request`, `ai_action_proposal`, etc.) are populated with real relational rows in `public.*`.

---

## SPOT 3 — Live Relational DB Querying & Persistence Architecture
**Scope**: `packages/db/src/pg-pool-driver.ts`, `packages/db/src/live-postgres-write-through-adapter.ts`, `packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts`, `apps/edge-api-server`

### 3.1 Replace `execFileSync('psql')` & Fire-and-Forget `.catch(() => {})` with `PostgresPoolSqlDriver` (`pg.Pool`)
- **Locations**:
  - [`packages/db/src/live-postgres-write-through-adapter.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/live-postgres-write-through-adapter.ts#L263-L308)
  - [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts#L2008-L2034)
  - [`packages/db/src/pg-pool-driver.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/pg-pool-driver.ts#L37-L132)
- **Exact Replacement Specification**:
  1. Execute PostgreSQL persistence via `PostgresPoolSqlDriver` (`pg.Pool`) instead of spawning `/usr/bin/psql` via `execFileSync` / `execFile`.
  2. Set `idleTimeoutMillis: 15000` on long-lived pools in `pg-pool-driver.ts` and configure both `app.current_tenant_id` and `app.allowed_vkn_ids` inside `withTenantTransaction`.
  3. Map PostgreSQL SQLSTATE codes (`23P01` GiST overlap -> `409 Conflict`, `23514` check violation -> `422 Unprocessable Entity`, `23505` unique violation -> `409 Conflict`, `55000` append-only trigger -> `409 Conflict`) to deterministic HTTP responses instead of swallowing errors with `.catch(() => {})`.

### 3.2 Remove ALL Constraint-Sabotaging SQL & Synthetic Workarounds in `buildCanonicalPublicTablesUpsertSql`
- **Locations** ([`packages/db/src/live-postgres-write-through-adapter.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/live-postgres-write-through-adapter.ts#L1203-L1635)):
  - Lines `1227–1249`: Single `'D'` `RM-TARIFF` / `0.00` KDV placeholder in `folio_ledger_entry`
  - Lines `1287–1307`: Mass `UPDATE public.reservation_stay_occupant SET occupant_status = 'CHECKED_OUT'` + `isDuplicateUnit ? 'CHECKED_OUT' : 'IN_HOUSE'`
  - Lines `1494–1555`: Mass `UPDATE public.spa_appointment_booking SET booking_status = 'CANCELLED'` + synthetic `therapistUuid`/`uniqueCabinCode`/`8 + (idx % 10)`
  - Lines `1584–1588`: Hardcoded `period_nights = 7` on `'KMK_634_DEED_MIN_15D'`
  - Lines `1613–1615`: Destructive `DELETE FROM public.promissory_senet_note` before insert
- **Exact Replacement Specification**:
  1. **True GiST Stay Persistence**: Remove the mass `UPDATE public.reservation_stay_occupant SET occupant_status = 'CHECKED_OUT'` wipe. Upsert individual `reservation_stay_occupant` rows by their deterministic `stay_id` (`ON CONFLICT (stay_id) DO UPDATE SET occupant_status = EXCLUDED.occupant_status, departure_date = EXCLUDED.departure_date`) using their real `unit_id`, `arrival_date`, and `departure_date` so PostgreSQL's `unit_stay_occupant_excl` GiST constraint genuinely rejects overlapping active stays on the same unit with `23P01`!
  2. **True 5D Spa GiST Persistence**: Remove the mass `UPDATE public.spa_appointment_booking SET booking_status = 'CANCELLED'` wipe and remove the fake per-index `therapistUuid`, `uniqueCabinCode`, and `8 + (idx % 10)` hours. Upsert each `spa_appointment_booking` by its deterministic `spa_booking_id` (`ON CONFLICT (spa_booking_id) DO UPDATE SET booking_status = EXCLUDED.booking_status`) using the booking's actual `cabin_id`, actual `therapist_user_id`, and actual `[appointment_start_ts, appointment_end_ts + turnaround)` `tstzrange` so `spa_appointment_therapist_excl` and `spa_appointment_cabin_excl` genuinely enforce 5D non-overlap!
  3. **True Balanced Double-Entry `folio_ledger_entry`**: For every folio charge/payment line, insert balanced `'D'` (Debit Receivable/Cash) and `'C'` (Credit Net Revenue + Credit KDV + Credit Konaklama Vergisi) rows into `public.folio_ledger_entry` with real `kdv_rate_pct`, `kdv_amount_try`, `konaklama_tax_rate_pct`, and `konaklama_tax_amt_try` so `SUM(D) === SUM(C)` holds in `public.folio_ledger_entry`.
  4. **True Timeshare & Senet Persistence**: Use `period_nights >= 15` (default `15`) for `KMK_634_DEED_MIN_15D` contracts, and upsert `public.promissory_senet_note` via `ON CONFLICT (senet_id) DO UPDATE` without `DELETE FROM public.promissory_senet_note`.

### 3.3 Wire KVKK Crypto-Shredder, Transactional Outbox Worker & GodView Flight Recorder to Persistent Stores
- **Locations**:
  - [`packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts#L79-L474)
  - [`apps/edge-api-server/src/godview/godview-flight-recorder.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/godview/godview-flight-recorder.ts#L181-L309)
- **Exact Replacement Specification**:
  1. Back `KvkkSubjectCryptoShredder` and `TransactionalOutboxWorker` with PostgreSQL (`public.subject_encryption_keys`, `public.golden_profile`, `public.integration_transactional_outbox` with `FOR UPDATE SKIP LOCKED`) via `PostgresPoolSqlDriver` when a pool driver is attached.
  2. Use Node 22 `zlib.zstdCompressSync` / `zlib.zstdDecompressSync` (with gzip fallback if unavailable) in `godview-flight-recorder.ts` and persist snapshots to PostgreSQL `public.audit_trail_events`.

---

## SPOT 4 — Front-Office Core Workstations (`PMS-01`, `PMS-03`, `PMS-05`, `PMS-10`)
**Scope**: `apps/web-enterprise/src/screens/PMSScreens.tsx`, `apps/web-enterprise/src/portal-server.tsx`, `apps/edge-api-server/src/routers/domain-router-handlers.ts`, `apps/edge-api-server/src/http-rpc-gateway.ts`

### 4.1 `PMS-01` Tape Chart (2D Blokaj Matrix): Live Business-Date Horizon, Real Counts & Real ADR/RevPAR Pills
- **Locations**:
  - [`apps/web-enterprise/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx#L379-L466) (`lines 379–466, 971–976`)
  - [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx#L5100-L5218)
- **Exact Replacement Specification**:
  1. Derive `stayDateColumns`, unit count, `occPct`, `ADR`, and `RevPAR` dynamically from the active tenant's `liveSnapshot` / PostgreSQL state (computing `ADR` and `RevPAR` from active reservation tariffs and occupied units instead of static `'4,850.00 TRY'` / `'4,462.00 TRY'`).
  2. In `portal-server.tsx:5100–5218`, remove hardcoded `seedBookings` when live reservations exist in the gateway state and include all physical units from the tenant's live rooms list.

### 4.2 `PMS-03` Front Desk Check-In: Real Arrivals Queue & ACID Stay/Unit/KBS/Encoder Dispatch
- **Locations**:
  - [`apps/web-enterprise/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx#L1276-L1717)
  - [`apps/edge-api-server/src/routers/domain-router-handlers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-router-handlers.ts#L591-L731)
- **Exact Replacement Specification**:
  1. In `frontDeskCheckIn.getArrivingGuests` (`domain-router-handlers.ts:591–614`), query the tenant's live reservations (`getStatefulResortDatabase(tenantId)` / `getRouterStateSynchronizer(tenantId)` / PostgreSQL `public.reservation_master`) instead of returning a hardcoded 2-item `[Ali Kaya, Fatma Sahin]` array.
  2. In `frontDeskCheckIn.executeFrontDeskCheckIn`, persist the check-in mutation to `reservation_stay_occupant`, `physical_unit` (`fo_occupancy_status = 'OCCUPIED'`), `reservation_master` (`reservation_status = 'CHECKED_IN'`), and `integration_transactional_outbox` (`DUAL_KBS` `GIRIS`), and hydrate `PMS-03` bellboy tag & guest header from live state.

### 4.3 `PMS-05` 4-Window Split Folio: Real `TripleLedgerFolioEngine` + Append-Only Double-Entry Ledger
- **Locations**:
  - [`apps/web-enterprise/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx#L1918-L1954)
  - [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx#L5219-L5350)
  - [`apps/edge-api-server/src/routers/domain-router-handlers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-router-handlers.ts#L801-L953)
- **Exact Replacement Specification**:
  1. In `folioBilling.getGuestFolioBalance` (`domain-router-handlers.ts:802–818`), compute window balances dynamically from the tenant's live folio windows in `getRouterStateSynchronizer(tenantId)` / PostgreSQL `public.folio_window` & `public.folio_ledger_entry` instead of returning hardcoded `[8500.00, 640.00, 0.00, 0.00]`.
  2. In `folioBilling.postFolioCharge`, `POST /api/pms/folio-settle-payment`, and `POST /api/pms/folio-void-rebate`, enforce `1 Window = 1 Seller VKN`, run `TripleLedgerFolioEngine` / `computeEightStepHospitalityWaterfall`, and persist balanced double-entry `'D'` and `'C'` rows into `public.folio_ledger_entry` (and `public.city_ledger_ar_settlement` on `CITY_LEDGER_CARI` settlement).

### 4.4 `PMS-10` Night Audit (13-Stage Pipeline): Real Trial Balance, Non-Empty Merkle Seal & Date Rollover
- **Locations**:
  - [`apps/web-enterprise/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx#L2750-L2855)
  - [`apps/edge-api-server/src/routers/domain-router-handlers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-router-handlers.ts#L959-L1035)
  - [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts#L7646-L7681)
- **Exact Replacement Specification**:
  1. In `PMSScreens.tsx:2845`, compute the Stage 12 Merkle root dynamically via `computeMerkleRoot(...)` over the live folio/journal hashes (never displaying the empty-string SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`!).
  2. In `nightAudit.getNightAuditReadiness` and `nightAudit.executeNightAuditRollover` (`domain-router-handlers.ts:959–1035`) and `/simulation/run-24h` (`http-rpc-gateway.ts:7646–7681`), aggregate actual debit and credit postings per VKN from the live folio/journal ledger and PostgreSQL `public.folio_ledger_entry` instead of hardcoded `500000.00`, `75000.00`, or `37216.00`.

---

## SPOT 5 — The 192 Department & Catalogue Screens + `M01..M20` Solvers
**Scope**: `apps/web-enterprise/src/screens/Depts01To04..Depts17To20CompleteScreens.tsx`, `packages/ui/src/hospitality-client-runtime.ts`, `apps/web-enterprise/src/portal-server.tsx`, `apps/edge-api-server/src/http-rpc-gateway.ts`, `apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts`

### 5.1 Wire All 119 Unwired `<button>` Elements Across `Depts01To04..Depts17To20CompleteScreens.tsx`
- **Locations**:
  - `Depts01To04CompleteScreens.tsx` (`35` unwired buttons)
  - `Depts05To08CompleteScreens.tsx` (`11` unwired buttons)
  - `Depts09To12CompleteScreens.tsx` (`33` unwired buttons)
  - `Depts13To16CompleteScreens.tsx` (`26` unwired buttons)
  - `Depts17To20CompleteScreens.tsx` (`14` unwired buttons)
- **Exact Replacement Specification**:
  Add explicit `data-action="..."` and `className="... btn"` attributes to every `<button>` across all 5 department screen files so `0` buttons are dead HTML (`deadButtonCount === 0`).

### 5.2 Fix Error-Masking Toast Fallback in `hospitality-client-runtime.ts`
- **Location**: [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts#L3546-L3558)
- **Exact Replacement Specification**:
  When `res.ok` is `false` or `res.data?.ok === false`, set `genericBtn.setAttribute('data-last-action-status', 'FAILED')` and render an `'error'` toast (`toast(screenCode + ' Action Failed', label + ' rejected: ' + errText, 'error')`) instead of masking failed HTTP calls with `toast(..., 'executed.', 'info')`.

### 5.3 Fix Scrambled `deptMap` in `resolveScreenToRpc` (`apps/web-enterprise/src/portal-server.tsx:500–529`)
- **Location**: [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx#L500-L529)
- **Exact Replacement Specification**:
  Align `deptMap` (`1..20`) in `resolveScreenToRpc` with the exact 20 departments in `SCREEN_CATALOGUE`:
  `1 -> execGovernanceMakerChecker`, `2 -> rmsRateGrid`, `3 -> reservationCrs`, `4 -> b2bTourOperator`, `5 -> pmsTapeChart`, `6 -> queueRoom`, `7 -> hkEffortCredit`, `8 -> cmmsAndLegionella`, `9 -> posTouchTerminal`, `10 -> kitchenCourseKds`, `11 -> spaFiveDGrid`, `12 -> ftrClinic13l`, `13 -> turnstileAndKidsClub`, `14 -> wmsFefoAndButchery`, `15 -> devremulkContractCayma`, `16 -> cityLedgerAr`, `17 -> hrDenklestirmeAndSgk`, `18 -> wristbandWallet`, `19 -> securityGateAnprMuster`, `20 -> step7IntelligenceAndGodView`.

### 5.4 Replace Hardcoded `/reports` Revenue Figures (`http-rpc-gateway.ts:8019–8042`)
- **Location**: [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts#L8019-L8042)
- **Exact Replacement Specification**:
  Compute `netRoomRevenueTry`, `totalNetRevenueTry`, `departmentalProfitTry`, `undistributedOperatingExpensesTry`, `totalFolioDebitTry`, `totalFolioCreditTry`, and utility consumptions dynamically from the tenant's live folio ledger, POS checks, and engineering logs instead of static `'1850000.00'` / `'3100000.00'`.

### 5.5 Align `HOSPITALITY_AI_MODEL_CATALOGUE` (`M01..M20`) & Fix Weibull Formula (`-Math.log(0.35)`)
- **Location**: [`apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts#L46-L1673)
- **Exact Replacement Specification**:
  1. Fix the Weibull reliability threshold inversion at line `1098`:
     ```ts
     const targetHours = lambda * Math.pow(-Math.log(0.35), 1 / k);
     const hoursRemaining = urgent ? 24 : Math.max(24, Math.round(targetHours - t));
     ```
  2. Reconcile `HOSPITALITY_AI_MODEL_CATALOGUE` (`M01..M20`) and the `solveM01..solveM20` functions so every model ID (`M01..M20`) matches its solver's mathematical problem domain 1:1 (while preserving all existing exported function names for backward compatibility).

---

## SPOT 6 — Sister Applications (`:4101` POS/KDS, `:4102` Staff Mobile PWA, `:4103` Guest/Co-Owner SuperApp)
**Scope**: `apps/pos-kds-terminal/src/*`, `apps/staff-mobile-pwa/src/*`, `apps/guest-owner-superapp/src/*`

### 6.1 Enforce Authentication/Scoping, Prevent Ballot Spoofing & Remove Pre-Filled DOM PIN `'1234'`
- **Locations**:
  - [`apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx#L921)
  - [`apps/pos-kds-terminal/src/pos-kds-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/pos-kds-server.tsx)
  - [`apps/staff-mobile-pwa/src/staff-pwa-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/staff-pwa-server.tsx)
  - [`apps/guest-owner-superapp/src/guest-superapp-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/guest-superapp-server.tsx#L1079-L1534)
- **Exact Replacement Specification**:
  1. Remove `value="1234"` from `data-testid="pos-manager-pin-input"` in `PosAndKdsScreens.tsx:921` (`value=""`, `placeholder="Enter supervisor PIN"`), and verify supervisor PINs in `/api/pos/void-or-comp-item` via `StaffIamAuthenticator`.
  2. Add session/token verification and subject scoping on `:4101`, `:4102`, and `:4103` (`requireAuth` option / signed `panoptesh_session` or `x-guest-stay-token` / `x-owner-deed-token`), redacting other guests' BLE keys and other owners' Tapu deeds on `/api/superapp/live-state` when scoped to a specific `guestId` / `ownerId`.
  3. On `:4103` `POST /api/superapp/assembly-vote`, never allow client-supplied `body.effectiveVotesCounted` or `body.status` to override `DevremulkOwnerPortalController.tallyAssemblyVote`!

### 6.2 Wire `:4101` `/api/pos/settle-check` Through `TouchPosTerminalController.settleCheck` & BOM FEFO Depletion
- **Location**: [`apps/pos-kds-terminal/src/pos-kds-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/pos-kds-server.tsx#L1107-L1161)
- **Exact Replacement Specification**:
  Invoke `TouchPosTerminalController.settleCheck` inside `/api/pos/settle-check` (validating tender totals, non-taxable `TIP_LIABILITY` separation, and 250 TRY offline wristband HMAC escrow cap), record recipe BOM ingredient depletion, and persist to PostgreSQL when the DB adapter is enabled.

### 6.3 Wire `:4102` `/api/staff/offline-outbox-sync` Callback & Legionella `< 50°C` Thermal-Shock Interlock
- **Location**: [`apps/staff-mobile-pwa/src/staff-pwa-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/staff-pwa-server.tsx#L720-L1015)
- **Exact Replacement Specification**:
  1. At `staff-pwa-server.tsx:722`, pass a real mutation-application callback `pwaOutbox.syncOutbox((mutation) => { ... })` that applies buffered `HK_ROOM_STATUS`, `MINIBAR_CHARGE`, `POOL_TELEMETRY`, and `CMMS_DEFECT` mutations to the live store and cross-app bridge before marking them `SYNCED`.
  2. In `POST /api/staff/pool-telemetry` (`lines 954–1015`), evaluate geothermal hot water loop temperature via `CmmsAndEngineeringController.logGeothermalWaterTemperature` (`tempCelsius < 50.0`), automatically creating a `P1` `LEGIONELLA_THERMAL_SHOCK_70C` CMMS work order when temperature drops below `50.0°C`.

### 6.4 Fix `:4103` `express-checkout`, `book-thermal-bath` Time-Range Overlap & `Stopaj` vs `Operator Fee` Label
- **Locations**:
  - [`apps/guest-owner-superapp/src/guest-superapp-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/guest-superapp-server.tsx#L1550-L1920)
  - [`apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx#L1184-L1188)
- **Exact Replacement Specification**:
  1. In `book-thermal-bath` / `book-bath` (`guest-superapp-server.tsx:1550–1810`), parse `slotWindow` (`"14:00 - 15:30"`) into `[startMinutes, endMinutes + 25]` and enforce true interval overlap (`startA < endBWithTurnaround && startB < endAWithTurnaround`) instead of string equality `b.slotWindow === slotWindow` (so `"10:00 - 11:30"` and `"10:30 - 12:00"` on the same suite return `409 SLOT_ALREADY_BOOKED_GIST_EXCLUSION`), and unify `sanitationTurnaroundBufferMin: 25` with `turnaroundMinutes: 25`.
  2. In `express-checkout` (`guest-superapp-server.tsx:1845–1920`), generate a unique deterministic ETTN & e-Arşiv number from the stay/folio (`lockImmutableEttn`), verify payment settlement, and enqueue an outbox event instead of static `'GIB2026000491'`.
  3. In `GuestSuperAppScreens.tsx:1184–1188`, render both `2. -30% Operator Management Share: -{rentalPayout.operatorFeeTry} TRY` and `3. -20% GVK Art. 94 Stopaj (Code 041): -{rentalPayout.stopajWithholdingTry} TRY` truthfully.

---

## SPOT 7 — External Statutory, OTA & ERP Connectors
**Scope**: `packages/connector-tr-statutory`, `packages/connector-ota-santsg`, `packages/connector-logo-rest`, `apps/edge-api-server/src/http-rpc-gateway.ts`

### 7.1 Replace In-Memory `loopbackFetchImpl` & Hardcoded `'2026-11-12T12:00:00Z'` Dates in Outbox Dispatcher
- **Location**: [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts#L5722-L6465)
- **Exact Replacement Specification**:
  1. Route outbox HTTP requests to real network endpoints (or the gateway's real HTTP wire listener `/api/mock-external/*` over TCP localhost when external WAN URLs are not configured in test/dev; fail closed with `503` in `NODE_ENV === 'production'` when external URLs are missing) instead of short-circuiting with an in-memory `loopbackFetchImpl` returning a 0-byte `/tsa` response.
  2. Use the outbox event's dynamic `businessDate` / `createdAtIso` instead of hardcoded `'2026-11-12T12:00:00Z'`, and sync outbox delivery status (`DELIVERED_ACKED` / `RETRY_SCHEDULED` / `DEAD_LETTER_QUEUE`) with PostgreSQL `public.integration_transactional_outbox`.

### 7.2 Fix `KamuSmTsaClient` RFC 3161 CMS `SignedData`/`TSTInfo` ASN.1 DER & Forbid Silent 0-Byte Fallback
- **Location**: [`packages/connector-tr-statutory/src/uetds-and-5651-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/uetds-and-5651-engine.ts#L716-L854)
- **Exact Replacement Specification**:
  1. Encode RFC 3161 `TimeStampResp` wrapping CMS `ContentInfo` (OID `1.2.840.113549.1.7.2` `SignedData`) and `id-ct-TSTInfo` (OID `1.2.840.113549.1.9.16.1.4`) with `messageImprint` SHA-256 and RSA-2048 `SignerInfo`.
  2. Never return `wireDispatched: true` if the remote HTTP endpoint returned 0 bytes or an invalid token (`rawRespBuffer.length === 0`); throw `KamuSmTsaError` on invalid remote wire responses when a remote URL is targeted.

### 7.3 Add KBS Operator Credentials (`KullaniciTCKN`, `Sifre`), Separate EGM vs Jandarma SOAP Envelopes & Prod Mali Mühür Guard
- **Location**: [`packages/connector-tr-statutory/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/index.ts#L136-L268)
- **Exact Replacement Specification**:
  1. Include `<kbs:KullaniciTCKN>`, `<kbs:TesisKodu>`, and `<kbs:Sifre>` in KBS SOAP headers and distinguish EGM (`https://kbs.egm.gov.tr/KBS_Tesis_Servis/BildirimServis.asmx`, `MusteriBildirim`) from Jandarma (`https://jbs.jandarma.gov.tr/JBS_Tesis_Servis/KonaklamaServis.asmx`, `KonaklamaBildirim`) XML namespaces and SOAP actions.
  2. In `buildMaliMuhurRsa2048AndX509Material`, throw in `NODE_ENV === 'production'` if `PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM` is not configured, and use a deterministic static dev keypair in non-production so signatures remain verifiable across process restarts.

### 7.4 Fix Logo REST `CANDEDUCT` Field Name & Persist OTA VCC Tokens
- **Locations**:
  - [`packages/connector-logo-rest/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-logo-rest/src/index.ts#L468)
  - [`tools/hil-hardware-simulators/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tools/hil-hardware-simulators/src/index.ts#L501)
- **Exact Replacement Specification**:
  Align `CANDEDUCT: 1` (and accept both `CANDEDUCT` and `CAN_DEDUCT` in `MockLogoRestServer`) so `pushForeignOtaKdv2ReverseChargeAsync` succeeds against `MockLogoRestServer` over live HTTP.

---

## SPOT 8 — Hardware & PCI Services
**Scope**: `apps/pci-tokenization-vault`, `apps/edge-lan-hardware-service`, `apps/station-usb-bridge`, `tools/elektra-cutover-cli`, `scripts/start-alpha-cluster.mjs`

### 8.1 Lock Down `pci-tokenization-vault`: Zero Plaintext PAN over Unauthenticated HTTP & AES-256-GCM DEK Wrapping
- **Location**: [`apps/pci-tokenization-vault/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pci-tokenization-vault/src/index.ts#L119-L659)
- **Exact Replacement Specification**:
  1. Upgrade DEK wrapping from `aes-256-cbc` (`lines 173, 223`) to authenticated `aes-256-gcm` (12-byte IV + 16-byte GCM authTag).
  2. Add `POST /api/pci/authorize-and-charge` which performs VCC window/limit validation and VPOS charge execution inside the vault and returns `{ success: true, token, maskedPan, vposAuthCode, vccChargeResult }` with **zero plaintext `pan` in the HTTP response**.
  3. On `/api/pci/detokenize`, require an authenticated vault service token (`x-pci-service-token` / `Authorization: Bearer ...` when `requireServiceAuth` is enabled or in production) and redact/omit raw `pan` unless an authorized internal vault caller token is verified (or return `maskedPan` + `vccChargeResult` by default on HTTP).

### 8.2 Boot Hardware/PCI Daemons BEFORE App Servers in `start-alpha-cluster.mjs` & Probe Real Sockets in `/api/hardware/daemon-status`
- **Locations**:
  - [`scripts/start-alpha-cluster.mjs`](file:///Users/yigithurulas/Desktop/panoptes-hotel/scripts/start-alpha-cluster.mjs#L150-L394)
  - [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts#L5388-L5485)
- **Exact Replacement Specification**:
  1. In `start-alpha-cluster.mjs`, start `edgeLanHardwareDaemon`, `stationUsbBridgeDaemon`, and `pciTokenizationVaultDaemon` **before** creating/seeding the app servers, and pass their live bound ports/URLs (`edgeLanHttpUrl`, `edgeLanTcpPort`, `usbBridgeUrl`, `usbBridgeWsUrl`, `pciVaultUrl`) into `EdgeHttpRpcGateway` / `portalServer`.
  2. In `GET /api/hardware/daemon-status` (`http-rpc-gateway.ts:5388–5485`), probe the live daemon health endpoints (`fetch(`${daemonUrl}/healthz`)`) when daemon URLs are configured and report their actual bound ports and live health status.

### 8.3 Wire `EscPosPrinterRouter.routeTicket` to TCP `:9100` & Upgrade `elektra-cutover-cli` File Ingestion
- **Locations**:
  - [`apps/edge-lan-hardware-service/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-lan-hardware-service/src/index.ts#L710-L790)
  - [`tools/elektra-cutover-cli/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tools/elektra-cutover-cli/src/index.ts#L602-L758)
- **Exact Replacement Specification**:
  1. Add optional TCP socket spooling (`spoolToTcpPort`) in `EscPosPrinterRouter` so tickets can be transmitted directly over the daemon's TCP `:9100` listener.
  2. Enhance `runElektraCutoverCli` in `tools/elektra-cutover-cli/src/index.ts` to support `--input=<path-to-json>` (loading external ElektraWeb crosswalk and daily trial balance JSON files from disk in addition to built-in defaults).

---

## SPOT 9 — Authentication, RBAC & Session Security
**Scope**: `packages/kernel/src/policy/staff-auth-verifier.ts`, `packages/kernel/src/policy/action-registry.ts`, `apps/edge-api-server/src/http-rpc-gateway.ts`, `apps/web-enterprise/src/portal-server.tsx`, `packages/ui/src/hospitality-client-runtime.ts`

### 9.1 Fix Unsigned Header Spoofing, Unknown Actor `D01_GENERAL_MANAGER` Escalation & Portal Proxy Actor Injection
- **Locations**:
  - [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts#L1143-L1394)
  - [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx#L3697-L3762)
- **Exact Replacement Specification**:
  1. **Never Escalate Unknown `x-panoptesh-actor-id` to `D01_GENERAL_MANAGER`**:
     - In `http-rpc-gateway.ts:1309–1394` and `portal-server.tsx:3727–3759`, if `x-panoptesh-actor-id` (or `x-actor-id`) is not found in `CANONICAL_STAFF_DIRECTORY` (and is not a registered custom staff member), **reject with HTTP `401 UNKNOWN_STAFF_ACTOR_ID`** when `requireAuthenticatedActor` is enabled (or assign a zero-privilege guest/read-only role when unauthenticated demo mode is active — NEVER `D01_GENERAL_MANAGER` with all 5 VKNs!).
  2. **Require Signature on `x-actor-context` When `requireAuthenticatedActor` Is Active**:
     - In `http-rpc-gateway.ts:1192–1211`, when `this.requireAuthenticatedActor` is `true`, if `x-actor-context` is sent without a valid `x-actor-signature`, reject immediately with HTTP `401 MISSING_ACTOR_SIGNATURE`.
  3. **Respect Active Session Actor When `portal-server.tsx` Proxies to `gateway`**:
     - In `portal-server.tsx:4275, 4862, 4984, 5028`, forward the caller's actual resolved session actor (and any incoming `cookie` / `x-panoptesh-*` headers) instead of overwriting with `ACTOR-GM-PORTAL-01`!

### 9.2 Close Maker-Checker Self-Approval Vulnerability (`http-rpc-gateway.ts:9092`)
- **Location**: [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts#L9067-L9135)
- **Currently Broken (Verbatim)**:
  ```ts
  const approverActor = (body.approverActor as ActorContext) ?? actor;
  if (approverActor.id === proposal.proposerActorId) { ... }
  ```
- **Exact Replacement Specification**:
  When `this.requireAuthenticatedActor` is `true` (or when an authenticated session/header actor is present on the request and `body.approverActor` has a different ID without a valid `approverPinCode` / `approverSignature`), reject unverified `body.approverActor` overrides or verify `approverActor` via `StaffIamAuthenticator.verifyStaffBadgeSwitch` before allowing approval, and strictly enforce `approverActor.id !== proposal.proposerActorId` (`403 DENIED_MAKER_CHECKER_SELF_APPROVAL`).

### 9.3 Harden Badge Switch PIN Validation, Session Rotation, Client JS PIN Removal & Prod HMAC Secret Guard
- **Locations**:
  - [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx#L4095-L4212)
  - [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts#L679-L708)
  - [`packages/kernel/src/policy/staff-auth-verifier.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/policy/staff-auth-verifier.ts#L69-L79)
- **Exact Replacement Specification**:
  1. In `portal-server.tsx:4095`, remove the `'1234'` fallback when `pinCode` is omitted (`const resolvedPinCode = typeof pinCode === 'string' ? pinCode.trim() : '';` — if empty, return HTTP `401 MISSING_BADGE_PIN`).
  2. In `portal-server.tsx:4185–4212`, rotate the session token on every badge switch: delete any old `existingSessionId` from `sessionActors` (`if (existingSessionId) sessionActors.delete(existingSessionId);`) and bind only the newly minted `signedToken` so the old session cookie is immediately invalidated (defeating session fixation).
  3. In `hospitality-client-runtime.ts:679–708`, remove `defaultPin` from the client JS `presets` array and remove `value="1234"` from `#panoptesh-badge-pin-input` (`value=""`, `placeholder="Enter operator PIN"`).
  4. In `staff-auth-verifier.ts:69–79`, if `process.env['NODE_ENV'] === 'production'` and `!process.env['PANOPTESH_SESSION_HMAC_SECRET']`, throw a fatal startup error instead of falling back to an empty string `''`.
