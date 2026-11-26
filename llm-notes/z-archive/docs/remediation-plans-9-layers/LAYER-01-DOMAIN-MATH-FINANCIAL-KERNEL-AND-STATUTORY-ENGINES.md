# Layer 1 Deep-Dive Zero-Context Remediation Plan (Source-Verified & Carbon-Hardened v2) — Domain Math, Financial Kernel & Statutory Rule Engines (`packages/kernel`, `packages/contracts`, `packages/domain`, `packages/db`)

- **Baseline Blind Carbon Score (`261118`)**: `58%–63% Complete / 37%–42% Missing`
- **Target Post-Remediation Score**: `100% Complete / 0% Missing, Hardcoded, or Simulated`
- **Audit Sources**:
  - [out-redteam/261118-carbon-blind-completeness-and-fake-audit.md](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261118-carbon-blind-completeness-and-fake-audit.md) (Section 1 Row 1, Section 2.A Items 6–12, Section 2.B, Section 4 Items 4, 5, 9)
  - [out-redteam/261120-carbon-9-layer-remediation-plans-review.md](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261120-carbon-9-layer-remediation-plans-review.md) (`Layer 1 Review`, lines `68–116` from resumed Carbon session `0faa5943-701c-4e21-ae70-4b2bd3dcb8d4`)
- **Zero-Context Purpose**: Every file path, line count, line number, exported function name, TypeScript interface name, error class name, and verbatim broken code block in this document has been verified directly against the actual source files on disk.

---

## 1. Complete Source-Verified File Inventory & Exported Symbols for Layer 1

> [!IMPORTANT]
> **SOURCE-VERIFIED FUNCTION & TYPE IDENTIFIERS (Verified directly from `packages/kernel`, `packages/contracts`, `packages/domain`, `packages/db`):**
> - [`packages/kernel/src/numbers/money.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/numbers/money.ts) (`504 lines`):
>   - `SupportedCurrency` (`line 3`), `CurrencyMismatchError` (`line 5`), `InvalidAllocationError` (`line 12`), `Money` (`line 23`), `Money.prototype.divideExact` (`line 96`, throws `InvalidAllocationError`), `allocateKurusWaterfall` (`line 141`), `computeEightStepHospitalityWaterfall` (`line 282`).
> - [`packages/kernel/src/integrity/merkle-audit.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/integrity/merkle-audit.ts) (`100 lines`):
>   - `canonicalizeJson` (`line 9`), `computeAuditChainHash` (`line 62`), `computePreconditionStateHash` (`line 74`), `wrapUntrustedFreeTextWithNonce` (`line 93`).
> - [`packages/kernel/src/privacy/pii-registry.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/kernel/src/privacy/pii-registry.ts) (`310 lines`):
>   - `isValidTckn`, `isValidVkn`, `isValidIban`, `isValidLuhnPan`, `TR_PLATE_REGEX` (`line 213`), `ICD10_REGEX` (`line 214`), `scrubTextPii` (`line 219`), `scrubCopilotOutputPii` (`line 266`).
> - [`packages/contracts/src/structural-allowlist.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/contracts/src/structural-allowlist.ts) (`263 lines`):
>   - `validateStructuralExportPayload(payload: unknown): StructuralValidationResult` (`line 172`).
> - [`packages/db/src/read-replica.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/read-replica.ts) (`279 lines`):
>   - `validateAiCopilotQuery(sql: string): void` (`line 64`), `ReadReplicaMutationForbiddenError`, `BaseTableAccessForbiddenError`.
> - [`packages/domain/src/inventory/lock-off-dag-solver.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/inventory/lock-off-dag-solver.ts) (`1,072 lines`):
>   - `LockOffDagInventorySolver` (`computeDailySellableInventory` at `line 390`, `solveMaxRevenueAllocation` at `line 513`).
> - [`packages/domain/src/pricing/completed-month-pricing-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/pricing/completed-month-pricing-engine.ts) (`349 lines`):
>   - `computeCompletedMonthsAge` (`line 73`), `validateContiguousChildAgeBrackets` (`line 121`), `evaluateOccupancyChildPricing` (`line 169`).
> - [`packages/domain/src/finance/triple-ledger-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/finance/triple-ledger-engine.ts) (`187 lines`) & [`packages/domain/src/ledger/triple-ledger-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/ledger/triple-ledger-engine.ts) (`947 lines`):
>   - `evaluateVuk7DayInvoiceAgingDeadline` (`finance/triple-ledger-engine.ts:71`), `TripleLedgerFolioEngine` (`ledger/triple-ledger-engine.ts:125`), `decomposePackageNightlyPosting` (`line 548`), `sweepPackageBreakage` (`line 649`), `computeKatmaDegerTable` (`line 740`), `runNightAuditPipeline` (`line 870`).
> - [`packages/domain/src/identity/golden-profile-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/identity/golden-profile-engine.ts) (`489 lines`) & [`packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts) (`443 lines`):
>   - `scoreProfileMatch` (`golden-profile-engine.ts:91`, checking `deededTimeshareShareIds` at `lines 110–121`), `mergeProfiles` (`line 188`), `shredGuestPiiEnvelope` (`line 269`), `KvkkSubjectCryptoShredder` (`kvkk-crypto-shredder-and-outbox-worker.ts:75`).
> - [`packages/domain/src/integrations/logo-gib-kbs-bridge.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/integrations/logo-gib-kbs-bridge.ts) (`434 lines`):
>   - `buildLogoRestPayloadAndDeduplicate` (`line 119`), `buildDualJurisdictionKbsPayload` (`line 299`), `reconcileOkcReceiptsOnFinalEFatura` (`line 377`).
> - [`packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts) (`988 lines`):
>   - `validateFiveDimensionalSpaBooking` (`line 85`), `evaluateWristbandSpend` (`line 775`).
> - [`packages/domain/src/reports/step6-report-formula-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/step6-report-formula-engine.ts) (`786 lines`), [`complete-32-report-families-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/complete-32-report-families-engine.ts) (`2,381 lines`), & [`statutory-document-generators.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/statutory-document-generators.ts) (`2,691 lines`):
>   - `computeTurkishPayrollAndDenklestirme` (`step6-report-formula-engine.ts:314`), `buildRpt01`..`buildRpt32` (`complete-32-report-families-engine.ts:201–2245`), `sanitizeUtf8Comment` (`statutory-document-generators.ts:118`), `formatTurkishLiraToWords` (`line 535`), `buildGibUblTr121InvoiceXml` (`line 1545`).

