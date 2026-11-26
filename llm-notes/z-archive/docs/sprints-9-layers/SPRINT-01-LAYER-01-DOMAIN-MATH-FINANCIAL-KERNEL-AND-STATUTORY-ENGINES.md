# SPRINT 01 — LAYER 01: DOMAIN MATH, FINANCIAL KERNEL & STATUTORY ENGINES
**Execution Mode**: **SINGLE SEQUENTIAL HYDROGEN (`medium`) SUBAGENT — ZERO CONCURRENCY**  
**Order in Sequence**: **Sprint 1 of 9** (Must complete and pass all gates before `SPRINT-02` starts)  
**Companion Remediation Blueprint**: [`docs/remediation-plans-9-layers/LAYER-01-DOMAIN-MATH-FINANCIAL-KERNEL-AND-STATUTORY-ENGINES.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-01-DOMAIN-MATH-FINANCIAL-KERNEL-AND-STATUTORY-ENGINES.md)  
**Target Integrity**: `64%` → `100%`

---

## 1. Mission Brief for the Single Hydrogen Executor Subagent

You are the sole executor subagent running on `/Users/yigithurulas/Desktop/panoptes-hotel` for **Sprint 01 (Layer 01)**. No other subagents are running concurrently.

Your mission is to bring **Layer 01 (Domain Math, Financial Kernel & Statutory Engines)** from `64%` to `100%` genuine mathematical, cryptographic, and statutory completeness across the 19 owned files in `packages/kernel`, `packages/contracts`, `packages/domain`, and `packages/db`.

### Mandatory Pre-Read Before Making Any Edit
Before editing any file, read:
1. [`docs/remediation-plans-9-layers/LAYER-01-DOMAIN-MATH-FINANCIAL-KERNEL-AND-STATUTORY-ENGINES.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-01-DOMAIN-MATH-FINANCIAL-KERNEL-AND-STATUTORY-ENGINES.md) (all 590 lines)
2. The target source file range around each line number listed below.

### Strict Architectural Laws for Sprint 01
- **Package DAG Invariant (`tests/arch/arch.test.ts`)**:
  - `@panoptesh/kernel` imports **0** `@panoptesh/*` packages.
  - `@panoptesh/contracts` imports only `@panoptesh/kernel`.
  - `@panoptesh/domain` imports only `@panoptesh/kernel` and `@panoptesh/contracts` (**NEVER** `@panoptesh/db`).
  - `@panoptesh/db` imports `@panoptesh/kernel`, `@panoptesh/contracts`, `@panoptesh/domain`.
- **Zero Opt-In Enforcement Flags**: Never add `enforce*: boolean` or `skipValidation?: boolean` flags.
- **Zero Floating-Point Money/Quantity Math**: Never use `Number(money.toMajorString())` or native JS floats for financial or quantity calculations.

---

## 2. Exclusive File Ownership List for Sprint 01

You have exclusive read/write ownership of these 19 source files (plus their corresponding unit test files in `packages/*/src/__tests__/` and `tests/`):

