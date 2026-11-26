# Panoptesh — Complete Line-by-Line `.ts` / `.tsx` Hardcode Audit (51 Source Files)

Generated from 3 parallel batch read-only audits covering every `.ts` and `.tsx` source file across `apps/web-enterprise/src/` (21 files), `apps/edge-api-server/src/` + `packages/ui/src/` (21 files), and `apps/pos-kds-terminal/src/` + `apps/staff-mobile-pwa/src/` + `apps/guest-owner-superapp/src/` (9 files).

---

## Summary by Priority Tier

### Tier 1 — Core PMS & Live UI Surfaces (Fix First)
1. **`apps/web-enterprise/src/screens/PMSScreens.tsx`**:
   - `L92–209`: `DEFAULT_TAPE_CHART_ROOMS` static room array (`101`..`V01`, `Block A1`..`Thermal Villas`) — still defaulted by `TapeChartScreenController` (`index.ts:1071`).
   - `L647`: fallback `'101'`; `L721, L2427`: hardcoded `kdvRate: toDecimal('0.10')`.
   - `L898–900`: hardcoded block filter pills (`Block A1 Lock-Off Suites`, `Thermal Villas`, `Deeded Devremülk`).
   - `L1048–1057`: hardcoded lock-off connector `101 ↔ 102`.
   - `L1409–1447`: hardcoded fallback adult rate `'4850.00'`, `'BAR_THERMAL_STD'`, child brackets, sample child DOBs; `L1621–1622`: sample MRZ string.
   - `L2112, L2146–2174, L2461, L2517, L2530`: hardcoded `'FOL-001'` on `NWindowFolioScreen` buttons.
   - `L2954–2966`: hardcoded `'101'` & `'Window 1 (VKN_HOTEL_OPCO_01)'`.
2. **`apps/web-enterprise/src/portal-server.tsx`**:
   - `L643`: hardcoded `<span class="station-chip">STATION-01</span>`.
   - `L3160, L3292, L3628`: fallback room IDs `'UNIT-101'`, `'101'`, `'304'`; `L3324–3787`: fallback `'FOL-001'`/`'FOLIO-1001'`.
   - `L3369`: `sellerVkn: '9990001111'`; `L3520, L3752, L3797`: `'OUTLET-NRV-REST-01'`, `'Panorama Restaurant'`.
   - `L4957`: hardcoded `allowedOutletIds: ['OUTLET-NRV-REST-01', 'OUTLET-MAIN-REST', 'OUTLET-SPA-01', 'OUTLET-BAR-01']`.
   - `L6325–6327`: hardcoded `'HOTEL_VKN'` & `'9990002222'` in CSV export.
3. **`apps/web-enterprise/src/index.ts`**:
   - `L681–687`: hardcoded `pocketCapTry = '250.00'` & `<TESIS>NARVEN_TERMAL_KASABASI</TESIS>` in KBS XML.
   - `L1071, L1321–1478`: legacy controllers defaulting to `DEFAULT_*` mock arrays (`6290541234`, `DEFAULT_GIB_QUEUE_DOCUMENTS`, `DEFAULT_BANK_POS_BATCHES`, `DEFAULT_CHANNEL_RATE_GRID`, `DEFAULT_BEO`, `DEFAULT_DSAR_REQUESTS`).
4. **`packages/ui/src/index.ts` & `packages/ui/src/hospitality-client-runtime.ts` & `packages/ui/src/ui-action-registry.ts`**:
   - `packages/ui/src/index.ts:384–410`: 4 hardcoded Narven VKN entity names (`Narven Otelcilik A.Ş.`, etc.); `L466`: hardcoded `kdvRate: 0.10`.
   - `packages/ui/src/hospitality-client-runtime.ts:695–769`: hardcoded badge presets (`BADGE-GM-01`, `BADGE-FD-01`, etc.); `L2984–3890`: hardcoded click/drag demo fallbacks (`Prof. Dr. İrem Çelik`, `28491028374`, `Room 304`, `Thermal Suite 402`, `Kıymalı Narven Pidesi`, `FX 38.5000`, `FOL-001`, `CHK-101`).
   - `packages/ui/src/ui-action-registry.ts:144, 190, 223`: hardcoded room `1204`, month `november`, `101 ↔ 102`.
