# Alpha Remediation — Sprint 06: Housekeeping Supervisor Gate, Minibar & Discrepancy Ops

**Domain:** Pillar 5 — Housekeeping, CMMS & Discrepancy Ops (`:4102`, `OPS-*`)  
**Priority:** P0 / P1  
**Goal:** Enforce real hotel Housekeeping hierarchy (maids advance to `CLEAN` / `INSPECTION_REQUESTED`, ONLY supervisors can approve `INSPECTED` or fail back to `DIRTY` re-clean), fix per-room minibar binding, and build real DND + Sleep-Out / Skip room discrepancy workflows.

---

## Root Problems Addressed (Audit Citations)
1. `apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx:293-305, 493-503` & `apps/staff-mobile-pwa/src/staff-pwa-server.tsx:2931-2932`: Tapping `"Request Inspection"` sends `data-condition="INSPECTED"` and immediately promotes the room to `'INSPECTED'`, letting attendants self-inspect and bypass HK supervisors!
2. Zero Supervisor inspection fail -> `DIRTY` re-clean loop (with `inspection_failed_reason`).
3. `apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx:549-550`: Quick-tap minibar button binds page-level `roomTurnovers[0]?.roomNumber` instead of the specific room card being serviced.
4. `packages/db/src/repositories/operations-repository.ts:66`: `sleep_skip_discrepancy` is hardcoded `'NONE'` — no DND flag or AM/PM FO-vs-HK room discrepancy (Sleep-Out / Skip) reporting and resolution.

---

## Concrete Implementation Steps

### Step 6.1 — Enforce Maid vs. Supervisor Role Separation (`CLEAN` → `INSPECTED` / `FAILED_RECLEAN`)
- **Files:** `apps/staff-mobile-pwa/src/staff-pwa-server.tsx`, `apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx`, `packages/db/src/repositories/core-hk-cmms-repository.ts`
- **Changes:**
  1. On `POST /api/staff/hk/stage` (and `/api/core-pms/hk/tasks/:id/advance`):
     - When `nextCondition === 'INSPECTED'` or `'FAILED_RECLEAN'`, verify the authenticated actor holds a supervisor/executive privilege tier (`HOUSEKEEPING_SUP`, `EXECUTIVE_HOUSEKEEPER`, `DUTY_MANAGER`, `GENERAL_MANAGER`, `SUPER_ADMIN` — `privilegeTier >= 30`); return `403 SUPERVISOR_INSPECTION_REQUIRED` if a `ROOM_ATTENDANT` tries to self-inspect!
     - Maids tapping `"Request Inspection"` transition the room to `hk_condition_status = 'CLEAN'` and `task_status = 'CLEAN_DONE'` (`inspector_requested_at = NOW()`), placing it in the Supervisor Inspection Queue.
  2. Add `failInspection(tenantId, taskId, failedReason)` (`POST /api/staff/hk/fail-inspection`): transitions `physical_unit` back to `DIRTY`, sets `task_status = 'FAILED_RECLEAN'` with `inspection_failed_reason`, and notifies the assigned attendant.
  3. Update `StaffMobileScreens.tsx` room cards:
     - For `ROOM_ATTENDANT`: `DIRTY` -> `Start Cleaning` -> `Mark Clean (Request Inspection)` -> `Awaiting Supervisor` badge.
     - For Supervisors (`privilegeTier >= 30`): `CLEAN` rooms show **`✓ Approve Inspected`** AND **`✕ Fail → Re-Clean`** (with reason input).

### Step 6.2 — Fix Per-Room Minibar Binding & Cart Depletion
- **Files:** `apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx`, `apps/staff-mobile-pwa/src/staff-pwa-server.tsx`
- **Changes:**
  1. Remove page-level `roomTurnovers[0]?.roomNumber` binding from the minibar logger.
  2. Put an explicit room selector defaulting to the active card's `room.unitCode` AND a per-card `Minibar` action button passing `data-room-number={room.unitCode}` so minibar postings always target the exact room being serviced (and post via Sprint 02's real folio binding to GL `'120.01.001'`).
  3. Inside the same minibar posting transaction, deplete the consumed SKU quantity from the Minibar depot/cart in `public.wms_depot_physical_lot` using `CanonicalFnbSpaRepository.depleteFefoLotAtomic` (filtered by `WHERE sku_id = $2`).

### Step 6.3 — Real DND & FO-vs-HK Discrepancy (`SLEEP_OUT` / `SKIP`) Workflow
- **Files:** `packages/db/src/repositories/operations-repository.ts`, `packages/db/src/repositories/core-hk-cmms-repository.ts`, `apps/staff-mobile-pwa/src/staff-pwa-server.tsx`, `apps/web-enterprise/src/screens/Depts05To08CompleteScreens.tsx` (`OPS-01` / `OPS-04`)
- **Changes:**
  1. Remove `'NONE'` hardcode in `operations-repository.ts:66` — persist real `sleep_skip_discrepancy` (`'NONE' | 'DND' | 'SLEEP_OUT' | 'SKIP'`) and `dnd_door_photo_uri` when maids mark a room **DND** or report **Luggage Absent in Occupied Room (`SLEEP_OUT`)** / **Luggage Present in Vacant Room (`SKIP`)**.
  2. Expose `POST /api/staff/hk/flag-discrepancy` (`{ unitId, discrepancyType: 'DND' | 'SLEEP_OUT' | 'SKIP', notes }`) and auto-create a Front Desk / Duty Manager alert ticket (`service_ticket` routed to Dept 05 Front Office) for `SLEEP_OUT` / `SKIP` discrepancies so Front Office reconciles them before Night Audit.

---

## Verification Gate (Live PostgreSQL 17.11)
1. Authenticated as `ROOM_ATTENDANT`: attempt to set a `CLEAN` room directly to `INSPECTED` -> **REJECTED (`403 SUPERVISOR_INSPECTION_REQUIRED`)**.
2. Authenticated as `HOUSEKEEPING_SUP`: fail inspection with reason `"Bathroom mirror streaks"` -> assert unit returns to `DIRTY` and `hk_room_cleaning_task.inspection_failed_reason` is persisted; then re-clean -> approve `INSPECTED` -> **PASS**.
3. Flag Room `101` (`OCCUPIED`) as `SLEEP_OUT` -> assert `hk_room_cleaning_task.sleep_skip_discrepancy === 'SLEEP_OUT'` and a Dept 05 `service_ticket` is automatically created.
4. Post a minibar item from Room `102`'s card (while Room `101` is first in the list) -> assert Room `102`'s folio (NOT Room `101`'s) is charged.
5. Rebuild `:4102` & `:4100`, run `pnpm vitest run`, and commit (`fix(alpharemed-06): ...`).
