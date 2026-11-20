# SPRINT 08 — LAYER 08: HARDWARE DAEMONS, PCI VAULT & ELEKTRAWEB CUTOVER CLI
**Execution Mode**: **SINGLE SEQUENTIAL HYDROGEN (`medium`) SUBAGENT — ZERO CONCURRENCY**  
**Order in Sequence**: **Sprint 8 of 9** (Starts ONLY after `SPRINT-07` passes all gates; must complete before `SPRINT-09` starts)  
**Companion Remediation Blueprint**: [`docs/remediation-plans-9-layers/LAYER-08-HARDWARE-DAEMONS-AND-PCI-SERVICES.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-08-HARDWARE-DAEMONS-AND-PCI-SERVICES.md)  
**Target Integrity**: `45%` → `100%`

---

## 1. Mission Brief for the Single Hydrogen Executor Subagent

You are the sole executor subagent running on `/Users/yigithurulas/Desktop/panoptes-hotel` for **Sprint 08 (Layer 08)**. No other subagents are running concurrently.

Your mission is to bring **Layer 08 (Hardware Daemons, PCI Tokenization Vault & ElektraWeb Cutover CLI: `scripts/start-alpha-cluster.mjs`, `apps/edge-lan-hardware-service`, `apps/station-usb-bridge`, `apps/pci-tokenization-vault`, `tools/elektra-cutover-cli`, and `apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts`)** from `45%` to `100%` live socket-bound, hardware-protocol, and cutover-gate completeness.

### Mandatory Pre-Read Before Making Any Edit
Before editing any file, read:
1. [`docs/remediation-plans-9-layers/LAYER-08-HARDWARE-DAEMONS-AND-PCI-SERVICES.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-08-HARDWARE-DAEMONS-AND-PCI-SERVICES.md) (all 142 lines)
2. Every target file range listed in Tasks `8.1` through `8.5`.

### Strict Architectural Laws for Sprint 08
- **Zero Unbooted Daemon Function References**: `startPanopteshAlphaCluster` in `scripts/start-alpha-cluster.mjs` must actually call `await startEdgeLanHardwareDaemon(...)`, `await startStationUsbBridgeDaemon(...)`, and `await startPciTokenizationVaultDaemon(...)`, and `stopPanopteshAlphaCluster` must stop all three handles cleanly.
- **Zero Token Leak on `/api/hardware/daemon-status` Health Check**: `GET /api/hardware/daemon-status` in `http-rpc-gateway.ts` must NEVER call `this.pciVault.tokenizeCard(...)` on every health poll.
- **Zero UTF-8 Garbling on Thermal Printers**: `EscPosPrinterRouter.routeTicket` must emit `ESC t 13` (`0x1b, 0x74, 0x0d`) and encode Turkish text lines with `encodePc857TurkishBuffer`.
- **Zero False `'SUCCESS_GO_LIVE'` on Failed Shadow-Replay Parity**: When `simulateVariance: true` causes `parity.isBetaCutoverUnlocked === false` in `executeElektraCutoverPipeline`, Phase B must abort with `decision: 'NO_GO_ABORT'` and `overallStatus: 'ABORTED_ROLLBACK'`.

---

## 2. Exclusive File Ownership List for Sprint 08

You have exclusive read/write ownership of these 8 files:

| # | File Path | Current Lines | Defect ID |
| :--- | :--- | :--- | :--- |
| 1 | [`scripts/start-alpha-cluster.mjs`](file:///Users/yigithurulas/Desktop/panoptes-hotel/scripts/start-alpha-cluster.mjs) | `459` | Task 8.1 |
| 2 | [`apps/edge-lan-hardware-service/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-lan-hardware-service/src/index.ts) | `1,341` | Task 8.2 |
| 3 | [`apps/station-usb-bridge/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/station-usb-bridge/src/index.ts) | `927` | Task 8.3 |
| 4 | [`apps/pci-tokenization-vault/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pci-tokenization-vault/src/index.ts) | `659` | Task 8.4 |
| 5 | [`tools/elektra-cutover-cli/package.json`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tools/elektra-cutover-cli/package.json) | `25` | Task 8.5 |
| 6 | [`tools/elektra-cutover-cli/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tools/elektra-cutover-cli/src/index.ts) | `595` | Task 8.5 |
| 7 | [`apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts) | `1,016` | Task 8.5 |
| 8 | [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) | `8,063` (`L4280–4588`) | Task 8.1 |

---

## 3. Step-by-Step Sequential Execution Tasks

Execute Tasks `8.1` through `8.5` in exact sequential order.

### Task 8.1 — Boot & Stop Live Hardware/PCI Daemons in `scripts/start-alpha-cluster.mjs` & Remove Token Leak from `/api/hardware/daemon-status` (`http-rpc-gateway.ts`)
**Target Files**:
- [`scripts/start-alpha-cluster.mjs`](file:///Users/yigithurulas/Desktop/panoptes-hotel/scripts/start-alpha-cluster.mjs) (`Lines 332–426`)
- [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`Lines 4296–4403`)  
**Blueprint Reference**: `LAYER-08` Section `1` (`lines 21–45`) & Section `2.1` (`lines 68–74`)

1. Read `scripts/start-alpha-cluster.mjs` (`lines 320–459`).
2. In `startPanopteshAlphaCluster` (`lines 332–365`):
   - Unless `options.startHardwareDaemons === false`, invoke:
     - `const edgeLanHandle = await startEdgeLanHardwareDaemon(options.edgeLanHttpPort ?? 0, options.edgeLanTcpPort ?? 0);`
     - `const usbBridgeHandle = await startStationUsbBridgeDaemon(options.usbBridgePort ?? 0);`
     - `const pciVaultHandle = await startPciTokenizationVaultDaemon(options.pciVaultPort ?? 0);`
   - Expose `httpUrl`, `tcpPort`, `url`, `wsUrl`, `port`, and `handle` on `hardwareDaemons.edgeLanHardwareService`, `hardwareDaemons.stationUsbBridge`, and `hardwareDaemons.pciTokenizationVault` (while preserving `startDaemon` references for backward compatibility).
   - In `stopPanopteshAlphaCluster` (`lines 412–426`), await `edgeLanHandle?.stop()`, `usbBridgeHandle?.stop()`, and `pciVaultHandle?.stop()`.
3. Read `apps/edge-api-server/src/http-rpc-gateway.ts` (`lines 4296–4403`).
   - In `GET /api/hardware/daemon-status`, remove the side-effecting `this.pciVault.tokenizeCard(...)` call so polling `/api/hardware/daemon-status` does not mint and leak new `tok_vcc_*` tokens into `this.pciVault` on every health check!

---

### Task 8.2 — Fix PC857 Turkish Encoding in `EscPosPrinterRouter.routeTicket`, Split-Tender + `tipKurus` (`0xDF05`) in `/api/gmp3/pair-and-print`, and Add `/api/turnstile/*` & `/api/anpr/*` Routes (`apps/edge-lan-hardware-service/src/index.ts`)
**Target File**: [`apps/edge-lan-hardware-service/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-lan-hardware-service/src/index.ts) (`Lines 300–405, 732–783, 1145–1314`)  
**Blueprint Reference**: `LAYER-08` Section `2.2` (`lines 77–92`)

1. Read `apps/edge-lan-hardware-service/src/index.ts` (`lines 300–410`, `725–790`, and `1145–1341`).
2. In `Gmp3FiscalDispatcher` (`lines 300–405`):
   - Add `hasTerminal(terminalId: string): boolean` (`return this.pairedTerminals.has(terminalId);`).
   - Add optional `readonly tipLiability?: Money | undefined;` to `Gmp3ReceiptRequest`.
   - At line `387`, pass `tipKurus: (request.tipLiability ?? Money.zero('TRY')).toKurus()` into `encodeGmp3BinaryTlvFrame` so non-zero tips are encoded into GMP-3 TLV tag `0xDF05`.
3. In `EscPosPrinterRouter.routeTicket` (`lines 732–772`):
   - Emit `Buffer.from([0x1b, 0x74, 0x0d])` (`ESC t 13`, Select PC857 Turkish codepage) right after `ESC @` (`0x1b, 0x40`).
   - Encode all text lines (`banner`, `ORDER #`, `Location`, item lines, modifier lines, notes) using `encodePc857TurkishBuffer(...)` instead of `Buffer.from(..., 'utf-8')`.
4. In `startEdgeLanHardwareDaemon` (`lines 1167–1314`):
   - In `/api/gmp3/pair-and-print`, check `!gmp3Dispatcher.hasTerminal(terminalId)` instead of throwing a dummy `dispatchFiscalReceipt` error, parse optional `body.tenders` (supporting multi-tender split payments) and `body.tipTry` (`tipLiability`), and pass them into `gmp3Dispatcher.dispatchFiscalReceipt`.
   - Add HTTP endpoints:
     - `POST /api/gmp3/z-report` -> calls `gmp3Dispatcher.triggerDailyZReport(terminalId)`
     - `POST /api/turnstile/tap` & `POST /api/turnstile/fire-alarm` -> delegates to a daemon `TurnstileController` instance
     - `POST /api/anpr/plate-read` -> delegates to a daemon `AnprGateMatcher` instance.

---

### Task 8.3 — Wire AN10922 Diversified Sector Keys in `buildDesfireEv3ApduSequence` & Two-Way RFC 6455 WebSocket Frames/Broadcasts in `apps/station-usb-bridge/src/index.ts`
**Target File**: [`apps/station-usb-bridge/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/station-usb-bridge/src/index.ts) (`Lines 218–305, 610–690, 790–915`)  
**Blueprint Reference**: `LAYER-08` Section `2.3` (`lines 95–106`)

1. Read `apps/station-usb-bridge/src/index.ts` (`lines 215–310`, `610–690`, and `790–927`).
2. In `buildDesfireEv3ApduSequence` (`lines 270–305`):
   - Call `deriveDiversifiedDesfireSectorKey(KALE_MASTER_AES_KEY, payload.cardUidHex ?? '04A1B2C3D4E5F6', 1)` and `deriveDiversifiedDesfireSectorKey(KALE_MASTER_AES_KEY, payload.cardUidHex ?? '04A1B2C3D4E5F6', 2)`.
   - Include `diversifiedKeySector1Hex` and `diversifiedKeySector2Hex` on the returned `DesfireEv3ApduSequence` object and append a 4-byte AES-128 diversified MAC tag to the sector write payloads.
3. In `MrzDocumentParser` (`lines 616, 674`):
   - Compute `const currentYy = new Date().getUTCFullYear() % 100;` and resolve birth century dynamically (`yy > currentYy ? 1900 + yy : 2000 + yy`).
4. In `startStationUsbBridgeDaemon` (`lines 790–915`):
   - Broadcast WebSocket events (`encodeWsTextFrame(JSON.stringify({ type: 'MRZ_DOCUMENT_SCANNED', ... }))` and `{ type: 'KALE_KEYCARD_ENCODED', ... }`) to all active sockets in `upgradedSockets` whenever `/api/usb/mrz-scan` or `/api/usb/kale-encode` executes.
   - Attach a `socket.on('data', (buf) => ...)` RFC 6455 frame reader on upgraded WebSocket connections that unmasks client frames (`opcode === 0x01` text or `0x09` ping) and replies with a `PONG` / command response frame.

---

### Task 8.4 — Return `vccChargeResult` in `/api/pci/detokenize` & Expose `/api/pci/audit-expiring-vccs` in `apps/pci-tokenization-vault/src/index.ts`
**Target File**: [`apps/pci-tokenization-vault/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pci-tokenization-vault/src/index.ts) (`Lines 573–645`)  
**Blueprint Reference**: `LAYER-08` Section `2.4` (`lines 109–116`)

1. Read `apps/pci-tokenization-vault/src/index.ts` (`lines 415–455` and `570–659`).
2. In `/api/pci/detokenize` (`lines 597–609`):
   - Include `maskedPan: detok.record.maskedPan` and `vccChargeResult` (when `detok.vccChargeResult` is present, with `chargedAmount: detok.vccChargeResult.chargedAmount.format()` and `remainingAmount: detok.vccChargeResult.remainingAmount.format()`) in the JSON response.
3. Add `POST /api/pci/audit-expiring-vccs` to `startPciTokenizationVaultDaemon` that runs `new VccRulesEngine(vault).auditExpiringVccs(body.referenceDateIso ?? new Date().toISOString(), Number(body.thresholdDays ?? 3))` and returns `{ ok: true, alerts }`.

---

### Task 8.5 — Make `tools/elektra-cutover-cli` Directly Executable & Enforce Variance Rollback (`NO_GO_ABORT`) in `executeElektraCutoverPipeline`
**Target Files**:
- [`tools/elektra-cutover-cli/package.json`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tools/elektra-cutover-cli/package.json)
- [`tools/elektra-cutover-cli/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tools/elektra-cutover-cli/src/index.ts) (`Lines 560–595`)
- [`apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts) (`Lines 750–820`)  
**Blueprint Reference**: `LAYER-08` Section `2.5` (`lines 119–128`)

1. Read `tools/elektra-cutover-cli/package.json`, `tools/elektra-cutover-cli/src/index.ts` (`lines 550–595`), and `apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts` (`lines 750–825`).
2. In `apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts` (`lines 791–815`):
   - When `parity.isBetaCutoverUnlocked === false` (e.g., when `input.simulateVariance === true`), pass `panopteshOpeningBalance: openingBalance.add(parity.totalUnexplainedVariance)` into `trialBalanceProof` so `runbookExecutor.executeRunbook(...)` detects the variance at Step 5 (`CUTOVER_TRIAL_BALANCE_PROOF: FAILED_ABORT`) and aborts at Step 7 with `decision: 'NO_GO_ABORT'` and `overallStatus: 'ABORTED_ROLLBACK'`!
3. In `tools/elektra-cutover-cli/src/index.ts`:
   - Add an exported `runElektraCutoverCli(argv: readonly string[]): { exitCode: number; summary: Record<string, unknown> }` function and a bottom `if (import.meta.url === ...)` entrypoint block that runs the crosswalk, 7-day shadow-replay parity check, and overnight cutover runbook (supporting `--simulate-variance`), prints the JSON report, and sets `process.exitCode = 1` when `decision === 'NO_GO_ABORT'`.

---

## 4. Mandatory Sprint 08 Exit Gate & Verification Commands

Before concluding Sprint 08, run the following commands via `run_command` and verify **100% green output (0 errors, 0 failures)**:

```bash
# 1. Build & Typecheck all hardware daemons, PCI vault, cutover CLI & full workspace
pnpm typecheck

# 2. Run Hardware Daemons, PCI Vault, Cutover CLI & Edge API Test Suites
pnpm --filter @panoptesh/edge-lan-hardware-service test
pnpm --filter @panoptesh/station-usb-bridge test
pnpm --filter @panoptesh/pci-tokenization-vault test
pnpm --filter @panoptesh/elektra-cutover-cli test
pnpm vitest run tests/arch/arch.test.ts tests/edge_api_and_Zero_trust.test.ts
```

### Sprint 08 Completion Checklist (All 6 Must Be Verified)
- [ ] `startPanopteshAlphaCluster` boots live sockets for `edgeLanHardwareService`, `stationUsbBridge`, and `pciTokenizationVault`, and `stopPanopteshAlphaCluster` stops them cleanly.
- [ ] `GET /api/hardware/daemon-status` does not mint or leak tokens in `pciVault`.
- [ ] `EscPosPrinterRouter.routeTicket` emits `ESC t 13` (`1b 74 0d`) and PC857 Turkish byte encodings; `/api/gmp3/pair-and-print` supports split tenders and encodes `tipKurus` into tag `0xDF05`; `/api/turnstile/*` and `/api/anpr/*` routes are live.
- [ ] `buildDesfireEv3ApduSequence` uses `deriveDiversifiedDesfireSectorKey` (NXP AN10922), and `startStationUsbBridgeDaemon` broadcasts MRZ/Keycard events and decodes incoming RFC 6455 client WebSocket frames.
- [ ] `/api/pci/detokenize` includes `vccChargeResult` and `/api/pci/audit-expiring-vccs` is live.
- [ ] `executeElektraCutoverPipeline({ tenantId, simulateVariance: true })` aborts with `isBetaCutoverUnlocked: false`, `decision: 'NO_GO_ABORT'`, and `overallStatus: 'ABORTED_ROLLBACK'`.
