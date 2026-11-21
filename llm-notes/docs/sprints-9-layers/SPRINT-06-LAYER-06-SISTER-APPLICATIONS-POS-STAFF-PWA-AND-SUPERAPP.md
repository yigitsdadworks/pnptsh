# SPRINT 06 — LAYER 06: SISTER APPLICATIONS (`pos-kds-terminal`, `staff-mobile-pwa`, `guest-owner-superapp`)
**Execution Mode**: **SINGLE SEQUENTIAL HYDROGEN (`medium`) SUBAGENT — ZERO CONCURRENCY**  
**Order in Sequence**: **Sprint 6 of 9** (Starts ONLY after `SPRINT-05` passes all gates; must complete before `SPRINT-07` starts)  
**Companion Remediation Blueprint**: [`docs/remediation-plans-9-layers/LAYER-06-SISTER-APPLICATIONS-POS-STAFF-PWA-AND-SUPERAPP.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-06-SISTER-APPLICATIONS-POS-STAFF-PWA-AND-SUPERAPP.md)  
**Target Integrity**: `62%` → `100%`

---

## 1. Mission Brief for the Single Hydrogen Executor Subagent

You are the sole executor subagent running on `/Users/yigithurulas/Desktop/panoptes-hotel` for **Sprint 06 (Layer 06)**. No other subagents are running concurrently.

Your mission is to bring **Layer 06 (Sister Applications: `:4101` Touch POS & Course-Paced KDS, `:4102` Offline Staff Mobile PWA, and `:4103` VIP Guest & Law 634 KMK Devremülk Co-Owner SuperApp)** from `62%` to `100%` production parity.

### Mandatory Pre-Read Before Making Any Edit
Before editing any file, read:
1. [`docs/remediation-plans-9-layers/LAYER-06-SISTER-APPLICATIONS-POS-STAFF-PWA-AND-SUPERAPP.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-06-SISTER-APPLICATIONS-POS-STAFF-PWA-AND-SUPERAPP.md) (all 168 lines)
2. Every target file range listed in Tasks `6.1` through `6.3`.

### Strict Architectural Laws for Sprint 06
- **Zero Single-Item Check Overwrite**: In `:4101` `POST /api/pos/open-check`, tapping a PLU tile MUST append the new `LivePosCheckItem` (with selected seat & modifier pills) to `store.openChecks[existingIdx].items` and accumulate the check total using `@panoptesh/kernel` `Money` arithmetic instead of replacing `items` with a 1-element array.
- **Zero Per-Request Assembly Vote Amnesia**: In `:4103` `POST /api/superapp/assembly-vote`, replay all prior ballots from `store.assemblyBallots` for `resolutionId` into `DevremulkOwnerPortalController` (or maintain a persistent per-tenant controller) so multi-ballot quorum, `1/3` owner cap, `40%` proxy cap, and board member `İbra` conflict-of-interest exclusion accumulate across multiple requests.
- **Zero Bypass of 5D GiST & Geothermal Concurrency**: Both `POST /api/superapp/book-thermal-bath` and `POST /api/superapp/book-bath` on `:4103` must execute the exact same 5D GiST overlap & 4-header geothermal concurrency solver.

---

## 2. Exclusive File Ownership List for Sprint 06

You have exclusive read/write ownership of these 10 files:

| # | File Path | Current Lines | Defect ID |
| :--- | :--- | :--- | :--- |
| 1 | [`apps/pos-kds-terminal/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/index.ts) | `731` | Task 6.1 |
| 2 | [`apps/pos-kds-terminal/src/pos-kds-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/pos-kds-server.tsx) | `1,366` | Task 6.1 |
| 3 | [`apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx) | `1,408` | Task 6.1 |
| 4 | [`apps/staff-mobile-pwa/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/index.ts) | `1,171` | Task 6.2 |
| 5 | [`apps/staff-mobile-pwa/src/staff-pwa-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/staff-pwa-server.tsx) | `1,224` | Task 6.2 |
| 6 | [`apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx) | `1,458` | Task 6.2 |
| 7 | [`apps/guest-owner-superapp/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/index.ts) | `1,047` | Task 6.3 |
| 8 | [`apps/guest-owner-superapp/src/guest-superapp-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/guest-superapp-server.tsx) | `1,852` | Task 6.3 |
| 9 | [`apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx) | `1,330` | Task 6.3 |
| 10 | [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) | `3,025` (`L2296–2560`) | Tasks 6.1, 6.3 |

---

## 3. Step-by-Step Sequential Execution Tasks

Execute Tasks `6.1` through `6.3` in exact sequential order.

### Task 6.1 — Remediate `:4101` Touch POS & Course-Paced KDS (`pos-kds-server.tsx`, `PosAndKdsScreens.tsx`, `hospitality-client-runtime.ts`)
**Target Files**:
- [`apps/pos-kds-terminal/src/pos-kds-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/pos-kds-server.tsx) (`Lines 206–210, 460–565, 691–772, 854–908, 1169–1201`)
- [`apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx) (`Lines 524–545, 830–845, 922–969, 1094–1125, 1176–1308`)
- [`packages/ui/src/hospitality-client-runtime.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts) (`Lines 2440–2520`)  
**Blueprint Reference**: `LAYER-06` Section `2.1` (`lines 32–95`)

1. Read `apps/pos-kds-terminal/src/pos-kds-server.tsx`, `apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx`, and `packages/ui/src/hospitality-client-runtime.ts` (`lines 2440–2520`).
2. **Floor-Plan Table Switch Propagation (`pos-kds-server.tsx:460–485`)**:
   - When `[data-table-select]` is clicked, update `data-check-id` and `data-table-code` on all `[data-action="pos-add-item"]`, `[data-action="pos-fire-course"]`, `[data-action="pos-settle-check"]`, `[data-action="pos-split-check"]`, `[data-testid="pos-manager-void-btn"]`, and `[data-testid="nfc-charge-folio-btn"]` elements in the DOM.
   - Fetch `/api/pos/live-state` for that `checkId` and update `.check-lines-list`, `[data-testid="pos-check-total"]`, and `[data-testid="pos-split-subchecks-list"]`.
3. **Interactive Modifier Pills & Seat Selection (`PosAndKdsScreens.tsx:832–841`, `hospitality-client-runtime.ts:2442–2465`)**:
   - Make `[data-testid^="pos-modifier-pill-"]` toggleable on click (`data-selected="true"` / `"false"`).
   - When `[data-action="pos-add-item"]` is clicked, read the active seat from `[data-testid="pos-seat-select"]` and all selected modifier pills (`[data-testid^="pos-modifier-pill-"][data-selected="true"]`) and include `seatNumber` and `modifiers` in the `POST /api/pos/open-check` request body.
4. **Appending Items, `Money` Total Accumulation & `TouchPosTerminalController.validatePluOrderLine` in `POST /api/pos/open-check` (`pos-kds-server.tsx:692–772`)**:
   - When `body['guestCompletedMonths'] !== undefined` or `body['isAlcoholicBeverage'] === true` or `body['kdvRatePercent'] !== undefined`, validate the PLU line via `TouchPosTerminalController.validatePluOrderLine` (returning HTTP `422` on Law 4250 TAPDK minor/alcohol-free zone or KDV rate violations).
   - When `existingIdx >= 0` and `body['replaceItems'] !== true`, **append** the new item(s) to `store.openChecks[existingIdx].items` instead of overwriting the array, and compute `totalTryFormatted` using `@panoptesh/kernel` `Money` across all active line items minus `voidCompEntries`.
