# Round-3 Zero-Fallback Remediation Plan — Part 3 of 3
*(System Spots 7, 8, and 9: External Connectors, Hardware & PCI Services, and Authentication, RBAC & Session Security)*
**Authored By**: Blind Post-Round-2 Neon Auditor (`ae87bc7f-dc30-499a-aa2f-40c60fe3ac28`)  
**Target Repository**: `/Users/yigithurulas/Desktop/panoptes-hotel` (`HEAD: 647dedb`)

---

## Spot 7: External Statutory, OTA & ERP Connectors
*(Scope: `packages/connector-tr-statutory`, `packages/connector-ota-santsg`, `packages/connector-logo-rest`, `apps/edge-api-server/src/http-rpc-gateway.ts`)*

### Defect 7A — Critical Statutory Fake: `KamuSmTsaClient` Self-Signs Local `TSTInfo` Fallback Claiming `TUBITAK KamuSM TSA 2026`

#### Exact Files & Verbatim Broken Code
- **`packages/connector-tr-statutory/src/uetds-and-5651-engine.ts:826-845, 1049-1111`**
```ts
// Line 827-840 inside buildRfc3161TimeStampRespCmsDer:
  const rsaSignature = crypto.sign('sha256', tstInfoDer, MALI_MUHUR_RSA_PRIVATE_KEY_PEM);
  ...
  wrapDerTag(0x0c, Buffer.from('TUBITAK KamuSM TSA 2026', 'utf8')),

// Lines 1091-1110 inside KamuSmTsaClient.timestampLaw5651Log:
      } catch (err) {
        if (
          err instanceof KamuSmTsaError ||
          this.hasCustomFetch ||
          this.tsaEndpointUrl !== 'http://zd.kamusm.gov.tr/tsa'
        ) {
          throw err;
        }
      }
    }
    return {
      ...
      rfc3161TokenBase64: localTokenBase64,
      ...
      wireDispatched: false,
    };
```
Any network error on default `http://zd.kamusm.gov.tr/tsa` is silently swallowed and returns a legally worthless self-signed CMS token masquerading as TÜBİTAK KamuSM TSA!

#### Exact Drop-In Replacement
1. **DELETE** lines `1091-1110` (`localTokenBase64` silent fallback) AND delete default `MALI_MUHUR_RSA_PRIVATE_KEY_PEM` TSA forgery from `packages/connector-tr-statutory/src/uetds-and-5651-engine.ts` (`move buildRfc3161TimeStampRespCmsDer strictly to test/simulator utilities under tools/hil-hardware-simulators/`):
```ts
    if (!this.fetchFn) {
      throw new KamuSmTsaError('TSA_TRANSPORT_MISSING', 'HTTP fetch transport required for RFC 3161 TSA submission.');
    }
    const response = await this.fetchFn(this.tsaEndpointUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/timestamp-query' },
      body: new Uint8Array(tsqDerBuffer),
    });
    if (!response.ok) {
      throw new KamuSmTsaError('TSA_HTTP_ERROR', `KamuSM TSA HTTP ${response.status} on ${this.tsaEndpointUrl}`);
    }
    const rawRespBuffer = Buffer.from(await response.arrayBuffer());
    if (rawRespBuffer.length === 0) {
      throw new KamuSmTsaError('EMPTY_TSA_RESPONSE', `KamuSM TSA endpoint ${this.tsaEndpointUrl} returned 0 bytes.`);
    }
    const candidateBase64 = rawRespBuffer.toString('base64');
    if (!verifyRfc3161TimestampTokenDer(candidateBase64, record.chainedHash, this.trustedTsaRootCertPem)) {
      throw new KamuSmTsaError('INVALID_TSA_RESPONSE', `KamuSM TSA response failed CMS SignedData / TSTInfo / X.509 trust verification.`);
    }
    return {
      logId: record.logId,
      chainedHash: record.chainedHash,
      tsqDerHex,
      rfc3161TokenBase64: candidateBase64,
      tsaSerial,
      timestampedAtIso,
      wireDispatched: true,
    };
```
2. Upgrade `verifyRfc3161TimestampTokenDer` to verify the CMS signer RSA signature against the embedded/trusted TÜBİTAK KamuSM X.509 certificate chain (`trustedTsaRootCertPem` when provided, rejecting self-signed CN mismatches), and remove `wireDispatched: false` from return types (`621`).
3. **Test Updates:** `packages/connector-tr-statutory/src/__tests__/statutory.test.ts:684, 765-790` — inject an explicit test HTTP mock server/fetch (`wireDispatched: true`) using `@panoptesh/hil-hardware-simulators` TSA helper, and assert default unreachable endpoint ALWAYS rejects with `KamuSmTsaError`.

---

### Defect 7B — Embedded Private Key, Regex XML Verification, Fake No-Client ACKs & Volatile Connector Maps

