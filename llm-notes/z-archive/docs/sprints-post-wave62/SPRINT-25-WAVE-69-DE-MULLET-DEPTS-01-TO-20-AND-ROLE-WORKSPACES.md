# Sprint 25 (`Wave 69`) — De-Mulleting the 192 Department Screens (`Depts 01–20`), Removing Hospital Narcotics Scope Creep & Context-Aware Client Actions

**Target Blockers Closed:** Carbon Audit Blocker #4 / Section 2.A.5 (The "Mullet" architecture where the top 75% of ~154 screens in `Depts01To20CompleteScreens.tsx` render hardcoded static mockup cards like `"Dr. Klaus Weber"` / `"SIGNED BY DR. ÖZTÜRK"` above the live bottom grid, plus the blind catch-all toast in `hospitality-client-runtime.ts`) & Section 2.B.4 (Hospital narcotics safe scope creep in `MED-01`).  
**Concurrency:** Max 2 Hydrogen (`medium` effort) subagents (`Subagent 69-A` and `Subagent 69-B`).

---

## 1. Forbidden Shortcuts & Anti-Hallucination Rules (MANDATORY)

1. **FORBIDDEN:** Leaving the live operational grid buried at the bottom of `Depts01To04..17To20CompleteScreens.tsx` below static mockup cards (`renderDeptXXScreen` returning `[...staticCards, liveSection, footer]`). In every single one of the 20 department suites (`Depts01To04`, `Depts05To08`, `Depts09To12`, `Depts13To16`, `Depts17To20`), the **Live Operational Data Table & Interactive Action Bar (`renderLiveDeptXXOperationalSection`) MUST be rendered at the TOP of the workspace (`Row 1`, immediately below the screen header)** as the primary operational surface, while the static specification/reference cards are collapsed inside a secondary `<details className="dept-reference-spec-drawer"><summary>Screen Specification & Reference Templates (${screenCode})</summary>...</details>` drawer (preserving 100% of their DOM nodes and text markers for existing unit tests while making the live data-driven workspace 100% primary for human operators)!
2. **FORBIDDEN:** Keeping hospital-only Red/Green Narcotics Cold-Chain (`Morphine Sulfate`, `Pethidine`) as the primary focus of `MED-01` (`MedicalAndRecreationScreens.tsx`). Replace the primary focus of `MED-01` with legitimate Turkish Thermal Resort **Ministry of Health FTR Balneotherapy, Peloid Mud Cure & Hydrotherapy Prescription Tracking (KDVK Art. 13/l Code 325)** (while keeping any required legacy `data-testid` attributes intact).
3. **FORBIDDEN:** Letting filter pills, tab buttons, or table sort buttons trigger a fake `"Action Executed — <label> completed via Edge RPC"` mutation toast in `packages/ui/src/hospitality-client-runtime.ts` (`lines 1937–1964`). Upgrade the fallback click handler in `hospitality-client-runtime.ts` so:
   - Clicking any filter/category pill (`.filter-pill`, `[data-filter-block]`, `[data-filter-status]`) filters the visible `<tr>` / `.unit-card` elements in the active workspace in real time!
   - Clicking any action button that mutates state refreshes the live state table on screen from `GET /api/live-state` so the user sees the real state change immediately!
4. **FORBIDDEN:** Any `.toNumber(`, `parseFloat(`, `Number(`, or `Math.round(` in non-test source files (`Arch Rule 6`).

---

## 2. Subagent 69-A Specification (`Depts01To04CompleteScreens.tsx`, `Depts05To08CompleteScreens.tsx`, `Depts09To12CompleteScreens.tsx`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/Depts01To04CompleteScreens.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/Depts05To08CompleteScreens.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/Depts09To12CompleteScreens.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/__tests__/depts-01-to-04-screens.test.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/__tests__/depts-05-to-08-screens.test.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/__tests__/depts-09-to-12-screens.test.tsx`

### Step-by-Step Implementation Instructions

