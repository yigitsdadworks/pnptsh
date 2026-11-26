# Panoptesh Hospitality ERP & Resort OS — Master 9-Layer Production Remediation Architecture (Source-Verified & Carbon-Hardened v2)

**Baseline Blind Audit Reference:** [out-redteam/261118-carbon-blind-completeness-and-fake-audit.md](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261118-carbon-blind-completeness-and-fake-audit.md) (`27% Complete / 73% Missing` Cold-Iron Production Parity vs. ElektraWeb, Oracle OPERA Cloud / Simphony, and Amadeus / Mews / Protel)  
**Resumed Carbon Plan-Review Reference:** [out-redteam/261120-carbon-9-layer-remediation-plans-review.md](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261120-carbon-9-layer-remediation-plans-review.md) (Resumed Carbon CLI session `0faa5943-701c-4e21-ae70-4b2bd3dcb8d4` with full in-session memory + 4 internal subagent transcripts `b64002b9`, `81eb3c5f`, `7c180536`, `00416437`)  
**E2E Scenario Advisory Reference:** [docs/sprints-post-wave62/E2E-20-DEPT-ALTERNATE-SCENARIO-ANALYSIS-AND-ADVISORY.md](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/sprints-post-wave62/E2E-20-DEPT-ALTERNATE-SCENARIO-ANALYSIS-AND-ADVISORY.md)  
**Objective:** Remediate 100% of the architectural shortcuts, test-only facades, 60+ deep subagent defects, and 4 previously orphaned subsystems across all 9 system layers—with every single file path, line number, Prisma model name, SQL table/column name, exported function signature, daemon option key, and staff `ACTOR-*` ID verified directly against the actual source files on disk.

---

## 1. Executive Scorecard: Where the System Was, What the Blind Audit Found, and What v2 Targets