| # | File Path | Current Lines | Defect ID |
| :--- | :--- | :--- | :--- |
| 1 | [`packages/kernel/src/numbers/money.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/numbers/money.ts) | `370` | Task 1.1 |
| 2 | [`packages/kernel/src/integrity/merkle-audit.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/integrity/merkle-audit.ts) | `124` | Task 1.2 |
| 3 | [`packages/kernel/src/privacy/pii-registry.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/privacy/pii-registry.ts) | `289` | Task 1.3 |
| 4 | [`packages/contracts/src/structural-allowlist.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/contracts/src/structural-allowlist.ts) | `247` | Task 1.4 |
| 5 | [`packages/db/src/read-replica.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/read-replica.ts) | `285` | Task 1.5 |
| 6 | [`packages/domain/src/inventory/lock-off-dag-solver.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/inventory/lock-off-dag-solver.ts) | `931` | Task 1.6 |
| 7 | [`packages/domain/src/pricing/completed-month-pricing-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/pricing/completed-month-pricing-engine.ts) | `428` | Task 1.7 |
| 8 | [`packages/domain/src/finance/triple-ledger-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/finance/triple-ledger-engine.ts) | `541` | Task 1.8A |
| 9 | [`packages/domain/src/ledger/triple-ledger-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/ledger/triple-ledger-engine.ts) | `948` | Task 1.8B |
| 10 | [`packages/domain/src/identity/golden-profile-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/identity/golden-profile-engine.ts) | `334` | Task 1.9A |
| 11 | [`packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts) | `561` | Task 1.9B |
| 12 | [`packages/domain/src/integrations/logo-gib-kbs-bridge.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/integrations/logo-gib-kbs-bridge.ts) | `434` | Task 1.10 |
| 13 | [`packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts) | `988` | Task 1.11 |
| 14 | [`packages/domain/src/reports/step6-report-formula-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/step6-report-formula-engine.ts) | `786` | Task 1.12A |
| 15 | [`packages/domain/src/reports/complete-32-report-families-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/complete-32-report-families-engine.ts) | `2,381` | Task 1.12B |
| 16 | [`packages/domain/src/reports/statutory-document-generators.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/statutory-document-generators.ts) | `2,691` | Task 1.12C |
| 17 | [`packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts) | `820` | Task 1.13A |
| 18 | [`packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts) | `1,514` | Task 1.13B |
| 19 | [`packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts) | `1,970` | Task 1.13C |

---

## 3. Step-by-Step Sequential Execution Tasks

Execute Tasks `1.1` through `1.13` in exact sequential order.

### Task 1.1 — Fix `Money` Runtime Currency Validation, `divideExact` Remainder Guard, `allocate()` Alias & 8-Step Waterfall Child Discount Option
**Target File**: [`packages/kernel/src/numbers/money.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/numbers/money.ts) (`Lines 1–135, 250–370`)  
**Blueprint Reference**: `LAYER-01` Section `2.1` (`lines 42–123`)

1. Read `packages/kernel/src/numbers/money.ts`.
2. Add `export const SUPPORTED_CURRENCY_CODES: readonly CurrencyCode[] = ['TRY', 'EUR', 'USD', 'GBP', 'CHF', 'RUB', 'SAR', 'AED'];` and `SUPPORTED_CURRENCY_SET = new Set<string>(SUPPORTED_CURRENCY_CODES);`.
3. In the private `Money` constructor (`lines 27–33`), validate `if (!SUPPORTED_CURRENCY_SET.has(currency))` and throw `new CurrencyMismatchError(String(currency), 'TRY')`.
4. In `divideExact(divisor: Decimal | number | string)` (`lines 96–102`):
   - Validate `!d.isFinite() || d.lte(0)` -> throw `new InvalidAllocationError('divideExact divisor must be a finite positive number')`.
   - When `d.isInteger()`, check `const divisorBig = BigInt(d.toFixed(0));` and if `this.minorUnits % divisorBig !== 0n`, throw `new InvalidAllocationError(...)` instructing callers to use `allocateKurusWaterfall()` instead of silently losing remainder kuruş!
   - When `d` is a non-integer decimal, check `!exactMinor.isInteger()` and throw `new InvalidAllocationError(...)`.
5. Add convenience method `allocate(weights: readonly (number | bigint | Decimal)[]): Money[]` on `Money` that delegates to `allocateKurusWaterfall(this, weights)`.
6. In `EightStepWaterfallInput` (`line 254`) and `computeEightStepHospitalityWaterfall` (`lines 282–335`):
   - Add `readonly applyDiscountsToChildSupplements?: boolean | undefined;` (default `false`, preserving contractual flat net add-on behavior while supporting proportional percentage discounts on child supplements when `true`).
7. Update `packages/kernel/src/__tests__/kernel.test.ts` to assert:
   - `Money.from('10.00', 'TRY').divideExact(3)` throws `InvalidAllocationError`.
   - `Money.from('10.00', 'XYZ' as CurrencyCode)` throws `CurrencyMismatchError`.
   - `Money.from('100.00', 'TRY').allocate([1, 1, 1])` returns `[33.34, 33.33, 33.33]`.

---

