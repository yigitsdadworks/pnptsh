# SPRINT 07 — LAYER 07: EXTERNAL STATUTORY, OTA & ERP CONNECTORS (`GİB`, `Dual-KBS`, `U-ETDS`, `İYS`, `Law 5651 TSA`, `Logo REST`, `SanTSG OTA`)
**Execution Mode**: **SINGLE SEQUENTIAL HYDROGEN (`medium`) SUBAGENT — ZERO CONCURRENCY**  
**Order in Sequence**: **Sprint 7 of 9** (Starts ONLY after `SPRINT-06` passes all gates; must complete before `SPRINT-08` starts)  
**Companion Remediation Blueprint**: [`docs/remediation-plans-9-layers/LAYER-07-EXTERNAL-STATUTORY-OTA-AND-ERP-CONNECTORS.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-07-EXTERNAL-STATUTORY-OTA-AND-ERP-CONNECTORS.md)  
**Target Integrity**: `50%` → `100%`

---

## 1. Mission Brief for the Single Hydrogen Executor Subagent

You are the sole executor subagent running on `/Users/yigithurulas/Desktop/panoptes-hotel` for **Sprint 07 (Layer 07)**. No other subagents are running concurrently.

Your mission is to bring **Layer 07 (External Statutory, OTA & ERP Connectors: `@panoptesh/connector-tr-statutory`, `@panoptesh/connector-logo-rest`, `@panoptesh/connector-ota-santsg`, and the 7-channel Outbox Dispatcher in `apps/edge-api-server/src/http-rpc-gateway.ts`)** from `50%` to `100%` cryptographic, statutory, and wire-protocol completeness.

### Mandatory Pre-Read Before Making Any Edit
Before editing any file, read:
1. [`docs/remediation-plans-9-layers/LAYER-07-EXTERNAL-STATUTORY-OTA-AND-ERP-CONNECTORS.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-07-EXTERNAL-STATUTORY-OTA-AND-ERP-CONNECTORS.md) (all 124 lines)
2. Every target file range listed in Tasks `7.1` through `7.5`.

### Strict Architectural Laws for Sprint 07
- **Self-Contained X.509 Certificate Verification in `verifyUblTrXadesBesSignature`**: Signed UBL-TR 1.2.1 XML documents must embed `<ds:X509Certificate>` inside `<ds:KeyInfo><ds:X509Data>`, and `verifyUblTrXadesBesSignature(xmlPayload)` must extract the public key from `<ds:X509Certificate>` (or configured PEM env/fallback) so signed invoices verify deterministically even across process restarts.
- **Multi-Byte ASN.1 DER Length Encoding (`0x81`/`0x82`) & RSA-2048 Signing in `KamuSmTsaClient`**: Never use a single byte `Buffer.from([0x30, respBody.length])` for ASN.1 DER `SEQUENCE` lengths `>= 128` bytes.
- **Zero Unwired Outbox Channels**: `handleOutboxRoute` in `http-rpc-gateway.ts` must dispatch all 7 channels (`DUAL_KBS` via `submitDualKbsNotification`, `GIB_UBL_TR`, `LOGO_REST_GL`, `OTA_ARI`, `UETDS_SHUTTLE_MANIFEST`, `IYS_CONSENT_SYNC`, and `LAW_5651_TIMESTAMP`) using each outbox item's dynamic payload fields rather than hardcoded amounts or VKNs.

---

## 2. Exclusive File Ownership List for Sprint 07

You have exclusive read/write ownership of these 5 files:

| # | File Path | Current Lines | Defect ID |
| :--- | :--- | :--- | :--- |
| 1 | [`packages/connector-tr-statutory/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/index.ts) | `1,281` | Task 7.1 |
| 2 | [`packages/connector-tr-statutory/src/uetds-and-5651-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/uetds-and-5651-engine.ts) | `738` | Task 7.2 |
| 3 | [`packages/connector-logo-rest/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-logo-rest/src/index.ts) | `717` | Task 7.3 |
| 4 | [`packages/connector-ota-santsg/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-ota-santsg/src/index.ts) | `788` | Task 7.4 |
| 5 | [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) | `8,063` (`L4620–5025`) | Task 7.5 |