#### Exact Files & Verbatim Broken Code
1. **`packages/connector-tr-statutory/src/index.ts:165-171, 346-362, 713-740, 871-874`**:
   - Hardcoded fallback `'10000000146'` / `'PANOPTESH_KBS_DEV_SIFRE'` (`165-170`).
   - `submitDualKbsCheckInNotification` initializes `let acknowledged = true;` and returns `{ acknowledged: true, statusCode: 'KBS_ACK_200' }` when `transmitter` is omitted (`346-362`)!
   - `DEV_STATIC_MALI_MUHUR_PKCS8_DER_B64` embeds a literal RSA-2048 private key in source (`713-740`).
   - `verifyUblTrXadesBesSignature` strips extensions via regex `/\s*<ext:UBLExtensions>[\s\S]*?<\/ext:UBLExtensions>/` (`871-874`) instead of W3C XML-C14N, with zero PKCS#11 HSM / smartcard interface.
2. **`packages/connector-logo-rest/src/index.ts:301-309, 395-401, 496-502`**:
   - When `client` is omitted, `pushGlMahsupVoucher`, `pushSalesInvoiceWithKonaklamaTaxAsync`, etc. return fake `{ status: 'ACK_CREATED', logicalRef: 10001 }`.
3. **`packages/connector-ota-santsg/src/index.ts:281-290, 580`**:
   - Hardcodes `'PANOPTESH_DEFAULT_CLUSTER_OTA_VCC_KEK_2026'` (`282`), keeps `vccVaultStorage` (`290`) & `processedOtaWebhookRegistry` (`580`) as RAM Maps only, and implements only SanTSG REST + generic `OTA_Envelope` XML (no Booking.com/Expedia ARI/webhook adapters or continuous ingest scheduler).

#### Exact Drop-In Replacement
1. **In `packages/connector-tr-statutory/src/index.ts`:**
   - **DELETE `DEV_STATIC_MALI_MUHUR_PKCS8_DER_B64`** (`713-740`) and hardcoded `'PANOPTESH_KBS_DEV_SIFRE'` (`165-170`). Introduce a strict `MaliMuhurSigner` interface supporting **PKCS#11 HSM / TÜBİTAK Akis Smartcard** (`Pkcs11MaliMuhurSigner` binding `pkcs11js` / SoftHSMv2 slot + PIN from secure env) and env PEM key (`PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM`), throwing `MALI_MUHUR_SIGNER_NOT_CONFIGURED` if neither is configured!
   - Replace regex XML stripping (`871-874`) with proper W3C Canonical XML 1.1 (`xml-c14n` / `xmldom`) normalization before SHA-256 XAdES digest & `X509Certificate` verification.
   - Make `transmitter: KbsSoapTransmitter` **mandatory** in `submitDualKbsCheckInNotification` (remove `if (transmitter)` guard and initial `acknowledged = true` -> call `transmitter.transmitPrimary` unconditionally or throw `KBS_TRANSMITTER_REQUIRED`).
2. **In `packages/connector-logo-rest/src/index.ts`:**
   - Make `client: LogoApiClient` **mandatory** on all `push*` / `Async` functions; delete fake `return { status: 'ACK_CREATED', logicalRef: 10001 }` fallbacks (`301-309, 395-401, 496-502`).
3. **In `packages/connector-ota-santsg/src/index.ts`:**
   - Require `process.env['PANOPTES_PCI_VAULT_KEK']` (fail on module/class init if empty — zero `'PANOPTESH_DEFAULT_CLUSTER_OTA_VCC_KEK_2026'`).
   - Delegate VCC storage to `pci-tokenization-vault` HTTP/DB store (remove `vccVaultStorage` RAM Map) and persist processed webhook idempotency keys in PostgreSQL `public.channel_manager_connection` / `public.external_ingest_source_config` (`processedOtaWebhookRegistry` backed by DB `ON CONFLICT DO NOTHING`).
   - Add Booking.com OTA/B.XML & Expedia EQC ARI + reservation pull workers (`OtaChannelPollingCoordinator`) persisting rates/allotments into `channel_sku_mapping`, `rms_daily_rate_restriction_grid`, and `b2b_allotment_daily_block`.
4. **Tests to Update:** Update `packages/connector-logo-rest/src/__tests__/logo.test.ts:65, 115, 308, 341, 497` to pass a `MockLogoApiClient` (from `@panoptesh/hil-hardware-simulators`!), update `packages/connector-tr-statutory/src/__tests__/statutory.test.ts` to inject ephemeral runtime test RSA keys via test setup + explicit `KbsSoapTransmitter`, and update `packages/connector-ota-santsg/src/__tests__/ota.test.ts` to inject a test `PANOPTES_PCI_VAULT_KEK` & PostgreSQL/mock repository.

---

### Defect 7C — Self-Hosted `/api/mock-external/*` Gateway Wiring, Fake Defaults & KDVK 13/l Exemption Skip