### Task 1.2 — Fix `canonicalizeJson` BigInt Quotation & RFC 6962 Binary Merkle Tree Inclusion Proofs
**Target File**: [`packages/kernel/src/integrity/merkle-audit.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/integrity/merkle-audit.ts) (`Lines 1–124`)  
**Blueprint Reference**: `LAYER-01` Section `2.2` (`lines 125–218`)

1. Read `packages/kernel/src/integrity/merkle-audit.ts`.
2. At lines `20–22` in `canonicalizeJson`:
   - Change `if (typeof value === 'bigint') { return value.toString(10); }` to `if (typeof value === 'bigint') { return JSON.stringify(value.toString(10)); }` so `JSON.parse(canonicalizeJson({ a: 100n }))` never throws `SyntaxError` or loses precision above `Number.MAX_SAFE_INTEGER`.
3. Replace the sequential fold in `computeMerkleRoot` (`lines 92–113`) with a true RFC 6962 Binary Merkle Tree:
   - Export `MerkleSiblingStep`, `MerkleInclusionProof`, `hashRfc6962MerkleLeaf(leafHashHex)`, `hashRfc6962MerkleInternal(leftHex, rightHex)`, `computeMerkleRoot(entryHashes)`, `generateMerkleInclusionProof(entryHashes, targetIndex)`, and `verifyMerkleInclusionProof(proof)` exactly as specified in `LAYER-01` Section `2.2`.
4. Add unit tests in `packages/kernel/src/__tests__/kernel.test.ts` verifying `JSON.parse(canonicalizeJson({ minor: 9007199254740993n }))` and `verifyMerkleInclusionProof(generateMerkleInclusionProof(hashes, idx)) === true` (and `false` when tampered).

---

### Task 1.3 — Fix `TR_PLATE_REGEX` & `ICD10_REGEX` False Positives on Room Codes & Preserve Value Objects in `scrubCopilotOutputPii`
**Target File**: [`packages/kernel/src/privacy/pii-registry.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/privacy/pii-registry.ts) (`Lines 205–289`)  
**Blueprint Reference**: `LAYER-01` Section `2.3` (`lines 220–266`)

1. Read `packages/kernel/src/privacy/pii-registry.ts` (`lines 205–289`).
2. Replace `TR_PLATE_REGEX` (`line 213`) and `ICD10_REGEX` (`line 214`) with the exact context-bounded regexes from `LAYER-01` Section `2.3` so hotel room/block strings like `"B20"`, `"A10"`, `"C05"`, and `"14 A 102"` are never falsely redacted as ICD-10 medical diagnoses or vehicle plates, while real ICD-10 subcodes (`"M54.5"`, `"J06.9"`, `"ICD-10: A09"`) and real license plates (`"34 ABC 123"`, `"06AB1234"`, `"Plaka: 14 A 1024"`) are still detected and redacted.
3. In `scrubCopilotOutputPii` (`lines 266–285`):
   - Check `if (payload instanceof Date || payload instanceof Money || payload instanceof Decimal) { return payload; }` before `typeof payload === 'object'` so `Money`, `Decimal`, and `Date` instances are never destroyed into `{}`.
4. Add unit tests in `packages/kernel/src/__tests__/kernel.test.ts` verifying that `scrubTextPii("Room B20 and Villa A10")` returns `"Room B20 and Villa A10"`, while `scrubTextPii("Diagnosis M54.5 Plate 34 ABC 123")` redacts both.

---

### Task 1.4 — Fix Top-Level Wrapper Bypass & Value-Level PII Scanning in `validateStructuralExportPayload`
**Target File**: [`packages/contracts/src/structural-allowlist.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/contracts/src/structural-allowlist.ts) (`Lines 178–247`)  
**Blueprint Reference**: `LAYER-01` Section `2.4` (`lines 268–315`)

1. Read `packages/contracts/src/structural-allowlist.ts` (`lines 170–247`).
2. Import `containsRawPii` from `@panoptesh/kernel`.
3. In `validateStructuralExportPayload`:
   - Enforce top-level wrapper keys against `ALLOWED_TOP_LEVEL_EXPORT_KEYS = new Set(['schemaVersion', 'exportTimestampUtc', 'tenantPseudonymHash', 'structuralEntities', 'merkleRootHex', 'signatureHex'])`, pushing `FORBIDDEN_TOP_LEVEL_FIELD:<topKey>` for any unknown top-level key.
   - Inside `scanValueForForbiddenKeys(val, path)`, also check string values:
     ```ts
     if (typeof val === 'string') {
       if (containsRawPii(val)) {
         violations.push(`RAW_PII_VALUE_DETECTED:${path}`);
       }
       return;
     }
     ```
4. Add unit tests in `packages/contracts/src/__tests__/` (or `tests/security_and_tenancy.test.ts`) verifying that both extra top-level keys (`extraLeak`) and raw TCKN/IBAN values stuffed inside `property_code` fail validation.

---

### Task 1.5 — Fix CTE (`WITH`) False Rejections & Comma-Join Base Table Bypass in `validateAiCopilotQuery`
**Target File**: [`packages/db/src/read-replica.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/read-replica.ts) (`Lines 64–131`)  
**Blueprint Reference**: `LAYER-01` Section `2.5` (`lines 317–367`)