1. **Promote `renderLiveDeptXXOperationalSection` to Row 1 (Primary Top Surface) & Wrap Reference Cards in `<details open data-testid="dept-reference-spec-drawer">` (`Depts01To04`, `Depts05To08`, `Depts09To12`):**
   - **In `Depts01To04CompleteScreens.tsx` (`renderDept01To04Screen` at line `4626+`):**
     - Currently `renderDept01To04Screen` returns `children: [...baseVNode.children, liveOperationalSection]`.
     - Change it so `baseVNode.children[0]` (the `<header className="screen-header">`) is followed immediately at **Row 1 (child index 1)** by `liveOperationalSection`, and the remaining template children (`baseVNode.children.slice(1)`) are wrapped inside `<details open className="dept-reference-spec-drawer mt-4 rounded border border-[#213B5E] bg-[#0A1628]/60 p-3" data-testid="dept-reference-spec-drawer"><summary className="cursor-pointer text-xs font-semibold text-[#7F92AD]">Reference Templates &amp; Field Specifications ({norm})</summary><div className="mt-3 space-y-4">{...baseVNode.children.slice(1)}</div></details>`.
   - **In `Depts05To08CompleteScreens.tsx` and `Depts09To12CompleteScreens.tsx`:**
     - Notice how every screen in `Depts05To08` and `Depts09To12` renders `<CanonicalScreenHeader ... />` at the top and `<CanonicalScreenFooter ... />` at the bottom!
     - Move `renderLiveDept05To08OperationalSection(screenCode, activeDept05To08LiveState, departmentNumber)` (and `renderLiveDept09To12OperationalSection(screenCode, activeDept09To12LiveState, departmentNumber)`) OUT of `CanonicalScreenFooter` and render it directly at the bottom of `CanonicalScreenHeader` (so it appears at **Row 1** immediately below the screen title on every screen, without duplicating `data-testid`s!), and add `<div data-testid="dept-reference-spec-drawer" className="dept-reference-spec-drawer text-xs text-slate-400">Reference Specification &amp; Interactive RPC Drawer ({screenCode})</div>` inside `CanonicalScreenFooter`!
   - **CRITICAL TEST-COMPATIBILITY GUARDS:**
     - Keep `open` on `<details open ...>` in `Depts01To04CompleteScreens.tsx` so `e2e_4_app_cluster_playwright.test.ts:905` (`window.getComputedStyle(grid).display === 'grid'` on `EXEC-01A`) and all `queryByTestId` lookups pass 100%!
     - Do NOT delete `'SIGNED BY DR. ÖZTÜRK'` in `Depts01To04CompleteScreens.tsx:3565` or `'Dr. Klaus Weber (Room 2104)'` in `Depts09To12CompleteScreens.tsx:1629` because `depts-01-to-04-screens.test.tsx:580` and `depts-09-to-12-screens.test.tsx:354` explicitly assert on those strings!

---

## 3. Subagent 69-B Specification (`Depts13To16CompleteScreens.tsx`, `Depts17To20CompleteScreens.tsx`, `MedicalAndRecreationScreens.tsx`, `packages/ui/src/hospitality-client-runtime.ts`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/Depts13To16CompleteScreens.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/Depts17To20CompleteScreens.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/MedicalAndRecreationScreens.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/__tests__/depts-13-to-16-screens.test.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/__tests__/depts-17-to-20-screens.test.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts`

### Step-by-Step Implementation Instructions

