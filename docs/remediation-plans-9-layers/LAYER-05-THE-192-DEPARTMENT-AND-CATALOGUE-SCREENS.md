# LAYER 05: THE 192 DEPARTMENT & CATALOGUE SCREENS — ZERO-CONTEXT REMEDIATION BLUEPRINT

> **Carbon Blind Audit Score:** `18% Complete / 82% Missing or Stubbed`  
> **Target Completion:** `100% Stateful SSR + Client-Hydrated Department Workstations Across All 192 Canonical Screens, 20 Departments, 67 Slide-Over Drawers, and 32 Report Families`  
> **Primary Files Modified:**
> - [`packages/ui/src/jsx-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/jsx-runtime.ts) (`359 lines`)
> - [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`3,025 lines`)
> - [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) (`5,634 lines`)
> - [`apps/web-enterprise/src/live-workbench-hydrator.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/live-workbench-hydrator.tsx) (`1,544 lines`)
> - [`apps/web-enterprise/src/drawer-overlay-engine.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/drawer-overlay-engine.tsx) (`749 lines`)
> - [`apps/web-enterprise/src/screens/Depts01To04CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/Depts01To04CompleteScreens.tsx) (`4,657 lines`)
> - [`apps/web-enterprise/src/screens/Depts05To08CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/Depts05To08CompleteScreens.tsx) (`3,851 lines`)
> - [`apps/web-enterprise/src/screens/Depts09To12CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/Depts09To12CompleteScreens.tsx) (`4,315 lines`)
> - [`apps/web-enterprise/src/screens/Depts13To16CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/Depts13To16CompleteScreens.tsx) (`4,956 lines`)
> - [`apps/web-enterprise/src/screens/Depts17To20CompleteScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/Depts17To20CompleteScreens.tsx) (`4,573 lines`)
> - [`apps/web-enterprise/src/screens/ExecutiveAndDeptScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/ExecutiveAndDeptScreens.tsx) (`712 lines`)
> - [`apps/web-enterprise/src/screens/FinanceAndStatutoryScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/FinanceAndStatutoryScreens.tsx) (`1,543 lines`)
> - [`apps/web-enterprise/src/screens/CommercialAndCrmScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/CommercialAndCrmScreens.tsx) (`1,727 lines`)
> - [`apps/web-enterprise/src/screens/MedicalAndRecreationScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/MedicalAndRecreationScreens.tsx) (`2,321 lines`)
> - [`apps/web-enterprise/src/screens/EngineeringSecurityAndGovernanceScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/EngineeringSecurityAndGovernanceScreens.tsx) (`2,539 lines`)
> - [`apps/edge-api-server/src/routers/domain-router-handlers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-router-handlers.ts) (`2,743 lines`)
> - [`apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts) (`2,050 lines`)

---

## 1. Executive Summary of Layer 05 Flaws

Layer 05 encompasses all **192 canonical screens** (`125` Full Workspaces + `67` Contextual Slide-Over Drawers across Departments `01..20`) plus the **32 report family screens (`RPT-01`..`RPT-32`)**. Direct source inspection of the SSR JSX renderer, the portal screen dispatcher, the 5 department screen suites, the drawer overlay engine, and the 31 domain router handlers revealed **11 systemic architectural flaws**:

1. **Custom SSR `renderToHtml` Strips Event Closures Into Generic `[data-has-onclick="true"]`:** [`packages/ui/src/jsx-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/jsx-runtime.ts#L182-L196) strips every `onClick`, `onChange`, `onSubmit`, `onKeyDown`, and `onInput` function prop during SSR rendering and emits only `data-has-onclick="true"`. Any button without a dedicated `data-action` or `data-rpc-action="true"` falls through to step `#12` of [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts#L2895-L2924), which posts a generic `{ screenCode, actionType: 'MUTATION', payload: { buttonAction: label } }` payload without reading adjacent `<input>` or `<select>` controls.
2. **Coarse-Grained `resolveDedicatedScreenVNode` Switch Collapses Distinct Screens:** [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx#L237-L356) intercepts `38` screen codes in an early `switch (normId)` **before** reaching `renderDept01To04Screen`..`renderDept17To20Screen` (`lines 367–375`), collapsing `PMS-01`/`PMS-02`, `PMS-03`/`PMS-04`/`PMS-07`/`PMS-08`, `RMS-01`/`RMS-03`/`PMS-11`, `MED-01`..`MED-04`, `REC-01`/`REC-03`/`REC-05`, `ENG-01`/`ENG-05`/`ENG-07`, `OPS-04`/`OPS-06`/`OPS-07`, `SEC-01`/`SEC-04`/`SEC-05`, and `SPA-01`/`TS-04`/`WMS-04`/`OPS-01` onto shared wrapper screens without passing `liveSnapshot` to 9 of those branches!
3. **Top-Heavy "Mullet" Architecture Across the 5 Department Screen Suites:** While `Depts01To04CompleteScreens.tsx` (`lines 4626–4655`) wraps static reference JSX inside `<details class="dept-reference-spec-drawer">`, `Depts05To08CompleteScreens.tsx`, `Depts09To12CompleteScreens.tsx`, `Depts13To16CompleteScreens.tsx`, and `Depts17To20CompleteScreens.tsx` render static hardcoded tables (`Klaus Weber`, `Hans Gruber`, `340,000.00 TRY`, `24,120 Approvals`) in the primary body and relegate live state counts to `CanonicalScreenFooter`.
4. **Identical 4-Field Generic Form Across All 67 Slide-Over Drawers:** [`apps/web-enterprise/src/drawer-overlay-engine.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/drawer-overlay-engine.tsx#L654-L725) renders the exact same 4 inputs (`entityId`, `operationalNote`, `operationalAmount`, `operationalStatus`) for every single one of the `67` drawers instead of drawer-specific domain fields.
5. **10-Key JSON Truncation in `LiveStatefulScreenWorkbench`:** [`apps/web-enterprise/src/live-workbench-hydrator.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/live-workbench-hydrator.tsx#L1311-L1341) renders `Object.entries(snapshot.liveRouterData).slice(0, 10)` with `JSON.stringify(value).slice(0, 120)` for `24` of the `31` domain routers.
6. **Procedure Alias Collisions in `domain-router-handlers.ts`:** [`apps/edge-api-server/src/routers/domain-router-handlers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-router-handlers.ts#L2460-L2592) aliases semantically distinct procedures to the same handler (`verifyAgencyProformaFiyatKontrol -> updateStopSaleRelease` at `L2470`, `issueOpcTourGiftVoucher -> assignTourToCarkRep` at `L2485`, `castGeneralAssemblyArsaPayiVote -> postMonthlyAidatAssessment` at `L2497`, `splitTransferFolioLine -> postFolioCharge` at `L2580`, `depleteFefoLot -> getExpiringLotsReport` at `L2589`).
7. **Hardcoded Inputs Inside Domain Router Handlers (`spaFiveDGrid`, `ftrClinic13l`, `aileBanyosuTurnaround`):** `domain-router-handlers.ts:1874–1893` passes an empty `existingBookings = []` array and a single hardcoded therapist `TH-EMRE` to `validateFiveDimensionalSpaBooking`; `lines 1995–2021` hardcodes all 8 KDVK 13/l flags (`citizenship: 'DEU'`, `daysInTurkeyLast12Months: 14`, `hasFxPaymentProof: true`) in `approveKdvk13lExemption`.
8. **Screen Title & Description Mismatches Against `SCREEN_CATALOGUE`:** In `Depts17To20CompleteScreens.tsx`, `WEB-02` (`line 3988`), `WEB-03` (`line 4067`), `MKT-02` (`line 4230`), and `MED-01` (`lines 3896–3905`, where FTR Balneotherapy is mixed into Dept 19 Resort Infirmary `Revir`) have mismatched titles or domain focus.
9. **LocalStorage Offline Queue Violates IndexedDB Requirement:** [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx#L2390-L2425) declares `dbName: 'panoptesh_offline_hlc_queue', storeName: 'mutations'` on `window.__panopteshOfflineQueue`, but actually uses `localStorage.getItem` / `localStorage.setItem` instead of `window.indexedDB.open('panoptesh_offline_hlc_queue', 1)`.
10. **Mathematical Solvers `M01..M20` Not Wired to Live State:** [`apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts) defaults to hardcoded fallback arrays when `input` is omitted and is only run if `context.executeAll20Models` is explicitly passed (`line 2033`).

---

## 2. File-by-File Defect Inventory, Exact Line Numbers & Drop-In Replacement Code

### 2.1 [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) (`lines 236–378` & `2390–2435`)

- **What is Broken (Verified at `portal-server.tsx:236–378` & `2390–2435`):**
  1. In `resolveDedicatedScreenVNode` (`lines 236–356`):
     - `case 'PMS-04'`, `'PMS-07'`, `'PMS-08'` all return `<ExpressCheckInScreen />` (`lines 243–247`), preventing `Pms04WristbandCashlessDrawer`, `Pms08GroupBlockMasterScreen`, etc. in `Depts01To04CompleteScreens.tsx` and `Depts05To08CompleteScreens.tsx` from ever rendering!
     - `case 'SPA-01'`, `'TS-04'`, `'WMS-04'`, `'OPS-01'` all return the single `<DepartmentHubScreens />` (`lines 334–338`), shadowing the dedicated `Spa01ThermalGanttScreen`, `Ts04CoolingOffTrackerScreen`, `Wms04MultiDepotFefoScreen`, and `Ops01HkDispatchScreen` in `Depts05To08CompleteScreens.tsx`..`Depts13To16CompleteScreens.tsx`!
     - `lines 268, 291, 295, 299, 306, 311, 315, 321, 326, 331` omit `{...({ liveState: liveSnapshot } as any)}` when rendering `TwoTierPolicyGovernanceScreen`, `ChannelAndRmsScreen`, `BanquetAndMiceScreen`, `HrPdksAndKvkkScreen`, `MedicalFtrAndHealthTourismScreen`, `KidsClubAndRecreationScreen`, `RetailAndConcessionLeasingScreen`, `CmmsAndUtilityPlantScreen`, `IndustrialLaundryAndDemirbasScreen`, and `SecurityAnprAndMusterScreen`.
  2. In `renderPortalDocumentHtml` (`lines 2390–2425`), `window.__panopteshOfflineQueue` uses `localStorage` instead of `window.indexedDB`.

- **Exact Replacement Implementation (`portal-server.tsx`):**
  1. In `resolveDedicatedScreenVNode` (`portal-server.tsx:236–378`), keep ONLY the 4 Layer-04 core front-office screens (`PMS-01`, `PMS-03`, `PMS-05`, `PMS-10`), `EXEC-01`/`EXEC-01B`, and `RPT-*` in the top switch, and route all other 186 screens directly through `renderDept01To04Screen`..`renderDept17To20Screen(normId, liveSnapshot)` so every single screen code renders its own dedicated component with `liveSnapshot` passed through! Pass `liveState={liveSnapshot}` to every imported screen component.
  2. Replace the `localStorage` mock in `window.__panopteshOfflineQueue` (`portal-server.tsx:2390–2425`) with a real `window.indexedDB.open('panoptesh_offline_hlc_queue', 1)` implementation backed by an object store `'mutations'` (with automatic `localStorage` mirror fallback for headless environments):
     ```js
     openIdb: function() {
       return new Promise(function(resolve, reject) {
         if (typeof indexedDB === 'undefined') return reject(new Error('NO_IDB'));
         var req = indexedDB.open('panoptesh_offline_hlc_queue', 1);
         req.onupgradeneeded = function(e) {
           var db = e.target.result;
           if (!db.objectStoreNames.contains('mutations')) {
             db.createObjectStore('mutations', { keyPath: 'mutationId' });
           }
         };
         req.onsuccess = function(e) { resolve(e.target.result); };
         req.onerror = function(e) { reject(e.target.error); };
       });
     },
     ```

---

### 2.2 [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`lines 2895–2953`)

- **What is Broken (Verified at `hospitality-client-runtime.ts:2895–2924`):**
  ```js
  // 12. Universal Fallback for any [data-has-onclick="true"], [data-action], or .btn
  var genericBtn = target.closest('[data-has-onclick="true"], [data-action], button.btn');
  if (genericBtn) {
    ...
    postJson('/api/screen-action', {
      screenCode: screenCode,
      actionType: 'MUTATION',
      payload: {
        buttonAction: gds.action || label,
        testId: genericBtn.getAttribute('data-testid') || undefined
      }
    })
  ```
  When an operator fills out inputs inside a card or section on any of the 192 screens (such as `WEB-03` Pay-by-Link Generator at `Depts17To20CompleteScreens.tsx:4103–4117`) and clicks a `<button class="btn btn-primary">` that is not wrapped in `<form data-rpc-form="true">`, `genericBtn` posts ONLY `{ buttonAction, testId }` and discards every `<input>`, `<select>`, and `<textarea>` value in that card!
- **Exact Replacement Implementation (`hospitality-client-runtime.ts:2895–2924`):**
  In step `#12` of `handleInteractiveClick`, harvest all `<input>`, `<select>`, and `<textarea>` values from the nearest enclosing form, card, or section (`genericBtn.closest('form, .p-3, .p-4, section, .dept-screen-wrapper')`) as well as all `data-*` attributes on `genericBtn`, merge them into `payload`, and after `postJson('/api/screen-action', ...)` succeeds, call `refreshLiveStateInDom()` to update the screen's live table rows in-place without requiring a full page reload.

---

### 2.3 [`apps/web-enterprise/src/drawer-overlay-engine.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/drawer-overlay-engine.tsx) (`lines 654–726`)

- **What is Broken (Verified at `drawer-overlay-engine.tsx:654–726`):**
  Every slide-over drawer (`?screen=X&drawer=Y`) renders the identical 4-field form (`entityId`, `operationalNote`, `operationalAmount`, `operationalStatus`).
- **Exact Replacement Implementation (`drawer-overlay-engine.tsx`):**
  Replace the static 4-field block in `ContextualDrawerOverlayContent` (`lines 666–706`) with a router-aware field generator `getDrawerDomainFields(normCode, displayEntity, drawerDef)` that uses `resolveScreenToRpc(normCode)` and `getInteractiveFieldsForRouter(router)` (from `live-workbench-hydrator.tsx:148–518`), augmented with drawer-specific schema fields for high-frequency drawers (`PMS-04` Wristband Top-Up & Limit, `PMS-06` Fiscal Receipt Shift Close, `SPA-04` KDVK 13/l 8-Point Checklist, `TS-12` Arsa Payı Assembly Vote, `HR-02` Denkleştirme Bank, `SEC-02` Gate Custody, `OPS-05-LEG` Legionella Flush).

---

### 2.4 [`apps/web-enterprise/src/live-workbench-hydrator.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/live-workbench-hydrator.tsx) (`lines 1310–1342`)

- **What is Broken (Verified at `live-workbench-hydrator.tsx:1310–1342`):**
  For `24` of the `31` domain routers, `LiveStatefulScreenWorkbench` falls back to `Object.entries(snapshot.liveRouterData).slice(0, 10)` and truncates objects to `JSON.stringify(value).slice(0, 120)`.
- **Exact Replacement Implementation (`live-workbench-hydrator.tsx:1310–1342`):**
  Replace the 120-character truncated key-value table with `renderLiveDomainRecordsTable(screenCode, snapshot)` (`live-workbench-hydrator.tsx:1354–1544`) and dedicated domain table renderers for all `31` routers (`rmsRateGrid`, `b2bTourOperator`, `cityLedgerAr`, `kurFarkiSettlement`, `timeshareTourCark`, `devremulkContractCayma`, `senetVault`, `hoaAidatAndAssembly`, `rentalPoolMahsup`, `wristbandWallet`, `wmsFefoAndButchery`, `blindReceivingThreeWayMatch`, `spaFiveDGrid`, `aileBanyosuTurnaround`, `ftrClinic13l`, `turnstileAndKidsClub`, `hkEffortCredit`, `cmmsAndLegionella`, `securityGateAnprMuster`, `hrDenklestirmeAndSgk`, `execGovernanceMakerChecker`, `step7IntelligenceAndGodView`) with row-level action buttons (`data-action`).

---

### 2.5 De-Mulleting the 5 Department Screen Suites (`Depts01To04` .. `Depts17To20`) & Fixing Screen Spec Mismatches

- **What is Broken (Verified Across `Depts01To04CompleteScreens.tsx`..`Depts17To20CompleteScreens.tsx`):**
  1. In `Depts05To08CompleteScreens.tsx`, `Depts09To12CompleteScreens.tsx`, `Depts13To16CompleteScreens.tsx`, and `Depts17To20CompleteScreens.tsx`, static template tables sit above the fold while live state tables sit in `CanonicalScreenFooter` at the bottom.
  2. In `Depts17To20CompleteScreens.tsx`:
     - `MED-01` (`lines 3890–3908`, Dept 19): Renders `<MedicalFtrAndHealthTourismScreen />` (Dept 12 FTR Balneotherapy & KDVK 13/l Health Tourism) as the primary screen of `MED-01` instead of the **Resort Infirmary (Revir) Triage, Physician First-Aid Consultation, Chlorine/Slip Incident Linking & Narcotics Double-Lock Safe** screen (`SCREEN_CATALOGUE` Dept 19 `MED-01`). (Note: Keep `data-testid="med-01-live-13l-dossier-grid"` and `data-testid="med-01-hbys-hl7-fhir-banner"` accessible for cross-department FTR referral verification while making the Revir Triage & Narcotics Safe ledger first-class and live-state-driven).
     - `WEB-02` (`lines 3983–4058`): Header says `B2B Tour Operator & Travel Agency Extranet Portal (= SLS-03)` while body renders `Promo Code & Influencer Campaign Ledger`. Align both header and live operational table with `SCREEN_CATALOGUE` (`WEB-02`) and wire the interactive form to create/update live promo codes & B2B extranet bookings.
     - `WEB-03` (`lines 4061–4140`): Header says `PCO Congress & Wedding Organizer Rooming-List Portal` while body renders `Abandoned Cart Recovery & Pay-by-Link`. Include both the live PCO Rooming-List Upload table and the interactive Pay-by-Link generator wired to `/api/screen-action`.
     - `MKT-02` (`lines 4225–4290`): Header says `Repeat-Guest Loyalty, Tier Recognition & Benefits Engine` while `operationalSummary` and body render `İYS Commercial Consent Sync & Broadcast Studio`. Align header and body with `SCREEN_CATALOGUE` (`MKT-02` vs `MKT-03`).

- **Exact Replacement Implementation:**
  Apply the `Depts01To04CompleteScreens.tsx:4626–4655` pattern uniformly across `Depts05To08CompleteScreens.tsx`, `Depts09To12CompleteScreens.tsx`, `Depts13To16CompleteScreens.tsx`, and `Depts17To20CompleteScreens.tsx`:
  - Render `<CanonicalScreenHeader />` followed immediately by the **Interactive RPC Workbench & Live State Domain Table** as the primary above-the-fold content,
  - Collapse static reference templates into `<details className="dept-reference-spec-drawer">` below the live workbench.

---

### 2.6 [`apps/edge-api-server/src/routers/domain-router-handlers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-router-handlers.ts) (`lines 1870–2040` & `2460–2592`)

- **What is Broken (Verified at `domain-router-handlers.ts:1870–2040` & `2468–2592`):**
  1. **`spaFiveDGrid.bookSpaTreatment` (`lines 1870–1908`):** Calls `validateFiveDimensionalSpaBooking` with an empty `existingBookings` array `[]` and a single hardcoded therapist `TH-EMRE`. It never checks `db.spaAppointments` for overlapping cabin/therapist/equipment bookings and never enforces gender-segregated zone schedules (`LADIES_ONLY_HOURS` vs `MEN_ONLY_HOURS` vs `MIXED_FAMILY`).
  2. **`ftrClinic13l.approveKdvk13lExemption` (`lines 1995–2039`):** Hardcodes all 8 statutory boolean flags (`hasTurkishCitizenshipOrMaviKart: false`, `daysInTurkeyLast12Months: 14`, `hasPassportBioScan: true`, `hasFxPaymentProof: true`, `folioWindowNumber: 3`, `hasAccommodationOrFnbItemsInWindow: false`) instead of reading them from `input` or the guest's live dossier in `getStatefulResortDatabase(tenantId)`.
  3. **Collapsed Procedure Aliases (`lines 2468–2592`):**
     - `b2bTourOperator.verifyAgencyProformaFiyatKontrol` is aliased to `updateStopSaleRelease` (`line 2470`).
     - `timeshareTourCark.issueOpcTourGiftVoucher` is aliased to `assignTourToCarkRep` (`line 2485`).
     - `hoaAidatAndAssembly.castGeneralAssemblyArsaPayiVote` is aliased to `postMonthlyAidatAssessment` (`line 2497`).
     - `folioBilling.splitTransferFolioLine` is aliased to `postFolioCharge` (`line 2580`).
     - `wmsFefoAndButchery.depleteFefoLot` is aliased to `getExpiringLotsReport` (`line 2589`).

- **Exact Replacement Implementation (`domain-router-handlers.ts`):**
  1. In `spaFiveDGrid.bookSpaTreatment` (`lines 1870–1908`), load active bookings from `getStatefulResortDatabase(tenantId).spaAppointments.values()`, pass them as the second argument `existingBookings` to `validateFiveDimensionalSpaBooking`, and persist the new booking into `db.spaAppointments` and `synchronizer.state.liveSpaAppointments` when `validation.valid === true` (or throw a `409 SPA_5D_CONFLICT` when `validation.valid === false`).
  2. In `ftrClinic13l.approveKdvk13lExemption` (`lines 1995–2039`), read each of the 8 statutory parameters from `input` (falling back to the stored dossier record in `db` rather than hardcoded `true` literals) so invalid dossiers (e.g., `daysInTurkeyLast12Months > 180` or `folioWindowNumber !== 3`) are genuinely rejected by `evaluateHealthTourism13lExemption`.
  3. Implement distinct procedure handlers for `verifyAgencyProformaFiyatKontrol`, `issueOpcTourGiftVoucher`, `castGeneralAssemblyArsaPayiVote`, `splitTransferFolioLine`, and `depleteFefoLot` in `DOMAIN_ROUTER_HANDLERS` instead of aliasing them to unrelated procedures.

---

### 2.7 [`apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts) (`lines 563–1140` & `2031–2049`)

- **What is Broken (Verified at `hospitality-models-m01-to-m20.ts:563–1140`, `2031–2049`):**
  When `triggerLayer2NightlySweep` (`domain-router-handlers.ts:2415`) runs, `executeAll20HospitalityModels` is only invoked if `context.executeAll20Models` is set, and even when invoked, solvers `M05`..`M20` use static default literals instead of building their input vectors from `getStatefulResortDatabase(tenantId)` and `getRouterStateSynchronizer(tenantId)`.
- **Exact Replacement Implementation:**
  In `runNightlyBatchIntelligenceSweep` (`hospitality-models-m01-to-m20.ts:1835–2050`), always execute `executeAll20HospitalityModels` hydrated from the tenant's live `StatefulResortDatabase` (live OPC tours for `M05`, live FEFO lots for `M08`, live spa idle slots & guest İYS statuses for `M09`, live units & HK effort credits for `M15`, live CMMS riser tickets for `M20`) and stage all resulting recommendations into the `maker_checker_approval_proposal` queue.

---

## 3. Verification & Acceptance Criteria for Layer 05

1. **192-Screen Dedicated Dispatch & Live State Test:**
   - Iterating through all `192` screen codes in `SCREEN_CATALOGUE` via `GET /?screen=<code>` returns HTTP `200`, renders a unique `data-testid="screen-<code>"` container matching its `SCREEN_CATALOGUE` title and department, and displays live state records above the fold.
2. **67 Slide-Over Drawers Domain Form & Mutation Test:**
   - Opening any of the `67` drawers (`GET /?screen=<parent>&drawer=<drawerCode>`) renders domain-specific form inputs for that drawer's router, and submitting `[data-testid="drawer-sheet-rpc-form"]` mutates the corresponding entity in `synchronizer.state` and PostgreSQL.
3. **Interactive Card/Button & Client Filter Pill Test:**
   - Clicking any action button or submitting any `form[data-rpc-form="true"]` on any of the `192` screens harvests the user's input values, executes the canonical domain router procedure, and updates the live DOM table without data loss.
4. **IndexedDB Offline Queue Test:**
   - Calling `window.__panopteshOfflineQueue.enqueue(...)` in Chromium writes the HLC-stamped mutation into the real browser `IndexedDB` database `panoptesh_offline_hlc_queue` (`objectStore: 'mutations'`), and `syncToEdge()` drains the `IndexedDB` store to `/api/offline/sync-queue`.