5. **`apps/web-enterprise/src/live-workbench-hydrator.tsx` & `drawer-overlay-engine.tsx`**:
   - `live-workbench-hydrator.tsx:171–597`: hardcoded `defaultValue`s across 31 router forms (guest names, TCKNs, rooms, prices).
   - `drawer-overlay-engine.tsx:1438–2088`: hardcoded `defaultValue`s across drawer forms (`10000000146`, `1234567890`, `Allianz Worldwide Care DE`, `SKU-BOLU-MANDA-SUTU`, FX `36.40`/`37.15`, prices).

---

### Tier 2 — Legacy In-Memory Engine (`apps/edge-api-server/src/`)
1. **`state/stateful-resort-database.ts`** (`L482–1873`): Full `seedDefaultState()` with `TENANT-NARVEN-01`, `businessDate = '2026-07-15'`, hardcoded units (`100`, `100A`, `100B`, `101`, `102`, `201`, `301`), reservations (`RES-1001..1003`), guests (`Ahmet Yilmaz`, `Fatma Demir`, `Mehmet Kaya`), folios, TCKN `24681357994`, POS checks, WMS lots, Devremülk contracts, and HR staff.
2. **`state/router-state-synchronizer.ts`** (`L23–4475`): `TENANT-NARVEN-01`, `createInitialFolioWindowLineItems` (`9600.00`, `3450.00`, etc.), `initializeDefaults()` with Narven company names, `9990002222..4444`, seeded reservations/arrivals/queue/folios/senets/checks.
3. **`routers/domain-router-handlers.ts`** (`L182–3854`): Hardcoded seed arrays, Narven strings (`Narven Termal Resort`), VKNs (`9990001111..4444`), rooms, guests, prices, and FX rates across all 31 legacy router handlers.
4. **`http-rpc-gateway.ts`** (`L796–11675`): Legacy VKN alias map (`9990002222..4444`), `seedNarvenResortState` / `runNarven24hOperationalCycle` (`L8250–9295`), hardcoded Lock-Off `UNIT-CH-100A/B ↔ UNIT-PAR-100`, hardcoded PDF/UBL/saga/workflow fallbacks.
5. **`solvers/hospitality-models-m01-to-m20.ts`** (`L286–2557`): Hardcoded default inputs/prices/tariffs across M01–M19.
6. **`hardware-and-cutover-cluster-controller.ts`** (`L266–982`): `'Narven Thermal Guest'`, `'CUTOVER-NARVEN-'`, hardcoded POS/B2B fallbacks.
7. **`persistence/persistent-router-bridge.ts`** (`L758–2287`) & **`godview/godview-flight-recorder.ts`** (`L81–911`): hardcoded IPs (`10.10.0.10`), `'Bolu'` weather labels, `'sys_operator'`.

---

### Tier 3 — Sister Apps (`pos-kds-terminal`, `staff-mobile-pwa`, `guest-owner-superapp`)
1. **`apps/pos-kds-terminal/src/pos-kds-server.tsx` & `screens/PosAndKdsScreens.tsx`**:
   - Hardcoded Narven restaurant titles (`NARVEN PANORAMA TERMAL RESTORAN`), `DEFAULT_POS_MENU_ITEMS` (`Kıymalı Narven Pidesi`, `Bolu Mengen Kuzu İncik`, etc.), `DEFAULT_KDS_TICKETS`, `DEFAULT_BUFFET_PANS`, `Table 14 (Terrace)`, `CHK-101`, `WB-MIFARE-304`, `Room 304`, `Charge to Room Folio (101)`, hardcoded BOM SKU map.
