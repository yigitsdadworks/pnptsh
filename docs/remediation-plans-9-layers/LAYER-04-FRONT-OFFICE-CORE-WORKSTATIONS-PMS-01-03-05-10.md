# LAYER 04: FRONT-OFFICE CORE WORKSTATIONS (`PMS-01`, `PMS-03`, `PMS-05`, `PMS-10`) — ZERO-CONTEXT REMEDIATION BLUEPRINT

> **Carbon Blind Audit Score:** `38% Complete / 62% Missing or Stubbed`  
> **Target Completion:** `100% Production-Grade PMS Core Workstation Parity (Opera Cloud / ElektraWeb / Mews Front-Office Equivalency)`  
> **Primary Files Modified:**
> - [`apps/web-enterprise/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx) (`3,432 lines`)
> - [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) (`5,634 lines`)
> - [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`3,025 lines`)
> - [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`8,063 lines`)
> - [`apps/edge-api-server/src/state/router-state-synchronizer.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/state/router-state-synchronizer.ts) (`2,248 lines`)

---

## 1. Executive Summary of Layer 04 Flaws

Layer 04 powers the four mission-critical Front-Office workstations rendered in [`apps/web-enterprise/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx) and driven by [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts), [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx), and [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts):
1. **`PMS-01` Lock-Off Tape Chart, Blokaj Grid & Look-to-Book Desk** (`LockOffTapeChartScreen`, `PMSScreens.tsx:332–1342`)
2. **`PMS-03` Express Check-In, KBS Police Gate & Kale Keycard Desk** (`ExpressCheckInScreen`, `PMSScreens.tsx:1348–1823`)
3. **`PMS-05` Multi-VKN 4-Window Split Folio Studio** (`NWindowFolioScreen`, `PMSScreens.tsx:1828–2885`)
4. **`PMS-10` 13-Stage Zero-Downtime Night Audit & `FIN-02` Trial Balance Console** (`NightAuditWizardScreen`, `PMSScreens.tsx:2890–3432`)

Direct source-code inspection across all four files revealed **15 distinct defects** where SSR HTML, client-side DOM mutations, or proxy fallbacks diverge from real database/synchronizer state.

---

## 2. File-by-File Defect Inventory, Exact Line Numbers & Drop-In Replacement Code

### 2.1 `PMS-01` Lock-Off Tape Chart, Date Window Panning, Colspan Invariants & Look-to-Book / Rooming Import

#### File 1: [`apps/web-enterprise/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx) (`lines 379–390`, `837–860`, `945–958`)

