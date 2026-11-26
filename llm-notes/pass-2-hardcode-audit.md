# Pass-2 Hardcode Audit Report (Post-Tier 1–4 Cleanup & 006 DB Spots)

Generated: 2026-11-25  
Auditor: Solo Pass-2 Hardcode Auditor (`research` subagent)  
Scope: `apps/` and `packages/ui/src/` (excluding `dist/`).

---

## HIGH — Live Core PMS & Sister App UI (Renders in Production / Empty-PG State)

### 1. Live `StatefulRouterSynchronizer` Empty-PG Bleed (`PMS-01`, `EXEC-01`/`EXEC-01B`, `RPT-STUDIO`/`RPT-*`, `Depts01To04`)
When PostgreSQL is empty (`facilityTopology.units.length === 0`, `pgReservations.length === 0`), `live-pg-cache.ts` skips `.clear()` (`apps/web-enterprise/src/live-pg-cache.ts:259,297`) and `liveFolios` / `liveOutboxItems` / `liveLots` are never cleared. As a result, `StatefulRouterSynchronizer` still injects seeded demo records directly into live screens:
- `apps/edge-api-server/src/state/router-state-synchronizer.ts:396-481` — Hardcoded units `100`, `100A`, `100B`, `101`, `102`, `204`, `205`, `2204`.
- `apps/edge-api-server/src/state/router-state-synchronizer.ts:484-599` — Hardcoded demo guests & stays: `'Ayse Demir'`, `'Kerem Kaya'` (Room `101`, `10500.00`), `'Fatma Sahin'` (Room `102`, `7000.00`), `'Mert Yilmaz'` (`RES-INIT-001`, `9600.00`), `'Burak Oz'` (`ROOM-204`), `'Merve Koc'` (`ROOM-205`).
- `apps/edge-api-server/src/state/router-state-synchronizer.ts:602-712` — Hardcoded folios `'FOL-001'` (`8500.00` + `640.00` = `9140.00 TRY`) and `'FOLIO-1001'` (`24166.00 TRY`) with `'Narven Otelcilik A.Ş. (VKN_HOTEL_OPCO_01)'`, `'9990002222'`, `'9990003333'`.
- `apps/edge-api-server/src/state/router-state-synchronizer.ts:819-833` — `'SKU-BOLU-MANDA-SUTU'` (`32.00`), `'Bolu Et ve Sut Entegre A.S.'`.

### 2. Core PMS Live Screens & Shared Client Runtime (`apps/web-enterprise` & `packages/ui`)
- `apps/edge-api-server/src/godview/godview-flight-recorder.ts:126-127, 175` — `'Bolu Micro-Climate, Snowfall & Highway Arrival Wave Feed'`, `'Ambient Bolu weather...'`, `'benchmarked against Bolu heating degree-days'`.
- `apps/web-enterprise/src/screens/Depts01To04CompleteScreens.tsx:4581-4582` — Hardcoded yield comparison cells `'6,800.00 TRY (2+1)'` and `'7,400.00 TRY (1+1 + 1+0)'` on every reservation row.
- `apps/web-enterprise/src/screens/Depts01To04CompleteScreens.tsx:2718` — `placeholder="City (e.g. Bolu)"`.
- `apps/web-enterprise/src/screens/PMSScreens.tsx:530` — Fallback `unitCode: normUnit || rawAssigned || '101'`.
- `packages/ui/src/hospitality-client-runtime.ts`:
  - `:2985, 3054, 3498, 3532, 3883` — Fallback unit `'101'`.
  - `:3117, 3153, 3186` — Fallback room `'Thermal Suite 402'`.
  - `:3318, 3353, 3374, 3385` — Fallback `'CHK-101'`, `'WB-MIFARE-304'` (`:3376`), `'304'` (`:3377`).
  - `:3415, 3420, 3433, 3439` — Fallback `'Room 304 (Deluxe Thermal)'`, `'Ayşe Yılmaz'`, `'Room 304'`.
  - `:3465-3469` — Fallback `'VALET-101'`, `'34 NRV 402'`.
  - `:3536` — Fallback sharers `'Dr. Emre Çelik, Elif Çelik'`.
  - `:3654-3700` — Fallback `'FOL-001'`, `'RM-101'`, hardcoded FX rate `tcmbExchangeRate: fpds.tcmbExchangeRate || '38.5000'` (`:3683`).
- `packages/ui/src/index.ts:466` — Hardcoded `kdvRate: new Decimal('0.10')` in `NWindowFolioViewModel`.