#### Exact File & Verbatim Broken Code
- **`apps/edge-api-server/src/http-rpc-gateway.ts:3179, 5962-6150, 6430-6471, 6532, 6654, 6692-6705, 6823-6835`**:
  - Defaults ALL 7 statutory/OTA HTTP connectors to `${cleanBase}/api/mock-external/*` (`6430-6471`) served by `HttpRpcGateway` itself (`3179, 5965-6050`).
  - Hardcodes `'AHMET YILMAZ'` (`6532, 6705`), `'SANTSG_B2B_TOKEN_2026'` (`6654`), and Bolu coordinates (`6692-6701`).
  - Bypass at `:6823-6835`:
```ts
const isCode325Requested = item['isCode325Exempt'] === true;
const healthTourismDocs: HealthTourismDocuments | undefined = isCode325Requested
  ? {
      health_tourism_authorization_cert: true,
      passport_copy: true,
      ...
      service_breakdown_detail: true,
    }
  : undefined;
```
    Blindly fabricates all 8 statutory tax-exemption proofs whenever a JSON boolean `isCode325Exempt: true` is passed!

#### Exact Drop-In Replacement
1. **Remove `/api/mock-external/*` from `EdgeHttpRpcGateway` (`http-rpc-gateway.ts:3179, 5962-6190`):**
   - Move mock external HTTP responders strictly into `@panoptesh/hil-hardware-simulators` (`MockExternalWireClusterServer`) so ONLY automated test suites (`live-router-execution.test.ts`, etc.) spawn it explicitly and inject endpoint URLs via options/env!
   - Remove `ensureMockExternalWireBaseUrl()` fallback from `handleOutboxRoute`: fail with `503 CONNECTOR_ENDPOINT_NOT_CONFIGURED` in **all** environments whenever any target channel lacks a configured URL + credentials, and dispatch via `TransactionalOutboxWorker.processBatchAsync` (Spot 3C).
2. **Enforce Authentic KDVK Art. 13/l 8-Doc Lookup (`6823-6835`):**
   - Query `public.health_tourism_exemption_dossier` by `folio_window_id` / `dossier_id` (`entry_stamp_scan_uri IS NOT NULL`, `licensed_clinic_premise = TRUE`, `physician_approved_by IS NOT NULL`, `auditor_approved_by IS NOT NULL`, `days_in_tr_last_365d < 183`, `holds_tr_ykn_residence = FALSE`, plus verified 8 mandatory document URIs) — **NEVER synthesize `true` across 8 fields from `item['isCode325Exempt'] === true`!** Reject with `422 KDVK_13L_INCOMPLETE_8_DOCS` if any proof is missing!
3. **Delete `'AHMET YILMAZ'`, `'SANTSG_B2B_TOKEN_2026'`, Bolu fallbacks (`6532..6705`)** — require real profile/credential/manifest fields or reject outbox envelope to `DEAD_LETTER_QUEUE`.
4. **Tests to Update:** **`apps/edge-api-server/src/__tests__/live-router-execution.test.ts:875`** (start `MockExternalWireClusterServer` from `@panoptesh/hil-hardware-simulators` in `beforeAll` and pass its URL to gateway env/options).

---

## Spot 8: Hardware & PCI Services
*(Scope: `apps/edge-lan-hardware-service`, `apps/station-usb-bridge`, `apps/pci-tokenization-vault`, `tools/elektra-cutover-cli`, `scripts/start-alpha-cluster.mjs`, `apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts`)*

### Defect 8A — `edge-api-server` Hardware & Cutover Routes Ignore Running Daemons & Execute Simulators

#### Exact Files & Verbatim Broken Code
- **`apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts:1-12, 62-66, 584-1015`** imports `MockLogoRestServer`, `MockKaleLockAndTurnstileHardware`, `MockGmp3YnOkcFiscalTerminal` from `@panoptesh/hil-hardware-simulators` directly into edge API runtime!
- **`apps/edge-api-server/src/http-rpc-gateway.ts:5656-5830`**: `/hardware/daemon-status` probes `edgeLanHttpUrl` & `usbBridgeUrl` (`5656-5752`), yet `case 'kale-encode-and-tap'` (`5755-5830`) and sibling hardware cases invoke `this.hardwareCutoverController` (in-memory HIL simulators!) instead of calling the live daemons!

