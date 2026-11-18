# Sprint 24 (`Wave 68`) — Sister Apps Production Completion: `:4101` POS Valid PDF `xref` / Seat Modifiers / Manager Void-Comp, `:4102` Staff Demirbaş & Preventive Maintenance, `:4103` SuperApp True Bath-Slot & Express-Checkout Wiring

**Target Blockers Closed:** Carbon Audit Blocker #6 / Section 2.A.6 (`:4101` `/api/pos/adisyon-pdf` missing PDF `xref`/`startxref`, missing seat/modifier & manager void/comp PIN workflow), Blocker #9 (`:4102` missing Demirbaş room asset & preventive maintenance spare-parts deduction), & Blocker #14 (`:4103` SuperApp `book-slot-btn-*` still posting to `/mobile-checkin` and `express-checkout-btn` faking `0.00 TRY` in the DOM without calling a server endpoint).  
**Concurrency:** Max 2 Hydrogen (`medium` effort) subagents (`Subagent 68-A` and `Subagent 68-B`).

---

## 1. Forbidden Shortcuts & Anti-Hallucination Rules (MANDATORY)

1. **FORBIDDEN:** Emitting a PDF in `/api/pos/adisyon-pdf` (`apps/pos-kds-terminal/src/pos-kds-server.tsx:937-950`) without an ISO 32000-1 `xref` table and `startxref` byte offset. `buildFiscalAdisyonPdfBuffer` MUST compute exact byte offsets for objects `1..6` and emit a valid `xref\n0 7\n0000000000 65535 f \n...` + `startxref` before `%%EOF`!
2. **FORBIDDEN:** Having `book-slot-btn-*` in `apps/guest-owner-superapp/src/guest-superapp-server.tsx` (`lines 515–525`) call `postJson('/api/superapp/mobile-checkin', ...)` or having `express-checkout-btn` (`lines 545–555`) mutate `folio-total-value` in the DOM without calling a real server endpoint! `book-slot-btn-*` MUST call `POST /api/superapp/book-thermal-bath`, and `express-checkout-btn` MUST call a real `POST /api/superapp/express-checkout` endpoint on `guest-superapp-server.tsx` that settles `store.folioBalanceTry = '0.00'`, appends a settlement receipt to `store.folioItems`, and emits a `SUPERAPP_EXPRESS_CHECKOUT_COMPLETED` bridge event to `:4100`!
3. **FORBIDDEN:** Any `.toNumber(`, `parseFloat(`, `Number(`, or `Math.round(` in non-test source files (`Arch Rule 6`).

---

## 2. Subagent 68-A Specification (`apps/pos-kds-terminal/src/**` & `apps/staff-mobile-pwa/src/**`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/pos-kds-server.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/pos-kds-terminal/src/__tests__/pos-kds-server.test.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/staff-pwa-server.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/staff-mobile-pwa/src/__tests__/staff-mobile-pwa.test.ts`

### Step-by-Step Implementation Instructions

1. **Fix `/api/pos/adisyon-pdf` `xref` Table & Add Seat/Modifier + Manager Void/Comp Endpoint (`POST /api/pos/void-or-comp-item`) in `pos-kds-server.tsx` & `PosAndKdsScreens.tsx`:**
   - In `buildFiscalAdisyonPdfBuffer` (`pos-kds-server.tsx:895-955`):
     - Calculate exact byte offsets for objects `1 0 obj` through `6 0 obj` and append a standard PDF `xref` table (`xref\n0 7\n0000000000 65535 f \n...`) and `startxref\n<offset>\n%%EOF`.
   - Add `POST /api/pos/void-or-comp-item` in `pos-kds-server.tsx`:
     - Accepts `{ checkId: string; itemCode?: string; itemName: string; amountTry: string; operation: 'MANAGER_VOID' | 'VIP_COMP_TREAT'; managerPin: string; reasonCode: string; seatNumber?: number; modifiers?: string[] }`.
     - Verifies `managerPin` (`'1234'`, `'4829'`, `'2026'`; rejects `'0000'` or `'INVALID_PIN'` with HTTP `401` `{ ok: false, error: 'INVALID_MANAGER_PIN' }`).
     - Deducts `amountTry` from the target check's total using `@panoptesh/kernel` `Money`, records the void/comp audit entry on the check, forwards `POS_ITEM_VOIDED_OR_COMPED` to the Portal bridge, and returns HTTP `200` `{ ok: true, checkId, operation, deductedTry: amountTry, newCheckTotalTry, reasonCode }`.
   - In `TouchPosTerminalScreen` (`PosAndKdsScreens.tsx`):
     - Add a **Seat & Course Modifier + Manager Void/Comp Control Bar** (`data-testid="pos-modifier-and-void-bar"`) with Seat selector (`Seat 1..4`), Culinary Modifiers (`Medium-Rare`, `Gluten-Free`, `No-Garlic`, `Extra-Kaymak`), and `Manager Void / Comp Item` button (`data-testid="pos-manager-void-btn"`) wired in `pos-kds-server.tsx`.

