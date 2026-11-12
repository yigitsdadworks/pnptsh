# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 3D: Detailed Functional, Workflow & Screen Specification — Thermal Spa, *Aile Banyoları*, Medical/FTR Clinic, Health Tourism & Recreation / Kids Club (`Depts 11, 12 & 13`)

> **Scope of Step 3D (`23 Cataloged Screens across 3 Resort Wellness, Medical & Recreation Departments`):**
> * **Department 11:** Wellness, Thermal Spa, Hammam & Private Family Bath Suites (*Aile Banyoları*) (`11 Screens: 6 Workspaces + 5 Drawers/Modes`)
> * **Department 12:** Medical Spa, Physical Therapy (`FTR`) & Health Tourism Coordination (`4 Screens: 2 Workspaces + 2 Drawers/Modes`)
> * **Department 13:** Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment (`8 Screens: 6 Workspaces + 2 Drawers/Modes`)

---

## 1. Cross-Cluster Domain Rules, 4D Resource Solver & Legal Guards

### 1.1 The 5D Multi-Resource & Geothermal Refill Capacity Solver (`Engine 3`)
Standard 2D spa calendars (`Room × Time`) fail in Turkish thermal resorts because a single reservation (`e.g., 60-minute Couples Thai Massage + Herbal Steam`, `4-Hand Sultan Hammam Ritual`, or `Private Family Thermal Suite [Aile Banyosu]`) requires locking **5 distinct dimensions simultaneously** for time window $[t_{\text{start}}, t_{\text{end}} + t_{\text{buffer}}]$:
$$\text{Lock}(B) = R_{\text{cabin}} \times \{T_1, \dots, T_k\}_{\text{therapists}} \times \{E_1, \dots, E_m\}_{\text{equipment}} \times [t_{\text{end}}, t_{\text{end}} + \Delta_{\text{clean}}] \times Q_{\text{thermal\_refill}}(t)$$
1. **Dimension 1 — Physical Cabin / Suite / Basin ($R_{\text{cabin}}$):** Validates cabin capability tags (`Couples Twin Table, Heated Marble Göbektaşı, Private Jacuzzi, Hydrotherapy Traction Tub`).
2. **Dimension 2 — `1..N` Certified & Gender-Matched Therapists ($\{T_1, \dots, T_k\}$):**
   * Supports `k = 1` (Standard), `k = 2` (**Couples Massage** or **4-Hand Ritual**), checking each therapist's certified skill matrix (`SPA-10`), guest gender preference (`Female-for-Female, Male-for-Male, No Preference`), and **Daily Fatigue-Point Cap (`SPA-10`)**.
3. **Dimension 3 — Shared Mobile Equipment ($\{E_1, \dots, E_m\}$):** Checks availability of portable clinic/spa devices (`e.g., 3 portable Ultrasound/Electrotherapy units shared across 8 FTR cabins`).
4. **Dimension 4 — Mandatory Post-Session Sanitization / Drain-Refill Buffer ($\Delta_{\text{clean}}$):** Automatically appends a shaded turnaround tail (`15m cabin sanitize` or `25m Private Family Bath drain-sanitize-refill`) during which the room cannot be double-booked, while releasing the therapist after their hands-on duration finishes.
5. **Dimension 5 — Shared Geothermal Hot-Water Header / Refill Capacity Pool ($Q_{\text{thermal\_refill}}(t) \le Q_{\text{max\_concurrent}}$):** Because draining and refilling `15 to 50+` Private Family Bath basins simultaneously would collapse geothermal supply header pressure and water temperature, `SPA-05` enforces a configurable **Maximum Concurrent Thermal Refill Quota** (`e.g., max 6 suites refilling in any 10-minute bucket`), automatically staggering slot start/refill windows by 5–10 minutes across suites.

