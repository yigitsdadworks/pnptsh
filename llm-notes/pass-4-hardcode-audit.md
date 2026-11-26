# Pass-4 Exhaustive Hardcode Audit Report

Generated: 2026-11-25  
Auditor: Solo Pass-4 Hardcode Auditor (`research` subagent)  
Scope: All 62 `.ts` / `.tsx` source files (115,317 LOC) under `apps/` and `packages/ui/src/`.

---

## Verified 100% Clean (27 Source Files + 8 Configs)
- `apps/edge-api-server/src/index.ts`, `offline/offline-downtime-pack.ts`, `offline/wan-partition-sync-controller.ts`, `persistence/canonical-repository-registry.ts`, `routers/canonical-procedure-map.ts`, `routers/domain-routers.ts`, `state/stateful-resort-database.ts`
- `apps/edge-lan-hardware-service/src/index.ts`, `apps/pci-tokenization-vault/src/index.ts`, `apps/guest-owner-superapp/src/index.ts`, `apps/staff-mobile-pwa/src/index.ts`
- `apps/web-enterprise/src/index.ts`, `live-pg-cache.ts`, `start-portal.ts`, `screens/CommercialAndCrmScreens.tsx`, `ExecutiveAndDeptScreens.tsx`, `FinanceAndStatutoryScreens.tsx`, `LiveCorePmsSpinePanels.tsx`, `LiveOtaChannelManagerPanel.tsx`, `LivePgDomainTable.tsx`, `screen-pg-table-map.tsx`
- `packages/ui/src/components/EnterpriseShell.tsx`, `hospitality-design-system-css.ts`, `index.ts`, `jsx-runtime.ts`, `terminal-session-and-chords.tsx`

---

## 1. HIGH — Live UI, Production API, PDF & USB Bridge

1. **Guest SuperApp (`:4103`)**:
   - `GuestSuperAppScreens.tsx`: L506–537 (`AGENDA-ITEM-1` quick-vote), L601 (`41.8°C NaHCO₃ Mineral Spring Active`), L722–747 (3 static HOA General Assembly `<tr>` rows).
   - `guest-superapp-server.tsx`: L1225–1389 & L2898–4283 fallbacks to `'Prof. Dr. İrem Çelik'`, `'Thermal Suite 402'`, `'VILLA-303'`, `'1200.00'`.
2. **POS/KDS (`:4101`) & Staff PWA (`:4102`)**:
   - `pos-kds-server.tsx`: L1309, 1605, 2315, 2689 (`'350.00 TRY'`, `250.00` SQL literal, `'1400.00 TRY'`), L2714 (`'TKT-101'`).
   - `staff-pwa-server.tsx`: L370/1743 (`'34 VR 8812'` plate), L2040 (`'45.00 TRY'`), L325/1049/1059 (`'38.5'` °C).
3. **Edge API, PDF Generator & USB Bridge**:
   - `http-rpc-gateway.ts`: L10050/10059/10062 (`Prof. Dr. İrem Çelik`, `'8500.00'`, **`Şifa Termal A.Ş.`** in Folio/e-Fatura PDF generator).
   - `domain-router-handlers.ts`: L802–821 (`baselineDefaults` `RES-901`/`RES-902`), L1096–1125 (`Burak Oz`/`Merve Koc` queued arrivals), L2035 (`'2026-10-31'`), L2471/2484/2532 (`CHK-001`), L3302–3314 (`MAID-TEAM-04` static workboard), L3393/3400 (`ROOM-2204`).
   - `apps/station-usb-bridge/src/index.ts`: L1434/1474/1476/1615–1616 (`'2026-11-16'`/`'2026-11-20'` keycard validity dates).
4. **Core Web Enterprise Screens & Client Runtime**:
   - `Depts13To16CompleteScreens.tsx`: Static table rows in `TS-01`, `TS-13`, `TS-02`, `TS-05`, `TS-06`, `TS-08A`, `TS-08B` (`Kemal Sunal (Vekili)`), `TS-10`, `FIN-12`, `FIN-12A` (`TUI Deutschland`, `Booking.com`), `FIN-13`, `FIN-17` (`Derimod Leather & Fur`, `Sevan Bıçakçı Fine Jewelry`).
   - `Depts05To08CompleteScreens.tsx`: L2813–2826 (`Kartalkaya Ski Shuttle & Pass`), L2172 (`10.00 TRY REBATE`), L2274–2303 (static FX spreads), L3188–3201 (static elevator/boiler inspection rows).
   - `Depts09To12CompleteScreens.tsx`: L3938–3958 (`Afyon Peloid Mud Body Wrap`, `Ottoman Royal Hammam`, `Deep Tissue Balneo Massage`).
   - `packages/ui/src/hospitality-client-runtime.ts`: L3223–3657 (`'VILLA-303'`, `'TKT-201'`, `'KDS-HOT-LINE'`, `'Thermal Suite Nightly Tariff'`).

---

## 2. MEDIUM — Secondary Screens, Drawers, Form Defaults & Opt-In Seeders

- `http-rpc-gateway.ts`: Opt-in `seedNarvenResortState` (L3913, L8267–9250), fallback `2026-*` dates (L6752–11062), fallback IDs (`RES-901`, `WB-101`, `SPA-ROOM-01`).
- `router-state-synchronizer.ts`: L3483 (`'Ayse Demir'`), L1730/2408 (`'9990001111'`), L2241/2512/3060/3070 (`'2026-11-13'`/`'2026-11-20'`), legacy fallback IDs (`FOL-001`, `RES-101`, `OWN-8821`, `WB-NFC-771`).
- `domain-router-handlers.ts`: Fallback dates `'2026-11-15'`, phone `'+905321112233'`, fallback IDs (`RES-101`, `OWN-8821`, `WB-NFC-771`).
- `live-workbench-hydrator.tsx` (`'Ali Ozturk'`, `'Efe Yilmaz'`, `'TUI_GLOBAL'`, `'TS-UNIT-404'`) & `drawer-overlay-engine.tsx` (`'CARI-CORP-ASELSAN'`, `'HK-ATT-12'`, static amounts).
- `Depts05To08CompleteScreens.tsx` (`34 PNH 2026`), `Depts17To20CompleteScreens.tsx` (`34 PNH 2026`, `14 NRV 2026`, `WB-MIFARE-01`), `Depts09To12CompleteScreens.tsx` (`KDS-TICKET-01`, `FTR-325-01`), `Depts13To16CompleteScreens.tsx` (`WB-GUARD-8841`).
- `StaffMobileScreens.tsx`: L695 default defect text, L1058–1061 interlock button `data-chlorine="1.50"`/`data-ph="7.40"`/`data-temp="41.2"`.
- `portal-server.tsx` (L3929 `'VILLA-301'`, L5805 `'NARVEN_RESORT_SEEDED'`), `hospitality-models-m01-to-m20.ts` (L1062 `'VILLA-401'`), `hardware-and-cutover-cluster-controller.ts` (L751 `'POS-CASHIER-01'`).