#### Exact Drop-In Replacement
1. **DELETE `@panoptesh/hil-hardware-simulators` from `apps/edge-api-server/package.json` dependencies and `hardware-and-cutover-cluster-controller.ts:1-12`!**
2. Rewrite `EdgeHttpRpcGateway` `/hardware/*` handlers (`5755-5960`) to issue real mTLS HTTP requests to configured daemons (`edgeLanHttpUrl/api/gmp3/pair-and-print`, `edgeLanHttpUrl/api/turnstile/tap`, `usbBridgeUrl/api/usb/kale-encode`, `pciVaultUrl/api/pci/authorize-and-charge`), returning `503 HARDWARE_DAEMON_UNREACHABLE` if daemon URLs aren't running.
3. Update `tests/e2e_narven_friday_wave_and_reports.test.ts:73` & `apps/edge-api-server/src/__tests__/hardware-and-cutover*.test.ts` to run daemons backed by `@panoptesh/hil-hardware-simulators` only as external test harness servers, never imported inside `apps/edge-api-server`.

---

### Defect 8B — Zero Physical I/O (Except `:9100` Printers), Simulated Patroni VIP, Hardcoded Keys & Plaintext HTTP/WS

#### Exact Files & Verbatim Broken Code
- **`apps/edge-lan-hardware-service/src/index.ts`**:
  - `PatroniFailoverCoordinator` (`43-144`): pure in-memory swap (`// 1. Shift Virtual IP 10.10.0.10 via ARP announcement simulation`).
  - `Gmp3FiscalDispatcher` (`287-440`): mutates `terminalStates` Map; NEVER opens a TCP (`4444`) or RS-232 serial socket (`net.createConnection` only exists in ESC/POS spooler `1205-1218`).
  - `TurnstileController` (`480-652`): pure in-memory Map + fake hex `Buffer.from('KALE_SECTOR_WRITE|...')` (`638`); zero Modbus TCP/Wiegand controller I/O.
  - Line `1221`: plaintext `http.createServer`.
- **`apps/station-usb-bridge/src/index.ts`**:
  - Line `198`: `export const KALE_MASTER_AES_KEY = Buffer.from('00112233445566778899aabbccddeeff', 'hex');`
  - Lines `385-415`: `KaleCardEncoder` generates APDU buffers in RAM with `writeSuccess: true` — zero PC/SC (`pcsclite`) / USB HID transport.
  - Line `461`: default `'PANOPTESH_NARVEN_OFFLINE_ESCROW_MASTER_KEY_2026'`.
  - Lines `845, 865-873, 1081-1082`: plaintext `http`/`ws://`, and `/api/usb/mrz-scan` fabricates `'P<TURDEMIR<<FATMA...'` when `body.lines` is omitted!

#### Exact Drop-In Replacement
1. **`edge-lan-hardware-service`:**
   - Wire `Gmp3FiscalDispatcher` through an explicit `Gmp3DeviceTransport` interface using real `node:net` TCP (`port 4444` STX/ETX TLV packet exchange + ACK `0x06` / NAK `0x15` parsing) or `serialport`, throwing `GMP3_DEVICE_OFFLINE` (`503`) when no physical terminal responds (tests pass `Gmp3SimulatorTcpServer` listening on ephemeral localhost TCP!).
   - Wire `TurnstileController` to real Modbus TCP (`coil write` on `:502`) / Wiegand TCP relay client (`503 TURNSTILE_CONTROLLER_OFFLINE` when unconfigured).
   - Wire `PatroniFailoverCoordinator` to query/trigger real Patroni REST endpoints (`PANOPTESH_PATRONI_NODE_A_URL`, `PANOPTESH_PATRONI_NODE_B_URL` -> `GET /patroni`, `POST /failover`) — remove `"ARP announcement simulation"` fake swap!
2. **`station-usb-bridge`:**
   - Remove `KALE_MASTER_AES_KEY` (`'00112233...'`) and `'PANOPTESH_NARVEN_OFFLINE_ESCROW_MASTER_KEY_2026'` hardcoded keys; require `PANOPTESH_KALE_MASTER_AES_KEY_HEX` & `PANOPTESH_ESCROW_HMAC_SECRET` env vars (fail on startup if missing!).
   - Inject `PcscSmartCardTransport` (`@pokusew/pcsclite` or local card-reader TCP bridge), returning `503 CARD_READER_NOT_PRESENT` when no hardware reader / injected test transport is attached instead of fake `writeSuccess: true`.
   - In `/api/usb/mrz-scan` (`865-873`), reject empty `body.lines` / unattached optical scanner with `400 HARDWARE_SCANNER_OR_MRZ_INPUT_REQUIRED` (delete `'DEMIR<<FATMA'` fixture).
3. **mTLS Transport Upgrade (Both Daemons):** Support `https.createServer({ key, cert, ca, requestCert: true, rejectUnauthorized: true })` (`wss://127.0.0.1:9443`) using `PANOPTESH_DAEMON_TLS_*` certs (disallowing unencrypted WS in production).

---

### Defect 8C — Volatile RAM PCI Vault & Fake HMAC `VPOS-...` Charge Authorization