1. Read `packages/db/src/read-replica.ts` (`lines 60–140`).
2. Update `validateAiCopilotQuery` (`lines 64–131`):
   - Extract CTE names defined via `WITH <cte_name> AS (` or `, <cte_name> AS (` into `cteAliases: Set<string>`.
   - Strip single-quoted string literals (`'...'`) before parsing table clauses.
   - Parse every `FROM <table_list>` (splitting by `,` to catch implicit comma joins like `FROM ai_ro_reservations r, public.iam_staff_user u`) and every `JOIN <table>` target.
   - Allow table identifiers in `cteAliases` or `AI_RO_VIEW_ALLOWLIST`; throw `new BaseTableAccessForbiddenError(rawTable)` on any base table or non-allowlisted view.
3. Add unit tests verifying both CTE queries (`WITH my_cte AS (SELECT * FROM ai_ro_reservations) SELECT * FROM my_cte`) and comma-join bypass rejection (`SELECT * FROM ai_ro_reservations, public.iam_staff_user`).

---

### Task 1.6 — Fix Per-Category Overbooking Guard, Multi-Hop BFS Swap & Confirmed-Booking Protection in `LockOffDagInventorySolver`
**Target File**: [`packages/domain/src/inventory/lock-off-dag-solver.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/inventory/lock-off-dag-solver.ts) (`Lines 420–475, 758–880`)  
**Blueprint Reference**: `LAYER-01` Section `2.6` (`lines 369–389`)

1. Read `packages/domain/src/inventory/lock-off-dag-solver.ts` (`lines 415–485` and `750–890`).
2. In `validatePhysicalOverbookingGuard` (`lines 420–475`):
   - Track per-category parent/independent capacity (`sellableParentsByCategory: Map<string, number>`) and per-category demand (`categoryDemandByNight: Map<string, number>`) when units define `categoryCode`, ensuring category-specific demand cannot exceed category supply unless `allowParentUpgrade === true`.
3. In `tryAutoSwapOrYieldDisplacement` (`lines 758–880`):
   - Replace the 1-hop loop with a multi-hop BFS augmenting path search (up to depth `4`) over same-category floating reservations.
   - Never evict a confirmed reservation (`b.isConfirmedCannotEvict !== false`) during yield displacement (`lines 841–875`); only displace explicitly unconfirmed/option holds (`b.isConfirmedCannotEvict === false`) when net revenue gain is strictly positive.

---

### Task 1.7 — Fix Positional Child Index (`1st/2nd/3rd Child`), `3rd/4th` Adult Discounts & Multi-Night (`7=6`) Stay-Pay Solver
**Target File**: [`packages/domain/src/pricing/completed-month-pricing-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/pricing/completed-month-pricing-engine.ts) (`Lines 195–428`)  
**Blueprint Reference**: `LAYER-01` Section `2.7` (`lines 391–409`)

1. Read `packages/domain/src/pricing/completed-month-pricing-engine.ts` (`lines 195–428`).
2. Sort non-adult children (` INFANT` / `CHILD_FREE` / `CHILD_DISCOUNTED`) ascending by `completedMonths` so `childPositionIndex` (`1`, `2`, `3`, ...) is strictly positional (`1st child`, `2nd child`, `3rd child`) rather than per-bucket (`bucketRank`).
3. Apply `rule.thirdAdultDiscountPercent` (default `'30'`) for the 3rd adult (`extraAdultNumber === 1` beyond `baseOccupancyAdults`) and `rule.fourthAdultDiscountPercent` (default `'50'`) for the 4th+ adult (`extraAdultNumber >= 2`) when `rule.extraAdultSupplementTry` is not overriding with a fixed amount.
4. Export `calculateMultiNightResortContractStayQuote` supporting multi-night seasonal boundaries, `StayPayOfferRule` (`stayNights: 7, payNights: 6`, discounting the cheapest night(s)), and early-bird / long-stay compound discounts.

---

### Task 1.8 — Fix `Europe/Istanbul` VUK 7-Day Invoice Deadline, 1-Kuruş Package Tax Leak & 13-Stage `runNightAuditPipeline`
**Target Files**:
- [`packages/domain/src/finance/triple-ledger-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/finance/triple-ledger-engine.ts) (`Lines 85–108`)
- [`packages/domain/src/ledger/triple-ledger-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/ledger/triple-ledger-engine.ts) (`Lines 605–630, 870–948`)  
**Blueprint Reference**: `LAYER-01` Section `2.8` (`lines 411–448`)

