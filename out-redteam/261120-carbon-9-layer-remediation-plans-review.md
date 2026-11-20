# Forensic Red-Team Review of the 9-Layer Remediation Plans (`00-MASTER` + `LAYER-01`..`LAYER-09`)

**Repository Audited**: `/Users/yigithurulas/Desktop/panoptes-hotel`  
**Plans Reviewed**: `/Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/00-MASTER-9-LAYER-REMEDIATION-ARCHITECTURE.md` + `LAYER-01` through `LAYER-09`  
**Audit Baseline**: Full unfiltered Carbon Blind Forensic Audit (`261118-carbon-blind-completeness-and-fake-audit.md` + all 4 granular deep-dive subagent sweeps across `packages/*`, `apps/*`, `tools/*`, `scripts/*`, and `tests/*`)  
**Date**: 2026-11-20

---

## Executive Verdict & Master Scorecard

### Core Finding: The Plans Target "40-Scenario Playwright Greenness," NOT Real ElektraWeb Cutover

A forensic line-by-line comparison of all 10 markdown files against the actual source code and our 4 unfiltered subagent sweeps reveals three systemic defects across the entire plan set:

1. **The Author Read Only the 202-Line Condensed Audit Summary — Not the Source Code or Full Subagent Sweeps**:
   - Almost every item mentioned in `261118-carbon-blind-completeness-and-fake-audit.md` received a targeted bullet in `LAYER-01..09`, whereas **60+ granular mathematical, statutory, SQL, XSS, concurrency, and security bugs** found in our full sweep were completely missed.
   - Worse, because the plan author guessed symbol and schema names without verifying the codebase, the plans contain **30+ hallucinated table names, Prisma model names, function names, file paths, daemon option keys, and actor IDs** that **do not exist in the repository**. A zero-context Hydrogen executor following these plans literally will either fail to compile, write `INSERT` statements that silently swallow `42P01 undefined_table` errors, or call `.close()` on daemon handles whose actual method is `.stop()`.

2. **Tactical Band-Aids Disguised as Architectural Fixes**:
   - **`00-MASTER` (`line 17`) promises** to eliminate RAM stores and replace `panoptesh_runtime` Base64 JSONB blobs with real relational PostgreSQL persistence. **`LAYER-03` (`lines 14-18, 83-155`) does the exact opposite**: it keeps `child_process.execFile('psql')` (zero `pg` pool), keeps the RAM singletons as primary read/write stores, **triples** the `panoptesh_runtime.tenant_state_snapshots` Base64 JSONB blob from 11 to 31 collections, keeps the 10 shadow tables, and tacks on an `EXCEPTION WHEN OTHERS THEN`-wrapped 3rd write copy to 6 hallucinated `public.*` table names while **0% of reads touch `public.*`**.
   - **Opt-In Security & Operational Gates (`enforce* === true`)**: `LAYER-04` (`lines 170, 199`), `LAYER-06` (`lines 138-156`), `LAYER-08` (`line 152`), and `LAYER-09` (`lines 97-113`) repeatedly hide mandatory statutory/security gates behind opt-in request body booleans (`if (body['enforcePreflightGate'] === true)`, `if (enforceStrictVknIsolation === true)`, `if (paymentToken === 'DECLINED_TOKEN')`, `if (dirMember)`) so existing unauthenticated/happy-path tests keep passing while real production traffic remains wide open!
   - **SSR String-Concatenation & Cookie-Cutter Illusion Retained (`LAYER-05`)**: Still zero client reactive UI runtime, component closures are still stripped by `jsx-runtime.ts`, client DOM XSS `innerHTML` sinks remain untouched, and 150 template screens get only 1 shared form-validation rule per ~8–12 screens (`20 Depts × 2 Scenarios`).

3. **Entire Subsystems Are Orphaned Across All 9 Layer Ownership Tables**:
   - Neither `00-MASTER` nor any of `LAYER-01..09` assigns ownership of:
     - **ElektraWeb Cutover CLI & Reconciliation Engine**: `tools/elektra-cutover-cli/src/index.ts` (`package.json:11` points to non-existent `./src/index.js`; `importElektraMasterCrosswalk` is pure RAM) and `apps/edge-api-server/src/hardware/hardware-and-cutover-cluster-controller.ts:584-1003` (hardcoded `180000.00 TRY === 180000.00 TRY` trial balance and `1505280.00 TRY` deferred revenue).
     - **Offline HLC Edge Sync Engine**: `apps/edge-api-server/src/offline/wan-partition-sync-controller.ts` & `offline-downtime-pack.ts` (replay duplication bug at `L280-286`, hardcoded passphrase key at `L75-76`, fake `localeCompare` HLC).
     - **GodView Flight Recorder**: `apps/edge-api-server/src/godview/godview-flight-recorder.ts` (unbounded RAM `Map` pretending to be ClickHouse `ReplacingMergeTree`, uncompressed JSON in `widgetPayloadsZstd` at `L289`).

### Master Coverage & Post-Plan Completeness Scorecard

| Layer | System Spot | Baseline Audit % | Plan Claimed % | Realistic Post-Plan % | Plan Problem Coverage % | Forensic Verdict on `LAYER-0X-*.md` |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **00** | **Master 9-Layer Architecture** | 27% | 100% | **~51%** | **46%** | Promises true relational/reactive architecture in summary table, but waves sustain `psql` CLI blobs, stripped SSR, and opt-in security gates; orphans Cutover CLI, Offline Sync, and GodView. |
| **01** | **Domain Math, Financial Kernel & Statutory Engines** | 58% | 100% | **~76%** | **52%** | Fixes DAG eviction, positional child pricing, PDF escaping, and UBL multi-tax; leaves Night Audit as a metadata copy, KVKK vault as a local RAM `Map`, Copilot SQL dead, and misses 14 kernel/domain bugs + 4 wrong function names. |
| **02** | **Database Schema, Foreign Keys & PostgreSQL DDL** | 46% | 100% | **~78%** | **68%** | Strongest structural plan (fixes `metric_definition` PK, 23 tenant uniques, 2-pass FK DDL, Proxy lie), but hallucinates **17 of 23 Prisma model names**, risks breaking `metric-catalogue` tests on alias cleanup, and skips versioned migrations. |
| **03** | **Live Relational DB Querying & Persistence** | 12% | 100% | **~28%** | **28%** | **Worst architectural Band-Aid.** Keeps `execFile('psql')`, keeps RAM primary stores, bloats Base64 JSONB snapshots to 31 keys, wraps 6 **non-existent** `public.*` table names in `EXCEPTION WHEN OTHERS`, and misses the real `baseEnvelope()` double-mutation site. |
| **04** | **Front-Office Core Workstations (`PMS-01/03/05/10`)** | 32% | 100% | **~62%** | **58%** | Fixes Look-to-Book Room-103 fallback, dummy PDF, EOD action enum, and empty Merkle hash, but makes EOD discrepancy & cross-VKN checks opt-in (`=== true`), forgets `PMS-01` July-vs-Nov date horizon & `colSpan` table corruption, and omits `fxAmount` modal input. |
| **05** | **The 192 Department & Catalogue Screens** | 16% | 100% | **~38%** | **35%** | Fixes `jsx-runtime` `defaultValue`, `postJson` HTML bug, 5D Spa conflicts, and M14 Weibull, but keeps stripped SSR closures, leaves Selector #12 intact despite Master claim, leaves 150 screens as 1-form templates, breaks `<textarea>`, and ignores DOM XSS. |
| **06** | **Sister Applications (`:4101`, `:4102`, `:4103`)** | 28% | 100% | **~56%** | **54%** | Fixes `:4101` seat/item split & `:4103` singleton controller scope, but fakes `:4103` Express Checkout payment (`paymentToken === 'DECLINED_TOKEN'` else free zeroing!), omits `BY_AMOUNT` split, leaves static bill/KDS tables, and drops OTP + 24/52-period specs in §2. |
| **07** | **External Statutory, OTA & ERP Connectors** | 22% | 100% | **~48%** | **44%** | Adds e-Adisyon/e-İrsaliye XML, KBS WS-Security, Sejour, and Nestpay hash, **but leaves `http-rpc-gateway.ts:4623-4833` loopback fake untouched**, cites a non-existent file path, breaks W3C C14N inherited namespaces, keeps ephemeral `generateKeyPairSync`, and fakes RFC 3161 CMS. |
| **08** | **Hardware Daemons & PCI Services** | 19% | 100% | **~50%** | **48%** | Boots daemons, adds bidirectional WS + DESFire EV3 + ECDH GMP-3, **but uses wrong option/method names (`tcpEscPosPort`/`.close()` vs `tcpPrinterPort`/`.stop()`)**, keeps PCI tokens in RAM `Map` with hardcoded secrets, and still performs zero physical TCP/TLS device I/O. |
| **09** | **Authentication, RBAC & Session Security** | 14% | 100% | **~45%** | **46%** | Removes universal PIN loop and self-approval, **but leaves unauthenticated `GENERAL_MANAGER` default actors active**, leaves unknown-`actorId` unsigned `SUPER_ADMIN` spoofing open, misses empty-string prod HMAC secret, uses mismatched role blocklists, and cites non-existent `USR-*` IDs. |
| **AVG** | **OVERALL REMEDIATION PLAN SET** | **27%** | **100%** | **~53%** | **48%** | **Raises real system completeness from `27%` to `~53%` (not `100%`), and requires fixing critical identifier hallucinations before any zero-context executor touches the repo.** |

---

## Cross-Cutting Systemic Flaws in `00-MASTER-9-LAYER-REMEDIATION-ARCHITECTURE.md`

1. **Wave Ordering Paradox (`Wave 1: Layer 1 + Layer 2 + Layer 9` before `Layer 3`)**:
   - `LAYER-09` cannot make staff authentication production-real while `staff-auth-verifier.ts` authenticates against an in-memory `CANONICAL_STAFF_DIRECTORY` array instead of querying `public.iam_staff_user` via a real `pg` pool from `LAYER-03`.
   - `LAYER-01` §2.4 builds an in-memory `SubjectPiiKeyVault` inside `packages/domain` because `LAYER-03` never wires `public.subject_encryption_keys` (`schema.prisma:45`).
2. **Orphaned Subsystems With Zero Layer Ownership**:
   - `tools/elektra-cutover-cli/**` and `apps/edge-api-server/src/hardware/hardware-and-cutover-cluster-controller.ts:584-1003` (ElektraWeb CSV/SQL migration & cutover reconciliation).
   - `apps/edge-api-server/src/offline/**` (`offline-downtime-pack.ts`, `wan-partition-sync-controller.ts`).
   - `apps/edge-api-server/src/godview/godview-flight-recorder.ts`.
   - `packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts` (443-line RAM mock worker).
3. **Master Claims Not Backed by Child Layer Specs**:
   - `00-MASTER:17` promises replacing `panoptesh_runtime` JSONB dumps with reads/writes on the 153 `public.*` tables -> violated by `LAYER-03`.
   - `00-MASTER:18` promises aligning `PMS-01` Tape Chart to live `businessDate` -> omitted from `LAYER-04` §2 (`2026-07-14..23` stays hardcoded).
   - `00-MASTER:19` promises eliminating Selector #12 fake success toasts -> omitted from `LAYER-05` §2.
   - `00-MASTER:20` promises `BY_AMOUNT` POS split and 24/52-period co-owner calendar -> omitted from `LAYER-06` §2.
   - `00-MASTER:21` promises persistent PKCS#12/PEM Mali Mühür certificate loading -> omitted from `LAYER-07` §2.1.

---

## Layer 1 Review: `LAYER-01-DOMAIN-MATH-FINANCIAL-KERNEL-AND-STATUTORY-ENGINES.md`

