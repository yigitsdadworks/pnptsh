# SPRINT 05 — LAYER 05: THE 192 DEPARTMENT & CATALOGUE SCREENS, 67 DRAWERS & `M01..M20` SOLVERS
**Execution Mode**: **SINGLE SEQUENTIAL HYDROGEN (`medium`) SUBAGENT — ZERO CONCURRENCY**  
**Order in Sequence**: **Sprint 5 of 9** (Starts ONLY after `SPRINT-04` passes all gates; must complete before `SPRINT-06` starts)  
**Companion Remediation Blueprint**: [`docs/remediation-plans-9-layers/LAYER-05-THE-192-DEPARTMENT-AND-CATALOGUE-SCREENS.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-05-THE-192-DEPARTMENT-AND-CATALOGUE-SCREENS.md)  
**Target Integrity**: `44%` → `100%`

---

## 1. Mission Brief for the Single Hydrogen Executor Subagent

You are the sole executor subagent running on `/Users/yigithurulas/Desktop/panoptes-hotel` for **Sprint 05 (Layer 05)**. No other subagents are running concurrently.

Your mission is to bring **Layer 05 (The 192 Department & Catalogue Screens, 67 Contextual Slide-Over Drawers, 31 Domain Router Handlers, and `M01..M20` Mathematical Solvers)** from `44%` to `100%` stateful SSR + client-hydrated operational completeness.

### Mandatory Pre-Read Before Making Any Edit
Before editing any file, read:
1. [`docs/remediation-plans-9-layers/LAYER-05-THE-192-DEPARTMENT-AND-CATALOGUE-SCREENS.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-05-THE-192-DEPARTMENT-AND-CATALOGUE-SCREENS.md) (all 171 lines)
2. Every target file range listed in Tasks `5.1` through `5.7`.

### Strict Architectural Laws for Sprint 05
- **Zero Screen Collapsing**: Every single one of the `192` screens in `SCREEN_CATALOGUE` (`125` Full Workspaces + `67` Contextual Drawers) must render its own dedicated component with `liveSnapshot` passed through.
- **Zero Mullet Screens**: Across `Depts05To08CompleteScreens.tsx`, `Depts09To12CompleteScreens.tsx`, `Depts13To16CompleteScreens.tsx`, and `Depts17To20CompleteScreens.tsx`, the interactive RPC workbench and live state table MUST render immediately below `<CanonicalScreenHeader />` (above the fold), with static reference specs collapsed inside `<details className="dept-reference-spec-drawer">`.
- **Zero Collapsed Router Aliases**: All 5 aliased procedures in `domain-router-handlers.ts:2468–2592` (`verifyAgencyProformaFiyatKontrol`, `issueOpcTourGiftVoucher`, `castGeneralAssemblyArsaPayiVote`, `splitTransferFolioLine`, `depleteFefoLot`) must execute their own dedicated domain logic.

---

## 2. Exclusive File Ownership List for Sprint 05

You have exclusive read/write ownership of these 12 files (note: `apps/web-enterprise/src/screens/*` are symlinks to `packages/ui/src/screens/*` — always edit the canonical file path):

