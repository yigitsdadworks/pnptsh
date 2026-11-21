# Sprint 22 (`Wave 66`) — True Multi-Booking Date × Room Tape Chart (`PMS-01`), Server-Backed Date Panning & Unified Look-to-Book Reservation Card (`PMS-02/03`)

**Target Blockers Closed:** Carbon Audit Blocker #5 (`PMS-01` `panTapeChartDates` header-only text rewrite, 1-booking-per-row limit, `Jul 14` vs `Nov 12` date schism, horizontal drop date ignored) & Blocker #6 (Missing Look-to-Book availability search wizard, unified tabbed *Rezervasyon Kartı*, and group rooming-list bulk import).  
**Concurrency:** Max 2 Hydrogen (`medium` effort) subagents (`Subagent 66-A` and `Subagent 66-B`).

---

## 1. Forbidden Shortcuts & Anti-Hallucination Rules (MANDATORY)

1. **FORBIDDEN:** Rewriting `<th>` header labels in `panTapeChartDates()` without querying or shifting reservation bars (`packages/ui/src/hospitality-client-runtime.ts:1039-1084`). Clicking `◀ Prev 7d`, `Today`, or `Next 7d ▶` MUST call `GET /api/pms/tape-chart-grid?startDate=YYYY-MM-DD&days=10` (or navigate with `?screen=PMS-01&startDate=YYYY-MM-DD`) and re-render the `<tbody data-testid="pms-01-blokaj-tbody">` cells so reservations only appear in the date columns matching their actual `[checkInDate, checkOutDate)` interval!
2. **FORBIDDEN:** Limiting a room row in `TapeChartScreen` (`PMSScreens.tsx:393-408`) to a single `resId` / `startCol` / `spanCols` property. Every room row MUST accept `bookings: ReadonlyArray<TapeChartBookingSpan>`, allowing **2 or more non-overlapping reservations on the same room row** within the 10-day window (e.g., Unit `101` having an early stay `Day 0..1` and a second stay `Day 2..6`, or a moved reservation sharing a row with another non-overlapping stay on different dates)!
3. **FORBIDDEN:** Ignoring the horizontal drop date `targetDate` when a reservation bar is dropped onto a `.tape-drop-cell[data-drop-unit][data-drop-date]` (`hospitality-client-runtime.ts:1440-1446`). When dropped on a cell with `data-drop-date`, `handleDrop` MUST compute the stay's night count (`nights =checkOut - checkIn`), set `newCheckInDate = dropDate`, `newCheckOutDate = dropDate + nights`, send those new dates to `POST /api/pms/tape-chart-move`, and re-render the row cells with accurate `colSpan`s!
4. **FORBIDDEN:** Any `.toNumber(`, `parseFloat(`, `Number(`, or `Math.round(` in non-test source files (`Arch Rule 6`).

---