1. Read `packages/domain/src/finance/triple-ledger-engine.ts` (`lines 75–120`).
   - Update `evaluateVuk7DayInvoiceRule` so Turkish calendar dates and month-end rollover are evaluated in `Europe/Istanbul` (`UTC+3`) while preserving existing test assertions.
2. Read `packages/domain/src/ledger/triple-ledger-engine.ts` (`lines 595–640` and `865–948`).
   - In `decomposePackageNightlyPosting` (`lines 611–618`), compute `kdvMoney` and `kvMoney` from `exactNetDec = compGross.amount.dividedBy(totalTaxMultiplier)` and derive `const netMoney = compGross.subtract(kdvMoney).subtract(kvMoney);` so `netMoney + kdvMoney + kvMoney === compGross` ALWAYS holds with **`0n` kuruş leak** (including on `11.15 TRY` with `10%` KDV + `2%` KV).
   - In `runNightAuditPipeline` (`lines 870–948`), execute real stage logic for all 13 stages and hash `canonicalizeJson(stageHashPayload)` instead of `JSON.stringify(stageHashPayload)`.
   - Export `computeCityLedgerAgingSchedule` and `postDepositLedger340MahsupTransfer`.

---

### Task 1.9 — Fix Spouse Co-Owner Auto-Merge Bug & Wire Real AES-256-GCM DEK Destruction in `shredGuestPiiEnvelope`
**Target Files**:
- [`packages/domain/src/identity/golden-profile-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/identity/golden-profile-engine.ts) (`Lines 91–181, 265–334`)
- [`packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts) (`Lines 75–250`)  
**Blueprint Reference**: `LAYER-01` Section `2.9` (`lines 451–477`)

1. Read `packages/domain/src/identity/golden-profile-engine.ts` (`lines 90–334`).
2. In `scoreProfileMatch` (`lines 109–125`):
   - Detect when `profileA` and `profileB` have distinct non-empty `tckn` (`profileA.tckn && profileB.tckn && profileA.tckn.trim() !== profileB.tckn.trim()`) or distinct non-empty `passportNumber`.
   - When distinct identities share a `deededTimeshareShareIds` contract (e.g., husband and wife co-owning the same Tapu deed), score the shared deed link at `+65` (`MANUAL_REVIEW_SUGGESTION`, `< 90 AUTO_MERGE`) instead of `+100` so spouses are NEVER auto-merged into one person! When `tckn`/`passportNumber` do not conflict, keep `+100` (or `+65` plus name/phone signals `>= 90`) so true duplicate records of the same owner still return `'AUTO_MERGE'`.
3. In `packages/domain/src/identity/golden-profile-engine.ts` (`lines 265–334`):
   - Add an in-memory/pluggable AES-256-GCM subject DEK registry (`registerSubjectPiiEncryptionKey`, `SubjectEncryptionKeyRepositoryPort`) that allocates a 32-byte `aes-256-gcm` DEK (`crypto.randomBytes(32)`), encrypts the subject's PII fields with a 12-byte IV, and stores the active DEK buffer.
   - In `shredGuestPiiEnvelope` (and export `export const executeKvkkCryptoShredding = shredGuestPiiEnvelope`), allocate/locate the subject's 32-byte DEK, compute its SHA-256 fingerprint, **zero-fill the DEK buffer in place (`dekBuffer.fill(0)`)**, verify that AES-256-GCM decryption with the wiped key throws, and return `ciphertextVerifiedUnrecoverable: true` on the receipt.
4. Read `packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts` (`lines 75–250`) and ensure `KvkkSubjectCryptoShredder` persists and shreds DEK rows cleanly.

---