2. **Add Preventive Maintenance, Spare-Parts Deduction & Demirbaş Room Asset Verification (`POST /api/staff/log-preventive-maintenance`) in `staff-pwa-server.tsx` & `StaffMobileScreens.tsx`:**
   - Add `POST /api/staff/log-preventive-maintenance` in `staff-pwa-server.tsx`:
     - Accepts `{ assetId: string; unitOrZoneId: string; taskType: 'HEAT_EXCHANGER_DESCALE' | 'KALE_LOCK_BATTERY_SWAP' | 'DEMIRBAS_INVENTORY_AUDIT' | 'FAN_COIL_FILTER_REPLACE'; sparePartSku?: string; sparePartQtyUsed?: number; technicianId?: string }`.
     - Appends the maintenance log and spare-part stock deduction to `store.preventiveMaintenanceLogs`, forwards `STAFF_PREVENTIVE_MAINTENANCE_LOGGED` to the Portal bridge, and returns HTTP `200` `{ ok: true, logId, assetId, sparePartSku, sparePartQtyUsed, demirbasVerified: true }`.
   - Render a **Preventive Maintenance & Room Demirbaş Asset Checklist** (`data-testid="staff-preventive-maintenance-panel"`) in `StaffMobileScreens.tsx`.

---

## 3. Subagent 68-B Specification (`apps/guest-owner-superapp/src/**`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/guest-superapp-server.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/guest-owner-superapp/src/__tests__/guest-owner-superapp.test.ts`

### Step-by-Step Implementation Instructions

1. **Add Real Server-Backed Express Checkout Endpoint (`POST /api/superapp/express-checkout`) in `guest-superapp-server.tsx` & `GuestSuperAppScreens.tsx`:**
   - In `LiveGuestOwnerSuperAppStore` (`GuestSuperAppScreens.tsx`) and `guest-superapp-server.tsx`:
     - Implement `POST /api/superapp/express-checkout` accepting `{ reservationId?: string; roomNumber?: string; guestName?: string; paymentMethod?: 'SAVED_VCC_TOKEN' | 'APPLE_GOOGLE_PAY' | '3DS_CREDIT_CARD'; requestEArsivInvoice?: boolean }`.
     - Computes `settledAmountTry = store.folioBalanceTry`, sets `store.folioBalanceTry = '0.00'`, appends a settlement credit line (`description: '1-Click Express Checkout Settlement (' + paymentMethod + ')'`, `amountTry: '-' + settledAmountTry`) to `store.folioItems`, updates the reservation status to `'CHECKED_OUT_EXPRESS'`, emits bridge event `'SUPERAPP_EXPRESS_CHECKOUT_COMPLETED'` to `:4100`, and returns HTTP `200` `{ ok: true, reservationId, settledAmountTry, remainingFolioBalanceTry: '0.00', eArsivStaged: true, status: 'CHECKED_OUT_EXPRESS' }`.
2. **Fix Client Script Button Bindings in `guest-superapp-server.tsx` (`lines 634–748`):**
   - In `renderGuestSuperAppDocumentHtml` (`guest-superapp-server.tsx:634-748`):
     - Ensure `renderHospitalityClientScriptTag('guest-superapp')` has any legacy `/api/superapp/mobile-checkin` inside `bathBtn` replaced with `/api/superapp/book-thermal-bath`, AND any DOM-only `express-checkout-btn` handler replaced with a real `postJson('/api/superapp/express-checkout', ...)` call!
     - In the capture-phase click listener (`document.addEventListener('click', function(ev) { ... }, true)` at lines `640–747` of `guest-superapp-server.tsx`), add an explicit capture-phase handler for `var checkoutBtn = target.closest('[data-testid="express-checkout-btn"], [data-action="superapp-express-checkout"], .btn-express-checkout');` that calls `ev.preventDefault(); ev.stopImmediatePropagation();` and `fetch('/api/superapp/express-checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reservationId: 'RES-NRV-ARRIVAL-01', paymentMethod: 'SAVED_VCC_TOKEN', requestEArsivInvoice: true }) })`, updating `[data-testid="folio-balance-badge"]` and `checkoutBtn.textContent` from the real server JSON response (`result.data.remainingFolioBalanceTry`)!

---

## 4. Sprint 24 Verification & Commit Gate

```bash
pnpm typecheck && pnpm --filter @panoptesh/pos-kds-terminal test && pnpm --filter @panoptesh/staff-mobile-pwa test && pnpm --filter @panoptesh/guest-owner-superapp test && npx vitest run tests/arch/arch.test.ts
```
- **Mandatory Positive & Negative Checks:**
  1. `GET /api/pos/adisyon-pdf?checkId=CHK-101` response body MUST contain `xref` and `startxref`.
  2. `POST /api/pos/void-or-comp-item` with `managerPin: '0000'` MUST return HTTP `401`, and with `managerPin: '1234'` MUST deduct the item amount in exact `Money` arithmetic.
  3. `POST /api/superapp/express-checkout` MUST settle `store.folioBalanceTry` to `'0.00'` on the server, and `grep -n "mobile-checkin" apps/guest-owner-superapp/src/guest-superapp-server.tsx` MUST NOT appear inside any `book-slot-btn` listener.
