# Pass-3 Hardcode Audit Report (Post-Pass-2 Eradication)

Generated: 2026-11-25  
Auditor: Solo Pass-3 Hardcode Auditor (`research` subagent)  
Scope: All `.ts` and `.tsx` files under `apps/` and `packages/ui/src/` (excluding `dist/` and `node_modules/`).

---

## Verified 100% Clean (Zero Remaining Hardcodes)
- `apps/web-enterprise/src/live-pg-cache.ts`
- `apps/edge-api-server/src/state/stateful-resort-database.ts`
- `apps/web-enterprise/src/screens/LiveCorePmsSpinePanels.tsx`
- `apps/web-enterprise/src/screens/LiveOtaChannelManagerPanel.tsx`
- `apps/web-enterprise/src/screens/LivePgDomainTable.tsx`
- `apps/web-enterprise/src/screens/ExecutiveAndDeptScreens.tsx`
- `apps/web-enterprise/src/screens/FinanceAndStatutoryScreens.tsx`
- `apps/web-enterprise/src/screens/Depts09To12CompleteScreens.tsx`
- `apps/web-enterprise/src/screens/Depts17To20CompleteScreens.tsx`
- `apps/pci-tokenization-vault/src/index.ts`
- `apps/web-enterprise/src/screens/PMSScreens.tsx`

---

## 1. HIGH — Live Sister App UI & Live Production API Responses

### A. Sister Apps & Shared Browser Runtime
1. **`apps/guest-owner-superapp/src/guest-superapp-server.tsx`**:
   - L903, L4669: `<title>` tags still have `Narven Guest & Devremülk Co-Owner...`.
   - L1220, L1231, L1255, L1304, L1387: Inline client JS fallbacks (`'Sultan Aile Banyosu #1'`, `'5250.00'`, `'RES-NRV-ARRIVAL-01'`).
   - L3301, L3592, L3820, L4071, L4273: API endpoints with static dates `'2026-11-01T10:00:00Z'`/`'2026-11-15T10:00:00Z'`, `'AGENDA-2027-THERMAL-FACILITY'`, `'Sultan Aile Banyosu #1'`, `'Aile Banyosu #1 — Abant Mineralli Özel Havuz'`, `'RES-NRV-ARRIVAL-01'`.
2. **`apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx`**:
   - L506, L513, L525, L537, L725–741: Hardcoded HOA General Assembly resolutions (`AGENDA-2027-THERMAL-FACILITY`, `AGENDA-2026-BOARD-FINANCIAL-DISCHARGE`, `AGENDA-2026-BUDGET`) & `Arsa Payı 1/24`.
3. **`apps/pos-kds-terminal/src/pos-kds-server.tsx`**:
   - L179: `'1x Kiymali Narven Pidesi (250.00 TRY) | 1x Main Course Item'`.
   - L266–277: Hardcoded recipe BOM (`SKU-MENGEN-KUZU-INCIK`, `SKU-ABANT-ALABALIK`, `SKU-DANA-KIYMA`).
   - L1671, L1673: Fallbacks `'WB-MIFARE-304'`, `'FOL-104'`.
   - L736..2933: Fallback prices (`'250.00'`, `'350.00'`, `'1400.00 TRY'`).
4. **`apps/staff-mobile-pwa/src/staff-pwa-server.tsx`**:
   - L2639: Minibar form `value="Room 304 (Deluxe Thermal)"`.
   - L2644–2647, L2652: Hardcoded minibar `<select>` SKU catalog & `value="45.00 TRY"`.
   - L215, L1630, L2028, L2040, L2046: Fallbacks `'45.00'`, `'MB-WATER'`, `'FOL-104'`.
   - L262, L416: Static SQL expiry dates `'2026-12-31'::date`, `'2027-12-31'::date`.
5. **`packages/ui/src/hospitality-client-runtime.ts`**:
   - L2984, L3053, L3115, L3185, L3493, L3531, L3888: `'RES-NRV-ARRIVAL-01'` and `'RES-NRV-' + inferredUnit`.
   - L3162, L3267, L3378, L3436–3437, L3453, L3614, L3662: `'5250.00'`, `'AGENDA-2026-BUDGET'`, `'FOL-104'`, `'85.00 TRY'`, `'38.8'`, `'PNR-2026-88190'`, `'1250.00'`.