### Task 1.10 — Fix KBS XML Escaping, Zero-Float Bridge Calculations & Same-VKN Filtering in `reconcileOkcReceiptsOnFinalEFatura`
**Target File**: [`packages/domain/src/integrations/logo-gib-kbs-bridge.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/integrations/logo-gib-kbs-bridge.ts) (`Lines 104–225, 305–434`)  
**Blueprint Reference**: `LAYER-01` Section `2.10` (`lines 480–497`)

1. Read `packages/domain/src/integrations/logo-gib-kbs-bridge.ts`.
2. Add `escapeXml(str: string): string` and escape all guest/document fields in `buildDualJurisdictionKbsPayload` (`lines 305–335`).
3. Add `readonly invoiceSellerVknId?: string | undefined;` to `OkcFinalReconciliationInput` (`line 355`).
4. In `reconcileOkcReceiptsOnFinalEFatura` (`lines 395–413`), filter out (or reject when `strictVknMatch === true`) any `priorOkcReceipts` whose `r.outletVknId !== input.invoiceSellerVknId` when `input.invoiceSellerVknId` is provided, preventing cross-VKN sister-company ÖKC receipts from being deducted from another VKN's e-Fatura.

---

### Task 1.11 — Fix 5D Spa Therapist `certifiedSkills` Check & `Europe/Istanbul` TAPDK Alcohol Cutoff
**Target File**: [`packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts) (`Lines 20–196, 775–830`)  
**Blueprint Reference**: `LAYER-01` Section `2.11` (`lines 500–537`)

1. Read `packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts` (`lines 20–196` and `775–830`).
2. Add `readonly requiredSkill?: string | undefined;` to `SpaBookingRequest` and `'UNCERTIFIED_SKILL'` to `conflictDimension`.
3. In `validateFiveDimensionalSpaBooking` (`after line 146`), check `if (request.requiredSkill && !roster.certifiedSkills.includes(request.requiredSkill))` and return `valid: false, conflictDimension: 'UNCERTIFIED_SKILL'`.
4. In `evaluateWristbandSpend` (`lines 789–820`), extract the hour in `Europe/Istanbul` timezone (`Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Istanbul', hour: 'numeric', hour12: false })`) so the Law 4250 `22:00–06:00` retail alcohol cutoff is always evaluated in Turkish time (`UTC+3`), independent of the server's OS timezone.

---

### Task 1.12 — Fix Law 5510 `7.5x` SGK Ceiling, Delete Magic Float Multipliers in `RPT-11`, Escape PDF `/ActualText`, Add `'Milyar'`/`'Trilyon'` & Emit Multi-Rate UBL-TR `<cac:TaxSubtotal>`
**Target Files**:
- [`packages/domain/src/reports/step6-report-formula-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/step6-report-formula-engine.ts) (`Lines 201–215, 365–440`)
- [`packages/domain/src/reports/complete-32-report-families-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/complete-32-report-families-engine.ts) (`Lines 162–192, 995–1025`)
- [`packages/domain/src/reports/statutory-document-generators.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/statutory-document-generators.ts) (`Lines 118–125, 535–555, 1602–1680`)  
**Blueprint Reference**: `LAYER-01` Section `2.12` (`lines 540–561`)

1. In `packages/domain/src/reports/step6-report-formula-engine.ts`:
   - Add optional `readonly sgkCeilingGrossTry?: Money | undefined;` (defaulting to `input.minimumWageGrossTry.multiply('7.5')` when `input.enforceSgkCeiling !== false`) and cap the SGK premium base (`sgkBaseTry`) at `sgkCeilingTry` before computing employee (`14%` + `1%`) and employer (`15.75%/20.75%` + `2%`) SGK contributions.
2. In `packages/domain/src/reports/complete-32-report-families-engine.ts`:
   - At lines `995–1025` (`buildRpt11`), **completely delete** the magic multipliers `'0.56239015817'`, `'0.26010544815'`, and `'0.08989455185'`. Replace them with `allocateKurusWaterfall(debits, [65, 26, 9])` and `allocateKurusWaterfall(credits, [65, 26, 9])` so `Opening + Debits - Credits === Closing` holds by integer kuruş conservation (`0n` kuruş residual) for every single row.
   - Verify `grep -c "0.56239015817" packages/domain/src/reports/complete-32-report-families-engine.ts` returns `0`.
3. In `packages/domain/src/reports/statutory-document-generators.ts`:
   - In `sanitizeUtf8Comment` (`lines 118–120`), escape `\`, `(`, and `)` (`\\`, `\(`, `\)`) so guest names or descriptions containing parentheses never corrupt the PDF `/ActualText (...)` dictionary.
   - At line `542` (`numberToTurkishWords`), expand `const scales = ['', 'Bin', 'Milyon', 'Milyar', 'Trilyon', 'Katrilyon'];`.
   - In `buildGibUblTr121InvoiceXml` (`lines 1602–1680`), group lines by VAT rate (`line.kdvRatePercent ?? input.kdvPercent`) so multi-rate invoices emit one `<cac:TaxSubtotal>` per distinct VAT rate inside header `<cac:TaxTotal>`.

---

### Task 1.13 — Fix Copilot PII Value-Object Preservation, Live Snapshot Tool Execution & Valid Mod-10 TCKNs / Double-Entry Trial Balance in Simulator
**Target Files**:
- [`packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts) (`Lines 120–196`)
- [`packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts) (`Lines 161–260`)
- [`packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts) (`Lines 550–570, 890–955, 1190–1215`)  
**Blueprint Reference**: `LAYER-01` Section `2.13` (`lines 564–573`)