### 1.2 Gender-Transition Turnstile State Machine & Fire Fail-Open Interlock (`GX-04`)
Conservative family and thermal resorts (`such as Narven`) operate zones that are permanently gender-segregated (`Women's Thermal Complex vs. Men's Thermal Complex`) alongside shared zones (`Main Hammam, Salt Room, Indoor Pool`) that alternate by timetable:
$$\text{State} \in \{\text{WOMEN\_ONLY}, \ \text{TRANSITION\_SWEEP\_LOCKED}, \ \text{MEN\_ONLY}, \ \text{MIXED\_FAMILY}, \ \text{EMERGENCY\_EGRESS\_FAIL\_OPEN}\}$$
* **Critical Privacy Guard:** A zone **NEVER** switches directly from `WOMEN_ONLY` to `MEN_ONLY` (or vice versa) on a raw clock tick. At $T_{\text{switch}} - 15\text{m}$, turnstiles block new entries (`while outbound exit direction always remains free-spinning`), `GX-04` enters `TRANSITION_SWEEP_LOCKED`, and opposing-gender turnstiles remain locked until the attendant physically verifies the hall is empty and taps **`[Transition Sweep Completed]`** on `GX-04` (with remote Supervisor PIN override for edge cases).
* **Hardwired Fire-Alarm Fail-Open Egress Interlock:** Any fire alarm trigger (`SEC-05`) or physical break-glass emergency switch immediately overrides all software states and drops all turnstiles into **`EMERGENCY_EGRESS_FAIL_OPEN`** (`free bidirectional passage`).
* **Young-Child-with-Parent & Disability Carer Policy Rules:** Configurable in `EXEC-04C` (`e.g., young children with completed months M <= 71 [under 6 years old] are permitted to accompany their mother into WOMEN_ONLY zones on a companion wristband link, and registered disability carer exemptions are supported where applicable`).

### 1.3 Statutory Health Tourism `KDV` Exemption (`KDVK Art. 13/l`) & Minor Custody Guards
1. **Health Tourism `KDV` Exemption Unbundling (`SPA-04`):** Under Turkish VAT Law (`3065 Sayılı KDVK Art. 13/l` & *KDV Genel Uygulama Tebliği Section II/B-11*), preventive, curative, and rehabilitative medical services qualify for `0% KDV` (`GİB Exemption Code 325`) **only when rendered to non-resident foreign citizens (`strictly excluding all Turkish citizens and YKN 99 resident permit holders`) inside Ministry of Health licensed medical premises**, and **strictly invoiced separately from hotel accommodation, F&B, and general wellness spa services** (`never bundled inside a hotel Konaklama Vergisi package`).
2. **Minor `< 216 Completed Months` Activity Waiver Guard (`GX-03`):** Protected Statutory Guard (`Engine 7 — Tier 2`) that evaluates participant birthdate in completed months ($M < 216$); blocks minor self-signature on Zipline/Adventure/ATV risk forms and requires a linked Parent / Legal Guardian co-signature from `PMS-09`.

---

## 2. Department 11: Wellness, Thermal Spa, Hammam & Private Family Bath Suites (`11 Screens`)

### `SPA-01` — 4D Multi-Venue Spa & Treatment Scheduling Gantt (`Workspace`)
* **Purpose & Users:** Central scheduling and reception desk for Spa Receptionists, Spa Directors, and Hotel Concierges.
* **UI Layout & Key Functions:**
  1. **3-Way Pivotable Timeline (`View by Cabin`, `View by Therapist`, `View by Equipment`):** Displays treatment blocks with shaded post-session sanitization tails, color-coded by status (`Booked, Arrived/Intake Signed, In Session, Completed, No-Show`).
  2. **Couples & 4-Hand Multi-Therapist Booker:** Selecting a Couples Suite or 4-Hand ritual automatically pairs 2 qualified therapists (`T_1 + T_2`), checking gender preferences and fatigue caps in real time.
  3. **In-House Guest vs. Walk-In Day-Pass & Pre-Paid Wristband Desk:**
     * *In-House Guests:* Taps wristband (`PMS-04`), displays clinical thermal flags (`from SPA-02`) and remaining **Package Spa Allowance (`PMS-12-PKG` / `SPA-09`)**, charging only net upgrades to the room folio.
     * *Non-Resident Walk-In Day-Pass Visitors (*Günübirlik Spa*):* Scans ID (`TCKK / Passport`), creates a Walk-In Day-Pass Folio, encodes a temporary MIFARE wristband (`PMS-04`), and supports **Pre-Paid Cashless Wristband Wallet Top-Up & Exit Refund** so day visitors can buy smoothies/treatments around the thermal pools without carrying wet cash/cards.

