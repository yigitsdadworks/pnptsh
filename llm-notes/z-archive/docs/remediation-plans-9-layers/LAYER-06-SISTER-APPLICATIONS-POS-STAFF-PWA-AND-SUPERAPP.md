# LAYER 06: SISTER APPLICATIONS (`pos-kds-terminal`, `staff-mobile-pwa`, `guest-owner-superapp`) — ZERO-CONTEXT REMEDIATION BLUEPRINT

> **Carbon Blind Audit Score:** `25% Complete / 75% Missing or Stubbed`  
> **Target Completion:** `100% Production-Grade Sister Applications (Touch POS & Course KDS :4101, Offline Staff Mobile PWA :4102, Guest & Devremülk Owner SuperApp :4103)`  
> **Primary Files Modified:**
> - [`apps/pos-kds-terminal/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/index.ts) (`731 lines`)
> - [`apps/pos-kds-terminal/src/pos-kds-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/pos-kds-server.tsx) (`1,366 lines`)
> - [`apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx) (`1,408 lines`)
> - [`apps/staff-mobile-pwa/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/index.ts) (`1,171 lines`)
> - [`apps/staff-mobile-pwa/src/staff-pwa-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/staff-pwa-server.tsx) (`1,224 lines`)
> - [`apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx) (`1,458 lines`)
> - [`apps/guest-owner-superapp/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/index.ts) (`1,047 lines`)
> - [`apps/guest-owner-superapp/src/guest-superapp-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/guest-superapp-server.tsx) (`1,852 lines`)
> - [`apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx) (`1,330 lines`)
> - [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`3,025 lines`)

---

## 1. Executive Summary of Layer 06 Flaws

Layer 06 powers the three standalone operational sister applications that communicate with `apps/web-enterprise` (`:3000`) and `apps/edge-api-server` (`:4000`) via `/api/bridge/cross-app-event`:
1. **`apps/pos-kds-terminal` (`:4101`)**: `<2 ms` LAN Touch POS Workstation (`FNB-01`, `FNB-03`, `FNB-06`) & Course-Paced Kitchen KDS Expediter Wall (`FNB-02`, `FNB-04`).
2. **`apps/staff-mobile-pwa` (`:4102`)**: Field Staff Mobile PWA for Housekeeping 6-Stage Room Turnover (`OPS-02`), Minibar & Demirbaş Verification, Valet Dispatch (`OPS-03B`), and Thermal Pool Plant & CMMS Telemetry (`OPS-05`).
3. **`apps/guest-owner-superapp` (`:4103`)**: VIP Guest & Law 634 KMK Deeded Devremülk Co-Owner SuperApp (`APP-01`..`APP-08`, `OWN-01`..`OWN-04`).

Direct source-code inspection across all 9 files in Layer 06 revealed **15 specific defects** where the rich domain controllers in `src/index.ts` are bypassed by simplified HTTP handlers in `*-server.tsx` or static props in `src/screens/*.tsx`.

---

## 2. File-by-File Defect Inventory, Exact Line Numbers & Drop-In Replacement Code

### 2.1 `apps/pos-kds-terminal` (`:4101`) — Touch POS & Course-Paced KDS

#### File 1: [`apps/pos-kds-terminal/src/pos-kds-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/pos-kds-server.tsx) (`lines 206–210`, `460–485`, `530–565`, `691–772`, `854–908`, `1169–1201`)

- **What is Broken (Verified at `pos-kds-server.tsx`):**
  1. **Floor-Plan Table Click Updates Header Badge Only, Leaves Active Check Lines & Buttons Hardcoded to `CHK-101` (`lines 460–485` & `534–561`):**
     ```js
     var tblEl = target.closest('[data-table-select]');
     if (tblEl && !target.closest('button[data-action]') && !target.closest('a[href]')) {
       var tableCode = tblEl.getAttribute('data-table-code') || tblEl.getAttribute('data-table-select') || 'Table 14 (Terrace)';
       var checkId = tblEl.getAttribute('data-check-id') || 'CHK-101';
       ...
     ```
     Clicking a floor-plan table (`pos-floor-table-T14`, `T22`, `T08`, `VIP-CAB-3`) updates `[data-testid="active-table-badge"]` and `[data-testid="pos-active-check-meta"]`, and updates `[data-action="pos-split-check"]`, **but**:
     - Never updates `data-check-id` or `data-table-code` on `[data-action="pos-add-item"]` tiles, `[data-action="pos-fire-course"]` buttons, `[data-testid="pos-manager-void-btn"]`, or `[data-testid="nfc-charge-folio-btn"]` (which remain hardcoded to `CHK-101` at `PosAndKdsScreens.tsx:771, 782, 792, 872, 1106`),
     - Never re-renders `.check-lines-list`, `[data-testid="pos-check-total"]`, or `[data-testid="pos-split-subchecks-list"]` for the newly selected check!
  2. **`POST /api/pos/open-check` Overwrites `totalTryFormatted` and Items Instead of Appending & Accumulating with `Money` (`lines 692–772`):**
     ```ts
     const totalTryFormatted = String(
       body['totalTryFormatted'] ||
         (body['unitPriceTry'] ? `${body['unitPriceTry']} TRY` : '350.00 TRY'),
     );
     ...
     if (existingIdx >= 0) {
       check = {
         ...store.openChecks[existingIdx]!,
         ...
         totalTryFormatted: totalTryFormatted || store.openChecks[existingIdx]!.totalTryFormatted,
         items: items.length > 0 ? items : store.openChecks[existingIdx]!.items,
       };
     ```
     And in [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts#L2442-L2460), clicking a PLU tile (`[data-action="pos-add-item"]`) posts `{ checkId: 'CHK-101', itemName, unitPriceTry, totalTryFormatted: unitPriceTry + ' TRY' }`. Instead of **appending** the new `LivePosCheckItem` (with the selected `seatNumber` from `[data-testid="pos-seat-select"]` and active `modifiers` from `[data-testid^="pos-modifier-pill-"]`) to `store.openChecks[existingIdx].items` and adding `unitPriceTry` to the running check total with `Money`, `POST /api/pos/open-check` **replaces** the entire `items` array with a 1-element array and overwrites `totalTryFormatted` with a single item's price!
  3. **`POST /api/pos/open-check` & `POST /api/pos/settle-check` Bypass `TouchPosTerminalController.validatePluOrderLine` and `settleCheck` (`lines 692–772` & `854–908`):**
     `TouchPosTerminalController` in [`apps/pos-kds-terminal/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/index.ts#L193-L256) implements statutory KDV validation (`1%` / `10%` / `20%`), Law 4250 TAPDK minor (`< 18` years / `< 216` completed months) and alcohol-free zone guards, non-taxable `TIP_LIABILITY` separation, and 250 TRY offline wristband HMAC escrow verification—none of which are called by `/api/pos/open-check` or `/api/pos/settle-check` in `pos-kds-server.tsx`!
  4. **Modifier Pills Are Static `<span>` Badges & Hardcoded in Void Handler (`PosAndKdsScreens.tsx:832–841` & `pos-kds-server.tsx:560`):**
     `PosAndKdsScreens.tsx:832–841` renders `Medium-Rare`, `Gluten-Free`, `No-Garlic`, `Extra-Kaymak` as non-interactive `<span>` badges, and `pos-kds-server.tsx:560` hardcodes `modifiers: ['Medium-Rare', 'Extra-Kaymak']`.
  5. **`POST /api/kds/bump-ticket` Jumps Directly to `'BUMPED'` Without Corridor Timestamps (`pos-kds-server.tsx:1169–1201`):**
     `CoursePacedKitchenKdsController` in `apps/pos-kds-terminal/src/index.ts` defines the 5-stage state machine (`HOLD_COURSE -> FIRED_TO_STATION -> PREP_IN_PROGRESS -> EXPO_READY -> TABLE_DELIVERED`) with corridor timestamps (`fired_at`, `prep_started_at`, `expo_ready_at`, `table_delivered_at`), whereas `POST /api/kds/bump-ticket` simply mutates `ticket.status = 'BUMPED'`.
  6. **Service Worker `pos-outbox-sync` Is a No-Op (`pos-kds-server.tsx:206–210`):**
     `self.addEventListener('sync', (event) => { if (event.tag === 'pos-outbox-sync') { event.waitUntil(Promise.resolve()); } });` resolves immediately without draining queued offline POS mutations.

- **Exact Replacement Implementation (`pos-kds-server.tsx`, `PosAndKdsScreens.tsx`, `hospitality-client-runtime.ts`):**
  1. In `pos-kds-server.tsx:460–485` (`[data-table-select]` click handler), propagate the selected `checkId` and `tableCode` to all `[data-action="pos-add-item"]`, `[data-action="pos-fire-course"]`, `[data-action="pos-settle-check"]`, `[data-action="pos-split-check"]`, `[data-testid="pos-manager-void-btn"]`, and `[data-testid="nfc-charge-folio-btn"]` elements, and fetch `/api/pos/live-state` to re-render `.check-lines-list`, `[data-testid="pos-check-total"]`, and `[data-testid="pos-split-subchecks-list"]` for the newly selected table's check.
  2. Make `[data-testid^="pos-modifier-pill-"]` toggleable (`data-selected="true"` / `"false"`) on click, and when `[data-action="pos-add-item"]` is clicked, read the active `[data-testid="pos-seat-select"]` value and active modifier pills and send them to `POST /api/pos/open-check`.
  3. In `POST /api/pos/open-check` (`pos-kds-server.tsx:692–772`), invoke `TouchPosTerminalController.validatePluOrderLine` (enforcing KDV rates and TAPDK minor/zone alcohol rules; return HTTP `422 TAPDK_ALCOHOL_GUARD_REJECTED` on violation), **append** new items to `store.openChecks[existingIdx].items` (unless `body['replaceItems'] === true`), and recompute `totalTry` and `totalTryFormatted` by summing all line items minus `voidCompEntries` using `@panoptesh/kernel` `Money`.
  4. In `POST /api/kds/bump-ticket` (`pos-kds-server.tsx:1169–1201`), record corridor timestamps (`firedAtIso`, `prepStartedAtIso`, `expoReadyAtIso`, `tableDeliveredAtIso`) on each transition (`HOLD_COURSE -> FIRED_TO_STATION -> PREP_IN_PROGRESS -> EXPO_READY -> BUMPED`).

---

#### File 2: [`apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx) (`lines 524–545`, `922–969`, `1094–1125`, `1219–1308`)

- **What is Broken (Verified at `PosAndKdsScreens.tsx`):**
  1. **Active Check Panel Renders Static `orderLines` Prop Instead of `liveStore.openChecks[0].items` (`lines 524–533` & `922–969`):**
     `TouchPosTerminalScreen` computes `subtotalAccumulator`, `taxAccumulator`, and `grossAccumulator` exclusively from the static `orderLines = DEFAULT_ORDER_LINES` prop (`lines 524–533`) instead of the active check in `liveStore.openChecks`.
  2. **`simulate-wristband-tap-btn` and `pos-print-fiscal-btn` Have No `data-action` (`lines 1093–1100` & `1117–1124`):**
     In SSR HTML, `onClick={() => onWristbandTap?.(wristbandUid)}` and `onClick={onPrintFiscalReceipt}` are stripped by `renderToHtml`, leaving `simulate-wristband-tap-btn` and `pos-print-fiscal-btn` without dedicated `data-action` handlers.
  3. **Main KDS Grid (`data-testid="kds-tickets-grid"`) Renders Only Static `DEFAULT_KDS_TICKETS` (`lines 1165, 1219–1308`):**
     `CoursePacedKdsScreen` renders `tickets` (`DEFAULT_KDS_TICKETS`) in the main card grid (`lines 1219–1308`) and puts `liveTickets` (`liveStore.kdsTickets`) only in the bottom table (`data-testid="kds-screen-live-tickets"` at `line 1311`), with a static `SLA: 08:30` string (`line 1261`).

- **Exact Replacement Implementation (`PosAndKdsScreens.tsx`):**
  1. Derive `effectiveOrderLines` and `grossAccumulator` / `taxAccumulator` / `subtotalAccumulator` from the active check in `liveStore.openChecks` whenever `props.orderLines` is not explicitly overridden.
  2. Add `data-action="pos-simulate-wristband-tap"` (`data-wristband-id={wristbandUid}`) to `data-testid="simulate-wristband-tap-btn"` and `data-action="pos-settle-check"` (`data-check-id={primaryCheckId}`, `data-tender-type="SETTLED_OKC_FISCAL"`) to `data-testid="pos-print-fiscal-btn"`.
  3. In `CoursePacedKdsScreen` (`lines 1176–1308`), merge `liveStore.kdsTickets` into the primary `data-testid="kds-tickets-grid"` card board so newly fired courses from POS appear as full KDS ticket cards with bump buttons (`data-testid="kds-bump-btn-${ticket.ticketId}"`) and dynamic SLA elapsed timers.

---

### 2.2 `apps/staff-mobile-pwa` (`:4102`) — Housekeeping, Minibar, Valet, Pool Plant & CMMS

#### File 3: [`apps/staff-mobile-pwa/src/staff-pwa-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/staff-pwa-server.tsx) (`lines 104–108`, `664–730`, `907–983`) & [`apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx) (`lines 463–464`, `517–519`)

- **What is Broken (Verified at `staff-pwa-server.tsx` & `StaffMobileScreens.tsx`):**
  1. **`POST /api/staff/hk-room-status` Does Not Enforce `VALID_HK_6STAGE_TRANSITIONS` or CMMS Reclean Interlock (`staff-pwa-server.tsx:664–730`):**
     `HousekeepingMaidTaskController` in [`apps/staff-mobile-pwa/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/index.ts#L229-L237) defines the strict 6-stage state machine (`QUEUED -> STRIP_DONE -> CLEAN_STARTED -> CLEAN_DONE -> INSPECTOR_REQUESTED -> INSPECTED_PASSED / REJECTED_RECLEAN`) and the CMMS <-> HK Reclean Interlock (a room with an open `URGENT` or `OOO_BLOCKING` CMMS work order cannot transition to `INSPECTED` until the work order is resolved and recleaned). However, `POST /api/staff/hk-room-status` (`staff-pwa-server.tsx:664–730`) blindly accepts any `hkCondition` string without checking whether `store.cmmsWorkOrders` has an active blocking defect on that room (unless `body['forceInspectorOverride'] === true`) and without recording corridor timestamps (`strip_done_at`, `clean_started_at`, `clean_done_at`, `inspected_at`).
  2. **Hardcoded Effort-Credit Quota & Static Offline Queue Counter (`StaffMobileScreens.tsx:463–464, 517–519`):**
     - `line 464`: `offlineQueueCount = 3` is hardcoded in props and never reflects the live pending count in `OfflinePwaMutationOutbox` or `liveStore`.
     - `line 518`: `14.5 / 16.0 Credits — 2.5x Lock-Off Villa Multiplier Applied` is hardcoded instead of summing completed room effort credits (`1.0` standard, `1.5` suite, `2.5` lock-off villa) across `liveStore.roomTurnovers`.
  3. **Service Worker `staff-outbox-sync` Is a No-Op (`staff-pwa-server.tsx:104–108`):**
     `self.addEventListener('sync', (event) => { if (event.tag === 'staff-outbox-sync') { event.waitUntil(Promise.resolve()); } });` does not replay buffered offline mutations from `OfflinePwaMutationOutbox` / IndexedDB.

- **Exact Replacement Implementation (`staff-pwa-server.tsx` & `StaffMobileScreens.tsx`):**
  1. In `POST /api/staff/hk-room-status` (`staff-pwa-server.tsx:664–730`):
     - Record corridor timestamps on `room` (`cleanStartedAtIso`, `cleanDoneAtIso`, `inspectedAtIso`),
     - Recompute the maid's cumulative `completedEffortCredits` in `store` (`2.5` credits for Lock-Off Villas/Suites, `1.0` for standard rooms),
     - When `enforceCmmsInterlock: true` is passed and `hkCondition === 'INSPECTED'`, check `store.cmmsWorkOrders` for any unresolved `OOO_BLOCKING` work order on `roomNumber` and return HTTP `409 CMMS_HK_RECLEAN_INTERLOCK_ACTIVE` if blocked.
  2. Add `POST /api/staff/offline-outbox-sync` to `staff-pwa-server.tsx` backed by `OfflinePwaMutationOutbox` (`apps/staff-mobile-pwa/src/index.ts:80–223`) so offline mutations buffered in the PWA are replayed idempotently with `is_reconstructed: true` and update `offlineQueueCount` dynamically in `MaidRoomTurnoverScreen`.
  3. In `MaidRoomTurnoverScreen` (`StaffMobileScreens.tsx:496–525`), render live summed effort credits from `liveStore.roomTurnovers` (`${earnedCredits.toFixed(1)} / 16.0 Credits`) and live `offlineQueueCount`.

---

### 2.3 `apps/guest-owner-superapp` (`:4103`) — VIP Guest & Deeded Devremülk Co-Owner SuperApp

#### File 4: [`apps/guest-owner-superapp/src/guest-superapp-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/guest-superapp-server.tsx) (`lines 699–868`, `1271–1305`, `1377–1396`, `1620–1663`) & [`apps/guest-owner-superapp/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/index.ts) (`lines 424–465`)

- **What is Broken (Verified at `guest-superapp-server.tsx` & `apps/guest-owner-superapp/src/index.ts`):**
  1. **`POST /api/superapp/assembly-vote` Instantiates a Fresh `new DevremulkOwnerPortalController()` on Every Request (`guest-superapp-server.tsx:1377–1396`):**
     ```ts
     const controller = new DevremulkOwnerPortalController();
     controller.castAssemblyBallot({
       ballotId,
       ownerId: voterOwnerId,
       agendaItemId: resolutionId,
       vote,
       arsaPayi: arsaShare,
       isBoardMember,
     });
     const tally = controller.tallyAssemblyVote(resolutionId, totalOwners, {
       agendaType,
       enforceKmkArt31Caps: true,
     });
     ```
     Because a brand-new `DevremulkOwnerPortalController` is instantiated per HTTP request and discarded right after, `controller.tallyAssemblyVote` only sees **the single ballot cast in that request** (`totalBallotsCast: 1`)! It never replays existing ballots in `store.assemblyBallots` for `resolutionId`, so multi-owner cumulative voting, the `40%` single-proxy cap across multiple proxy ballots (`Law 634 KMK Art. 31/2`), and cumulative double-majority quorum (`>50%` headcount AND `>50%` Arsa Payı) across multiple requests can never accumulate!
  2. **Legacy `/api/superapp/book-bath` Endpoint Bypasses the 5D GiST & Geothermal Concurrency Solver (`guest-superapp-server.tsx:1620–1663`):**
     While `POST /api/superapp/book-thermal-bath` (`lines 1467–1603`) enforces GiST slot overlap exclusion (`409 SLOT_ALREADY_BOOKED_GIST_EXCLUSION`), concurrent geothermal header refill capacity (`409 GEOTHERMAL_HEADER_REFILL_CAPACITY_EXCEEDED`), 25-minute hydro-sanitization turnaround, and Folio Window 2 `Money` posting, the legacy endpoint `POST /api/superapp/book-bath` (`lines 1620–1663`) bypasses all of those checks, does not append to `store.bathBookings`, and does not update `store.folioBalanceTry`!
  3. **`POST /api/superapp/aidat-mahsup` Uses Raw `Decimal` Instead of `DevremulkOwnerPortalController.generateAidatMahsupStatement` (`guest-superapp-server.tsx:1271–1320`):**
     `DevremulkOwnerPortalController.generateAidatMahsupStatement` in `apps/guest-owner-superapp/src/index.ts:525–615` uses zero-residual kuruş allocation (`Money.allocate`) for the 70/30 owner/operator split, 20% GVK Art. 94 Stopaj (`Code 041`), VUK Art. 234 Gider Pusulası, and Law 634 KMK Art. 20 5%/month overdue Aidat penalty (`calculateAidatBalanceWithInterest` at `index.ts:424–465`), whereas `guest-superapp-server.tsx:1271–1320` does raw `new Decimal(...)` multiplication without `Money` kuruş rounding or KMK Art. 20 overdue interest.
  4. **Duplicate Inline Click Listeners in `guest-superapp-server.tsx` (`lines 700–868`) vs `hospitality-client-runtime.ts` (`lines 2296–2439`):**
     `guest-superapp-server.tsx` embeds both `${renderHospitalityClientScriptTag('guest-superapp')}` AND a second `<script>` block (`lines 700–868`) that registers a capture-phase click listener duplicating `bathBtn` and `checkoutBtn` with slightly different styles.

- **Exact Replacement Implementation (`guest-superapp-server.tsx` & `GuestSuperAppScreens.tsx`):**
  1. Persist a per-tenant `DevremulkOwnerPortalController` instance on `LiveGuestOwnerSuperAppStore` (or replay all prior ballots for `resolutionId` from `store.assemblyBallots` into `controller` before calling `controller.tallyAssemblyVote`) so multi-ballot quorum (`totalBallotsCast`, `totalKabulOwners`, `totalKabulArsaPayi`, `1/3` owner cap, `40%` proxy cap, and board member `İbra` conflict-of-interest exclusion) accumulates accurately across all cast ballots.
  2. Delegate `POST /api/superapp/book-bath` (`lines 1620–1663`) to the exact same 5D GiST & geothermal header concurrency solver used by `POST /api/superapp/book-thermal-bath` (`lines 1467–1603`) so both routes enforce identical validation, 25-minute turnaround calculation, `store.bathBookings` persistence, and Folio Window 2 charge posting.
  3. In `POST /api/superapp/aidat-mahsup` (`lines 1271–1320`), use `@panoptesh/kernel` `Money` kuruş arithmetic (`Money.from(..., 'TRY')`) and support optional KMK Art. 20 overdue interest (`monthsOverdue * 5%`) via `DevremulkOwnerPortalController`.

---

## 3. Verification & Acceptance Criteria for Layer 06

1. **POS & KDS (`:4101`) End-to-End Verification:**
   - Selecting any table on `[data-testid="pos-interactive-floorplan"]`, toggling modifier pills, selecting Seat `2`, and tapping a PLU tile appends the item with its seat & modifiers to that table's check and increments `[data-testid="pos-check-total"]` using exact `Money` arithmetic.
   - Attempting to add a `20%` alcoholic PLU for a minor (`guestCompletedMonths < 216`) or an alcohol-free zone returns HTTP `422`.
   - Splitting a check via Hamilton-Hare waterfall (`/api/pos/split-check`), voiding an item with manager PIN `1234` (`/api/pos/void-or-comp-item`), downloading `/api/pos/adisyon-pdf`, firing courses to `/kds`, and bumping KDS tickets updates both `:4101` and `:3000` (`web-enterprise`) via `/api/bridge/cross-app-event`.
2. **Staff Mobile PWA (`:4102`) End-to-End Verification:**
   - Updating room turnover stages (`/api/staff/hk-room-status`), posting minibar items (`/api/staff/minibar-post`), logging pool telemetry (`/api/staff/pool-telemetry` with `< 1.0 ppm` free chlorine triggering automatic CMMS backwash interlock), creating CMMS work orders (`/api/staff/create-cmms-ticket`), and logging preventive maintenance (`/api/staff/log-preventive-maintenance`) dynamically updates effort-credit totals and synchronizes to `:3000`.
3. **Guest & Owner SuperApp (`:4103`) End-to-End Verification:**
   - Casting multiple General Assembly ballots (`/api/superapp/assembly-vote`) accumulates `totalBallotsCast` and `totalKabulArsaPayi` across requests while enforcing Law 634 KMK Art. 31 `1/3` voting cap, `40%` proxy cap, and board `İbra` exclusion.
   - Booking a 5D thermal family bath slot (`/api/superapp/book-thermal-bath` or `/api/superapp/book-bath`) enforces 409 GiST slot overlap and 4-header geothermal refill limits, charges Folio Window 2, and updates `[data-testid="folio-balance-badge"]`.
   - Executing 1-click Express Checkout (`/api/superapp/express-checkout`) zeroes the folio balance, stages the GİB e-Arşiv invoice, and serves valid binary PDF-1.4 statements at `/api/superapp/documents/pdf`.
