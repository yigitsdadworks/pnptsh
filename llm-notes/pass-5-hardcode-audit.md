# Pass-5 Hardcode Audit Report

Generated: 2026-11-25  
Auditor: Solo Pass-5 Hardcode Auditor (`research` subagent)  
Scope: All 61 `.ts`/`.tsx` files under `apps/` and `packages/ui/src/`.

## Key Milestones Reached
- **38 / 61 files** (**31 source files + 7 configs**) verified **100% CLEAN** (including the entire `apps/pos-kds-terminal/`, `StaffMobileScreens.tsx`, `PMSScreens.tsx`, `persistent-router-bridge.ts`, `ui-action-registry.ts`).
- **0** non-empty demo `DEFAULT_*` arrays/objects remain anywhere in the codebase.
- **0** hardcoded 10–11 digit TCKNs or VKNs remain in live UI, SSR, PDFs, or production API endpoints.

---

## 1. HIGH — Remaining in Live UI or Production APIs (9 files)

1. **`apps/edge-api-server/src/routers/domain-router-handlers.ts`**:
   - L182–221 (`pmsTapeChart.getTapeChartGrid`): injects 5 hardcoded seed units (`UNIT-PAR-100`, `UNIT-CH-100A/B`, `UNIT-STD-101/102`).
   - Static fallback/stub arrays: `rateGrid` (L1673), `contracts` (L1751), POS `checks` (`STF-MEHMET`, L2437–2442), KDS `activeTickets` (L2498), `expiringLots` (L2610), `pendingPOs` (L2784), spa `availableSlots` (`TH-FATMA`, L2847), `therapistRosters` (`TH-EMRE`/`TH-FATMA`, L2943), thermal `suites` (L3069), `pendingProposals` (L3575).
2. **`apps/edge-api-server/src/http-rpc-gateway.ts`**:
   - L4129: fallback rate `'4,850'` in live reservation/arrival projection.
   - L350..6167: non-zero numeric/ID fallbacks (`'4200.00'`, `'101'`, `'301'`, `'HK-ATT-01'`, `'DVR-2026-081'`, `'10000.00'`, `'6200.00'`, `'4500.00'`).
3. **`apps/web-enterprise/src/screens/Depts13To16CompleteScreens.tsx`**:
   - Static JSX rows/badges: `Ts01` (`PER-A-01..53`), `Ts13` (`Murat & Aslı Yılmaz`), `Ts02` (`Dr. Melis Tekin & Spouse`), `Ts14` (`Contract #TS-2026-089`), `Ts05` (`1 Note Recalled`, `Note #1/#2`), `Ts08` (`CC-ENERGY-01`), `Fin04` (`Shift Drop #1`), `Fin12A` (`Agency / Tour Operator #1`), `Fin17` (`Derimod Leather & Fur`).
4. **`apps/web-enterprise/src/screens/Depts05To08CompleteScreens.tsx`**:
   - L1716 (`'HK-ATT-AYSE'`), L2216/2218 (`FX Cash (EUR 150.00)`, `TCMB 38.20 Effective`), L2652 (`4.8 / 5.0`), L2809/2822 (`Kartalkaya Ski Shuttle & Pass`, `Depart: 09:30 | 8 Guests Registered`).
5. **`apps/web-enterprise/src/screens/Depts01To04CompleteScreens.tsx`**:
   - L3988 (`BEO #BEO-2026-GALA-01 • Version 3 (Signed)`).
6. **`apps/web-enterprise/src/screens/MedicalAndRecreationScreens.tsx`**:
   - L800/832 (`AKR-SAGTUR-2026-8812`), L957 (`'HT-AUDIT-2026-089'`).
7. **`apps/web-enterprise/src/screens/EngineeringSecurityAndGovernanceScreens.tsx`**:
   - L672/674 (`Approve Hakediş Claim (HAKEDIS-2026-04)`).
8. **`apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx`**:
   - L398/411 (`RED HIGH_THERMAL · 28 TP Points`).
9. **`packages/ui/src/hospitality-client-runtime.ts`**:
   - L3233 (`'Period Deposited to RCI Spacebank Pool (2,400 TP)'`).

---

## 2. MEDIUM — Remaining Form Defaults, Fallbacks & Opt-In Seeder (16 files)
- `http-rpc-gateway.ts` (opt-in `seedNarvenResortState` L8267–9241 + API fallbacks L8162..11062).
- `domain-router-handlers.ts`, `router-state-synchronizer.ts`, `stateful-resort-database.ts` (`'3500.00'`), `hardware-and-cutover-cluster-controller.ts`, `hospitality-models-m01-to-m20.ts`, `edge-lan-hardware-service` (`'34ABC123'`), `station-usb-bridge` (L1434 `new Date('2026-11-16T00:00:00Z')`), `staff-pwa-server.tsx` (L2249 `'UNIT-304'`), `guest-superapp-server.tsx` (L850–878 form defaults), `portal-server.tsx` (L3160 `'UNIT-101'`, L3710/3787 `'FOLIO-1001'`), `drawer-overlay-engine.tsx`, `live-workbench-hydrator.tsx`, `hospitality-client-runtime.ts` (L3680–3849), `Depts01To20CompleteScreens.tsx` collapsed workbench `defaultValue`s.
