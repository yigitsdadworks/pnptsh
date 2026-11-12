# Research 021: Predictive Housekeeping, Resort Engineering & Geothermal SCADA, and Turkish HR/Payroll (*SGK / Bordro / PDKS*) Deep-Dive Specification

**Target Platform:** Panoptesh Hotel & Timeshare Enterprise Platform (`panoptesh-hotel`, Flagship: *Narven Termal Kasaba*, Bolu — 450,000 $\text{m}^2$ forested mountain resort, multi-bedroom residential timeshare apartments `1+1`, `2+1`, `3+1`, luxury forest `Villas`, hotel blocks, and *Ashvin Health & Thermal SPA*)  
**Benchmarks Synthesized:** Optii Housekeeping, Flexkeeping, Amadeus HotSOS, Knowcross, ElektraWeb Kat Hizmetleri & Teknik Servis, Logo Bordro Plus, Kolay İK, and Turkish Statutory Labor/SGK/Ministry of Health Frameworks (*4857 Sayılı İş Kanunu, 5510 Sayılı SGK Kanunu, 3308 Sayılı Mesleki Eğitim Kanunu, 6735 Sayılı Uluslararası İşgücü Kanunu, Yüzme Havuzlarının Tabi Olacağı Sağlık Esasları Hakkında Yönetmelik, Lejyoner Hastalığı Kontrol Usul ve Esasları Hakkında Yönetmelik*).

---

## 1. Predictive Housekeeping & Turnover Operations (Optii / Flexkeeping / HotSOS / ElektraWeb Superset)

### 1.1 Why Standard Hotel Room-Count Housekeeping Fails in a Timeshare Thermal Town
Traditional hotel PMS housekeeping modules assign Room Attendants (*Kat Görevlileri / Maid*) a flat quota of rooms per shift (e.g., 14 rooms/day). At *Narven Termal Kasaba*, a flat room-count model causes severe labor distortion and union/staff grievances because unit typologies vary by up to $4.5\times$ in floor area, bathroom count, kitchenware washing requirements, and thermal tub scrubbing:
- A `1+1` apartment ($65\text{ m}^2$) has 1 bedroom, 1 living room with sofa-bed, 1 kitchen, and 1 thermal bathroom.
- A `3+1` duplex or forest `Villa` ($185\text{--}240\text{ m}^2$) has 3 bedrooms, 2–3 thermal/jacuzzi bathrooms, full dining/kitchen inventory (68+ porcelain/cutlery items requiring dishwashing and inventory audit), private terrace, and fireplace ash removal in winter.
- Furthermore, timeshare operations introduce **Split-Week Mid-Stay Turnovers** (where an RCI/interval guest checks out Thursday and another checks in Friday, or a 7-night owner splits usage $4+3$ nights) and mandatory **Quarterly Deep Cleans (*Detaylı Bahar Temizliği*)** during maintenance weeks (*Bakım Haftası*).

### 1.2 Dynamic Maid Credit / Point Balancing Matrix & Travel-Time Optimization
Panoptesh replaces flat room counts with an **Optii-style Dynamic Credit & Minute Engine (`HK_CREDIT_ENGINE`)**. Every shift has a configurable target capacity (default **L4 Parameter**: `HK_SHIFT_MAX_CREDITS = 16.00 credits`, equivalent to $420\text{ net working minutes}$ out of a $480\text{-minute}$ shift after subtracting $30\text{ min}$ meal break and $30\text{ min}$ morning briefing/trolley loading).

| Unit Typology | Floor Area ($\text{m}^2$) | Bed / Bath Count | Stayover (*Ara Temizlik*) Credits (Min) | Split-Week Mid-Stay Clean Credits (Min) | Departure Turnover (*Çıkış Temizliği*) Credits (Min) | Quarterly Deep Clean (*Bahar Temizliği*) Credits (Min) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Hotel Standard Room** | $32\text{ m}^2$ | 1 Bed / 1 Bath | `0.50 cr` ($13\text{ min}$) | `0.85 cr` ($22\text{ min}$) | `1.00 cr` ($26\text{ min}$) | `2.50 cr` ($65\text{ min}$) |
| **`1+1` Timeshare Residence** | $65\text{ m}^2$ | 1 Bed + Sofa / 1 Thermal Bath + Kitchen | `0.85 cr` ($22\text{ min}$) | `1.35 cr` ($35\text{ min}$) | `1.75 cr` ($46\text{ min}$) | `4.50 cr` ($118\text{ min}$) |
| **`2+1` Timeshare Residence** | $105\text{ m}^2$ | 2 Bed + Sofa / 2 Thermal Baths + Kitchen | `1.25 cr` ($33\text{ min}$) | `2.00 cr` ($52\text{ min}$) | `2.60 cr` ($68\text{ min}$) | `6.50 cr` ($170\text{ min}$) |
| **`3+1` Timeshare Residence** | $155\text{ m}^2$ | 3 Bed + Sofa / 2.5 Thermal Baths + Kitchen | `1.70 cr` ($45\text{ min}$) | `2.75 cr` ($72\text{ min}$) | `3.50 cr` ($92\text{ min}$) | `8.50 cr` ($223\text{ min}$) |
| **Forest `Villa` (VIP / Duplex)** | $220\text{ m}^2$ | 3–4 Bed / 3 Thermal Jacuzzi + Fireplace | `2.40 cr` ($63\text{ min}$) | `3.80 cr` ($100\text{ min}$) | `5.00 cr` ($131\text{ min}$) | `12.00 cr` ($315\text{ min}$) |

#### Dynamic Credit Modifiers (Real-Time Additive Weights)
1. **Occupancy & Extra Bed Weight (`+0.15 cr` per occupant above base 2):** If a `2+1` unit hosted 6 family members + 1 baby crib (*Bebek Yatağı*), the system reads `pax_adults + pax_children` from the PMS reservation and adds $+0.60\text{ credits}$ ($16\text{ min}$) for extra towel/linen stripping and sofa-bed reconstitution.
2. **Kitchen Dishwashing & Inventory Audit Penalty (`+0.30 cr`):** On `Departure Turnover` for `1+1`, `2+1`, `3+1`, and `Villas`, the attendant must verify the 68-item kitchen fixture inventory (*Demirbaş Sayımı*) and run/unload the dishwasher.
3. **Inter-Block Walking & Golf-Buggy Transit Penalty (`+0.10 cr` to `+0.35 cr`):** Because Narven spans multiple residential blocks (*A-Blok through M-Blok* and *Göknar Evleri Villas*) across sloped forest terrain, the assignment optimizer constructs a **Minimum Spanning Tree (MST)** across building floors. Moving between adjacent apartments on the same floor adds `0.00 cr`; changing floors adds `0.08 cr`; moving across detached forest blocks adds `0.25 cr` ($6.5\text{ min}$).
4. **Dynamic Rush-Queue Re-Sequencing (Optii Predictive Priority):**
   - When a guest checks out early at `08:45` or taps "Express Checkout" on the mobile app, or when Front Desk flags an incoming VIP / RCI Owner at reception as `QUEUE_RUSH` (*Kuyruk / Bekleyen Misafir*), the housekeeping engine recalculates the attendant's route in real time.
   - It pushes a high-priority audio/haptic alert to the nearest attendant's mobile PWA device, elevating that unit to the top of their queue without exceeding their `16.00 credit` cap (automatically trading an unstarted stayover room to a floating runner if necessary).

---

### 1.3 DND (*Do Not Disturb / Rahatsız Etmeyin*) Liability Protection & 48-Hour Welfare Protocol

#### Operational & Legal Problem Statement
In Turkish thermal resorts, two failure modes occur around `DND`:
1. **The "Skipped Room" Dispute:** A family leaves their mechanical DND hanger on the door (or presses the GRMS electronic DND switch) until `15:30`, removes it at `16:00`, and calls Guest Relations claiming *"Housekeeping never came to clean our apartment today; we demand compensation."* Conversely, a dishonest or overburdened attendant might falsely mark a room `DND` at `13:30` without visiting the door to shave credits off their shift.
2. **Medical / Safety Welfare Risk:** Elderly guests with cardiovascular sensitivity using high-temperature geothermal baths ($38^\circ\text{C}\text{--}41^\circ\text{C}$) are at elevated risk of syncope or medical emergencies inside residences. An unverified multi-day DND can mask a critical medical incident.

#### Step-by-Step Panoptesh DND & Welfare State Machine
```
[09:00 Shift Start]
       │
       ▼
[Maid Arrives at Door] ──(DND Active)──► [Step 1: Cryptographic Proof Capture (Mandatory <= 14:00)]
                                         • GRMS Rooms: Auto-queries KNX/Modbus register `grms_dnd_state = 1`
                                         • Non-GRMS Rooms: Maid Mobile App forces Live Camera Photo of Door Number + DND Card
                                         • EXIF GPS + Server Timestamp + Maid Employee ID watermarked (Gallery upload blocked)
                                                  │
                                                  ▼
                                   [Step 2: 14:00 Cutoff & Digital Slip]
                                   • System sends WhatsApp / SMS / In-App Notice to Guest:
                                     "Sayın Misafirimiz, saat 13:42'de DND (Rahatsız Etmeyin) uyarınız nedeniyle
                                      odanız temizlenememiştir. Talebiniz halinde 16:00'ya kadar resepsiyona bildirebilirsiniz."
                                   • Maid receives `0.10 cr` (visit proof credit); remaining `0.75–2.30 cr` reallocated.
                                                  │
                                                  ▼
                         [Step 3: Continuous DND Timer (`dnd_continuous_hours`)]
                                                  │
                       ┌──────────────────────────┴──────────────────────────┐
                       ▼ (< 24 Hours)                                        ▼ (>= 48 Hours — L4 Configurable Threshold)
         [Re-queued Next Morning Priority 1]                  [Step 4: MANDATORY L2 SECURITY & DUTY MANAGER WELFARE CHECK]
                                                              • P1 Alert fired to Duty Manager (Nöbetçi Müdür) & Chief of Security
                                                              • Step 4a: Phone Call to Room Extension + Guest GSM (2 attempts, 10m apart)
                                                              • Step 4b: Two-Person Physical Knock & Master-Key Entry with Bodycam/Witness Log
                                                              • Step 4c: Signed Welfare Resolution Code logged (`GUEST_SAFE_DECLINED_SERVICE`,
                                                                `GUEST_NOT_IN_ROOM`, or `MEDICAL_EMERGENCY_112_CALLED`)
```