2. **`apps/staff-mobile-pwa/src/staff-pwa-server.tsx` & `screens/StaffMobileScreens.tsx`**:
   - Hardcoded `'Narven Field Operations PWA'`, `DEFAULT_TURNOVER_ROOMS` (`Room 304`, `Room 305`, `101`), `DEFAULT_MINIBAR_ITEMS`, `DEFAULT_VALET_TICKETS` (`34 VR 8812`, `Mehmet Demir`), `DEFAULT_POOL_SENSORS`, `Fatma Kaya`, `HK-MAID-12`, `ASSET-KALE-LOCK-304`, `2026-12-31` expiry dates. *(Note: `staff-pwa-server.tsx` now replaces `roomTurnovers` & `cmmsWorkOrders` from PostgreSQL on load, but fallback arrays and form defaults remain.)*
3. **`apps/guest-owner-superapp/src/guest-superapp-server.tsx` & `screens/GuestSuperAppScreens.tsx`**:
   - Hardcoded `'NARVEN THERMAL TOWN & RESORT'` / `'Bolu Geothermal Wellness Sanctuary'` branding, `Date.UTC(2026, 10, 12)` (`L133–135`), `DEFAULT_BATH_SLOTS`, `DEFAULT_FOLIO_CHARGES`, `DEFAULT_TAPU_SUMMARY`, `DEFAULT_AIDAT_LEDGER`, `DEFAULT_RENTAL_PAYOUT`, `Prof. Dr. İrem Çelik`, `Thermal Suite 402`, `OWNER-AYDIN-01`, `VILLA-303`, `RES-88219-IREM`. *(Note: `guest-superapp-server.tsx` now hydrates `mobileCheckIns` from PostgreSQL `reservation_master` on load, but fallback arrays and branding remain.)*

---

### Tier 4 — Secondary / Legacy Screens (`apps/web-enterprise/src/screens/`)
- **`ExecutiveAndDeptScreens.tsx`**: `L69` `'UNIT-101'`, `L367–370` `fxRateEur = 37.5`, `/ 1.12`, `* 0.62`.
- **`CommercialAndCrmScreens.tsx`**: `DEFAULT_OTA_CHANNELS`, `DEFAULT_CHANNEL_RATE_GRID`, `DEFAULT_CHILD_AGE_TIERS`, `DEFAULT_BEO`, `Grand Narven Balo Salonu`, `DEFAULT_STAFF_ROSTER`, `DEFAULT_DSAR_REQUESTS`.
- **`FinanceAndStatutoryScreens.tsx`**: `DEFAULT_MULTI_VKN_ENTITIES` (`NARVEN TERMAL A.Ş.` `6290541234`, etc.), `DEFAULT_BANK_POS_BATCHES`, `DEFAULT_CUTOVER_CHECKS`.
- **`MedicalAndRecreationScreens.tsx`**: `L365` `VKN 9990002222`, `AKR-SAGTUR-2026-8812`, `DEFAULT_RETAIL_TENANTS` VKNs.
- **`EngineeringSecurityAndGovernanceScreens.tsx`**: `WO-804`/`Mehmet Usta`, `DEFAULT_OPERATIONAL_POLICIES` (`25,000 TRY Max`).
- **`Depts01To04` / `Depts05To08` / `Depts09To12` / `Depts13To16` / `Depts17To20CompleteScreens.tsx`**: Interactive workbench `defaultValue`s in screen footers + fallback synthetic IDs (`RM-101`, `CNT-DEV-2026-99`, `EMP-101`) + suppressed legacy JSX mock tables.

---

### Clean Files Confirmed (12 Files with Zero Business/Demo Hardcodes)
- `apps/web-enterprise/src/start-portal.ts`
- `apps/web-enterprise/src/live-pg-cache.ts`
- `apps/web-enterprise/src/screens/screen-pg-table-map.tsx`
- `apps/web-enterprise/src/screens/LivePgDomainTable.tsx`
- `apps/web-enterprise/src/screens/LiveOtaChannelManagerPanel.tsx`
- `apps/edge-api-server/src/index.ts`
- `apps/edge-api-server/src/persistence/canonical-repository-registry.ts`
- `apps/edge-api-server/src/routers/canonical-procedure-map.ts`
- `apps/edge-api-server/src/offline/offline-downtime-pack.ts`
- `packages/ui/src/jsx-runtime.ts`
- `packages/ui/src/terminal-session-and-chords.tsx`
- `packages/ui/src/hospitality-design-system-css.ts`
