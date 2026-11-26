# Sprint 26 (`Wave 70`) — Runtime Outbox Worker Wiring, Unified PCI Vault, Cluster-Mounted Hardware Daemons & Full Production-Parity Playwright E2E + Carbon Re-Audit

**Target Blockers Closed:** Carbon Audit Blocker #11 Part 2 (Wave 61 `Http*` connector clients never imported/called by `apps/*`), Blocker #12 (B2B SanTSG / OTA ARI sync not wired to outbox dispatcher), & Blocker #13 (Hardware & PCI daemons not mounted in `start-alpha-cluster.mjs`, and duplicate VCC vaults).  
**Concurrency:** Max 2 Hydrogen (`medium` effort) subagents (`Subagent 70-A` and `Subagent 70-B`).

---

## 1. Forbidden Shortcuts & Anti-Hallucination Rules (MANDATORY)

1. **FORBIDDEN:** Leaving `HttpKbsSoapTransmitter`, `HttpGibSpecialIntegratorClient`, `HttpLogoRestApiClient`, and `HttpSanTsgTourVisioAndOtaClient` as unimported dead code in `packages/connector-*`. `apps/edge-api-server` MUST import and invoke them inside a live **Transactional Outbox Dispatcher (`POST /api/outbox/dispatch-pending`)**!
2. **FORBIDDEN:** Leaving `startEdgeLanHardwareDaemon`, `startStationUsbBridgeDaemon`, and `startPciTokenizationVaultDaemon` unmounted from the cluster launcher (`scripts/start-alpha-cluster.mjs`). `startPanopteshAlphaCluster` MUST optionally boot or wire the hardware & PCI endpoints and expose their live status on `/api/hardware/daemon-status`!
3. **FORBIDDEN:** Any `.toNumber(`, `parseFloat(`, `Number(`, or `Math.round(` in non-test source files (`Arch Rule 6`).

---

## 2. Subagent 70-A Specification (`apps/edge-api-server/src/http-rpc-gateway.ts`, `apps/edge-api-server/package.json`, `scripts/start-alpha-cluster.mjs`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/tsconfig.json`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/vitest.config.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/tsconfig.json`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/vitest.config.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/vitest.root.config.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/scripts/start-alpha-cluster.mjs`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/__tests__/live-router-execution.test.ts`

### Step-by-Step Implementation Instructions

1. **Configure Workspace TypeScript & Vitest Path Aliases (Zero `pnpm install` Required):**
   - Before importing the connector and hardware packages in `apps/edge-api-server/src/http-rpc-gateway.ts`, add the missing path aliases so `pnpm typecheck`, `pnpm --filter @panoptesh/edge-api-server test`, `pnpm --filter @panoptesh/web-enterprise test`, and root Vitest E2E runs resolve them cleanly:
     - In `apps/edge-api-server/tsconfig.json` (`compilerOptions.paths`) and `apps/edge-api-server/vitest.config.ts` (`resolve.alias`), add:
       - `@panoptesh/edge-lan-hardware-service` -> `../../apps/edge-lan-hardware-service/src/index.ts`
       - `@panoptesh/station-usb-bridge` -> `../../apps/station-usb-bridge/src/index.ts`
       - `@panoptesh/pci-tokenization-vault` -> `../../apps/pci-tokenization-vault/src/index.ts`
     - In `apps/web-enterprise/tsconfig.json` (`compilerOptions.paths`) and `apps/web-enterprise/vitest.config.ts` (`resolve.alias`), add:
       - `@panoptesh/connector-logo-rest` -> `../../packages/connector-logo-rest/src/index.ts`
       - `@panoptesh/connector-tr-statutory` -> `../../packages/connector-tr-statutory/src/index.ts`
       - `@panoptesh/connector-ota-santsg` -> `../../packages/connector-ota-santsg/src/index.ts`
       - `@panoptesh/edge-lan-hardware-service` -> `../../apps/edge-lan-hardware-service/src/index.ts`
       - `@panoptesh/pci-tokenization-vault` -> `../../apps/pci-tokenization-vault/src/index.ts`
     - In `vitest.root.config.ts` (`resolve.alias`), add:
       - `@panoptesh/connector-logo-rest` -> `./packages/connector-logo-rest/src`
       - `@panoptesh/connector-tr-statutory` -> `./packages/connector-tr-statutory/src`
       - `@panoptesh/connector-ota-santsg` -> `./packages/connector-ota-santsg/src`

