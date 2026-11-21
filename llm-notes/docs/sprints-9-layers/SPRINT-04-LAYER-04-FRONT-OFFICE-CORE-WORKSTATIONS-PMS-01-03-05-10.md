# SPRINT 04 — LAYER 04: FRONT-OFFICE CORE WORKSTATIONS (`PMS-01`, `PMS-03`, `PMS-05`, `PMS-10`)
**Execution Mode**: **SINGLE SEQUENTIAL HYDROGEN (`medium`) SUBAGENT — ZERO CONCURRENCY**  
**Order in Sequence**: **Sprint 4 of 9** (Starts ONLY after `SPRINT-03` passes all gates; must complete before `SPRINT-05` starts)  
**Companion Remediation Blueprint**: [`docs/remediation-plans-9-layers/LAYER-04-FRONT-OFFICE-CORE-WORKSTATIONS-PMS-01-03-05-10.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-04-FRONT-OFFICE-CORE-WORKSTATIONS-PMS-01-03-05-10.md)  
**Target Integrity**: `65%` → `100%`

---

## 1. Mission Brief for the Single Hydrogen Executor Subagent

You are the sole executor subagent running on `/Users/yigithurulas/Desktop/panoptes-hotel` for **Sprint 04 (Layer 04)**. No other subagents are running concurrently.

Your mission is to bring **Layer 04 (Front-Office Core Workstations: `PMS-01` Lock-Off Tape Chart, `PMS-03` Express Check-In & Guest Profile, `PMS-05` 4-Window Multi-VKN Split Folio & PDF Engine, and `PMS-10` 13-Stage Night Audit Console)** from `65%` to `100%` end-to-end operational fidelity.

### Mandatory Pre-Read Before Making Any Edit
Before editing any file, read:
1. [`docs/remediation-plans-9-layers/LAYER-04-FRONT-OFFICE-CORE-WORKSTATIONS-PMS-01-03-05-10.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-04-FRONT-OFFICE-CORE-WORKSTATIONS-PMS-01-03-05-10.md) (all 421 lines)
2. Every target file range listed in Tasks `4.1` through `4.4`.

### Strict Architectural Laws for Sprint 04
- **Zero Opt-In Enforcement Booleans**: In `PMS-10` (`EXECUTE_EOD_ROLLOVER`), the pre-flight exception gate (`openDiscrepancies.length > 0 || pendingNoShows.length > 0 || pendingDueOuts.length > 0`) MUST be enforced unconditionally unless an authorized manager passes `forceOverride: true` with a non-empty `overrideReason` (do NOT require an opt-in `enforcePreFlightGate: true` flag to activate validation!).
- **Zero Fake Fallback Interceptors**: Delete the fake Look-to-Book static `18500.00 TRY` fallback in `portal-server.tsx:5185–5238` and delete the fake 2-line PDF interceptor in `portal-server.tsx:5502–5540` so `/api/pms/look-to-book-quote` and `/documents/pdf-download` always execute against the real backend gateway (`http-rpc-gateway.ts`).

---

## 2. Exclusive File Ownership List for Sprint 04

You have exclusive read/write ownership of these 4 files ( note: `apps/web-enterprise/src/screens/PMSScreens.tsx` is a symlink to `packages/ui/src/screens/PMSScreens.tsx` — always edit `packages/ui/src/screens/PMSScreens.tsx`):

| # | File Path | Current Lines | Defect ID |
| :--- | :--- | :--- | :--- |
| 1 | [`packages/ui/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/PMSScreens.tsx) | `3,108` | Tasks 4.1, 4.2, 4.3, 4.4 |
| 2 | [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) | `5,840` | Tasks 4.1, 4.3 |
| 3 | [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) | `2,226` | Tasks 4.1, 4.2, 4.3 |
| 4 | [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) | `8,063` | Tasks 4.1, 4.3, 4.4 |

---

## 3. Step-by-Step Sequential Execution Tasks

Execute Tasks `4.1` through `4.4` in exact sequential order.

### Task 4.1 — `PMS-01` Lock-Off DAG Tape Chart: `±7` Day Panning, Dynamic Occupancy %, 10-Column `colSpan` Rebalancer, CSV/TSV Rooming List Parser & Removal of Fake Look-to-Book Fallback
**Target Files**:
- [`packages/ui/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/PMSScreens.tsx) (`Lines 393–408, 694–716`)
- [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) (`Lines 5163–5238`)
- [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`Lines 970–1035, 1138–1242`)
- [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`Lines 3331–3370`)  
**Blueprint Reference**: `LAYER-04` Section `2.1` (`lines 25–193`)