5. **Derive Active Check Lines in `TouchPosTerminalScreen` & Live KDS Cards in `CoursePacedKdsScreen` (`PosAndKdsScreens.tsx:524–545, 1094–1125, 1176–1308`)**:
   - Derive `effectiveOrderLines` and `subtotalAccumulator` / `taxAccumulator` / `grossAccumulator` from `liveStore.openChecks` when `props.orderLines` is not explicitly passed.
   - Add `data-action="pos-simulate-wristband-tap"` (`data-wristband-id={wristbandUid}`) to `data-testid="simulate-wristband-tap-btn"` and `data-action="pos-settle-check"` (`data-check-id={primaryCheckId}`, `data-tender-type="SETTLED_OKC_FISCAL"`) to `data-testid="pos-print-fiscal-btn"`.
   - Merge `liveStore.kdsTickets` into `data-testid="kds-tickets-grid"` in `CoursePacedKdsScreen` and record corridor timestamps (`firedAtIso`, `prepStartedAtIso`, `expoReadyAtIso`, `tableDeliveredAtIso`) in `POST /api/kds/bump-ticket` (`pos-kds-server.tsx:1169–1201`).

---

### Task 6.2 — Remediate `:4102` Staff Mobile PWA (`staff-pwa-server.tsx`, `StaffMobileScreens.tsx`)
**Target Files**:
- [`apps/staff-mobile-pwa/src/staff-pwa-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/staff-pwa-server.tsx) (`Lines 104–108, 664–730, 907–983`)
- [`apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx) (`Lines 463–525`)  
**Blueprint Reference**: `LAYER-06` Section `2.2` (`lines 98–118`)

1. Read `apps/staff-mobile-pwa/src/staff-pwa-server.tsx` (`lines 660–740` and `900–990`) and `apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx` (`lines 460–530`).
2. In `POST /api/staff/hk-room-status` (`staff-pwa-server.tsx:664–730`):
   - Record corridor timestamps (`stripDoneAtIso`, `cleanStartedAtIso`, `cleanDoneAtIso`, `inspectedAtIso`) on the room turnover record.
   - Enforce the CMMS <-> HK Reclean Interlock: if `hkCondition === 'INSPECTED'` (or `'INSPECTED_PASSED'`) and `store.cmmsWorkOrders` contains an open `OOO_BLOCKING` or `URGENT` work order for `roomNumber` (unless `body['forceInspectorOverride'] === true`), return HTTP `409` (`{ ok: false, error: 'CMMS_HK_RECLEAN_INTERLOCK_ACTIVE', roomNumber }`).
   - Recompute `completedEffortCredits` across `store.roomTurnovers` (`2.5` credits for lock-off villas/suites, `1.0` for standard rooms).
3. Add `POST /api/staff/offline-outbox-sync` to `staff-pwa-server.tsx` wired to `OfflinePwaMutationOutbox` (`apps/staff-mobile-pwa/src/index.ts:80–223`) and connect the Service Worker `'staff-outbox-sync'` listener (`lines 104–108`) to drain buffered mutations.
4. In `MaidRoomTurnoverScreen` (`StaffMobileScreens.tsx:463–525`), display dynamic effort credits summed from `liveStore.roomTurnovers` and live `offlineQueueCount`.

---