- **Retrospective Reasoning:** Requiring live camera capture (blocking photo gallery selection via HTML5 `capture="environment"` + server timestamp delta $< 30\text{s}$) eliminates false DND logging by staff while providing irrefutable photographic + GRMS telemetry proof when a guest complains at checkout. Setting the welfare check threshold as an **L4 Parameter** (`HK_DND_WELFARE_CHECK_THRESHOLD_HOURS`, default `48`, tightened to `24` for solo guests aged $\ge 70$ flagged as `SOLO_SENIOR_MEDICAL_WATCH`) enforces international hospitality duty-of-care standards.

---

### 1.4 GSTC Eco-Linen Change Cycle (*Sürdürülebilir Çarşaf & Havlu Döngüsü*)
To comply with **GSTC (Global Sustainable Tourism Council)** and Türkiye's mandatory *Sürdürülebilir Turizm Sertifikası (3. Aşama)* requirements while reducing laundry water, geothermal steam, and chemical consumption:
1. **Stay-Day Modulo Calculation:** Every active reservation tracks `nights_since_last_linen_change`. The default **L4 Policy** (`HK_ECO_LINEN_CYCLE_DAYS = 3`) dictates that bed sheets (*Çarşaf, Nevresim, Yastık Kılıfı*) are changed every **3rd day of stay** (Day 3, Day 6, Day 9, etc.), unless `remaining_nights_before_checkout == 1` (never strip and replace all bed linens on Day 6 of a 7-night stay when the guest checks out tomorrow morning!).
2. **Eco-Card Override & VIP Exceptions:**
   - If the guest places the physical timber **Eco-Card (*Yeşil Doğa Kartı*)** on the bed or toggles *"Change My Linens Today"* in the Guest App, the attendant taps `GUEST_REQUESTED_LINEN_CHANGE` on their tablet (requires a 1-tap photo of the card on the bed), overriding the 3-day suppression and awarding the attendant an additional `+0.20 cr` for full bed stripping across all bedrooms.
   - **Pediatric / Thermal Sweat Soiling Override:** Attendants can log `SOILED_LINEN_EXCEPTION` (photo required) for immediate sheet replacement without waiting for Day 3.
3. **Cart Loading Manifest (*Kat Arabası Yükleme Listesi*):** At `08:00`, the laundry room (*Çamaşırhane*) and floor supervisors receive an exact floor-by-floor linen picklist computed from today's `Departure Turnovers` + `Stayovers where linen_change_due = TRUE`, preventing attendants from overloading carts or running out of King/Single duvet covers mid-corridor.

---

### 1.5 45-Point Deep Clean, Mattress Flip & Pest Control (*Biyosidal İlaçlama*) Quarantine Engine

#### A. 45-Point Quarterly Deep Clean & Mattress Rotation Matrix
Every residential unit is tracked on a **90-day Deep Clean Cycle** (`hk_unit_care_schedule`).
- **4-Phase Orthogonal Mattress Rotation (*Yatak Çevirme Matrisi*):** To prevent sagging on orthopedic king/twin mattresses, every mattress carries a waterproof QR/NFC tag sewn at the head-right corner and cycles through four states every 90 days:
  - `Q1 (Jan–Mar)`: `SIDE_A_HEAD_NORTH` (Standard Orientation)
  - `Q2 (Apr–Jun)`: `SIDE_A_HEAD_SOUTH` ($180^\circ$ Horizontal Spin — Head to Foot)
  - `Q3 (Jul–Sep)`: `SIDE_B_HEAD_SOUTH` (Vertical Flip — Top to Bottom)
  - `Q4 (Oct–Dec)`: `SIDE_B_HEAD_NORTH` ($180^\circ$ Horizontal Spin on Side B)
- **45-Point Checklist Highlights (Mandatory Photo/Supervisor Sign-off):**
  - *Thermal Bathroom (Items 1–12):* Acid descaling of thermal mineral deposits (*Kireç ve Demir Oksit Çözücü*) on brass faucets and travertine marble; whirlpool/jacuzzi pipe biofilm shock sanitization ($50\text{ ppm}$ sodium hypochlorite circulation for $20\text{ min}$); exhaust fan louver degreasing.
  - *HVAC & Textiles (Items 13–28):* Fan-coil unit (FCU) return filter washing + evaporator coil quaternary ammonium spray (`HVAC_COIL_SANITIZED`); sheer & blackout curtain (*Tül ve Fon Perde*) takedown and ultrasonic/laundry barcode scan; upholstery steam extraction (*Koltuk Yıkama*).
  - *Kitchen & Appliances (Items 29–45):* Refrigerator condenser coil vacuuming + door gasket antifungal wipe; range hood (*Davlumbaz*) aluminum grease filter dishwasher cycle; under-sink siphon trap cleaning.

#### B. Licensed Pest Control (*Biyosidal Ürün Uygulama*) & Mandatory 4-Hour Ventilation Lockout
Under the Turkish Ministry of Health **Biyosidal Ürünlerin Kullanım Usul ve Esasları Hakkında Yönetmelik**, pest control spraying inside guest apartments requires strict chemical traceability and human-exposure lockouts:
1. **Pre-Spray Registration:** The certified pest control technician (or contracted provider) logs the intervention in Panoptesh before entering the room:
   - **Active Ingredient & Ministry License No:** e.g., *Alpha-Cypermethrin $100\text{ g/L}$ SC* or *Deltamethrin*, SDS (*Güvenlik Bilgi Formu*) reference, dilution ratio, and technician's *Biyosidal Ürün Uygulayıcı Sertifikası* ID.
2. **Automatic `PEST_CONTROL_VENTILATION_HOLD` Interlock (Hard Check-In Block):**
   - The instant the technician marks `SPRAY_COMPLETED` at $t_0$ (e.g., `11:15`), the room status transitions to `OOO_PEST_QUARANTINE` (*İlaçlama Karantinası*) with two hard countdown timers:
     - **Phase 1 — Sealed Contact Dwell (`0 to 120 min`, $t_0 \to t_0 + 2\text{h}$):** Windows/doors remain closed so the aerosol/surface biocide settles. Housekeeping entry is blocked on electronic door locks.
     - **Phase 2 — Mandatory Fresh-Air Ventilation & Wipe-Down (`120 to 240 min`, $t_0 + 2\text{h} \to t_0 + 4\text{h}$):** At $t_0 + 2\text{h}$, a task is dispatched to a housekeeping runner to open balcony windows, turn on bathroom exhaust fans, and wipe food-contact kitchen counters with potable water.
   - **Hard Reception Lockout:** For the entire **4-hour window** ($240\text{ minutes}$ — configurable upwards to $12\text{ hours}$ for heavy fogging/ULV treatments), the Front Office PMS `assign_room()` and `check_in()` APIs throw a hard `ERR_BIOCIDAL_VENTILATION_HOLD_ACTIVE` error. Reception **cannot** check a family or infant into a freshly sprayed room even with a supervisor PIN; only an **L1 General Manager + L2 On-Site Doctor/HSE Officer dual-signature override** can clear a chemical hold early.

---

## 2. Resort Engineering, Geothermal Wellfield SCADA, Pool Chemistry Automation & Bolu Winter Ops

### 2.1 Geothermal Wellfield & Plate Heat-Exchanger (*Plakalı Eşanjör*) SCADA Telemetry
*Narven Termal Kasaba* operates a dedicated geothermal district heating and balneological distribution network fed by deep extraction wells (*Üretim Kuyuları*) and reinjection wells (*Reenjeksiyon Kuyuları*). Because thermal water in the Bolu graben is rich in dissolved calcium bicarbonate ($\text{Ca(HCO}_3)_2$), silica, and dissolved gases ($\text{CO}_2, \text{H}_2\text{S}$), pressure drops or temperature shifts cause rapid **calcium carbonate ($\text{CaCO}_3$) scaling (travertine deposition)** inside pipes and titanium plate heat exchangers.

#### Real-Time Modbus TCP / OPC-UA Telemetry & Predictive Fouling Math
Panoptesh polls the geothermal mechanical room PLCs every $15\text{ seconds}$ and aggregates 5-minute rollups:
1. **Extraction Wellhead (*Üretim Kuyusu*) Telemetry:**
   - Submersible pump (*Dalgıç Pompa*) VFD frequency ($\text{Hz}$), motor winding temperature ($^\circ\text{C}$), current draw ($\text{Amps}$), dynamic water level (*Dinamik Su Seviyesi*, meters below wellhead), wellhead extraction temperature $T_{\text{well}}$ ($52^\circ\text{C}\text{--}68^\circ\text{C}$), wellhead pressure $P_{\text{well}}$ ($\text{bar}$), and electromagnetic flow rate $\dot{V}_{\text{geo}}$ ($\text{m}^3/\text{h}$).
   - **Degassing & $\text{CO}_2$ Bubble Point Guard:** If wellhead pressure $P_{\text{well}}$ drops below the $\text{CO}_2$ saturation pressure ($P_{\text{sat}} \approx 2.8\text{ bar}$), $\text{CO}_2$ flashes out of solution, raising pH and precipitating massive $\text{CaCO}_3$ scale inside the wellhead valves. SCADA fires an immediate `P1_WELLHEAD_FLASHING_RISK` alarm if $P_{\text{well}} < 3.0\text{ bar}$.