---

## 3. Step-by-Step Sequential Execution Tasks

Execute Tasks `7.1` through `7.5` in exact sequential order.

### Task 7.1 — Self-Contained `<ds:X509Certificate>` Verification in `verifyUblTrXadesBesSignature` & Dynamic Seller VKN / Multi-Line `<cac:InvoiceLine>` in `buildFinalCheckoutInvoice`
**Target File**: [`packages/connector-tr-statutory/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/index.ts) (`Lines 550–695, 795–955`)  
**Blueprint Reference**: `LAYER-07` Section `2.1` (`lines 42–58`)

1. Read `packages/connector-tr-statutory/src/index.ts` (`lines 550–700` and `795–960`).
2. In `buildMaliMuhurRsa2048AndX509Material()` and `verifyUblTrXadesBesSignature(xmlPayload)` (`lines 550–695`):
   - Support loading deterministic PEM key material from `process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM']` / `PUBLIC_KEY_PEM` when configured.
   - In `verifyUblTrXadesBesSignature(xmlPayload)`, extract `<ds:X509Certificate>([^<]+)</ds:X509Certificate>` from `xmlPayload`, extract its SubjectPublicKeyInfo (`spki`) DER from the ASN.1 X.509 sequence (falling back to `MALI_MUHUR_RSA_PUBLIC_KEY_PEM` if malformed), and verify both `<ds:Reference URI="">` and `<ds:Reference Type="http://uri.etsi.org/01903#SignedProperties">` digests plus the RSA-SHA256 `<ds:SignatureValue>`.
3. In `buildFinalCheckoutInvoice` (`lines 795–955`):
   - Extend `FinalCheckoutInvoiceInput` with optional `sellerVkn?: string`, `sellerPartyName?: string`, `customerPartyName?: string`, and `invoiceLines?: ReadonlyArray<{ id: string; name: string; quantity: number; unitCode?: string; netAmountMoney: Money }>`.
   - Render `<cac:AccountingSupplierParty>` using `input.sellerVkn ?? '9990001111'` and `input.sellerPartyName ?? 'NARVEN TERMAL KASABA TURIZM A.S.'`.
   - Render `<cac:AccountingCustomerParty>` using `input.guestVknOrTckn` (`schemeID={input.guestVknOrTckn.length === 11 ? 'TCKN' : 'VKN'}`) and `input.customerPartyName ?? 'KONAKLAMA MISAFIR / CARI'`.
   - Emit a `<cac:InvoiceLine>` for each entry in `input.invoiceLines` (defaulting to the single accommodation line when `invoiceLines` is omitted).
   - Omit the `<cac:TaxSubtotal>` for `Konaklama Vergisi` (`0059`) when `kvMoney.isZero()` and `isCode325Exempt === true`.

---

### Task 7.2 — Fix Multi-Byte ASN.1 DER Length Encoding (`0x81`/`0x82`) & RSA-2048 Signing in `KamuSmTsaClient` (`uetds-and-5651-engine.ts`)
**Target File**: [`packages/connector-tr-statutory/src/uetds-and-5651-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/uetds-and-5651-engine.ts) (`Lines 590–738`)  
**Blueprint Reference**: `LAYER-07` Section `2.2` (`lines 61–70`)

1. Read `packages/connector-tr-statutory/src/uetds-and-5651-engine.ts` (`lines 590–738`).
2. Implement `encodeDerLength(len: number): Buffer`:
   ```ts
   export function encodeDerLength(len: number): Buffer {
     if (len < 128) return Buffer.from([len]);
     if (len < 256) return Buffer.from([0x81, len]);
     return Buffer.from([0x82, (len >> 8) & 0xff, len & 0xff]);
   }
   ```
   and `wrapDerSequence(body: Buffer): Buffer` / `wrapDerOctetString(body: Buffer): Buffer`.
3. In `KamuSmTsaClient` (`lines 673–738`):
   - Default `this.fetchFn = config.fetchImpl ?? (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : undefined);`.
   - Use `encodeDerLength` for the outer `TimeStampResp` ASN.1 DER `SEQUENCE` and inner `TimeStampToken` wrapper so payloads `>= 128` bytes are valid ASN.1 DER.
   - Sign the RFC 3161 `TSTInfo` payload with RSA-2048 (`crypto.sign('sha256', tsqDerBuffer, MALI_MUHUR_RSA_PRIVATE_KEY_PEM)`) and export `verifyRfc3161TimestampTokenDer(tokenBase64: string, expectedSha256Hex: string): boolean` from `uetds-and-5651-engine.ts` and `packages/connector-tr-statutory/src/index.ts`.

---

### Task 7.3 — Add OAuth2 `401` Token Refresh & Optional Wire Dispatch to `HttpLogoRestApiClient` (`packages/connector-logo-rest/src/index.ts`)
**Target File**: [`packages/connector-logo-rest/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-logo-rest/src/index.ts) (`Lines 316–558, 577–717`)  
**Blueprint Reference**: `LAYER-07` Section `2.3` (`lines 73–82`)

1. Read `packages/connector-logo-rest/src/index.ts` (`lines 310–717`).
2. In `HttpLogoRestApiClient` (`lines 577–717`):
   - Track `private tokenExpiresAtMs = 0;` from the OAuth2 response's `expires_in` (`Date.now() + (Number(data.expires_in ?? 3600) - 30) * 1000`).
   - Automatically re-acquire a token when `Date.now() >= this.tokenExpiresAtMs`.
   - In `queryByDocTrackNr` and `postVoucher`, if the HTTP response status is `401`, clear `this.accessToken = undefined`, call `await this.acquireOAuth2Token()`, and retry the HTTP request once with the fresh Bearer token.
3. Add async wire-dispatch wrappers `pushSalesInvoiceWithKonaklamaTaxAsync(input, client)`, `pushForeignOtaKdv2ReverseChargeAsync(input, client)`, and `pullInboundBankWireAndEftPosBatchAsync(input, client)` that check `client.getVoucherByDocNumber(docTrackNr)` for idempotency before calling `client.postVoucher(...)`, while keeping the synchronous functions backward-compatible.

---

### Task 7.4 — Add Webhook Idempotency Deduplication & Version Monotonicity to `processInboundOtaReservationWebhook` (`packages/connector-ota-santsg/src/index.ts`)
**Target File**: [`packages/connector-ota-santsg/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-ota-santsg/src/index.ts) (`Lines 584–647`)  
**Blueprint Reference**: `LAYER-07` Section `2.4` (`lines 85–93`)

1. Read `packages/connector-ota-santsg/src/index.ts` (`lines 560–660`).
2. Add a module-level deduplication cache `const processedOtaWebhookRegistry = new Map<string, ProcessedReservationResult>();` (with an exported `clearProcessedOtaWebhookRegistry()` helper for test isolation) and optional `readonly isDuplicateReplay?: boolean;` on `ProcessedReservationResult`.
3. In `processInboundOtaReservationWebhook`:
   - If `processedOtaWebhookRegistry.has(idempotencyKey)`, return `{ ...processedOtaWebhookRegistry.get(idempotencyKey)!, isDuplicateReplay: true }` immediately without re-tokenizing the VCC or creating a duplicate hold queue item.
   - Store the result in `processedOtaWebhookRegistry.set(idempotencyKey, result)` before returning.

---

### Task 7.5 — Wire All 7 Outbox Channels with Dynamic Payloads in `http-rpc-gateway.ts` (`handleOutboxRoute`)
**Target File**: [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`Lines 4620–5025`)  
**Blueprint Reference**: `LAYER-07` Section `2.5` (`lines 96–110`)

1. Read `apps/edge-api-server/src/http-rpc-gateway.ts` (`lines 4620–5025`).
2. In `handleOutboxRoute`:
   - **Channel 1 (`DUAL_KBS`)**: Call `submitDualKbsNotification(...)` (instead of raw `kbsTransmitter.transmitPrimary`) using the outbox event's dynamic guest `tckn` / `passportNumber`, `roomNumber`, `checkInUtc`, and `jurisdiction` (`'JANDARMA_KBS'` vs `'EGM_POLIS_KBS'`), so TCKN checksum validation and 4G cellular failover execute on every KBS outbox dispatch.
   - **Channel 2 (`LOGO_REST_GL`)**: Read the outbox event's dynamic `amountTry` (falling back to `'11200.00'` only when not specified on the outbox item) and debit/credit account codes when calling `pushGlMahsupVoucher`.
   - **Channel 3 (`GIB_UBL_TR`)**: Read the outbox event's dynamic `sellerVkn`, `guestVknOrTckn`, `amountTry`, `isCode325Exempt`, `invoiceLines`, and `priorOkcReceipts` when calling `buildFinalCheckoutInvoice` and `gibClient.submitSignedUblDocument`.
   - **Channel 4 (`OTA_ARI`)**: Dispatch via `otaClient.pushInventoryAvailability` / `otaClient.pushRatePlanTariff`.
   - **Channel 5 (`UETDS_SHUTTLE_MANIFEST`)**: Add a branch matching `rawChannel.includes('UETDS')` that builds the manifest via `buildUetdsShuttleManifest` and dispatches it via `uetdsAndIysClient.submitUetdsShuttleManifestSoap`.
   - **Channel 6 (`IYS_CONSENT_SYNC`)**: Add a branch matching `rawChannel.includes('IYS')` that dispatches via `uetdsAndIysClient.pushIysConsentMutation`.
   - **Channel 7 (`LAW_5651_TIMESTAMP`)**: Add a branch matching `rawChannel.includes('5651') || rawChannel.includes('TSA')` that signs the hotspot DHCP log via `buildAndSignLaw5651HotspotLog` and timestamps it via `kamuSmTsaClient.timestampLaw5651Log`.

---

## 4. Mandatory Sprint 07 Exit Gate & Verification Commands

Before concluding Sprint 07, run the following commands via `run_command` and verify **100% green output (0 errors, 0 failures)**:

```bash
# 1. Build all 3 connector packages + Typecheck full workspace
pnpm --filter @panoptesh/connector-tr-statutory build
pnpm --filter @panoptesh/connector-logo-rest build
pnpm --filter @panoptesh/connector-ota-santsg build
pnpm typecheck

# 2. Run Connector Package Unit Tests + Edge API Suite
pnpm --filter @panoptesh/connector-tr-statutory test
pnpm --filter @panoptesh/connector-logo-rest test
pnpm --filter @panoptesh/connector-ota-santsg test
pnpm vitest run tests/arch/arch.test.ts tests/edge_api_and_Zero_trust.test.ts
```

### Sprint 07 Completion Checklist (All 5 Must Be Verified)
- [ ] `buildFinalCheckoutInvoice` renders dynamic `sellerVkn`, multi-line `<cac:InvoiceLine>` elements, and omits `0059` Konaklama Vergisi when `isCode325Exempt === true` & `kvMoney.isZero()`; `verifyUblTrXadesBesSignature` extracts and verifies `<ds:X509Certificate>` from the XML.
- [ ] `KamuSmTsaClient` uses multi-byte ASN.1 DER length encoding (`encodeDerLength`), signs with RSA-2048, and passes `verifyRfc3161TimestampTokenDer`.
- [ ] `HttpLogoRestApiClient` tracks OAuth2 token expiry, retries on HTTP `401` after token refresh, and supports async wire dispatch for sales invoices, KDV-2 reverse charge, and bank/EFT-POS batches.
- [ ] `processInboundOtaReservationWebhook` deduplicates replayed webhooks via `processedOtaWebhookRegistry` (`isDuplicateReplay: true`).
- [ ] `handleOutboxRoute` in `http-rpc-gateway.ts` dispatches all 7 channels (`DUAL_KBS`, `GIB_UBL_TR`, `LOGO_REST_GL`, `OTA_ARI`, `UETDS_SHUTTLE_MANIFEST`, `IYS_CONSENT_SYNC`, `LAW_5651_TIMESTAMP`) with dynamic item payloads.