### `SPA-05` — Private Family Bath Suites (*Aile Banyoları*) Turnaround Board (`Workspace`)
* **Purpose & Users:** Dedicated real-time control board for the `15 to 50+` Private Family Thermal Suites (*Özel Aile Banyoları*) that represent one of the highest-margin revenue streams at Turkish thermal resorts (`Narven`).
* **6-State Suite Lifecycle, Geothermal Refill Pacing & Waterproof Attendant Tablet:**
  1. **`READY_INSPECTED (Green)`:** Suite is clean, dry, emergency pull-cord tested, and ready for immediate family assignment.
  2. **`OCCUPIED_IN_SESSION (Blue — Live Countdown & Thermal Safety Cap)`:** Family is checked in (`e.g., 60 or 90-minute slot, capped by thermal water temperature policy`). Displays remaining minutes, occupancy count, and **Policy-Toggled Walk-In ID Verification (`Local Policy` in `EXEC-04C`)** for non-resident walk-in visitors.
  3. **`T_MINUS_10M_WARNING (Amber)`:** Automatically triggers in-suite chime / courtesy reminder call 10 minutes before slot end; allows 1-tap **`[Paid 30m Extension]`** if the next slot and 5D Geothermal Refill Pool on `SPA-05` are open. If a suite is not vacated within `T_end + 5m`, triggers a **Mandatory Attendant Welfare Knock Check** (`preventing thermal syncope/fainting incidents`).
  4. **`DRAINING_VENTILATING (Purple)`:** Family has exited; thermal pool valve is draining and steam exhaust is running.
  5. **`ATTENDANT_CLEANING (Orange)`:** Suite Attendant taps their waterproof corridor tablet, executes the **6-Point Thermal Basin Disinfection, Emergency Pull-Cord Reset & Amenity Restock Checklist**, and logs any minibar/towel usage or *Demirbaş* damage.
  6. **`REFILLING_FRESH_THERMAL_WATER (Paced by 5D Geothermal Header Pool)` $\rightarrow$ `READY_INSPECTED`:** Every family receives 100% fresh thermal mineral water (`automatically queued within the max concurrent geothermal refill cap so water pressure never drops`); once filled/inspected (or cleared via Supervisor Override on `SPA-05`), the card turns `GREEN` for the waiting family.

### `SPA-06` — Spa Retail Upsell, Home-Care & Therapist Commission Console (`Workspace`)
* **Purpose:** Connects post-treatment therapist skincare/oil recommendations to front-desk checkout and therapist commission payroll (`HR-07`).
* **Key Functions:**
  * **Digital Home-Care Prescription Pad:** At the end of a facial or massage, the therapist taps recommended retail products on their tablet (`SPA-12`), queuing them at the `SPA-06` reception checkout counter.
  * **Multi-Rule Commission Calculator:** Calculates individual and split commissions (`e.g., 50/50 therapist split on Couples Massages, tiered % bonus when monthly retail sales exceed target`) and depletes both retail stock (`sold`) and cabin back-bar oils/creams (`per-treatment BOM`) in `WMS-04`.