1. In `packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts` (`lines 120–196`):
   - Preserve `Date`, `Money`, and `Decimal` instances in `scrubCopilotOutputPii` (`if (data instanceof Date || data instanceof Money || data instanceof Decimal) return data;`).
2. In `packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts`:
   - Allow `executeScopedCopilotToolFromCatalogue` to merge `rawArgs.liveSnapshot` into the returned tool payload when provided.
3. In `packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts`:
   - Add a deterministic helper `buildValidTurkishTckn(nineDigitPrefix: number): string` that computes the official Turkish algorithmic 10th digit (`(((oddSum * 7) - evenSum) % 10 + 10) % 10`) and 11th digit (`(sumFirst10) % 10`), and use it at lines `555`, `895`, and `946` so 100% of seeded/simulated TCKNs pass `isValidTckn()`.
   - Replace `recordBalancedJournal(amountMinor)` (`lines 1195–1198`) with separate debit leg (`recordDebitLeg(accountCode, amountMinor)`) and credit leg (`recordCreditLeg(accountCode, amountMinor)`) accumulators and assert `totalDebitMinor === totalCreditMinor`.

---

## 4. Mandatory Sprint 01 Exit Gate & Verification Commands

Before concluding Sprint 01, run the following commands via `run_command` and verify **100% green output (0 errors, 0 failures)**:

```bash
# 1. Verify magic float multipliers are completely gone from RPT-11
! grep -n "0.56239015817" packages/domain/src/reports/complete-32-report-families-engine.ts

# 2. Full workspace typecheck
pnpm typecheck

# 3. Architectural DAG, Zero-Float & Layer-Boundary Enforcement
pnpm vitest run tests/arch/arch.test.ts

# 4. Kernel, Contracts, Domain & DB Unit + Integration Suites
pnpm --filter @panoptesh/kernel test
pnpm --filter @panoptesh/contracts test
pnpm --filter @panoptesh/domain test
pnpm vitest run tests/domain_invariants.test.ts tests/security_and_tenancy.test.ts tests/step6_reports_and_statutory_docs.test.ts
```

### Sprint 01 Completion Checklist (All 8 Must Be Verified)
- [ ] `Money.from('10.00', 'TRY').divideExact(3)` throws `InvalidAllocationError`.
- [ ] `decomposePackageNightlyPosting` on `11.15 TRY` (`10%` KDV + `2%` KV) yields `net + kdv + kv === 11.15 TRY` (`0n` kuruş leak).
- [ ] `scoreProfileMatch` on two co-owner spouses with distinct TCKNs sharing `deededTimeshareShareIds: ['DEED-01']` returns `decision: 'MANUAL_REVIEW_SUGGESTION'` (`totalScore < 90`, never `'AUTO_MERGE'`).
- [ ] `validateAiCopilotQuery("WITH my_cte AS (SELECT * FROM ai_ro_reservations) SELECT * FROM my_cte")` succeeds, while `validateAiCopilotQuery("SELECT * FROM ai_ro_reservations, public.iam_staff_user")` throws `BaseTableAccessForbiddenError`.
- [ ] `validateStructuralExportPayload` rejects both unknown top-level keys (`extraLeak`) and raw TCKN/IBAN values embedded inside allowlisted key values.
- [ ] `shredGuestPiiEnvelope` / `executeKvkkCryptoShredding` zero-fills the subject's 32-byte AES-256-GCM DEK (`ciphertextVerifiedUnrecoverable === true`).
- [ ] `LockOffDagInventorySolver` never evicts confirmed bookings (`isConfirmedCannotEvict !== false`) during yield displacement.
- [ ] All unit tests and `tests/arch/arch.test.ts` pass with 0 errors.