| Layer # | System Layer / Spot Name | First Carbon Audit (`261115`) | Blind Unanchored Carbon Audit (`261118`) | v1 Plan Realistic Ceiling (`261120`) | Source-Verified v2 Target | Why the System Scored `27%` in the Blind Audit & What v2 Eliminates |
| :-: | :--- | :---: | :---: | :---: | :---: | :--- |
| **1** | **Domain Math, Financial Kernel & Statutory Engines** | `52%` | `58%` | `~76%` | **`100%`** | `Money.divideExact` (`money.ts:94-102`) silently rounds non-terminating remainders (`10/3 -> 3.33`); `decomposePackageNightlyPosting` (`triple-ledger-engine.ts:611-618`) leaks 1 kuruş on `10.05 TRY`; `runNightAuditPipeline` (`triple-ledger-engine.ts:870-947`) copies summary metadata without iterating in-house stays; `executeKvkkCryptoShredding` (`golden-profile-engine.ts:265-333`) overwrites strings with `'[KVKK_SHREDDED]'` without destroying a persisted `subject_encryption_keys` DEK; `scoreProfileMatch` (`golden-profile-engine.ts:91-181`) auto-merges spouses sharing a timeshare contract (`+95` pts); `lock-off-dag-solver.ts:758-880` evicts confirmed child bookings and stops at 1 hop; `computeStayChildPricing` (`completed-month-pricing-engine.ts:174`) gives all children aged 0–6 free instead of only the 1st child; 28 of 32 `RPT-*` builders (`complete-32-report-families-engine.ts`) return hardcoded static arrays. |
| **2** | **Database Schema, Foreign Keys & PostgreSQL DDL** | `18%` | `46%` | `~78%` | **`100%`** | `packages/db/prisma/schema.prisma` (`3,912 lines`) defines 153 models, 406 `@relation` FKs, 152 `@@index`, and 82 `@@unique`, but `scripts/rebuild-test-db.mjs` (`417 lines`) strips **all 406 FKs, all 152 indexes, all 82 unique constraints, and all Prisma `enum` types** when creating physical PostgreSQL tables (`0` physical FKs in `pg_constraint`); 23 tenant-scoped models use global `@unique` on short codes breaking multi-tenancy; `metric_definition` (`L563`) puts nullable `tenant_scope_key String?` in `@@id`; `AI_RO_VIEW_NAMES` in `packages/db/src/apply-constraints.ts:73-92` is a `Proxy` returning `length === 30` while iterating `31` views. |
| **3** | **Live Relational DB Querying & Persistence** | `8%` | `12%` | `~28%` | **`100%`** | Zero `pg.Pool` connection pool at runtime; `packages/db/src/live-postgres-write-through-adapter.ts` (`1,871 lines`) forks `/usr/bin/psql` via `child_process.execFile`/`execFileSync`, dumps Base64 JSONB mega-blobs into `panoptesh_runtime.tenant_state_snapshots`, grants `ALL PRIVILEGES ... TO PUBLIC` (`L268, 450-451`), wipes tables via `DELETE FROM panoptesh_runtime.relational_*` (`L708-1131`), and leaves all 153 canonical `public.*` tables with `0` rows; dual in-memory singletons (`RouterStateSynchronizer` vs `StatefulResortOperationalDatabase`) and 3 default tenant IDs (`'default-tenant'`, `'TENANT-NARVEN-01'`, `'tenant-resort-01'`) split-brain state; `baseEnvelope()` (`apps/edge-api-server/src/routers/domain-router-handlers.ts:146`) double-mutates `'default-tenant'` before `persistent-router-bridge.ts:1946` mutates `'TENANT-NARVEN-01'`. |
| **4** | **Front-Office Core Workstations (`PMS-01`, `03`, `05`, `10`)** | `24%` | `32%` | `~62%` | **`100%`** | `apps/web-enterprise/src/portal-server.tsx` intercepts Look-to-Book (`L5186-5237`, hardcoding 4 nights / Room `103`) and Folio PDF (`L5502-5540`, serving a 2-line dummy PDF); `PMS-01` (`apps/web-enterprise/src/screens/PMSScreens.tsx:379-390`) hardcodes `2026-07-14..23` headers, omits `data-delta-days="-7"` on `Prev 7d` (`L837-859`), uses a fake `[88, 91, 94...]` occupancy array (`http-rpc-gateway.ts:2691-2706`), and corrupts table `colSpan` math on multi-night stays (`packages/ui/src/hospitality-client-runtime.ts:1049-1220`); `PMS-05` omits `<input name="fxAmount">` (`L1601-1672`) and leaves cross-VKN split isolation unenforceable; `PMS-10` ignores `'RUN_FULL_AUDIT_CLOSURE'` (`http-rpc-gateway.ts:4013` vs `hospitality-client-runtime.ts:2747`) and pre-renders empty-string SHA-256 `e3b0c442...` (`PMSScreens.tsx:3086`). |
| **5** | **The 192 Department & Catalogue Screens** | `9%` | `16%` | `~38%` | **`100%`** | `packages/ui/src/jsx-runtime.ts:198` emits `defaultValue="..."` literally instead of HTML5 `value="..."` on `<input>`, inner text on `<textarea>`, and `selected` on `<option>`; `packages/ui/src/hospitality-client-runtime.ts:2896-2924` (Selector #12) catches any unmapped button click and pops up a fake `[OK] Action Recorded` toast with zero network request; `postJson` (`L361-376`) swallows HTML parse errors and returns `ok: true`; `apps/web-enterprise/src/portal-server.tsx:232-356` has 16 non-catalogue `switch` cases and stacks 4 hubs in `<DepartmentHubScreens />`; `apps/web-enterprise/src/live-workbench-hydrator.tsx:1311-1341` dumps raw `JSON.stringify`; `apps/edge-api-server/src/routers/domain-router-handlers.ts` passes `[]` to `validateFiveDimensionalSpaBooking` (`L1883`), hardcodes KDVK 13/l flags (`L1999-2021`), and maps 4 wrong procedure aliases (`L2470, 2497, 2537, 2589`). |
| **6** | **Sister Applications (POS `:4101`, Staff PWA `:4102`, SuperApp `:4103`)** | `15%` | `28%` | `~56%` | **`100%`** | Domain controllers in `apps/pos-kds-terminal/src/index.ts` (`731 lines`), `apps/staff-mobile-pwa/src/index.ts` (`1,171 lines`), and `apps/guest-owner-superapp/src/index.ts` (`1,047 lines`) are bypassed by their HTTP servers; `:4101` (`pos-kds-server.tsx`) collapses `BY_SEAT`/`BY_ITEM` split math (`L940-956`), omits `BY_AMOUNT` split, pre-fills `value="1234"` (`PosAndKdsScreens.tsx:856`), overwrites `chk.items` on `open-check` (`L717-742`), and voids hardcoded `PLU-101` (`L873-875`); `:4102` (`staff-pwa-server.tsx`) stores offline mutations in volatile `window.__staffOfflineQueue` (`L419`) and renders identical views on `/valet` and `/pool-plant` (`L1066-1135`); `:4103` (`guest-superapp-server.tsx`) instantiates `new DevremulkOwnerPortalController()` per request (`L1377`) and zeroes out `store.folioBalanceTry = '0.00'` (`L1666-1715`) without cryptographic 3DS/PCI authorization! |
| **7** | **External Statutory, OTA & ERP Connectors** | `12%` | `22%` | `~48%` | **`100%`** | `apps/edge-api-server/src/http-rpc-gateway.ts:4623-4833` defines an in-process `loopbackFetchImpl` that intercepts all `/api/outbox/dispatch-all` calls and fabricates fake HTTP `200 OK` XML/JSON responses; optional-transmitter fallbacks auto-ack when `transmitter`/`client` is omitted (`packages/connector-tr-statutory/src/index.ts:275`, `packages/connector-logo-rest/src/index.ts:296-304`); W3C XML-C14N omits inherited ancestor `xmlns:ds` on `<ds:SignedInfo>` (`connector-tr-statutory/src/index.ts:852-1004`); Mali Mühür runs `generateKeyPairSync` on boot (`L550-625`); `buildFinalCheckoutInvoice` (`L861-949`) hardcodes VKN `'9990001111'` and 1 line; `KamuSmTsaClient` (`uetds-and-5651-engine.ts:690-693`) uses symmetric `createHmac` instead of RSA-2048 RFC 3161 CMS `SignedData` over `TSTInfo`; 3 of 4 Logo REST methods (`connector-logo-rest/src/index.ts:316-558`) make zero HTTP calls; OTA connector (`connector-ota-santsg/src/index.ts:280-289, 590`) stores raw VCC PANs in RAM and skips `ChannelManagerWebhookDeduplicator`. |
| **8** | **Hardware Daemons & PCI Services** | `10%` | `19%` | `~50%` | **`100%`** | `apps/pci-tokenization-vault` (`659 lines`), `apps/edge-lan-hardware-service` (`1,341 lines`), and `apps/station-usb-bridge` (`927 lines`) are never started in `scripts/start-alpha-cluster.mjs:332-360`; `pci-tokenization-vault` keeps tokens in a volatile RAM `Map` (`L121`), wraps DEKs with `aes-256-cbc` (`L172-176`), and returns raw unmasked 16-digit PANs on unauthenticated `POST /api/pci/detokenize` (`L573-611`); `station-usb-bridge` WebSocket upgrade handler (`L867-899`) never attaches `socket.on('data')`; `edge-lan-hardware-service` lacks outbound TCP `:9100`/GMP-3 socket dispatch (`L326-405, 705-782`) and `/api/hardware/turnstile/*` & `/api/hardware/anpr/*` HTTP routes (`L1145-1314`); `tools/elektra-cutover-cli/package.json:11` points to non-existent `./src/index.js` and `apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts:764-810` hardcodes `180000.00 TRY === 180000.00 TRY`. |
| **9** | **Authentication, RBAC & Session Security** | `11%` | `14%` | `~45%` | **`100%`** | `packages/kernel/src/policy/staff-auth-verifier.ts` (`785 lines`) loops over `STANDARD_WORKSTATION_PINS` (`L681-688`) so any PIN in that set unlocks any account; when `NODE_ENV=production` and `PANOPTESH_SESSION_HMAC_SECRET` is unset, `SESSION_HMAC_MASTER_SEED` defaults to `''` (`L68-78`); `SAME_DEPARTMENT_ROLE_ALIAS_GROUPS` (`L536-543`) escalates junior staff to supervisors; `packages/kernel/src/policy/action-registry.ts:259, 268` has a duplicate `D03_CALL_CENTER` bitmask index collision; `apps/edge-api-server/src/routers/domain-routers.ts:1122-1126` lets caller `request.permissionKey` override `procedureDef.permissionKey`; `http-rpc-gateway.ts:1169-1345` and `portal-server.tsx:3712-3766` trust unsigned `x-actor-context` / unsigned JSON cookies; `tests/e2e_4_app_cluster_playwright.test.ts:130-225` monkey-patches `cluster.servers.portal` via `removeAllListeners('request')`. |
| **AVG** | **OVERALL SYSTEM AVERAGE** | **`18%`** | **`27%`** | **`~53%`** | **`100%`** | **Full 9-Layer Cold-Iron Production Parity** |

---

## 2. Global Anti-Band-Aid & Anti-Hallucination Laws (Mandatory for Every Executor)

1. **LAW 1 — ZERO OPT-IN ENFORCEMENT BOOLEANS OR MAGIC TEST STRINGS**:
   - **STRICTLY FORBIDDEN:**
     - `if (body['enforcePreflightGate'] === true)`
     - `if (params.enforceStrictVknIsolation === true)`
     - `if (paymentToken === 'DECLINED_TOKEN')` as the sole check before zeroing `folioBalanceTry`
     - `if (body.authorizedAcquirerClearing === true)` request-body auth bypass on `/api/pci/detokenize`
     - `if (dirMember)` partial auth clamping that ignores unknown `actor.id`s (such as `"HACKER-999"`)
   - All statutory, fiscal, payment, and RBAC invariants MUST be enforced **unconditionally by default on every request**.

2. **LAW 2 — ZERO `EXCEPTION WHEN OTHERS THEN` OR `.catch(() => {})` SQL ERROR SWALLOWING**:
   - **STRICTLY FORBIDDEN:** Wrapping canonical `public.*` PostgreSQL `INSERT`, `UPDATE`, or `DELETE` statements inside `DO $$ BEGIN ... EXCEPTION WHEN OTHERS THEN NULL; END $$;` or swallowing database errors in `.catch(() => {})`.
   - Every PostgreSQL constraint failure (`23503` Foreign Key violation, `23505` Unique violation, `23P01` GiST exclusion double-booking, `55000` append-only audit/ledger trigger) MUST abort the transaction (`ROLLBACK`) and propagate as a deterministic HTTP `409 Conflict` or `422 Unprocessable Entity` response.

3. **LAW 3 — ZERO `child_process` `psql` CLI FORKING & ZERO `panoptesh_runtime` `GRANT ... TO PUBLIC`**:
   - Runtime persistence MUST use `pg` (`pg.Pool`) via `PostgresPoolSqlDriver` and `PanopteshOperationalRepository` (`packages/db/src/tenant-rls-repository.ts`) executing parameterized `$1..$n` SQL inside `BEGIN ... SET LOCAL app.current_tenant_id ... COMMIT` transactions directly against the 153 normalized `public.*` tables.
   - `GRANT USAGE ON SCHEMA panoptesh_runtime TO PUBLIC` and `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA panoptesh_runtime TO PUBLIC` (`packages/db/src/live-postgres-write-through-adapter.ts:268, 450-451`) MUST be deleted.

4. **LAW 4 — PACKAGE DEPENDENCY DIRECTION (NO CIRCULAR IMPORTS)**:
   - Verified workspace `package.json` dependency graph:
     - `@panoptesh/kernel` -> zero internal workspace dependencies
     - `@panoptesh/contracts` -> depends on `@panoptesh/kernel`
     - `@panoptesh/domain` -> depends on `@panoptesh/kernel`, `@panoptesh/contracts`
     - `@panoptesh/db` -> depends on `@panoptesh/kernel`, `@panoptesh/contracts`, `@panoptesh/domain`
   - `@panoptesh/domain` **MUST NEVER import `@panoptesh/db`**! Instead, `@panoptesh/domain` defines clean TypeScript repository port interfaces (`SubjectEncryptionKeyRepositoryPort`, `CopilotReadReplicaQueryPort`), and `@panoptesh/db` implements those interfaces and injects them at boot.

---

## 3. Complete Monorepo File Ownership Matrix (100% Verified Against Disk — Zero Orphaned Files)

Every single source file in `/Users/yigithurulas/Desktop/panoptes-hotel` is owned by an explicit Layer plan:

| Verified Monorepo Path (Exact Line Count on Disk) | Owning Layer | Primary Remediation Responsibility |
| :--- | :---: | :--- |
| `packages/kernel/src/numbers/money.ts` (`504 lines`), `decimal.ts` (`26 lines`), `quantity.ts` (`273 lines`) | **Layer 1** | Integer-kuruş `Money`, runtime `SUPPORTED_CURRENCIES` validation (`L31`), `divideExact` non-terminating remainder throw (`L94-102`), `allocateKurusWaterfall` (`L141`), `compute8StepContractRateWaterfall` (`L290-333`, `applyDiscountsToChildSupplements`). |
| `packages/kernel/src/integrity/merkle-audit.ts` (`100 lines`) | **Layer 1** | `canonicalizeJson` (`L20-22` quoted `bigint` string serialization), `computeMerkleRoot` (`L58-67` RFC 6962 `0x00` leaf / `0x01` internal node binary tree), `generateMerkleInclusionProof`, `verifyMerkleInclusionProof`. |
| `packages/kernel/src/privacy/pii-registry.ts` (`310 lines`) | **Layer 1** | Turkish TCKN Mod-10/11, VKN Mod-10, IBAN Mod-97, context-bounded `TR_PLATE_REGEX` (`L213`) & `ICD10_REGEX` (`L214`) preventing false positives on room/block codes (`"14 B 204"`, `"B20"`, `"C12"`). |
| `packages/kernel/src/policy/staff-auth-verifier.ts` (`785 lines`), `action-registry.ts` (`2,290 lines`) | **Layer 9** | `CANONICAL_STAFF_DIRECTORY` (`L183-412`, `ACTOR-*` IDs), fail-fast prod `PANOPTESH_SESSION_HMAC_SECRET` (`L68-78`), removal of `STANDARD_WORKSTATION_PINS` universal loop (`L681-688`), deletion of `SAME_DEPARTMENT_ROLE_ALIAS_GROUPS` (`L536-543`), 5-attempt lockout, disjoint `D03_CALL_CENTER` bitmask (`action-registry.ts:259, 268`), `allowedBlockIds`/`allowedOutletIds` Gate 6/7 fix (`L2223-2246`). |
| `packages/contracts/src/structural-allowlist.ts` (`263 lines`), `screen-catalogue.ts` (`2,165 lines`), `report-catalogue.ts` (`390 lines`), `state-machines.ts` (`1,017 lines`) | **Layer 1 & 5** | Full root-object key check (`structural-allowlist.ts:187-190`) + recursive value-level PII scanner (`L217-235`: TCKN, VKN, IBAN, Luhn PAN, Email, GSM, MRZ). |
| `packages/domain/src/finance/triple-ledger-engine.ts` (`187 lines`), `packages/domain/src/ledger/triple-ledger-engine.ts` (`947 lines`) | **Layer 1** | `Europe/Istanbul` (`UTC+3`) VUK 7-day invoice aging deadline (`finance/triple-ledger-engine.ts:85-108`), 0-kuruş leak `decomposePackageNightlyPosting` (`ledger/triple-ledger-engine.ts:611-618`), multi-currency FX folio + `VknWindowMismatchError` (`L57`) + `reversesEntryId` (`L102`), 4-bucket City Ledger aging, Deposit `340` Mahsup, and real 13-stage `runNightAuditPipeline` (`L870-947`). |
| `packages/domain/src/identity/golden-profile-engine.ts` (`489 lines`) | **Layer 1** | `scoreProfileMatch` (`L91-181`, co-owner spouse auto-merge protection capping shared `timeshareContractIds` below `90`), `executeKvkkCryptoShredding` (`L265-333`, ingest-time AES-256-GCM DEK encryption via `SubjectEncryptionKeyRepositoryPort` + DEK zero-fill & destruction on erasure). |
| `packages/domain/src/inventory/lock-off-dag-solver.ts` (`1,072 lines`), `packages/domain/src/pricing/completed-month-pricing-engine.ts` (`349 lines`) | **Layer 1** | Per-category `sellableParents` (`lock-off-dag-solver.ts:448-474`), multi-hop BFS augmenting path solver (`L758-880`, zero confirmed-booking eviction, `cleaningTurnaroundBufferMinutes`), dynamic `zeroMidStayRoomMovesVerified` (`L933`) & `isSplitTreeDetected` (`L1023`); `computeStayChildPricing` (`completed-month-pricing-engine.ts:174`) positional child index (`1st/2nd/3rd`), `3rd/4th` adult multipliers, board supplements, and `calculateMultiNightResortContractStayQuote` (`7=6` Stay-Pay). |
| `packages/domain/src/integrations/logo-gib-kbs-bridge.ts` (`434 lines`), `packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts` (`988 lines`), `packages/domain/src/timeshare/devremulk-timeshare-engine.ts` (`311 lines`) | **Layer 1 & 7** | KBS XML escaping & removal of `<KonaklayanKayitSonuc>BASARILI</KonaklayanKayitSonuc>` from outbound request XML (`logo-gib-kbs-bridge.ts:104-129`), zero-float compliance (`L161-221`), same-VKN `reconcileOkcReceiptsOnFinalEFatura` (`L394-413`); 5D Spa therapist `certifiedSkills` verification (`spa-timeshare-pos-wms-engine.ts:50`) and `Europe/Istanbul` (`UTC+3`) TAPDK alcohol cutoff (`L792-810`). |
| `packages/domain/src/reports/step6-report-formula-engine.ts` (`786 lines`), `complete-32-report-families-engine.ts` (`2,381 lines`), `statutory-document-generators.ts` (`2,691 lines`) | **Layer 1** | 2025/2026 Turkish payroll brackets & `7.5x` SGK ceiling (`step6-report-formula-engine.ts:201-207, 370-410`); removal of `'0.56239015817'` in `buildRpt11` (`complete-32-report-families-engine.ts:1000-1002`) via `allocateKurusWaterfall` & live domain aggregation across `buildRpt01..32`; PDF `/ActualText` delimiter escaping (`statutory-document-generators.ts:118-120, 167`), `'Milyar'`/`'Trilyon'` scales (`L542`), and multi-rate UBL-TR `<cac:TaxSubtotal>` (`L1602-1647`). |
| `packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts` (`820 lines`), `copilot-45-scoped-tools-catalogue.ts` (`1,514 lines`), `packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts` (`1,970 lines`) | **Layer 1** | Kernel `scrubCopilotOutputPii` delegation (`panoptesh-plane-and-copilot.ts:120-196`), dominance cap unification (`L245` vs `L694`), `wrapUntrustedFreeTextWithNonce` (`copilot-45-scoped-tools-catalogue.ts:326, 804`), zero-float compliance, DB-backed tool execution; valid mod-10/11 seeded TCKNs (`narven-resort-seeder-and-day-simulator.ts:555, 895, 946`) and independent double-entry debit/credit leg accumulators (`L1195-1198`). |
| `packages/db/prisma/schema.prisma` (`3,912 lines`), `scripts/rebuild-test-db.mjs` (`417 lines`), `packages/db/src/apply-constraints.ts` (`575 lines`), `packages/db/src/canonical-table-registry.ts` (`1,817 lines`), `packages/db/src/schema-ddl-manifest.ts` (`268 lines`) | **Layer 2** | `metric_definition` non-null PK (`schema.prisma:566`), `master_reason_code` (`L421`) & `rms_pace_forecast_snapshot` (`L1137`) tenant PKs, `@relation` FKs on `lock_off_dag_edge.child_unit_id` (`L901`) & `household_guardian_link.guardian_profile_id` (`L1239`), 23 verified tenant-scoped `@@unique([tenant_id, ...])`, 2-pass DDL compiler (`rebuild-test-db.mjs`) emitting `ENUM`s + 406+ FKs + 152+ indexes + 82+ uniques without fake `DEFAULT 0`, deletion of `AI_RO_VIEW_NAMES` `Proxy` (`apply-constraints.ts:73-92`), `BEFORE UPDATE OR DELETE` trigger (`L193-195`), partial GiST exclusions (`L198-245`), and `USING (...) WITH CHECK (...)` + `app.allowed_vkn_ids` RLS (`L247-254`). |
| `packages/db/src/pg-pool-driver.ts` *(New)*, `tenant-rls-repository.ts` (`1,763 lines`), `read-replica.ts` (`279 lines`), `metric-catalogue.ts` (`1,005 lines`), `kvkk-crypto-shredder-and-outbox-worker.ts` (`443 lines`), `live-postgres-write-through-adapter.ts` (`1,871 lines`) | **Layer 1, 2 & 3** | CTE-aware `validateAiCopilotQuery` (`read-replica.ts:64-131`), `metric-catalogue.ts` alias column protection, `PostgresPoolSqlDriver` (`pg.Pool`), `PanopteshOperationalRepository` (`tenant-rls-repository.ts:1372-1763`) column alignment, PostgreSQL-backed `KvkkSubjectCryptoShredder` (`public.subject_encryption_keys`), and 31-collection relational write-through & read hydration from canonical `public.*` tables without `execFile('psql')` or `EXCEPTION WHEN OTHERS`. |
| `apps/edge-api-server/src/state/router-state-synchronizer.ts` (`4,481 lines`), `stateful-resort-database.ts` (`1,883 lines`), `apps/edge-api-server/src/persistence/persistent-router-bridge.ts` (`2,063 lines`), `apps/edge-api-server/src/offline/wan-partition-sync-controller.ts` (`501 lines`), `offline-downtime-pack.ts` (`298 lines`), `apps/edge-api-server/src/godview/godview-flight-recorder.ts` (`503 lines`) | **Layer 3** | Unified state projection backed by PostgreSQL, removal of `baseEnvelope()` double-mutation (`domain-router-handlers.ts:146`), 3-way `tenantId` unification, replay duplication & HLC tuple fix in `wan-partition-sync-controller.ts` (`L280-286, 379-383, 456-458`), prod key & mixed-batch fix in `offline-downtime-pack.ts` (`L75-76, 214-216`), and bounded/compressed `godview-flight-recorder.ts` (`L168-289, 465`). |
| `apps/edge-api-server/src/http-rpc-gateway.ts` (`8,063 lines`), `apps/edge-api-server/src/routers/domain-routers.ts` (`1,353 lines`), `domain-router-handlers.ts` (`2,743 lines`), `apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts` (`2,050 lines`) | **Layer 3, 4, 5, 7 & 9** | Mandatory Night Audit pre-flight (`409`) & cross-VKN (`422`) gates, dirty-room & date-overlap `tape-chart-move` guards (`L3478-3577`), deletion of `loopbackFetchImpl` (`L4623-4833`), locked `procedureDef.permissionKey` (`domain-routers.ts:1122-1126`), positive `can()` RBAC + unknown-ID (`"HACKER-999"`) spoofing rejection (`L1169-1345`), two-actor Maker-Checker SoD (`L7580-7635`), live `spaFiveDGrid`/`ftrClinic13l` & alias fixes (`domain-router-handlers.ts:1883, 1999, 2465-2726`), and `M01–M20` alignment (`hospitality-models-m01-to-m20.ts`). |
| `packages/ui/src/jsx-runtime.ts` (`359 lines`), `hospitality-client-runtime.ts` (`3,025 lines`), `components/EnterpriseShell.tsx` (`559 lines`), `apps/web-enterprise/src/portal-server.tsx` (`5,703 lines`), `live-workbench-hydrator.tsx` (`1,544 lines`), `drawer-overlay-engine.tsx` (`749 lines`), `apps/web-enterprise/src/screens/*.tsx` (`10 files, 29,605 lines`) | **Layer 4 & 5** | HTML5 `defaultValue`/`defaultChecked` SSR serialization (`<input>`, `<textarea>`, `<select>`), `postJson` HTML guard (`L361-376`), removal of Selector #12 fake toast catch-all (`L2896-2924`), client DOM XSS `escapeHtml()` (`L457-1968`), deletion of `portal-server.tsx` Look-to-Book (`L5186-5237`) & 2-line dummy PDF (`L5502-5540`) interceptors, native `/workbench/:screenCode` (`L4110+`), dynamic `PMS-01/03/05/10` workstations, 63 domain drawers, and all 20 Department Primary + Alternate screen rules. |
| `apps/pos-kds-terminal/src/index.ts` (`731 lines`), `pos-kds-server.tsx` (`1,366 lines`), `screens/PosAndKdsScreens.tsx` (`1,408 lines`); `apps/staff-mobile-pwa/src/index.ts` (`1,171 lines`), `staff-pwa-server.tsx` (`1,224 lines`), `screens/StaffMobileScreens.tsx` (`1,458 lines`); `apps/guest-owner-superapp/src/index.ts` (`1,047 lines`), `guest-superapp-server.tsx` (`1,852 lines`), `screens/GuestSuperAppScreens.tsx` (`1,330 lines`) | **Layer 6** | Live Simphony-parity POS/KDS (`:4101`) with `BY_SEAT`/`BY_ITEM`/`BY_AMOUNT` split, per-sub-check settlement, item append, selected-line void, and `value="1234"` removal; `IndexedDB` offline-resilient Staff PWA (`:4102`) with DOM XSS escaping and `/valet` vs `/pool-plant` views; server-scoped controllers, cryptographic 3DS/PCI Express Checkout, Guest OTP, and 24/52-period Devremülk math on SuperApp (`:4103`); valid PNG icons across `:4100–:4103`. |
| `packages/connector-tr-statutory/src/index.ts` (`1,281 lines`), `uetds-and-5651-engine.ts` (`738 lines`), `packages/connector-logo-rest/src/index.ts` (`717 lines`), `packages/connector-ota-santsg/src/index.ts` (`788 lines`), `tools/hil-hardware-simulators/src/index.ts` (`1,138 lines`) | **Layer 7** | W3C XML-C14N with inherited `xmlns:ds`, persistent Mali Mühür X.509 cert, dynamic `sellerVkn` + multi-line `buildFinalCheckoutInvoice`, GİB `e-Adisyon`/`e-İrsaliye`, KBS WS-Security & XML escaping, asymmetric RSA-2048 RFC 3161 CMS `TSTInfo` (`1.2.840.113549.1.9.16.1.4`), 4-method HTTP Logo REST with `DOC_NUMBER eq '...'` & `CANDEDUCT: 1`, PCI-vault-delegated OTA VCCs, `ChannelManagerWebhookDeduplicator`, `SejourB2bTourOperatorClient`, and `TurkishBank3DSecureVposClient`. |
| `apps/pci-tokenization-vault/src/index.ts` (`659 lines`), `apps/edge-lan-hardware-service/src/index.ts` (`1,341 lines`), `apps/station-usb-bridge/src/index.ts` (`927 lines`), `tools/elektra-cutover-cli/package.json` (`25 lines`), `tools/elektra-cutover-cli/src/index.ts` (`595 lines`), `apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts` (`1,016 lines`), `scripts/start-alpha-cluster.mjs` (`459 lines`) | **Layer 8** | Cluster daemon boot (`tcpPrinterPort: 0`, `edgeLanHandle.tcpPort`, `edgeLanHandle.stop()`, `usbBridgeHandle.stop()`, `pciVaultHandle.close()`), stream-buffered RFC 6455 WebSocket (`rxBuffer`, `126`/`127`, `>= 65536` `encodeWsTextFrame`), `KaleKeycardPayload` & `MrzDocumentParser.parseMrz(lines)`, 2-pass DESFire EV3 / Salto / Visionline, PostgreSQL-persisted `aes-256-gcm` DEK/KEK PCI vault with length-guarded `timingSafeEqual` and `/api/pci/proxy-charge`, outbound TCP `:9100`/GMP-3 socket dispatch + Turnstile/ANPR routes, and SQL-backed Elektra cutover CLI. |

---

## 4. Canonical Identifier Cross-Reference Cheatsheet (100% Verified Against `schema.prisma` & Source Code)

### 4.1 Canonical `public.*` SQL Table Names & Exact Line Numbers in `packages/db/prisma/schema.prisma`
| Domain Entity | FORBIDDEN / Hallucinated Name (NEVER USE) | EXACT Verified Model & Table Name in `packages/db/prisma/schema.prisma` | Exact `schema.prisma` Line # |
| :--- | :--- | :--- | :---: |
| Tenant / Campus | `public.tenant` | **`public.resort_tenant_campus`** | `Line 25` |
| Legal Entity Seller VKN | `public.legal_entity_seller_vkn` / `public.legal_entity` | **`public.legal_entity_vkn`** | `Line 194` |
| Profit Center / Facility | `licensed_health_facility` / `public.pos_outlet` | **`public.profit_center_facility`** | `Line 255` |
| Staff IAM User | `public.iam_user` | **`public.iam_staff_user`** | `Line 344` |
| Master Reason Code | `ReasonCodeCatalogue` | **`public.master_reason_code`** | `Line 421` |
| KVKK Subject Encryption Keys | `SubjectPiiKeyVault` (RAM) | **`public.subject_encryption_keys`** | `Line 436` |
| Metric Definition | `MetricCatalog` | **`public.metric_definition`** | `Line 563` |
| AI Action Proposal | `AiProposal` | **`public.ai_action_proposal`** | `Line 609` |
| Building Block | `public.building_block_master` | **`public.campus_building_block`** | `Line 805` |
| Room Category / Type | `public.room_category_master` / `public.room_type` | **`public.unit_category`** | `Line 827` |
| Physical Room Unit | `public.physical_room_unit` | **`public.physical_unit`** | `Line 856` |
| Lock-Off DAG Edge | `LockOffEdge` | **`public.lock_off_dag_edge`** | `Line 901` |
| Unit Inventory Day Lock | `RoomDayLock` | **`public.unit_inventory_day_lock`** | `Line 916` |
| Package Wrapper | `inclusive_package_master` | **`public.package_wrapper`** | `Line 952` |
| Cancellation / Deposit Policy | `cancellation_no_show_policy` | **`public.cancellation_deposit_policy`** | `Line 994` |
| Rate Plan | `public.rate_plan_master` / `public.rate_plan` | **`public.rms_rate_plan`** | `Line 1013` |
| Channel Manager Connection | `distribution_channel_master` | **`public.channel_manager_connection`** | `Line 1091` |
| RMS Pace Forecast Snapshot | `PaceForecast` | **`public.rms_pace_forecast_snapshot`** | `Line 1137` |
| Golden Guest Profile | `public.guest_golden_profile` | **`public.golden_profile`** | `Line 1154` |
| Household Guardian Link | `GuardianLink` | **`public.household_guardian_link`** | `Line 1239` |
| B2B Agency Cari Account | `agency_operator_cari_account` | **`public.b2b_cari_account`** | `Line 1272` |
| B2B Tour Operator Contract | `b2b_allotment_contract` | **`public.b2b_tour_operator_contract`** | `Line 1304` |
| B2B Contract SPO Offer | `eb_and_spo_campaign_rule` | **`public.b2b_contract_spo_offer`** | `Line 1353` |
| Group Block Master | `mice_group_master` | **`public.group_block_master`** | `Line 1456` |
| MICE Function Space | `banquet_function_space` | **`public.mice_function_space`** | `Line 1481` |
| Banquet Event Order (BEO) | `banquet_beo` | **`public.banquet_event_order_beo`** | `Line 1517` |
| Reservation Master | `public.reservation` | **`public.reservation_master`** | `Line 1565` |
| Reservation Stay Occupant | `public.stay_occupant` | **`public.reservation_stay_occupant`** | `Line 1620` |
| Folio Window | `public.folio` | **`public.folio_window`** | `Line 1715` |
| Folio Routing Rule | `FolioRouting` | **`public.folio_routing_rule`** | `Line 1750` |
| Folio Ledger Entry | `public.folio_routing_transaction` | **`public.folio_ledger_entry`** | `Line 1774` |
| Night Audit Run Log | `public.night_audit_runs` | **`public.night_audit_run_log`** | `Line 1866` |
| E-Document Invoice (GİB UBL) | `public.gib_ubl_invoice` | **`public.e_document_invoice`** | `Line 2045` |
| City Ledger AR Settlement | `public.city_ledger_ar_invoice` | **`public.city_ledger_ar_settlement`** | `Line 2076` |
| Transactional Outbox | `public.outbox_event` | **`public.integration_transactional_outbox`** | `Line 2167` |
| Timeshare OPC Lead Tour | `OpcTour` | **`public.ts_opc_lead_tour`** | `Line 2231` |
| Timeshare Deed Contract | `public.ts_deed_contract` | **`public.timeshare_deed_contract`** | `Line 2275` |
| Promissory Note (Senet) | `public.ts_promissory_note_senet` | **`public.promissory_senet_note`** | `Line 2345` |
| HOA Aidat Installment Accrual | `public.ts_annual_dues_aidat` | **`public.hoa_aidat_installment_accrual`** | `Line 2458` |
| HOA General Assembly Vote | `AssemblyBallot` | **`public.hoa_assembly_resolution_vote`** | `Line 2552` |
| WMS Depot Location | `wms_storage_depot` | **`public.wms_depot_location`** | `Line 2575` |
| WMS SKU Master | `wms_stock_item_sku` | **`public.wms_sku_master`** | `Line 2595` |
| WMS Depot Physical Lot | `public.wms_stock_lot` | **`public.wms_depot_physical_lot`** | `Line 2624` |
| Culinary Recipe BOM Header | `culinary_standard_recipe` | **`public.culinary_recipe_bom_header`** | `Line 2650` |
| HACCP Witness Sample 72h | `haccp_witness_sample_jar` | **`public.haccp_witness_sample_72h`** | `Line 2712` |
| POS Menu PLU Item | `public.pos_menu_item` | **`public.pos_menu_plu_item`** | `Line 2731` |
| POS Check Header | `public.pos_check` | **`public.pos_check_header`** | `Line 2808` |
| POS Check Line | `public.pos_check_line_item` | **`public.pos_check_line`** | `Line 2846` |
| POS KDS Ticket State | `public.kds_ticket` | **`public.pos_kds_ticket_state`** | `Line 2879` |
| WMS Purchase Order | `procurement_purchase_order` | **`public.wms_purchase_order`** | `Line 2987` |
| WMS Stock Movement Ledger | `wms_stock_ledger_entry` | **`public.wms_stock_movement_ledger`** | `Line 3052` |
| Spa Cabin Resource | `spa_treatment_cabin_room` | **`public.spa_cabin_resource`** | `Line 3104` |
| Spa Service Menu Item | `spa_wellness_service_catalog` | **`public.spa_service_menu_item`** | `Line 3128` |
| Spa Appointment Booking | `public.spa_appointment_slot` | **`public.spa_appointment_booking`** | `Line 3188` |
| FTR Clinical Cure Session | `public.med_therapy_session` | **`public.ftr_clinical_cure_session`** | `Line 3341` |
| Health Tourism 13/l Dossier | `public.ftr_clinical_dossier` | **`public.health_tourism_exemption_dossier`** | `Line 3363` |
| Kids Club Custody Session | `KidsClubLog` | **`public.kids_club_custody_session`** | `Line 3410` |
| Housekeeping Cleaning Task | `public.hk_clean_task` | **`public.hk_room_cleaning_task`** | `Line 3476` |
| CMMS Engineering Work Order | `public.cmms_work_order` / `public.eng_work_order` | **`public.cmms_engineering_work_order`** | `Line 3553` |
| Engineering Legionella & Energy | `public.cmms_preventive_maintenance_plan` | **`public.engineering_legionella_and_energy_log`** | `Line 3581` |
| Stored Value / Comp Voucher | `service_recovery_comp_voucher` | **`public.gift_card_stored_value_voucher`** | `Line 3728` |
| HR Shift Roster Assignment | `public.hr_shift` | **`public.hr_shift_roster_assignment`** | `Line 3804` |

### 4.2 Canonical Staff Directory `ACTOR-*` IDs (`packages/kernel/src/policy/staff-auth-verifier.ts:183–412`)
- **NEVER use `USR-*` IDs** (none exist in `CANONICAL_STAFF_DIRECTORY`). Always use:
  - **`'ACTOR-GM-PORTAL-01'`**: `roleCode: 'GENERAL_MANAGER'`, primary PIN `'1234'`, `maxApprovalLimitTry: 5_000_000`
  - **`'ACTOR-FO-CASHIER-01'`**: `roleCode: 'D05_FRONT_OFFICE_CASHIER'`, primary PIN `'1234'`, `maxApprovalLimitTry: 50_000`
  - **`'ACTOR-FIN-CONTROLLER-01'`**: `roleCode: 'D16_FINANCE_CONTROLLER'`, primary PIN `'4829'`, `maxApprovalLimitTry: 1_000_000`
  - **`'ACTOR-WAIT-104'`**: `roleCode: 'D09_POS_WAITER'`, primary PIN `'4829'` (`maxApprovalLimitTry: 2_500`)
  - **`'ACTOR-HK-01'`**: `roleCode: 'D07_HOUSEKEEPING_ATTENDANT'`, primary PIN `'1234'`, `maxApprovalLimitTry: 0`
  - **`'ACTOR-CLIENT-B-HK'`**: `roleCode: 'HK_MAID'`, primary PIN `'9384'`, `maxApprovalLimitTry: 0`

### 4.3 Canonical Function, Router & Daemon Signatures
- **KVKK Crypto-Shredding (`packages/domain/src/identity/golden-profile-engine.ts:265`)**: `executeKvkkCryptoShredding(...)` (and alias `shredGuestPiiEnvelope`).
- **AI Read-Replica SQL Validator (`packages/db/src/read-replica.ts:64`)**: `validateAiCopilotQuery(sql)` (and alias `assertReadOnlyReplicaQuery`).
- **Integer-Kuruş Allocation (`packages/kernel/src/numbers/money.ts:141`)**: `allocateKurusWaterfall(total, weights)` (plus `Money.prototype.allocate(weights)`).
- **Completed-Month Child Pricing (`packages/domain/src/pricing/completed-month-pricing-engine.ts:129, 174`)**: `resolveChildAgeTier(...)`, `computeStayChildPricing(...)`, `calculateCompletedMonthNightPrice(...)`, and `calculateMultiNightResortContractStayQuote(...)`.
- **5D Thermal Spa Router Key (`apps/edge-api-server/src/routers/domain-router-handlers.ts:112, 1883`)**: `spaFiveDGrid.bookFiveDimensionalSpaSlot` (plus alias `thermalSpa5d`).
- **Staff Mobile PWA Controllers (`apps/staff-mobile-pwa/src/index.ts`)**: `HousekeepingMaidTaskController`, `BellboyLuggageAndBuggyController`, `CmmsAndLegionellaFieldController`, `OfflinePwaMutationOutbox`, `EmergencyMusterRollCallController`.
- **Edge LAN Hardware Daemon (`apps/edge-lan-hardware-service/src/index.ts:1035–1052`)**: `startEdgeLanHardwareDaemon({ host, httpPort, tcpPrinterPort })` returning `{ httpPort, tcpPort, stop() }`.
- **Workstation USB Bridge Daemon (`apps/station-usb-bridge/src/index.ts:175, 577, 717–725`)**: `startStationUsbBridgeDaemon({ host, port })` returning `{ port, wsUrl, stop() }`; keycard payload type `KaleKeycardPayload`; MRZ parser `MrzDocumentParser.parseMrz(lines)`.
- **PCI Tokenization Vault Daemon (`apps/pci-tokenization-vault/src/index.ts:497–510`)**: `startPciTokenizationVaultDaemon({ host, port })` returning `{ port, close() }`.

---

## 5. Strict 6-Phase Dependency-Ordered Remediation Sequence

```mermaid
flowchart TD
  P0["Phase 0: Repository Port Interfaces in @panoptesh/domain"] --> P1A["Phase 1A: Layer 1 — Domain Math, Financial Kernel & Statutory Engines"]
  P0 --> P1B["Phase 1B: Layer 2 — 153-Table Prisma Schema, 406+ SQL FKs, Views, GiST & RLS"]
  P1A --> P2["Phase 2: Layer 3 — pg.Pool Relational Persistence, Unified State & Offline/GodView DB"]
  P1B --> P2
  P2 --> P3["Phase 3: Layer 9 — PostgreSQL IAM, Signed Sessions, Positive 20-Dept Allowlist & Maker-Checker"]
  P3 --> P4A["Phase 4A: Layer 4 — Front-Office Core Workstations (PMS-01, PMS-03, PMS-05, PMS-10)"]
  P3 --> P4B["Phase 4B: Layer 5 — The 192 Department Screens, jsx-runtime HTML5 & Live M01-M20 SQL"]
  P3 --> P4C["Phase 4C: Layer 6 — Sister Apps: POS/KDS (:4101), Staff PWA (:4102), SuperApp (:4103)"]
  P2 --> P5A["Phase 5A: Layer 7 — External Statutory (e-Fatura/KBS/TSA), Logo REST & OTA Wire Connectors"]
  P2 --> P5B["Phase 5B: Layer 8 — Hardware Daemons (:4320/:4330), PCI Vault (:4310) & Elektra Cutover CLI"]
  P4A --> P6["Phase 6: 40-Scenario (20 Depts x Primary + Alternate) Real Chromium DOM & PostgreSQL E2E Suite"]
  P4B --> P6
  P4C --> P6
  P5A --> P6
  P5B --> P6
```

### Global Definition of Done (Enforced at Every Phase Gate)
1. `pnpm typecheck` passes across all workspace packages (`0` TypeScript errors).
2. `pnpm test` passes all unit, architectural (`tests/arch/arch.test.ts`), and integration tests.
3. PostgreSQL verification queries confirm:
   - `>= 406` active `FOREIGN KEY` constraints (`contype = 'f'`) in `pg_constraint`,
   - `31` real `ai_ro_*` SQL views in `pg_views` (`AI_RO_VIEW_NAMES.length === 31` with zero `Proxy`),
   - `0` references to `loopbackFetchImpl`, `EXCEPTION WHEN OTHERS` in canonical table writes, or Selector #12 fake toasts.
4. Full 4-App + 3-Daemon Chromium Playwright E2E cluster suite passes against live PostgreSQL.