### 3. Sister App #1: Guest & Devremülk SuperApp (`apps/guest-owner-superapp`, `:4103`)
- `apps/guest-owner-superapp/src/guest-superapp-server.tsx`:
  - `:601-603` — `PWA_MANIFEST_CONTENT` Narven branding.
  - `:622-629` — `SERVICE_WORKER_JS_CONTENT` (`narven-superapp-v2`, `/maps/narven-thermal-resort-map`).
  - `:764-767` — Live top header crest `'NRV'`, `'NARVEN THERMAL TOWN & RESORT'`, `'Bolu Geothermal Wellness Sanctuary...'`.
  - `:903, 1463, 4026` — HTML `<title>` and PDF filenames `'narven-superapp-*.pdf'`.
  - `:2413` — Password reset SMS `'Narven Devremülk geçici şifreniz...'`.
  - `:4669, 4692, 4716, 4727` — `/login` page Narven title & placeholders.
- `apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.tsx`:
  - `:671` — Hero badge `'NARVEN THERMAL TOWN & DEVREMÜLK RESORT · BOLU GEOTHERMAL CAMPUS'`.
  - `:876` — BLE key card `'NARVEN THERMAL TOWN · VIP ACCESS CREDENTIAL'`.
  - `:375-376` — Component defaults `'Prof. Dr. İrem Çelik'`, `'Thermal Suite 402'`.
  - `:77-168, 385-406, 452-463, 1198` — `guest-superapp-server.tsx:815` does not pass `bathSlots`, `tapuSummary`, `aidatLedger`, or `rentalPayout` to SSR, so live HTML still renders `DEFAULT_BATH_SLOTS`, `DEFAULT_TAPU_SUMMARY`, `DEFAULT_AIDAT_LEDGER`, `DEFAULT_RENTAL_PAYOUT`, `DEED-KMK-AYDIN-303-P10`, `RES-NRV-ARRIVAL-01`, `data-gross="70000.00"`.

### 4. Sister App #2: Staff Mobile PWA (`apps/staff-mobile-pwa`, `:4102`)
`staff-pwa-server.tsx:2460, 2546, 2597` passes `liveState: store` but omits `turnoverRooms`, `minibarItems`, `valetVehicles`, `poolSensors`, and `poolCircuits` props, so SSR falls back to `DEFAULT_*` arrays:
- `apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx`:
  - `:124-166, 407` — `DEFAULT_TURNOVER_ROOMS` (`304`, `305`, `101`).
  - `:178-233, 408` — `DEFAULT_MINIBAR_ITEMS` (`35.00`–`120.00 TRY`, `'Bolu Ihlamur & Adaçayı Kiti'`, `data-room="101"` at `:644`).
  - `:245-264, 1068` — `DEFAULT_VALET_TICKETS` (`VALET-101`, `Mehmet Demir`, `VALET-102`, `Selin Yıldız`).
  - `:275-334, 1069-1070` — `DEFAULT_POOL_SENSORS` / `DEFAULT_POOL_CIRCUITS`.
  - `:401-402` — Defaults `'Room 304 (Deluxe Thermal)'`, `'Fatma Kaya'`.
- `apps/staff-mobile-pwa/src/staff-pwa-server.tsx`:
  - `:2547, 2558, 2598, 2639` — SSR fallback `'Room 304 (Deluxe Thermal)'` and `value="Room 304"`.
  - `:105, 832, 891-892, 1563, 1634, 1709-1710, 1838, 2025, 2174, 2186, 2249, 2337, 2342` — API/JS fallbacks `'101'`, `'VALET-101'`, `'304'`, `'UNIT-304'`, `'ASSET-KALE-LOCK-304'`.
  - `:217-218` — Hardcoded 10% / 20% KDV divisor in minibar posting.

### 5. Sister App #3: POS & Kitchen KDS Terminal (`apps/pos-kds-terminal`, `:4101`)
- `apps/pos-kds-terminal/src/pos-kds-server.tsx`:
  - `:552` — Live navbar brand `'Narven Panorama Thermal Restaurant & Pool Bar • Terminal POS-01'`.
  - `:179, 735, 1518, 2493` — Fallback `'Kıymalı Narven Pidesi'` (`250.00 TRY`) / `'Kuzu Incik (580.00 TRY)'`; `:275` `'SKU-BOLU-MANDA-SUTU'`.
  - `:608, 690, 733, 1506, 1666, 2300, 2491, 2684, 2729` — Fallbacks `'CHK-101'`, `'Table 14 (Terrace)'`, `'VKN_HOTEL_OPCO_01'`.