### `SPA-07` — Locker, Towel & Bathrobe Custody Console (`Workspace`)
* **Purpose:** Eliminates towel/bathrobe shrinkage across thermal pools and spa locker rooms.
* **Key Functions:** Tapping a guest's wristband assigns a locker number (`or reads Gantner/electronic locker allocation`), increments the guest's `Active Towel / Bathrobe Custody Counter` on issue, decrements on return at the chute/desk, and triggers a **Policy-Toggled Unreturned Bathrobe Alert** at `PMS-03-OUT` checkout (`configurable in EXEC-04C as Disabled, Reminder Only, or Folio Charge`).

### `SPA-08` — Pool & Thermal Basin Water Quality (`pH / Cl / Mineral`) & Lifeguard Log (`Drawer / Mode in SPA-01 & SPA-05`)
* **Purpose:** Statutory Ministry of Health swimming pool (*Yüzme Havuzlarının Tabi Olacağı Sağlık Esasları Hakkında Yönetmelik*) & natural geothermal basin (*Kaplıcalar Yönetmeliği*) compliance register.
* **Basin-Type Specific Testing Templates:**
  1. **`Type A — Disinfected Recreational / Kids / Indoor Swimming Pools`:** Logs mandatory 4-hour photometer tests for `Water Temp °C, Free Chlorine (1.0–3.0 ppm indoor / 1.0–1.5 ppm), Combined Chlorine (<= 0.2 ppm), pH (6.5–7.8), and Cyanuric Acid / Alkalinity`.
  2. **`Type B — Natural Flow-Through Geothermal Mineral Basins (*Termal Havuz & Aile Banyoları*)`:** Because raw chlorination reacts with sulfur/iron/bicarbonate thermal minerals, uses the `Kaplıcalar Yönetmeliği` template tracking `Source & Basin Temp °C, Continuous Fresh Thermal Flow Rate (m³/h), pH, Turbidity, and Periodic Microbiological Lab Sample Results`.
  * Displays optional live sensor feeds if installed and records lifeguard shift rotations.

### `SPA-09` — Multi-Day Wellness & Cure Package Progress Tracker (`Drawer / Mode in SPA-01`)
* **Purpose:** Ensures in-house package guests utilize all their included spa/thermal sessions before departure without front-desk bottlenecks on their final day.
* **Key Functions:** Lists all in-house guests holding bundled Spa/Cure packages (`PMS-12-PKG`), shows `Total Sessions Included vs. Booked vs. Completed vs. Unbooked Remaining`, and alerts Spa Reception when a guest has unbooked sessions with `< 48 hours` left before checkout.

### `SPA-10` — Therapist Skill Matrix, Gender-Rule & Fatigue-Point Roster (`Workspace`)
* **Purpose:** Workforce capability and burnout-prevention scheduler for the Spa Director and Head Therapist.
* **Core Logic:**
  * **Skill & Certification Matrix:** Tags each therapist with certified modalities (`Deep Tissue, Thai, Bali, Shiatsu, Classic Hammam Kese/Köpük, Ayurvedic, Prenatal, Aesthetics`).
  * **Daily Fatigue-Point Cap Guard:** Assigns each treatment a physical exertion score (`e.g., 30m Facial = 1.0 pt; 60m Swedish = 2.0 pts; 90m Deep Tissue / Sports Massage = 3.5 pts`). When a therapist reaches their configured daily fatigue cap (`e.g., 14.0 pts/day`), `SPA-01` automatically prioritizes lighter treatments or requires a Spa Supervisor override (`preventing repetitive-strain injuries and quality drop-off`).

### `SPA-11` — Local Health-Club & Thermal Membership Console (`Drawer / Mode in SPA-01`)
* **Purpose:** Manages local town residents (`e.g., Bolu / regional members`) who purchase 1-month, 6-month, or annual gym, pool, and thermal spa memberships.
* **Key Functions:** Member contract & photo card, recurring monthly charge / `e-Arşiv` billing, **Membership Freeze Rules** (`e.g., up to 30 freeze days per year for medical/travel reasons`), guest pass quotas, and automated turnstile access validity (`GX-04`).