#### Exact File & Verbatim Broken Code
- **`apps/pci-tokenization-vault/src/index.ts:121-135, 250-287`**:
```ts
  private tokens: Map<string, VaultTokenRecord> = new Map(); // Lost on restart!
  constructor(kekSecret = process.env['PANOPTES_PCI_VAULT_KEK'] ?? 'PANOPTESH_PCI_DSS_HSM_MASTER_KEY_ENCRYPTION_KEY_2026') ...
  // Line 268-274:
  const panDigestSuffix = crypto.createHmac('sha256', this.masterKek).update(`${params.token}:${params.merchantTransactionRef ?? detok.record.createdAtUtc}`).digest('hex').slice(0, 6).toUpperCase();
  const vposAuthCode = `VPOS-${panDigestSuffix}`; // FAKE: zero bank/VPOS HTTP call!
```

#### Exact Drop-In Replacement
1. **Persist Tokens to Encrypted DB Table / Isolated Vault Store:** Back `PciTokenizationVault` with PostgreSQL `panoptesh_pci.vault_tokens` (separate locked schema/DB using `PostgresPoolSqlDriver`, or KMS-sealed JSON file store in local integration mode — NEVER bare process-local RAM `Map`!). Require explicit `PANOPTES_PCI_VAULT_KEK` (min 32 bytes) in all non-unit-test modes.
2. **Real Bank VPOS / Acquirer Gateway Client:** Add `VposAcquirerGatewayClient` (`process.env['PANOPTESH_VPOS_GATEWAY_URL']`) called inside `async authorizeAndChargeInVault(...)` over TLS passing detokenized PAN **only inside the outbound acquirer request buffer**, zeroing plaintext PAN immediately in `finally`, and rejecting with `503 VPOS_ACQUIRER_NOT_CONFIGURED` / `402 VPOS_DECLINED` when unreachable or declined (deleting fake HMAC `VPOS-${panDigestSuffix}`).

---

### Defect 8D — `elektra-cutover-cli` Default Fixture Data & Vite Dev SSR Cluster Runtime

#### Exact Files & Verbatim Broken Code
- **`tools/elektra-cutover-cli/src/index.ts:671-880`**: Running `runElektraCutoverCli()` without `--input` silently runs hardcoded `ETS_TUR`, `ts-deed-0842`, `room-parent-204`, and `180000.00` parity arrays (`710-873`), claiming `Beta Cutover Gate UNLOCKED`!
- **`scripts/start-alpha-cluster.mjs:53-81`**: Always loads all 7 services via Vite `createServer` + `viteLoader.ssrLoadModule(...)` outside Vitest.

#### Exact Drop-In Replacement
1. **`tools/elektra-cutover-cli/src/index.ts`:** Require `--input <json-path>` or `--pg-source`; throw exit code `2` (`MISSING_CUTOVER_INPUT_FILE`) unless `--demo-fixtures` is explicitly specified!
2. **`scripts/start-alpha-cluster.mjs`:** When `process.env.NODE_ENV === 'production'` or `!process.argv.includes('--dev-vite')`, `import()` compiled `./dist/index.js` artifacts built by `pnpm build` (spawning isolated child OS processes or cluster workers cleanly rather than Vite dev SSR!).

---

## Spot 9: Authentication, RBAC & Session Security
*(Scope: `packages/kernel/src/policy/staff-auth-verifier.ts`, `action-registry.ts`, `apps/edge-api-server/src/http-rpc-gateway.ts`, `apps/web-enterprise/src/portal-server.tsx`, `:4101`, `:4102`, `:4103`, `pci-tokenization-vault`, `edge-lan-hardware-service`, `station-usb-bridge`)*

### Defect 9A — Critical Strict-Mode Auth Bypass (`x-panoptesh-actor-id`, `x-panoptesh-allowed-vkns`, `body.actor`, Maker-Checker Fallback, Default-Off Auth)

#### Exact Files & Verbatim Broken Code
1. **`apps/edge-api-server/src/http-rpc-gateway.ts:995-1005, 1187, 1238-1295, 1315-1317, 1387-1501, 9850`**:
```ts
// Line 1187:
this.requireAuthenticatedActor = options?.requireAuthenticatedActor ?? false;
// Line 1239: ONLY checks x-actor-context header — ignores x-panoptesh-actor-id and body.actor!
if (requireAuth && actorHeader && !signature) { ... }
// Line 1280 & 1294:
if (!actorHeader && !sessionCookieVal && !bodyActor && !panopteshActorId) {
  if (requireAuth) return 401;
  return { actor: DEFAULT_AUTHORIZED_GATEWAY_ACTOR }; // Silent GM Admin!
}
// Lines 1387-1495: `else if (panopteshActorId)` looks up ANY valid employee ID (e.g. 'ACTOR-GM-PORTAL-01') WITHOUT password/cookie/HMAC and lets caller override VKNs via `x-panoptesh-allowed-vkns` (`1476-1481`)!
// Lines 1496-1498:
} else {
  actor = bodyActor as ActorContext; // TRUSTS UNSIGNED req.body.actor EVEN WHEN requireAuthenticatedActor=true!
}
// Line 9850:
} else if (!this.requireAuthenticatedActor && rawBodyApprover && rawBodyApprover.id === actor.id) {
```
2. **`apps/web-enterprise/src/portal-server.tsx:161-178, 3787-3898, 3907-3909, 3988-4165`**:
   - Injects `DEFAULT_PORTAL_ACTOR` (`0xFFFFFFFFFFFFFFFFn` bitmask) when unauthenticated, accepts unsigned `x-panoptesh-actor-id` for seeded staff (`3816-3831`), sets `Access-Control-Allow-Origin: *` (`3907`), and exposes `/api/screens`, `/api/live-state`, `POST /api/bridge/cross-app-event`, `/api/bridge/events`, `/api/events` with **zero authentication** (`3988-4165`).