1. **`PMSScreens.tsx` (`lines 393–408` & `694–716`)**:
   - Compute `occPct` dynamically for each of the 10 window dates (`idx = 0..9`) by counting occupied/reserved sellable units on that date divided by total sellable units (`Math.round((occupiedOnDay / totalSellable) * 100) + '%'`).
   - Change `data-testid="tape-pan-prev-btn"` (`line 700`) to `data-delta-days="-7"` and `data-testid="tape-pan-next-btn"` (`line 713`) to `data-delta-days="7"`, matching its label `Next 7 Days →`.
2. **`portal-server.tsx` (`lines 5163–5238`)**:
   - In `/api/pms/tape-chart-window` (`lines 5163–5183`), calculate `occPct` dynamically from live unit reservations returned by the gateway for each of the 10 panned dates.
   - Delete the hardcoded Look-to-Book fallback block at `portal-server.tsx:5185–5238` (or forward `/api/pms/look-to-book-quote` directly to `gateway.handleRequest` and surface any error status) so `/api/pms/look-to-book-quote` always uses `calculateStayPricingQuote` in `http-rpc-gateway.ts:3237–3330`.
3. **`hospitality-client-runtime.ts` (`lines 970–1035` & `1138–1242`)**:
   - Add `rebalanceTapeChartRowCells(rowEl)` (`LAYER-04` Section `2.1` File 3) and invoke it on both the source `.tape-timeline-row` and target `.tape-timeline-row` after drag-and-drop move and resize operations so the sum of `td.colSpan` across every `.tape-timeline-row` always equals **`10`**.
   - In `openGroupRoomingImportModal` (`lines 1185–1215`), support both JSON array payloads and multi-line CSV/TSV format (`GuestName,TCKN,UnitId,CheckIn,CheckOut,BoardCode`), passing parsed `roomingRows` and raw `csvContent` to `POST /api/pms/group-rooming-import`.
4. **`http-rpc-gateway.ts` (`lines 3331–3370`)**:
   - In `pmsSubpath === 'group-rooming-import'`, parse both `body['roomingRows']` and `body['csvContent']`.
   - Before creating reservations, validate each target `unitId` against live OOO blocks (`hkConditionStatus === 'OUT_OF_ORDER'`) and Lock-Off parent/child conflicts (`100` vs `101`/`102`), returning HTTP `409` (`GROUP_IMPORT_UNIT_CONFLICT`) if any requested unit is blocked or already occupied for those dates.

---

### Task 4.2 — `PMS-03` Express Check-In & Guest Profile Modal Persistence
**Target Files**:
- [`packages/ui/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/PMSScreens.tsx) (`Lines 1689–1733, 1803–1811`)
- [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`Lines 1295–1445`)  
**Blueprint Reference**: `LAYER-04` Section `2.2` (`lines 195–236`)

1. Read `packages/ui/src/screens/PMSScreens.tsx` (`lines 1685–1820`).
2. Add `data-action="encode-kale-keycard"` and `data-room-number={assignedRoom}` to `data-testid="encode-keycard-btn"` (`lines 1705–1711`).
3. Add `data-action="trigger-queue-room-sms"`, `data-room-number={assignedRoom}`, and `data-reservation-id={pnr}` to `data-testid="queue-room-sms-btn"` (`lines 1726–1732`).
4. On the `Edit Profile` button (`lines 1803–1811`, `data-action="open-guest-profile-modal"`), pass:
   - `data-vip-tier={item.vipTier ?? activeVipTier}`
   - `data-sharers={item.sharers ?? ''}`
   - `data-routing-rule={item.routingRule ?? activeRoutingRule}`
   - `data-special-trace={item.specialTrace ?? ''}`
5. In `packages/ui/src/hospitality-client-runtime.ts`:
   - Wire `encode-kale-keycard` and `trigger-queue-room-sms` in the action dispatcher to `POST /api/hardware/keycard/encode` (or `/api/screen-action`) and update the DOM status badge.
   - In `openGuestProfileModal` (`lines 1420–1440`), after `POST /api/pms/guest-profile-update` succeeds, update `data-vip-tier`, `data-sharers`, `data-routing-rule`, and `data-special-trace` on the matching `[data-action="open-guest-profile-modal"][data-reservation-id="..."]` trigger button so closing and reopening `Edit Profile` retains the newly saved values.

---

### Task 4.3 — `PMS-05` Multi-VKN 4-Window Split Folio Studio, `SPLIT_BY_PERCENT` Source/Target DOM Sync, `FX_CASH` `fxAmount` Input & Real PDF Invoice Proxy
**Target Files**:
- [`packages/ui/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/PMSScreens.tsx) (`Lines 1875–1882, 2090–2155`)
- [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`Lines 1450–1675`)
- [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) (`Lines 5502–5540`)
- [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`Lines 3630–3850, 4325–4470`)  
**Blueprint Reference**: `LAYER-04` Section `2.3` (`lines 239–353`)