### `SPA-12` — Digital Spa Health Intake & Contraindication Consent Pad (`Drawer / Mode in SPA-01 & SPA-03`)
* **Purpose:** Multilingual (`TR/EN/DE/RU/AR`) tablet form signed by the guest prior to treatment.
* **Key Functions:** Captures pregnancy status, hypertension/cardiac history, recent surgeries, skin allergies, body-map focus/avoid zones, pressure preference (`Soft / Medium / Firm`), and legal consent signature (`automatically flagging contraindicated high-heat or deep-pressure modalities on SPA-01`).

### `SPA-13` — Spa Service Menu, Resource Requirement & Buffer Configurator (`Drawer / Mode in SPA-01`)
* **Purpose:** Master setup table defining every treatment's duration (`30/50/60/90/120m`), price tiers (`Standard, Happy Hour, Package Allowance, Owner Discount`), required cabin tags, required therapist count & skills, mobile equipment locks, post-session buffer minutes,fatigue points, and back-bar oil/salt/mud Recipe BOM (`WMS-05`).

### `GX-04` — Gender-Segregated / Mixed Facility Schedule & Turnstile Controller (`Workspace`)
* **Purpose:** Controls physical turnstile rules and transition sweeps across permanent and time-shared gender-segregated wellness zones.
* **UI Layout & Workflow:**
  * Weekly visual timetable per facility zone (`Women's Thermal Pool, Men's Thermal Pool, Shared Historic Hammam, Family Aqua Zone`).
  * At `T-15m` before a scheduled gender transition, triggers audio/visual transition notice and locks incoming turnstiles (`TRANSITION_SWEEP_LOCKED`).
  * Displays the **Attendant Physical Sweep Checklist** (`Locker Rooms Checked -> Showers Checked -> Steam/Sauna Checked -> Pool Deck Empty`). Only after the attendant taps **`[Confirm Zone Empty & Switch Gender Access]`** do the turnstiles unlock for the incoming gender group.

---

## 3. Department 12: Medical Spa, Physical Therapy (`FTR`) & Health Tourism (`4 Screens`)

### `SPA-02` — Cure Plan Scheduler, Thermal Safety Flag & `HBYS` Bridge (`Workspace`)
* **Purpose & Users:** Clinical coordination workspace for the Chief Physician (`Başhekim`), FTR Specialist Doctor, and Medical Secretary.
* **Core Capabilities:**
  1. **Multi-Day Cure Prescription $\rightarrow$ 1-Click 4D Slot Generator:**
     * When the physician prescribes a 7-day or 14-day balneotherapy/rehabilitation program (`e.g., Daily at 10:00: 20m Thermal Peloid Mud Wrap -> 15m Rest -> 30m Underwater Traction / FTR Session`), `SPA-02` automatically solves and locks the entire multi-day series across `SPA-01` (`matching the same physiotherapist for continuity of care where possible`).
  2. **High-Temperature (`>40°C`) Thermal Contraindication Safety Flag:**
     * Allows the physician to set a `CARDIAC_HYPERTENSION_THERMAL_WARNING` flag on the patient's `PMS-09` profile/wristband, alerting lifeguards or restricting turnstile entry to extreme-heat (`>40°C`) thermal pools and saunas (`governed by EXEC-04C Policy Toggle`).
  3. **Certified External Hospital `HBYS` Adapter (`Meddata / Bizmed / e-Nabız`):**
     * Keeps Panoptesh lightweight and out of heavy hospital ERP maintenance by syncing statutory clinical diagnoses (`ICD-10`) and ministry reporting with the clinic's certified `HBYS` software via HL7/REST while Panoptesh manages resort scheduling, wristbands, and folio unbundling.