#### Exact Drop-In Replacement (Zero Auth Bypass)
1. **In `apps/edge-api-server/src/http-rpc-gateway.ts`:**
   - Default `this.requireAuthenticatedActor = true;` unconditionally (`options?.requireAuthenticatedActor` cannot lower security below authenticated sessions; delete `DEFAULT_AUTHORIZED_GATEWAY_ACTOR` injection on line `1294`).
   - **Rewrite `resolveActor(req)` (`1210-1501`)** to accept **ONLY two cryptographically verified credentials**:
     1. Valid non-revoked HMAC-SHA256 `panoptesh_session` cookie/bearer (`verifySignedSessionToken(token)` verified against PostgreSQL `public.iam_staff_session` revocation table — remove RAM-only `revokedSessionTokens` & `sessionStore` fallbacks!), **OR**
     2. Service-to-service `x-actor-context` JSON paired **mandatory** with valid `x-actor-signature` (`verifyActorSessionSignature` using required `PANOPTESH_SESSION_HMAC_SECRET`, deleting `'panoptes-session-secret-default'` fallback at line `1254`!).
   - **DELETE** the entire `else if (panopteshActorId)` impersonation branch (`1387-1495`), **DELETE** the `else { actor = bodyActor as ActorContext; }` fallthrough (`1496-1498`), **DELETE** line `9850` (`!this.requireAuthenticatedActor` Maker-Checker fallback), and update `/workflows/ai-copilot-query` (`10247-10259`) to reject if `resolveActor` fails (never read `body.actor`).
2. **In `apps/web-enterprise/src/portal-server.tsx`:**
   - **DELETE** `DEFAULT_PORTAL_ACTOR` injection (`161-178` & fallback path) and unverified `x-panoptesh-actor-id` directory escalation (`3787-3831`); require signed `panoptesh_session` cookie (redirect `GET /` browser requests to `/login` when unauthenticated, return `401 UNAUTHORIZED` on ALL `/api/*` endpoints).
   - **DELETE** `shouldAttachBodyActor` (`3897`) — proxy forward exclusively via `x-actor-context` + HMAC `x-actor-signature` derived from the verified session!
   - Guard `/api/screens`, `/api/live-state`, `/api/bridge/events`, `/api/events` with authenticated session + ABAC check, and require `X-Panoptesh-Bridge-Signature` (HMAC-SHA256 using `PANOPTESH_BRIDGE_HMAC_SECRET`) on `POST /api/bridge/cross-app-event`.
   - Replace `Access-Control-Allow-Origin: *` (`3907-3909`) with strict origin validation against `process.env['PANOPTESH_ALLOWED_ORIGINS']?.split(',')` (e.g. `http://127.0.0.1:4100..4103`).

---

### Defect 9B — Sister Apps `:4101/:4102/:4103` Auth Off + `:4103` Severe IDOR + Unprotected Hardware & PCI Endpoints + Weak PINs

#### Exact Files & Verbatim Broken Code
1. **`:4101` (`pos-kds-server.tsx:822-847`) & `:4102` (`staff-pwa-server.tsx:742-767`)**:
   - Both default `requireAuth` to `false` (`options?.requireAuth === true || ...`) and perform **zero `can(actor, actionKey)` ABAC RBAC checks** after validating session token (any valid HK attendant token can call `/api/pos/settle-check` or `/api/staff/create-cmms-ticket`!).
2. **`:4103` (`guest-superapp-server.tsx:1160-1314`)**:
   - Wildcard CORS `*` (`1160-1162`); defaults `enforceSuperAppAuth` to `false` (`1199-1202`).
   - **Severe Cross-Tenant / Cross-Subject IDOR (`1262-1312` & POST handlers `1361-1755`):** Even with `requireAuth=true`, a valid guest stay token for Guest A (`RES-A`) can inspect `assemblyBallots`, `bathBookings`, `folioBalanceTry`, `folioItems`, `reservationStatus` globally (`1304-1308`), AND call `POST /api/superapp/aidat-mahsup`, `assembly-vote`, `rci-deposit` passing another owner's `ownerId` / `contractId`!