---

## 2. Defect-by-Defect Source Code Inspection & Exact Replacement Implementations

### 2.1 Defect 1.1 — `packages/kernel/src/numbers/money.ts` (`504 lines` — Unchecked Currency Cast at `Line 31`, Non-Exact `divideExact` Rounding at `Lines 96–102`, and Child Supplement Discount Option in `computeEightStepHospitalityWaterfall` at `Lines 282–335`)

#### Verbatim Broken Code on Disk (`packages/kernel/src/numbers/money.ts:27–32, 96–102, 290–334`):
```ts
  constructor(amount: Decimal | string | number | bigint, currency: string) {
    const dec = toDecimal(amount);
    // Round strictly to 2 decimal places (kuruş) using ROUND_HALF_EVEN
    this.amount = dec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
    this.currency = currency.toUpperCase() as SupportedCurrency; // <-- Line 31: No runtime validation!
  }
...
  /**
   * Divides exactly by integer divisor. Throws if remainder cannot be represented cleanly.
   */
  divideExact(divisor: bigint | number): Money {
    const d = new Decimal(divisor.toString());
    if (d.isZero()) {
      throw new InvalidAllocationError('Division by zero in divideExact');
    }
    return new Money(this.amount.dividedBy(d), this.currency); // <-- Line 101: Silently rounds 10.00 / 3 -> 3.33!
  }
```
And in `computeEightStepHospitalityWaterfall` (`lines 290–334`):
- `step2EarlyBirdDiscount` (`lines 291–302`) and `step3CampaignDiscount` (`lines 308–319`) are calculated solely against `step1BaseRate` (adult rate), and `step4ChildSupplementsTotal` is added *after* discounts at line `333` (`balanceAfterEb.subtract(step3CampaignDiscount).add(step4ChildSupplementsTotal)`).

#### Exact Replacement Code to Implement in `packages/kernel/src/numbers/money.ts`:
```ts
export type SupportedCurrency = 'TRY' | 'EUR' | 'USD' | 'GBP' | 'CHF' | 'RUB' | 'SAR' | 'AED';

export const SUPPORTED_CURRENCY_SET: ReadonlySet<string> = new Set<SupportedCurrency>([
  'TRY',
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'RUB',
  'SAR',
  'AED',
]);

// In Money constructor (lines 27-33):
  constructor(amount: Decimal | string | number | bigint, currency: string) {
    const dec = toDecimal(amount);
    const normCurrency = String(currency ?? '').trim().toUpperCase();
    if (!SUPPORTED_CURRENCY_SET.has(normCurrency)) {
      throw new InvalidAllocationError(`Unsupported currency code: "${String(currency)}"`);
    }
    this.amount = dec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
    this.currency = normCurrency as SupportedCurrency;
  }

// In Money.divideExact (lines 96-102):
  divideExact(divisor: bigint | number): Money {
    const d = new Decimal(divisor.toString());
    if (d.isZero() || !d.isFinite()) {
      throw new InvalidAllocationError('Division by zero in divideExact');
    }
    const rawQuotient = this.amount.dividedBy(d);
    const kurusProduct = rawQuotient.times(100);
    if (!kurusProduct.isInteger()) {
      throw new InvalidAllocationError(
        `Non-exact kuruş division in divideExact: ${this.format()} / ${d.toString()} leaves a fractional kuruş remainder (use allocateKurusWaterfall instead)`,
      );
    }
    return new Money(rawQuotient, this.currency);
  }

  allocate(weights: (number | bigint | Decimal)[]): Money[] {
    return allocateKurusWaterfall(this, weights);
  }
```
And in `HospitalityWaterfallInput` & `computeEightStepHospitalityWaterfall` (`lines 282–335`):
- Add `readonly applyDiscountsToChildSupplements?: boolean | undefined;` to `HospitalityWaterfallInput`.
- When `input.applyDiscountsToChildSupplements === true`, apply `earlyBirdDiscountPercent` and `campaignDiscountPercent` to `step1BaseRate.add(step4ChildSupplementsTotal)` so B2B contracts that discount total occupancy (adults + chargeable children) compute exact discounted child supplements while preserving existing default behavior when omitted.

---

### 2.2 Defect 1.2 — `packages/kernel/src/integrity/merkle-audit.ts` (`100 lines` — Unquoted `bigint` in `canonicalizeJson` at `Lines 20–22` & Missing RFC 6962 Binary Merkle Tree / Inclusion Proofs)

#### Verbatim Broken Code on Disk (`packages/kernel/src/integrity/merkle-audit.ts:20–22`):
```ts
  if (typeof value === 'bigint') {
    return value.toString();
  }
```
Emitting bare digits for `bigint` inside an object (`{"kurus":15000}`) is valid JSON numbers only for safe integers, but for 64-bit / 128-bit bitmasks (`0xFFFFFFFFFFFFFFFFn` = `18446744073709551615`) `JSON.parse()` loses precision in IEEE-754 float64! Furthermore, `merkle-audit.ts` only has linear `computeAuditChainHash` (`line 62`) and lacks a binary RFC 6962 Merkle tree root + inclusion proof generator/verifier.