### `SPA-03` — Physiotherapy & Hydrotherapy Session Execution Tablet (`Workspace`)
* **Purpose:** Point-of-care tablet for Physiotherapists and Hydrotherapy Technicians.
* **Key Functions:** Displays the therapist's daily patient queue, records **Pre-Session & Post-Session Vital Signs (`Blood Pressure, Heart Rate, SpO2`)**, logs completed modalities, captures the patient's digital session-completion signature, and routes the clinical charge directly to **Folio Window 3 (`Medical / Clinical Window` in `PMS-05`)**.

### `SPA-04` — International Health Tourism `KDV` Exemption & Unbundling Gate (`Drawer / Mode in SPA-02 & PMS-05`)
* **Purpose:** Protects the resort against tax audit penalties on `0% KDV` international health tourism invoices (`3065 KDVK Art. 13/l` & *KDV Genel Uygulama Tebliği Section II/B-11*).
* **8-Point Mandatory Documentary, Eligibility & Unbundling Gate:**
  * Before unlocking `GİB Exemption Code 325 — 3065 s. KDVK 13/l Yabancılara Verilen Sağlık Hizmetleri (0% KDV)` (`pulled from the EXEC-04C tax registry`) on Folio Window 3 (`PMS-05 / FIN-02`), `SPA-04` enforces all 8 statutory conditions:
    1. **`[✓] Non-Turkish Citizenship (`citizenship != TR`) & Zero `YKN` Residency`:** Strictly blocks all Turkish citizens (including Turkish citizens residing abroad / *Mavi Kart* or dual-citizens entering on a Turkish ID) and blocks foreign nationals holding a Turkish Foreigner Residence ID (`YKN 99...`).
    2. **`[✓] Non-Residency Duration (`days_in_turkey < 180` in Last 12 Months)`:** Attaches scanned foreign passport bio-page + latest Turkish border entry stamp.
    3. **`[✓] Ministry of Health Authorized Clinical Premises (`licensed_health_premises == TRUE`)`:** Verifies that the services were rendered inside the Ministry-licensed FTR / Medical Clinic (`never general hotel spa massage cabins`) under the licensed Clinic `seller_vkn_id`.
    4. **`[✓] Eligible Medical / FTR Service Classification (`service_class != AESTHETIC_WELLNESS`)`:** Blocks non-medical relaxation massages, hammam scrubs, or cosmetic/wellness treatments from the `0% KDV` window.
    5. **`[✓] Mandatory UBL-TR Foreign Buyer XML Fields`:** Populates the patient's Foreign Passport Number, Nationality Country Code (`ISO-3166`), and Foreign Home Address directly into the GİB `AccountingCustomerParty` XML block (`attaching the passport scan to the invoice dossier`).
    6. **`[✓] Physician Clinical Plan & Signed Session Logs`** (`linked from SPA-02 / SPA-03`).
    7. **`[✓] Strict Folio & Package Unbundling (`Zero Konaklama Vergisi Mixing`)`:** Verifies that Folio Window 3 belongs exclusively to the Clinic `seller_vkn_id` (`or separate clinical invoice series`) and contains **zero** hotel accommodation, F&B, minibar, or bundled hotel package items (`so clinical services never mix with hotel 10%/20% KDV or Konaklama Vergisi`).
    8. **`[✓] Medical Director + Income Auditor Dual Sign-Off`** before pushing the `ETTN`-locked `e-Fatura / e-Arşiv` to `Logo REST API`.

### `SPA-04B` — Foreign Patient Insurance, Assistance & Guarantee-of-Payment (`GOP`) Tracker (`Drawer / Mode in SPA-02`)
* **Purpose:** Manages international travel insurance and medical assistance company guarantees (`GOP`).
* **Key Functions:** Logs insurer pre-authorization limits, tracks covered clinical sessions vs. patient personal co-pay (`deductible`), and routes the covered balance to the insurer's City Ledger (`AR`) account in `FIN-05`.

---

## 4. Department 13: Recreation, Kids Club, Adventure Park, Rentals & Entertainment (`8 Screens`)

