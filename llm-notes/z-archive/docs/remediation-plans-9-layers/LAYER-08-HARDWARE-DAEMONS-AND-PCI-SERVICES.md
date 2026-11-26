# LAYER 08: HARDWARE DAEMONS, PCI VAULT & ELEKTRAWEB CUTOVER CLI — ZERO-CONTEXT REMEDIATION BLUEPRINT

> **Carbon Blind Audit Score:** `22% Complete / 78% Missing or Stubbed`  
> **Target Completion:** `100% Live Socket-Bound Hardware & PCI Daemons (Edge LAN Hardware HTTP + TCP :9100, Station USB Bridge HTTP + RFC 6455 WebSocket, PCI Vault HTTP Daemon) & Executable ElektraWeb Cutover CLI`  
> **Primary Files Modified:**
> - [`scripts/start-alpha-cluster.mjs`](file:///Users/yigithurulas/Desktop/panoptes-hotel/scripts/start-alpha-cluster.mjs) (`459 lines`)
> - [`apps/edge-lan-hardware-service/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-lan-hardware-service/src/index.ts) (`1,341 lines`)
> - [`apps/station-usb-bridge/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/station-usb-bridge/src/index.ts) (`927 lines`)
> - [`apps/pci-tokenization-vault/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pci-tokenization-vault/src/index.ts) (`659 lines`)
> - [`tools/elektra-cutover-cli/package.json`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tools/elektra-cutover-cli/package.json) (`25 lines`)
> - [`tools/elektra-cutover-cli/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tools/elektra-cutover-cli/src/index.ts) (`595 lines`)
> - [`apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts) (`1,016 lines`)
> - [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`lines 4280–4588`)

---

## 1. Executive Summary of Layer 08 Flaws

Layer 08 comprises the three hardware/security daemons (`apps/edge-lan-hardware-service`, `apps/station-usb-bridge`, `apps/pci-tokenization-vault`), the ElektraWeb migration & cutover tool (`tools/elektra-cutover-cli`), and the cluster orchestrator (`scripts/start-alpha-cluster.mjs` + `apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts`). Direct source inspection across all 8 files revealed **14 specific defects**:

1. **`scripts/start-alpha-cluster.mjs` (`lines 332–360`) Stores Function References (`startDaemon`) Without Actually Calling Them:**
   Look at `scripts/start-alpha-cluster.mjs:338–355`:
   ```js
   edgeLanHardwareService: {
     service: '@panoptesh/edge-lan-hardware-service',
     vip: '10.10.0.10',
     gmp3TlvReady: true,
     startDaemon: startEdgeLanHardwareDaemon,
   },
   stationUsbBridge: {
     service: '@panoptesh/station-usb-bridge',
     endpoint: 'wss://127.0.0.1:9443',
     desfireApduReady: true,
     apduStepCount: 5,
     startDaemon: startStationUsbBridgeDaemon,
   },
   pciTokenizationVault: {
     service: '@panoptesh/pci-tokenization-vault',
     pciVaultReady: true,
     startDaemon: startPciTokenizationVaultDaemon,
   },
   ```
   `startPanopteshAlphaCluster` imports `startEdgeLanHardwareDaemon`, `startStationUsbBridgeDaemon`, and `startPciTokenizationVaultDaemon`, **never invokes them**, and `stopPanopteshAlphaCluster` (`lines 412–426`) only closes the 4 web servers!
2. **`GET /api/hardware/daemon-status` (`http-rpc-gateway.ts:4296–4403`) Mints an In-Memory Token on Every Poll Instead of Probing Live Daemon Ports:**
   Every time `GET /api/hardware/daemon-status` is called, `line 4345` calls `this.pciVault.tokenizeCard(...)`, leaking a new `tok_vcc_*` token into `this.pciVault.tokens` on every health check, and returns hardcoded `endpoint: 'wss://127.0.0.1:9443'` instead of live bound ports from the running daemons.
3. **`EscPosPrinterRouter.routeTicket` (`apps/edge-lan-hardware-service/src/index.ts:743–766`) Uses `Buffer.from(..., 'utf-8')` Instead of `encodePc857TurkishBuffer(...)`:**
   Even though `encodePc857TurkishBuffer` is defined at `line 995` of the same file (and used in `/api/escpos/spool-tcp` at `line 1262`), `EscPosPrinterRouter.routeTicket` (`lines 732–771`) omits the `ESC t 13` (`0x1b, 0x74, 0x0d`) PC857 Turkish codepage command and encodes all item names and modifiers as UTF-8 (`Buffer.from(..., 'utf-8')`), which prints garbled multi-byte characters on thermal printers!
4. **`/api/gmp3/pair-and-print` (`apps/edge-lan-hardware-service/src/index.ts:1174–1228`) Ignores `body.tenders` and `body.tipTry`, Hardcoding `tipKurus: 0n` and `CREDIT_CARD`:**
   - At `lines 1175–1186`, `/api/gmp3/pair-and-print` calls `gmp3Dispatcher.dispatchFiscalReceipt({ ..., items: [], tenders: [] })` inside a `try/catch` just to check if `terminalId` is registered!
   - At `line 387` (`dispatchFiscalReceipt`), `encodeGmp3BinaryTlvFrame` hardcodes `tipKurus: 0n` instead of encoding an optional `request.tipLiability?.toKurus() ?? 0n` into TLV tag `0xDF05`.
   - At `line 1226`, `/api/gmp3/pair-and-print` hardcodes `tenders: [{ tenderType: 'CREDIT_CARD', amount: totalMoney }]`, ignoring split tenders (`CASH` + `CREDIT_CARD`) passed in `body.tenders`.
   - Furthermore, the HTTP daemon (`lines 1145–1314`) has **no routes** for `TurnstileController` (`/api/turnstile/tap`, `/api/turnstile/fire-alarm`) or `AnprGateMatcher` (`/api/anpr/plate-read`) even though both classes live in the same file (`lines 475–959`)!
5. **`apps/station-usb-bridge/src/index.ts` Never Uses `deriveDiversifiedDesfireSectorKey` Inside `buildDesfireEv3ApduSequence` (`lines 218–298`) and Its WebSocket Server (`lines 867–900`) Never Reads Incoming Client Frames or Broadcasts MRZ/Keycard Events:**
   - `deriveDiversifiedDesfireSectorKey` is defined at `lines 218–239`, **and is never called anywhere in the file**! `buildDesfireEv3ApduSequence` (`lines 279–286`) writes plaintext UTF-8 strings (`BLK:...|DOOR:...`) into `writeSector1Apdu` and `writeSector2Apdu` without encrypting or MACing with the AN10922 diversified key.
   - `MrzDocumentParser.parseTd3Passport` (`line 625`) and `parseTd1Tckk` (`line 682`) compute `const expFullYear = 2000 + expYy;`, which works for expiry dates in `2000..2099`, and `birthDate` (`lines 616, 674`) uses a hardcoded cutoff `yy > 30 ? 1900 + yy : 2000 + yy` instead of comparing against `(new Date().getUTCFullYear() % 100)`.
   - In `startStationUsbBridgeDaemon` (`lines 867–900`), `server.on('upgrade')` sends the initial `STATION_USB_BRIDGE_READY` frame (`line 898`), but **never attaches a `socket.on('data')` listener** to handle RFC 6455 client frames (e.g., `PING` -> `PONG` or `ENCODE_KEYCARD` / `SCAN_MRZ` commands) and **never broadcasts** `/api/usb/mrz-scan` or `/api/usb/kale-encode` events to `upgradedSockets`!
6. **`apps/pci-tokenization-vault/src/index.ts` (`lines 573–611`) Leaks Raw Plaintext `pan` in `/api/pci/detokenize` HTTP Response Without Calling `VccRulesEngine` Alerts or Redacting Logs:**
   - Look at `apps/pci-tokenization-vault/src/index.ts:597–609`: `/api/pci/detokenize` returns `pan: detok.pan` in the JSON response without returning `vccChargeResult` (`chargedAmount`, `remainingAmount`, `merchantTransactionRef`), and there is no `/api/pci/audit-expiring-vccs` HTTP endpoint exposing `VccRulesEngine.auditExpiringVccs` (`lines 418–451`).
7. **`tools/elektra-cutover-cli` (`package.json:11` & `src/index.ts`) Has No CLI Entrypoint and `node ./src/index.js` Crashes (`ERR_MODULE_NOT_FOUND`):**
   - [`tools/elektra-cutover-cli/package.json`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tools/elektra-cutover-cli/package.json#L11) defines `"cutover:ingest": "node ./src/index.js"`, which fails because `src/index.ts` is TypeScript (no `src/index.js` exists) and `src/index.ts` (`lines 1–595`) only exports library functions/classes (`importElektraMasterCrosswalk`, `runShadowReplayParityDiff`, `OvernightBetaCutoverRunbookExecutor`) with **zero CLI argument parsing or `import.meta.url` execution block**!
8. **`executeElektraCutoverPipeline` (`apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts:753–812`) Hardcodes 7 Identical Days (`180000.00 TRY`) and Proceeds with Phase B Go-Live Even When `parity.isBetaCutoverUnlocked === false` (`simulateVariance === true`):**
   - Look at `hardware-and-cutover-cluster-controller.ts:763–812`: when `input.simulateVariance === true`, `parity.isBetaCutoverUnlocked` becomes `false` (`15.00 TRY` variance on day 7), **yet `lines 804–811` still execute `runbookExecutor.executeRunbook` with all 5 checkpoints hardcoded to `true`, returning `overallStatus: 'SUCCESS_GO_LIVE'` and `decision: 'GO'` even when the 7-day shadow-replay parity gate failed!**

---

## 2. File-by-File Defect Inventory, Exact Line Numbers & Drop-In Replacement Code

### 2.1 [`scripts/start-alpha-cluster.mjs`](file:///Users/yigithurulas/Desktop/panoptes-hotel/scripts/start-alpha-cluster.mjs) (`lines 332–426`)

- **What is Broken (Verified at `scripts/start-alpha-cluster.mjs:332–426`):**
  `startPanopteshAlphaCluster` never calls `startEdgeLanHardwareDaemon`, `startStationUsbBridgeDaemon`, or `startPciTokenizationVaultDaemon`, and `stopPanopteshAlphaCluster` never stops them.
- **Exact Replacement Implementation (`scripts/start-alpha-cluster.mjs`):**
  In `startPanopteshAlphaCluster`, boot all three hardware/PCI daemons on localhost ephemeral ports (or configured ports) by default (`const startHardwareDaemons = options.startHardwareDaemons ?? true`), attach their live handles (`edgeLanHandle`, `usbBridgeHandle`, `pciVaultHandle`) and live URLs/ports (`httpUrl`, `tcpPort`, `wsUrl`, `url`) to `cluster.hardwareDaemons`, pass the live daemon handles/ports to `portalServer` / `EdgeHttpRpcGateway`, and in `stopPanopteshAlphaCluster`, call `await Promise.all([edgeLanHandle?.stop(), usbBridgeHandle?.stop(), pciVaultHandle?.stop()])`.

---

### 2.2 [`apps/edge-lan-hardware-service/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-lan-hardware-service/src/index.ts) (`lines 326–405`, `732–783`, `1145–1314`)

- **What is Broken (Verified at `apps/edge-lan-hardware-service/src/index.ts`):**
  1. `dispatchFiscalReceipt` (`lines 382–388`) hardcodes `tipKurus: 0n` instead of passing `request.tipLiability?.toKurus() ?? 0n` to `encodeGmp3BinaryTlvFrame`.
  2. `EscPosPrinterRouter.routeTicket` (`lines 732–772`) uses UTF-8 instead of `ESC t 13` (`0x1b, 0x74, 0x0d`) + `encodePc857TurkishBuffer`.
  3. `/api/gmp3/pair-and-print` (`lines 1167–1247`) throws a dummy `dispatchFiscalReceipt` exception just to check terminal registration and hardcodes a single `CREDIT_CARD` tender.
  4. `startEdgeLanHardwareDaemon` (`lines 1145–1314`) does not expose HTTP routes for `TurnstileController` or `AnprGateMatcher`.

- **Exact Replacement Implementation (`apps/edge-lan-hardware-service/src/index.ts`):**
  1. Add `hasTerminal(terminalId: string): boolean` to `Gmp3FiscalDispatcher` (`line 302`), accept optional `tipLiability?: Money` on `Gmp3ReceiptRequest`, and pass `tipKurus: (request.tipLiability ?? Money.zero('TRY')).toKurus()` into `encodeGmp3BinaryTlvFrame` (`line 387`).
  2. In `EscPosPrinterRouter.routeTicket` (`lines 735–770`), emit `Buffer.from([0x1b, 0x74, 0x0d])` (Select PC857 Turkish codepage) after `ESC @` and encode all text lines (`banner`, `ORDER #`, `Location`, item names, modifiers, notes) via `encodePc857TurkishBuffer(...)`.
  3. In `/api/gmp3/pair-and-print` (`lines 1167–1247`), parse optional `body.tenders` (supporting split `CASH` + `CREDIT_CARD` + `WRISTBAND` tenders) and `body.tipTry`, and add routes:
     - `POST /api/gmp3/z-report` -> calls `gmp3Dispatcher.triggerDailyZReport(terminalId)`
     - `POST /api/turnstile/tap` & `POST /api/turnstile/fire-alarm` -> backed by a daemon `TurnstileController` instance
     - `POST /api/anpr/plate-read` -> backed by a daemon `AnprGateMatcher` instance.

---

### 2.3 [`apps/station-usb-bridge/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/station-usb-bridge/src/index.ts) (`lines 241–298`, `614–620`, `867–900`)

- **What is Broken (Verified at `apps/station-usb-bridge/src/index.ts`):**
  1. `buildDesfireEv3ApduSequence` (`lines 273–298`) never calls `deriveDiversifiedDesfireSectorKey` (`lines 218–239`).
  2. `startStationUsbBridgeDaemon` (`lines 867–900`) never broadcasts `/api/usb/mrz-scan` or `/api/usb/kale-encode` events over WebSocket to connected clients in `upgradedSockets`, nor does it handle incoming RFC 6455 client frames on `socket.on('data')`.

- **Exact Replacement Implementation (`apps/station-usb-bridge/src/index.ts`):**
  1. In `buildDesfireEv3ApduSequence` (`lines 273–298`), call `deriveDiversifiedDesfireSectorKey(KALE_MASTER_AES_KEY, payload.cardUidHex ?? '04A1B2C3D4E5F6', 1)` and `deriveDiversifiedDesfireSectorKey(KALE_MASTER_AES_KEY, payload.cardUidHex ?? '04A1B2C3D4E5F6', 2)`, compute an AES-128-CBC CMAC / encrypted block tag with the diversified sector keys, and include `diversifiedKeySector1Hex` and `diversifiedKeySector2Hex` in the returned `DesfireEv3ApduSequence` and `authAesApdu`.
  2. In `startStationUsbBridgeDaemon` (`lines 790–900`):
     - Broadcast a JSON WebSocket frame (`encodeWsTextFrame(JSON.stringify({ type: 'MRZ_DOCUMENT_SCANNED', ... }))` and `{ type: 'KALE_KEYCARD_ENCODED', ... }`) to all active sockets in `upgradedSockets` whenever `/api/usb/mrz-scan` or `/api/usb/kale-encode` is invoked,
     - Attach a `socket.on('data', (buf) => ...)` RFC 6455 frame decoder that unmasks client text frames (`opcode === 0x01`) and responds to `PING` (`opcode === 0x09`) or JSON commands (`{ action: 'PING' | 'SCAN_MRZ' | 'ENCODE_KEYCARD' }`).

---

### 2.4 [`apps/pci-tokenization-vault/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pci-tokenization-vault/src/index.ts) (`lines 573–630`)

- **What is Broken (Verified at `apps/pci-tokenization-vault/src/index.ts:573–630`):**
  `/api/pci/detokenize` (`lines 597–609`) omits `vccChargeResult` (`chargedAmount`, `remainingAmount`, `merchantTransactionRef`) from its JSON response, and there is no `/api/pci/audit-expiring-vccs` endpoint on the daemon.
- **Exact Replacement Implementation (`apps/pci-tokenization-vault/src/index.ts`):**
  1. Include `vccChargeResult` (serialized with `chargedAmount: detok.vccChargeResult.chargedAmount.format()`, `remainingAmount: detok.vccChargeResult.remainingAmount.format()`) in the `/api/pci/detokenize` response (`lines 598–609`).
  2. Add `POST /api/pci/audit-expiring-vccs` to `startPciTokenizationVaultDaemon` that runs `new VccRulesEngine(vault).auditExpiringVccs(referenceDateIso, thresholdDays)` and returns any urgent expiring uncharged VCC alerts.

---

### 2.5 [`tools/elektra-cutover-cli/package.json`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tools/elektra-cutover-cli/package.json) & [`tools/elektra-cutover-cli/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tools/elektra-cutover-cli/src/index.ts) & [`apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts) (`lines 750–815`)

- **What is Broken (Verified at `tools/elektra-cutover-cli/package.json:11`, `src/index.ts:580–595` & `hardware-and-cutover-cluster-controller.ts:753–815`):**
  1. `tools/elektra-cutover-cli/package.json:11` points `"cutover:ingest"` to `"node ./src/index.js"` (which does not exist) and `tools/elektra-cutover-cli/src/index.ts` has no CLI runner when executed directly.
  2. `executeElektraCutoverPipeline` in `hardware-and-cutover-cluster-controller.ts:791–812` ignores `parity.isBetaCutoverUnlocked === false` (when `simulateVariance === true`) and still passes `trialBalanceProof` with `0.00` variance into `runbookExecutor.executeRunbook`, falsely reporting `overallStatus: 'SUCCESS_GO_LIVE'` and `decision: 'GO'` even when a 15.00 TRY shadow-replay variance was detected!

- **Exact Replacement Implementation:**
  1. In `tools/elektra-cutover-cli/package.json:11`, update `"cutover:ingest"` to `"node --import tsx ./src/index.ts"` (or run via vitest/node loader), and append a direct CLI execution block at the bottom of `tools/elektra-cutover-cli/src/index.ts` (`if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)`) that supports `--phase=crosswalk|shadow-replay|runbook|all` and `--input=<json-file>`, prints the structured JSON/table report to stdout, and exits with code `1` if `isBetaCutoverUnlocked === false` or `decision === 'NO_GO_ABORT'`.
  2. In `apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts:791–812`, feed `parity.totalUnexplainedVariance` into `trialBalanceProof.panopteshOpeningBalance` (`openingBalance.add(parity.totalUnexplainedVariance)`) when `parity.isBetaCutoverUnlocked === false` so that `simulateVariance: true` genuinely triggers Step 5 (`CUTOVER_TRIAL_BALANCE_PROOF: FAILED_ABORT`) and Step 7 (`decision: 'NO_GO_ABORT'`, `overallStatus: 'ABORTED_ROLLBACK'`).

---

## 3. Verification & Acceptance Criteria for Layer 08

1. **Live Hardware & PCI Daemons Cluster Boot Test:**
   - Starting `startPanopteshAlphaCluster()` boots live listening sockets for `edgeLanHardwareService` (`httpUrl` + `tcpPort`), `stationUsbBridge` (`url` + `wsUrl`), and `pciTokenizationVault` (`url`), and `GET /api/hardware/daemon-status` reports their live bound ports without leaking tokens into `pciVault`.
2. **PC857 Turkish ESC/POS & Split-Tender GMP-3 TLV Test:**
   - Calling `EscPosPrinterRouter.routeTicket` and `POST /api/escpos/spool-tcp` with Turkish characters (`İskender Kebap, Şalgam, Çağrı, Ğ, Ü, Ö, Ç, ı`) emits `ESC t 13` (`1b 74 0d`) + PC857 single-byte Turkish encodings and `GS V 0` (`1d 56 00`) paper cut, and `decodePc857TurkishBuffer` round-trips 100% of Turkish characters losslessly.
   - Calling `POST /api/gmp3/pair-and-print` with split tenders and `tipTry: '150.00'` encodes `tipKurus` into TLV tag `0xDF05` and verifies CRC-16-CCITT (`0x1021`).
3. **DESFire EV3 Diversified Key & RFC 6455 WebSocket Two-Way Test:**
   - Connecting a WebSocket client to `stationUsbBridge.wsUrl` receives `STATION_USB_BRIDGE_READY`, receives live broadcasts when `POST /api/usb/mrz-scan` or `POST /api/usb/kale-encode` is called, and `buildDesfireEv3ApduSequence` derives unique NXP AN10922 AES-128 sector keys per card UID and sector number.
4. **ElektraWeb Cutover CLI & Variance Rollback Gate Test:**
   - Calling `executeElektraCutoverPipeline({ tenantId, simulateVariance: false })` tags 100% of imported records with `is_reconstructed: true` and returns `isBetaCutoverUnlocked: true`, `decision: 'GO'`, `overallStatus: 'SUCCESS_GO_LIVE'`.
   - Calling `executeElektraCutoverPipeline({ tenantId, simulateVariance: true })` detects the `15.00 TRY` variance and returns `isBetaCutoverUnlocked: false`, `decision: 'NO_GO_ABORT'`, `overallStatus: 'ABORTED_ROLLBACK'`.