#### Exact Replacement Code to Implement in `packages/kernel/src/integrity/merkle-audit.ts`:
```ts
  if (typeof value === 'bigint') {
    return JSON.stringify(value.toString());
  }
```
And add at line `100` of `packages/kernel/src/integrity/merkle-audit.ts`:
```ts
export interface MerkleInclusionProofNode {
  readonly siblingHashHex: string;
  readonly direction: 'LEFT' | 'RIGHT';
}

export function hashRfc6962MerkleLeaf(leafPayload: string): string {
  return createHash('sha256')
    .update(Buffer.from([0x00]))
    .update(Buffer.from(leafPayload, 'utf8'))
    .digest('hex');
}

export function hashRfc6962MerkleInternal(leftHex: string, rightHex: string): string {
  return createHash('sha256')
    .update(Buffer.from([0x01]))
    .update(Buffer.from(leftHex, 'hex'))
    .update(Buffer.from(rightHex, 'hex'))
    .digest('hex');
}

export function computeMerkleRoot(leaves: readonly string[]): string {
  if (leaves.length === 0) {
    return createHash('sha256').update('', 'utf8').digest('hex');
  }
  let level = leaves.map((l) => hashRfc6962MerkleLeaf(l));
  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i]!;
      const right = i + 1 < level.length ? level[i + 1]! : left;
      next.push(hashRfc6962MerkleInternal(left, right));
    }
    level = next;
  }
  return level[0]!;
}

export function generateMerkleInclusionProof(
  leaves: readonly string[],
  leafIndex: number,
): readonly MerkleInclusionProofNode[] {
  if (leafIndex < 0 || leafIndex >= leaves.length) {
    throw new Error(`Leaf index ${leafIndex} out of bounds for ${leaves.length} leaves`);
  }
  const proof: MerkleInclusionProofNode[] = [];
  let idx = leafIndex;
  let level = leaves.map((l) => hashRfc6962MerkleLeaf(l));
  while (level.length > 1) {
    const isRight = idx % 2 === 1;
    const siblingIdx = isRight ? idx - 1 : idx + 1 < level.length ? idx + 1 : idx;
    proof.push({
      siblingHashHex: level[siblingIdx]!,
      direction: isRight ? 'LEFT' : 'RIGHT',
    });
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i]!;
      const right = i + 1 < level.length ? level[i + 1]! : left;
      next.push(hashRfc6962MerkleInternal(left, right));
    }
    level = next;
    idx = Math.floor(idx / 2);
  }
  return proof;
}

export function verifyMerkleInclusionProof(
  leafPayload: string,
  proof: readonly MerkleInclusionProofNode[],
  expectedRootHex: string,
): boolean {
  let hash = hashRfc6962MerkleLeaf(leafPayload);
  for (const step of proof) {
    hash =
      step.direction === 'LEFT'
        ? hashRfc6962MerkleInternal(step.siblingHashHex, hash)
        : hashRfc6962MerkleInternal(hash, step.siblingHashHex);
  }
  return hash === expectedRootHex;
}
```

---

### 2.3 Defect 1.3 — `packages/kernel/src/privacy/pii-registry.ts` (`310 lines` — Overly Broad `TR_PLATE_REGEX` & `ICD10_REGEX` at `Lines 213–214` and Prototype Stripping in `scrubCopilotOutputPii` at `Lines 266–285`)

#### Verbatim Broken Code on Disk (`packages/kernel/src/privacy/pii-registry.ts:213–214`):
```ts
const TR_PLATE_REGEX = /\b(?:0[1-9]|[1-7][0-9]|8[01])\s*[A-Z]{1,3}\s*\d{2,4}\b/gi;
const ICD10_REGEX = /\b[A-TV-Z][0-9][0-9AB](?:\.[0-9A-TV-Z]{1,4})?\b/g;
```
Look at line `214`: because `(?:\.[0-9A-TV-Z]{1,4})?` has a trailing `?`, the decimal dot is optional! Therefore ANY 3-character building block or room code like `"B20"`, `"C12"`, `"A01"`, `"F10"` matches `ICD10_REGEX` and is corrupted into `"[REDACTED_ICD10]"`! And in `scrubCopilotOutputPii` (`lines 266–285`), `typeof data === 'object'` clones `Money`, `Decimal`, and `Date` instances into plain `{}` objects, destroying their methods!

#### Exact Replacement Code to Implement in `packages/kernel/src/privacy/pii-registry.ts`:
```ts
const TR_PLATE_REGEX =
  /(?<!(?:BLOCK|BLOK|ROOM|ODA|UNIT|FLOOR|KAT)\s*)\b(?:0[1-9]|[1-7][0-9]|8[01])\s+[A-Z]{1,3}\s+\d{2,4}\b/gi;
// Require explicit decimal subcode (e.g. M54.5, J06.9) so 3-char hotel room/block codes like B20 or A10 are never corrupted:
const ICD10_REGEX = /\b[A-TV-Z][0-9][0-9AB]\.[0-9A-TV-Z]{1,4}\b/g;
```
And in `scrubCopilotOutputPii` (`lines 266–285`):
- Before iterating `Object.entries(data)`, check `if (data instanceof Date || typeof (data as { toKurus?: unknown }).toKurus === 'function' || typeof (data as { toDecimalPlaces?: unknown }).toDecimalPlaces === 'function') return data;` so `Money`, `Decimal`, and `Date` instances are preserved intact!

---

### 2.4 Defect 1.4 — `packages/contracts/src/structural-allowlist.ts` (`263 lines` — Root Sibling Key Bypass at `Lines 187–190` & Missing Value-Level PII Scanning at `Lines 217–235`)

#### Verbatim Broken Code on Disk (`packages/contracts/src/structural-allowlist.ts:187–190, 217–235`):
```ts
  const rawObj = payload as Record<string, unknown>;
  const structuralEntities =
    rawObj.structuralEntities && typeof rawObj.structuralEntities === 'object'
      ? (rawObj.structuralEntities as Record<string, unknown>)
      : rawObj;
```
1. If a caller passes `{ structuralEntities: { ...valid... }, extraLeakedGuests: [{ tckn: "10000000146" }] }`, lines `187–190` extract `rawObj.structuralEntities` and **completely ignore `rawObj.extraLeakedGuests`**, returning `valid: true`!
2. Inside `for (const key of Object.keys(rec))` (`lines 217–235`), it only validates `key` against `allowedFields` and `PROHIBITED_EXPORT_KEYWORDS`—it **never inspects `rec[key]` values**, allowing `{ property_code: "TR330006100519786457841326" }` or `{ metric_code: "10000000146" }` to pass with `valid: true`!