2. **Plate Heat-Exchanger ($\text{PHE}$) Logarithmic Mean Temperature Difference ($\text{LMTD}$) & Fouling Index ($R_f$):**
   - For each Titanium Plate Heat Exchanger transferring heat from the primary geothermal loop ($T_{h,\text{in}}, T_{h,\text{out}}$) to the secondary clean domestic/pool loop ($T_{c,\text{in}}, T_{c,\text{out}}$), Panoptesh continuously computes the heat duty $\dot{Q}$, the $\Delta T_{\text{LMTD}}$, and the overall heat transfer coefficient $U_{\text{actual}}$:
     $$\dot{Q} = \dot{m}_c \cdot c_p \cdot (T_{c,\text{out}} - T_{c,\text{in}}), \quad \Delta T_{\text{LMTD}} = \frac{(T_{h,\text{in}} - T_{c,\text{out}}) - (T_{h,\text{out}} - T_{c,\text{in}})}{\ln\left(\frac{T_{h,\text{in}} - T_{c,\text{out}}}{T_{h,\text{out}} - T_{c,\text{in}}}\right)}$$
     $$U_{\text{actual}} = \frac{\dot{Q}}{A_{\text{plate}} \cdot \Delta T_{\text{LMTD}}}, \quad R_f\text{ (Fouling Resistance)} = \frac{1}{U_{\text{actual}}} - \frac{1}{U_{\text{clean\_baseline}}}$$
   - **Predictive Acid CIP (*Clean-In-Place*) Trigger:** Combine $R_f$ with primary-side differential pressure $\Delta P_{\text{PHE}} = P_{h,\text{in}} - P_{h,\text{out}}$. When $R_f > 0.00025\text{ m}^2\cdot\text{K/W}$ OR $\Delta P_{\text{PHE}}$ exceeds clean baseline at normalized flow by $+0.45\text{ bar}$ ($45\text{ kPa}$), Panoptesh auto-generates a preventive work order: **`WO_PHE_ACID_CIP_FLUSH`** (switch duty to Standby PHE #2, circulate inhibited sulfamic/citric acid descaling loop for $4\text{ hours}$).
3. **Anti-Scalant (*Kabuklaşma Önleyici Polimer*) Dosing Tank Telemetry:**
   - Ultrasonic level sensor on the phosphonate/polyacrylate anti-scalant chemical drum ($0\text{--}100\%$).
   - Dosing pump pulse-feedback verification (verifies chemical flow matches $\dot{V}_{\text{geo}}$ at $5\text{ ppm}$ target ratio). Triggers `P2_ANTISCALANT_LOW_LEVEL` at $< 20\%$ (72-hour reserve) and `P1_ANTISCALANT_DOSING_FAULT` if flow pulses stop while the well pump is running.
4. **Reinjection Well (*Reenjeksiyon Kuyusu*) Back-Pressure & Environmental Compliance:**
   - Turkish geothermal mining regulation (*5686 Sayılı Jeotermal Kaynaklar ve Doğal Mineralli Sular Kanunu*) mandates $100\%$ closed-loop reinjection of spent geothermal fluid and prohibits surface discharge into Bolu forest streams.
   - SCADA monitors reinjection wellhead pressure $P_{\text{reinj}}$ and flow balance $\Delta \dot{V}_{\text{loss}} = \dot{V}_{\text{extraction}} - (\dot{V}_{\text{reinj}} + \dot{V}_{\text{balneological\_quota}})$. If $P_{\text{reinj}} > 14.5\text{ bar}$ (formation clogging / injectivity decline) or $\Delta \dot{V}_{\text{loss}} > 5\%$, an emergency environmental and engineering alert is dispatched.

---

### 2.2 Automated Pool Controller (ORP / pH / Chlorine), Sand-Filter Backwash & *Legionella* Governance
Narven operates multiple distinct aquatic zones inside *Ashvin SPA* and outdoor terraces: Indoor Swimming Pools, Outdoor Heated Pools, Kids' Splash Pools, and Natural Mineral Thermal Pools (*Kaplıca Havuzları*).

#### A. Regulatory Parameter Matrix & Automatic Pool Closure Interlock
Panoptesh enforces dual statutory compliance under the **Yüzme Havuzlarının Tabi Olacağı Sağlık Esasları Hakkında Yönetmelik** and the **Lejyoner Hastalığı Kontrol Usul ve Esasları Hakkında Yönetmelik**:

| Parameter | Indoor Chlorinated Pool | Outdoor Chlorinated Pool | Kids Pool (*Çocuk Havuzu*) | Thermal / Mineral Pool (*Termal Havuz*) | Hard Auto-Closure Interlock Bound |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **pH Value** | $7.20 \text{ -- } 7.40$ (Legal: $6.5\text{--}7.8$) | $7.20 \text{ -- } 7.40$ (Legal: $6.5\text{--}7.8$) | $7.20 \text{ -- } 7.40$ (Legal: $6.5\text{--}7.8$) | $6.80 \text{ -- } 7.60$ (Natural Mineral Buffer) | $< 6.50 \text{ or } > 7.80$ for $> 15\text{ min}$ |
| **Free Chlorine (*Serbest Klor*)** | $1.00 \text{ -- } 1.50\text{ mg/L (ppm)}$ | $1.00 \text{ -- } 3.00\text{ mg/L (ppm)}$ | $1.00 \text{ -- } 1.50\text{ mg/L (ppm)}$ | $0.80 \text{ -- } 1.50\text{ mg/L}$ (or Bromine $2.0\text{--}4.0\text{ mg/L}$) | $< 0.80\text{ mg/L or } > 3.50\text{ mg/L}$ |
| **Combined Chlorine (*Bağlı Klor*)** | $\le 0.20\text{ mg/L}$ | $\le 0.20\text{ mg/L}$ | $\le 0.20\text{ mg/L}$ | $\le 0.20\text{ mg/L}$ | $> 0.30\text{ mg/L}$ (Triggers Fresh Water Dilution + Breakpoint Shock) |
| **ORP (Redox Potential)** | $700 \text{ -- } 780\text{ mV}$ | $680 \text{ -- } 780\text{ mV}$ | $720 \text{ -- } 780\text{ mV}$ | $680 \text{ -- } 750\text{ mV}$ | $< 650\text{ mV}$ (Immediate Disinfection Deficit Alert) |
| **Water Temperature ($^\circ\text{C}$)** | $26.0 \text{ -- } 28.5^\circ\text{C}$ | $25.0 \text{ -- } 28.0^\circ\text{C}$ | $30.0 \text{ -- } 32.0^\circ\text{C}$ | $37.0 \text{ -- } 41.0^\circ\text{C}$ | $> 42.0^\circ\text{C}$ (Hyperthermia Valve Shutoff) |

1. **Live Modbus PLC Ingestion + 3x/Day Manual Photometer Cross-Check (*DPD-1 / DPD-3 / Phenol Red*):**
   - Online amperometric/potentiometric probes (e.g., ProMinent Dulcomarin / BWT) stream `pH`, `ORP (mV)`, `Free Chlorine (ppm)`, and `Temp` every $60\text{ seconds}$.
   - However, high mineral conductivity in thermal water causes electrode drift! Therefore, the system enforces a mandatory **3x/Day Manual Photometer Verification** at **`07:30` (Pre-Opening), `13:30` (Peak Bather Load), and `19:30` (Evening)** using a Bluetooth-connected digital photometer (e.g., Lovibond Scuba / Palintest).
   - **Sensor Drift Calibration Trigger:** If $|\text{Cl}_{\text{PLC}} - \text{Cl}_{\text{Photometer}}| > 0.25\text{ mg/L}$ or $|\text{pH}_{\text{PLC}} - \text{pH}_{\text{Photometer}}| > 0.20$, Panoptesh automatically flags the online probe as `PROBE_CALIBRATION_REQUIRED` and generates an urgent technician calibration ticket.
2. **Automatic Pool Closure Interlock (`POOL_BIO_CHEMICAL_CLOSURE_INTERLOCK`):**
   - If Free Chlorine drops below statutory minimum ($< 0.80\text{ mg/L}$), spikes above safe respiratory/mucosa threshold ($> 3.50\text{ mg/L}$ due to dosing pump runaway), or pH breaches $[6.5, 7.8]$ continuously for $> 15\text{ minutes}$ (or on manual photometer entry):
     1. Chemical dosing pumps are interlocked if over-dosing (`Cl > 3.50`).
     2. Digital signage outside the pool entrance and the Ashvin SPA reception dashboard flip to **`HAVUZ BAKIMDA / KİMYASAL DENGELEME — GİRİŞE KAPALI`**.
     3. The On-Duty Lifeguard (*Nöbetçi Cankurtaran*) and SPA Manager receive a mandatory acknowledgment alarm on their wearable/mobile devices to evacuate bathers until a follow-up DPD-1 photometer test confirms statutory recovery.

#### B. Sand-Filter Differential Pressure ($\Delta P$) Backwash (*Ters Yıkama*) Engine
- Each multilayer quartz sand & anthracite filter (*Kuvars Kum Filtresi*) has inlet ($P_{\text{in}}$) and outlet ($P_{\text{out}}$) pressure transducers.
- **Clean Filter Baseline:** $\Delta P_{\text{clean}} \approx 0.20\text{--}0.35\text{ bar}$.
- **Automated Backwash Trigger:** When $\Delta P = P_{\text{in}} - P_{\text{out}} \ge 0.50\text{ bar}$ ($50\text{ kPa}$) OR time since last backwash exceeds $72\text{ hours}$ (or $24\text{ hours}$ for high-bather-load thermal pools), Panoptesh schedules a **`BACKWASH_SEQUENCE`** during the `22:30` post-closing window (4 min Backwash $\to$ 1 min Rinse $\to$ Balance Tank Refill + Flocculant dosing) and logs the exact $\text{m}^3$ of wastewater discharged.

#### C. Monthly *Legionella pneumophila* Lab Sample Chain-of-Custody
Under the **Lejyoner Hastalığı Kontrol Usul ve Esasları Hakkında Yönetmelik**, thermal hotels must maintain a certified *Su Yönetim Planı* and Responsibility Officer (*Sorumlu Kişi* with an 8-hour Ministry certificate):
1. **Domestic Hot Water Thermal Barriers:** Boiler storage tanks (*Boyler*) must remain $\ge 60^\circ\text{C}$, and the return circulation loop (*irkülasyon dönüş hattı*) must never stay below $50^\circ\text{C}$ (`SCADA_BOILER_LEGIONELLA_PASTEURIZATION_CYCLE`: weekly automated $70^\circ\text{C}$ thermal shock for $60\text{ min}$ at `03:00 AM` on Mondays).
2. **Monthly Accredited Lab Sampling Ledger:** Every 30 days, Panoptesh generates a random + fixed sampling route covering: (a) all thermal pools and jacuzzis, (b) balance tanks (*Denge Tankları*), (c) boiler bottoms, and (d) the farthest apartment showerheads (*En Uzak Uç Nokta Duş Başlıkları*) in each residential block.
3. **Chain-of-Custody & CFU/L Escalation:** Tracks bottle barcode, sodium thiosulfate neutralization, cold-chain courier handoff to Public Health Laboratory (*Halk Sağlığı Laboratuvarı*), and result ingestion ($\text{CFU/L}$). Any non-zero *Legionella* detection ($\ge 100\text{ CFU/L}$ in domestic water or $> 0\text{ CFU/L}$ in thermal spa pools) immediately triggers statutory decontamination protocols (`HYPERCHLORINATION_50PPM` + showerhead acid descaling + mandatory re-sampling after 48 hours).

---

### 2.3 Critical Utility Telemetry & Bolu Mountain Winter Readiness (*Kış Operasyonu*)
Located at ~$850\text{ meters}$ elevation in the forested Bolu mountains, Narven faces $-15^\circ\text{C}$ blizzards, heavy wet snowfall, and rural utility grid blackouts.

1. **Diesel Generator Weekly Auto-Test & Fuel Tank Telemetry:**
   - Every Tuesday at `10:00 AM`, SCADA monitors the Automatic Transfer Switch (ATS) and Diesel Generators ($3 \times 1,250\text{ kVA}$ synchronized Cummins/Perkins units) during a $15\text{-minute}$ no-load/load test: crank time ($\text{ms}$), jacket water heater temp ($\ge 40^\circ\text{C}$ so the engine starts instantly in $-15^\circ\text{C}$ weather!), oil pressure ($\text{bar}$), alternator frequency ($50.0\text{ Hz}$), and starter battery voltage ($\ge 24.8\text{ V DC}$).
   - **Fuel Reserve Autonomy Calculator:** Ultrasonic level sensors in the underground diesel tanks calculate remaining hours of full-resort winter heating/lighting autonomy at current kW burn rate. If reserve drops below **48 hours of winter load** ($< 45\%$ tank volume), an urgent procurement alert is sent to Purchasing and General Management.
2. **UPS Battery Health & Impedance Monitoring:**
   - SNMP/Modbus polling of central IT, Front Office, GRMS, and Emergency Lighting UPS units: internal battery temperature ($> 30^\circ\text{C}$ degrades VRLA battery life by $50\%$), string impedance ($\text{m}\Omega$), and runtime remaining at actual load.
3. **Bolu Winter Snowplow Route Checklists & Road Salt / Urea Consumption Logs:**
   - Triggered automatically when the on-site Bolu meteorological station or MGM (*Meteoroloji Genel Müdürlüğü*) API forecasts snow accumulation $> 3\text{ cm}$ or ground surface temperature $\le +1.5^\circ\text{C}$:
   - **6-Zone Priority Snow Clearing Sequence (*Kar Küreme & Buz Çözme Rotaları*):**
     - `Zone 1 (Priority 0 — Life Safety & Main Spine)`: Main D-100 Highway Access Ramp, Emergency Ambulance Gate, and steep incline roads (`%12` grade) around *Göknar Evleri*.
     - `Zone 2`: Reception Drop-off, *Ashvin SPA* Pedestrian Plaza, and Main Restaurant walkways.
     - `Zone 3`: Apartment Block Entrances (`A-Blok` to `M-Blok`) & Elderly/Disabled Ramps.
     - `Zone 4`: Heated Pedestrian Bridges & Outdoor Pool Decks.
     - `Zone 5`: Guest Parking Lots & Golf-Buggy Charging Stations.
     - `Zone 6`: Roof Icicle Knockdown (*Saçak Buz Kırma*) & Heat-Trace Cable (*Kar Eritme Kablosu*) amperage verification.
   - **Chemical De-Icer Differentiation (Rock Salt vs. Eco-Friendly Urea/Calcium Magnesium Acetate):** Standard rock salt ($\text{NaCl}$) corrodes decorative stamped concrete (*Baskı Beton*), kills Bolu pine tree roots (*Sarıçam / Göknar*), and damages travertine stairs. Therefore, Panoptesh enforces material accounting by zone: **Road Rock Salt (*Kaya Tuzu*)** is permitted only on asphalt vehicle roads (`Zone 1 & 5`), while **Urea (*Üre Granülü*) / CMA** is strictly required on pedestrian stone plazas, wooden bridges, and near pine trees (`Zone 2, 3, 4`). Every tractor/spreader run logs kg consumed per zone and updates warehouse inventory.

---

## 3. Turkish HR, SGK, Payroll (*Bordro*), Foreign Therapists & Seasonal Workforce Suite (Logo Bordro Plus / Kolay İK Superset)

### 3.1 SGK & Labor Lifecycle (*İşe Giriş / İşten Çıkış, Mevsimlik İşçi, Stajyer & Yabancı Çalışma İzni*)

#### A. Instant SGK *İşe Giriş / İşten Çıkış* XML Preparation & Statutory Deadlines
Under **5510 Sayılı Sosyal Sigortalar ve Genel Sağlık Sigortası Kanunu**, failure to submit an employee's *Sigortalı İşe Giriş Bildirgesi* on time incurs a statutory administrative fine (*İdari Para Cezası — İPC*) of $1\times$ to $3\times$ the monthly gross minimum wage (*Brüt Asgari Ücret*) per employee:
1. **T-1 Pre-Employment Gatekeeper:** In standard hospitality (non-construction), the *SGK İşe Giriş Bildirgesi* must be filed **at least 1 calendar day prior to the employment start date** (`hire_date - 1 day`; or on Monday if `hire_date` is Monday/Tuesday following a weekend/holiday).
   - **PDKS Turnstile Lockout:** A new employee's biometric/RFID card at the staff entrance (*Personel Giriş Turnikesi*) remains hard-locked (`STATUS = PENDING_SGK_BARCODE`) until the HR module ingests the official **26-digit SGK Tahakkuk / Barkod Numarası** or exports the validated Logo Bordro Plus / e-SGK XML payload.
2. **10-Day SGK *İşten Ayrılış Bildirgesi* Window & Exit Code Validation:**
   - Upon termination, the *Sigortalı İşten Ayrılış Bildirgesi* must be submitted within **10 calendar days** of `termination_date`.
   - **SGK Exit Code (*İşten Çıkış Kodu*) Cross-Check:** The system cross-validates the selected SGK code (e.g., `Kod 03: Belirsiz süreli iş sözleşmesinin işçi tarafından feshi (İstifa)`, `Kod 04: İşveren tarafından haklı neden bildirilmeden fesih`, `Kod 22: Diğer nedenler`, `Kod 19: Mevsim bitimi`, `Kod 42–50: Ahlak ve iyi niyet kurallarına aykırılık — 4857 Md. 25/II`) against Severance (*Kıdem*), Notice (*İhbar*), and Unemployment Insurance (*İşsizlik Maaşı*) eligibility, preventing HR clerks from accidentally selecting `Kod 04` on a voluntary resignation (which would expose the hotel to wrongful termination lawsuits) or selecting `Kod 19` without a valid seasonal contract.

#### B. Seasonal Worker (*Mevsimlik İşçi*) Contract Recall Registry (*4857 Sayılı İş Kanunu Md. 14 & Yargıtay İçtihatları*)
Bolu thermal and mountain resorts experience massive seasonal peaks during **Sömestr (January–February winter school break)**, **Ramazan/Kurban Bayramı**, and **Summer Highland Season (June–August)**:
- Under Turkish Labor Law, a seasonal worker's contract is **suspended (*askıda*)** rather than terminated at the end of the season (`SGK Kod 19: Mevsim Bitimi`). While suspended, the worker does not accrue wages or annual leave, **but retains their cumulative seniority (*kıdem süresi*)** across seasons.
- **Automated Recall Priority & Severance Risk Engine:**
  - 30 days before peak season starts, Panoptesh generates the **Seasonal Recall Roster (*Mevsimlik İşçi Davet Listesi*)** ranked by historical performance score and department.
  - Sends registered KEP / SMS / WhatsApp recall notices (*İşe Davet Bildirimi*).
  - **Legal Rule:** If the resort fails to recall a suspended seasonal worker at the start of the new season without a valid downsize justification, the contract is deemed terminated by the employer, triggering immediate **Severance Pay (*Kıdem Tazminatı*)** liability if the worker's cumulative active working days across all seasons total $\ge 365\text{ days}$! Conversely, if a recalled worker fails to report within the statutory window, their status flips to `FORFEITED_RECALL_NO_SEVERANCE`.

#### C. Tourism High School & University Intern (*Stajyer / Beceri Eğitimi*) Statutory Quota & Stipend Engine
Under **3308 Sayılı Mesleki Eğitim Kanunu (Md. 18 & Md. 25)**:
1. **5% — 10% Statutory Intern Quota Enforcement:** Enterprises employing $\ge 10$ staff (Narven employs $350\text{--}500+$ staff) are legally obligated to provide practical training (*Beceri Eğitimi / Staj*) to vocational high school and tourism faculty students at a ratio of **not less than $5\%$ and not more than $10\%$** of total prior-January SGK headcount.
2. **Tax-Exempt Stipend & Ministry State Subsidy (*Devlet Katkısı*) Ledger:**
   - Interns receive at least **$30\%$ of the Net Minimum Wage** (exempt from Income Tax *Gelir Vergisi* and Stamp Tax *Damga Vergisi* under *GVK Md. 23/12*).
   - For tourism high school interns (*Turizm Meslek Lisesi — Konaklama, المutfak, Kat Hizmetleri*), Panoptesh automatically tracks school attendance vs. hotel shift days and prepares the monthly **MEB e-Mesem Devlet Katkısı İcmali** so the resort recovers the statutory state reimbursement.
   - **Child/Youth Labor Shift Guard (*4857 Md. 71 & 73*):** Interns under age 18 are hard-blocked by the PDKS shift scheduler from being assigned to **Night Shifts (`20:00 – 06:00`)**, boiler rooms, or overtime (`> 7.5 hours/day` or `> 37.5 hours/week`).

#### D. Foreign Worker Permit (*Yabancı Çalışma İzni*) Expiry Radar — Ashvin SPA Balinese & Thai Therapists
*Ashvin Health & Thermal SPA* employs specialized foreign massage therapists (primarily Indonesian/Balinese and Thai nationals) under the Ministry of Labor and Social Security (*Çalışma ve Sosyal Güvenlik Bakanlığı — Uluslararası İşgücü Genel Müdürlüğü*) and Ministry of Culture and Tourism (*Turizm İşletme Belgeli Tesislerde Yabancı Uzman Personel İstihdamı*) regulations:
1. **60 / 30 / 15-Day Renewal Window Radar:** Under **6735 Sayılı Uluslararası İşgücü Kanunu**, applications for work permit extension (*Çalışma İzni Uzatma Başvurusu*) **can begin 60 days prior to expiry** and **MUST be submitted before the permit expires**:
   - **`T - 60 Days`:** Opens renewal dossier task for HR & Legal Consultant; auto-generates required tourism ministry cover letter, SPA capacity certificate (*Hamam/Sauna/Masaj Ünitesi Kapasite Yazısı*), and passport validity check.
   - **`T - 30 Days`:** Escalates to HR Director & General Manager if e-İzin application number (`basvuru_no`) is not yet logged.
   - **`T - 0 Days (Expiry)`:** If no active extension application (`UZATMA_BASVURUSU_YAPILDI` — which grants a legal 90-day interim work bridge under Turkish regulations) is uploaded, **the SPA Booking Engine (`Ashvin SPA`) and PDKS Scheduler automatically block the therapist from being booked for treatments or badging into the resort**, preventing illegal foreign employment fines (which exceed $50,000+\text{ TRY}$ per worker plus deportation costs).
2. **Statutory Wage Floor Guard for Foreign Tourism Staff:** The payroll bridge verifies that foreign SPA therapists' declared gross SGK wage meets the mandatory Ministry multiplier of the Turkish Minimum Wage (e.g., $1.0\times$ to $1.5\times$ *Asgari Ücret* depending on role classification under Tourism Ministry criteria).

---

### 3.2 Mandatory Certification Gatekeeper (*Sertifika & Belge Blokaj Motoru*)
In a Turkish thermal resort, an expired employee certificate during an unannounced inspection by the **Ministry of Health (*İl Sağlık Müdürlüğü*)**, **Ministry of Tourism (*Kültür ve Turizm Bakanlığı*)**, or **Ministry of Labor (*İş Müfettişleri*)** triggers immediate administrative fines or facility closure.

Panoptesh embeds a hard **Shift Scheduling & PDKS Gatekeeper (`HR_CERT_GATEKEEPER`)** that evaluates employee credentials before a department manager can publish a weekly shift roster (*Vardiya Çizelgesi*):

| Role / Department | Mandatory Statutory Certificate | Issuing Authority & Legal Basis | Expiry / Renewal Rule | System Enforcement Action on Expiry |
| :--- | :--- | :--- | :--- | :--- |
| **F&B Kitchen, Service, Housekeeping & Spa Staff** | **Hijyen Eğitimi Belgesi** (*e-Devlet / MEB Barkodlu*) | MEB Hayat Boyu Öğrenme (*Hijyen Eğitimi Yönetmeliği — 28706*) | Permanent (unless role changes or infectious disease clearance required) | **Hard Block:** Cannot be scheduled in Kitchen, Restaurant, Housekeeping, or Spa shifts; grace period = `0 days` after onboarding day 3. |
| **Pool & Thermal Lifeguards (*Cankurtaran*)** | **Bronz / Gümüş Cankurtaran Brövesi** | Türkiye Sualtı Sporları Federasyonu (**TSSF**) | **Every 2 Years** (Mandatory TSSF vize/renewal training) | **Hard Block + Pool Interlock:** Blocks lifeguard shift assignment; alerts SPA Manager if any open pool lacks a valid TSSF-certified lifeguard on duty! |
| **Thermal Boiler & Mechanical Operators** | **Sanayi Tipi Kazan Ateşçisi / Doğalgaz & Buhar Kazanı Operatörlük Belgesi** | MEB / MMO (*İş Ekipmanlarının Kullanımında Sağlık ve Güvenlik Şartları Yön.*) | Permanent (with periodic **Ağır ve Tehlikeli İşler / İSG** medical renewal every **1 Year**) | **Hard Block:** Blocks assignment to Boiler Room (*Kazan Dairesi*) shift if operator cert or annual OHS medical report (*İşe Uygunluk Raporu*) is expired. |
| **Engineering Electricians (HV / Generator)** | **EKAT Belgesi** (*Elektrik Kuvvetli Akım Tesisleri*) / Mesleki Yeterlilik (**MYK**) | TEDAŞ / EMO / MYK | **Every 5 Years** (EKAT / MYK renewal) | **Hard Block:** Blocks high-voltage transformer & generator maintenance work orders from being assigned to the technician. |
| **Pest Control Technicians (*İlaçlama*)** | **Biyosidal Ürün Uygulayıcı Sertifikası** | Sağlık Bakanlığı (*Halk Sağlığı Genel Müdürlüğü*) | **Every 5 Years** | **Hard Block:** Blocks technician from logging `SPRAY_COMPLETED` in the Housekeeping Pest Quarantine module. |
| **All Resort Employees (Very Hazardous / Hazardous Class)** | **İSG Eğitim Belgesi & Periyodik Sağlık Muayenesi** | OSGB / İşyeri Hekimi & İSG Uzmanı (*6331 Sayılı İSG Kanunu*) | **Every 1 to 2 Years** (depending on NACE workplace hazard class) | **Soft Alert at T-30d $\to$ Hard Shift Block at T+15d** until OSGB doctor uploads renewed fitness sign-off. |

---

### 3.3 Turkish Payroll (*Bordro*) Bridge, BES, Garnishments (*İcra*), Tip Pool & Severance Ledger

#### A. Gross-to-Net (*Brütten Nete*) & Net-to-Gross (*Netten Brüte*) Statutory Engine
In Turkish hospitality, executive/office contracts are often negotiated **Net-to-Gross (*Net Maaş Anlaşmalı*)** while union/seasonal operational staff are negotiated **Gross-to-Net (*Brüt / Asgari Ücret Endeksli*)**. Panoptesh computes the exact statutory cascade and exports bidirectional journal/payroll batches to **Logo Bordro Plus** and **Mikro**:
1. **Statutory Deductions Cascade (Employee Share):**
   - **SGK Employee Premium (*SGK İşçi Payı*):** $14\%$ of Gross Insurable Earnings (*Prime Esas Kazanç — PEK*, bounded between the statutory floor $1.0\times \text{Asgari Ücret}$ and ceiling $7.5\times \text{Asgari Ücret}$). *(For retired staff working under **SGDP — Sosyal Güvenlik Destek Primi**, the employee share is $7.5\%$ with $0\%$ unemployment insurance).*
   - **Unemployment Insurance (*İşsizlik Sigortası İşçi Payı*):** $1\%$ of PEK.
   - **Income Tax Base (*Gelir Vergisi Matrahı*):** $\text{Gross} - (\text{SGK } 14\% + \text{Unemployment } 1\%) - \text{Disability Exemption (\textit{Engellilik İndirimi}, if applicable)}$.
   - **Cumulative Income Tax Brackets (*Kümülatif Gelir Vergisi Dilimleri*):** Applies progressive Turkish tax brackets ($15\% \to 20\% \to 27\% \to 35\% \to 40\%$) across the employee's year-to-date cumulative tax base (*Kümülatif Vergi Matrahı*). During onboarding of mid-year hires, HR inputs the employee's **Prior Employer Cumulative Tax Certificate (*Önceki İşveren Kümülatif Vergi Matrahı Yazısı*)** so tax bracket transitions are exact.
   - **Minimum Wage Tax Exemption (*Asgari Ücret Gelir ve Damga Vergisi İstisnası — GVK Md. 23/18*):** Automatically deducts the statutory monthly income tax and stamp tax ($0.759\%$) exemption equivalent to the minimum wage from calculated tax liabilities.
   - **Net-to-Gross Iterative Solver (*Netten Brüte Newton-Raphson Çözücü*):** When an employee has a guaranteed Net Salary (e.g., $45,000\text{ TRY Net}$) and enters the $20\%$ or $27\%$ cumulative tax bracket in July/September, Panoptesh automatically grosses up the headline gross wage so the net payout remains exact to the penny ($0.01\text{ TRY}$ precision).
2. **SGK Employer Incentives (*Teşvikler*):** Computes **5510 Sayılı Kanun 5 Puanlık Hazine İndirimi (`05510`)**, **6111 Genç & Kadın İstihdam Teşviki (`06111`)**, and Tourism/Regional incentives to give management a real-time **Total Employer Cost (*İşverene Toplam Maliyet*)** per department and per occupied room night!

#### B. BES (*Otomatik Katılım Bireysel Emeklilik Sistemi*) Lifecycle
Under **4632 Sayılı Bireysel Emeklilik Tasarruf ve Yatırım Sistemi Kanunu**:
- Employees under age 45 (Turkish citizens or Blue Card holders) are automatically enrolled in the resort's contracted pension provider (e.g., Türkiye Hayat Emeklilik / Garanti BBVA Emeklilik / Agesa) on their first payroll cycle.
- **Deduction Formula:** Exactly **$3\%$ of SGK Insurable Earnings (*Prime Esas Kazanç — PEK*)**, rounded to the nearest integer TRY (or exact kuruş per pension company API spec), deducted from Net Pay after statutory taxes.
- **2-Month Opt-Out (*Cayma Hakkı*) & Re-Enrollment Cycle:** Tracks `ACTIVE_BES`, `OPTED_OUT_CAYMA`, and `SUSPENDED_ARA_VERME` statuses via automated pension provider XML/CSV exchange, ensuring payroll deductions stop immediately upon opt-out notification and transfer funds are remitted by the statutory **first business day following salary payout** (preventing late-transfer penalty interest).

#### C. Wage Garnishments (*Maaş Haczi / İcra Kesintisi*) FIFO Priority Queue (*İİK Md. 83*)
Hospitality HR teams frequently receive physical or UYAP e-Tebligat wage garnishment orders (*Maaş Haciz Müzekkeresi*) from Enforcement Offices (*İcra Daireleri*). Manual spreadsheet tracking causes severe legal liability for the hotel (as under **İcra ve İflas Kanunu Md. 355–356**, an employer who fails to deduct and remit a garnished amount is held jointly liable from corporate funds!):
1. **7-Day Mandatory Legal Reply Timer (*7 Günlük İcra Cevap Süresi*):** Logging an incoming *İcra Müzekkeresi* starts a strict 7-day countdown to generate and mail/KEP the official employer response letter stating the employee's net wage and any prior-ranking garnishments (*Sıra Cetveli*).
2. **Multi-Tier Priority Queue Engine (Alimony First, then Ordinary Debts by Arrival Date FIFO):**
   - **Tier 1 — Alimony Garnishments (*Nafaka Alacakları*):** Under *İİK Md. 83*, ongoing monthly alimony (*Cari Nafaka*) has **absolute first priority** and is deducted in full from net wages regardless of the $1/4$ cap!
   - **Tier 2 — Statutory $1/4$ ($25\%$) Garnishment Cap on Remaining Net Wage:** After deducting any ongoing alimony, ordinary enforcement files (*Adi İcra Dosyaları*) are queued strictly by **Execution Office Notification Date (`teblig_tarihi` FIFO)**. Only the **Active #1 File (`SIRADA_1_AKTIF`)** receives the **$25\%$ ($1/4$) deduction** of the employee's Net Wage (including overtime and bonuses; note that *Severance Pay / Kıdem Tazminatı* has no $1/4$ protection limit and is $100\%$ attachable up to the remaining debt balance!).
   - **Automatic Queue Promotion:** The moment File #1's `remaining_balance_try` reaches `0.00 TRY`, Panoptesh generates the **File Closure Notice (*Dosya İnfaz/Kapak Yazısı*)**, promotes File #2 (`SIRADA_2_BEKLEYEN`) to `SIRADA_1_AKTIF` within the same payroll cycle if residual $1/4$ quota remains, and outputs the **IBAN Bulk EFT file** keyed by each *İcra Dairesi Dosya Numarası*.

#### D. Salary Advances (*Maaş Avansı*) & Earned-Wage Access Guard
- Employees can request an advance via the Staff Mobile App.
- **Automated Earned-Wage Cap (*Hak Ediş Kontrolü*):** Panoptesh queries the live PDKS attendance ledger for the current month (`worked_days_mtd`), subtracts any active **Alimony + $1/4$ İcra Garnishment + BES**, and caps the maximum allowable mid-month advance at **$50\%$ of net accrued unencumbered wages month-to-date** (`max_advance = 0.50 * net_earned_mtd_after_icra`). This prevents an employee from taking an advance on the 15th and quitting on the 16th with a negative payroll balance!

#### E. Tip & Service Charge Pool (*Bahşiş & Garsoniye Puan Dağıtım Motoru — 4857 Md. 51*)
Under **4857 Sayılı İş Kanunu Md. 51** (*Yüzde Usulünün Uygulanması*) and the *Yüzdelerden Toplanan Paraların İşçilere Dağıtılması Hakkında Yönetmelik*:
1. **Omnichannel Tip & Service Charge Capture:** Pools POS credit card tips, room-folio gratuities, QR digital tips, and banquet service charges (*Garsoniye*).
2. **Departmental & Seniority Point Matrix (*Puan Cetveli*):**
   - Every eligible operational role carries a configurable **Tip Point Weight (*Bahşiş Puan Katsayısı*)**: e.g., Head Waiter (*Şef Garson*) = `1.50 pts`, Waiter (*Garson*) = `1.20 pts`, Commis (*Komi*) = `0.80 pts`, Room Attendant (*Kat Görevlisi*) = `1.00 pts`, Bellboy = `0.90 pts`, Kitchen Demi-Chef = `1.10 pts`.
   - **Attendance-Weighted Distribution Formula:** An employee's monthly share $S_i$ of the total pool $P_{\text{total}}$ is weighted by their role point $w_i$ multiplied by their actual PDKS active working hours $h_i$ in that month:
     $$S_i = P_{\text{total}} \times \frac{w_i \cdot h_i}{\sum_{j=1}^{N} (w_j \cdot h_j)}$$
   - **Audit Transparency:** Publishes a signed monthly *Yüzde ve Bahşiş Dağıtım Cetveli* accessible to staff representatives as required by Labor Law Article 51.

#### F. Severance & Notice Pay (*Kıdem & İhbar Tazminatı*) Liability Accrual Ledger
For IFRS / TFRS (*TMS 19 — Çalışanlara Sağlanan Faydalar*) financial reporting and cash-flow planning, Panoptesh computes real-time termination liability for every employee at month-end:
1. **Severance Pay (*Kıdem Tazminatı — 1475 Sayılı Kanun Md. 14*):**
   - Accrues for employees with $\ge 365\text{ days}$ of seniority (including aggregated active days for seasonal staff).
   - **Dressed Gross Wage (*Giydirilmiş Brüt Ücret*):** Automatically sums Base Gross Salary + regularized monthly equivalents of continuous cash/in-kind benefits: **Hot Meal Cost (*Yemek Yardımı*)**, **Staff Shuttle Cost (*Servis Yardımı*)**, **Annual Fuel/Ramazan/Holiday Bonuses (*İkramiye / Yakacak Yardımı* divided by 12)**.
   - **Statutory Severance Ceiling (*Kıdem Tazminatı Tavanı*) Cap:** Caps the calculation base at the semi-annual Ministry of Treasury and Finance *Kıdem Tazminatı Tavanı* ($\text{Base}_{\text{eff}} = \min(\text{Giydirilmiş Brüt}, \text{Kıdem Tavanı})$) and multiplies by exact seniority ($\text{Years} + \frac{\text{Months}}{12} + \frac{\text{Days}}{365}$). Only Stamp Tax ($0.759\%$) is deducted from statutory severance.
2. **Notice Pay (*İhbar Tazminatı — 4857 Sayılı Kanun Md. 17*):**
   - Computes statutory notice brackets based on tenure: `< 6 months` = **2 weeks (14 days)**; `6 months – 1.5 years` = **4 weeks (28 days)**; `1.5 – 3 years` = **6 weeks (42 days)**; `> 3 years` = **8 weeks (56 days)** of Dressed Gross Wage (subject to Income Tax + Stamp Tax).

---

## 4. 30+ Housekeeping, Engineering & HR Reports + PostgreSQL DDL Schemas

### 4.1 Comprehensive 32-Report Catalog across Housekeeping, Engineering SCADA & Turkish HR

#### A. Predictive Housekeeping & Turnover Reports (Reports 01–11)
1. **`RPT-HK-01` Daily Maid Credit & Route Balancing Sheet (*Günlük Kat Görevlisi Kredi ve Rota Dağılım Raporu*):** Lists each attendant's assigned `1+1`, `2+1`, `3+1`, and `Villa` units, credit breakdowns, walking penalties, and predicted completion times.
2. **`RPT-HK-02` DND Cryptographic Proof & 14:00 Cutoff Audit Log (*DND Fotoğraflı Kanıt ve Saat 14:00 Kesim Raporu*):** Displays timestamped door photos / GRMS DND registers and SMS notifications sent to guests to refute "skipped room" complaints.
3. **`RPT-HK-03` 48-Hour Continuous DND Security & Duty Manager Welfare Check Registry (*48 Saat DND Güvenlik ve Nöbetçi Müdür Refah Kontrol Tutanak Raporu*):** Tracks all rooms exceeding the 24h/48h DND threshold, phone call attempts, two-person entry witnesses, and welfare resolution codes.
4. **`RPT-HK-04` GSTC Eco-Linen Change & Laundry Cart Picklist (*Sürdürülebilir Çarşaf Değişim ve Kat Arabası Yükleme Listesi*):** Floor-by-floor linen count required today based on Day-3 stayover modulo + Eco-Card overrides + departures.
5. **`RPT-HK-05` 45-Point Quarterly Deep Clean & Orthogonal Mattress Flip Matrix (*Üç Aylık Detaylı Temizlik ve Yatak Çevirme Matrisi Raporu*):** Tracks room-by-room mattress orientation (`Q1–Q4`), curtain washing dates, and FCU sanitization status.
6. **`RPT-HK-06` Biocidal Pest Control Quarantine & 4-Hour Ventilation Hold Log (*Biyosidal İlaçlama Karantinası ve Havalandırma Blokaj Raporu*):** Ministry of Health audit report showing pesticide active ingredients, technician license numbers, spray timestamps, and 4-hour check-in lockout compliance.
7. **`RPT-HK-07` Timeshare Residence 68-Item Kitchen Inventory Discrepancy Report (*Devremülk Daire Demirbaş Eksik/Kırık Tutanak Raporu*):** Compares departure kitchen count against baseline, auto-posting missing/broken items to the departing folio or RCI damage deposit.
8. **`RPT-HK-08` Split-Week & Friday/Monday RCI Turnover Rush Velocity Dashboard (*Bölünmüş Hafta ve Devremülk Giriş/Çıkış Hız Analizi*):** Measures minute-by-minute turnover velocity from `VACANT_DIRTY` $\to$ `CLEANING_IN_PROGRESS` $\to$ `INSPECTED_READY` during peak 600-unit turnover days.
9. **`RPT-HK-09` Supervisor QA Inspection Failure & Re-Clean Scorecard (*Kat Şefi Kalite Kontrol ve Tekrar Temizlik Performans Raporu*):** Tracks failed inspection items per attendant (e.g., thermal tub waterline ring, mirror streaks).
10. **`RPT-HK-10` Lost & Found Custody, Photo & 1-Year Statutory Retention Ledger (*Kayıp Eşya Teslim, Fotoğraf ve Saklama Süresi Raporu*):** Tracks found items, finder employee ID, guest notification status, and disposal/donation eligibility.
11. **`RPT-HK-11` Chemical & Guest Amenity Consumption Variance per Credit (*Kredi Başına Buklet ve Kimyasal Sarfiyat Sapma Raporu*):** Compares theoretical vs. actual shampoo, thermal soap, and descaler consumption per cleaned unit typology.

#### B. Resort Engineering, Geothermal SCADA & Pool Chemistry Reports (Reports 12–21)
12. **`RPT-ENG-12` Geothermal Extraction & Reinjection Wellfield Mass/Thermal Balance (*Jeotermal Üretim ve Reenjeksiyon Kuyuları Debi/Isı Dengesi Raporu*):** Hourly extraction $\text{m}^3/\text{h}$, wellhead temp/pressure, and $100\%$ environmental reinjection compliance under Law No. 5686.
13. **`RPT-ENG-13` Plate Heat-Exchanger ($\text{PHE}$) $\Delta T_{\text{LMTD}}$ Fouling & Acid CIP Prediction Report (*Plakalı Eşanjör Kireçlenme İndeksi ve Asit Yıkama Tahmin Raporu*):** Plots heat transfer coefficient $U$ decay and differential pressure $\Delta P$ across all titanium heat exchangers.
14. **`RPT-ENG-14` Anti-Scalant Dosing Ratio & Tank Autonomy Ledger (*Kabuklaşma Önleyici Kimyasal Dozaj ve Tank Seviye Raporu*):** Verifies continuous $5\text{ ppm}$ polymer dosing relative to geothermal extraction flow.
15. **`RPT-ENG-15` Ministry of Health Pool Chemistry Logbook (*Sağlık Bakanlığı Yüzme ve Termal Havuz Günlük Kimyasal Kayıt Defteri*):** Official regulatory printout pairing hourly Modbus PLC readings (`pH`, `ORP`, `Free Cl`, `Combined Cl`, `Temp`) with the mandatory `07:30`, `13:30`, and `19:30` manual photometer cross-checks.
16. **`RPT-ENG-16` Pool Bio-Chemical Auto-Closure & Probe Drift Exception Report (*Havuz Otomatik Kapatma İnterlok ve Sensör Kalibrasyon Sapma Raporu*):** Audits all instances where a pool breached statutory chlorine/pH bounds, evacuation response times, and probe drift $> 0.25\text{ ppm}$.
17. **`RPT-ENG-17` Sand-Filter $\Delta P$ Backwash (*Ters Yıkama*) & Make-Up Water Consumption Log (*Kum Filtresi Ters Yıkama ve Taze Su Besleme Raporu*):** Logs every filter backwash trigger, duration, and cubic meters of thermal/fresh water flushed.
18. **`RPT-ENG-18` Monthly *Legionella pneumophila* Sampling Chain-of-Custody & Thermal Pasteurization Audit (*Aylık Legionella Numune Zinciri ve Boyler Termal Şok Raporu*):** Combines accredited lab $\text{CFU/L}$ results with weekly Monday `03:00 AM` $70^\circ\text{C}$ boiler pasteurization telemetry.
19. **`RPT-ENG-19` Diesel Generator Weekly Auto-Test & Winter Fuel Autonomy Report (*Jeneratör Haftalık Test ve Kışlık Motorin Otonomi Raporu*):** Tracks crank times, jacket water temperatures, and remaining hours of full-resort winter heating/power backup.
20. **`RPT-ENG-20` Bolu Winter Snowplow Route Completion & Rock Salt vs. Urea Consumption Ledger (*Bolu Kış Operasyonu Kar Küreme Rotaları ve Tuz/Üre Sarfiyat Raporu*):** Audits Zone 1–6 clearing SLAs after snowfall and verifies zero rock-salt usage on pine-tree/stone pedestrian zones.
21. **`RPT-ENG-21` Guest Room Preventative Maintenance (PPM) & MTTR SLA Scorecard (*Teknik Servis Arıza Müdahale Süresi — MTTR ve Periyodik Bakım Raporu*):** Tracks mean time to acknowledge and repair guest-impacting HVAC, plumbing, and thermal bath defects.

#### C. Turkish HR, SGK, Payroll (*Bordro*) & Certification Reports (Reports 22–32)
22. **`RPT-HR-22` SGK Pre-Employment (*İşe Giriş*) & 10-Day Termination (*İşten Çıkış*) Compliance Monitor (*SGK Bildirge Yasal Süre ve İPC Risk Raporu*):** Flags any pending onboarding/offboarding approaching statutory SGK filing cutoffs.
23. **`RPT-HR-23` Seasonal Worker (*Mevsimlik İşçi*) Suspended Contract & Recall Priority Registry (*Askıdaki Mevsimlik İşçi Kıdem ve Yeni Sezon Davet Raporu*):** Tracks cumulative multi-season seniority days and KEP recall delivery proofs.
24. **`RPT-HR-24` Law No. 3308 Tourism Intern (*Stajyer*) 5%–10% Quota & MEB State Subsidy Summary (*3308 Sayılı Kanun Stajyer Kontenjan ve Devlet Katkısı İcmali*):** Verifies statutory intern ratios and calculates monthly tax-exempt stipends + state reimbursements.
25. **`RPT-HR-25` Foreign Worker Permit (*Çalışma İzni*) 60/30/15-Day Expiry Radar (*Ashvin SPA Yabancı Terapist Çalışma İzni ve İkamet Takip Raporu*):** Tracks passport, work permit, and Ministry of Tourism quota status for Balinese/Thai therapists.
26. **`RPT-HR-26` Mandatory Certificate Expiry & Shift-Block Audit (*Zorunlu Sertifika — Hijyen, TSSF Cankurtaran, Kazan Ateşçisi, İSG — Geçerlilik Raporu*):** Lists all staff whose certificates expire within 30 days or who are currently hard-blocked from shift scheduling.
27. **`RPT-HR-27` Gross-to-Net / Net-to-Gross Payroll Master Summary & Employer Cost per Occupied Room (*Aylık Bordro İcmali, Kümülatif Vergi ve Dolu Oda Başına İşveren Maliyeti*):** Full statutory breakdown (`PEK`, `SGK 14%`, `Unemployment 1%`, `Income Tax`, `Min Wage Tax Exemption`, `5510/6111 Incentives`).
28. **`RPT-HR-28` BES (*Otomatik Katılım*) 3% Deduction & Pension Provider Reconciliation (*BES Kesinti, Cayma ve Emeklilik Şirketi Tahsilat Mutabakat Raporu*):** Reconciles monthly $3\%$ PEK deductions and opt-out statuses.
29. **`RPT-HR-29` Wage Garnishment (*Maaş Haczi / İcra*) FIFO Queue & 7-Day Reply Ledger (*İcra Dosyaları Sıra Cetveli, Nafaka ve 1/4 Kesinti İcmali*):** Tracks active vs. queued enforcement files per employee, remaining debt balances, and IBAN remittance lists.
30. **`RPT-HR-30` Mid-Month Salary Advance vs. Net Accrued Wage Safety Report (*Maaş Avansı ve Hak Edilen Net Ücret Limit Kontrol Raporu*):** Verifies that all advances remain $\le 50\%$ of unencumbered net MTD earnings.
31. **`RPT-HR-31` Article 51 Tip & Service Charge Point Distribution Sheet (*4857 Md. 51 Yüzde ve Bahşiş Puan Dağıtım Cetveli*):** Transparent calculation of pool shares by role weight and PDKS hours worked.
32. **`RPT-HR-32` IFRS / TFRS Severance & Notice Pay (*Kıdem ve İhbar Tazminatı*) Liability Provision Ledger (*Giydirilmiş Brüt Ücret Üzerinden Kıdem ve İhbar Tazminatı Karşılık Raporu*):** Computes exact termination liability provisions capped at the semi-annual *Kıdem Tazminatı Tavanı*.

---

### 4.2 Production PostgreSQL DDL Schemas

```sql
-- =============================================================================
-- 1. PREDICTIVE HOUSEKEEPING, DND WELFARE & PEST CONTROL QUARANTINE SCHEMAS
-- =============================================================================

CREATE TYPE hk_clean_type AS ENUM (
    'STAYOVER_ARA_TEMIZLIK',
    'SPLIT_WEEK_MID_STAY',
    'DEPARTURE_TURNOVER',
    'QUARTERLY_DEEP_CLEAN',
    'POST_PEST_CONTROL_WIPE'
);

CREATE TYPE mattress_orientation_state AS ENUM (
    'Q1_SIDE_A_HEAD_NORTH',
    'Q2_SIDE_A_HEAD_SOUTH',
    'Q3_SIDE_B_HEAD_SOUTH',
    'Q4_SIDE_B_HEAD_NORTH'
);

CREATE TABLE hk_unit_credit_matrix (
    unit_typology_code       VARCHAR(32) PRIMARY KEY, -- 'HOTEL_STD', 'TS_1P1', 'TS_2P1', 'TS_3P1', 'VILLA_VIP'
    floor_area_sqm           NUMERIC(6,2) NOT NULL,
    bathroom_count           NUMERIC(3,1) NOT NULL,
    kitchen_inventory_items  INT NOT NULL DEFAULT 0,
    stayover_credits         NUMERIC(5,2) NOT NULL,
    split_week_credits       NUMERIC(5,2) NOT NULL,
    departure_credits        NUMERIC(5,2) NOT NULL,
    deep_clean_credits       NUMERIC(5,2) NOT NULL,
    extra_pax_credit_weight  NUMERIC(4,2) NOT NULL DEFAULT 0.15,
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE hk_dnd_welfare_logs (
    dnd_log_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id                  UUID NOT NULL,
    reservation_id           UUID,
    attendant_employee_id    UUID NOT NULL,
    logged_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verification_method      VARCHAR(24) NOT NULL CHECK (verification_method IN ('GRMS_KNX_REGISTER', 'LIVE_CAMERA_PHOTO')),
    door_photo_s3_uri        TEXT,
    door_photo_exif_gps      POINT,
    grms_register_payload    JSONB,
    guest_notified_at_1400   TIMESTAMPTZ,
    continuous_dnd_hours     NUMERIC(6,2) NOT NULL DEFAULT 0.00,
    welfare_check_triggered  BOOLEAN NOT NULL DEFAULT FALSE,
    welfare_escalated_at     TIMESTAMPTZ,
    duty_manager_id          UUID,
    security_officer_id      UUID,
    welfare_resolution_code  VARCHAR(40) CHECK (welfare_resolution_code IN (
        'GUEST_SAFE_DECLINED_SERVICE', 'GUEST_NOT_IN_ROOM', 'MEDICAL_EMERGENCY_112_CALLED'
    )),
    welfare_notes            TEXT,
    CONSTRAINT chk_photo_or_grms CHECK (
        (verification_method = 'LIVE_CAMERA_PHOTO' AND door_photo_s3_uri IS NOT NULL) OR
        (verification_method = 'GRMS_KNX_REGISTER' AND grms_register_payload IS NOT NULL)
    )
);

CREATE TABLE hk_unit_deep_care_and_pest_hold (
    care_record_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id                  UUID NOT NULL,
    record_type              VARCHAR(32) NOT NULL CHECK (record_type IN ('QUARTERLY_45PT_DEEP_CLEAN', 'BIOCIDAL_PEST_SPRAY')),
    mattress_orientation     mattress_orientation_state,
    curtains_washed          BOOLEAN DEFAULT FALSE,
    fcu_coil_sanitized       BOOLEAN DEFAULT FALSE,
    checklist_45pt_json      JSONB,
    biocidal_product_name    VARCHAR(120),
    ministry_license_no      VARCHAR(64),
    active_ingredient        VARCHAR(120),
    technician_cert_no       VARCHAR(64),
    spray_completed_at       TIMESTAMPTZ,
    ventilation_hold_until   TIMESTAMPTZ, -- Hard blocks PMS check_in() while NOW() < ventilation_hold_until
    post_spray_wiped_by      UUID,
    post_spray_wiped_at      TIMESTAMPTZ,
    created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_hk_pest_active_hold ON hk_unit_deep_care_and_pest_hold (unit_id, ventilation_hold_until)
    WHERE record_type = 'BIOCIDAL_PEST_SPRAY';

-- =============================================================================
-- 2. GEOTHERMAL SCADA, POOL CHEMISTRY & BOLU WINTER OPS SCHEMAS
-- =============================================================================

CREATE TABLE eng_geothermal_scada_telemetry (
    telemetry_id             BIGSERIAL PRIMARY KEY,
    sampled_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    well_or_phe_code         VARCHAR(32) NOT NULL, -- 'PROD_WELL_01', 'REINJ_WELL_01', 'PHE_TITANIUM_01'
    extraction_temp_c        NUMERIC(5,2),
    wellhead_pressure_bar    NUMERIC(5,2),
    flow_rate_m3_h           NUMERIC(7,2),
    phe_hot_in_c             NUMERIC(5,2),
    phe_hot_out_c            NUMERIC(5,2),
    phe_cold_in_c            NUMERIC(5,2),
    phe_cold_out_c           NUMERIC(5,2),
    phe_delta_p_bar          NUMERIC(5,3),
    computed_lmtd_k          NUMERIC(5,2),
    fouling_resistance_rf    NUMERIC(8,6), -- Triggers WO_PHE_ACID_CIP_FLUSH when > 0.000250
    antiscalant_tank_pct     NUMERIC(5,2),
    reinjection_pressure_bar NUMERIC(5,2),
    acid_cip_required_flag   BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE eng_pool_chemistry_and_backwash_logs (
    pool_log_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pool_code                VARCHAR(32) NOT NULL, -- 'ASHVIN_INDOOR_MAIN', 'ASHVIN_THERMAL_01', 'KIDS_POOL_01'
    recorded_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    source_type              VARCHAR(24) NOT NULL CHECK (source_type IN ('MODBUS_PLC_AUTO', 'MANUAL_PHOTOMETER_3X')),
    shift_slot               VARCHAR(16) CHECK (shift_slot IN ('0730_MORNING', '1330_MIDDAY', '1930_EVENING', 'CONTINUOUS')),
    ph_value                 NUMERIC(4,2) NOT NULL,
    free_chlorine_ppm        NUMERIC(4,2) NOT NULL,
    combined_chlorine_ppm    NUMERIC(4,2),
    orp_mv                   INT,
    water_temp_c             NUMERIC(4,1) NOT NULL,
    sand_filter_delta_p_bar  NUMERIC(4,2),
    plc_vs_manual_cl_drift   NUMERIC(4,2), -- Triggers calibration if ABS(drift) > 0.25 ppm
    auto_closure_interlock   BOOLEAN NOT NULL DEFAULT FALSE,
    backwash_executed        BOOLEAN NOT NULL DEFAULT FALSE,
    backwash_volume_m3       NUMERIC(6,2),
    operator_employee_id     UUID
);

CREATE TABLE eng_winter_snowplow_and_deicing_logs (
    winter_log_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    executed_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ambient_temp_c           NUMERIC(4,1) NOT NULL,
    snow_depth_cm            NUMERIC(4,1) NOT NULL,
    zone_code                VARCHAR(24) NOT NULL CHECK (zone_code IN (
        'ZONE_1_MAIN_ARTERIAL', 'ZONE_2_SPA_RECEPTION_PLAZA', 'ZONE_3_APT_ENTRANCES',
        'ZONE_4_BRIDGES_DECKS', 'ZONE_5_PARKING', 'ZONE_6_ROOF_ICICLES'
    )),
    deicer_material_type     VARCHAR(24) NOT NULL CHECK (deicer_material_type IN ('ROCK_SALT_NACL', 'ECO_UREA_GRANULE', 'CMA_LIQUID', 'MECHANICAL_ONLY')),
    quantity_used_kg         NUMERIC(7,2) NOT NULL DEFAULT 0.00,
    operator_employee_id     UUID NOT NULL,
    supervisor_verified      BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT chk_no_rock_salt_near_pines CHECK (
        NOT (zone_code IN ('ZONE_2_SPA_RECEPTION_PLAZA', 'ZONE_3_APT_ENTRANCES', 'ZONE_4_BRIDGES_DECKS') AND deicer_material_type = 'ROCK_SALT_NACL')
    )
);

-- =============================================================================
-- 3. TURKISH HR, SGK, CERTIFICATIONS, PAYROLL, BES & ICRA GARNISHMENT SCHEMAS
-- =============================================================================

CREATE TYPE hr_contract_category AS ENUM (
    'FULL_TIME_INDEFINITE',      -- Belirsiz Süreli
    'SEASONAL_MEVSIMLIK',        -- 4857 Md. 14 Mevsimlik İşçi
    'INTERN_3308_STAJYER',       -- 3308 Sayılı Kanun Mesleki Eğitim / Stajyer
    'FOREIGN_PERMIT_EXPERT',     -- 6735 Sayılı Kanun Yabancı Uzman / SPA Terapisti
    'RETIRED_SGDP'               -- Sosyal Güvenlik Destek Primi (SGDP)
);

CREATE TABLE hr_employees_turkish_statutory (
    employee_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tc_kimlik_or_yabanci_no  CHAR(11) UNIQUE NOT NULL,
    full_name                VARCHAR(140) NOT NULL,
    nationality_iso3         CHAR(3) NOT NULL DEFAULT 'TUR',
    department_code          VARCHAR(32) NOT NULL,
    role_title               VARCHAR(80) NOT NULL,
    contract_category        hr_contract_category NOT NULL,
    wage_agreement_type      VARCHAR(16) NOT NULL CHECK (wage_agreement_type IN ('GROSS_TO_NET', 'NET_TO_GROSS')),
    agreed_amount_try        NUMERIC(12,2) NOT NULL,
    tip_pool_point_weight    NUMERIC(4,2) NOT NULL DEFAULT 1.00,
    hire_date                DATE NOT NULL,
    sgk_ise_giris_barkod_no  VARCHAR(32), -- Mandatory before PDKS turnstile activation
    termination_date         DATE,
    sgk_isten_cikis_kodu     VARCHAR(4),  -- e.g., '03', '04', '19' (Mevsim Bitimi)
    seasonal_suspended_flag  BOOLEAN NOT NULL DEFAULT FALSE,
    cumulative_active_days   INT NOT NULL DEFAULT 0, -- Tracks multi-season seniority for Kıdem Tazminatı
    work_permit_expiry_date  DATE,        -- Mandatory for non-TUR nationals (Ashvin SPA therapists)
    work_permit_extension_no VARCHAR(64),
    bes_status               VARCHAR(24) NOT NULL DEFAULT 'ACTIVE_3PCT' CHECK (bes_status IN ('ACTIVE_3PCT', 'OPTED_OUT_CAYMA', 'SUSPENDED', 'EXEMPT_AGE_45_PLUS')),
    prior_employer_cum_tax   NUMERIC(14,2) NOT NULL DEFAULT 0.00
);

CREATE TABLE hr_employee_certifications (
    cert_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id              UUID NOT NULL REFERENCES hr_employees_turkish_statutory(employee_id),
    cert_type                VARCHAR(40) NOT NULL CHECK (cert_type IN (
        'MEB_HIJYEN_EGITIMI', 'TSSF_BRONZ_GUMUS_CANKURTARAN', 'MEB_KAZAN_ATESCISI',
        'EKAT_HIGH_VOLTAGE', 'SAĞLIK_BAK_BIYOSIDAL_UYGULAYICI', 'ISG_AGIR_TEHLIKELI_RAPOR'
    )),
    document_barcode_no      VARCHAR(80) NOT NULL,
    issued_date              DATE NOT NULL,
    expiry_date              DATE, -- NULL if permanent, date if periodic (e.g., 2 yrs for TSSF Lifeguard)
    is_blocked_for_shifts    BOOLEAN GENERATED ALWAYS AS (expiry_date IS NOT NULL AND expiry_date < CURRENT_DATE) STORED
);

CREATE TABLE hr_wage_garnishments_icra_queue (
    icra_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id              UUID NOT NULL REFERENCES hr_employees_turkish_statutory(employee_id),
    icra_dairesi_name        VARCHAR(120) NOT NULL, -- e.g., 'Bolu 1. İcra Dairesi'
    dosya_esas_no            VARCHAR(32) NOT NULL,  -- e.g., '2026/4812 Esas'
    garishment_type          VARCHAR(24) NOT NULL CHECK (garishment_type IN ('ALIMONY_NAFAKA_PRIORITY_1', 'ORDINARY_DEBT_1_4_CAP')),
    teblig_received_date     DATE NOT NULL,
    legal_7day_reply_due     DATE GENERATED ALWAYS AS (teblig_received_date + INTERVAL '7 days') STORED,
    legal_reply_sent_at      TIMESTAMPTZ,
    initial_debt_try         NUMERIC(14,2) NOT NULL,
    remaining_balance_try    NUMERIC(14,2) NOT NULL,
    icra_iban                VARCHAR(34) NOT NULL,
    queue_rank               INT NOT NULL, -- Ordered by ALIMONY first, then teblig_received_date ASC
    status                   VARCHAR(24) NOT NULL CHECK (status IN ('ACTIVE_DEDUCTING', 'QUEUED_WAITING', 'PAID_CLOSED'))
);

CREATE TABLE hr_monthly_payroll_and_severance_ledger (
    payroll_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id              UUID NOT NULL REFERENCES hr_employees_turkish_statutory(employee_id),
    period_year_month        CHAR(7) NOT NULL, -- '2026-11'
    pdks_worked_days         NUMERIC(4,1) NOT NULL,
    pdks_worked_hours        NUMERIC(6,2) NOT NULL,
    headline_gross_try       NUMERIC(12,2) NOT NULL,
    sgk_pek_base_try         NUMERIC(12,2) NOT NULL,
    sgk_employee_14pct_try   NUMERIC(12,2) NOT NULL,
    unemp_employee_1pct_try  NUMERIC(12,2) NOT NULL,
    income_tax_try           NUMERIC(12,2) NOT NULL,
    min_wage_tax_exempt_try  NUMERIC(12,2) NOT NULL,
    stamp_tax_net_try        NUMERIC(12,2) NOT NULL,
    bes_3pct_deduction_try   NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    icra_deduction_try       NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    salary_advance_ded_try   NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    tip_pool_payout_try      NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    net_payable_bank_try     NUMERIC(12,2) NOT NULL,
    dressed_gross_giydirilmis_try NUMERIC(12,2) NOT NULL, -- Base + Meal + Shuttle + Bonus/12
    kidem_tavan_applied_try  NUMERIC(12,2) NOT NULL,
    accrued_kidem_liability_try  NUMERIC(14,2) NOT NULL,
    accrued_ihbar_liability_try  NUMERIC(14,2) NOT NULL,
    UNIQUE (employee_id, period_year_month)
);
```