## 2. Subagent 66-A Specification (`apps/edge-api-server/src/http-rpc-gateway.ts` & `apps/web-enterprise/src/screens/PMSScreens.tsx` Tape Chart + Look-to-Book)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx` (Lines `1–1550`: `TapeChartScreen` and `ExpressCheckInScreen`)
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/__tests__/web-enterprise-screens.test.tsx`

### Step-by-Step Implementation Instructions

1. **Add Server-Backed Tape Chart Date-Horizon API, Look-to-Book Availability Search API & Group Rooming-List Import API in `apps/edge-api-server/src/http-rpc-gateway.ts`:**
   - **`GET /api/pms/tape-chart-grid?startDate=YYYY-MM-DD&days=10`**:
     - Generates the `days` (default `10`) date column headers starting at `startDate` (defaulting to `'2026-07-14'` or `state.businessDate`).
     - Collects all units and all reservations (both canonical resort stays and `state.liveReservations`) and maps **every reservation that overlaps `[startDate, endDate)`** onto its assigned unit row as an array `bookings: Array<{ resId, guestName, checkInDate, checkOutDate, startCol, spanCols, statusClass, barLabel, metaLabel }>`, supporting **multiple bookings per room row**!
     - Returns `{ ok: true, startDate, endDate, dateColumns, rows }`.
   - **`POST /api/pms/look-to-book-quote`**:
     - Accepts `{ checkInDate: string; checkOutDate: string; adults: number; childAgesMonths?: number[]; roomCategory?: string; ratePlanCode?: string; guestName?: string; bookNow?: boolean }`.
     - Computes available units from `state.units` (excluding `OUT_OF_ORDER`, `LOCKED_BY_PARENT`, `LOCKED_BY_CHILD`, and overlapping bookings), computes the exact 8-step Turkish hospitality tax waterfall & child completed-month supplement using `@panoptesh/kernel` `Money`, and if `bookNow === true`, creates the new reservation in `state.liveReservations` and assigns the best-fit unit!
   - **`POST /api/pms/group-rooming-import`**:
     - Accepts `{ groupCode: string; agencyName: string; rows: ReadonlyArray<{ guestName: string; unitNumber: string; checkInDate: string; checkOutDate: string; rateTry: string; tcknOrPassport?: string }> }`.
     - Bulk-creates reservations in `state.liveReservations` for every row in the group rooming list, updates room occupancy statuses, schedules async PostgreSQL write-through, and returns `{ ok: true, groupCode, importedCount: rows.length, reservationIds }`.

2. **Rebuild `TapeChartScreen` (`PMSScreens.tsx`) for Multi-Booking Rows & Dynamic Date Horizons:**
   - Refactor `blokajTimelineRows` in `TapeChartScreen` so each room row has `bookings: Array<TapeChartBookingSpan>` instead of a single `startCol`/`spanCols`.
   - Seed Unit `'101'` with **2 non-overlapping bookings on the same row** (e.g., `RES-NRV-EARLY-101` on `Jul 14–Jul 15` (`col 0`, `span 1`) AND `RES-NRV-ARRIVAL-01` `Prof. Dr. İrem Çelik` on `Jul 15–Jul 19` (`col 1`, `span 4`)) so multi-booking rendering per row is proven out-of-the-box!
   - In the `<tr>` cell loop for each room row: iterate `colIdx = 0` to `stayDateColumns.length - 1`; if any booking in `row.bookings` has `startCol === colIdx`, render `<td colSpan={booking.spanCols}>` with that booking's draggable `.tape-res-bar`, and advance `colIdx += booking.spanCols - 1`; otherwise render an empty `.tape-drop-cell` `<td data-drop-unit={row.unitCode} data-drop-date={col.date}>`.

3. **Add Unified ElektraWeb-Style *Rezervasyon Kartı* & Look-to-Book / Group Rooming Importer on `PMS-01` & `PMS-03` (`PMSScreens.tsx`):**
   - Add a **Unified Look-to-Book Availability & Rate Quote Bar + Group Rooming List Importer** (`data-testid="pms-look-to-book-panel"`, `data-testid="pms-group-rooming-import-btn"`) on `PMS-01` and `PMS-03` allowing receptionists to search dates/adults/child-months, preview live Lock-Off availability & 8-step tax quotes, book in 1 click, or import a multi-room Group Rooming List.

---

## 3. Subagent 66-B Specification (`packages/ui/src/hospitality-client-runtime.ts` & `apps/web-enterprise/src/portal-server.tsx`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/__tests__/ui-components.test.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx`

### Step-by-Step Implementation Instructions