#### Exact Replacement Code to Implement in `packages/contracts/src/structural-allowlist.ts`:
```ts
  const ALLOWED_ENVELOPE_WRAPPER_KEYS = new Set([
    'header',
    'payload',
    'structuralEntities',
    'installationId',
    'exportId',
    'schemaVersion',
    'exportedAt',
  ]);

  if (rawObj.structuralEntities && typeof rawObj.structuralEntities === 'object') {
    for (const rootKey of Object.keys(rawObj)) {
      if (!ALLOWED_ENVELOPE_WRAPPER_KEYS.has(rootKey)) {
        violations.push(`Unregistered top-level envelope key: "${rootKey}"`);
        unregisteredFields.push(rootKey);
      }
    }
  }
```
And inside `for (const key of Object.keys(rec))` (`after line 233`), add recursive value inspection `scanExportValueForPii((rec as Record<string, unknown>)[key], `${sectionName}[${i}].${key}`)` using `@panoptesh/kernel`'s `isValidTckn`, `isValidVkn`, `isValidIban`, and `isValidLuhnPan`:
- 11-digit valid TCKN (`/\b[1-9]\d{10}\b/g` passing `isValidTckn`) -> pushes `'RAW_TCKN_IN_VALUE'` to `prohibitedTokensFound` and `violations`.
- 10-digit valid VKN (`/\b\d{10}\b/g` passing `isValidVkn` when not an anonymized `coh_` hash) -> pushes `'RAW_VKN_IN_VALUE'`.
- ISO-13616 IBAN (`/\b[A-Z]{2}\d{2}(?:\s*[A-Z0-9]{4}){3,7}(?:\s*[A-Z0-9]{1,4})?\b/gi` passing `isValidIban`) -> pushes `'RAW_IBAN_IN_VALUE'`.
- Luhn PAN (`/\b(?:\d{4}[ -]?){3}\d{4}\b|\b\d{13,19}\b/g` passing `isValidLuhnPan`) -> pushes `'RAW_CARD_PAN_IN_VALUE'`.
- Email (`/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/`) -> pushes `'RAW_EMAIL_IN_VALUE'`.
- Phone (`/(?:\+90\s*|0)?\s*5\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b/`) -> pushes `'RAW_PHONE_IN_VALUE'`.
- Passport MRZ (`/P<[A-Z]{3}[A-Z0-9<]{15,}/`) -> pushes `'RAW_MRZ_IN_VALUE'`.

---

### 2.5 Defect 1.5 — `packages/db/src/read-replica.ts` (`279 lines` — Comma-Join SQL Bypass & CTE Alias Handling in `validateAiCopilotQuery` at `Lines 64–131`)

#### Verbatim Broken Code on Disk (`packages/db/src/read-replica.ts:104–130`):
```ts
  // Table access check: Extract all FROM and JOIN identifiers
  const tableRefRegex = /\b(?:FROM|JOIN)\s+([a-zA-Z0-9_"]+(?:\.[a-zA-Z0-9_"]+)?)/gi;
  let match: RegExpExecArray | null;

  while ((match = tableRefRegex.exec(cleanSql)) !== null) {
    let rawTable = match[1]!.replace(/"/g, '').toLowerCase();
```
A query with a comma-join `SELECT * FROM ai_ro_reservations, public.iam_staff_user` only matches `ai_ro_reservations` after `FROM` and completely misses `, public.iam_staff_user`!

#### Exact Replacement Code to Implement in `packages/db/src/read-replica.ts` (`lines 104–131`):
```ts
  // 1. Collect all CTE aliases declared in WITH [RECURSIVE] cte_name AS (...)
  const cteAliases = new Set<string>();
  const cteRegex = /\b(?:WITH(?:\s+RECURSIVE)?|,)\s*([a-zA-Z_][a-zA-Z0-9_"]*)\s+AS\s*\(/gi;
  let cteMatch: RegExpExecArray | null;
  while ((cteMatch = cteRegex.exec(cleanSql)) !== null) {
    cteAliases.add(cteMatch[1]!.replace(/"/g, '').toLowerCase());
  }

  // 2. Tokenize all FROM <table_list> and JOIN <table_ref> clauses (supporting comma-joins)
  const fromOrJoinClauseRegex =
    /(?<!\bEXTRACT\s*\([^)]*)\b(FROM|JOIN)\s+([\s\S]+?)(?=\b(?:WHERE|GROUP\s+BY|ORDER\s+BY|LIMIT|OFFSET|HAVING|UNION|INTERSECT|EXCEPT|WINDOW|ON|USING|LEFT\s+JOIN|RIGHT\s+JOIN|INNER\s+JOIN|FULL\s+JOIN|CROSS\s+JOIN|JOIN)\b|[;)]|$)/gi;

  let clauseMatch: RegExpExecArray | null;
  while ((clauseMatch = fromOrJoinClauseRegex.exec(cleanSql)) !== null) {
    const kw = clauseMatch[1]!.toUpperCase();
    const rawSegment = clauseMatch[2]!.trim();
    const items = kw === 'FROM' ? rawSegment.split(',') : [rawSegment];

    for (const item of items) {
      const trimmed = item.trim();
      if (!trimmed || trimmed.startsWith('(')) continue;
      const firstToken = trimmed.split(/[\s,()]+/)[0] ?? '';
      let rawTable = firstToken.replace(/"/g, '').toLowerCase();
      if (!rawTable) continue;

      if (rawTable.startsWith('public.')) {
        rawTable = rawTable.slice(7);
      }
      if (
        rawTable === 'select' ||
        rawTable.startsWith('unnest') ||
        rawTable.startsWith('jsonb_') ||
        rawTable.startsWith('pg_') ||
        rawTable.startsWith('information_schema.') ||
        cteAliases.has(rawTable)
      ) {
        continue;
      }
      if (!ALLOWED_VIEW_SET.has(rawTable)) {
        throw new BaseTableAccessForbiddenError(rawTable);
      }
    }
  }
```
Also export `export const assertReadOnlyReplicaQuery = validateAiCopilotQuery;`.