- `apps/pos-kds-terminal/src/screens/PosAndKdsScreens.tsx`:
  - `:156-230, 457` — `pos-kds-server.tsx:2895` does NOT pass `menuItems` (hydrated from `pos_menu_plu_item`) into SSR props, so `DEFAULT_POS_MENU_ITEMS` still renders live (`'Kıymalı Narven Pidesi'`, `'Bolu Mengen Kuzu İncik'`, etc.).
  - `:701-702, 1127, 1135` — Hardcoded `data-room="101"` and `'Charge to Room Folio (101)'`.
  - `:891-895` — Hardcoded `data-item-name="Kıymalı Narven Pidesi"`, `data-amount-try="250.00"`.

---

## MEDIUM — Secondary Screens, Collapsed Legacy Drawers, Drawer Forms & API Fallbacks

1. **Collapsed Legacy `<details>` & Secondary Screens (`apps/web-enterprise`)**:
   - `PMSScreens.tsx:2011, 2045, 2054, 2063, 2073, 2360, 2416, 2429` (`FOL-001`), `:2853-2854` (`'101'`).
   - `ExecutiveAndDeptScreens.tsx:69` (`'UNIT-101'`).
   - `Depts05To08CompleteScreens.tsx:157..587, 1265, 1440, 1820, 2493` (`defaultValue`s `'101'`, `'VALVE-TH-101'`, `'FOLIO-NRV-101'`, `'RES-NRV-001'`, etc.).
   - `Depts09To12CompleteScreens.tsx:247, 462, 690, 916` (`CHK-POS-101`).
   - `Depts13To16CompleteScreens.tsx:80, 216, 228` (`KID-CUSTODY-101`, `EQ-101`).
   - `Depts17To20CompleteScreens.tsx:60, 111, 135, 1724, 1727, 2057` (`EMP-101`, `Room 101`).
2. **Drawer & Workbench Hydrator Form Defaults**:
   - `drawer-overlay-engine.tsx:1149, 1441-1902` (`ENT-101`, `STAY-2026-101`, `1234567890`, `FOL-001`, FX `36.40`/`37.15`, `38.5`).
   - `live-workbench-hydrator.tsx:340, 400, 426, 478, 491` (`Mehmet Demir`, `Ahmet Yilmaz`, `SPA-APT-101`, `GUARD-TC-98765432100`, `101`).
3. **API Gateway, Portal Server & Domain Router Fallbacks**:
   - `domain-router-handlers.ts`: `:569, 805, 814` (guest names), `:1161-1319, 3219-3220` (`FOL-001`, VKNs `9990002222..4444`), `:1936-1998, 3768-3770` (FX `35.00..37.20`), `:2645-2819, 3842` (`SKU-BOLU-MANDA-SUTU`, `PROP-BOLU-01`).
   - `http-rpc-gateway.ts`: `:796..10144` (`FOL-001`, VKNs `9990002222..4444`), `:8252-9241` (`seedNarvenResortState`), `:10047-10050` (`Prof. Dr. İrem Çelik`), `:10594-10617` (`Bolu`, `1234567890`), `:11680` (`PROP-BOLU-NARVEN-01`).
   - `portal-server.tsx`: `:3160..3964, 5326` (event-bridge fallbacks `UNIT-101`, `OUTLET-NRV-REST-01`, `DEED-KMK-NRV-301-P10`), `:5780-5805` (Narven simulation endpoint).
   - `stateful-resort-database.ts:578-1045, 1240` (in-memory constructor fixtures).
   - `hospitality-models-m01-to-m20.ts:172, 1378, 2303` (`Bolu Winter Building HVAC...`, `SUP-MEAT-BOLU`, `PROP-BOLU-01`).

---

## LOW — Dead / Suppressed Legacy JSX & Unused `DEFAULT_*` Exports

1. **Suppressed `middleChildren` in `Depts*CompleteScreens.tsx`**:
   - `Depts05To08CompleteScreens.tsx:2092, 2803-2825, 3090`.
   - `Depts13To16CompleteScreens.tsx:3372..4478`.
2. **Unused `DEFAULT_*` Arrays & Legacy Class Controllers**:
   - `FinanceAndStatutoryScreens.tsx:89-198, 664-755, 1056` & `apps/web-enterprise/src/index.ts:76-98, 1322-1479`.
   - `MedicalAndRecreationScreens.tsx:749-874, 1349-1481, 1834, 2144-2318`.
   - `CommercialAndCrmScreens.tsx:565-696, 1046-1120, 1408-1470`.
   - `EngineeringSecurityAndGovernanceScreens.tsx:331-413, 856-960, 1310-1430, 1856-1944, 2311-2551`.
   - `PosAndKdsScreens.tsx:232-388` (`DEFAULT_POS_CHECK_LINES`, `DEFAULT_KDS_TICKETS`, `DEFAULT_BUFFET_PANS`).