3. **`apps/pci-tokenization-vault/src/index.ts:585-620, 710-722`**:
   - Defaults `requireServiceAuth` to `isProd` (`false` in non-prod) and hardcodes `'panoptesh-internal-pci-service-token'`.
   - **CRITICAL:** `isPciServiceTokenAuthorized` is checked ONLY inside `/api/pci/detokenize` (`711`) — `/api/pci/tokenize` (`612`), `/api/pci/authorize-and-charge` (`667`), `/api/pci/audit-expiring-vccs` (`766`), and `/api/pci/purge-expired` (`798`) have **ZERO authentication** even in `NODE_ENV=production`!
4. **`apps/edge-lan-hardware-service/src/index.ts:1221-1572` & `apps/station-usb-bridge/src/index.ts:845-1072`**:
   - **Zero auth** on `/api/turnstile/fire-alarm` (fire-alarm emergency Fail-Open!), `/api/anpr/plate-read`, `/api/gmp3/*`, `/api/usb/kale-encode`, or WebSocket upgrades!
5. **`packages/kernel/src/policy/staff-auth-verifier.ts:71-84, 177-245, 781`**:
   - Hardcodes deterministic dev HMAC fallback `'panoptesh-narven-campus-iam-hmac-v1-master-seed'` (`81`), static weak PINs `'1234'`, `'2026'`, `'4829'` across seeded accounts (`177-245`), and overwrites `mifareBadgeUidHex` with unverified caller `input.badgeUidHex` (`781`).

#### Exact Drop-In Replacement
1. **Unconditional Auth + ABAC in `:4101` & `:4102`:** Delete `options?.requireAuth` bypass -> enforce valid `panoptesh_session` on ALL `/api/*` endpoints AND invoke `@panoptesh/kernel` `can(sessionActor, actionKey, scope)` per route (e.g. `POS_CHECK_MUTATE` / `HK_TASK_TRANSITION` / `CMMS_WORKORDER_CREATE`).
2. **Enforce Auth + Strict Ownership Binding (IDOR Fix) in `:4103`:**
   - Require valid token on ALL `/api/*`; tighten CORS away from `*`.
   - Enforce subject scoping (`if (guestTokenCheck.valid && body.reservationId && body.reservationId !== guestTokenCheck.subjectId) return 403`) on `mobile-checkin`, `book-thermal-bath`, `express-checkout`, and filter `live-state` (`assemblyBallots`, `bathBookings`, `folioItems`, `folioBalanceTry`) strictly by `guestTokenCheck.subjectId` / `ownerTokenCheck.subjectId`. Reject guest tokens attempting owner endpoints (`aidat-mahsup`, `assembly-vote`, `rci-deposit`) with `403 OWNER_DEED_TOKEN_REQUIRED`, and verify `ownerId === ownerTokenCheck.subjectId`!
3. **Lock ALL PCI Vault & Hardware Daemon Routes:**
   - In `pci-tokenization-vault`: hoist `if (!isPciServiceTokenAuthorized(req, serviceAuthToken)) return 401;` **above ALL `/api/pci/*` route branches** (always required, dev & prod; delete `'panoptesh-internal-pci-service-token'` fallback unless explicitly provided in test constructor!).
   - In `edge-lan-hardware-service` and `station-usb-bridge`: require `x-hardware-service-token` / mTLS client certificate on every HTTP route AND WebSocket upgrade (plus Maker-Checker dual confirmation token for `/api/turnstile/fire-alarm`).
4. **Harden `staff-auth-verifier.ts`:** Load per-tenant staff credentials + Argon2id/PBKDF2 hashes from PostgreSQL `public.iam_staff_user` (`CANONICAL_STAFF_DIRECTORY` moved strictly to test seed script with randomized dev/test secrets, NEVER `'1234'` compiled into production auth module!), require `PANOPTESH_SESSION_HMAC_SECRET` in non-test environments, and delete `input.badgeUidHex ??` fallback at line `781` (require verified physical badge match!).

---