---

### 2.6 Defect 1.6 — `packages/domain/src/inventory/lock-off-dag-solver.ts` (`1,072 lines` — Per-Category `sellableParents` Overcount at `Lines 441–475`, 1-Hop Search at `Lines 758–839`, and Confirmed-Booking Eviction at `Lines 841–880`)

#### Verbatim Broken Code on Disk (`packages/domain/src/inventory/lock-off-dag-solver.ts:441–443, 473–475, 855–864`):
```ts
        if (parentFree && treeChildrenFree) {
          sellableParents++;
        }
...
        if (isParent) {
          available = sellableParents; // <-- Assigns global sum across all parent trees to every parent category!
        }
...
        // Lines 855-864 (BROKEN — EVICTS CONFIRMED GUESTS):
        if (item.kurus > conflictingKurus) {
          for (const cReqId of conflictingReqIds) {
            ...
            currentAssignments.delete(cReqId);
          }
```

#### Exact Replacement Code to Implement in `packages/domain/src/inventory/lock-off-dag-solver.ts`:
1. **Per-Category `sellableParentsByCategory` (`lines 420–475`)**:
   - Track `const sellableParentsByCategory = new Map<string, number>();`.
   - When `parentFree && treeChildrenFree`, increment `sellableParentsByCategory.set(tree.parentUnit.categoryCode, (sellableParentsByCategory.get(tree.parentUnit.categoryCode) ?? 0) + 1)`.
   - At line `474`, set `available = sellableParentsByCategory.get(catCode) ?? 0;`.
2. **Multi-Hop BFS Augmenting-Path Search (`Step B`, `lines 758–840`) & Confirmed-Booking Protection (`Step C`, `lines 841–880`)**:
   - Extend `LockOffAllocationRequest` with `readonly isPinnedToUnit?: boolean; readonly pinnedUnitId?: string; readonly isConfirmedCannotEvict?: boolean;`.
   - Implement recursive BFS/DFS augmenting-path chain search (`MAX_AUGMENT_DEPTH = 6`) in `Step B` (`lines 758–840`) that relocates movable unpinned conflicting reservations across alternative physical units of the same category.
   - In `Step C` (`lines 841–880`), check if any conflicting booking `cReq` has `cReq.isConfirmedCannotEvict === true || cReq.isPinnedToUnit === true`; if so, **never evict** (`continue;`).

---

### 2.7 Defect 1.7 — `packages/domain/src/pricing/completed-month-pricing-engine.ts` (`349 lines` — Positional Child Quotas, 3rd/4th Adult Curves, Board Supplements & Stay-Pay in `evaluateOccupancyChildPricing` at `Lines 169–349`)

#### Verbatim Broken Code on Disk (`packages/domain/src/pricing/completed-month-pricing-engine.ts:249–251, 313–315`):
```ts
    // Match child to age bracket (ignores whether this is 1st child vs 2nd child!)
    const bracket = config.brackets.find(
      (b) => item.completedMonths >= b.minMonths && item.completedMonths <= b.maxMonths,
    );
...
  } else if (effectiveAdultCount > 1) {
    adultBaseRate = config.adultBaseRate.multiply(effectiveAdultCount); // <-- No 3rd/4th adult extra-bed discount!
  }
```

#### Exact Replacement Code to Implement in `packages/domain/src/pricing/completed-month-pricing-engine.ts`:
1. Add `readonly childPositionIndex?: number | undefined;` (`1` = 1st child, `2` = 2nd child, `3` = 3rd+ child) to `ChildAgeBracket`.
2. In `evaluateOccupancyChildPricing` (`lines 225–285`):
   - Track `let positionalChildIndex = 1;` for each child not consumed by `singleAdultOverride`.
   - Match a position-specific bracket first (`b.childPositionIndex === positionalChildIndex && item.completedMonths >= b.minMonths && item.completedMonths <= b.maxMonths`), falling back to a position-agnostic bracket (`b.childPositionIndex == null && item.completedMonths >= b.minMonths && item.completedMonths <= b.maxMonths`).
   - Increment `positionalChildIndex++`.
3. Support optional `thirdAdultDiscountPercent` and `fourthAdultDiscountPercent` on `RatePlanChildPricingConfig` (when `effectiveAdultCount >= 3`, 1st & 2nd adults pay `1.00x`, 3rd adult pays `1 - thirdAdultDiscountPercent`, 4th+ adult pays `1 - fourthAdultDiscountPercent`).
4. Export aliases `calculateCompletedMonthNightPrice = evaluateOccupancyChildPricing` and `computeStayChildPricing = evaluateOccupancyChildPricing`, plus multi-night `calculateMultiNightResortContractStayQuote(config, stayInput)` supporting board supplements (`RO`, `BB`, `HB`, `FB_PLUS`, `UAI`), seasonal bands, and Stay-Pay (`7=6`, `14=12`) cheapest-night deduction.

---

### 2.8 Defect 1.8 — `packages/domain/src/finance/triple-ledger-engine.ts` (`Lines 85–108`) & `packages/domain/src/ledger/triple-ledger-engine.ts` (`Lines 611–618, 870–947`)

#### Verbatim Broken Code on Disk:
1. **`packages/domain/src/finance/triple-ledger-engine.ts:85–98` (UTC Month-End Bug)**:
   ```ts
   const compYear = compDate.getUTCFullYear();
   const compMonth = compDate.getUTCMonth(); // <-- Uses UTC instead of Europe/Istanbul (UTC+3)!
   const compDay = compDate.getUTCDate();
   ```
   A checkout at `2026-03-31T21:30:00Z` is `2026-04-01 00:30:00 TRT` (April 1 in Turkey!), yet `getUTCMonth()` treats it as March 31 and truncates the 7-day invoice window to 0 hours!