1. **Upgrade `panTapeChartDates(deltaDays)` in `packages/ui/src/hospitality-client-runtime.ts` to Fetch & Re-Render Real Date-Shifted Bookings:**
   - In `panTapeChartDates(deltaDays)`:
     - Compute the new `startDate` ISO string (`YYYY-MM-DD`) and `endDate` ISO string.
     - Synchronously update the `.tape-date-header-cell` `<th>` labels and `data-testid="tape-horizon-range-label"`.
     - Trigger an async `fetch('/api/pms/tape-chart-grid?startDate=' + encodeURIComponent(firstIso) + '&days=10')` that, when `{ ok: true, dateColumns, rows }` resolves, dynamically rebuilds the timeline `<td>` cells inside each `tr[data-unit-row]` so reservation bars shift horizontally to their true `startCol` / `spanCols` for `newStartDate` (or disappear if outside the 10-day window)!
     - **CRITICAL TEST-COMPATIBILITY GUARD (`packages/ui/src/__tests__/ui-components.test.tsx:958-966`):** `panTapeChartDates(deltaDays)` MUST still return `{ offsetDays: tapeHorizonOffsetDays, startDate: firstIso, endDate: lastIso, rangeLabel: rangeLabel, gridFetchPromise: fetchPromise }` **synchronously** so existing synchronous assertions in `ui-components.test.tsx:958-966` (`const panRes = ui.panTapeChartDates(3); expect(panRes.offsetDays).toBe(3)`) pass without modification!
2. **Fix Horizontal + Vertical Drag-and-Drop (`handleDrop` & `moveTapeChartReservation`) in `hospitality-client-runtime.ts`:**
   - When a `.tape-res-bar` is dropped onto `.tape-drop-cell[data-drop-unit][data-drop-date]`:
     - Extract both `targetUnitId = dropTarget.getAttribute('data-drop-unit')` and `targetDropDate = dropTarget.getAttribute('data-drop-date')`.
     - If `targetDropDate` is present and valid (`YYYY-MM-DD`), calculate the reservation's duration in days (`durationDays`) from `dragState.checkInDate` and `dragState.checkOutDate`, set `newCheckInDate = targetDropDate`, and compute `newCheckOutDate = addDaysIso(targetDropDate, durationDays)`.
     - Send `{ reservationId, sourceUnitId, targetUnitId, checkInDate: newCheckInDate, checkOutDate: newCheckOutDate }` to `POST /api/pms/tape-chart-move`, and rebuild the source and target `<tr data-unit-row>` `<td>` cells with proper `colSpan`s so table column alignment is never corrupted!
3. **Add `PanopteshUI.openLookToBookModal()` & `PanopteshUI.openGroupRoomingImportModal()` in `hospitality-client-runtime.ts`:**
   - Wire `[data-action="open-look-to-book-modal"]` and `[data-action="open-group-rooming-modal"]` to interactive modals that call `POST /api/pms/look-to-book-quote` and `POST /api/pms/group-rooming-import`.
   - Ensure `/api/pms/tape-chart-grid`, `/api/pms/look-to-book-quote`, and `/api/pms/group-rooming-import` are routed cleanly in `apps/web-enterprise/src/portal-server.tsx`.

---

## 4. Sprint 22 Verification & Commit Gate

```bash
pnpm --filter @panoptesh/ui build && pnpm typecheck && pnpm --filter @panoptesh/ui test && pnpm --filter @panoptesh/edge-api-server test && npx vitest run apps/web-enterprise/src/__tests__/web-enterprise-screens.test.tsx apps/web-enterprise/src/__tests__/portal-server.test.tsx tests/arch/arch.test.ts
```
- **Mandatory Positive & Negative Checks:**
  1. Unit `101` on `PMS-01` MUST render `>= 2` non-overlapping `.tape-res-bar` elements on the same `<tr data-unit-row="101">`.
  2. Calling `GET /api/pms/tape-chart-grid?startDate=2026-07-16&days=10` MUST shift `RES-NRV-ARRIVAL-01`'s `startCol` and `spanCols` relative to `2026-07-16` (and calling `startDate=2026-08-01` must show `0` bars for July bookings).
  3. Calling `POST /api/pms/group-rooming-import` with 3 rooming-list guests MUST create all 3 reservations in live state.