### Task 6.3 — Remediate `:4103` VIP Guest & Devremülk Co-Owner SuperApp (`guest-superapp-server.tsx`, `GuestSuperAppScreens.tsx`, `apps/guest-owner-superapp/src/index.ts`)
**Target Files**:
- [`apps/guest-owner-superapp/src/guest-superapp-server.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/guest-superapp-server.tsx) (`Lines 699–868, 1271–1396, 1467–1663`)
- [`apps/guest-owner-superapp/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/index.ts) (`Lines 424–615`)
- [`apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx)  
**Blueprint Reference**: `LAYER-06` Section `2.3` (`lines 121–154`)

1. Read `apps/guest-owner-superapp/src/guest-superapp-server.tsx` (`lines 699–868`, `1271–1410`, and `1467–1663`) and `apps/guest-owner-superapp/src/index.ts` (`lines 420–620`).
2. **Cumulative Multi-Ballot KMK Art. 31 Voting in `POST /api/superapp/assembly-vote` (`guest-superapp-server.tsx:1322–1410`)**:
   - Before calling `controller.tallyAssemblyVote(resolutionId, totalOwners, ...)`, replay all prior ballots in `store.assemblyBallots` matching `resolutionId` into `controller.castAssemblyBallot(...)` (upserting by `ownerId` + `agendaItemId`, and passing `proxyRepresentativeId` when present) before casting the current request's ballot!
   - This guarantees that across 2, 3, or 50 sequential `POST /api/superapp/assembly-vote` requests for the same `resolutionId`, `tally.totalBallotsCast`, `tally.totalKabulOwners`, `tally.totalKabulArsaPayi`, the `1/3` single-owner cap, the `40%` single-proxy cap (`Law 634 KMK Art. 31/2`), and board member `İbra` exclusion accumulate accurately.
3. **Unify `/api/superapp/book-bath` with the 5D GiST & 4-Header Geothermal Concurrency Solver (`guest-superapp-server.tsx:1467–1663`)**:
   - Route `POST /api/superapp/book-bath` (`lines 1620–1663`) through the exact same 5D GiST slot overlap exclusion (`409 SLOT_ALREADY_BOOKED_GIST_EXCLUSION`), 4-header geothermal refill capacity check (`409 GEOTHERMAL_HEADER_REFILL_CAPACITY_EXCEEDED`), 25-minute hydro-sanitization turnaround interval, `store.bathBookings` persistence, and Folio Window 2 `Money` charge posting used by `POST /api/superapp/book-thermal-bath`.
4. **Use `@panoptesh/kernel` `Money` & KMK Art. 20 Overdue Penalty in `POST /api/superapp/aidat-mahsup` (`guest-superapp-server.tsx:1271–1320`)**:
   - Compute the 70/30 rental pool split, 20% GVK Art. 94 Stopaj (`Code 041`), and optional Law 634 KMK Art. 20 `5%/month` overdue Aidat penalty using `Money` / `DevremulkOwnerPortalController.generateAidatMahsupStatement`.

---

## 4. Mandatory Sprint 06 Exit Gate & Verification Commands

Before concluding Sprint 06, run the following commands via `run_command` and verify **100% green output (0 errors, 0 failures)**:

```bash
# 1. Build & Typecheck all 3 sister apps + full workspace
pnpm typecheck

# 2. Run Sister Apps + UI/UX + Architectural Test Suites
pnpm vitest run tests/arch/arch.test.ts tests/ui_ux_hospitality_workflows.test.ts
pnpm --filter @panoptesh/pos-kds-terminal test
pnpm --filter @panoptesh/staff-mobile-pwa test
pnpm --filter @panoptesh/guest-owner-superapp test
```

### Sprint 06 Completion Checklist (All 6 Must Be Verified)
- [ ] `:4101` POS floor-plan table click propagates `checkId` and `tableCode` to all action buttons and refreshes the check lines panel.
- [ ] `:4101` `POST /api/pos/open-check` appends new items with seat & modifier pills, accumulates check totals using `Money`, and enforces `TouchPosTerminalController.validatePluOrderLine` (`422` on TAPDK minor/zone violations).
- [ ] `:4101` `CoursePacedKdsScreen` renders live fired KDS tickets in `data-testid="kds-tickets-grid"` and records corridor timestamps on bump.
- [ ] `:4102` `POST /api/staff/hk-room-status` records corridor timestamps, enforces the `409 CMMS_HK_RECLEAN_INTERLOCK_ACTIVE` guard when an OOO/urgent CMMS ticket is open on the room, and updates live effort-credit sums.
- [ ] `:4103` `POST /api/superapp/assembly-vote` replays all prior ballots in `store.assemblyBallots` so multi-owner KMK Art. 31 voting tallies accumulate across requests, and `/api/superapp/book-bath` enforces the 5D GiST & 4-header geothermal concurrency solver.
- [ ] `pnpm typecheck` and all sister-app unit and integration tests pass with 0 errors.