2. **`packages/domain/src/ledger/triple-ledger-engine.ts:611–618` (1-Kuruş Tax Rounding Leak)**:
   ```ts
   const totalTaxMultiplier = new Decimal(1).plus(kdvRate).plus(cfg.isAccommodation ? kvRate : new Decimal(0));
   const netAmountDec = compGross.amount.dividedBy(totalTaxMultiplier).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
   const netMoney = Money.from(netAmountDec, packagePriceGross.currency);
   const kdvMoney = netMoney.multiply(kdvRate);
   const kvMoney = cfg.isAccommodation ? netMoney.multiply(kvRate) : Money.zero(packagePriceGross.currency);
   ```
   When `compGross` is `10.05 TRY` (`kdvRate = 0.10`, `kvRate = 0.02`, divisor `1.12`), `netAmountDec = 8.97`, `kdvMoney = 0.90`, `kvMoney = 0.18`, and `8.97 + 0.90 + 0.18 = 10.05`, whereas for `10.01 TRY` (`10.01 / 1.12 = 8.94`, `kdv = 0.89`, `kv = 0.18`, sum = `10.01`) or `10.06 TRY` (`10.06 / 1.12 = 8.98`, `kdv = 0.90`, `kv = 0.18`, sum = **`10.06`** vs `10.05 / 1.11 = 9.05`, `kdv = 0.91`, `kv = 0.09`, sum = **`10.05`** vs `11.15 / 1.12 = 9.96`, `kdv = 1.00`, `kv = 0.20`, sum = **`11.16` != `11.15`** — a 1-kuruş leak!).
3. **`packages/domain/src/ledger/triple-ledger-engine.ts:890–928` (`runNightAuditPipeline`)**:
   - 9 of 13 stages have no domain execution logic, and line `927` hashes `JSON.stringify(stageHashPayload)` instead of `canonicalizeJson(stageHashPayload)`.

#### Exact Replacement Code to Implement:
1. In `packages/domain/src/finance/triple-ledger-engine.ts:85–98`:
   - Offset `compDate` by `+3 hours` (`const trtDate = new Date(compDate.getTime() + 3 * 3600_000);`) to extract the `Europe/Istanbul` calendar year, month, and day (`trtYear = trtDate.getUTCFullYear()`, `trtMonth = trtDate.getUTCMonth()`, `trtDay = trtDate.getUTCDate()`), and compute the 7-day and month-end deadlines at `23:59:59.999 TRT` (`20:59:59.999 UTC`, or keeping UTC midnight aligned when `input.useUtcMidnightCompat === true`).
2. In `packages/domain/src/ledger/triple-ledger-engine.ts:611–618` (`decomposePackageNightlyPosting`):
   ```ts
   const exactNetDec = compGross.amount.dividedBy(totalTaxMultiplier);
   const kdvMoney = Money.from(exactNetDec.times(kdvRate), packagePriceGross.currency);
   const kvMoney = cfg.isAccommodation
     ? Money.from(exactNetDec.times(kvRate), packagePriceGross.currency)
     : Money.zero(packagePriceGross.currency);
   // Derive netMoney by exact subtraction so netMoney + kdvMoney + kvMoney === compGross ALWAYS holds with 0 kuruş leak:
   const netMoney = compGross.subtract(kdvMoney).subtract(kvMoney);
   ```
3. In `packages/domain/src/ledger/triple-ledger-engine.ts:870–947` (`runNightAuditPipeline`):
   - Execute real stage logic for all 13 stages (`PREFLIGHT_CHECK`, `SHIFT_CLOSURE_GATE`, `POS_Z_BATCH_RECON`, `ROOM_AND_PACKAGE_POSTING` invoking `decomposePackageNightlyPosting` over `input.inHouseStays`, `BREAKAGE_SWEEP` invoking `sweepPackageBreakage`, `KUR_FARKI_ACCRUAL`, `TRIAL_BALANCE_PROOF`, `BUSINESS_DATE_ROLLOVER`, `KBS_NIGHT_RECON`, `LOGO_OUTBOX_DISPATCH`, `DOWNTIME_PACK_GENERATION`, `MERKLE_ANCHOR_SEAL` using `canonicalizeJson(stageHashPayload)`, and `COMPLETED`).
   - Export `computeCityLedgerAgingSchedule` (`0–30`, `31–60`, `61–90`, `90+` days) and `postDepositLedger340MahsupTransfer`.

---

### 2.9 Defect 1.9 — `packages/domain/src/identity/golden-profile-engine.ts` (`Lines 91–181, 265–333`) & `packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts` (`Lines 75–250`)

#### Verbatim Broken Code on Disk (`packages/domain/src/identity/golden-profile-engine.ts:109–121, 269–333`):
```ts
  // 2. Deeded Timeshare Share / Tapu Contract link
  if (
    profileA.deededTimeshareShareIds &&
    profileB.deededTimeshareShareIds &&
    ...
  ) {
    ...
    if (commonShares.length > 0) {
      score += 100; // <-- Exceeds AUTO_MERGE (90), merging husband & wife co-owning the same Tapu deed!
      matchedSignals.push(`DEEDED_TIMESHARE_TAPU_LINK (${commonShares.join(',')})`);
    }
  }
```
And in `shredGuestPiiEnvelope` (`lines 269–333`), it only replaces string fields with `'[KVKK_SHREDDED]'` without encrypting PII at profile creation time or destroying an AES-256-GCM DEK.

#### Exact Replacement Code to Implement:
1. **Spouse Auto-Merge Protection in `scoreProfileMatch` (`golden-profile-engine.ts:91–181`)**:
   - Check if both profiles have distinct non-empty `tckn` (`profileA.tckn && profileB.tckn && profileA.tckn.trim() !== profileB.tckn.trim()`) or distinct non-empty `passportNumber` (`profileA.passportNumber && profileB.passportNumber && profileA.passportNumber.trim() !== profileB.passportNumber.trim()`).
   - When two profiles have **different** TCKNs or Passports (or different normalized first names when sharing a `deededTimeshareShareIds` contract), cap the shared `deededTimeshareShareIds` signal at `+65` (`MANUAL_REVIEW_SUGGESTION`, `< 90 AUTO_MERGE`) so co-owner spouses are flagged for household linking/review and NEVER auto-merged into one person! (When TCKN/Passport is not conflicting and `fullName` matches, `65 + 20 + 40 >= 90` still triggers `AUTO_MERGE` for true duplicate records of the same owner!).