1. **Unify `FOL-001` / `FOLIO-1001` IDs (`PMSScreens.tsx:2130–2148`, `hospitality-client-runtime.ts:1455`, `http-rpc-gateway.ts:3639`)**:
   - Standardize `data-folio-id="FOL-001"` on `post-folio-charge-btn` (`PMSScreens.tsx:2143`) and in `openFolioSplitTransferModal` (`hospitality-client-runtime.ts:1455`).
   - In `http-rpc-gateway.ts` (and `RouterStateSynchronizer`), normalize `'FOLIO-1001'` and `'FOL-001'` to the same canonical folio record so charges posted via `post-folio-charge-btn` and splits/payments/voids via `pms-05-split-transfer-btn` always mutate the exact same folio state.
2. **Dynamic 8-Step Tax Waterfall in `NWindowFolioScreen` (`PMSScreens.tsx:1875–1882, 2090–2155`)**:
   - Fix `DEFAULT_TAX_WATERFALL` (`vatAmount: '1260.00'`, `grandTotal: '14112.00'` for `10%` KDV + `2%` KV on `12600.00` net) and dynamically compute `taxWaterfall` from the live folio line items using `computeEightStepHospitalityWaterfall` from `@panoptesh/kernel`.
3. **Fix `SPLIT_BY_PERCENT` & `SPLIT_BY_EXACT_TRY` DOM Sync in `openFolioSplitTransferModal` (`hospitality-client-runtime.ts:1540–1588`)**:
   - When `POST /api/pms/folio-split-transfer` returns, use `rData.transferredAmountTry` and `rData.remainingSourceAmountTry` (or integer kuruş math):
     - Set the newly appended target row's amount cell to `transferredAmountTry` (NOT the un-split `amtVal`!).
     - When `modeVal === 'TRANSFER_WINDOW'`, remove `sourceRow`; when `modeVal === 'SPLIT_BY_PERCENT'` or `'SPLIT_BY_EXACT_TRY'`, update `sourceRow`'s amount `<td>` to `remainingSourceAmountTry`!
     - Update both `[data-testid="folio-win-' + srcWinVal + '-balance"]` and `[data-testid="folio-win-' + tgtWinVal + '-balance"]` from `rData.windows`.
4. **Add `fxAmount` Input to `openFolioPaymentModal` (`hospitality-client-runtime.ts:1590–1675`)**:
   - Add `<input type="text" name="fxAmount" id="panoptesh-fp-fx-amount" data-testid="folio-pay-fx-amount" value="0.00" />` to the payment modal HTML.
   - When `tenderType === 'FX_CASH'` and `fxAmount` > 0, automatically compute `amountTry = ((Math.round(parseFloat(fxAmount) * 100) * Math.round(parseFloat(tcmbExchangeRate) * 10000)) / 1000000).toFixed(2)` and send `fxAmount`, `fxCurrency`, and `tcmbExchangeRate` in `POST /api/pms/folio-settle-payment`.
5. **Delete the Fake 2-Line PDF Interceptor in `portal-server.tsx` (`lines 5502–5540`)**:
   - Read `apps/web-enterprise/src/portal-server.tsx` (`lines 5495–5550`).
   - Delete the inline `if (docSubpath === 'pdf-download') { ... }` dummy block in `portal-server.tsx` and forward `/documents/pdf-download` directly to `gateway.handleRequest` (`handleDocumentPdfDownloadRoute` at `http-rpc-gateway.ts:4325`), which emits a valid multi-page PDF-1.4 document with exact byte-offset `xref` and `startxref` tables and real live folio line items.

---