### `GX-02` — Multi-Tier Kids Club Custody, Allergy & Educator Ratio Console (`Workspace`)
* **Purpose & Users:** Child-safety and custody tablet at the Mini Club entrance (`Toddlers 0–35m [with parent/babysitter], Mini 36–83m, Junior 84–143m, Teens 144–215m`).
* **Core Child-Safety Controls:**
  1. **Wristband Drop-Off, Authorized Guardian Gallery & Court-Order Custody Block:**
     * Scanning the child's wristband (`PMS-04`) loads the child's photo, exact age in completed months, **Flashing Red Severe Allergy & Medical Banner (`from PMS-09`)**, and the **Photo Gallery of Authorized Pickup Guardians** (`Mother, Father, or explicitly authorized Grandparent/Nanny`).
     * Supports an explicit **`RESTRICTED_GUARDIAN / COURT_CUSTODY_ALERT` flag** (`e.g., when a custodial parent provides a family-court order restricting a separated spouse or relative, even if registered at the resort`), which flashes a high-contrast crimson security block if that person attempts drop-off or pickup.
  2. **Policy-Toggled Pickup Custody Verification (`Engine 7`):**
     * At pick-up, requires tapping an **Authorized Guardian's Wristband + matching Photo/PIN verification**. If an unauthorized or restricted person attempts pickup, triggers an immediate red security block and notifies the primary parent + Security (`SEC-01`).
  3. **Live Educator-to-Child Ratio Monitor & Offline Emergency Evacuation Handover:** Displays active checked-in children vs. on-duty educators per age zone, continuously caches an **Offline-Readable Kids Club Muster Roster** on the educator tablets (`so educators can verify every child's headcount and parent mobile number at the muster point even if Wi-Fi/power fails`), and feeds live checked-in child lists directly to **`SEC-05` Emergency Evacuation Muster**.

### `GX-03` — Adventure Park & Activity Risk Acknowledgement Console (`Workspace`)
* **Purpose:** Rugged outdoor tablet at the Adventure Park (`Zipline, Ropes Course, Climbing Wall, Archery, ATV Safari`).
* **Core Safety & Statutory Minor Controls:**
  1. **Age, Weight & Harness Safety Check:** Validates participant age/weight against activity limits (`e.g., Zipline: Min 25 kg / Max 110 kg`) and logs safety instructor harness inspection sign-off.
  2. **Protected Statutory `< 216 Completed Months` Minor Guardian Co-Signature Gate (`Engine 7 — Tier 2`):**
     * Automatically calculates participant completed months ($M$) from `PMS-09`.
     * If $M < 216$ (`under 18 years old`), **hard-blocks minor self-signing**; requires a linked Parent / Legal Guardian (`verified via Guardian Wristband Tap or APP-05 pre-signature`) to sign the statutory Risk Acknowledgement & Consent Form (*Risk Kabul ve Veli Muvafakatnamesi*).

### `GX-05` — Daily Entertainment Schedule, Tournaments & Campus Trails Console (`Workspace`)
* **Purpose:** Publishing and operations console for the Entertainment & Recreation Director.
* **Key Functions:** Publishes the daily/weekly resort activity calendar (`Morning Forest Walk, Aqua Gym, Kids Treasure Hunt, Archery Tournament, Evening Amphitheater Show`) directly to `APP-01` (Guest App) and campus digital signage (`CMS-01`), generates tournament brackets, manages animator shift rosters, and configures optional self-guided QR campus nature/walking trails.

### `GX-06` — Interactive VIP Cabana, Pavilion & Beach/Pool Sunbed Booking Map (`Workspace`)
* **Purpose:** Visual 2D map for booking poolside thermal cabanas, forest pavilions, and beach gazebos (`via Concierge, Pool Desk, or Guest App APP-05`).
* **Key Functions:** Interactive SVG map showing sun/shade orientation, full-day vs. half-day dynamic pricing, automatic complimentary matcher (`e.g., Presidential Villa guests receive Cabana #1 included`), included fruit/champagne welcome setup trigger (`to FNB-09`), and live Cabana waiter call-button feed.

