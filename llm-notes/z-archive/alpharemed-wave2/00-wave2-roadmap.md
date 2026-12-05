# Panoptes Resort OS — Wave-2 Remediation Master Roadmap (Post-Re-Audit)

**Source Audit:** [real-world-competitor-readiness-audit-2.md](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/real-world-competitor-readiness-audit-2.md) (`HEAD: dcc98e0`, Score: **41% — DO NOT CUT OVER YET**)  
**Companion Pack:** `llm-notes/z-archive/alpharemed/` (Wave-1 Sprints 01–10, preserved untouched)  
**Target:** Close **100%** of the 9 P0 blockers, 5 P1 shift-pain bugs, and 3 P2 tooling/parity defects identified in the Neon High post-remediation re-audit, achieving `72/72` on `verify-zero-fallback-gates.mjs`, `8/8` on `verify-cutover-readiness-gate.mjs`, and zero RAM split-brain across `:4100`–`:4103`.

---

## Execution Order & Dependencies

| Order | Sprint File | Scope | Closes Re-Audit Findings |
| :---: | :--- | :--- | :--- |
| **1** | `wave2-sprint-01-kill-ram-gateway-and-snapshot-clobber.md` | Rewire `:4100` UI (`PMS-01`/`05`/`10`, Look-to-Book, Group Rooming) from `/api/pms/*` RAM Gateway to `/api/core-pms/*` PG; kill `P2.3` gate failure; stop snapshot PG clobber; fix embedded `/express-checkout` & Look-to-Book `boardBasis`/child math. | P0-1, P0-2, P0-7, P0-8; P1-9, P1-14 |
| **2** | `wave2-sprint-02-workbenches-accounting-and-w1-w8-routing.md` | Fix `FIN-02`/`WMS-02`/`TS-05` workbenches + `TS-05` SQL columns & clawback; fix Night Audit date filter + W1–W8 routing, POS routing, `generateBatchAgencyInvoice` per-window tracking, `transferFolioEntryToWindow` GL, and `PMSScreens` W1–W8 UI. | P0-5; P1-4; P2-15, P2-16 |
| **3** | `wave2-sprint-03-superapp-payments-checkout-and-timeshare.md` | Close `:4103` `EFT_IBAN_REF` free-stay fraud hole; scope Express Checkout to guest-payable windows + emit `e_document_invoice` & `cashier_shift_session`; enforce `businessDate >= arrivalDate` on mobile check-in; fix `aidat-mahsup` + `assembly-vote` `proxy_holder_profile_id` + Owner Portal UI. | P0-3, P0-4; P1-3 |
| **4** | `wave2-sprint-04-pos-ui-vat-and-hk-cmms-integrity.md` | Fix `:4101` sub-check item-weighted KDV (1%/10%/20%) & remove `'1400.00'` split fallback; fix `PosAndKdsScreens.tsx` voided lines, ungrouped modifiers/allergies/seats/lineIds, and floor transfer/merge JS; fix `:4102` `toShortUnitNumberKey` phantom units & `OOO_BLOCKING` `physical_unit` update. | P0-6; P1-1, P1-2 |
| **5** | `wave2-sprint-05-spa-trt-timezone-ota-and-edge-routers.md` | Fix Spa `Europe/Istanbul` (`UTC+3`) roster comparison; remove shadowed legacy `/api/ota/webhook/reservation-ingest`; replace remaining Edge RAM stubs (`ftrClinic13l`, `aileBanyosuTurnaround`, `queueRoom`, `rmsRateGrid`, `b2bTourOperator`, `logoAndGibOutbox`). | P1-5; P2-2, P2-18 |
| **6** | `wave2-sprint-06-db-rebuild-elektra-cli-and-live-gates.md` | Sync `scripts/rebuild-test-db.mjs` with `packages/db/sql/002..022`; fix `tools/elektra-cutover-cli/src/index.ts` `--verify-*` flag forwarding; run full live `72/72` zero-fallback gate + `8/8` cutover gate + live HTTP shift smoke across `:4100`–`:4103`. | P0-9; P2-1 |

---

## Global Wave-2 Engineering Rules
1. **Zero RAM Fallbacks / Zero Hardcodes**: Never route live operational mutations through `TenantLiveRouterState` RAM when a PostgreSQL repository exists.
2. **Real HTTP + UI Payload Parity**: Every sprint must test the **actual HTTP endpoint & form/JSON payload shape** sent by the UI, not just internal repository methods.
3. **Zero-Mock PostgreSQL 17.11**: Every test runs against `DATABASE_URL="postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test"`.
4. **Package Manager**: Always use `pnpm` (never `npm`/`npx`/`yarn`).
5. **Sequential Verification & Commit**: Coordinator verifies tests, builds, and gates after each sprint and commits with detailed notes before launching the next sprint.
6. **Scope Boundary Note (`P2-15` Secondary Catalog Screens)**: Upgrading the remaining ~120 secondary configuration/catalog `LivePgDomainTable` screens (`PMS-12*`, `PMS-14*`, `SPA-*`, `MED-*`, `FIN-04/12/13/15`, `TS-01..14`) into custom non-CRUD workbenches is intentionally deferred to a post-Wave-2 UX polish phase; Wave-2 focuses 100% on eliminating every Day-1 operational blocker, financial/compliance hole, and RAM split-brain across all 4 live apps.