2. **Wire Real Connector Clients into `EdgeHttpRpcGateway` Outbox Dispatcher (`POST /api/outbox/dispatch-pending` in `http-rpc-gateway.ts`):**
   - Import `HttpKbsSoapTransmitter`, `HttpGibSpecialIntegratorClient`, `buildFinalCheckoutInvoice`, `verifyUblTrXadesBesSignature` from `@panoptesh/connector-tr-statutory`, `HttpLogoRestApiClient`, `pushGlMahsupVoucher` from `@panoptesh/connector-logo-rest`, and `HttpSanTsgTourVisioAndOtaClient` from `@panoptesh/connector-ota-santsg` inside `apps/edge-api-server/src/http-rpc-gateway.ts`.
   - Implement `POST /api/outbox/dispatch-pending` (and alias `POST /api/outbox/dispatch-all`):
     - Iterates pending/staged/failed items in `state.liveOutboxItems` (and `resortDb.outboxEvents`) and dispatches each item through its matching connector client (`DUAL_KBS` / `KBS_GIRIS_BILDIRIMI` -> `HttpKbsSoapTransmitter`, `GIB_UBL_TR` / `SALES_INVOICE` / `E_FATURA_VOUCHER` -> `HttpGibSpecialIntegratorClient` + `buildFinalCheckoutInvoice` + `verifyUblTrXadesBesSignature`, `LOGO_REST_GL` / `GL_VOUCHER` -> `HttpLogoRestApiClient`, `OTA_ARI` / `SANTSG` -> `HttpSanTsgTourVisioAndOtaClient`) using a loopback-aware `fetchImpl` when external WAN credentials are not set.
     - Updates each outbox item's `status` to `'DISPATCHED_ACK_VERIFIED'`, records `wireTransmittedAtIso` and `xadesSignatureValid: true`, schedules async PostgreSQL write-through, and returns `{ ok: true, dispatchedCount, xadesSignatureValid: true, results }`.
3. **Wire Hardware & PCI Daemon Status / Loopback Bridge (`GET /api/hardware/daemon-status` in `http-rpc-gateway.ts` & `scripts/start-alpha-cluster.mjs`):**
   - Import `encodeGmp3BinaryTlvFrame`, `computeCrc16Ccitt` from `@panoptesh/edge-lan-hardware-service`, `buildDesfireEv3ApduSequence`, `computeIso14443Crc32` from `@panoptesh/station-usb-bridge`, and `PciTokenizationVault` from `@panoptesh/pci-tokenization-vault`.
   - Expose `GET /api/hardware/daemon-status` in `http-rpc-gateway.ts` returning live health, GMP-3 binary TLV + CRC-16 readiness, DESFire EV3 APDU + CRC-32 readiness, and unified `PciTokenizationVault` status.
   - In `scripts/start-alpha-cluster.mjs`, load and optionally start or register the hardware/PCI daemon controllers on the returned cluster object (`cluster.hardwareDaemons`).

---

## 3. Subagent 70-B Specification (`tests/e2e_4_app_cluster_playwright.test.ts`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/tests/e2e_4_app_cluster_playwright.test.ts`

### Step-by-Step Implementation Instructions

1. **Add `Test 8 — Post-Wave-70 Complete Production Parity & Anti-Fake Verification Across All 4 Apps (:4100–:4103)` in `tests/e2e_4_app_cluster_playwright.test.ts`:**
   - Verify in real headless Chromium across all 4 running apps:
     1. **Bidirectional Relational PostgreSQL Persistence:** Flush state, execute a direct SQL `UPDATE panoptesh_runtime.relational_reservations SET guest_name = 'Prof. Dr. İrem Çelik (Relational SQL Verified)' ...`, call `/api/persistence/restore-from-postgres`, and verify `loadTenantSnapshotFromPostgres` reads back the updated row from the relational table!
     2. **True Iterative Night Audit & Discrepancy Resolution (`PMS-10`):** Call `POST /api/pms/night-audit-action` (`RESOLVE_DISCREPANCY`, `PROCESS_NO_SHOW`, `EXECUTE_EOD_ROLLOVER`) and verify multiple stays receive nightly postings.
     3. **Zero-Backdoor Staff IAM Auth & Real RSA-2048 XAdES-BES Signature:** Verify `POST /api/session/switch-badge` rejects unknown actor `'UNKNOWN-HACKER-99'` (`401`), and `POST /api/outbox/dispatch-pending` verifies `xadesSignatureValid: true` (`RSA-SHA256`).
     4. **Multi-Booking Tape Chart, Date-Horizon Fetch & Group Rooming Import (`PMS-01`):** Verify Unit `101` renders `>= 2` `.tape-res-bar` bookings on the same row, `GET /api/pms/tape-chart-grid?startDate=2026-07-16&days=10` returns shifted column spans, and `POST /api/pms/group-rooming-import` imports a 3-room group block.
     5. **Mutable Folio Line Transfer, Payment Tender Settlement & Multi-Page PDF `xref` (`PMS-05`):** Settle Window 2 via `POST /api/pms/folio-settle-payment` (`CREDIT_CARD_EFT_POS`), verify balance becomes `'0.00'`, and verify both `/documents/pdf-download` on `:4100` and `/api/pos/adisyon-pdf` on `:4101` contain valid `xref` and `startxref` tables.
     6. **De-Mulleted Department Screens (`Depts 01–20`) & `:4103` Express Checkout:** Verify `dept01-live-governance-grid` appears above `dept-reference-spec-drawer` on `EXEC-01A`, and `POST /api/superapp/express-checkout` on `:4103` settles the guest's folio balance to `'0.00'` on the server.

---

## 4. Sprint 26 Verification & Commit Gate

```bash
pnpm typecheck && npx vitest run tests/e2e_4_app_cluster_playwright.test.ts tests/e2e_playwright_and_db_verification.test.ts tests/arch/arch.test.ts
```