### Exact Test Files & Helpers Requiring Coordinated Auth Updates (Zero Compatibility Backdoors!)
Removing all default-off auth & bypass vectors WILL fail tests written against anonymous/spoofed calls unless updated simultaneously. **Do NOT leave fallback flags to keep tests green.** Create a shared test helper `packages/kernel/src/testing/test-auth-helpers.ts` (`mintSignedTestStaffSession`, `mintSignedTestGatewayHeaders`, `mintSignedTestGuestHeaders`, `mintSignedTestOwnerHeaders`) and update these exact test files:
- **`apps/edge-api-server/src/__tests__/abac-and-gateway-hardening.test.ts:571-615`**: Replace `'UNKNOWN-HACKER-77'` spoof test expectations + add explicit test proving **known** `x-panoptesh-actor-id: ACTOR-GM-PORTAL-01` WITHOUT cookie/HMAC ALSO returns `401`, and `body.actor` WITHOUT signature ALSO returns `401`!
- **`apps/web-enterprise/src/__tests__/portal-server.test.tsx:954-985` & `narven-portal-seeder-e2e.test.tsx:236`**: Add `panoptesh_session` cookie signing helper for authorized requests and assert `401` on known unauthenticated `x-panoptesh-actor-id: ACTOR-GM-PORTAL-01`, `/api/live-state`, `/api/screens`, `/api/bridge/cross-app-event`.
- **`apps/edge-api-server/src/__tests__/http-rpc-gateway.test.ts`**, **`edge-api-server.test.ts`**, **`live-router-execution.test.ts`**, **`phase1-to-4-full-integration.test.ts`**, **`tests/e2e_playwright_and_db_verification.test.ts:447`**, **`tests/e2e_4_app_cluster_playwright.test.ts:1186`**: Authenticate test requests using minted `panoptesh_session` cookies / signed `x-actor-context` + `x-actor-signature` headers instead of anonymous calls or `'x-panoptesh-actor-id': 'ACTOR-E2E-GM-01'`.
- **`apps/pos-kds-terminal/src/__tests__/pos-kds-and-staff-pwa-servers.test.ts`**, **`apps/staff-mobile-pwa/src/__tests__/staff-mobile-pwa.test.ts`**, **`apps/guest-owner-superapp/src/__tests__/sister-apps-standalone-servers.test.ts`**, **`apps/web-enterprise/src/__tests__/alpha-4-app-cluster-launcher.test.tsx`**, **`cross-app-realtime-bridge.test.tsx`**: Pass signed staff/guest/owner session tokens across cluster boot tests and add IDOR (`403`) negative tests on `:4103`.
- **`apps/pci-tokenization-vault/src/__tests__/pci-vault.test.ts:264`**, **`apps/edge-lan-hardware-service/src/__tests__/*`**, **`apps/station-usb-bridge/src/__tests__/*`**: Pass explicit test-only `serviceAuthToken` (deleting reliance on `'panoptesh-internal-pci-service-token'`) across ALL routes including `tokenize`, `authorize-and-charge`, `purge-expired`, and hardware WebSocket/HTTP calls.

---

## Mandatory Destructive-Grep & Call-Site Verification Gates (Part 3: Spots 7–9)

```bash
# 1. Zero embedded keys, hardcoded dev secrets, self-mocking endpoints, or simulated ARP/VPOS stubs in prod
! grep -rnE "DEV_STATIC_MALI_MUHUR_PKCS8_DER_B64|PANOPTESH_KBS_DEV_SIFRE|KALE_MASTER_AES_KEY|PANOPTESH_DEFAULT_CLUSTER_OTA_VCC_KEK_2026|PANOPTESH_PCI_DSS_HSM_MASTER_KEY_ENCRYPTION_KEY_2026|panoptesh-internal-pci-service-token|panoptesh-narven-campus-iam-hmac-v1-master-seed|panoptes-session-secret-default|ARP announcement simulation|TUBITAK KamuSM TSA 2026|/api/mock-external/" packages/*/src/ apps/*/src/ --exclude-dir=__tests__

# 2. Zero fake no-client connector ACKs, zero Code 325 boolean bypass, zero hil-hardware-simulators in edge-api-server
! grep -rnE "logicalRef: 10001|@panoptesh/hil-hardware-simulators|defaultPin: '1234'|wireDispatched: false" packages/*/src/ apps/*/src/ --exclude-dir=__tests__

# 3. Zero unauthenticated default flags, zero DEFAULT_AUTHORIZED_GATEWAY_ACTOR / DEFAULT_PORTAL_ACTOR, zero wildcard CORS, zero body.actor / x-panoptesh-actor-id impersonation
! grep -rnE "requireAuthenticatedActor \?\? false|requireAuth === true|requireServiceAuth = .*isProd|DEFAULT_AUTHORIZED_GATEWAY_ACTOR|DEFAULT_PORTAL_ACTOR|Access-Control-Allow-Origin', '\*'|actor = bodyActor|x-panoptesh-allowed-vkns|!this\.requireAuthenticatedActor" packages/*/src/ apps/*/src/ --exclude-dir=__tests__

# 4. Verify real security, PCI persistence, and PG session revocation gates exist across apps/
test "$(grep -rn "verifySignedSessionToken\|verifyActorSessionSignature" apps/edge-api-server/src/ apps/web-enterprise/src/ apps/pos-kds-terminal/src/ apps/staff-mobile-pwa/src/ apps/guest-owner-superapp/src/ --exclude-dir=__tests__ | wc -l)" -ge 5
test "$(grep -rn "isPciServiceTokenAuthorized" apps/pci-tokenization-vault/src/ --exclude-dir=__tests__ | wc -l)" -ge 5
```