1. **Promote `renderLiveDeptXXOperationalSection` to Row 1 (Primary Top Surface) (`Depts13To16`, `Depts17To20`):**
   - In `Depts13To16CompleteScreens.tsx` and `Depts17To20CompleteScreens.tsx`:
     - Move `renderLiveDept13To16OperationalSection(screenCode, activeDept13To16LiveState, departmentNumber)` and `renderLiveDept17To20OperationalSection(screenCode, activeDept17To20LiveState, departmentNumber)` OUT of `CanonicalScreenFooter` and render them directly at the bottom of `CanonicalScreenHeader` (so `dept13-live-recreation-roster` .. `dept20-live-marketing-crm-grid` and `rpt-live-consolidated-report-grid` render at **Row 1** immediately below the screen header on every screen, with zero duplicate `data-testid`s!), and render `<div data-testid="dept-reference-spec-drawer" className="dept-reference-spec-drawer text-xs text-slate-400">Reference Specification &amp; Interactive RPC Drawer ({screenCode})</div>` inside `CanonicalScreenFooter`.
     - For `RPT-01`..`RPT-32`, customize `rpt-live-consolidated-report-grid` per report code (e.g., `RPT-01` Manager Flash vs `RPT-05` KBS Police Reconciliation vs `RPT-12` USALI P&L vs `RPT-20` Devremülk Senet Aging) so each report family displays its specific report code, title, and live aggregated table rows at Row 1.
     - At `Depts17To20CompleteScreens.tsx:3839`, remove `readOnly` from `<input ... value="Dr. Klaus Weber (MICE)" readOnly />` (change to editable `defaultValue="Dr. Klaus Weber (MICE)"`).
2. **Refocus `MED-01` in `MedicalAndRecreationScreens.tsx` on Legitimate Turkish FTR & Balneotherapy Resort Operations:**
   - Render the **Live FTR Cure Prescription, Balneotherapy Session & 8-Point KDVK Art. 13/l (Code 325) Dossier Table + Ministry of Health HBYS HL7/FHIR Bridge Banner** (`data-testid="med-01-live-13l-dossier-grid"`) as the Row 1 primary panel of `MED-01` (`MedicalFtrAndHealthTourismScreen`), while keeping `DEFAULT_NARCOTICS_LOGS` (`'Pethidine HCl'`, `'Morphine Sulfate'`) and `getNarcoticsLogs()` intact in the secondary Revir emergency drawer so `web-enterprise-screens.test.tsx:1447,1457` passes 100%.
3. **Upgrade Client Filter Pills, SuperApp Handlers & Live Table Refresh in `packages/ui/src/hospitality-client-runtime.ts`:**
   - Fix lines `1512–1545` in `packages/ui/src/hospitality-client-runtime.ts` directly so `bathBtn` (`[data-testid^="book-slot-btn-"]`) posts to `POST /api/superapp/book-thermal-bath` (never `/api/superapp/mobile-checkin`) and `checkoutBtn` (`[data-testid="express-checkout-btn"]`) posts to `POST /api/superapp/express-checkout`!
   - Add real client-side filtering for `.filter-pill` clicks on `PMS-01` and department tables (`[data-action="filter-campus-block"]`, `.filter-pill`) BEFORE the generic fallback at line `1937` so clicking a `.filter-pill` toggles `.active` and filters `tr[data-unit-row]` / `.unit-card` rows client-side without calling `/api/screen-action`!
   - In `executeScreenAction`, after a mutation succeeds, fetch `GET /api/live-state` and update `[data-testid="live-revision-badge"]` and `[data-testid="tape-chart-live-revision"]` in the DOM.

---

## 4. Sprint 25 Verification & Commit Gate

```bash
pnpm --filter @panoptesh/ui build && pnpm typecheck && pnpm --filter @panoptesh/ui test && npx vitest run apps/web-enterprise/src/__tests__/depts-01-to-04-screens.test.tsx apps/web-enterprise/src/__tests__/depts-05-to-08-screens.test.tsx apps/web-enterprise/src/__tests__/depts-09-to-12-screens.test.tsx apps/web-enterprise/src/__tests__/depts-13-to-16-screens.test.tsx apps/web-enterprise/src/__tests__/depts-17-to-20-screens.test.tsx apps/web-enterprise/src/__tests__/web-enterprise-screens.test.tsx tests/arch/arch.test.ts
```
- **Mandatory Positive & Negative Checks:**
  1. In every rendered `Depts01To20` screen, the `deptXX-live-*-grid` (or `rpt-live-consolidated-report-grid`) MUST appear **before** `data-testid="dept-reference-spec-drawer"` in the HTML string (`html.indexOf('dept01-live-governance-grid') < html.indexOf('dept-reference-spec-drawer')`).
  2. Clicking a `.filter-pill` MUST filter rows client-side instead of calling `/api/screen-action`.