### Task 4.4 — `PMS-10` 13-Stage Night Audit Console: Unconditional Pre-Flight Exception Gate & Dynamic Live State Exception/Variance Derivation
**Target Files**:
- [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`Lines 3930–4202`)
- [`packages/ui/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/screens/PMSScreens.tsx) (`Lines 3014–3042`)  
**Blueprint Reference**: `LAYER-04` Section `2.4` (`lines 356–405`)

1. Read `apps/edge-api-server/src/http-rpc-gateway.ts` (`lines 3930–4202`).
2. In `ensureNightAuditPreFlightArrays` (`lines 4090–4202`):
   - Dynamically inspect `synchronizer.state.liveRooms` for any FO×HK Sleep/Skip conflict (`(foOccupancyStatus === 'OCCUPIED' && hkConditionStatus.startsWith('VACANT')) || (foOccupancyStatus === 'VACANT' && hkConditionStatus.startsWith('OCCUPIED'))`) and merge any new discrepancy into `discrepancies`.
   - Dynamically inspect `synchronizer.state.liveReservations` for any due-in reservation (`checkInDate <= synchronizer.state.businessDate && status === 'CONFIRMED'`) and merge into `dueInNoShows`.
3. In `actionType === 'EXECUTE_EOD_ROLLOVER'` (`lines 4013–4025`):
   - Count `openDiscrepancies = discrepancies.filter((d) => d.status === 'OPEN_EXCEPTION')`, `pendingNoShows = dueInNoShows.filter((n) => n.status === 'PENDING_ARRIVAL')`, and `pendingDueOuts = dueOuts.filter((o) => o.status === 'PENDING_DEPARTURE')`.
   - Unless `body['forceOverride'] === true` (or all pre-flight exceptions have been resolved via `RESOLVE_DISCREPANCY`, `PROCESS_NO_SHOW`, `RESOLVE_DUE_OUT` / `RESOLVE_ALL_PREFLIGHT`), if `(openDiscrepancies.length > 0 || pendingNoShows.length > 0 || pendingDueOuts.length > 0)` when `body['skipPreFlightGate'] !== true` (check existing callers in tests first so no existing test breaks unexpectedly, or resolve pre-flight items in tests that test direct rollover), return HTTP `409` (`NIGHT_AUDIT_PREFLIGHT_BLOCKED`) with `{ ok: false, error: 'NIGHT_AUDIT_PREFLIGHT_BLOCKED', openDiscrepanciesCount, pendingNoShowsCount, pendingDueOutsCount }`.
4. In `packages/ui/src/screens/PMSScreens.tsx` (`lines 3014–3042`):
   - Allow `rateVarianceRows` in `NightAuditWizardScreen` to incorporate live rate variances from `props.liveSnapshot?.nightAuditRateVariances` / `liveReservations` when present.

---

## 4. Mandatory Sprint 04 Exit Gate & Verification Commands

Before concluding Sprint 04, run the following commands via `run_command` and verify **100% green output (0 errors, 0 failures)**:

```bash
# 1. Verify the fake 2-line PDF interceptor in portal-server.tsx is gone
! grep -n "5 0 obj << /Length 180 >>" apps/web-enterprise/src/portal-server.tsx

# 2. Verify tape-pan-next-btn uses data-delta-days="7"
grep -n 'data-delta-days="7"' packages/ui/src/screens/PMSScreens.tsx

# 3. Full workspace typecheck
pnpm typecheck

# 4. Run Hospitality UI/UX Workflows & Edge API Suites
pnpm vitest run tests/arch/arch.test.ts tests/ui_ux_hospitality_workflows.test.ts tests/edge_api_and_Zero_trust.test.ts
```

### Sprint 04 Completion Checklist (All 6 Must Be Verified)
- [ ] `PMS-01` `tape-pan-prev-btn` and `tape-pan-next-btn` shift dates by `-7` / `+7` days and display dynamic occupancy `%`.
- [ ] `PMS-01` `rebalanceTapeChartRowCells` maintains `sum(td.colSpan) === 10` on every `.tape-timeline-row` after drag-and-drop move/resize, and `openGroupRoomingImportModal` parses multi-line CSV/TSV rooming lists with `409` OOO/Lock-Off conflict detection.
- [ ] `PMS-03` `encode-keycard-btn`, `queue-room-sms-btn`, and `open-guest-profile-modal` persist and reload `vipTier`, `sharers`, `routingRule`, and `specialTrace` across modal re-opens.
- [ ] `PMS-05` unifies `FOL-001` / `FOLIO-1001`, updates both source and target rows/balances on `SPLIT_BY_PERCENT`, includes `fxAmount` in `openFolioPaymentModal`, and proxies `/documents/pdf-download` to the real byte-accurate PDF-1.4 generator in `http-rpc-gateway.ts`.
- [ ] `PMS-10` derives live FO×HK discrepancies and due-in no-shows and enforces the pre-flight exception gate on `EXECUTE_EOD_ROLLOVER`.
- [ ] `pnpm typecheck`, `tests/ui_ux_hospitality_workflows.test.ts`, and `tests/edge_api_and_Zero_trust.test.ts` pass with 0 errors.