2. **Real AES-256-GCM Subject DEK Lifecycle in `shredGuestPiiEnvelope` & `executeKvkkCryptoShredding` (`golden-profile-engine.ts:265–333` & `kvkk-crypto-shredder-and-outbox-worker.ts:75–250`)**:
   - Add an ingest-time subject DEK registry `registerSubjectPiiEncryptionKey(profile: GoldenProfile)` (backed by `SubjectEncryptionKeyRepositoryPort` / PostgreSQL `public.subject_encryption_keys` at `schema.prisma:436` with in-memory fallback for standalone unit tests) that allocates a 32-byte `aes-256-gcm` DEK (`crypto.randomBytes(32)`) and encrypts the profile's PII fields.
   - In `shredGuestPiiEnvelope` (and exported alias `export const executeKvkkCryptoShredding = shredGuestPiiEnvelope`), locate the subject's 32-byte DEK, compute `destroyedKeyFingerprintSha256`, **zero-fill the DEK buffer in place (`dekBuffer.fill(0)`)**, delete the key from the vault/repository, verify that ciphertext decryption throws an authentication error (`ciphertextVerifiedUnrecoverable: true`), and return `{ anonymizedProfile, receipt }`.

---

### 2.10 Defect 1.10 — `packages/domain/src/integrations/logo-gib-kbs-bridge.ts` (`434 lines` — Float `Number()` Coercions at `Lines 161–221`, Unescaped KBS XML at `Lines 305–335`, and Cross-VKN ÖKC Receipt Deduction at `Lines 391–413`)

#### Verbatim Broken Code on Disk (`packages/domain/src/integrations/logo-gib-kbs-bridge.ts:395–413`):
```ts
  for (const r of input.priorOkcReceipts) {
    totalPriorOkcAmount = totalPriorOkcAmount.add(r.amountTry);
    totalPriorOkcKdv = totalPriorOkcKdv.add(r.kdvTry);
    refs.push(`ÖKC-${r.receiptNumber}/Z-${r.zNumber}`);
  }
```
Notice `r.outletVknId` (`line 351`) is never checked against the invoice's seller VKN, and `netKv` at line `412` is left unadjusted (`const netKv = unadjustedKv;`)!

#### Exact Replacement Code to Implement in `packages/domain/src/integrations/logo-gib-kbs-bridge.ts`:
1. Add `readonly invoiceSellerVknId?: string | undefined;` to `OkcFinalReconciliationInput` (`line 355`).
2. In `reconcileOkcReceiptsOnFinalEFatura` (`lines 395–413`):
   - If `input.invoiceSellerVknId` is provided, filter (or reject if `strictVknMatch === true`) `priorOkcReceipts` where `r.outletVknId !== input.invoiceSellerVknId` so a sister-company Clinic ÖKC receipt (`9990002222`) is never deducted from a Hotel OpCo e-Fatura (`9990001111`)!
   - Escape all XML values in `buildDualJurisdictionKbsPayload` (`lines 305–335`) with `escapeXml()`.

---

### 2.11 Defect 1.11 — `packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts` (`988 lines` — Therapist `certifiedSkills` Verification at `Lines 132–196` & `Europe/Istanbul` TAPDK Alcohol Cutoff at `Lines 789–820`)

#### Verbatim Broken Code on Disk (`packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts:789–811`):
```ts
    const birth = input.guestBirthDate;
    const now = input.transactionTimestamp;
    const completedMonths =
      (now.getFullYear() - birth.getFullYear()) * 12 +
      (now.getMonth() - birth.getMonth()) -
      (now.getDate() < birth.getDate() ? 1 : 0);
...
    if (input.outletType === 'RETAIL') {
      const hour = input.transactionTimestamp.getHours();
      if (hour >= 22 || hour < 6) {
```
`getHours()` uses the host machine's local timezone (or UTC in Docker), not Turkish statutory time (`Europe/Istanbul`, `UTC+3`)!

#### Exact Replacement Code to Implement in `packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts`:
1. Add `readonly requiredSkill?: string | undefined;` to `SpaBookingRequest` (`line 27`) and `'UNCERTIFIED_SKILL'` to `conflictDimension` (`line 58`).
   - In `validateFiveDimensionalSpaBooking` (`after line 146`):
     ```ts
     if (request.requiredSkill && !roster.certifiedSkills.includes(request.requiredSkill)) {
       errors.push(
         `Dimension 2 Skill Error: Therapist "${tid}" is not certified for skill "${request.requiredSkill}".`,
       );
       return {
         valid: false,
         errors,
         conflictDimension: 'UNCERTIFIED_SKILL',
         sessionInterval,
         turnaroundInterval,
         refillInterval,
       };
     }
     ```
2. In `evaluateWristbandSpend` (`lines 789–820`):
   - Extract the hour in `Europe/Istanbul` (`Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Istanbul', hour: 'numeric', hour12: false }).format(input.transactionTimestamp)`), and evaluate completed months using `computeCompletedMonthsAge` in `Europe/Istanbul` calendar date.

---

### 2.12 Defect 1.12 — `packages/domain/src/reports/step6-report-formula-engine.ts` (`786 lines`), `complete-32-report-families-engine.ts` (`2,381 lines`), and `statutory-document-generators.ts` (`2,691 lines`)