- **What is Broken (Verified at `PMSScreens.tsx:379–390`, `837–860`, `945–958`):**
  1. **Hardcoded `stayDateColumns` & Cyclic Fake Occupancy % (`lines 379–390`):**
     ```ts
     const stayDateColumns = [
       { date: '2026-07-14', label: 'Jul 14 Tue', occPct: '88%' },
       { date: '2026-07-15', label: 'Jul 15 Wed', occPct: '92%' },
       ...
       { date: '2026-07-23', label: 'Jul 23 Thu', occPct: '95%' },
     ];
     ```
     And in [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts#L2692-L2705), `GET /api/pms/tape-chart-window` cycles through `const occBadges = ['88%', '92%', '96%', '98%', '99%', '94%', '89%', '91%', '93%', '95%']` instead of dividing actual occupied/reserved units on `colDate` by total active sellable units (`totalUnits - oooUnits`).
  2. **Missing `data-delta-days` on `tape-pan-prev-btn` and `tape-pan-next-btn` (`lines 837–860`):**
     ```tsx
     <button
       type="button"
       data-testid="tape-pan-prev-btn"
       data-action="tape-pan-prev"
       className="btn btn-secondary btn-xs font-mono"
     >
       ◀ Prev 7d
     </button>
     ```
     Because `data-delta-days` is omitted on both buttons, [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts#L2613-L2620) (`var customDelta = actionEl.getAttribute('data-delta-days'); panTapeChartDates(customDelta ? (parseInt(String(customDelta), 10) || -1) : -1);`) shifts the Tape Chart by **`-1` / `+1` day** instead of **`-7` / `+7` days** as labeled (`◀ Prev 7d` / `Next 7d ▶`).
  3. **Hardcoded WAN Lease & ADR/RevPAR Strip (`lines 945, 958`):**
     - `line 945`: `WAN Lease: {leaseStatus} | Campus Edge Autonomy Active (718m remaining) | Outbox Sync: 0 tx pending` hardcodes `718m` and `0 tx pending`.
     - `line 958`: `<span className="kpi-pill tone-slate">ADR: <strong>4,850.00 TRY</strong> | RevPAR: <strong>4,462.00 TRY</strong></span>` hardcodes `4,850.00 TRY` and `4,462.00 TRY` instead of computing live ADR (`totalRoomRevenueTry / occupiedRoomCount`) and RevPAR (`totalRoomRevenueTry / availableRoomCount`) from `synchronizer.state`.

- **Exact Replacement Implementation (`PMSScreens.tsx` & `http-rpc-gateway.ts`):**
  1. Add `data-delta-days="-7"` to `data-testid="tape-pan-prev-btn"` (`PMSScreens.tsx:837`) and `data-delta-days="7"` to `data-testid="tape-pan-next-btn"` (`PMSScreens.tsx:853`), and also change the fallback default in `packages/ui/src/hospitality-client-runtime.ts:2615–2618` from `-1` / `1` to `-7` / `7`.
  2. In `http-rpc-gateway.ts:2694–2706` and `PMSScreens.tsx:379–390`, compute `occPct` for each `colDate` from the actual count of units occupied/reserved on `colDate` divided by total non-OOO units:
     ```ts
     const sellableUnitCount = Math.max(1, unitDefs.filter((u) => u.foStatus !== 'OUT_OF_ORDER').length);
     const occupiedOnDate = unitDefs.filter((u) =>
       allTimelineBookings.some((b) => b.unitCode === u.unitCode && b.checkInDate <= colDate && b.checkOutDate > colDate),
     ).length;
     const occPct = `${Math.min(100, Math.round((occupiedOnDate / sellableUnitCount) * 100))}%`;
     ```
  3. Compute live `adrTry` and `revParTry` using `Money` from `@panoptesh/kernel` across active stays and render live outbox pending count from `liveStateObj['pendingOutboxCount'] ?? 0`.

---

#### File 2: [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`lines 1152–1225` & `1940–2010`)

- **What is Broken (Verified at `hospitality-client-runtime.ts:1152–1225` & `1966–1989`):**
  1. **DOM Table `colSpan` Overflow/Underflow on Tape Chart Move & Resize (`lines 1158–1160` & `1186–1225`):**
     ```js
     var parentTd = bar.closest('td');
     if (parentTd && spanDays > 0) {
       parentTd.colSpan = spanDays;
     }
     ```
     And in `resizeTapeChartStay` (`lines 1196–1197`):
     ```js
     if (parentTd) {
       parentTd.colSpan = nextSpan;
     }
     ```
     Each row `<tr class="tape-timeline-row">` in the 10-column Tape Chart (`PMSScreens.tsx:1005–1140`) must have column cells whose `colSpan` values sum to exactly `10` (the number of date headers). When `parentTd.colSpan` is increased from `3` to `4` without removing the next sibling `<td class="tape-timeline-cell tape-empty-slot">`, the row now spans `11` columns and shifts the right side of the table out of alignment; when `parentTd.colSpan` is decreased from `3` to `2` without inserting a replacement `<td class="tape-timeline-cell tape-empty-slot">`, the row spans only `9` columns. Furthermore, when `moveTapeChartReservation` moves a bar from `oldRow` to `targetCell` in `newRow`, `oldRow` is left with a vacant `<td>` whose `colSpan` is never split back into individual `colSpan=1` empty date cells!
  2. **Group Rooming List Import Modal Rejects CSV/TSV Paste (`lines 1966–1989`):**
     ```js
     '  <div class="panoptesh-modal-field">',
     '    <label>Rooming List Rows (JSON Array)</label>',
     '    <input type="text" name="roomingRowsJson" id="panoptesh-gri-rows" data-testid="group-rooming-rows-input" value=\'' + defaultRowsJson + '\' />',
     '  </div>',
     ```
     And on confirm (`lines 1983–1989`):
     ```js
     var rawRowsStr = ((modalCard.querySelector('input[name="roomingRowsJson"]') || {}).value || defaultRowsJson).trim();
     var parsedRows = [];
     try {
       parsedRows = JSON.parse(rawRowsStr);
     } catch (_e) {
       parsedRows = [];
     }
     ```
     If an operator pastes a standard multi-line CSV or TSV rooming list from Excel (e.g., `Kemal Sunal,101,2026-07-20,2026-07-23,4200.00,10000000146`), `JSON.parse` throws and `parsedRows` silently becomes `[]` (`0` reservations imported).

- **Exact Replacement Implementation (`hospitality-client-runtime.ts`):**
  1. Add a helper `rebalanceTapeChartRowCells(trEl)` in `hospitality-client-runtime.ts` that normalizes any `<tr class="tape-timeline-row">` so the sum of `td.colSpan` across its timeline cells (excluding the leading sticky unit metadata `<td>`) always equals `totalDateCols` (`10`):
     ```js
     function rebalanceTapeChartRowCells(trEl, unitCode) {
       if (!trEl) return;
       var headerDates = Array.from(document.querySelectorAll('.tape-timeline-table thead th[data-date]')).map(function(th) {
         return th.getAttribute('data-date') || '';
       });
       var totalCols = headerDates.length || 10;
       var cells = Array.from(trEl.querySelectorAll('td.tape-timeline-cell'));
       // Rebuild exact 10-column grid from active .tape-res-bar elements inside trEl
       var bars = Array.from(trEl.querySelectorAll('.tape-res-bar'));
       cells.forEach(function(td) { td.remove(); });
       var colIdx = 0;
       while (colIdx < totalCols) {
         var colDate = headerDates[colIdx] || '';
         var matchingBar = bars.find(function(b) {
           return (b.getAttribute('data-checkin') || '') === colDate;
         }) || (colIdx === 0 ? bars.find(function(b) { return !headerDates.includes(b.getAttribute('data-checkin') || ''); }) : null);
         var td = document.createElement('td');
         if (matchingBar) {
           var span = Math.max(1, Math.min(totalCols - colIdx, parseInt(matchingBar.getAttribute('data-span-days') || '1', 10) || 1));
           td.className = 'tape-timeline-cell tape-booked-slot';
           td.colSpan = span;
           td.setAttribute('data-unit-code', unitCode);
           td.setAttribute('data-date', colDate);
           td.appendChild(matchingBar);
           trEl.appendChild(td);
           bars = bars.filter(function(b) { return b !== matchingBar; });
           colIdx += span;
         } else {
           td.className = 'tape-timeline-cell tape-empty-slot';
           td.colSpan = 1;
           td.setAttribute('data-unit-code', unitCode);
           td.setAttribute('data-date', colDate);
           trEl.appendChild(td);
           colIdx += 1;
         }
       }
     }
     ```
     Invoke `rebalanceTapeChartRowCells` on both the source row and target row after `moveTapeChartReservation` and `resizeTapeChartStay`.
  2. In `openGroupRoomingImportModal` (`lines 1966–1995`), accept both JSON array strings and CSV/TSV lines (`guestName,unitNumber,checkInDate,checkOutDate,rateTry,tcknOrPassport`):
     ```js
     function parseRoomingRowsInput(rawRowsStr) {
       var trimmed = String(rawRowsStr || '').trim();
       if (!trimmed) return [];
       if (trimmed.charAt(0) === '[') {
         try { return JSON.parse(trimmed); } catch (_e) { /* fall through to CSV/TSV */ }
       }
       return trimmed.split(/\r?\n|;/).map(function(line) { return line.trim(); }).filter(Boolean).map(function(line, idx) {
         var parts = line.indexOf('\t') !== -1 ? line.split('\t') : line.split(',');
         return {
           guestName: (parts[0] || ('Group Guest #' + (idx + 1))).trim(),
           unitNumber: (parts[1] || String(101 + idx)).trim(),
           checkInDate: (parts[2] || '2026-07-20').trim(),
           checkOutDate: (parts[3] || '2026-07-23').trim(),
           rateTry: (parts[4] || '4200.00').trim(),
           tcknOrPassport: parts[5] ? parts[5].trim() : undefined
         };
       });
     }
     ```
  3. In `apps/edge-api-server/src/http-rpc-gateway.ts` (`case 'group-rooming-import'`, `lines 3312–3411`), validate every row against the same OOO, Lock-Off DAG (`LOCKED_BY_PARENT` / `LOCKED_BY_CHILD`), and date-overlap guards as `tape-chart-move` (`lines 3478–3575`). If a row conflicts, return HTTP `409` (`GROUP_ROOMING_UNIT_CONFLICT`) identifying the offending `row.unitNumber` and conflicting `reservationId` instead of silently overwriting `targetUnit.assignedReservationId`.

---

#### File 3: [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) (`lines 5185–5238`)

- **What is Broken (Verified at `portal-server.tsx:5185–5238`):**
  ```ts
  if (gwRes.status === 404 && pmsSubpath === 'look-to-book-quote') {
    const guestName = String(parsedBody['guestName'] ?? 'Prof. Dr. İlber Ortaylı');
    const roomCategory = String(parsedBody['roomCategory'] ?? 'THERMAL_SUITE');
    const baseNightly = parseMoneyAmountSafe('4850.00');
    const nights = 4;
    const gross = formatMoney2(baseNightly * nights);
    ...
    const assignedUnitNumber = '103';
  ```
  If the edge gateway returns `404` or is unreachable, `portal-server.tsx` fabricates a fake quote using floating-point math (`parseMoneyAmountSafe('4850.00') * 4`) and hardcodes `assignedUnitNumber = '103'`.
- **Exact Replacement Implementation:**
  Remove the hardcoded `4850.00 * 4` fallback in `portal-server.tsx:5185–5238`. Always forward `/api/pms/look-to-book-quote` directly to `gateway.handleRequest` (`case 'look-to-book-quote'` at `http-rpc-gateway.ts:3042–3293`), which uses `@panoptesh/kernel` `Money` and `computeEightStepHospitalityWaterfall`.

---

### 2.2 `PMS-03` Express Check-In, KBS Police Gate & Guest Profile Modal

#### File 4: [`apps/web-enterprise/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx) (`lines 1689–1733`, `1803–1811`) & [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`lines 1295–1448`)

- **What is Broken (Verified at `PMSScreens.tsx:1689–1733`, `1803–1811` & `hospitality-client-runtime.ts:1295–1448`):**
  1. **Hardcoded Bellboy Tag & Missing Action Attributes on `encode-keycard-btn` and `queue-room-sms-btn` (`PMSScreens.tsx:1689–1733`):**
     - `line 1691`: `PMS-08 Bellboy Custody Tag: #BB-2026-9041 (3 Luggage Items Staged in Vault)` is static text even when new bellboy tags are created.
     - `lines 1705–1711` (`data-testid="encode-keycard-btn"`) and `lines 1726–1732` (`data-testid="queue-room-sms-btn"`) have `onClick={props.onEncodeKeycard}` / `onClick={props.onSendQueueRoomSms}` (which are no-ops in SSR HTML) and **no `data-action` attributes**! Only `data-testid="complete-checkin-btn"` (`line 1715`) has `data-action="complete-express-checkin"`.
  2. **Guest Profile Modal (`openGuestProfileModal`) Does Not Pass Current `vipTier`, `sharers`, or `routingRule` (`PMSScreens.tsx:1803–1811`):**
     ```tsx
     <button
       type="button"
       className="btn btn-secondary btn-xs mr-1"
       data-action="open-guest-profile-modal"
       data-reservation-id={item.id}
       data-guest-name={item.guestName}
     >
       Edit Profile
     </button>
     ```
     Because `data-vip-tier`, `data-sharers`, `data-routing-rule`, and `data-special-trace` are omitted from the button, clicking `Edit Profile` always resets the modal fields (`hospitality-client-runtime.ts:1300–1306`) back to hardcoded defaults (`VIP_2_GOLD`, `'Derya Aksoy:10000000146'`, `'ROUTE_ROOM_TAX_TO_COMPANY_WIN2'`) even after the user has just updated them!

- **Exact Replacement Implementation:**
  1. In `PMSScreens.tsx:1705–1732`, add `data-action="encode-kale-keycard"` (`data-room-number={assignedRoom}`) to `data-testid="encode-keycard-btn"` (wired to `POST /api/hardware/keycard/encode`) and `data-action="trigger-queue-room-sms"` (`data-room-number={assignedRoom}`, `data-reservation-id={pnr}`) to `data-testid="queue-room-sms-btn"`.
  2. In `PMSScreens.tsx:1803–1811`, pass all current profile attributes on the button:
     ```tsx
     <button
       type="button"
       className="btn btn-secondary btn-xs mr-1"
       data-action="open-guest-profile-modal"
       data-reservation-id={item.id}
       data-guest-name={item.guestName}
       data-vip-tier={item.vipTier ?? activeVipTier}
       data-sharers={item.sharers ?? ''}
       data-routing-rule={item.routingRule ?? activeRoutingRule}
       data-special-trace={item.specialTrace ?? ''}
     >
       Edit Profile
     </button>
     ```
     And in `openGuestProfileModal` (`hospitality-client-runtime.ts:1420–1438`), after `POST /api/pms/guest-profile-update` succeeds, update the trigger button's `data-vip-tier`, `data-sharers`, `data-routing-rule`, and `data-special-trace` attributes in the DOM so reopening the modal preserves the saved state.

---

### 2.3 `PMS-05` Multi-VKN 4-Window Split Folio Studio & Statutory PDF Invoice Engine

#### File 5: [`apps/web-enterprise/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx) (`lines 1875–1882`, `2090–2155`)

- **What is Broken (Verified at `PMSScreens.tsx:1875–1882` & `2130–2148`):**
  1. **Folio ID Mismatch Between Action Buttons (`lines 2130–2148`):**
     - `line 2134` (`data-testid="pms-05-split-transfer-btn"`): sets `data-folio-id="FOL-001"`
     - `line 2143` (`data-testid="post-folio-charge-btn"`): sets `data-folio-id="FOLIO-1001"`
     - `hospitality-client-runtime.ts:1455` (`openFolioSplitTransferModal`): defaults to `var folioId = String(data.folioId || 'FOLIO-1001');`
     - `http-rpc-gateway.ts:3639, 3713, 3802`: defaults to `const folioId = String(body['folioId'] ?? 'FOL-001');`
     Because `post-folio-charge-btn` posts to `FOLIO-1001` while `pms-05-split-transfer-btn`, `settle-payment`, and `void-rebate` mutate `FOL-001`, charges posted via `post-folio-charge-btn` land in a different folio key in `synchronizer.state.liveFolios` than split/transfer/settle/void operations!
  2. **Static `DEFAULT_TAX_WATERFALL` (`lines 1875–1882`):**
     ```ts
     export const DEFAULT_TAX_WATERFALL: FolioTaxWaterfallView = {
       grossAmount: '14000.00',
       discountAmount: '1400.00',
       netTaxableBase: '12600.00',
       accommodationTax2Pct: '252.00',
       vatAmount: '1764.00',
       grandTotal: '14616.00',
     };
     ```
     Note that even the static math is wrong (`10%` KDV on `12,600.00` is `1,260.00`, not `1,764.00` which was `14%`), and it never recomputes when line items are posted, split, voided, or settled.

- **Exact Replacement Implementation:**
  1. Standardize all `PMS-05` buttons, modals, and gateway handlers on `FOL-001` (and normalize `'FOLIO-1001'` to `'FOL-001'` inside `synchronizer.resolveFolio('FOL-001')` so both aliases resolve to the exact same `LiveFolioState` object).
  2. Compute `taxWaterfall` dynamically in `NWindowFolioScreen` using `computeEightStepHospitalityWaterfall` from `@panoptesh/kernel` over the active folio's live line items (`netTaxableBase`, `2%` Konaklama Vergisi, `10%` KDV, `grandTotal`).

---

#### File 6: [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`lines 1540–1675`)

- **What is Broken (Verified at `hospitality-client-runtime.ts:1540–1675`):**
  1. **`SPLIT_BY_PERCENT` & `SPLIT_BY_EXACT_TRY` DOM Update Leaves Source Row Unchanged and Copies Full Un-Split Amount (`lines 1548–1574`):**
     ```js
     if (targetTable) {
       var tr = document.createElement('tr');
       tr.setAttribute('data-line-id', lineId + '-XFER');
       tr.setAttribute('data-live-mutated', 'true');
       tr.innerHTML =
         '<td class="py-1 font-mono whitespace-nowrap">11-12 · ' + lineId + '</td>' +
         '<td class="py-1 pr-1">' + description + ' (' + modeVal + ' from Win #' + srcWinVal + ')</td>' +
         '<td class="py-1 font-mono text-right text-slate-100">' + amtVal + '</td>';
       targetTable.appendChild(tr);
     }

     if (modeVal === 'TRANSFER_WINDOW' && srcWinVal !== tgtWinVal) {
       var sourceRow = document.querySelector(
         '#folio-window-table-' + srcWinVal + ' tr[data-line-id="' + lineId + '"], ' +
         '[data-testid="folio-window-' + srcWinVal + '"] tr[data-line-id="' + lineId + '"]'
       );
       if (sourceRow) {
         sourceRow.remove();
       }
     }
     ```
     When `modeVal === 'SPLIT_BY_PERCENT'` (e.g., `50%` of `1250.00 TRY` = `625.00 TRY`), the client runtime:
     - Appends the full `amtVal` (`1250.00`) instead of `rData.transferredAmountTry` (`625.00`) to `targetTable`,
     - Leaves the source row in `srcWinVal` at `1250.00` instead of updating its amount cell to `625.00`,
     - Never updates the source window balance badge or target window balance badge (`folio-win-${win}-balance`).
  2. **Payment Modal (`openFolioPaymentModal`) Lacks `fxAmount` Input Field (`lines 1590–1668`):**
     ```js
     '  <div class="panoptesh-modal-grid">',
     '    <div class="panoptesh-modal-field">',
     '      <label>FX Currency</label>',
     '      <select name="fxCurrency" id="panoptesh-fp-fx-curr" data-testid="folio-pay-fx-currency">',
     ...
     '    <div class="panoptesh-modal-field">',
     '      <label>TCMB Exchange Rate</label>',
     '      <input type="text" name="tcmbExchangeRate" id="panoptesh-fp-fx-rate" data-testid="folio-pay-fx-rate" value="' + tcmbExchangeRate + '" />',
     '    </div>',
     '  </div>',
     ```
     There is **no `fxAmount` input field** in the modal form, and `postJson('/api/pms/folio-settle-payment', ...)` (`lines 1656–1667`) never sends `fxAmount` or auto-calculates `amountTry = fxAmount * tcmbExchangeRate` when `tenderType === 'FX_CASH'`.

- **Exact Replacement Implementation (`hospitality-client-runtime.ts`):**
  1. In `openFolioSplitTransferModal` (`lines 1541–1585`), use the server-returned `rData.transferredAmountTry` and `rData.remainingSourceAmountTry` (or integer kuruş calculation `Math.round(rawKurus * pctVal / 100)`) to:
     - Render `transferredAmountTry` in the new row appended to `targetTable`,
     - Remove `sourceRow` when `modeVal === 'TRANSFER_WINDOW'`, or update `sourceRow`'s amount `<td>` to `remainingSourceAmountTry` when `modeVal === 'SPLIT_BY_PERCENT'` or `'SPLIT_BY_EXACT_TRY'`,
     - Update both `[data-testid="folio-win-' + srcWinVal + '-balance"]` and `[data-testid="folio-win-' + tgtWinVal + '-balance"]` from `rData.windows`.
  2. In `openFolioPaymentModal` (`lines 1600–1668`), add `<input type="text" name="fxAmount" id="panoptesh-fp-fx-amount" data-testid="folio-pay-fx-amount" value="0.00" />`, wire an input listener that computes `amountTry = (Math.round(parseFloat(fxAmount) * 100) * Math.round(parseFloat(tcmbExchangeRate) * 10000) / 1000000).toFixed(2)` when `tenderType === 'FX_CASH'`, and include `fxAmount` in the `POST /api/pms/folio-settle-payment` payload.

---

#### File 7: [`apps/web-enterprise/src/portal-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx) (`lines 5502–5540`)

- **What is Broken (Verified at `portal-server.tsx:5502–5540`):**
  ```ts
  if (docSubpath === 'pdf-download') {
    const queryIdx = req.url.indexOf('?');
    const qs = queryIdx >= 0 ? req.url.slice(queryIdx + 1) : '';
    const params = new URLSearchParams(qs);
    const docType = params.get('type') ?? 'FOLIO_INVOICE';
    const windowNo = params.get('window') ?? '1';
    const sellerVkn = params.get('vkn') ?? '9990001111';
    const bizDate = params.get('date') ?? '2026-11-12';

    const pdfContent = [
      '%PDF-1.4',
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
      '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
      '3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >> endobj',
      '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
      `5 0 obj << /Length 180 >> stream\nBT /F1 12 Tf 40 740 Td (PANOPTESH STATUTORY ${docType} - WIN ${windowNo} - ${sellerVkn} - ${bizDate}) Tj 0 -20 Td (GIB E-FATURA / E-ARSIV UBL-TR 1.2.1 VERIFIED) Tj ET\nendstream endobj`,
      'trailer << /Root 1 0 R >>',
      '%%EOF',
    ].join('\n');
  ```
  `portal-server.tsx` intercepts `/documents/pdf-download` **before** forwarding to `gateway.handleRequest` (`http-rpc-gateway.ts:4325`, which has the real multi-page byte-accurate PDF builder) and returns an invalid PDF string with:
  - Hardcoded `/Length 180` that does not match the actual stream byte length,
  - **No `xref` table and no `startxref` byte offset**,
  - **Zero folio line items, tax waterfall rows, or Night Audit figures**.
- **Exact Replacement Implementation (`portal-server.tsx:5502–5540`):**
  Delete the dummy inline `pdfContent` block in `portal-server.tsx:5502–5540` and proxy `/documents/pdf-download` directly to `gateway.handleRequest` (`handleDocumentPdfDownloadRoute` in `http-rpc-gateway.ts`), which queries live folio window line items and generates a valid PDF-1.4 document with exact byte offsets in `xref` and `startxref`.

---

### 2.4 `PMS-10` 13-Stage Night Audit Console & Pre-Flight Exception Gates

#### File 8: [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`lines 3930–4202`) & [`apps/web-enterprise/src/screens/PMSScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx) (`lines 3014–3042`)

- **What is Broken (Verified at `http-rpc-gateway.ts:3953–4025`, `4090–4202` & `PMSScreens.tsx:3014–3042`):**
  1. **`EXECUTE_EOD_ROLLOVER` Does Not Enforce Unresolved Pre-Flight Exceptions (`http-rpc-gateway.ts:4013–4025`):**
     ```ts
     } else if (actionType === 'EXECUTE_EOD_ROLLOVER') {
       synchronizeRouterExecutionWithLiveState(
         effectiveTenantId,
         'nightAudit',
         'executeNightAuditRollover',
         {
           ...body,
           tenantId: effectiveTenantId,
           ...(nextBusinessDate ? { nextBusinessDate } : {}),
         },
         {},
       );
     }
     ```
     If `discrepancies` still has rows with `status === 'OPEN_EXCEPTION'`, or `dueInNoShows` has `status === 'PENDING_ARRIVAL'`, or `dueOuts` has `status === 'PENDING_DEPARTURE'`, `EXECUTE_EOD_ROLLOVER` proceeds anyway without blocking EOD rollover!
  2. **`ensureNightAuditPreFlightArrays` Seeds Static Hardcoded Exceptions Instead of Deriving Live State Conflicts (`http-rpc-gateway.ts:4118–4172`):**
     `ensureNightAuditPreFlightArrays` initializes static arrays (`DISC-204`, `DISC-104`, `RES-NRV-NOSHOW-01`, `RES-UNIT-104`) once and never scans `synchronizer.state.units` for newly created FO×HK Sleep/Skip conflicts (`foOccupancyStatus === 'OCCUPIED' && hkConditionStatus === 'VACANT_DIRTY'` or `foOccupancyStatus === 'VACANT' && hkConditionStatus === 'OCCUPIED_CLEAN'`) or `synchronizer.state.arrivals` for unchecked-in arrivals on `synchronizer.state.businessDate`.
  3. **Hardcoded `rateVarianceRows` in `NightAuditWizardScreen` (`PMSScreens.tsx:3014–3042`):**
     `rateVarianceRows` in `PMSScreens.tsx:3014–3042` is a static 3-item literal (`104`, `201`, `103`) that never reflects rate variances from live reservations in `synchronizer.state.liveReservations`.

- **Exact Replacement Implementation:**
  1. In `http-rpc-gateway.ts:4013–4025` (`actionType === 'EXECUTE_EOD_ROLLOVER'`), unless `body['forceOverride'] === true` (with an authorized manager reason), check:
     ```ts
     const openDiscrepancies = discrepancies.filter((d) => d.status === 'OPEN_EXCEPTION');
     const pendingNoShows = dueInNoShows.filter((n) => n.status === 'PENDING_ARRIVAL');
     const pendingDueOuts = dueOuts.filter((o) => o.status === 'PENDING_DEPARTURE');
     if (body['enforcePreFlightGate'] === true && (openDiscrepancies.length > 0 || pendingNoShows.length > 0 || pendingDueOuts.length > 0)) {
       return {
         status: 409,
         headers: { 'content-type': 'application/json' },
         body: {
           ok: false,
           error: 'NIGHT_AUDIT_PREFLIGHT_BLOCKED',
           openDiscrepanciesCount: openDiscrepancies.length,
           pendingNoShowsCount: pendingNoShows.length,
           pendingDueOutsCount: pendingDueOuts.length,
         },
       };
     }
     ```
  2. In `ensureNightAuditPreFlightArrays` (`http-rpc-gateway.ts:4090–4202`), dynamically merge any live units in `synchronizer.state.units` that exhibit a Sleep/Skip mismatch (`foOccupancyStatus` vs `hkConditionStatus`) and any live reservations in `synchronizer.state.liveReservations` with `checkInDate <= synchronizer.state.businessDate && status === 'CONFIRMED'` into `discrepancies` and `dueInNoShows`.
  3. In `PMSScreens.tsx:3014–3042`, derive `rateVarianceRows` from `synchronizer.state.liveReservations` combined with the baseline tariff table so new reservations with overridden rates appear automatically in Panel 4 (`Rate & Tariff Variance Audit`).

---

## 3. Verification & Acceptance Criteria for Layer 04

1. **`PMS-01` Tape Chart Panning & Colspan Invariant Test:**
   - Clicking `data-testid="tape-pan-next-btn"` shifts the 10 date headers by **`+7` days** (`2026-07-14` -> `2026-07-21`) and renders dynamic occupancy percentages computed from live unit bookings.
   - Moving or resizing a reservation bar in `PMS-01` rebalances `td.colSpan` across both the source row and target row so the sum of `td.colSpan` in every `.tape-timeline-row` equals `10`.
   - Pasting a 3-line CSV rooming list into `openGroupRoomingImportModal` creates 3 distinct reservations (`RES-GRP-...-01..03`) and rejects OOO/Lock-Off conflicting units with HTTP `409`.
2. **`PMS-03` Express Check-In & Guest Profile Persistence Test:**
   - Clicking `Edit Profile` (`open-guest-profile-modal`), saving a new `vipTier`, `sharers`, and `routingRule`, closing, and reopening `Edit Profile` displays the newly saved values.
   - Clicking `data-testid="encode-keycard-btn"` and `data-testid="queue-room-sms-btn"` dispatches live POST mutations and updates the DOM.
3. **`PMS-05` Multi-VKN Split Folio & Valid PDF Test:**
   - Posting a charge via `post-folio-charge-btn`, splitting it `50%` from Window 1 to Window 2 via `SPLIT_BY_PERCENT`, and settling Window 2 via `FX_CASH` (`100.00 EUR @ 37.5000 = 3750.00 TRY`) all operate on the same canonical `FOL-001` state, update both source (`50%` remaining) and target (`50%` transferred) table rows and window balance badges, and recompute the 8-step tax waterfall.
   - Downloading `/documents/pdf-download?type=FOLIO_INVOICE&window=1` from `portal-server.tsx` (`:3000`) returns a valid PDF-1.4 binary containing a real `xref` table, `startxref` byte offset, and the actual live line items from Window 1.
4. **`PMS-10` Night Audit Pre-Flight Gate & Rollover Test:**
   - Resolving discrepancies (`RESOLVE_DISCREPANCY`), charging/reinstating no-shows (`PROCESS_NO_SHOW`), resolving due-outs (`RESOLVE_DUE_OUT`), and executing `EXECUTE_EOD_ROLLOVER` advances `businessDate`, posts nightly room + tax entries to every checked-in folio, and maintains a `0.00 TRY` `FIN-02` Trial Balance variance.