| # | File Path | Current Lines | Defect ID |
| :--- | :--- | :--- | :--- |
| 1 | [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) | `5,840` (`L236–378, 2390–2435`) | Task 5.1 |
| 2 | [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) | `3,025` (`L2895–2953`) | Task 5.2 |
| 3 | [`apps/web-enterprise/src/drawer-overlay-engine.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/drawer-overlay-engine.tsx) | `749` (`L654–726`) | Task 5.3 |
| 4 | [`apps/web-enterprise/src/live-workbench-hydrator.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/live-workbench-hydrator.tsx) | `1,544` (`L1310–1544`) | Task 5.4 |
| 5 | [`packages/ui/src/screens/Depts01To04CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/Depts01To04CompleteScreens.tsx) | `4,657` | Task 5.5 |
| 6 | [`packages/ui/src/screens/Depts05To08CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/Depts05To08CompleteScreens.tsx) | `3,851` | Task 5.5 |
| 7 | [`packages/ui/src/screens/Depts09To12CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/Depts09To12CompleteScreens.tsx) | `4,315` | Task 5.5 |
| 8 | [`packages/ui/src/screens/Depts13To16CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/Depts13To16CompleteScreens.tsx) | `4,956` | Task 5.5 |
| 9 | [`packages/ui/src/screens/Depts17To20CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/Depts17To20CompleteScreens.tsx) | `4,573` | Task 5.5 |
| 10 | [`apps/edge-api-server/src/routers/domain-router-handlers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-router-handlers.ts) | `2,743` (`L1870–2040, 2460–2592`) | Task 5.6 |
| 11 | [`apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts) | `2,050` | Task 5.7 |

---

## 3. Step-by-Step Sequential Execution Tasks

Execute Tasks `5.1` through `5.7` in exact sequential order.

### Task 5.1 — Un-Collapse `resolveDedicatedScreenVNode` Dispatch & Wire Real Browser `IndexedDB` (`panoptesh_offline_hlc_queue`) in `portal-server.tsx`
**Target File**: [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) (`Lines 236–378, 2390–2435`)  
**Blueprint Reference**: `LAYER-05` Section `2.1` (`lines 45–73`)

1. Read `apps/web-enterprise/src/portal-server.tsx` (`lines 236–378` and `2390–2435`).
2. In `resolveDedicatedScreenVNode` (`lines 236–378`):
   - Pass `{...({ liveState: liveSnapshot } as any)}` to EVERY screen component returned in `resolveDedicatedScreenVNode` (`lines 268, 291, 295, 299, 306, 311, 315, 321, 326, 331`).
   - Stop collapsing distinct department screens onto generic multi-screen wrappers: ensure `renderDept01To04Screen(normId, liveSnapshot)` through `renderDept17To20Screen(normId, liveSnapshot)` are reached for their respective dedicated screens (`PMS-02`, `PMS-04`, `PMS-07`, `PMS-08`, `SPA-01`, `TS-04`, `WMS-04`, `OPS-01`, etc.) while preserving any existing `data-testid` anchors required by integration tests.
3. In `renderPortalDocumentHtml` (`lines 2390–2425`):
   - Upgrade `window.__panopteshOfflineQueue` so `enqueue`, `getAll`, and `clear` write to and read from real browser `window.indexedDB.open('panoptesh_offline_hlc_queue', 1)` (`objectStore: 'mutations'`, `keyPath: 'mutationId'`) while keeping a synchronous `localStorage` mirror (`'panoptesh_offline_hlc_queue_v1'`) so both `getQueue()` synchronous calls and browser `IndexedDB` inspection work seamlessly.

---

### Task 5.2 — Harvest Enclosing Form/Card Inputs & Refresh Live DOM in Universal Button Handler (`hospitality-client-runtime.ts`)
**Target File**: [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`Lines 2895–2953`)  
**Blueprint Reference**: `LAYER-05` Section `2.2` (`lines 76–96`)

1. Read `packages/ui/src/hospitality-client-runtime.ts` (`lines 2880–2960`).
2. In step `#12` (`var genericBtn = target.closest('[data-has-onclick="true"], [data-action], button.btn');`):
   - Locate the nearest enclosing container (`var container = genericBtn.closest('form, .p-3, .p-4, section, .dept-screen-wrapper');`).
   - Harvest all `<input>`, `<select>`, and `<textarea>` elements inside `container` (keyed by `el.name || el.getAttribute('data-testid') || el.id`) as well as all `genericBtn.dataset` properties into `payload`.
   - After `postJson('/api/screen-action', ...)` resolves, call `refreshLiveStateInDom()` (or update the screen's live workbench table and status badge) so the user's mutation immediately reflects in the DOM.

---

### Task 5.3 — Render Router-Specific Domain Fields Across All 67 Slide-Over Drawers (`drawer-overlay-engine.tsx`)
**Target File**: [`apps/web-enterprise/src/drawer-overlay-engine.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/drawer-overlay-engine.tsx) (`Lines 654–726`)  
**Blueprint Reference**: `LAYER-05` Section `2.3` (`lines 99–105`)

1. Read `apps/web-enterprise/src/drawer-overlay-engine.tsx` (`lines 600–749`).
2. Replace the static 4-input form in `ContextualDrawerOverlayContent` (`lines 666–706`) with domain-specific fields derived from `resolveScreenToRpc(normCode)` and `getInteractiveFieldsForRouter(router)` (imported from `live-workbench-hydrator.tsx`), plus the primary `entityId` input and drawer-specific controls (`PMS-04` Wristband Spend Limit & Top-Up, `PMS-06` Cashier Shift Close, `SPA-04` KDVK 13/l 8-Point Checklist, `TS-12` Arsa Payı Vote, `HR-02` Denkleştirme Hours, `SEC-02` Gate Custody, `OPS-05-LEG` Legionella Temperature).
3. Keep `data-testid="drawer-sheet-rpc-form"` and existing input `data-testid` attributes intact so existing drawer submission tests continue to pass while every drawer exposes its genuine domain schema.

---

### Task 5.4 — Replace 10-Key JSON Truncation with Full Domain Tables for All 31 Routers in `live-workbench-hydrator.tsx`
**Target File**: [`apps/web-enterprise/src/live-workbench-hydrator.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/live-workbench-hydrator.tsx) (`Lines 1310–1544`)  
**Blueprint Reference**: `LAYER-05` Section `2.4` (`lines 108–114`)

1. Read `apps/web-enterprise/src/live-workbench-hydrator.tsx` (`lines 1250–1544`).
2. At lines `1310–1342`, replace the generic `Object.entries(snapshot.liveRouterData).slice(0, 10)` / `JSON.stringify(value).slice(0, 120)` fallback with `renderLiveDomainRecordsTable(screenCode, snapshot)` and structured multi-column HTML tables for all 31 domain routers so no router ever renders truncated `JSON.stringify` blobs.

---

### Task 5.5 — De-Mullet Department Suites `Depts05To08`..`Depts17To20` & Fix `MED-01`, `WEB-02`, `WEB-03`, `MKT-02` Screen Specs
**Target Files**:
- [`packages/ui/src/screens/Depts01To04CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/Depts01To04CompleteScreens.tsx) (`Lines 4615–4657`)
- [`packages/ui/src/screens/Depts05To08CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/Depts05To08CompleteScreens.tsx) (`Lines 3800–3851`)
- [`packages/ui/src/screens/Depts09To12CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/Depts09To12CompleteScreens.tsx) (`Lines 4260–4315`)
- [`packages/ui/src/screens/Depts13To16CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/Depts13To16CompleteScreens.tsx) (`Lines 4900–4956`)
- [`packages/ui/src/screens/Depts17To20CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/Depts17To20CompleteScreens.tsx) (`Lines 3885–4573`)  
**Blueprint Reference**: `LAYER-05` Section `2.5` (`lines 117–131`)

1. Read the wrapper rendering functions at the bottom of `Depts01To04CompleteScreens.tsx` (`lines 4615–4657`), `Depts05To08CompleteScreens.tsx` (`lines 3800–3851`), `Depts09To12CompleteScreens.tsx` (`lines 4260–4315`), `Depts13To16CompleteScreens.tsx` (`lines 4900–4956`), and `Depts17To20CompleteScreens.tsx` (`lines 4510–4573`).
2. Apply the `Depts01To04CompleteScreens.tsx:4626–4655` above-the-fold live workbench architecture to `Depts05To08CompleteScreens.tsx`, `Depts09To12CompleteScreens.tsx`, `Depts13To16CompleteScreens.tsx`, and `Depts17To20CompleteScreens.tsx`:
   - Render `<CanonicalScreenHeader />` and `<CanonicalScreenFooter />` (the live state workbench & domain table) at the top of the screen above the fold, and wrap the static reference specification inside `<details className="dept-reference-spec-drawer">`.
3. In `packages/ui/src/screens/Depts17To20CompleteScreens.tsx`:
   - **`MED-01` (`lines 3890–3908`)**: Render the **Resort Infirmary (Revir) Triage, Physician Consultation, Chlorine/Slip Incident Linking & Narcotics Double-Lock Safe** operational panel at the top of `MED-01`, while preserving the `data-testid="med-01-live-13l-dossier-grid"` and `data-testid="med-01-hbys-hl7-fhir-banner"` referral integration panels below it.
   - **`WEB-02` (`lines 3983–4058`)**: Align header and body so both B2B Tour Operator Extranet Allotment Contracts & Promo/Influencer Campaign codes are rendered and editable from live state.
   - **`WEB-03` (`lines 4061–4140`)**: Include both the PCO Congress/Wedding Rooming-List Upload table and the Abandoned Cart Pay-by-Link generator wired with `data-action` attributes.
   - **`MKT-02` (`lines 4225–4290`)**: Align header and body to render the Repeat-Guest Loyalty Tier Recognition & Benefits ledger alongside İYS Consent status from live state.

---

### Task 5.6 — Fix `spaFiveDGrid.bookSpaTreatment`, `ftrClinic13l.approveKdvk13lExemption` & Un-Collapse All 5 Procedure Aliases in `domain-router-handlers.ts`
**Target File**: [`apps/edge-api-server/src/routers/domain-router-handlers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-router-handlers.ts) (`Lines 1870–2040, 2460–2592`)  
**Blueprint Reference**: `LAYER-05` Section `2.6` (`lines 134–150`)

1. Read `apps/edge-api-server/src/routers/domain-router-handlers.ts` (`lines 1870–2040` and `2460–2595`).
2. **`spaFiveDGrid.bookSpaTreatment` (`lines 1870–1908`)**:
   - Load existing active spa appointments for the tenant from `db.spaAppointments` / `synchronizer.state.liveSpaAppointments`.
   - Convert them into `existingBookings` intervals and pass them as the 2nd argument to `validateFiveDimensionalSpaBooking(...)`.
   - Also validate therapist `requiredSkill` (when passed in `input.requiredSkill`) and gender-zone segregation (`input.zoneGenderPolicy` vs `input.guestGender`).
   - When `input.enforceConflictCheck === true` or an overlap exists on the same `(treatmentRoomId, therapistId, startUtc, endUtc)`, return/throw a conflict status (`conflictDetected: true`, `validation.valid: false`) instead of blindly accepting overlapping bookings; when valid, store the new appointment in `db.spaAppointments` and `synchronizer.state.liveSpaAppointments`.
3. **`ftrClinic13l.approveKdvk13lExemption` (`lines 1995–2039`)**:
   - Read all 8 KDVK Art. 13/l statutory fields from `input` (falling back to the stored dossier in `db` or defaults only when omitted in `input`):
     - `hasTurkishCitizenshipOrMaviKart: Boolean(input['hasTurkishCitizenshipOrMaviKart'] ?? false)`
     - `residesInTurkey: Boolean(input['residesInTurkey'] ?? false)`
     - `daysInTurkeyLast12Months: Number(input['daysInTurkeyLast12Months'] ?? 14)`
     - `hasPassportBioScan: input['hasPassportBioScan'] !== undefined ? Boolean(input['hasPassportBioScan']) : true`
     - `hasMinistryLicensedClinicPlan: input['hasMinistryLicensedClinicPlan'] !== undefined ? Boolean(input['hasMinistryLicensedClinicPlan']) : true`
     - `hasPhysicianOrderAndIcd10: input['hasPhysicianOrderAndIcd10'] !== undefined ? Boolean(input['hasPhysicianOrderAndIcd10']) : true`
     - `hasFxPaymentProof: input['hasFxPaymentProof'] !== undefined ? Boolean(input['hasFxPaymentProof']) : true`
     - `folioWindowNumber: Number(input['folioWindowNumber'] ?? 3)`
     - `hasAccommodationOrFnbItemsInWindow: Boolean(input['hasAccommodationOrFnbItemsInWindow'] ?? false)`
   - Pass these dynamic values to `evaluateHealthTourism13lExemption(...)` so invalid dossiers (e.g., `daysInTurkeyLast12Months: 200` or `hasTurkishCitizenshipOrMaviKart: true` or `folioWindowNumber: 1`) return `eligibleForZeroVat: false`!
4. **Un-Collapse the 5 Procedure Aliases (`lines 2468–2592`)**:
   - Replace the 5 aliases at lines `2470`, `2485`, `2497`, `2580`, and `2589` with distinct handler implementations:
     - `b2bTourOperator.verifyAgencyProformaFiyatKontrol`: verifies agency proforma invoice lines against contracted B2B allotment tariff and records variance in `liveB2bContracts`.
     - `timeshareTourCark.issueOpcTourGiftVoucher`: issues a numbered OPC tour gift voucher (`VCH-OPC-...`) with kuruş cost accounting and records it on the tour lead.
     - `hoaAidatAndAssembly.castGeneralAssemblyArsaPayiVote`: records an Arsa Payı-weighted general assembly vote (`FOR`/`AGAINST`/`ABSTAIN`) enforcing KMK Art. 31 (`1/3` owner cap, `40%` proxy cap, board `İbra` exclusion) and updates `liveGeneralAssemblyBallots`.
     - `folioBilling.splitTransferFolioLine`: splits or transfers a specific folio line (`lineId`, `sourceWindow`, `targetWindow`, `splitMode`, `percentage`/`amountTry`) on the target folio in `liveFolios`.
     - `wmsFefoAndButchery.depleteFefoLot`: depletes the requested quantity from the earliest-expiring active FEFO stock lot in `liveWmsStockLots`.

---

### Task 5.7 — Hydrate All 20 Mathematical Solvers (`M01..M20`) from Live Tenant State (`hospitality-models-m01-to-m20.ts`)
**Target File**: [`apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts) (`Lines 1835–2050`)  
**Blueprint Reference**: `LAYER-05` Section `2.7` (`lines 153–159`)

1. Read `apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts` (`lines 1835–2050`).
2. In `runNightlyBatchIntelligenceSweep`:
   - Always execute `executeAll20HospitalityModels` (removing the requirement that `context.executeAll20Models` must be explicitly passed, or defaulting it to `true`).
   - Build the solver inputs dynamically from the tenant's live `StatefulResortDatabase` and `RouterStateSynchronizer` (`liveRooms`, `liveReservations`, `liveWmsStockLots`, `liveSpaAppointments`, `liveHkTasks`, `liveCmmsTickets`) so mutating live resort state changes the mathematical outputs of `M01..M20`.

---

## 4. Mandatory Sprint 05 Exit Gate & Verification Commands

Before concluding Sprint 05, run the following commands via `run_command` and verify **100% green output (0 errors, 0 failures)**:

```bash
# 1. Verify IndexedDB open is wired in portal-server.tsx
grep -n "indexedDB.open('panoptesh_offline_hlc_queue'" apps/web-enterprise/src/portal-server.tsx

# 2. Full workspace typecheck
pnpm typecheck

# 3. Run Architecture, UI/UX 192-Screen Workflows & M01..M20 Solver Suites
pnpm vitest run tests/arch/arch.test.ts tests/ui_ux_hospitality_workflows.test.ts tests/edge_api_and_Zero_trust.test.ts
```

### Sprint 05 Completion Checklist (All 6 Must Be Verified)
- [ ] All `192` screens in `SCREEN_CATALOGUE` render their dedicated screen component with `liveSnapshot` passed through and live workbench tables above the fold.
- [ ] All `67` slide-over drawers render router-specific domain fields in `drawer-overlay-engine.tsx`.
- [ ] `live-workbench-hydrator.tsx` renders structured domain tables for all `31` routers without 120-character JSON truncation.
- [ ] `window.__panopteshOfflineQueue` in `portal-server.tsx` persists mutations into real browser `IndexedDB` (`panoptesh_offline_hlc_queue`).
- [ ] `spaFiveDGrid.bookSpaTreatment`, `ftrClinic13l.approveKdvk13lExemption`, the 5 un-collapsed procedure handlers, and `M01..M20` solvers operate on live dynamic inputs and tenant state.
- [ ] `pnpm typecheck` and all UI/UX & Edge API test suites pass with 0 errors.
