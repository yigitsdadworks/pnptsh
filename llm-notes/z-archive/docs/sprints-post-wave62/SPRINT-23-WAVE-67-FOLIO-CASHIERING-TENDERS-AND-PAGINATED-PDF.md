# Sprint 23 (`Wave 67`) — True Mutable Multi-Window Folio Ledger, Same-VKN Payer Routing, Payment/Tender Settlement (`PMS-05`) & Multi-Page ISO 32000-1 PDF Engine with `xref`

**Target Blockers Closed:** Carbon Audit Blocker #7 (`PMS-05` static `WINDOW_ITEMIZED_LINES` duplication, inability to open multiple windows under the same Hotel OpCo VKN, and 0 payment/tender/rebate/checkout settlement flows) & Blocker #10 (Single-page `/Count 1` raw PDF 1.4 strings overflowing past 55 lines & `% UTF8-ACTUALTEXT` hack).  
**Concurrency:** Max 2 Hydrogen (`medium` effort) subagents (`Subagent 67-A` and `Subagent 67-B`).

---

## 1. Forbidden Shortcuts & Anti-Hallucination Rules (MANDATORY)

1. **FORBIDDEN:** Prepending a static `WINDOW_ITEMIZED_LINES` constant onto the window tables on every render of `NWindowFolioScreen` (`PMSScreens.tsx:1586-1622, 1690-1740`) without allowing splits, transfers, voids, or payments to mutate or remove those lines! Instead, seed the initial itemized lines (`RM-101`, `PKG-FB`, `TAX-KV`, `HOA-P28`, `UTIL-MTR`, `FTR-BAL`, `MED-HYD`, `POS-CHK`, `SPA-RET`) directly into `TenantLiveRouterState.liveFolios.get('FOL-001').windows[w].lineItems` when the state store initializes. When a line is transferred from Window 1 to Window 2, or voided, or settled, it MUST actually be removed/reduced in Window 1's `lineItems` array and added to Window 2's `lineItems` array!
2. **FORBIDDEN:** Forcing Window 2 to always be `VKN_HOA_DEVREMULK_02`. In real hotels (ElektraWeb & OPERA Cloud), 95% of stays need multiple windows under the **same Hotel OpCo VKN** (`VKN_HOTEL_OPCO_01` / `9990001111`) — e.g., Window 1: `Agency / Corporate Cari (Hotel OpCo VKN)` and Window 2: `Guest Personal Extras (Hotel OpCo VKN)` — while still supporting Window 3 (`Thermal Clinic VKN`) and Window 4 (`Devremülk HOA VKN`). Each window MUST have both `payerRoutingRole` (`'AGENCY_OR_COMPANY_CARI' | 'GUEST_PERSONAL_EXTRAS' | 'MEDICAL_CLINIC_13L' | 'TIMESHARE_HOA_DUES' | 'SHARER_SPLIT'`) AND `assignedSellerVkn`, and cashiers MUST be able to configure/add same-VKN payer windows!
3. **FORBIDDEN:** Leaving `PMS-05` without a payment/tender settlement and rebate/void workflow. You MUST implement `POST /api/pms/folio-settle-payment` (supporting `CASH_TRY`, `CREDIT_CARD_EFT_POS`, `FX_EUR_USD_TCMB`, `CITY_LEDGER_CARI`) and `POST /api/pms/folio-void-rebate` (with mandatory audit reason code), updating window balances down to `0.00 TRY` (`SETTLED_CLOSED`).
4. **FORBIDDEN:** Hardcoding `/Count 1` in `compileStructuredPdf14Binary()` (`statutory-document-generators.ts:130-193`) or omitting `xref` and `startxref`. Every PDF MUST paginate lines (`45` lines per page across `1..K` `/Page` objects) and calculate exact byte offsets in its `xref` table!
5. **FORBIDDEN:** Any `.toNumber(`, `parseFloat(`, `Number(`, or `Math.round(` in non-test source files (`Arch Rule 6`).

---

## 2. Subagent 67-A Specification (`apps/edge-api-server/src/state/router-state-synchronizer.ts`, `apps/edge-api-server/src/http-rpc-gateway.ts`, `packages/domain/src/reports/statutory-document-generators.ts`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/state/router-state-synchronizer.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/reports/statutory-document-generators.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/packages/domain/src/__tests__/statutory-document-generators.test.ts`

### Step-by-Step Implementation Instructions

