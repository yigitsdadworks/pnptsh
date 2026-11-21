# LAYER 07: EXTERNAL STATUTORY, OTA & ERP CONNECTORS — ZERO-CONTEXT REMEDIATION BLUEPRINT

> **Carbon Blind Audit Score:** `20% Complete / 80% Missing or Stubbed`  
> **Target Completion:** `100% Production-Grade Turkish Statutory (EGM/Jandarma Dual-KBS, GİB UBL-TR 1.2.1 XAdES-BES, UAB U-ETDS, Law 6563 İYS, Law 5651 RFC 3161 TSA), Logo Tiger/Netsis REST ERP & SanTSG/OpenTravel OTA Connectors`  
> **Primary Files Modified:**
> - [`packages/connector-tr-statutory/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/index.ts) (`1,281 lines`)
> - [`packages/connector-tr-statutory/src/uetds-and-5651-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/uetds-and-5651-engine.ts) (`738 lines`)
> - [`packages/connector-logo-rest/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-logo-rest/src/index.ts) (`717 lines`)
> - [`packages/connector-ota-santsg/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-ota-santsg/src/index.ts) (`788 lines`)
> - [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`lines 4620–5025`)

---

## 1. Executive Summary of Layer 07 Flaws

Layer 07 implements the three external wire-protocol connector packages (`@panoptesh/connector-tr-statutory`, `@panoptesh/connector-logo-rest`, `@panoptesh/connector-ota-santsg`) and their unified Outbox Dispatcher (`POST /api/outbox/dispatch-pending` / `dispatch-all`) inside [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts#L4620-L5025). Direct source inspection revealed **14 specific defects** across the 5 files:

1. **In-Memory `loopbackFetchImpl` in `http-rpc-gateway.ts` (`lines 4623–4698`) Short-Circuits Network I/O:** Unless environment variables are set, `handleOutboxRoute` passes an inline `loopbackFetchImpl` closure that returns static JSON/XML strings in-memory without opening an HTTP socket or validating request headers/bodies.
2. **Ephemeral `crypto.generateKeyPairSync('rsa')` on Every Process Boot (`packages/connector-tr-statutory/src/index.ts:555–625`):** `buildMaliMuhurRsa2048AndX509Material()` generates a random RSA-2048 keypair in memory at module load time. An XAdES-BES signed UBL-TR invoice persisted to PostgreSQL cannot be verified after a server restart unless the keypair is loaded from deterministic PEM env/config or embedded inside `<ds:KeyInfo><ds:X509Data><ds:X509Certificate>` and extracted during verification!
3. **Single-Line Hardcoded `<cac:InvoiceLine>` & Supplier VKN in `buildFinalCheckoutInvoice` (`packages/connector-tr-statutory/src/index.ts:861–950`):**
   - `lines 861–894` hardcode `<cbc:ID schemeID="VKN">9990001111</cbc:ID>` and `<cbc:Name>NARVEN TERMAL KASABA TURIZM A.S.</cbc:Name>` even when the invoice is issued from Window 2 (`VKN_HOA_DEVREMULK_02` / `9990002222`), Window 3 (`VKN_CLINIC_HEALTH_03` / `9990003333`), or Window 4 (`VKN_RETAIL_OUTLETS_04` / `9990004444`).
   - `lines 939–949` always emit a single `<cac:InvoiceLine>` (`<cbc:ID>1</cbc:ID> ... <cbc:Name>Otel Konaklama Hizmeti</cbc:Name>`) instead of iterating over actual folio window line items!
   - `lines 906–931` (`<cac:TaxTotal>`) always emit `<cbc:Name>Konaklama Vergisi</cbc:Name>` (`TaxTypeCode 0059`) even when `kvMoney` is `0.00` (e.g., KDVK Art. 13/l Code 325 medical cure or F&B/Spa window).
4. **Hardcoded Invoice & GL Payloads in Outbox Dispatcher (`http-rpc-gateway.ts:4846–4980`):**
   - `line 4848` calls `kbsTransmitter.transmitPrimary(kbsXml)` directly instead of `submitDualKbsNotification(...)`, bypassing TCKN/passport validation, minor guardian checks, and 4G cellular failover!
   - `lines 4872–4895` hardcodes `Money.from('11200.00', 'TRY')` in `pushGlMahsupVoucher` instead of reading the outbox item's actual debit/credit lines.
   - `lines 4956–4964` hardcodes `grossAccommodationBaseMoney: Money.from('10000.00', 'TRY')` and `priorOkcReceipts: []` in `buildFinalCheckoutInvoice` instead of reading the target folio window's live charges and prior YN ÖKC receipts.
   - `handleOutboxRoute` (`lines 4837–4980`) has **zero branches** for `UETDS_SHUTTLE_MANIFEST`, `IYS_CONSENT_SYNC`, or `LAW_5651_TIMESTAMP`, leaving `HttpUetdsAndIysClient` and `KamuSmTsaClient` completely unwired from `/api/outbox/dispatch-pending`!
5. **`KamuSmTsaClient` Uses Single-Byte ASN.1 DER Length (`0x30, respBody.length`) That Corrupts Payloads `>= 128` Bytes (`packages/connector-tr-statutory/src/uetds-and-5651-engine.ts:696–700`):**
   - Look at `uetds-and-5651-engine.ts:694–700`:
     `statusGrantedDer` is `5` bytes, `tsqDerBuffer` is `61` bytes, and `tokenOctetDer` is `34` bytes, so `respBody.length` is `100` bytes (`0x64`), which barely fits in 1 byte—**but** an RFC 3161 `TimeStampResp` must wrap `TSTInfo` (OID `1.2.840.113549.1.9.16.1.4`) inside a CMS `SignedData` (OID `1.2.840.113549.1.7.2`) with an RSA-2048 signature (`256` bytes), whose length exceeds `127` bytes and requires multi-byte DER length encoding (`0x81`/`0x82`), plus `wireDispatched` defaults to `false` when `fetchImpl` is omitted (`lines 681, 702, 735`).
6. **`HttpLogoRestApiClient` Lacks OAuth2 `401` Token Refresh & `pushSalesInvoiceWithKonaklamaTax` / `pushForeignOtaKdv2ReverseCharge` / `pullInboundBankWireAndEftPosBatch` Never Call `client.postVoucher` (`packages/connector-logo-rest/src/index.ts:316–558, 594–685`):**
   - While `pushGlMahsupVoucher` (`lines 195–305`) accepts an optional `client?: LogoApiClient` and calls `client.getVoucherByDocNumber` + `client.postVoucher('/api/v1/glVouchers', payload)`, `pushSalesInvoiceWithKonaklamaTax` (`line 316`), `pushForeignOtaKdv2ReverseCharge` (`line 388`), and `pullInboundBankWireAndEftPosBatch` (`line 454`) only return local JSON objects and **never accept `client?: LogoApiClient` or transmit over HTTP** (`/api/v1/salesInvoices`, `/api/v1/purchaseInvoices`, `/api/v1/bankVouchers`)!
   - `HttpLogoRestApiClient.acquireOAuth2Token` (`lines 594–615`) caches `this.accessToken` forever without tracking `expiresAtMs` (`expires_in`) or retrying once on HTTP `401 Unauthorized`.
7. **`processInboundOtaReservationWebhook` Is Not Persisted to `StatefulResortDatabase` / `RouterStateSynchronizer` & Lacks Idempotency Deduplication Cache (`packages/connector-ota-santsg/src/index.ts:584–647`):**
   - `processInboundOtaReservationWebhook` computes `idempotencyKey = `${payload.channelCode}_${payload.channelReservationId}_${version}`` (`line 590`), **never checks if `idempotencyKey` was already processed**, and returns a `ProcessedReservationResult` without inserting the reservation into `StatefulResortDatabase` or `synchronizer.state.liveReservations`!

---

## 2. File-by-File Defect Inventory, Exact Line Numbers & Drop-In Replacement Code

### 2.1 [`packages/connector-tr-statutory/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/index.ts) (`lines 550–675` & `845–1025`)

- **What is Broken (Verified at `packages/connector-tr-statutory/src/index.ts:550–675` & `852–950`):**
  1. `buildMaliMuhurRsa2048AndX509Material()` (`lines 550–620`) calls `crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })` randomly on every process start, and `verifyUblTrXadesBesSignature(xmlPayload)` (`lines 636–695`) verifies against the current process's `MALI_MUHUR_RSA_PUBLIC_KEY_PEM` instead of extracting the X.509 certificate embedded inside `<ds:X509Certificate>` in the XML document (or using a deterministic configured Mali Mühür keypair).
  2. `buildFinalCheckoutInvoice` (`lines 852–950`) hardcodes Seller VKN `9990001111` (`NARVEN TERMAL KASABA TURIZM A.S.`), Customer title `KONAKLAMA MISAFIR / CARI`, and a single `<cac:InvoiceLine>` (`Otel Konaklama Hizmeti`).

- **Exact Replacement Implementation (`packages/connector-tr-statutory/src/index.ts`):**
  1. Allow `MALI_MUHUR_KEY_MATERIAL` to load from `process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM']` / `PUBLIC_KEY_PEM` when provided, and in `verifyUblTrXadesBesSignature(xmlPayload)`:
     - Extract `<ds:X509Certificate>([^<]+)</ds:X509Certificate>` from `xmlPayload`,
     - Parse its SubjectPublicKeyInfo (`spki`) DER from the ASN.1 X.509 sequence (or fall back to `MALI_MUHUR_RSA_PUBLIC_KEY_PEM`),
     - Verify both `<ds:Reference URI="">` (`invoiceDigestBase64`) and `<ds:Reference Type="http://uri.etsi.org/01903#SignedProperties">` (`signedPropsDigestBase64`) plus `crypto.verify('sha256', Buffer.from(signedInfoXml, 'utf8'), publicKey, Buffer.from(signatureValueBase64, 'base64'))`.
  2. Extend `FinalCheckoutInvoiceInput` in `buildFinalCheckoutInvoice` (`lines 795–950`) to accept optional `sellerVkn?: string`, `sellerPartyName?: string`, `customerPartyName?: string`, and `invoiceLines?: ReadonlyArray<{ id: string; name: string; quantity: number; unitCode?: string; netAmountMoney: Money }>`:
     - Render `<cac:AccountingSupplierParty>` with `input.sellerVkn ?? '9990001111'` and `input.sellerPartyName ?? 'NARVEN TERMAL KASABA TURIZM A.S.'`,
     - Render `<cac:AccountingCustomerParty>` with `input.guestVknOrTckn` (`schemeID={input.guestVknOrTckn.length === 11 ? 'TCKN' : 'VKN'}`) and `input.customerPartyName ?? 'KONAKLAMA MISAFIR / CARI'`,
     - Render `<cac:InvoiceLine>` for every line item in `input.invoiceLines` (defaulting to the single accommodation line when `invoiceLines` is omitted),
     - Omit the `<cac:TaxSubtotal>` for `Konaklama Vergisi` (`0059`) when `kvMoney.isZero()` and `isCode325Exempt === true` so Window 3 KDVK Art. 13/l (`Code 325`) medical cure invoices do not carry a spurious accommodation tax block.

---

### 2.2 [`packages/connector-tr-statutory/src/uetds-and-5651-engine.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-tr-statutory/src/uetds-and-5651-engine.ts) (`lines 673–738`)

- **What is Broken (Verified at `uetds-and-5651-engine.ts:673–738`):**
  1. `KamuSmTsaClient.timestampLaw5651Log` (`lines 697–700`) encodes the outer ASN.1 DER `SEQUENCE` length as a single byte `Buffer.from([0x30, respBody.length])`, which breaks whenever `respBody.length >= 128` bytes.
  2. `KamuSmTsaClient` (`line 681`) sets `this.fetchFn = config.fetchImpl` (leaving it `undefined` when not passed instead of defaulting to `globalThis.fetch` like `HttpUetdsAndIysClient` at `line 530`), and signs the local fallback token with `crypto.createHmac('sha256', ...)` instead of RSA-2048 asymmetric signature (`MALI_MUHUR_RSA_PRIVATE_KEY_PEM`) with a verify function `verifyRfc3161TimestampTokenDer`.

- **Exact Replacement Implementation (`uetds-and-5651-engine.ts`):**
  1. Add a proper multi-byte ASN.1 DER length encoder `encodeDerLength(len: number): Buffer` (`len < 128 ? Buffer.from([len]) : len < 256 ? Buffer.from([0x81, len]) : Buffer.from([0x82, (len >> 8) & 0xff, len & 0xff])`) and use it for all ASN.1 `SEQUENCE` and `OCTET STRING` wrappers in `encodeRfc3161TimeStampReqDer` and `KamuSmTsaClient.timestampLaw5651Log`.
  2. Sign the RFC 3161 `TSTInfo` DER payload using RSA-2048 (`crypto.sign('sha256', tsqDerBuffer, MALI_MUHUR_RSA_PRIVATE_KEY_PEM)`) and export `verifyRfc3161TimestampTokenDer(tokenBase64: string, expectedSha256Hex: string): boolean` so any Law 5651 hotspot log token can be cryptographically verified.

---

### 2.3 [`packages/connector-logo-rest/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-logo-rest/src/index.ts) (`lines 316–558` & `577–717`)

- **What is Broken (Verified at `packages/connector-logo-rest/src/index.ts:316–558`, `577–717`):**
  1. `pushSalesInvoiceWithKonaklamaTax` (`lines 316–378`), `pushForeignOtaKdv2ReverseCharge` (`lines 388–444`), and `pullInboundBankWireAndEftPosBatch` (`lines 454–558`) only construct in-memory JSON payloads and never dispatch via `LogoApiClient`.
  2. `HttpLogoRestApiClient` (`lines 577–717`) does not track OAuth2 token expiration (`this.tokenExpiresAtMs`) and does not retry on HTTP `401` by re-acquiring a fresh token.

- **Exact Replacement Implementation (`packages/connector-logo-rest/src/index.ts`):**
  1. In `HttpLogoRestApiClient` (`lines 582–615`), add `private tokenExpiresAtMs = 0;`, refresh automatically when `Date.now() >= this.tokenExpiresAtMs`, and in `queryByDocTrackNr` / `postVoucher`, if the first response returns HTTP `401`, clear `this.accessToken = undefined`, re-call `acquireOAuth2Token()`, and retry the request once.
  2. Add optional `client?: LogoApiClient` wire dispatch support (`pushSalesInvoiceWithKonaklamaTaxAsync` -> `POST /api/v1/salesInvoices`, `pushForeignOtaKdv2ReverseChargeAsync` -> `POST /api/v1/purchaseInvoices`, `pullInboundBankWireAndEftPosBatchAsync` -> `POST /api/v1/glVouchers`) with `queryByDocTrackNr` idempotency protection while keeping the synchronous payload builders backward-compatible for unit tests.

---

### 2.4 [`packages/connector-ota-santsg/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/connector-ota-santsg/src/index.ts) (`lines 584–647`)

- **What is Broken (Verified at `packages/connector-ota-santsg/src/index.ts:584–647`):**
  `processInboundOtaReservationWebhook` computes `idempotencyKey = `${payload.channelCode}_${payload.channelReservationId}_${version}`` (`line 590`), but has no deduplication registry (`processedOtaWebhookCache`) to reject or return cached results on duplicate webhook deliveries, nor does it support cancellation/modification state transitions on previously ingested bookings.
- **Exact Replacement Implementation (`packages/connector-ota-santsg/src/index.ts`):**
  Add a module-level `processedOtaWebhookRegistry = new Map<string, ProcessedReservationResult>()` (plus an optional `onPersistReservation?: (res: ProcessedReservationResult, payload: InboundOtaReservationWebhookPayload) => void` callback):
  - If `processedOtaWebhookRegistry.has(idempotencyKey)`, return `{ ...cached, isDuplicateReplay: true }` without re-tokenizing a duplicate VCC or enqueuing a duplicate hold item,
  - Track active channel bookings by `${payload.channelCode}_${payload.channelReservationId}` so `MODIFY` and `CANCEL` webhooks validate version monotonicity (`versionNumber > lastVersionNumber`) and update or release the booking.

---

### 2.5 [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`lines 4620–5025`)

- **What is Broken (Verified at `http-rpc-gateway.ts:4623–4985`):**
  1. `handleOutboxRoute` (`lines 4837–4985`) uses hardcoded amounts (`11200.00`, `10000.00`, room `201`) instead of reading the outbox item's actual payload fields (`amountTry`, `sellerVkn`, `roomNumber`, `guestName`, `tcknOrPassport`, `jurisdiction`, `priorOkcReceipts`).
  2. `handleOutboxRoute` does not dispatch `UETDS_SHUTTLE_MANIFEST` (via `HttpUetdsAndIysClient.submitUetdsShuttleManifestSoap`), `IYS_CONSENT_SYNC` (via `HttpUetdsAndIysClient.pushIysConsentMutation`), or `LAW_5651_TIMESTAMP` (via `KamuSmTsaClient.timestampLaw5651Log`).
  3. The KBS branch (`line 4848`) calls `kbsTransmitter.transmitPrimary(kbsXml)` directly instead of `submitDualKbsNotification(..., kbsTransmitter)`.

- **Exact Replacement Implementation (`http-rpc-gateway.ts:4620–5025`):**
  1. In `handleOutboxRoute`, route KBS outbox items through `submitDualKbsNotification` (with dynamic guest TCKN/passport, room number, and automatic 4G failover on primary failure), route Logo items with the outbox item's actual `amountTry` and `accountCode` lines, and route GİB UBL-TR items with the outbox item's actual `sellerVkn`, `guestVknOrTckn`, `amountTry`, and `priorOkcReceipts`.
  2. Add dedicated dispatcher branches in `handleOutboxRoute` for:
     - `rawChannel.includes('UETDS')`: builds the shuttle manifest via `buildUetdsShuttleManifest` and dispatches via `uetdsAndIysClient.submitUetdsShuttleManifestSoap`,
     - `rawChannel.includes('IYS')`: dispatches via `uetdsAndIysClient.pushIysConsentMutation`,
     - `rawChannel.includes('5651') || rawChannel.includes('TSA')`: builds the signed Law 5651 log record and dispatches binary ASN.1 DER `TimeStampReq` via `kamuSmTsaClient.timestampLaw5651Log`.
  3. Expose a built-in local statutory/ERP/OTA loopback HTTP endpoint router inside `EdgeHttpRpcGateway` (`/api/mock-external/kbs-soap`, `/api/mock-external/gib-ubl`, `/api/mock-external/logo-rest/*`, `/api/mock-external/santsg/*`, `/api/mock-external/uetds-soap`, `/api/mock-external/iys-rest/*`, `/api/mock-external/kamusm-tsa`) so when external WAN URLs are not configured in local/CI environments, connectors still execute real HTTP `fetch` serialization/deserialization against the local gateway wire endpoints.

---

## 3. Verification & Acceptance Criteria for Layer 07

1. **UBL-TR 1.2.1 Multi-Line & Self-Contained XAdES-BES Verification Test:**
   - Calling `buildFinalCheckoutInvoice` with 3 folio line items and Seller VKN `9990002222` produces an XML document containing `<cbc:ID schemeID="VKN">9990002222</cbc:ID>`, 3 `<cac:InvoiceLine>` elements, and an RSA-2048 XAdES-BES `<ds:Signature>` that passes `verifyUblTrXadesBesSignature(xml)` using the embedded `<ds:X509Certificate>`.
2. **Dual-KBS 4G Failover & Checksum Test:**
   - Calling `submitDualKbsNotification` when the primary fiber endpoint fails automatically fails over to `transmitCellular4g` and returns `isCellular4gFallback: true`, `networkRoute: 'CELLULAR_4G_FAILOVER'`, `statusCode: 'KBS_4G_ACK_200'`.
3. **U-ETDS SOAP, İYS REST & Law 5651 RFC 3161 ASN.1 DER Test:**
   - Dispatching `UETDS_SHUTTLE_MANIFEST`, `IYS_CONSENT_SYNC`, and `LAW_5651_TIMESTAMP` items through `POST /api/outbox/dispatch-pending` transmits valid SOAP/REST/ASN.1 DER payloads and returns `verifyRfc3161TimestampTokenDer(...) === true`.
4. **Logo REST OAuth2 Refresh & Query-Before-Retry Test:**
   - `HttpLogoRestApiClient` refreshes its OAuth2 token on HTTP `401`, queries `DOC_TRACK_NR` before posting to prevent duplicate GL/Invoice vouchers, and dispatches GL Mahsup, Konaklama Vergisi (`0059_KONAKLAMA`), KDV-2 (`10/10`), and Bank/EFT-POS vouchers.
5. **OTA Webhook Idempotency & PCI VCC Envelope Encryption Test:**
   - Replaying the same `InboundOtaReservationWebhookPayload` twice returns `isDuplicateReplay: true` without creating duplicate VCC tokens or duplicate hold queue entries; `detokenizeVccForAuthorizedCharge` blocks pre-activation (`VCC_PRE_ACTIVATION_BLOCKED`) and post-expiration (`VCC_EXPIRED_BLOCKED`) charges.