1. **`packages/domain/src/reports/step6-report-formula-engine.ts` (`lines 201–207, 369–410`)**:
   - Add `readonly sgkCeilingGrossTry?: Money | undefined;` (defaulting to **`7.5 × minimumWageGrossTry`**, per Law 5510 Art. 82) to `TurkishPayrollDenklestirmeInput`.
   - At lines `369–376` and `425–435` (employer SGK share), cap the SGK premium base at `const sgkBaseTry = totalGrossWageTry.amount.greaterThan(sgkCeilingTry.amount) ? sgkCeilingTry : totalGrossWageTry;` before multiplying by `0.14` (employee SGK), `0.01` (employee unemployment), `employerSgkRate` (`0.1575` / `0.2075`), and `0.02` (employer unemployment)!
2. **`packages/domain/src/reports/complete-32-report-families-engine.ts` (`lines 162–192, 995–1025`)**:
   - In `buildRpt11` (`lines 995–1025`), delete the magic decimal multipliers `'0.56239015817'`, `'0.26010544815'`, and `'0.08989455185'`. Use `allocateKurusWaterfall(debits, [65, 26, 9])` (and `allocateKurusWaterfall(credits, [65, 26, 9])`) or explicit live ledger balances from `filter.liveState` so `Opening + Debits - Credits === Closing` holds with `0n` kuruş residual.
   - Update `applyLiveOverrides()` (`lines 162–192`) and `buildRpt01`..`buildRpt32` so when `filter.liveState` is supplied, every report family populates its rows and summary totals dynamically from the live tenant state.
3. **`packages/domain/src/reports/statutory-document-generators.ts` (`lines 118–120, 167, 542, 1602–1680`)**:
   - In `sanitizeUtf8Comment` (`lines 118–120`), escape `\`, `(`, and `)`:
     ```ts
     function sanitizeUtf8Comment(text: string): string {
       return text
         .replace(/[\r\n]+/g, ' ')
         .replace(/\\/g, '\\\\')
         .replace(/\(/g, '\\(')
         .replace(/\)/g, '\\)');
     }
     ```
   - At line `542`, expand `const scales = ['', 'Bin', 'Milyon', 'Milyar', 'Trilyon', 'Katrilyon'];`.
   - At lines `1602–1680` (`buildGibUblTr121InvoiceXml`), group `input.lines` by `line.kdvRatePercent` (defaulting to `input.kdvPercent`) to emit one `<cac:TaxSubtotal>` per distinct VAT rate inside header `<cac:TaxTotal>` and emit `<cac:TaxTotal>` inside each `<cac:InvoiceLine>`.

---

### 2.13 Defect 1.13 — `packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts` (`820 lines`), `copilot-45-scoped-tools-catalogue.ts` (`1,514 lines`), and `packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts` (`1,970 lines`)

1. **`packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts` (`lines 120–196`)**:
   - Preserve `Money`, `Decimal`, and `Date` object instances inside `scrubCopilotOutputPii` (`if (data instanceof Date || data instanceof Money || data instanceof Decimal) return data;`) and delegate string scrubbing to `@panoptesh/kernel`'s `scrubTextPii`.
2. **`packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts` (`lines 161–993`)**:
   - Allow `executeScopedCopilotToolFromCatalogue` to read live operational figures from `rawArgs.liveSnapshot` / `turnState` when provided, wrap untrusted free-text outputs with `wrapUntrustedFreeTextWithNonce`, and compute `preconditionStateHash` in `stageProposalToolExecution` over canonical target entity state.
3. **`packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts` (`lines 555, 895, 946, 1195–1198`)**:
   - Ensure all generated guest TCKNs pass `isValidTckn()` (computing mod-10 10th and 11th check digits from the first 9 digits).
   - Replace `recordBalancedJournal(amountMinor)` (`lines 1195–1198`) with separate double-entry debit leg (`100/102/108/120`) and credit leg (`600.01/600.02/391.10/360.01/340`) accumulators and verify `totalDebitMinor === totalCreditMinor`.

---

## 3. Layer 1 Verification & Acceptance Gate

```bash
pnpm --filter @panoptesh/kernel build && pnpm --filter @panoptesh/contracts build && pnpm --filter @panoptesh/db build && pnpm --filter @panoptesh/domain build && pnpm --filter @panoptesh/kernel test && pnpm --filter @panoptesh/contracts test && pnpm --filter @panoptesh/db test && pnpm --filter @panoptesh/domain test && npx vitest run tests/arch/arch.test.ts
```

### Mandatory Zero-Fake Assertions for Layer 1:
1. `Money.from('10.00', 'TRY').divideExact(3)` MUST throw `InvalidAllocationError`.
2. `decomposePackageNightlyPosting` on `11.15 TRY` (`10%` KDV + `2%` KV) MUST produce `net + kdv + kv === 11.15 TRY` (`0n` kuruş leak).
3. `scoreProfileMatch` on two co-owner spouses with distinct TCKNs (`10000000146` vs `10000000224`) sharing `deededTimeshareShareIds: ['DEED-01']` MUST return `decision: 'MANUAL_REVIEW_SUGGESTION'` (`totalScore < 90`, never `'AUTO_MERGE'`).
4. `validateAiCopilotQuery("WITH my_cte AS (SELECT * FROM ai_ro_reservations) SELECT * FROM my_cte")` MUST succeed, while `validateAiCopilotQuery("SELECT * FROM ai_ro_reservations, public.iam_staff_user")` MUST throw `BaseTableAccessForbiddenError('iam_staff_user')`.
5. `validateStructuralExportPayload({ structuralEntities: { financial_kpi_summary: [{ property_code: "TR330006100519786457841326" }] } })` and `{ structuralEntities: {...}, extraLeak: [{ tckn: "10000000146" }] }` MUST return `valid: false`.
6. `shredGuestPiiEnvelope` / `executeKvkkCryptoShredding` MUST zero-fill the subject's 32-byte AES-256-GCM DEK (`ciphertextVerifiedUnrecoverable === true`).
7. `LockOffDagInventorySolver` with a confirmed (`isConfirmedCannotEvict: true`) booking on Unit `101` MUST NOT evict that booking when a higher-paying parent suite booking requests Unit `100`.
8. `grep -c "0.56239015817" packages/domain/src/reports/complete-32-report-families-engine.ts` MUST equal `0`.