1. **Seed Mutable Window `lineItems` & Same-VKN Payer Roles in `TenantLiveRouterState` (`router-state-synchronizer.ts`):**
   - **CRITICAL TEST-COMPATIBILITY GUARD (`live-router-execution.test.ts:137-165, 315-345`):**
     - `FOL-001` in `router-state-synchronizer.ts` MUST preserve its exact initial numeric balances (`Window 1 = '8500.00'`, `Window 2 = '640.00'`, `Window 3 = '0.00'`, `Window 4 = '0.00'`, `totalBalanceMoney = Money.from('9140.00', 'TRY')` = `914000n` kuruş) so `live-router-execution.test.ts:137` (`expect(totalKurusBefore).toBe(914000n)`) and `line 163` (`expect(...).toBe('7750.00')`) pass without modification!
   - Extend `LiveFolioState['windows'][number]` in `router-state-synchronizer.ts`:
     ```ts
     windows: Array<{
       windowNumber: number;
       purpose: string;
       payerRoutingRole?: 'AGENCY_OR_COMPANY_CARI' | 'GUEST_PERSONAL_EXTRAS' | 'MEDICAL_CLINIC_13L' | 'TIMESHARE_HOA_DUES' | 'SHARER_SPLIT';
       payerTitle?: string;
       sellerVkn: string;
       sellerTitle?: string;
       balanceTry: string;
       settledTry?: string;
       status?: 'OPEN' | 'SETTLED_ZERO_BALANCE';
       lineItems?: Array<{
         entryId: string;
         date: string;
         code: string;
         description: string;
         amountTry: string;
         lineType?: 'CHARGE' | 'PAYMENT' | 'VOID_REBATE' | 'TRANSFER_OUT' | 'TRANSFER_IN';
       }>;
     }>;
     ```
   - Also seed `FOLIO-1001` in `this.liveFolios` with the 4 windows (`14616.00`, `3500.00`, `4200.00`, `1850.00`) and their mutable `lineItems` (`RM-101`, `PKG-FB`, `TAX-KV`, `HOA-P28`, `UTIL-MTR`, `FTR-BAL`, `MED-HYD`, `POS-CHK`, `SPA-RET`), AND support configuring Window 2's seller VKN as either Same-VKN (`9990001111` / `VKN_HOTEL_OPCO_01` for `Guest Personal Extras`) or Cross-VKN (`9990004444` / `VKN_HOA_DEVREMULK_02`).
   - Update `splitTransferFolioLine` so when an `entryId` / `lineId` is transferred or split from `sourceWindowNumber` to `targetWindowNumber`, it records both `sourceWindowNumber` and `targetWindowNumber` (and `entryId` / `lineId` and `transferredAmountTry`) on the `livePostedLineItems` record AND mutates `sourceWindow.lineItems` (removing/reducing the source line) and `targetWindow.lineItems` (appending the transferred line), recomputing both windows' `balanceTry` in exact `Money` arithmetic!

2. **Add Payment/Tender Settlement (`POST /api/pms/folio-settle-payment`) & Void/Rebate (`POST /api/pms/folio-void-rebate`) in `http-rpc-gateway.ts`:**
   - **`POST /api/pms/folio-settle-payment`**:
     - Accepts `{ folioId?: string; windowNumber: number; tenderType: 'CASH_TRY' | 'CREDIT_CARD_EFT_POS' | 'FX_CURRENCY_TCMB' | 'CITY_LEDGER_CARI'; amountTry?: string; fxCurrency?: 'EUR' | 'USD'; fxAmount?: string; tcmbExchangeRate?: string; cariAccountCode?: string; cardLast4?: string; payerVknOverride?: string }`.
     - If `fxCurrency` and `fxAmount` and `tcmbExchangeRate` are provided, converts `fxAmount × tcmbExchangeRate` to `amountTry` using `toDecimal` / `Money` (without any float math!).
     - Deducts `paymentMoney` from the target window's `balanceTry` (and `folio.totalBalanceMoney`), appends a `PAYMENT` line item (`code: 'PMT-' + tenderType`, negative/credit amount `'-' + paymentMoney.toJSON().amount`, `windowNumber`, `lineType: 'PAYMENT'`) to `window.lineItems` and `state.livePostedLineItems`, marks `window.status = 'SETTLED_ZERO_BALANCE'` when balance reaches `'0.00'`, and if `tenderType === 'CITY_LEDGER_CARI'`, appends an AR invoice to `state.liveArInvoices`!
   - **`POST /api/pms/folio-void-rebate`**:
     - Accepts `{ folioId?: string; windowNumber: number; entryId: string; operation: 'VOID_LINE' | 'PARTIAL_REBATE'; rebateAmountTry?: string; reasonCode: string; authorizedByActorId?: string }`.
     - Rejects missing/empty `reasonCode` with HTTP `400` `{ ok: false, error: 'AUDIT_REASON_CODE_REQUIRED' }`.
     - Deducts the voided/rebated amount from the window balance, appends a negative `VOID_REBATE` audit line (`amountTry: '-' + voidMoney.toJSON().amount`, `windowNumber`, `entryId`, `lineType: 'VOID_REBATE'`) to `window.lineItems` and `state.livePostedLineItems`, and returns HTTP `200` with the updated window state.