### (A) Coverage Score & Honest Architectural Verdict — **52% Coverage**
- **What It Genuinely Solves**:
  - `lock-off-dag-solver.ts` (`§2.1`): Stops evicting confirmed child bookings during parent upgrades (`CONFIRMED_CHILD_OCCUPANCY_BLOCKS_PARENT_UPGRADE`), replaces 1-level lookup with multi-hop BFS ancestor/descendant traversal, and uses real `cleaningTurnaroundBufferMinutes`.
  - `completed-month-pricing-engine.ts` (`§2.2`): Adds positional `childIndex` (`0` = 1st child free, `1+` = additional child tier), 3rd/4th adult supplement multipliers, meal-plan (`BB`/`HB`/`FB`/`UAI`) per-pax adders, and Stay-Pay (`7=6`) lowest-rate free night deduction.
  - `statutory-document-generators.ts` (`§2.6`): Escapes `\` / `(` / `)` in `/ActualText` (`L118-120, 167`), adds `'Milyar'` and `'Trilyon'` to `TURKISH_SCALES` (`L542`), and replaces the hardcoded single `10%` `<cac:TaxSubtotal>` (`L1602-1647`) with per-rate (`1%`, `10%`, `20%` KDV + `0059` `2%` KV) grouping.
  - `structural-allowlist.ts`, `read-replica.ts`, `complete-32-report-families-engine.ts:buildRpt11`, and `narven-resort-seeder-and-day-simulator.ts` (`§2.5, §2.7, §2.8`): Fixes value-level PII leak on renamed keys, SQL comma-join bypass, magic `0.56239015817` constant, and missing `600`/`391`/`360` credit legs.
- **What Remains a Tactical Band-Aid**:
  1. **`runNightAuditPipeline` (`triple-ledger-engine.ts:870-947`, Plan `§2.3`)**: Still does **not** iterate in-house stays, post room/package folio entries via `decomposePackageNightlyPosting`, or sweep `sweepPackageBreakage`! Look at `§2.3` (`lines 100-108`): it merely copies `input.dailyTransactionsSummary.inHouseStaysCount ?? 1` into `details.roomAndPackagePostedCount` and hardcodes `details.kbsDiscrepancyCount = 0`. Stage 12 (`L927`) also still hashes via `JSON.stringify` instead of `canonicalizeJson`.
  2. **`SubjectPiiKeyVault` (`golden-profile-engine.ts:265-333`, Plan `§2.4`)**: Creates an **ephemeral in-memory `Map`** inside `golden-profile-engine.ts` and tells the executor (`lines 133-138`) to call `encryptGuestPiiFieldsWithSubjectDek` *inside* `shredGuestPiiEnvelope` right before calling `dekBuffer.fill(0)` on the buffer it just created 2 milliseconds earlier! Real crypto-shredding encrypts PII **at profile creation/update time** using a DEK persisted in PostgreSQL `subject_encryption_keys` (`schema.prisma:45`) and destroys that persisted row upon erasure. Meanwhile `packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts:75-250` is completely ignored.
  3. **`complete-32-report-families-engine.ts` (`Plan §2.5`)**: Gives 8 lines of hand-waving prose for 28 static report builders across 2,381 lines—inviting the executor to multiply static rows by a scalar instead of computing real domain aggregations.
  4. **`copilot-45-scoped-tools-catalogue.ts` (`Plan §2.7.3`)**: Fixes `0.42` confidence, but `canonicalReadSql` (`L107-109, 1480-1492`) is still never executed against PostgreSQL, and `PROPOSAL` tools (`L928`) still write to an in-memory `Map` while claiming `dbRoleUsed: 'ai_stage_writer'`.

### (B) Zero-Context Hydrogen Executor Loophole & Hallucinated-Identifier Audit
1. **Hallucinated Function Name in `§1.4` & `§2.4` (`lines 19, 121, 132`)**: Plan tells executor to rewrite `shredGuestPiiEnvelope()` in `packages/domain/src/identity/golden-profile-engine.ts:265-333`. The actual exported function at `L265` is **`executeKvkkCryptoShredding`**! Renaming it breaks callers and existing domain tests.
2. **Hallucinated Function Name in `§1.9` & `§2.7.2` (`lines 24, 192, 200`)**: Plan tells executor to upgrade `assertReadOnlyReplicaQuery()` in `packages/db/src/read-replica.ts:64-130`. The actual exported function at `L64` is **`validateAiCopilotQuery`**!
3. **CTE (`WITH cte AS (...) SELECT * FROM cte`) Regression Trap in `read-replica.ts:79, 105` (`§2.7.2`)**: `validateAiCopilotQuery` currently rejects any relation name after `FROM` that does not start with `ai_ro_`. If the executor writes the new comma-join/subquery tokenizer without collecting CTE alias names declared in `WITH <cte_name> AS (...)`, every valid `WITH ... SELECT * FROM <cte_name>` query (including `metric-catalogue.ts` queries) throws `BaseTableAccessForbiddenError`!
4. **Non-Existent `Money.allocate()` Method in `§2.5` (`line 152`)**: Plan instructs executor to compute `buildRpt11` using `Money.allocate([65, 26, 9])`. `Money` (`packages/kernel/src/numbers/money.ts:23-134`) has **no `.allocate()` method**—the actual kernel function is **`allocateKurusWaterfall(total, [65, 26, 9])`** (`money.ts:141`)!
5. **Hallucinated Function Name in `§2.2` (`line 62`)**: Plan refers to `calculateCompletedMonthNightPrice()` at `completed-month-pricing-engine.ts:225-285`. The actual pricing entry point at `L174` is **`computeStayChildPricing`** (with `resolveChildAgeTier` at `L129`).
6. **Omitted VKN Mod-10 Check in `§2.7.1` Spec**: `§1.8` (`line 23`) mentions 10-digit VKN scanning, but `§2.7.1` (`lines 184-190`) lists only `isValidTckn`, `TR\d{24}`, email, and GSM regexes—forgetting `isValidVkn` (`pii-registry.ts`) and forgetting the sibling top-level key bypass at `structural-allowlist.ts:187-190`.

### (C) Exact Required Additions & Corrections for `LAYER-01`
1. **Fix all 4 wrong function/method identifiers**: `executeKvkkCryptoShredding` (`golden-profile-engine.ts:265`), `validateAiCopilotQuery` (`read-replica.ts:64`), `allocateKurusWaterfall` (`money.ts:141`), and `computeStayChildPricing` (`completed-month-pricing-engine.ts:174`).
2. **`packages/kernel/src/numbers/money.ts:31, 94-102, 290-333`**:
   - Fix `Money.divideExact(divisor)` (`L94-102`) so it checks `(this.kurus % divisor !== 0)` (or non-terminating `Decimal` remainder) and throws `DomainInvariantViolationError` as its JSDoc promises instead of silently rounding `10.00 / 3 -> 3.33 TRY`.
   - Runtime-validate `currency` in `Money` constructor (`L31`) instead of unchecked `as SupportedCurrency`.
   - Add `applyDiscountsToChildSupplements: boolean` (default `true` for standard TR B2B contracts) in `compute8StepContractRateWaterfall` (`L290-333`) so EB & Campaign discounts are not restricted solely to adult `step1BaseRate` (`L331`).
3. **`packages/kernel/src/integrity/merkle-audit.ts:20-22, 58-67`**: Serialize `bigint` as quoted decimal strings in `canonicalizeJson` (`L20-22`, bare digits are invalid JSON!), and implement real RFC 6962 binary Merkle tree `0x00` leaf / `0x01` internal node hashing + `generateMerkleInclusionProof` / `verifyMerkleInclusionProof`.
4. **`packages/kernel/src/privacy/pii-registry.ts:213-214`**: Tighten `TR_PLATE_REGEX` (`L213`) and `ICD10_REGEX` (`L214`) context boundaries so hotel room/block identifiers like `"14 B 204"`, `"B20"`, `"C12"`, `"F10"` are not corrupted into `[REDACTED_PLATE]` / `[REDACTED_MEDICAL_ICD10]`.
5. **`packages/contracts/src/structural-allowlist.ts:187-190`**: Scan the **entire root payload** (rejecting unknown top-level keys outside `structuralEntities` / schema-declared envelope metadata) so `{ structuralEntities: {...}, leakedGuests: [...] }` cannot bypass validation, and enforce 10-digit VKN + Passport/MRZ value checks.
6. **`packages/domain/src/finance/triple-ledger-engine.ts:85-108`**: Convert checkout/invoice timestamps to `Europe/Istanbul` (`UTC+3`) calendar date before month-end comparison in `evaluateVuk7DayInvoiceAgingDeadline` (fixing false March 31 truncation on `2026-03-31T21:30:00Z`).
7. **`packages/domain/src/ledger/triple-ledger-engine.ts:162, 252, 611-618, 870-947`**:
   - Fix the 1-kuruş tax rounding leak in `decomposePackageNightlyPosting` (`L611-618`) by computing `netMoney = compGross.subtract(kdvMoney).subtract(kvMoney)` (or kuruş waterfall reconciliation) so `net + kdv + kv === gross` holds for every kuruş value (e.g. `10.05 TRY`).
   - Implement multi-currency folio posting (carrying original FX currency + TCMB rate), `splitAndTransferFolioEntry` (enforcing `VknWindowMismatchError` at `L57`), and `voidOrRebateFolioEntry` (linking `reversesEntryId` at `L102`) directly inside `TripleLedgerFolioEngine`.
   - Make `runNightAuditPipeline` (`L870-947`) actually execute nightly stay decomposition, breakage sweeps, KBS stay vs in-house diffing, and `canonicalizeJson` (`L927`).
8. **`packages/domain/src/identity/golden-profile-engine.ts:91-181, 265-333`**:
   - Fix `scoreProfileMatch` (`L91-181`): incorporate `birthDate` + normalized name similarity, and cap shared `timeshareContractIds` (`L106-116`) below `AUTO_MERGE` (`90`) unless TCKN/Passport or full name + `birthDate` also match—preventing co-owner spouses from being auto-merged into one Golden Profile!
   - Encrypt PII at profile ingest (`createOrMergeGoldenProfile`) and wire DEK lifecycle to `packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts` + PostgreSQL `subject_encryption_keys`.
9. **`packages/domain/src/inventory/lock-off-dag-solver.ts:448-474, 931-937, 1023`**: Group `sellableParents` by each root node's actual `categoryCode` (`L471-473`) instead of assigning total tree sum to every parent category; compute `zeroMidStayRoomMovesVerified` (`L931`) and `isSplitTreeDetected` (`L1023`) from actual stay assignments.
10. **`packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts:120-196, 245, 694` & `copilot-45-scoped-tools-catalogue.ts:200, 326, 505, 614, 682, 721, 804, 845`**:
    - Delete the duplicate buggy `scrubCopilotOutputPii` in `panoptesh-plane-and-copilot.ts:120-196` (which `domain/src/index.ts:12` re-exports over `kernel`'s validator!) and delegate to `kernel`'s `scrubCopilotOutputPii` while preserving `Money`/`Decimal`/`Date` instances.
    - Replace raw `<untrusted_data_${turnNonce}>` interpolation at `copilot-45-scoped-tools-catalogue.ts:326, 804` with `wrapUntrustedFreeTextWithNonce` so closing-tag breakouts are stripped.
    - Replace `Number()` float math (`L200, 505, 614, 682, 721, 845`) with `Decimal`/`Money`, and reconcile the `35%` vs `50%` dominance cap (`L245` vs `L694`).
11. **`packages/domain/src/integrations/logo-gib-kbs-bridge.ts:161-221, 394-413`**: Filter `reconcileOkcReceiptsOnFinalEFatura` (`L394-413`) by `receipt.outletSellerVkn === invoiceSellerVkn` so sister-company ÖKC receipts are never deducted across VKNs, reconcile `netKv` (`L410-412`), and eliminate `Number()` float conversions (`L161-221`).
12. **`packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts:50, 792-810`**: Enforce `therapist.certifiedSkills` (`L50`) against required service skill in 5D Spa booking, and evaluate TAPDK 22:00–06:00 & age-18 checks (`L792-810`) in `Europe/Istanbul` timezone instead of local OS `.getHours()`/`.getFullYear()`.
13. **`packages/domain/src/reports/step6-report-formula-engine.ts:201-207, 370-410`**: Parameterize tax-year brackets & minimum wage by `businessDate` year (adding 2025/2026 tables), enforce **SGK Ceiling (`7.5 × grossMinWage`)** on employee/employer SGK contributions, and compute cumulative progressive min-wage tax exemption instead of hardcoded `15%`.
14. **`packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts:555, 895, 946, 1376-1433`**: Generate mod-10/mod-11 valid TCKNs passing `isValidTckn()` (replacing `10000000100..`, `24681357902`, `35792468104`), replace string literals at `L1376-1390` with `Money` double-entry `136`/`336` vouchers, and validate HK statuses (`L1417-1433`).

---

## Layer 2 Review: `LAYER-02-DATABASE-SCHEMA-FOREIGN-KEYS-AND-POSTGRESQL-DDL.md`

### (A) Coverage Score & Honest Architectural Verdict — **68% Coverage**
- **What It Genuinely Solves**:
  - Fixes `metric_definition` nullable PK (`schema.prisma:565` -> `@@id([tenant_id, metric_key, tenant_scope_key])` with `@default("GLOBAL")`).
  - Converts 23 global `@unique` columns into tenant-scoped `@@unique([tenant_id, ...])`.
  - Replaces the single-pass FK-dropping regex hack in `scripts/rebuild-test-db.mjs` with a 2-pass compiler emitting `NOT NULL`, `UNIQUE`, `CREATE INDEX`, and `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY` across all 406 `@relation` edges.
  - Deletes the deceptive `new Proxy` `.length` lie in `packages/db/src/apply-constraints.ts:73-92` and updates `tests/db_enforcement.test.ts:78` (`toHaveLength(31)`).
  - Adds partial `reservation_master` GiST overlap exclusion (`WHERE status NOT IN ('CANCELLED', 'NO_SHOW', 'CHECKED_OUT')`) and aligns `tenant-rls-repository.ts` column mismatches (`folio_window`, `reservation_stay_occupant`, `kbs_submission_log`, `iot_sensor_anomaly_alert`).
- **What Remains Incomplete**:
  - Still avoids real versioned Prisma/SQL migrations (`packages/db/prisma/migrations/`), relying permanently on a custom regex parser in `scripts/rebuild-test-db.mjs` + `execFileSync('psql')`.

### (B) Zero-Context Hydrogen Executor Loophole & Hallucinated-Identifier Audit
1. **CRITICAL: 17 of the 23 Prisma Model Names in `§2.1.B` (`lines 47-69`) Are Hallucinated!**
   If a zero-context executor searches `schema.prisma` by the model names printed in `LAYER-02`, 17 of 23 searches will return **0 matches**:

   | `LAYER-02` Line | Hallucinated Model Name in `LAYER-02` | Actual Model Name in `schema.prisma` (at that exact line!) |
   | :---: | :--- | :--- |
   | 48 | `licensed_health_facility` | **`profit_center_facility`** (`schema.prisma:251`) |
   | 50 | `inclusive_package_master` | **`package_wrapper`** (`schema.prisma:948`) |
   | 51 | `cancellation_no_show_policy` | **`cancellation_deposit_policy`** (`schema.prisma:990`) |
   | 52 | `rate_plan_master` | **`rms_rate_plan`** (`schema.prisma:1009`) |
   | 53 | `distribution_channel_master` | **`channel_manager_connection`** (`schema.prisma:1087`) |
   | 54 | `agency_operator_cari_account` | **`b2b_cari_account`** (`schema.prisma:1269`) |
   | 55 | `b2b_allotment_contract` | **`b2b_tour_operator_contract`** (`schema.prisma:1301`) |
   | 56 | `eb_and_spo_campaign_rule` | **`b2b_contract_spo_offer`** (`schema.prisma:1350`) |
   | 57 | `mice_group_master` | **`group_block_master`** (`schema.prisma:1452`) |
   | 58 | `banquet_function_space` | **`mice_function_space`** (`schema.prisma:1477`) |
   | 60 | `wms_storage_depot` | **`wms_depot_location`** (`schema.prisma:2571`) |
   | 61 | `wms_stock_item_sku` | **`wms_sku_master`** (`schema.prisma:2591`) |
   | 62 | `culinary_standard_recipe` | **`culinary_recipe_bom_header`** (`schema.prisma:2646`) |
   | 63 | `haccp_witness_sample_jar` | **`haccp_witness_sample_72h`** (`schema.prisma:2708`) |
   | 66 | `procurement_purchase_order` | **`wms_purchase_order`** (`schema.prisma:2983`) |
   | 67 | `spa_treatment_cabin_room` | **`spa_cabin_resource`** (`schema.prisma:3101`) |
   | 68 | `spa_wellness_service_catalog` | **`spa_service_menu_item`** (`schema.prisma:3125`) |

2. **Test-Breaking Trap on Duplicate Alias Columns (`§1.1.c`, `line 16`)**:
   - Plan §1.1.c flags duplicate alias columns (`id`, `check_id`, `contract_id`, `task_id`, `order_id`, `suite_id`, `item_id`, `debit_amount_try`/`credit_amount_try`) for cleanup, **without warning the executor** that `packages/db/src/metric-catalogue.ts` (`L381-385, 443-444, ...`), `packages/db/src/__tests__/metric-catalogue-sql-alignment.test.ts`, and `packages/db/src/apply-constraints.ts:350` (`ai_ro_fd_kbs_outbox_masked` selects `id` from `reservation_stay_occupant`) directly query those alias columns! Deleting them without refactoring `metric-catalogue.ts` and `apply-constraints.ts` breaks `pnpm test` immediately.
3. **GiST `COALESCE(profile_id, unit_id)` Expression Trap (`§2.3.B`, `line 172`)**:
   - Plan suggests `EXCLUDE USING gist (COALESCE(profile_id, unit_id) WITH =, ...)`. In `schema.prisma:1597-1600`, `reservation_stay_occupant.profile_id` is already `String` (non-null) while `unit_id` is `String?`! Worse, `tests/db_enforcement.test.ts` asserts specific constraint names (`unit_stay_occupant_excl`), and omitting `tenant_id WITH =` blocks multi-tenant inserts if UUIDs ever collide in fixtures. Use `(tenant_id WITH =, profile_id WITH =, daterange(arrival_date, departure_date, '[)') WITH &&) WHERE (occupant_status NOT IN ('CANCELLED', 'NO_SHOW', 'CHECKED_OUT'))` AND a separate unit-level exclusion where `unit_id IS NOT NULL`.
4. **Local PostgreSQL `vector` Extension Availability Trap (`apply-constraints.ts:102`)**:
   - `apply-constraints.ts:102` runs `CREATE EXTENSION IF NOT EXISTS vector;` — if local Postgres.app (`:5432`) does not ship the `pgvector` C binary, executing `buildFullEnforcementSql()` unconditionally in `rebuild-test-db.mjs` (`§2.2 line 136`) will abort the entire DDL transaction unless `CREATE EXTENSION vector` is wrapped in a `DO $$ BEGIN ... EXCEPTION WHEN undefined_file THEN ... END $$;` fallback when `vector` columns aren't used.

### (C) Exact Required Additions & Corrections for `LAYER-02`
1. **Replace all 17 hallucinated model names in `§2.1.B`** with the exact `schema.prisma` model names listed in the table above.
2. **Fix Remaining Non-Tenant Primary Keys in `schema.prisma`**:
   - `master_reason_code` (`schema.prisma:422`): change `reason_code String @id` to `@@id([tenant_id, reason_code])`.
   - `rms_pace_forecast_snapshot` (`schema.prisma:1148`): prepend `tenant_id` to `@@id([tenant_id, snapshot_date, target_stay_date, segment_code])`.
3. **Add Missing `@relation` Foreign Keys on Graph/Link Models**:
   - `lock_off_dag_edge.child_unit_id` (`schema.prisma:905`) -> `@relation` to `physical_unit`.
   - `household_guardian_link.guardian_profile_id` (`schema.prisma:1244`) -> `@relation` to `golden_profile`.
4. **Fix Missing Schema Model & Column Drift in `tenant-rls-repository.ts`**:
   - Add `durable_saga_state` to `schema.prisma` (or refactor `PanopteshOperationalRepository` at `tenant-rls-repository.ts:1725`, which currently queries non-existent `durable_saga_state`!).
   - Fix `folio_ledger_entry` column drift (`tenant-rls-repository.ts:1480-1482` queries `window_number`, `line_type`, `gross_amount_try` vs `schema.prisma:1901-1935` `folio_window_id`, `posting_code`, `debit_try`/`credit_try`) and `night_audit_run_log` column drift.
5. **Preserve PostgreSQL `ENUM` Types & Required Numerics in `scripts/rebuild-test-db.mjs:185-186, 231-235`**:
   - Emit `CREATE TYPE timeshare_legal_regime_enum AS ENUM (...)` instead of erasing Prisma enums to unconstrained `TEXT`, and stop injecting `DEFAULT 0` onto required financial `Decimal` columns that have no `@default` in `schema.prisma`.
6. **Harden Triggers, GiST & RLS in `packages/db/src/apply-constraints.ts`**:
   - Change `trg_ai_action_proposal_finality` (`L193-195`) from `BEFORE UPDATE` to `BEFORE UPDATE OR DELETE` so terminal AI proposals cannot be deleted.
   - Add `tenant_id WITH =` and `WHERE (status NOT IN ('CANCELLED', 'VOIDED'))` to all spa GiST exclusions (`L198-229`), and reconcile `canonical-table-registry.ts` (`hasGistExclusion: true` on `physical_unit`, `unit_inventory_day_lock`, `geothermal_refill_slot_token`) with actual DDL.
   - Add explicit `USING (...) WITH CHECK (...)` on all 153 base-table RLS policies (`L247-254`), enforce `app.allowed_vkn_ids` on VKN-bearing fiscal tables (`folio_window`, `folio_ledger_entry`, `gib_ubl_invoice`, `accounting_journal_header`), and wire `pg_uuidv7()` (`L107-116`) as `@default(dbgenerated("pg_uuidv7()"))` where UUIDv7 ordering is required.
7. **Refactor `metric-catalogue.ts` & `apply-constraints.ts:350` BEFORE Removing Any Alias Columns**: Explicitly map every alias column (`id`, `check_id`, `contract_id`, `task_id`, `order_id`, `suite_id`, `item_id`, `debit_amount_try`, `credit_amount_try`) to its canonical PK/column in `metric-catalogue.ts` so `metric-catalogue-sql-alignment.test.ts` stays 100% green.

---

## Layer 3 Review: `LAYER-03-LIVE-RELATIONAL-DB-QUERYING-AND-PERSISTENCE.md`

### (A) Coverage Score & Honest Architectural Verdict — **28% Coverage (Critical Architectural Failure)**
`LAYER-03` is the single most misleading document in `/docs/remediation-plans-9-layers/`. Compare what `00-MASTER:17` claims vs. what `LAYER-03` actually instructs:

- **What `00-MASTER:17` Promises**: *"Eliminate the 3 divergent RAM stores; replace `panoptesh_runtime` Base64 JSONB blob dumps and full-table `DELETE` loops with transactional relational reads/writes directly against the 153 canonical `public.*` PostgreSQL tables."*
- **What `LAYER-03` (`§2.2–§2.4`, `lines 80-155`) ACTUALLY Instructs**:
  1. **Still ZERO `pg` / `@prisma/client` Connection Pool**: Continues spawning a brand-new OS child process (`execFile('psql')` / `execFileSync('psql')`) on every persistence flush (`live-postgres-write-through-adapter.ts:153-223`)! Under 20 concurrent front-desk, POS, and mobile requests, spawning `psql` processes per mutation causes severe process-fork thrashing, race-condition overwrites, and zero interactive SQL transaction support.
  2. **Still Reads 100% From RAM Singletons**: Neither `/rpc/*` nor `/api/pms/*` nor `/workflows/*` executes a single `SELECT` against `public.*` during live operation! `TenantLiveRouterState` and `StatefulResortOperationalDatabase` remain in-memory JS objects.
  3. **Triples the `panoptesh_runtime` Base64 JSONB Mega-Blob (`§2.4 lines 122-155`)**: Instead of deleting `panoptesh_runtime.tenant_state_snapshots`, `LAYER-03` expands `serializeLiveStateToSnapshot()` from 11 arrays to **all 31 arrays** Base64-encoded into a single PostgreSQL row on every click!
  4. **Keeps the Duplicate `panoptesh_runtime.relational_*` Shadow Schema (`§2.2 lines 84-101`)** AND tacks on a **3rd redundant write copy** (`persistToCanonicalPublicTablesSql`, `lines 102-112`) touching only ~11 tables wrapped in:
     ```sql
     DO $$ BEGIN
       ...
     EXCEPTION WHEN OTHERS THEN
       RAISE WARNING 'Canonical public sync diagnostic: %', SQLERRM;
     END $$;
     ```
     **Wrapping canonical database writes in `EXCEPTION WHEN OTHERS THEN` is an anti-pattern of the highest order**: it guarantees that every foreign-key violation, check constraint failure, GiST overlap rejection, and syntax bug in `public.*` is **silently swallowed** while RAM claims `200 OK`!

### (B) Zero-Context Hydrogen Executor Loophole & Hallucinated-Identifier Audit
1. **FATAL: 6 Hallucinated `public.*` Table Names in `§1.4`, `§2.2`, and `§3` (`lines 17, 81, 107-110, 167`)!**
   None of these 6 table names written in `LAYER-03` exist anywhere in `packages/db/prisma/schema.prisma`:

   | `LAYER-03` Line(s) | Hallucinated `public.*` Table Name in `LAYER-03` | Actual Canonical Table in `schema.prisma` |
   | :---: | :--- | :--- |
   | 81, 108 | `public.legal_entity_seller_vkn` | **`public.legal_entity_vkn`** (`schema.prisma:233`) |
   | 81, 108 | `public.building_block_master` | **`public.campus_building_block`** (`schema.prisma:270`) |
   | 81, 108 | `public.room_category_master` | **`public.unit_category`** (`schema.prisma:852`) |
   | 17, 81, 108, 167 | `public.physical_room_unit` | **`public.physical_unit`** (`schema.prisma:875`) |
   | 17, 81, 109 | `public.guest_golden_profile` | **`public.golden_profile`** (`schema.prisma:1185`) |
   | 81, 109 | `public.rate_plan_master` | **`public.rms_rate_plan`** (`schema.prisma:1009`) |

   **Watch how the two bugs in `LAYER-03` combine**: the executor writes `INSERT INTO public.physical_room_unit ...` inside `DO $$ BEGIN ... EXCEPTION WHEN OTHERS THEN ... END $$;` (`line 105`), PostgreSQL throws `42P01: relation "public.physical_room_unit" does not exist`, the `EXCEPTION WHEN OTHERS` block **silently eats the error**, and then the verification test at `line 167` (`SELECT count(*) FROM public.physical_room_unit`) crashes!
2. **Hallucinated `panoptesh_runtime` Shadow Table Names (`§2.2 line 85`)**:
   - Plan cites `panoptesh_runtime.relational_folio_lines`, `relational_spa_bookings`, and `relational_ftr_dossiers`. In `live-postgres-write-through-adapter.ts:340-445`, the actual tables are `relational_stays`, `relational_kds_tickets`, and `relational_spa_appointments` (`relational_folio_lines` and `relational_ftr_dossiers` do not exist).
3. **Misdiagnosed Double-Mutation Call Site (`§1.1` & `§2.1`, `lines 14, 30-56`)**:
   - Plan claims the double mutation happens because `EdgeApiServer.executeRpc` AND `persistent-router-bridge.ts:1946` both call `RouterStateSynchronizer.synchronizeExecution()`.
   - **Actual source code reality**: The FIRST mutation happens inside **`baseEnvelope()` at `apps/edge-api-server/src/routers/domain-router-handlers.ts:146`** (`synchronizeRouterProcedureExecution(ctx, input, baseResp)`), which is called from `DomainRouterEngine.dispatch` (`domain-routers.ts:1227-1234`) where **`ctx` has NO `rpcId` AND NO `tenantId`**—so `baseEnvelope()` mutates `'default-tenant'` first, and then `persistent-router-bridge.ts:1946` mutates `'TENANT-NARVEN-01'` second! Adding `executedRpcIds` inside `RouterStateSynchronizer` without removing `synchronizeRouterProcedureExecution` from `baseEnvelope()` (`domain-router-handlers.ts:146`) leaves `'default-tenant'` ghost-mutated on every call and has `undefined` `rpcId` on the first pass!

### (C) Exact Required Additions & Corrections for `LAYER-03`
1. **Install `pg` (via `pnpm add pg @types/pg` in `packages/db`, hardlinked from PNPM store) and Replace `execFile('psql')`**:
   - Wire `PanopteshOperationalRepository` (`packages/db/src/tenant-rls-repository.ts`, which already defines `SqlExecutor` parameterized `$1..$n` SQL!) to a real `pg.Pool` wrapping every request in `BEGIN; SET LOCAL app.current_tenant_id = $1; SET LOCAL app.allowed_vkn_ids = $2; ... COMMIT;`.
2. **Retire `panoptesh_runtime` (`tenant_state_snapshots` + `relational_*`) and `GRANT ... TO PUBLIC`**:
   - Remove `GRANT USAGE ON SCHEMA panoptesh_runtime TO PUBLIC` and `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES ... TO PUBLIC` (`live-postgres-write-through-adapter.ts:268, 450-451`), which currently let `ai_copilot_ro` bypass all RLS/PII boundaries.
   - NEVER wrap canonical `public.*` `INSERT`/`UPDATE` statements in `EXCEPTION WHEN OTHERS THEN`! Database constraint violations (`23505` unique, `23503` FK, `23P01` GiST overlap, `P0001` trigger) MUST propagate to HTTP `409`/`422` errors.
   - Fix all 6 table names to exact `schema.prisma` names (`legal_entity_vkn`, `campus_building_block`, `unit_category`, `physical_unit`, `golden_profile`, `rms_rate_plan`).
3. **Eliminate the Dual RAM Stores (`StatefulResortOperationalDatabase` vs `TenantLiveRouterState`) & `baseEnvelope()` Ghost Mutation**:
   - Delete `synchronizeRouterProcedureExecution(ctx, input, baseResp)` from `baseEnvelope()` (`apps/edge-api-server/src/routers/domain-router-handlers.ts:146`) and propagate `tenantId` + `rpcId` cleanly through `DomainRouterEngine.dispatch` (`domain-routers.ts:1227-1234`).
   - Collapse `StatefulResortOperationalDatabase` (`stateful-resort-database.ts`) and `TenantLiveRouterState` (`router-state-synchronizer.ts`) into thin domain services backed by `PanopteshOperationalRepository` SQL reads/writes with `LIMIT`/`OFFSET` pagination and optimistic concurrency (`revision = revision + 1 WHERE revision = $expected`).
4. **Persist Currently Unpersisted Gateway Routes**:
   - Wire `handleWorkflow` (`http-rpc-gateway.ts:7538-8059`, including `maker-checker/approve`), `handleSaga` (`L7327-7533` -> `durable_saga_state`), `handleOfflineRoute` (`L5070-5208`), and `handleCutoverRoute` (`L4476-4592`) to transactional PostgreSQL persistence.
5. **Fix Offline HLC Sync & GodView Persistence (Currently Orphaned Across All 9 Layers!)**:
   - `apps/edge-api-server/src/offline/wan-partition-sync-controller.ts:280-286, 379-383, 456-458`: Stop falling back to already-synced `queuedOfflineMutations` when `pendingEdgeMutations.length === 0` (which duplicates `FINANCIAL_POSTING` lines onto `liveFolios` without updating `totalBalanceMoney`!), stop resolving `conflicts[0]` when `conflictId` is unknown (`L456-458`), replace string `localeCompare` with real `(wallTimeMs, logicalCounter, nodeId)` HLC tuple comparison, and remove hardcoded `DEFAULT_PASSPHRASE_KEY_HEX` (`offline-downtime-pack.ts:75-76`, plus mixed-mutation batch bug at `L214-216`).
   - `apps/edge-api-server/src/godview/godview-flight-recorder.ts:168-289, 432-503`: Bound/persist snapshots to `godview_command_wall_snapshot`, apply real compression (`zlib.gzipSync`/`zstd`) instead of raw JSON in `widgetPayloadsZstd` (`L289`), fix `'work_order_dispatch'` -> `'engineering_work_order'` (`L465`), and unify with `domain-router-handlers.ts:2383-2459`.

---

## Layer 4 Review: `LAYER-04-FRONT-OFFICE-CORE-WORKSTATIONS-PMS-01-03-05-10.md`

### (A) Coverage Score & Honest Architectural Verdict — **58% Coverage**
- **What It Genuinely Solves**:
  - Deletes `portal-server.tsx:5186-5237` hardcoded 4-night / Room-103 Look-to-Book fallback and `L5502-5540` 2-line dummy `Sample Invoice Content` PDF.
  - Adds dirty-room (`HOUSEKEEPING_ROOM_NOT_INSPECTED`) and reservation overlap (`ROOM_DATE_OVERLAP_CONFLICT`) guards on `POST /api/pms/tape-chart-move` (`http-rpc-gateway.ts:3478+`).
  - Unifies `PMS-10` Night Audit action enum (`'RUN_FULL_AUDIT_CLOSURE'` + `'EXECUTE_EOD_ROLLOVER'`) and replaces empty-string SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` with a real Merkle root (`http-rpc-gateway.ts:4013-4044`).
  - Adds structured `sharers[]` KBS occupancy check-in (`PMS-03`) and dynamic `folioId` switching + server-side `fxAmount * tcmbExchangeRate` (`PMS-05`).
- **What Remains a Fake / Opt-In Band-Aid**:
  1. **Opt-In Pre-Flight Discrepancy Gate (`§2.3 line 170`)**:
     Look at the exact condition in `LAYER-04`:
     ```ts
     if (openDiscrepancies.length > 0 && body['forceOverrideDiscrepancies'] !== true) {
       if (body['enforcePreflightGate'] === true) { return 409 ... }
     }
     ```
     **Why is `enforcePreflightGate === true` an opt-in request parameter?!** When a night auditor clicks `"Run Night Audit"` in `PMSScreens.tsx:3145`, the browser does **not** pass `enforcePreflightGate: true`, meaning Night Audit **still rolls the business date right past unresolved `SLEEP` / `SKIP` discrepancies by default**! It only blocks when a test explicitly passes `enforcePreflightGate: true`!
  2. **Opt-In Cross-VKN Fiscal Boundary (`§2.4 line 199`)**:
     Plan §2.4 says: *"and `enforceStrictVknIsolation === true`, reject with HTTP `422 CROSS_VKN_FISCAL_BOUNDARY_VIOLATION`"*. Under Turkish VUK, transferring a Thermal Health (`VKN-HEALTH`) charge onto a Tourism Hotel (`VKN-HOTEL`) folio window without inter-company invoicing is **always** illegal—never an opt-in flag!

### (B) Zero-Context Hydrogen Executor Loophole & Missed UI/DOM Bugs
1. **`PMS-01` Hardcoded July 2026 Horizon vs November 2026 `businessDate` (`PMSScreens.tsx:379-390` & Plan `§2.2 lines 95, 100`)**:
   - `00-MASTER:18` promised *"align `PMS-01` Tape Chart to live `businessDate`"*, yet `LAYER-04` §2 **completely forgets to replace `stayDateColumns` (`2026-07-14..23` at `PMSScreens.tsx:379-390`)**, and worse, Plan `§2.2` (`lines 95, 100`) hardcodes `'2026-07-15'` and `'2026-07-19'` as default fallback dates inside `http-rpc-gateway.ts`!
2. **Missing `<input name="fxAmount">` in `openFolioPaymentModal` (`hospitality-client-runtime.ts:1601-1672`)**:
   - Plan `§2.4` (`line 201`) computes `fxAmount * tcmbExchangeRate` on the backend, **but never adds an `fxAmount` input or TCMB live rate preview to `openFolioPaymentModal` (`hospitality-client-runtime.ts:1601-1672`)**! A human cashier selecting `EUR` in the browser modal still has nowhere to type `200.00 EUR`!
3. **HTML Table `colSpan` Corruption & Broken `±7d` Panning in `PMS-01` (`PMSScreens.tsx:837-859` & `hospitality-client-runtime.ts:1049-1091, 1158-1220, 2611-2618`)**:
   - `Prev 7d` / `Next 7d` buttons (`PMSScreens.tsx:837-859`) omit `data-delta-days="-7"` / `"7"`, so `hospitality-client-runtime.ts:2611-2618` shifts by `±1` day; `/api/pms/tape-chart-state` (`http-rpc-gateway.ts:2691-2706`) cycles a fake `[88, 91, 94...]` occupancy array; `rebuildTapeChartGridDom` (`L1049-1091`) forces `colSpan = 1` on multi-night stays; and drag-drop (`L1158-1160`) / `resizeTapeChartStay` (`L1213-1220`) mutate `parentTd.colSpan` without adding/removing sibling `<td>` cells, breaking column alignment across the entire row.
4. **Client DOM Split-Folio Bug & `FOL-001` vs `FOLIO-1001` Mismatch (`hospitality-client-runtime.ts:1548-1574` & `PMSScreens.tsx:1875-1882, 2134, 2143`)**:
   - After `SPLIT_BY_PERCENT`, `hospitality-client-runtime.ts:1548-1574` appends the **full un-split `amtVal`** to the target window DOM table while leaving the source window row untouched, and `PMSScreens.tsx:2134, 2143` stamps `data-folio-id="FOL-001"` while `StatefulResortOperationalDatabase` keys folios as `FOLIO-1001` (`DEFAULT_TAX_WATERFALL` at `L1875-1882` also stays static `14616.00 TRY`).

### (C) Exact Required Additions & Corrections for `LAYER-04`
1. **Make Pre-Flight Discrepancy Blocking & Cross-VKN Fiscal Isolation Mandatory by Default**:
   - Delete `if (body['enforcePreflightGate'] === true)` (`§2.3 line 170`): block EOD rollover with `409 NIGHT_AUDIT_PREFLIGHT_DISCREPANCY_BLOCK` **unconditionally** whenever unresolved `SLEEP`/`SKIP` discrepancies exist unless a supervisor with `NIGHT_AUDIT_FORCE_OVERRIDE` permission explicitly passes `forceOverrideDiscrepancies: true` + `overrideReasonCode` (update any legacy happy-path EOD tests to resolve discrepancies first!).
   - Delete `enforceStrictVknIsolation === true` (`§2.4 line 199`): enforce `sourceWindow.sellerVkn === targetWindow.sellerVkn` **unconditionally** on every folio transfer/split unless routed via an explicit `136`/`336` inter-company clearing voucher.
2. **Fix `PMS-01` Date Horizon, Panning, `colSpan` Rebuilding, Header KPIs & 500-Room Scale**:
   - Derive `stayDateColumns` (`PMSScreens.tsx:379-390`) dynamically from `liveState.businessDate` (`-1d` to `+13d`), add `data-delta-days="-7"` / `"7"` to `PMSScreens.tsx:837-859`, replace the fake `[88, 91, 94...]` occupancy array in `http-rpc-gateway.ts:2691-2706` with real room-night counts, fix `rebuildTapeChartGridDom` / `resizeTapeChartStay` (`hospitality-client-runtime.ts:1049-1220`) to compute exact `[arrival, departure)` `colSpan`s and balance `<td>` cells per row, replace hardcoded `ADR: 4,850.00 TRY | RevPAR: 4,462.00 TRY` / `(512 Campus Cap)` / `718m remaining` (`PMSScreens.tsx:945-958`) with live metrics, and support virtualized rendering + block/wing filtering across all 500+ resort units.
3. **Fix `PMS-05` Client Modals, `FOLIO-1001` IDs & Tax Waterfall**:
   - Add `<input name="fxAmount">` + live TCMB exchange rate display to `openFolioPaymentModal` (`hospitality-client-runtime.ts:1601-1672`) when currency `!== 'TRY'`.
   - Re-render both source and target folio window tables + `DEFAULT_TAX_WATERFALL` (`PMSScreens.tsx:1875-1882`) from the server's updated `windowBalances` and `lines` response in `openFolioSplitTransferModal` (`hospitality-client-runtime.ts:1548-1574`), and unify `FOL-001` vs `FOLIO-1001` (`PMSScreens.tsx:2134, 2143`).
4. **Upgrade `PMS-03` Group Rooming Import Modal (`hospitality-client-runtime.ts:1966-1968`)**:
   - Replace the single-line `<input type="text">` demanding raw JSON with a `<textarea>` + CSV/TSV/Excel-paste parser (`GuestName, TCKN/Passport, BirthDate, RoomNumber, Arrival, Departure`) so front-desk agents can actually import tour-operator rooming lists.

---

## Layer 5 Review: `LAYER-05-THE-192-DEPARTMENT-AND-CATALOGUE-SCREENS.md`

### (A) Coverage Score & Honest Architectural Verdict — **35% Coverage**
- **What It Genuinely Solves**:
  - Fixes `jsx-runtime.ts:198` (`defaultValue` -> `value`, `defaultChecked` -> `checked`, `maxLength`/`minLength`/`readOnly`/`tabIndex`/`colSpan`/`rowSpan`).
  - Fixes `postJson` (`hospitality-client-runtime.ts:361-376`) so HTML fallback responses don't return `{ ok: true }`, and routes `<form action="/api/...">` (`L2930-2948`) to `form.getAttribute('action')`.
  - Connects 5D Spa conflict detection (`domain-router-handlers.ts:1883`) to `liveSpaBookings`, wires dynamic KDVK Art. 13/l flags (`L1999-2021`), and fixes `M14` Weibull `-Math.log(1 - targetFailureProb)` (`hospitality-models-m01-to-m20.ts:1096`).
- **What Remains an Architectural Illusion**:
  1. **Zero Client Reactive Runtime — Stripped Event Closures Still Broken (`jsx-runtime.ts:182-196`)**:
     `jsx-runtime.ts` still strips every `onClick`/`onChange` function prop into inert `data-has-onclick="true"` attributes! Interactive controls in `FinanceAndStatutoryScreens.tsx:1310, 1337, 1378` (`ReportCatalogueStudioScreen`), `ExecutiveAndDeptScreens.tsx:150, 205-221` (`GodViewCommandWallScreen`), etc. remain dead unless covered by a hardcoded selector in `hospitality-client-runtime.ts`.
  2. **Selector #12 Fake Toast Catch-All Is NOT Removed (`hospitality-client-runtime.ts:2896-2924`)**:
     `00-MASTER:19` promised *"eliminate Selector #12 fake success toasts"*, yet `LAYER-05` §2 never touches `hospitality-client-runtime.ts:2896-2924`!
  3. **150 Template Screens Stay 1-Form-Per-Dept Cookie-Cutters (`§2.5`)**:
     Adding 20 department-level rules in `/api/screen-action` (`1 rule shared across ~8–12 screens`) lets a 40-scenario Playwright test pass `1 primary + 1 negative` POST per department, while leaving the 150 screens in `Depts01To20CompleteScreens.tsx` with the exact same 4-card / 2-hardcoded-row boilerplate instead of domain-specific multi-record tables, search/filter bars, and row-level edit/delete workflows.

### (B) Zero-Context Hydrogen Executor Loophole & Hallucinated-Identifier Audit
1. **HTML5 `<textarea>` Bug in `jsx-runtime.ts` (`§2.1 lines 45-51`)**:
   - Plan §2.1 instructs the executor to render `defaultValue` as `value="..."` on **every** JSX element! In HTML5, `<textarea value="foo"></textarea>` is **invalid and renders an empty textarea** (`<textarea>` has no `value` attribute; its initial value must be emitted as escaped child text inside `<textarea>...</textarea>`), and `<select defaultValue="X">` must set `selected` on matching `<option value="X">` children!
2. **Wrong Router Name in `§1.4` & `§2.3` (`lines 17, 102`)**:
   - Plan refers to `thermalSpa5d.bookFiveDimensionalSpaSlot`, whereas in `apps/edge-api-server/src/routers/domain-router-handlers.ts:112` (`ROUTER_DEPT_META`) the actual router name is **`spaFiveDGrid`**!
3. **Client-Side Stored/DOM XSS Sinks Completely Missed (`hospitality-client-runtime.ts:457, 550-575, 780, 810, 1345-1797, 1837-1968`)**:
   - Guest names, room notes, folio remarks, and modal titles are concatenated unescaped directly into `innerHTML` across `openModal`, `openRoomModal`, `openGuestProfileModal`, `openFolioSplitTransferModal`, `openFolioPaymentModal`, and `openFolioVoidRebateModal`. A guest name containing `<img src=x onerror=...>` executes arbitrary JS in the front-desk session!

### (C) Exact Required Additions & Corrections for `LAYER-05`
1. **Handle `<textarea defaultValue>` and `<select defaultValue>` Properly in `packages/ui/src/jsx-runtime.ts:198-225`**:
   - If `tag === 'textarea'` and `props.defaultValue ?? props.value` is present, emit `escapeHtml(String(val))` as the element body instead of a `value=` attribute; if `tag === 'select'`, propagate `defaultValue`/`value` down to `<option selected>`.
2. **Eliminate Selector #12 Fake Toast Catch-All & Sanitize All `innerHTML` Sinks in `hospitality-client-runtime.ts`**:
   - Remove the fake success toast fallback in Selector #12 (`L2896-2924`) so unmapped buttons fail loudly in tests instead of faking `[OK] Action Recorded`, and add `escapeHtml()` around every dynamic interpolation in `L457–1968`.
3. **Fix Broken Screen Routing, Orphaned `switch` Cases, `F12` Hotkey & Wrong Procedure Aliases**:
   - `apps/web-enterprise/src/portal-server.tsx:232-356`: Reconcile the 16 non-catalogue `switch` cases (`EXEC-01`, `RPT-STUDIO`, `RMS-01`, `RMS-03`, `MICE-01`, `MICE-02`, `MED-02..04`, `REC-01,03,05`, `ENG-01,05,07`, `FNB-04`) with `SCREEN_CATALOGUE` (`RMS-01A`, `MICE-01A`, `ENG-01A`), and split `SPA-01`/`TS-04`/`WMS-04`/`OPS-01` so they stop rendering all 4 hubs stacked together in `<DepartmentHubScreens />`.
   - `portal-server.tsx:2405` vs `EnterpriseShell.tsx:287-293`: Fix `F12` hotkey selector mismatch (`fast-badge-switch-btn` vs `portal-fast-badge-switch-btn`).
   - `apps/edge-api-server/src/routers/domain-router-handlers.ts:2465-2726`: Fix semantically wrong procedure aliases (`depleteFefoLot` -> `getExpiringLotsReport` at `L2589`, `verifyKidsClubDualCustodianRelease` -> `registerKidsClubCheckIn` at `L2537`, `castGeneralAssemblyArsaPayiVote` -> `postMonthlyAidatAssessment` at `L2497`, `verifyAgencyProformaFiyatKontrol` -> `updateStopSaleRelease` at `L2470`).
   - `apps/web-enterprise/src/live-workbench-hydrator.tsx:1311-1341`: Replace raw `JSON.stringify(value).slice(0, 120)` dumps across the remaining 24 routers with typed tabular row renderers, and bind `Depts01To20CompleteScreens.tsx` tables to live PostgreSQL rows instead of static 2-row JSX arrays.
4. **Fix Unused Inputs & Persistence in `M01–M20` (`hospitality-models-m01-to-m20.ts`)**:
   - Incorporate currently ignored parameters (`maxConcurrentTours` in `M05:L549`, `spaAffinityScore` in `M09:L791`, `thermalTimeConstantHours` in `M13:L1030`, `floor` in `M15:L1113`), and persist `runNightlyAiLayer2Sweep` (`L2033`) outputs into `public.ai_action_proposal`.

---

## Layer 6 Review: `LAYER-06-SISTER-APPLICATIONS-POS-STAFF-PWA-AND-SUPERAPP.md`

### (A) Coverage Score & Honest Architectural Verdict — **54% Coverage**
- **What It Genuinely Solves**:
  - Fixes `:4101` `BY_SEAT` and `BY_ITEM` split-check math (`pos-kds-server.tsx:934-975`), removes hardcoded `value="1234"` from `PosAndKdsScreens.tsx:856`, and adds `POST /api/pos/transfer-or-merge-table`.
  - Hoists `DevremulkOwnerPortalController`, `DirectCommissionFreeIbeController`, and `InStayGuestWalletAndSpaController` to server-creation scope in `:4103` (`guest-superapp-server.tsx`), blocks duplicate owner ballots (`409`) and `>5%` proxy voting (`422` KMK Art. 31), and adds `POST /api/superapp/ibe-book-stay`.
- **CRITICAL Fake / Security Bug Introduced in `LAYER-06`**:
  1. **Fake String-Comparison "Payment Verification" in `:4103` Express Checkout (`§2.2 lines 138-156`)!**
     Read lines `138-156` of `LAYER-06` carefully:
     ```ts
     const paymentToken = String(body.paymentToken || body.vccToken || 'VCC_TOKEN_AUTHORIZED_01');
     const threeDsStatus = String(body.threeDsStatus || 'AUTHENTICATED_3DS_OK');
     if (paymentToken === 'DECLINED_TOKEN' || paymentToken === 'INVALID' || threeDsStatus === 'FAILED') {
       return sendJson(res, 402, { ok: false, errorCode: 'PAYMENT_AUTHORIZATION_DECLINED', ... });
     }
     ```
     **That is a textbook test-passing fake!** If a guest (or attacker) sends `{}` (empty body!) or `paymentToken: "anything-at-all"`, `paymentToken` defaults to `'VCC_TOKEN_AUTHORIZED_01'`, `threeDsStatus` defaults to `'AUTHENTICATED_3DS_OK'`, it **never calls `TurkishBank3DSecureVposClient` or `pci-tokenization-vault`**, and it **still zeroes out `store.folioBalanceTry = '0.00'` for free**—failing ONLY when a Playwright test sends the magic string `'DECLINED_TOKEN'`!

### (B) Zero-Context Hydrogen Executor Loophole & Hallucinated-Identifier Audit
1. **Hallucinated Controller Name in `:4102` (`§1.2 line 15`)**:
   - Plan names `ValetBellboyLuggageController` in `apps/staff-mobile-pwa/src/index.ts`. The actual exported classes in `apps/staff-mobile-pwa/src/index.ts` are **`BellboyLuggageAndBuggyController`**, **`OfflinePwaMutationOutbox`**, and **`EmergencyMusterRollCallController`**!
2. **Specs Promised in `00-MASTER` & `§1` Completely Missing from `§2` Implementation Details**:
   - **`POST /api/superapp/guest-auth-otp` (`§1.3 line 16`)**: Mentioned in the problem table, **0 lines of implementation in `§2`**!
   - **24/52-Period Calendar, Aidat Interest & Exchange Matching (`00-MASTER:20`)**: `calculatePeriodDates`, `calculateAidatBalanceWithInterest`, and `matchExchangeProposal` (`apps/guest-owner-superapp/src/index.ts:382-515`) have **0 lines of implementation in `§2`**!
   - **`BY_AMOUNT` (`CUSTOM_AMOUNTS`) POS Split (`00-MASTER:20`)**: `§2.1` (`lines 40-95`) implements `BY_SEAT` and `BY_ITEM`, **omitting `BY_AMOUNT`**, and still provides no route or UI to tender/settle individual sub-checks (`Sub-Check 1` Cash, `Sub-Check 2` Room Charge).
3. **Hardcoded `totalOwners = 3` & Unseeded Ballots in `:4103` (`guest-superapp-server.tsx:1393`)**:
   - Hoisting `new DevremulkOwnerPortalController()` fixes per-request wipeout, **but** `guest-superapp-server.tsx:1393` still passes hardcoded `totalOwners = 3` into `tallyResolutionVotes` and never hydrates pre-existing `store.assemblyBallots` into `ownerPortalController` at startup!

### (C) Exact Required Additions & Corrections for `LAYER-06`
1. **Replace the Fake `'DECLINED_TOKEN'` Check in `:4103` Express Checkout (`§2.2`) With Real Cryptographic 3D Secure + PCI Vault Clearing**:
   - Require a non-empty signed bank 3DS callback/auth payload verified via `TurkishBank3DSecureVposClient` (Layer 7) or `POST /api/pci/proxy-charge` on `pci-tokenization-vault` (Layer 8) for the exact `store.folioBalanceTry` kuruş amount before zeroing the guest's folio and posting a `PAYMENT` ledger entry on `:4100`.
2. **Connect Static Sister-App UI Tables to Live Server State**:
   - **`:4101` (`PosAndKdsScreens.tsx` & `pos-kds-server.tsx`)**: Replace static `DEFAULT_POS_CHECK_LINES` (`1,400.00 TRY` at `L926-948`) and static `DEFAULT_KDS_TICKETS` (`TKT-201..203` at `L1219-1308`) with live `store.checks` / `store.kdsTickets`; make floor-table click (`L460-485`) load that table's actual items; make `open-check` (`L717-742`) append items instead of overwriting `chk.items` with 1 item; make `void-or-comp-item` (`L873-875`) target the selected line instead of hardcoded `PLU-101`; add `BY_AMOUNT` split + per-sub-check settlement; and implement real Service Worker + `IndexedDB` offline queue (`pos-kds-server.tsx:206-210`).
   - **`:4102` (`staff-pwa-server.tsx` & `StaffMobileScreens.tsx`)**: Persist `OfflinePwaMutationOutbox` in browser `IndexedDB` (not volatile `window.__staffOfflineQueue` wiped on reload!), fix client DOM XSS in `row.innerHTML` (`L475-481, 534-540`), differentiate `/valet` from `/pool-plant` (`L1066-1135`), replace hardcoded `"Offline Outbox: 3 queued"` (`StaffMobileScreens.tsx:464, 505`), and wire `BellboyLuggageAndBuggyController` + `EmergencyMusterRollCallController` to HTTP endpoints.
   - **`:4103` (`guest-superapp-server.tsx` & `GuestSuperAppScreens.tsx`)**: Implement `POST /api/superapp/guest-auth-otp` (verified stay/deed session binding instead of unrestricted `G-101` default), wire `calculatePeriodDates` / `calculateAidatBalanceWithInterest` / `matchExchangeProposal` (`index.ts:382-515`), update `remainingBalanceTry` after `aidat-mahsup` (`10500.00` currently frozen), and compute `totalOwners` dynamically from deeded contracts.
3. **Fix All `404` PWA Manifest Icons Across `:4100`–`:4103`**:
   - Serve valid PNG/SVG icons at `/icon-192.png` (`:4100`), `/icons/pos-192.png` (`:4101`), `/icons/staff-192.png` (`:4102`), and `/icons/icon-192.png` + `/icons/icon-512.png` (`:4103`).

---

## Layer 7 Review: `LAYER-07-EXTERNAL-STATUTORY-OTA-AND-ERP-CONNECTORS.md`

### (A) Coverage Score & Honest Architectural Verdict — **44% Coverage**
- **What It Genuinely Solves**:
  - Adds `buildGibEAdisyonUblTrXml` and `buildGibEIrsaliyeDespatchAdviceXml`, KBS XML escaping + OASIS WS-Security `<wsse:Security>`, `SejourB2bTourOperatorClient`, `ChannelManagerWebhookDeduplicator`, `TurkishBank3DSecureVposClient` (`Payten/Nestpay` hash + POS Valor), and Logo OAuth2 expiry refresh + pagination + `CANDEDUCT: 1` (`9/10` tevkifat).
- **CRITICAL Fakes & Protocol Bugs Left Behind**:
  1. **The Biggest Connector Fake in the Repo (`http-rpc-gateway.ts:4623-4833`) Is Completely Untouched!**
     In `apps/edge-api-server/src/http-rpc-gateway.ts:4623-4833`, `handleOutboxRoute('dispatch-all')` passes an inline **`loopbackFetchImpl`** that intercepts KBS, GİB, Logo, and SanTSG HTTP calls in RAM and returns fabricated `200 OK` XML/JSON acknowledgments without ever touching a socket! In addition, `submitDualKbsNotification` (`connector-tr-statutory/src/index.ts:275`) and `pushNightAuditMahsupToLogo` (`connector-logo-rest/src/index.ts:296-304`) still silently return `acknowledged: true` / `ACK_CREATED` whenever optional `transmitter`/`client` args are omitted!
  2. **Broken Regex "XML-C14N" on Inherited Namespaces (`§2.1 lines 30-36`) & Ephemeral `generateKeyPairSync` (`connector-tr-statutory/src/index.ts:550-625`)**:
     - Plan §2.1 strips inter-tag whitespace and sorts local attributes, claiming W3C `http://www.w3.org/TR/2001/REC-xml-c14n-20010315`. **Fatal XML-DSig flaw**: in `connector-tr-statutory/src/index.ts:852-1004`, `xmlns:ds="http://www.w3.org/2000/09/xmldsig#"` is declared on an ancestor element, NOT on `<ds:SignedInfo>`. Under W3C C14N 1.0, canonicalizing the `<ds:SignedInfo>` node-set **must render in-scope ancestor `xmlns:*` declarations onto `<ds:SignedInfo>`**, otherwise every real GİB XAdES-BES signature validator rejects the digest!
     - `00-MASTER:21` promised persistent PKCS#12/PEM Mali Mühür loading, **but `LAYER-07` §2.1 forgot to specify it**, leaving `crypto.generateKeyPairSync('rsa')` running on every boot (`L550-625`), plus hardcoded seller VKN `'9990001111'` (`L861, 876`) and hardcoded single line `'Otel Konaklama Hizmeti'` (`L939-949`)!
  3. **Non-Standard Proprietary ASN.1 Tuple Instead of RFC 3161 CMS `SignedData` (`§2.2 line 73`)**:
     - Concatenating `[statusGrantedDer, tsqDerBuffer, rsaSignatureBitStringDer]` is a custom 3-element ASN.1 `SEQUENCE` signed with a locally generated keypair (`KAMU_SM_TSA_RSA_PRIVATE_KEY_PEM`), NOT an RFC 3161 `TimeStampResp` containing a PKCS#7/CMS `ContentInfo` (`1.2.840.113549.1.7.2` `SignedData` over `TSTInfo` `1.2.840.113549.1.9.16.1.4`), and fails any standard `openssl ts -verify` check!

### (B) Zero-Context Hydrogen Executor Loophole — **Hallucinated File Path!**
1. **Non-Existent File Path in `§1.3` (`line 16`)**:
   - Plan §1.3 targets `/Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/logo-gib-kbs-bridge.ts` (`465` lines). **That file does not exist!**
   - There are actually **two separate files** the executor must update:
     1. `/Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/integrations/logo-gib-kbs-bridge.ts` (`434` lines, `buildKbsXmlPayload` at `L104-129`), AND
     2. `/Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/index.ts` (`submitDualKbsNotification` at `L240-267` + `HttpKbsSoapTransmitter.buildSoap12Envelope` at `L151-164`)!

### (C) Exact Required Additions & Corrections for `LAYER-07`
1. **Delete `loopbackFetchImpl` in `http-rpc-gateway.ts:4623-4833` & Remove Optional-Transmitter Auto-Ack Fallbacks**:
   - Wire `handleOutboxRoute('dispatch-all')` to real `HttpKbsSoapTransmitter`, `HttpGibIntegratorClient`, `HttpLogoRestApiClient`, and `HttpSanTsgSoapClient` pointed at configured endpoint URLs (using `tools/hil-hardware-simulators` in test/dev cluster mode and failing closed with `503 CONNECTOR_ENDPOINT_UNCONFIGURED` when unset in production—never faking `acknowledged: true` when `transmitter`/`client` is omitted!).
2. **Fix Both KBS Files (`domain/.../logo-gib-kbs-bridge.ts` + `connector-tr-statutory/src/index.ts:151-267`), Mali Mühür Persistence & Multi-Line Invoice Builder**:
   - Load Mali Mühür keypair & X.509 certificate chain from env/file PEM/PKCS#12 (`MALI_MUHUR_CERT_PEM` / `MALI_MUHUR_KEY_PEM`), propagate in-scope `xmlns` declarations during `<ds:SignedInfo>` C14N, pass real tenant `sellerVkn` + multi-line folio postings into `buildFinalCheckoutInvoice` (`connector-tr-statutory/src/index.ts:861-949`), and format RFC 3161 `TimeStampResp` with real `TSTInfo` OID `1.2.840.113549.1.9.16.1.4` + CMS `SignedData`.
3. **Wire All 4 Logo REST Operations & Fix OData Filter Syntax (`connector-logo-rest/src/index.ts:316-666`)**:
   - Make `pushSalesInvoiceWithKonaklamaTax` (`L316-378`), `pushForeignOtaKdv2ReverseCharge` (`L388-444`), and `pullInboundBankWireAndEftPosBatch` (`L454-558`) actually execute HTTP requests via `HttpLogoRestApiClient` instead of returning synchronous local literals; remove fallback `'LOGO_SESSION_BEARER_TOKEN'` (`L612`); and parameterize/escape `queryByDocTrackNr` (`L619`) to match Logo Tiger REST `DOC_NUMBER eq '...'` filter syntax (`tools/hil-hardware-simulators/src/index.ts:270`).
4. **Consolidate OTA VCC Storage Into `pci-tokenization-vault` & Enforce Deduplication (`connector-ota-santsg/src/index.ts:280-289, 584-647`)**:
   - Delete the duplicate module-level `vccVaultStorage = new Map()` and hardcoded `'PANOPTESH_DEFAULT_CLUSTER_OTA_VCC_KEK_2026'` (`L281-289`) in favor of `pci-tokenization-vault`, and invoke `ChannelManagerWebhookDeduplicator` inside `processInboundOtaReservationWebhook` (`L590`) backed by PostgreSQL (`ota_inbound_reservation_queue`).

---

## Layer 8 Review: `LAYER-08-HARDWARE-DAEMONS-AND-PCI-SERVICES.md`

### (A) Coverage Score & Honest Architectural Verdict — **48% Coverage**
- **What It Genuinely Solves**:
  - Starts all 3 hardware/PCI daemons in `scripts/start-alpha-cluster.mjs`, adds bidirectional RFC 6455 WebSocket `decodeWsClientFrame` in `station-usb-bridge`, implements 2-pass DESFire EV3 AES-128 challenge-response math + Salto SHIP & Assa Abloy Visionline frame builders, adds ECDH P-256 GMP-3 session encryption + `:9100` `DLE EOT` status byte, and adds `/api/pci/proxy-charge`.
- **What Remains Mocked or Vulnerable**:
  1. **PCI Tokenization Vault Is Still a Volatile RAM `Map` With Hardcoded Default Secrets (`apps/pci-tokenization-vault/src/index.ts:121, 123, 172-176, 497`)**:
     - Restarting `pci-tokenization-vault` wipes 100% of tokenized cards (`private tokens = new Map()`, `L121`)!
     - `startPciTokenizationVaultDaemon` (`L497`) still falls back to hardcoded `'PANOPTESH_PCI_DSS_HSM_MASTER_KEY_ENCRYPTION_KEY_2026'` (`L123`) and wraps DEKs with unauthenticated `aes-256-cbc` (`L172-176`).
     - Worse, `LAYER-08` `§2.3` (`lines 150-152`) **introduces a brand-new hardcoded fallback token** `'PCI_VAULT_INTERNAL_MTLS_SERVICE_TOKEN_2026'` AND leaves a request-body bypass (`body.authorizedAcquirerClearing !== true`)!
  2. **Zero Outbound TCP/TLS Socket Dispatch to Physical/Simulated LAN Hardware (`edge-lan-hardware-service/src/index.ts:326-405, 705-782, 1145-1314`)**:
     - `Gmp3FiscalDispatcher.dispatchFiscalReceipt` (`L326-405`) still never opens a TCP socket to `term.ip:term.port`; `EscPosPrinterRouter.routeTicket` (`L705-782`) still never connects to `targetPrinter.ip:targetPrinter.port`; `TurnstileController` (`L475`) and `AnprGateMatcher` (`L834`) still have zero HTTP routes on `startEdgeLanHardwareDaemon` (`L1145-1314`); and `station-usb-bridge` still listens on unencrypted `ws://` (`http.createServer` at `L5, 770`) instead of `wss://` TLS.
  3. **Cutover CLI & Cutover Cluster Controller Completely Orphaned**:
     - `tools/elektra-cutover-cli/package.json:11` (`node ./src/index.js` -> file doesn't exist) and `apps/edge-api-server/src/hardware/hardware-and-cutover-cluster-controller.ts:584-1003` (`180000.00 TRY === 180000.00 TRY` hardcoded cutover trial balance) belong right next to hardware cluster controllers yet are completely untouched across all 9 plans.

### (B) Zero-Context Hydrogen Executor Loopholes — **Guaranteed Runtime `TypeError` & `RangeError` Crashes!**
1. **CRITICAL: Wrong Option Keys & `.close()` vs `.stop()` Crash in `§2.1` (`lines 42-50`)!**
   Compare `LAYER-08` `§2.1` verbatim code against actual daemon exports:
   - `LAYER-08:42` passes `{ host, httpPort: 0, tcpEscPosPort: 0 }` and reads `edgeLanHandle.tcpEscPosPort` -> in `apps/edge-lan-hardware-service/src/index.ts:1035-1052`, the option is **`tcpPrinterPort`** (so `tcpEscPosPort: 0` is ignored and binds fixed port `9100`, colliding across parallel test runs!), the returned property is **`tcpPort`** (`edgeLanHandle.tcpEscPosPort` is `undefined`!), and the shutdown method is **`edgeLanHandle.stop()`** (calling `edgeLanHandle.close()` at `line 50` throws **`TypeError: edgeLanHandle.close is not a function`**!).
   - `LAYER-08:50` calls `usbBridgeHandle.close()` -> in `apps/station-usb-bridge/src/index.ts:717-725`, the returned handle only has **`usbBridgeHandle.stop()`** (`TypeError: usbBridgeHandle.close is not a function`)!
2. **CRITICAL: `crypto.timingSafeEqual` Buffer-Length `RangeError` Crash in `§2.3` (`line 151`)!**
   - Plan §2.3 writes: `crypto.timingSafeEqual(Buffer.from(authHeader), Buffer.from('Bearer ' + expectedServiceToken))`. In Node.js `node:crypto`, if `authHeader` is `""` or any length different from `'Bearer ' + expectedServiceToken`, **`crypto.timingSafeEqual` throws an uncaught `RangeError: Input buffers must have the same byteLength`**, crashing the request handler with `500` instead of returning `403`! Must check `bufA.byteLength === bufB.byteLength && crypto.timingSafeEqual(bufA, bufB)`.
3. **Hallucinated Function & Type Names in `§2.2` (`lines 99, 108`)**:
   - Plan casts to `DesfireEv3KeycardInput` (`line 99`) -> actual interface in `station-usb-bridge/src/index.ts:175` is **`KaleKeycardPayload`**.
   - Plan calls `parseOpticalMrzScan(...)` (`line 108`) -> does not exist! Actual parser in `station-usb-bridge/src/index.ts:577` is **`MrzDocumentParser.parseMrz(lines)`**.
4. **TCP Stream Fragmentation Bug in `decodeWsClientFrame(chunk)` (`§2.2 lines 74, 79`)**:
   - Passing raw TCP `chunk` directly to `decodeWsClientFrame(chunk)` fails whenever a frame spans two TCP packets or two frames arrive in one packet; `payloadLen === 127` (`64-bit` length) is unhandled; and `encodeWsTextFrame` (`station-usb-bridge/src/index.ts:747-758`) silently truncates frames `>= 65536` bytes.

### (C) Exact Required Additions & Corrections for `LAYER-08`
1. **Fix All Daemon Signatures in `§2.1` & `§2.2`**:
   - Use `{ host, httpPort: 0, tcpPrinterPort: 0 }`, read `edgeLanHandle.tcpPort`, and call `await edgeLanHandle.stop()` and `await usbBridgeHandle.stop()` (while `pciVaultHandle.close()` is correct for `pci-tokenization-vault/src/index.ts:505`).
   - Use `KaleKeycardPayload` and `MrzDocumentParser.parseMrz(lines)`, accumulate per-socket `rxBuffer` before decoding RFC 6455 frames, handle `payloadLen === 127`, and add `>= 65536` 8-byte extended length encoding in `encodeWsTextFrame`.
2. **Harden `pci-tokenization-vault` (`apps/pci-tokenization-vault/src/index.ts`)**:
   - Persist encrypted vault records (`ciphertext`, `iv`, `authTag`, `wrappedDek`, `panLast4`, `expiry`) to PostgreSQL (`payment_card_vault_token`) instead of volatile `new Map()`, switch DEK wrapping (`L172-176`) from `aes-256-cbc` to `aes-256-gcm`, fail fast in `NODE_ENV=production` if `PCI_HSM_KEK` or `PCI_VAULT_SERVICE_TOKEN` env vars are missing (removing hardcoded default strings and removing the `body.authorizedAcquirerClearing !== true` bypass), and guard `timingSafeEqual` with `byteLength` equality.
3. **Add Real TCP Socket Dispatch & Missing Endpoints in `edge-lan-hardware-service`**:
   - Dispatch ESC/POS byte buffers over `net.connect(targetPrinter.port, targetPrinter.ip)` (falling back to local `:9100` simulator in cluster tests), dispatch GMP-3 frames over TCP/TLS to fiscal ÖKC endpoints, and mount HTTP routes for `TurnstileController` (`/api/hardware/turnstile/*`) and `AnprGateMatcher` (`/api/hardware/anpr/*`).
4. **Add ElektraWeb Cutover CLI & Reconciliation Remediation (Currently Orphaned!)**:
   - Fix `tools/elektra-cutover-cli/package.json:11` (`tsx ./src/index.ts`), persist `importElektraMasterCrosswalk` (`tools/elektra-cutover-cli/src/index.ts:1-595`) into PostgreSQL `legacy_elektra_id_crosswalk`, and replace the hardcoded `180000.00 TRY === 180000.00 TRY` / `1505280.00 TRY` constants in `apps/edge-api-server/src/hardware/hardware-and-cutover-cluster-controller.ts:764-810` with real SQL `SUM` reconciliation against imported `folio_ledger_entry` and `b2b_cari_account` rows.

---

## Layer 9 Review: `LAYER-09-AUTHENTICATION-RBAC-AND-SESSION-SECURITY.md`

### (A) Coverage Score & Honest Architectural Verdict — **46% Coverage (4 Critical Security Bypass Holes Remain Open!)**
- **What It Genuinely Solves**:
  - Deletes the universal `for (const wsPin of STANDARD_WORKSTATION_PINS)` loop (`staff-auth-verifier.ts:681-688`), enforces 5-attempt lockout, validates `badgeUidHex`, clamps `allowedVknIds` for directory users, fixes empty-array `allowedBlockIds: []` / `allowedOutletIds: []` bypass (`action-registry.ts:2223-2246`), blocks Maker-Checker self-approval (`http-rpc-gateway.ts:7580-7625`), and moves `/workbench/:screenCode` natively into `portal-server.tsx`.
- **4 CRITICAL Security Showstoppers STILL LEFT WIDE OPEN in `LAYER-09`**:
  1. **Unauthenticated Default `GENERAL_MANAGER` SuperAdmin Remains Active on Both `:4100` and `:3000`!**
     - `LAYER-09` **never removes** `DEFAULT_PORTAL_ACTOR` (`portal-server.tsx:174-189, 3765`) or `DEFAULT_AUTHORIZED_GATEWAY_ACTOR` (`http-rpc-gateway.ts:979-989, 1133, 1219-1224`)! Any unauthenticated `curl http://localhost:4100/api/pms/night-audit` or `curl http://localhost:3000/rpc/...` with **zero cookies and zero headers** still executes as `GENERAL_MANAGER` (`roleBitmask: 0xFFFFFFFFFFFFFFFFn`, all VKNs `*`)!
  2. **Unsigned Unknown-`actorId` `SUPER_ADMIN` Header/Cookie Spoofing Still Works (`§2.2 lines 97-113`)!**
     - Read `§2.2` (`line 97`): *"Whenever the resolved `actor.id` exists in `CANONICAL_STAFF_DIRECTORY` (`const dirMember = getStaffDirectoryMember(actor.id)`): ... clamp `actor.roleCode`..."*
     - **Fatal Bypass**: What happens when an attacker sends unsigned `x-actor-context: {"id":"HACKER-999","roleCode":"GENERAL_MANAGER","isActive":true,"sgkVerified":true,"allowedVknIds":["*"]}` (or unsigned base64 JSON `Cookie: panoptesh_session=...` at `http-rpc-gateway.ts:1281-1286`, or `X-Actor-Id: HACKER-999` + `X-Role-Code: GENERAL_MANAGER` at `portal-server.tsx:3742-3763`)?! Because `"HACKER-999"` is **not** in `CANONICAL_STAFF_DIRECTORY`, `dirMember` is `undefined`, the entire `if (dirMember)` block is **skipped**, and the attacker gets full `GENERAL_MANAGER` access!
  3. **Production Empty-String Session HMAC Secret Vulnerability (`staff-auth-verifier.ts:68-78`) Completely Missed!**
     - In `packages/kernel/src/rbac/staff-auth-verifier.ts:68-78`, when `NODE_ENV === 'production'` and `PANOPTESH_SESSION_HMAC_SECRET` is unset, `SESSION_HMAC_MASTER_SEED` silently evaluates to `''` (`scryptSync('', 'panoptesh-narven-session-kdf-salt-v1', 32)`), allowing any external attacker to compute the exact deterministic production HMAC key offline and forge valid `panoptesh_session` cookies! Meanwhile `http-rpc-gateway.ts:1183` still hardcodes `'panoptes-session-secret-default'`.
  4. **Role Blocklist Mismatch (`RESTRICTED_FIELD_ROLES` vs Actual `D07_*` / `HK_MAID` Role Codes, `§2.2 lines 115-119`)!**
     - Instead of enforcing positive allowlist `can(actor, permissionKey, context)` on `/api/pms/*` and `/workflows/*`, Plan `§2.2` creates a 9-string blocklist `RESTRICTED_FIELD_ROLES = new Set(['HOUSEKEEPING_ATTENDANT', 'BELLBOY', 'VALET', 'WAITSTAFF', ...])`.
     - **Look at the actual `roleCode` values in `staff-auth-verifier.ts:331, 344, 391`**: they are **`'D07_HOUSEKEEPING_ATTENDANT'`**, **`'D09_POS_WAITER'`**, and **`'HK_MAID'`**—**none of which match `'HOUSEKEEPING_ATTENDANT'` or `'WAITSTAFF'`!** Even after implementing `§2.2` verbatim, `ACTOR-HK-01` (`D07_HOUSEKEEPING_ATTENDANT`) and `ACTOR-CLIENT-B-HK` (`HK_MAID`) will **still pass right through `RESTRICTED_FIELD_ROLES` and run Night Audit & Rebates!**

### (B) Zero-Context Hydrogen Executor Loophole — **Hallucinated Staff `USR-*` IDs & Wrong PIN Mapping!**
1. **NONE of the Staff IDs Cited Throughout `LAYER-09` (`§1.1`, `§1.3`, `§2.1`, `§3`, `lines 14, 16, 43, 170-173`) Exist in `staff-auth-verifier.ts`!**
   - `LAYER-09` repeatedly instructs the executor to test and map PINs for `'USR-EXEC-GM-01'`, `'USR-HK-MAID-01'`, `'USR-FO-CASHIER-01'`, and `'USR-FO-BELL-01'`.
   - In `packages/kernel/src/rbac/staff-auth-verifier.ts:183-412` (`CANONICAL_STAFF_DIRECTORY`), **zero IDs start with `USR-`!** The actual IDs and PINs are:
     - `'ACTOR-GM-PORTAL-01'` (PIN `'1234'`)
     - `'ACTOR-FO-CASHIER-01'` (PIN `'1234'` — whereas PIN `'4829'` belongs to `'ACTOR-FIN-CONTROLLER-01'` & `'ACTOR-WAIT-104'`, NOT FO Cashier!)
     - `'ACTOR-HK-01'` (`roleCode: 'D07_HOUSEKEEPING_ATTENDANT'`, PIN `'1234'`) and `'ACTOR-CLIENT-B-HK'` (`roleCode: 'HK_MAID'`, PIN `'9384'`)
   - If an executor rewrites PINs or assertions expecting `'USR-HK-MAID-01'` / `'USR-FO-CASHIER-01'`, existing auth tests in `tests/` will break and every lookup in `getStaffDirectoryMember('USR-HK-MAID-01')` will return `undefined`!

### (C) Exact Required Additions & Corrections for `LAYER-09`
1. **Fix All Staff IDs & Enforce Cryptographically Signed Sessions (Zero Unsigned Header/Cookie Trust!)**:
   - Replace all `'USR-*'` references in `LAYER-09` with the real `CANONICAL_STAFF_DIRECTORY` (`ACTOR-*`) IDs (and migrate staff accounts into PostgreSQL `public.iam_staff_user` with unique Argon2id / >=210,000-iter PBKDF2 hashes instead of 14 accounts sharing `'1234'` at 10,000 iterations).
   - Throw a startup fatal error if `PANOPTESH_SESSION_HMAC_SECRET` is unset or `< 32` chars in `NODE_ENV=production` (`staff-auth-verifier.ts:68-78`), and delete `'panoptes-session-secret-default'` in `http-rpc-gateway.ts:1183`.
   - **Reject all unsigned `x-actor-context`, `X-Actor-Id`, `X-Role-Code`, and unsigned base64 JSON `panoptesh_session` cookies** outside an explicit `PANOPTESH_ALLOW_TEST_HEADER_AUTH=1` test-harness flag (never enabled in cluster/prod), and remove unauthenticated `DEFAULT_PORTAL_ACTOR` / `DEFAULT_AUTHORIZED_GATEWAY_ACTOR` (`401 Unauthorized` / redirect to `/login` when unauthenticated; add `POST /api/session/logout` + server-side session revocation list).
2. **Replace the Broken `RESTRICTED_FIELD_ROLES` Blocklist With Positive Allowlist `can(actor, permissionKey, context)` Everywhere**:
   - Map every `/api/pms/*`, `/api/screen-action`, `/workflows/*`, and `/sagas/*` route—plus `:4101` POS and `:4102` Staff Mobile PWA mutations—to a canonical `PermissionKey` checked via `can()` (`action-registry.ts`).
   - Gate all 192 portal UI routes in `resolveDedicatedScreenVNode` (`portal-server.tsx:206-378`) through `EnterpriseWorkspaceRouter.routeTo(screenCode, actor)`.
3. **Close the Remaining 7 RBAC & Cross-Origin Escalation Bugs**:
   - `staff-auth-verifier.ts:536-543`: Delete `SAME_DEPARTMENT_ROLE_ALIAS_GROUPS` privilege escalation (`FRONT_DESK_AGENT` -> `D04_FRONT_DESK_SUPERVISOR`).
   - `action-registry.ts:259, 268`: Fix duplicate `roleCode: "D03_CALL_CENTER"` collision overwriting `roleIndex: 16` with `17` (and restore Dept 18).
   - `domain-routers.ts:1122-1126`: Stop allowing caller-supplied `request.permissionKey` to override a procedure's required permission on the 60 procedures using `defaultPermissionKey`.
   - `http-rpc-gateway.ts:7986-7996`: Make `/workflows/ai-copilot-query` use the authenticated gateway `actor` instead of trusting `body.actor`.
   - `portal-server.tsx:2619-2637, 4147-4166`: Stop hardcoding `singleActorLimitTry: 1000000` on badge switch (`L4165` — use `verifiedMember.maxApprovalLimitTry`!) and preserve `roleBitmask` in `parseActiveSessionFromCookie`.
   - `portal-server.tsx:3770, 3893-3941, 4199-4202`: Replace wildcard `Access-Control-Allow-Origin: *` with configured cluster origins, require HMAC inter-service auth on `POST /api/bridge/cross-app-event` (`L3893-3941`), add `Secure` cookie attribute under HTTPS, and enforce double-submit/SameSite CSRF token checks on cookie-authenticated `POST` routes.

---

## Summary Checklist Before Dispatching Any Hydrogen Executor Wave

1. **Fix All Hallucinated Identifiers Across the 9 `.md` Files First** (17 Prisma models in `LAYER-02`, 6 `public.*` tables + 3 shadow tables in `LAYER-03`, 4 function/method names in `LAYER-01`, `textarea` + router name in `LAYER-05`, controller name in `LAYER-06`, non-existent file path in `LAYER-07`, `tcpPrinterPort`/`.stop()`/`timingSafeEqual` in `LAYER-08`, and `ACTOR-*` IDs + `D07_*` role codes in `LAYER-09`).
2. **Ban All Opt-In Enforcement Booleans & Magic Test Strings**: Forbid `enforcePreflightGate === true`, `enforceStrictVknIsolation === true`, `paymentToken === 'DECLINED_TOKEN'`, `authorizedAcquirerClearing !== true`, `EXCEPTION WHEN OTHERS THEN`, and `if (dirMember)` partial auth clamping.
3. **Rewrite `LAYER-03` Around a Real `pg.Pool` + `PanopteshOperationalRepository`**: Execute Wave 1 as `Layer 1 + Layer 2`, then **run a rewritten `Layer 3` BEFORE `Layer 4–9`** so workstations, sister apps, outbox connectors, PCI vault, and IAM authenticate and persist against the 153 canonical `public.*` PostgreSQL tables instead of RAM singletons and `psql` child processes.
4. **Assign Ownership of the 4 Orphaned Subsystems**: Add `tools/elektra-cutover-cli` + `hardware-and-cutover-cluster-controller.ts` to `LAYER-08`, `offline/*` + `godview/*` + `kvkk-crypto-shredder-and-outbox-worker.ts` to `LAYER-03`/`LAYER-01`, and `http-rpc-gateway.ts:4623-4833` (`loopbackFetchImpl` removal) to `LAYER-07`.