### B. Live Production API Responses (`apps/edge-api-server/`)
6. **`apps/edge-api-server/src/state/router-state-synchronizer.ts`**:
   - L1732, L1735, L3211: Hardcoded Narven corporate titles in folio routing & KDVK 13/l outbox.
   - L993–994, L1199, L1209, L1432, L1442, L1640, L1650, L3210: Fake VKNs `'9990002222'`, `'9990003333'`.
   - L651..1033: Static fallback dates `'2026-11-15'`, `'2026-12-01'`, `'2026-12-05'`.
7. **`apps/edge-api-server/src/routers/domain-router-handlers.ts`**:
   - 93 hardcoded decimal amounts / mock payloads in RPC handlers (`fetchReservation`, `getGuestFolioBalance`, `getDynamicRateGrid`, `getCityLedgerAging`, `kurFarkiSettlement`, `timeshareTourCark`, `devremulkContractCayma`, `senetVault`, `hoaAidatAndAssembly`, `rentalPoolMahsup`, `getOutletActiveChecks`, `getWristbandBalance`, `wmsFefoAndButchery`, `getFacilityOccupancyRate`, `getPendingMakerCheckerQueues`, `getOmniscientGodViewFrame`).

---

## 2. MEDIUM — Secondary Screens, Drawers, Form Defaults, API Fallbacks & Opt-In Seeders

- **`apps/web-enterprise/src/screens/Depts05To08CompleteScreens.tsx`**: 8 static secondary drawers/screens (`Gx13VipAmenityDrawer` Bolu tours, `Pms06ClsCashierClosureScreen` FX table, `Pms04`, `Pms05Hist`, `Pms06Fiscal`, `Gx10`, `Ops06`, `Ops05Pm`).
- **`apps/web-enterprise/src/screens/Depts13To16CompleteScreens.tsx`**: 15 static Dept 15/16 drawers/screens (`Ts13`, `Ts02`, `Ts03`, `Ts14`, `Ts05`, `Ts08A`, `Ts08B`, `Ts10`, `Fin12`, `Fin12A`, `Fin13`, `Fin15`, `Fin16`, `Fin17`, `Fin03`).
- **`apps/web-enterprise/src/screens/EngineeringSecurityAndGovernanceScreens.tsx`**: L460/1994 (`'WO-804'`, `'Mehmet Usta'`), L1020/2082 (`'DEM-101-BATHROBE'`, `'1,200.00 TRY'`).
- **`apps/web-enterprise/src/screens/MedicalAndRecreationScreens.tsx`**: L1407 (`'KID-2026-001'`).
- **`apps/web-enterprise/src/drawer-overlay-engine.tsx`**: L1443–2083 (~45 form `defaultValue`s).
- **`apps/web-enterprise/src/live-workbench-hydrator.tsx`**: L339–562 (form `defaultValue`s).
- **`apps/staff-mobile-pwa/src/staff-pwa-server.tsx`** (L2502–2576) & **`StaffMobileScreens.tsx`** (L695, L790, L829): Pre-filled form defaults.
- **Opt-in seeders & fallback dates/IDs**: `http-rpc-gateway.ts` (`seedNarvenResortState`, `FOL-001`, `'2026-11-*'`), `portal-server.tsx` (`FOL-001`, `CHK-POS-01`), `wan-partition-sync-controller.ts` (L395), `persistent-router-bridge.ts` (L1200, L1792), `hospitality-models-m01-to-m20.ts` (L947), `apps/station-usb-bridge/src/index.ts`, `apps/edge-lan-hardware-service/src/index.ts`.

---

## 3. LOW — Unused Exports, Comments & Placeholders
- `CommercialAndCrmScreens.tsx` (L954–971): Unused `DEFAULT_BEO` & `DEFAULT_PICKUP_STATS`.
- `guest-superapp-server.tsx` (L302 weak-password denylist `'narven'`, L836/4725 placeholders).
- `GuestSuperAppScreens.tsx` (L74 comment).
- `Depts01To04CompleteScreens.tsx` (policy copy strings).
- `hospitality-client-runtime.ts` (L2437 `placeholder="guest@example.com"`).