3. **Upgrade `compileStructuredPdf14Binary()` in `packages/domain/src/reports/statutory-document-generators.ts` to Multi-Page Pagination (`<= 45` lines/page), ISO 32000-1 `/ActualText` Tagged Content & Exact `xref`:**
   - **Remove `% UTF8-ACTUALTEXT:` fake test comments** at lines `137` and `142`, and replace them with standard ISO 32000-1 Section 14.9.4 Tagged PDF Marked Content `/Span << /ActualText (${sanitizeUtf8Comment(line)}) >> BDC\n(${escapePdfLiteralString(line)}) Tj\nEMC` so `grep -c "UTF8-ACTUALTEXT" packages/domain/src/reports/statutory-document-generators.ts` is `0` while UTF-8 text remains embedded in standard PDF `/ActualText` dictionaries for `statutory-document-generators.test.ts:1029` and `live-router-execution.test.ts:436`!
   - Split `lines` into chunks of `45` lines per page (`pageChunks`, at least 1 chunk).
   - **CRITICAL TEST-COMPATIBILITY GUARD (`statutory-document-generators.test.ts:184`):**
     - When `pageChunks.length === 1` (single page, `<= 45` lines), emit the exact 5-object layout (`1`: Catalog, `2`: Pages `/Kids [5 0 R] /Count 1`, `3`: Font, `4`: Content stream, `5`: Page -> `xref\n0 6\n0000000000 65535 f \n`) so `statutory-document-generators.test.ts:184` (`expect(pdfString).toContain('xref\n0 6\n0000000000 65535 f \n')`) passes 100%!
     - When `pageChunks.length > 1` (`K` pages), dynamically create a content stream object and `/Page` object for each chunk (`totalObjects = 3 + 2 * K`), set `/Pages << /Type /Pages /Kids [...] /Count ${K} >>`, and compute exact byte offsets for all objects `1..totalObjects` in `xref\n0 ${totalObjects + 1}\n` before `startxref` and `%%EOF`!

---