### `GX-07` — Excursion Bus Seat-Map, *Kumanya* & `TÜRSAB` Tour Concession Console (`Workspace`)
* **Purpose:** Manages off-property sightseeing tours (`e.g., Abant / Yedigöller / Gölcük Nature Tours, Cultural Excursions`) operated via licensed `TÜRSAB` travel agencies and `D2` certified passenger transport vehicles.
* **Key Functions:**
  * **Statutory `Law No. 1618 (TÜRSAB)` & `U-ETDS / D2` Transport Compliance Gate:** Records the operating `TÜRSAB` Group-A Travel Agency license number, certified Tourist Guide badge number, vehicle `D2 / B2` transport certificate, and generates the mandatory passenger manifest (`TCKN / Passport # + Seat #`) for Ministry of Transport `U-ETDS` reporting (`shared with GX-11 Airport Transfers`).
  * Interactive coach seat-map picker (`19-seat VIP Sprinter, 27-seat Midibus, 45-seat Coach`).
  * **Automated Kitchen *Kumanya* (Lunch-Box) Trigger:** Booking an early-morning excursion automatically sends a **Dietary/Allergy-Aware *Kumanya* Order** to `WMS-10 / FNB-02` for pickup at `07:30`.
  * Tracks `TÜRSAB` agency concession commissions (`feeding FIN-17`) and provides a mobile **Driver Return Roll-Call Checklist** so no guest is ever left behind at a tour stop.

### `GX-09` — Bike, ATV & Sports Equipment Rental Shop Console (`Workspace`)
* **Purpose:** Barcoded equipment rental desk for mountain bikes, e-bikes, ATVs, helmets, tennis rackets, and outdoor gear (`streamlined with zero ski-specific bloat`).
* **Key Functions:**
  * Scans guest wristband (`PMS-04`), verifies signed activity risk waiver (`linked from GX-03` for ATVs/bikes), and scans the **serialized barcode** on the rented bike/ATV and safety helmet.
  * Tracks hourly/daily rental rates, logs pre-existing frame/equipment condition photos, triggers a maintenance ticket in `OPS-05` if returned damaged, and places an automatic **Unreturned Rental Gear Hold Alert** on `PMS-03-OUT` so guests cannot check out of the resort without returning serialized bikes/equipment.

### `GX-15` — Sports Court, Tee-Time & Group Class Booking Grid (`Drawer / Mode in GX-05 & SPA-01`)
* **Purpose:** Books tennis, padel, basketball, mini-football pitches, archery lanes, and group yoga/pilates classes using the shared 4D scheduling engine (`Court + Floodlight Surcharge after Sunset + Optional Instructor + Ball/Racket Gear`).

### `GX-16` — Vetted Babysitting & Private Childcare Booking Console (`Drawer / Mode in GX-02`)
* **Purpose:** Manages private 1-on-1 in-room or after-hours childcare requests.
* **Key Functions:** Matches requests only to background-checked, `İSG`/First-Aid certified educators (`verified in HR-05`), enforces max sibling/age ratios, logs parent emergency contact & bedtime/allergy instructions, requires parent wristband tap at sitter arrival and departure, and posts hourly childcare charges + sitter commission (`HR-07`) to the guest folio.

---

## 5. Step 3D Verification Summary
* **Total Screens Specified in Step 3D:** **23 / 23 Screens** (`Dept 11: 11`, `Dept 12: 4`, `Dept 13: 8`).
* **Next File in Sequence:** [`STEP_3E_HOUSEKEEPING_CMMS_SECURITY.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3E_HOUSEKEEPING_CMMS_SECURITY.md) (Housekeeping Effort-Credit Dispatch, Mobile Room Execution & Configurable *Demirbaş* Audits, Industrial Laundry, Technical Services `CMMS`, Utilities, Security, Main Gate ANPR, Emergency Muster & Resort Infirmary *Revir*).