## 3. Subagent 67-B Specification (`apps/web-enterprise/src/screens/PMSScreens.tsx` Folio Studio, `packages/ui/src/hospitality-client-runtime.ts`, `apps/web-enterprise/src/portal-server.tsx`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/screens/PMSScreens.tsx` (`NWindowFolioScreen` section only, lines `1550–1950`)
- `/Users/yigithurulas/Desktop/panoptes-hotel/packages/ui/src/hospitality-client-runtime.ts` (Payment Settlement & Void/Rebate modals)
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/web-enterprise/src/portal-server.tsx`

### Step-by-Step Implementation Instructions

1. **Eliminate Static `WINDOW_ITEMIZED_LINES` Duplication & Add Same-VKN Payer Mode + Payment Tender Bar in `NWindowFolioScreen` (`PMSScreens.tsx`):**
   - In `NWindowFolioScreen` (`PMSScreens.tsx:1857-1935`):
     - When building `mergedWindowLines` for `win.windowId`:
       - If any item in `livePostedItems` has `Number(item.sourceWindowNumber ?? item.sourceWindow) === win.windowId` (indicating a transfer/split OUT of `win.windowId`), **deduct or remove** the matching baseline line (`line.code === item.entryId || line.code === item.lineId`) or append a negative transfer-out deduction (`'-' + transferredAmountTry`) on `win.windowId` so transferring a line out of Window 1 actually reduces Window 1's rendered rows and subtotal!
       - Similarly, when a `PAYMENT` or `VOID_REBATE` item in `livePostedItems` targets `win.windowId` (with negative `amountTry` or `lineType === 'PAYMENT' | 'VOID_REBATE'`), subtract its amount from `computedWinMoney` (using `Decimal` / `Money` arithmetic so negative credit lines reduce the window balance down to `'0.00 TRY'`)!
       - **CRITICAL TEST-COMPATIBILITY GUARD (`web-enterprise-screens.test.tsx:430-473`):** When `<NWindowFolioScreen liveState={{ postedLineItems: [{ lineId: 'SPLIT-WIN2-001', windowNumber: 2, amountTry: '1250.00', ... }] }} />` is rendered in `web-enterprise-screens.test.tsx:431`, Window 2's baseline (`3500.00`) + `1250.00` MUST still equal `'4750.00 TRY'`!
     - Add a **Payer & Seller VKN Routing Mode Selector Bar** (`data-testid="pms-05-payer-vkn-routing-bar"`) showing both **Same-VKN Multi-Payer Routing** (`Win 1: Agency Master [Hotel VKN] · Win 2: Guest Extras [Hotel VKN]`) and **Multi-Entity VKN Routing** (`Win 3: FTR Clinic VKN · Win 4: Devremülk HOA VKN`).
     - Add a **Cashier Payment, Tender & Checkout Settlement Workbench** (`data-testid="pms-05-payment-settlement-bar"`) with buttons:
       - `Settle Cash / EFT-POS / FX / Cari` (`data-action="open-folio-payment-modal"`, `data-testid="pms-05-settle-payment-btn"`)
       - `Rebate / Void Line (Reason Required)` (`data-action="open-folio-void-modal"`, `data-testid="pms-05-void-rebate-btn"`)
     - On each window card, add `Settle Window Balance` (`data-action="open-folio-payment-modal"`, `data-window-number={win.windowId}`, `data-amount-try={dynamicSubtotalStr}`) and on each line item row add `Void / Rebate` (`data-action="open-folio-void-modal"`, `data-entry-id={line.code}`, `data-window-number={win.windowId}`).

2. **Add `PanopteshUI.openFolioPaymentModal` & `PanopteshUI.openFolioVoidRebateModal` in `hospitality-client-runtime.ts` & Proxy in `portal-server.tsx`:**
   - Implement `openFolioPaymentModal(opts)` with fields for `Window (1..4)`, `Tender Type` (`CASH_TRY`, `CREDIT_CARD_EFT_POS`, `FX_CURRENCY_TCMB`, `CITY_LEDGER_CARI`), `Amount (TRY)`, `FX Currency (EUR/USD)`, `TCMB Rate`, and `Cari Account / Card Ref`, posting to `POST /api/pms/folio-settle-payment` and updating the window table & balance badge in the DOM.
   - Implement `openFolioVoidRebateModal(opts)` with fields for `Window (1..4)`, `Line Entry ID`, `Operation` (`VOID_LINE`, `PARTIAL_REBATE`), `Rebate Amount (TRY)`, and mandatory `Audit Reason Code`, posting to `POST /api/pms/folio-void-rebate`.
   - Ensure `/api/pms/folio-settle-payment` and `/api/pms/folio-void-rebate` are routed in `portal-server.tsx`.

---

## 4. Sprint 23 Verification & Commit Gate

```bash
pnpm --filter @panoptesh/domain build && pnpm --filter @panoptesh/ui build && pnpm typecheck && pnpm --filter @panoptesh/domain test && pnpm --filter @panoptesh/edge-api-server test && npx vitest run apps/web-enterprise/src/__tests__/web-enterprise-screens.test.tsx apps/web-enterprise/src/__tests__/portal-server.test.tsx tests/arch/arch.test.ts
```
- **Mandatory Positive & Negative Checks:**
  1. Transferring `RM-101` (`9,600.00 TRY`) from Window 1 to Window 2 via `POST /api/pms/folio-split-transfer` and re-rendering `NWindowFolioScreen` MUST reduce Window 1's rendered balance and remove/reduce `RM-101` in Window 1's table.
  2. Calling `POST /api/pms/folio-settle-payment` with `tenderType: 'CREDIT_CARD_EFT_POS'` for Window 1's full balance MUST reduce Window 1's balance to `'0.00'` and mark status `'SETTLED_ZERO_BALANCE'`.
  3. Generating a 120-line PDF via `compileStructuredPdf14Binary` MUST produce `/Count 3` pages (`ceil(120 / 45) === 3`) and a valid `xref` table.
