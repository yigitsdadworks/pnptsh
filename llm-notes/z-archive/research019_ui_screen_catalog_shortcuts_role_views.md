# Strategic Functional & UX Specification: Complete Screen-by-Screen Application Catalog (95+ Screens), Tape Chart Iconography, Keyboard Shortcuts & Role Workbenches

**Document Reference:** `SPEC-PANOPTESH-UI-CATALOG-019`  
**Classification:** Exhaustive Application Screen Inventory, Interaction Design & Operator Ergonomics  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey) — High-Speed Front Desk, Sales Pit, Spa Desk, POS Terminals, Mobile Staff PWAs & Executive God View  
**Competitive Benchmarks:** Oracle OPERA Cloud (`Ctrl+F` Quick Launch / Function Keys), ElektraWeb (`Blokaj / Room Rack / Misafir Kartı`), Mews Timeline, Sedna PMS, TAC Reservation Assistant

---

## 1. Executive Overview & Operator Ergonomics Reasoning

### 1.1 Why High-Speed Keyboard & Context-Menu Ergonomics Matter in Hospitality
* *Reasoning:* When 15 guests are standing in line at the Narven Front Desk during a snowy Friday check-in, or when a waiter at *Meşe Kafe* is punching in 12 drinks for a crowded table, clicking through 6 nested modal dialogs with a mouse destroys throughput.
* In **Oracle OPERA** and **ElektraWeb**, experienced receptionists navigate 90% of daily workflows via **Global Hotkeys (`F1`–`F12`, `Cmd/Ctrl + K` Command Palette)** and **Single-Click / Right-Click Context Menus on the Interactive Tape Chart (*Blokaj Ekranı*)**.
* Panoptesh pairs modern, responsive web/PWA design with **zero-latency keyboard navigation**, **standardized status iconography**, and **contextual sliding drawers** (`Rule 8`) so operators never lose their place on the primary canvas.

---

## 2. Global Keyboard Accelerator Matrix & Tape Chart Iconography

### 2.1 Universal Front-Office & Cashiering Hotkeys
Available from any screen inside the PMS workspace (respecting the user's L1–L4 RBAC permissions):

| Shortcut | Action / Screen Launched | Operational Context |
| :--- | :--- | :--- |
| **`Cmd/Ctrl + K`** | **Omniscient Command & Search Palette** | Instant fuzzy lookup of any Guest Name, Room/Villa Number (`B-204`), Folio, Reservation `#`, TCKN, Vehicle Plate (`34 ABC 123`), or Timeshare Contract. |
| **`F2`** | **Interactive Tape Chart (*Blokaj / Room Rack*)** | Jumps directly to the master visual room/villa timeline centered on today's business date. |
| **`F3`** | **Available Unit & Rate Query (*Fiyat & Müsaitlik Sorgu*)** | Opens rapid quote calculator with Turkish Child-Bracket Age inputs (`Suite 2`) and Tour Operator Action simulation. |
| **`F4`** | **In-House Guest & Owner Directory (*İçerideki Misafirler*)** | Filterable live grid of all checked-in rooms, wristbands, balances, and KBS statuses. |
| **`F5`** | **Arrivals Queue (*Gelecek Misafirler / Check-In*)** | Today's expected hotel + deeded owner + RCI exchange arrivals with 1-click MRZ/NFC ID scan trigger. |
| **`F6`** | **Departures & Express Check-Out (*Çıkacaklar / Folio*)** | Due-out rooms showing open folio windows, minibar/damage inspection holds (`Suite 14`), and ANPR exit clearance. |
| **`F7`** | **New Walk-In / FIT Reservation (*Yeni Rezervasyon*)** | Launches rapid reservation drawer with cursor pre-focused on Check-In/Check-Out dates and Guest Lookup. |
| **`F8`** | **Cashier Quick Post / Folio Lookup (*Hızlı Harcama / Tahsilat*)** | Opens folio window by Room Number or Wristband Tap for instant payment, currency exchange, or charge routing. |
| **`F9`** | **Housekeeping & Room Status Matrix (*Kat Hizmetleri Matrisi*)** | Live block-by-block visual status grid (`Dirty`, `In Progress`, `Clean`, `Inspected`, `OOO`, `OOS`) + thermal tub hydro status. |
| **`F10`** | **Encode / Hot-Swap RFID Wristband (*Bileklik Kodla / Değiştir*)** | Triggers USB/NFC desktop encoder to issue a new DESFire EV3 wristband or execute `<500ms` lost-band revocation. |
| **`F12`** | **Contextual Comment & Task Drawer (*Kayıt İçi Sohbet & Görev*)** | Slides open the current record's `@mention` discussion thread and department task delegator (`Rule 8`). |

### 2.2 Tape Chart (*Blokaj Ekranı*) Visual Badge & Warning Vocabulary
Every reservation bar on the Tape Chart renders high-contrast micro-badges so a receptionist reads the full story of a stay at a glance:
* 👑 **`VIP-1 / VIP-2 / VIP-3`:** Protocol VIP, Board Guest, or Multi-Share Deeded Elite Owner.
* 🔑 **`PINNED (DNM)`:** Do-Not-Move locked unit (either a Deeded Fixed Unit or paid specific-unit guarantee).
* 🔗 **`LOCK-OFF`:** Part of a composite lock-off villa (`3+1 <-> 2+1 + 1+0`); hover highlights sibling bars.
* 🎂 **`OCCASION`:** Birthday, Honeymoon, or Wedding Anniversary falls within stay dates.
* ⚠️ **`KBS-PENDING` (Pulsing Amber/Red):** Guest checked in locally, awaiting EGM/Jandarma AKBS confirmation or missing companion ID scan.
* 💳 **`HIGH-BAL / AIDAT-HOLD` (Red Border):** Folio balance exceeds pre-auth buffer, or Timeshare Owner has overdue *Yıldat/Senet* requiring settlement.
* 🩺 **`MEDICAL-ALERT`:** Guest has clinical contraindications on file (e.g., severe nut allergy or thermal hypertension gate).
* 👶 **`BABY / CRIB`:** Crib, bed rail, or Mini Club custody active.
* 🚗 **`ANPR-ON-SITE`:** Guest's registered vehicle is currently inside the campus barrier.
* 🕵️ **`INCOGNITO`:** Confidential guest—name masked (`***`) on non-authorized terminals and PBX directories.

### 2.3 Tape Chart Right-Click Context Menu (16 Instant Actions)
Right-clicking any reservation bar on the Tape Chart exposes:
1. **Check-In / Scan ID (`TCKK / Passport OCR`)**
2. **Open Multi-Window Folio ($W_1 \dots W_n$)**
3. **Encode / Manage Family RFID Wristbands & Parental Caps**
4. **Assign / Change Physical Unit (Launch Tetris & Proximity Solver)**
5. **Split Stay / Room Move (*Oda Değiştir* — mid-stay move with reason code)**
6. **Add Sharewith / Accompanying Guest (*Paylaşımlı / Beraberindeki Kişi Ekle*)**
7. **Extend Stay / Early Departure (*Uzatma / Erken Çıkış*)**
8. **Book *Aile Banyosu* / Ashvin SPA Slot**
9. **Change Board Plan / Add Meal Package (`Rule 13`)**
10. **Print / View Signed Digital *Konaklama Belgesi* & KVKK Form**
11. **Trigger Wake-Up Call (`PBX FIAS`)**
12. **Log Maintenance Defect / Housekeeping Trace**
13. **Report Turnover Damage / Missing *Demirbaş***
14. **Request Campus Buggy / Valet Car Retrieval**
15. **Open Record Discussion Drawer (`@mention`)**
16. **Cancel / Mark No-Show (with L2 Maker-Checker if penalty waived)**

---

## 3. Exhaustive Screen-by-Screen Application Catalog (95 Screens Across 12 Modules)

### Module A: Front Office, Reservations & Cashiering (16 Screens)
1. **`FO-01` Interactive Tape Chart (*Blokaj & Oda Planı*):** Drag-and-drop timeline, split-pane unallocated category queue, lock-off shadow visualization, and group block header ribbons.
2. **`FO-02` Floorplan & Campus Map View (*Harita Bazlı Blok/Villa Görünümü*):** Architectural 2D/isometric map of Narven's blocks, villas, and *Kapalı Sokaklar* colored by live room status or BMS temperature.
3. **`FO-03` Reservation Master Workspace:** 7-tab drawer (`General & Dates`, `Guests & KBS IDs`, `Pricing & Child AST Breakdown`, `Board & Entitlements`, `Routing & Folio Windows`, `Traces & Preferences`, `Audit & Discussion`).
4. **`FO-04` Arrivals & Fast-Track Check-In Workbench:** Batch ID scanning, KVKK tablet push, wristband encoding queue, and early-arrival thermal access toggle.
5. **`FO-05` Departures & Express Check-Out Workbench:** Split-window balance review, minibar/damage clearance status, prepaid wristband refund calculator, and ANPR exit release.
6. **`FO-06` Multi-Window Folio & Cashier Terminal:** Drag-and-drop line item transfer between windows $W_1 \dots W_n$, split transaction by % or amount, currency exchange calculator, and 3DS/POS payment capture.
7. **`FO-07` Group / MICE Rooming List & Batch Operations Console:** Excel/XML rooming list importer, batch TCKN checksum validator (`fn_tckn_is_valid`), bulk auto-room assignment, and bulk wristband encoder.
8. **`FO-08` Overbooking Walk & Force-Majeure Snow Closure Console (`P2-K01`):** Manages stranded stayovers during Bolu highway closures, displacement priority ranking, and partner hotel relocation vouchers.
9. **`FO-09` Waitlist & Option Expiry Manager:** Auto-matches cancelled units against waitlisted inquiries and expiring `TENTATIVE` options.
10. **`FO-10` EGM / Jandarma AKBS Live Queue & Exception Monitor:** Shows `PENDING`, `CONFIRMED`, and `FAILED_RETRYING` identity transmissions with pre-midnight batch XML fallback export.
11. **`FO-11` Cashier Shift Open / Blind Drop / Closure Screen:** Multi-currency drawer count input (expected balance hidden in blind mode!) and over/short variance sign-off.
12. **`FO-12` Safe Deposit Box (*Emanet Kasa*) & Key Custody Grid.**
13. **`FO-13` Lost & Found Photo Logbook & Claim/Cargo Console (`Suite 13`).**
14. **`FO-14` Valet Parking, ANPR Gate Live Feed & EV Charger Billing Console.**
15. **`FO-15` Campus Electric Buggy Dispatch & Driver Tablet View (`Suite 18`).**
16. **`FO-16` Night Audit 20-Step Interactive State Machine Console.**

### Module B: Deeded Timeshare (*Devremülk*), Vacation Club & HOA Governance (14 Screens)
17. **`TS-01` Deeded Unit-Week & Fractional Share Registry (*Tapu & Hisse Kütüğü*):** Block/Parcel/Unit/Period grid showing 1/26 and 1/52 shares, co-owners, *Tapu* encumbrances, and KMK Madde 61 maintenance weeks.
18. **`TS-02` 52-Week Period Calendar & Hijri Bayram Drift Configurator:** Visualizes fixed vs. floating seasons (*Kırmızı/Beyaz/Mavi*) and Islamic holiday overlays across future years.
19. **`TS-03` Owner 360° Portfolio & ClubPoints Ledger:** Shows deeded weeks, banked/borrowed points, split-week housekeeping tokens, Guest Certificates issued, and stay history.
20. **`TS-04` *Yıldat / Aidat* Assessment & Delinquency Aging Workbench:** Bulk annual budget accrual generator, KMK 5%/month late penalty tracker, and lockout status manager.
21. **`TS-05` Rental Pool (*Kiralama Havuzu*) Consignment & Waterfall Settlement Console:** Tracks owner opt-ins (`Rule 11`), nights sold vs. unsold, gross revenue, commission/cleaning deductions, and net owner payout/aidat offset.
22. **`TS-06` Internal Member Swap & External Exchange (RCI / II) Desk:** Spacebanking 5-point verification gate, TPU calculator, and inbound exchange guest manifest importer.
23. **`TS-07` Secondary Resale Marketplace, ROFR (*Önalım*) & *Tapu Devri* Workbench:** Official resale listings, 7-ledger *Borcu Yoktur* clearance check, 15-day ROFR timer, and deceased owner *Veraset İlamı* co-heir splitter.
24. **`TS-08` HOA General Assembly (*Kat Malikleri Genel Kurulu*) & Proxy Voting Console:** KMK Madde 31 5%/40-unit proxy cap validator, $1/3$ vote ceiling check, live quorum bar, and digital *Karar Defteri*.
25. **`TS-09` Stay Utility Sub-Metering Console (*Sayaç Okuma & Yansıtma*):** Compares Check-In vs. Check-Out Electricity, Calorimeter Heating, and Water readings and posts overages to Owner Window $W_3$.
26. **`TS-10` Timeshare Sales Tour Pit Board (*Tanıtım Turu Canlı Masa Ekranı*):** Live 40-table sales floor visualizer tracking `Reception -> Podium -> Liner -> TO Closer -> VLO` rotation and 15-minute inventory locks.
27. **`TS-11` 6502 *Cayma Hakkı* (14-Day Cooling-Off) & Commission Escrow Monitor:** Tracks active cooling-off countdowns, blocks premature payments/senets (`P2-F01`), and releases or claws back sales commissions.
28. **`TS-12` Promissory Note (*Nama Yazılı Tüketici Senedi*) Vault & Maturity Ledger:** Physical/bank collection tracking, *Erken Kapama İndirimi* calculator, and *Muacceliyet İhbarnamesi* trigger.
29. **`TS-13` *Hukuk & İcra* Escalation Pipeline & External Law Firm Portal (`Suite 5`).**
30. **`TS-14` Timeshare Owner Self-Service PWA (Mobile/Web Portal):** Biometric/OTP login, stay confirmation vs. rental pool consignment, earlybird meal/thermal upsell shop, online *Yıldat/Senet* 3DS payment, and digital proxy voting.

### Module C: Medical SPA, Balneotherapy, *Aile Banyoları* & Sports (10 Screens)
31. **`SPA-01` Ashvin SPA 4D Appointment Matrix:** Multi-column timeline balancing Therapist $\times$ Cabin $\times$ Equipment $\times$ Sanitization Buffer.
32. **`SPA-02` Physician & FTR Clinical EMR & 3D Body-Map Intake (`T0` Encrypted):** Pain/ROM charting, ICD-10 coding, contraindication flags, and 14-day *Kaplıca Kür Reçetesi* builder.
33. **`SPA-03` *Aile Banyoları* (Private Family Baths) Live Hydrological Controller:** 9-state tub monitor (`READY -> IN_USE -> DRAINING -> SANITIZING -> REFILLING -> TEMP_CHECK`), inline PT100 temperature readout, and walk-in slot seller.
34. **`SPA-04` Thermal Pool & Gender-Segregated Turnstile Live Monitor:** Real-time zone headcount, Women-Only / Men-Only / Mixed schedule state, opposite-gender child age gate alerts, and medical contraindication blocks.
35. **`SPA-05` Day-Pass (*Günübirlik*) Reception & Local Club Membership Console:** Issues prepaid Mode-B wristbands, manages local Bolu resident memberships, and processes membership freezes.
36. **`SPA-06` Smart Locker Allocation & Towel/Bathrobe UHF-RFID Desk.**
37. **`SPA-07` Turkish Bath (*Hamam Kese-Köpük*) & Heated Stone Lounger Queue.**
38. **`SPA-08` Therapist Tablet App (*TAC|Sense* Style):** Shows personal daily schedule, client pressure/allergy notes, cabin preparation checklist, and back-bar mud/oil consumption tap.
39. **`SPA-09` Therapist Commission, Utilization & Requested-Therapist Bonus Ledger.**
40. **`SPA-10` *Macera Parkı*, Mini Club Custody Gate & *Revir* (Infirmary) Consoles (`Suite 13`).**

### Module D: F&B Touch POS, KDS, Open-Buffet & Multi-Depot WMS (14 Screens)
41. **`POS-01` Table Map & Touch Order Terminal (*Meşe/Lotus Kafe & A La Carte*):** Visual floor plan, course hold/fire, seat splitting, allergen warning banners, and RFID wristband tap settlement.
42. **`POS-02` Open-Buffet Hostess Turnstile Terminal (*Nar & Kızılcık Restoran*):** Displays tapping guest photo, board entitlement (`HB/FB/AI/RO`), child age, birthday alert, and 1-tap walk-in folio charge button.
43. **`POS-03` Kitchen Display System (KDS) & Expo Screen:** Color-coded ticket aging timers, allergen highlights, recipe prep card popup, and course-sync bumping.
44. **`POS-04` Waiter Handheld Ordering PWA.**
45. **`WMS-01` Multi-Depot Inventory & Lot/SKT Stock Explorer.**
46. **`WMS-02` Department Requisition (*Ambar Talep*) & In-Transit Transfer (*Ambar Transfer*) Workbench.**
47. **`WMS-03` 06:00 AM Executive Chef Expiry Radar & AI Recipe Nudge Console (`Rule 12`).**
48. **`WMS-04` Blind Receiving (*Kör Mal Kabul*) & ISO 22000 HACCP Cold-Chain Tablet (`Suite 12`).**
49. **`WMS-05` Procurement Purchase Request, 3-Quote NPV e-Bidding & PO Console.**
50. **`WMS-06` Supplier Self-Service Bidding Portal (External Magic-Link View).**
51. **`WMS-07` Recipe (BOM), Nested Sub-Recipe (*Yarı Mamul*) & Allergen Roll-Up Builder.**
52. **`WMS-08` Butchery Yield & Carcass Breakdown Calculator (*Kasaphane Parçalama Ekranı*).**
53. **`WMS-09` Open-Buffet Batch Production & Post-Service Leftover/Transformation Console.**
54. **`WMS-10` Beverage Flowmeter, Open-Bottle Scale Count & Monthly SMM Cost Variance Workbench.**

### Module E: Housekeeping, CMMS Maintenance, Laundry & Workforce PDKS (11 Screens)
55. **`HK-01` Cuma/Pazar 450-Unit Mass Turnover Interactive Gantt Dispatcher (`Rule 8`).**
56. **`HK-02` Housekeeper Mobile App:** Priority room queue, cleaning timer, linen count, minibar posting, and 1-tap photo damage/lost-item reporting.
57. **`HK-03` Floor Supervisor Inspection & Apartment *Demirbaş* Checklist App (`Suite 14`).**
58. **`HK-04` Commercial Laundry UHF-RFID Portal Monitor & Wash-Cycle Aging Dashboard.**
59. **`MNT-01` Technical Maintenance Kanban & SLA Escalation Dispatcher.**
60. **`MNT-02` Preventive Maintenance (PM), Boiler/Elevator Green-Tag & Pool Chemistry Logbook (`Rule 4`).**
61. **`MNT-03` Smart Room BMS / GRMS Campus Energy & Valve Override Matrix (`Suite 13`).**
62. **`WFM-01` 8-Department Shift Roster Builder with Live 4857 Labor Law Guardrails (`Suite 9`).**
63. **`WFM-02` Biometric/RFID PDKS Attendance, Overtime Approval & Task-Point Bonus Console.**
64. **`WFM-03` Staff *Lojman* Bed Allocation, Shuttle Bus Routing & *Personel Yemekhanesi* Turnstile Monitor.**
65. **`SEC-01` Security Control Room: NFC Guard Patrol Live Map, Contractor OHS Gate & CCTV Bookmark Player (`Suite 18`).**

### Module F: MICE, Tour Operators, RMS, FinOps, God View & L4 Admin (30 Screens)
66. **`MICE-01` Visual Function Space Diary (*Toplantı & Balo Salonu Takvimi*):** Combinable hall grid + sleeping room availability drawer (`Suite 11`).
67. **`MICE-02` Banquet Event Order (BEO) Builder & Redline Diff Publisher.**
68. **`B2B-01` Tour Operator Master Contract, Season Grid & Child-Bracket Matrix Builder.**
69. **`B2B-02` Early Booking (`EB1/EB2/EB3`) & Special Action (*7=6*) Combinability Simulator.**
70. **`B2B-03` Agency Voucher vs. Folio Pre-Checkout Discrepancy Queue & Kick-Back Rebate Ledger.**
71. **`B2B-04` Travel Agency B2B Extranet Portal.**
72. **`CRS-01` Two-Way OTA Channel Manager ARI Control Grid, Stop-Sell & Buffer Console.**
73. **`CRS-02` Direct Web Booking Engine & Abandonment Recovery Admin.**
74. **`RMS-01` AI Revenue Management Workbench, Open Pricing Hurdles & Thermal Rate Shopper (`Suite 14`).**
75. **`RMS-02` MICE Group Displacement Calculator (*BlockBuster*).**
76. **`CRM-01` Master Identity Deduplication, Household Linker & ElektraWeb Golden Record Review Queue (`P2-I01`).**
77. **`CRM-02` Omnichannel 8-Stage Guest Journey Builder & İYS Marketing Campaign Console.**
78. **`CRM-03` Multi-Tier Loyalty, Gift Card & Voucher Manager.**
79. **`CRM-04` Online Reputation & Review Root-Cause Attribution Hub (Google/Booking/ETS/Şikayetvar).**
80. **`FIN-01` Logo / Mikro Gate Forwarder Outbox, *Mahsup Fişi* Preview & *İptal/İade* Reversal Door (`Rule 6`).**
81. **`FIN-02` Daily Income Auditor (*Gelirler Kontrol*) Exception Workbench (`Suite 17`).**
82. **`FIN-03` City Ledger (AR) Aging, Credit Limits & Dunning Console.**
83. **`FIN-04` Bank POS Valor & Commission Settlement Reconciliation Workbench (`Suite 17`).**
84. **`FIN-05` Chargeback (*Ters İbraz*) 1-Click Defense Dossier Generator.**
85. **`FIN-06` USALI 12th Edition Live Departmental P&L, GOPPAR & Schedule 15 FTE Dashboard.**
86. **`FIN-07` *Kapalı Sokaklar* Concessionaire Lease & Wristband Clearinghouse Settlement Console.**
87. **`FIN-08` TGA *Turizm Payı* & GİB 2% *Konaklama Vergisi* Monthly Worksheet Exporter.**
88. **`FIN-09` Quarterly Soft Closure & Yearly Hard Closure (Merkle-Root Seal) Console (`Rule 6`).**
89. **`QMS-01` ISO 9001/22000/14001/27001/10002/50001 DÖF Tracker & Ministry License/IP Renewal Vault (`Rule 4`).**
90. **`ESG-01` Mandatory GSTC Stage-3 Carbon/Water Intensity & *Sıfır Atık / MoTAT* Dashboard (`Suite 18`).**
91. **`EXEC-01` The Omniscient "God View" Executive Command Canvas (`Rule 9`).**
92. **`EXEC-02` Strategic Pricing & *Yıldat* Proposal Deliberation Workspace (`Rule 10`).**
93. **`EXEC-03` Departmental & Personal (*"Panom"*) Kanban Hub (`Rule 8`).**
94. **`ADM-01` L4-T Constant Panel, Sandboxed AST Formula Editor & Dry-Run Simulator (`Rule 1`).**
95. **`ADM-02` L4 Super-Admin Soft-Delete Recovery Vault (`deleted_by_tx_id`), KVKK Crypto-Shredding Scheduler (`Rule 3-ter`) & 4-Tier ABAC Policy Matrix.**



---

## 6. Role-Based Default Landing Workspace & Permission Matrix Across All 20 Resort Roles (`L1` to `L4`)

| Role Title | RBAC Tier | Default Landing Screen | Permitted Screen Modules | Maker-Checker Proposal Rights (`Draft` vs `Approve`) |
| :--- | :---: | :--- | :--- | :--- |
| **1. Board Member / Super Admin** | `L4` | `EXEC-01` God View | All (`EXEC, FO, CRS, TS, SPA, POS, WMS, OPS, FIN, GX`) | Approves L4 Constant Panel, AST Rules, Soft-Delete Revert & Yearly Hard-Close |
| **2. General Manager (`GM`)** | `L3` | `EXEC-01` God View | All Operational & Financial Dashboards | Approves L3 Rate Overrides, Comp Rooms, Group Displacement & CAPEX *Hakediş* |
| **3. Chief Financial Officer (`CFO`)**| `L3` | `FIN-01` Dual-Ledger | `FIN-01..08`, `WMS-08`, `TS-07..12`, `EXEC-04` | Approves Rebates `>5,000 TRY`, Quarterly Soft-Close, *DYS/E-TUYS* Claims |
| **4. Revenue & Distribution Dir** | `L2/L3`| `CRS-06` AI Total-RMS | `CRS-01..10`, `FO-01`, `EXEC-03` | Proposes/Approves Open-Pricing Batches, FPLOS Hurdles & Tour Op Contracts |
| **5. Front Office Manager** | `L2` | `FO-01` Tape Chart | `FO-01..16`, `GX-01` | Approves Early/Late Fees, Rebates `<=5,000 TRY`, Walk Relocations |
| **6. Front Desk Receptionist** | `L1` | `FO-03` Arrivals | `FO-01..06`, `FO-12..15` | Executes Check-In/Out, KBS Scan, Wristband Encode; Drafts Rebate Proposals |
| **7. Night Auditor** | `L2` | `FO-10` Night Audit | `FO-01..13`, `FIN-01` | Executes 20-Step Night Audit Rollover & Daily Three-Ledger Seal |
| **8. Timeshare Sales Director** | `L3` | `TS-01` 4D Tensor | `TS-01..16` | Approves Sales Floor Proposals, ROFR Buybacks & Commission Runs |
| **9. Member Services (`Üye İlişkileri`)**| `L1/L2`| `TS-08` Elections | `TS-05, TS-08..12`, `FO-02` | Processes Annual Elections, Split-Weeks, ClubPoints & Rental Pool Contracts |
| **10. Ashvin Spa & FTR Director** | `L2` | `SPA-01` 4D Gantt | `SPA-01..12`, `GX-04` | Approves *Termal Kür* Protocols, Therapist Commissions & *KDV 13/l* Dossiers |
| **11. FTR Physician / Nurse** | `L2` | `SPA-02` Clinical EMR | `SPA-02, SPA-03`, `GX-04` | Sets/Clears Clinical Contraindication Wristband Holds & *USS/E-Nabız* Sync |
| **12. Executive Chef** | `L2` | `WMS-05` Recipe Studio | `POS-04, POS-06, POS-14`, `WMS-01..10` | Approves Nested Recipe BOMs, *Kasaphane* Yields & Buffet Production Orders |
| **13. Cost Controller** | `L2` | `WMS-07` AvT Variance | `WMS-01..10`, `POS-13`, `FIN-01` | Audits Blind Receiving, 3-Way Match, BLE Bar Inventory & Monthly `AvT` SMM |
| **14. Outlet Waiter / Cashier** | `L1` | `POS-01` Floorplan | `POS-01..03, POS-07` | Enters Table Orders, Modifiers, `1/N` Splits & Wristband/GMP-3 Payments |
| **15. Executive Housekeeper** | `L2` | `OPS-01` Mass Turnover | `OPS-01..05` | Manages Cuma/Pazar 450-Unit Gantt, 48h DND Escalations & *Daire Demirbaş* |
| **16. Chief Engineer & SCADA Lead** | `L2` | `OPS-06` Geothermal | `OPS-06..09`, `OPS-13`, `OPS-14` | Controls Wellhead/PHE SCADA, Pool Interlocks, CMMS & *6331 İSG* Hot-Work |
| **17. HR & Payroll Director** | `L2/L3`| `OPS-10` 4857 Roster | `OPS-10, OPS-11`, `HR-Lojman/Shuttle` | Approves 4857 Shift Rosters, Monthly *Bordro*, *Maaş Haczi* & 6-Point *Zimmet* |
| **18. Campus Security Chief** | `L2` | `OPS-12` Security Cmd | `OPS-12, OPS-13`, `FO-04` | Manages NFC Guard Tours, Contractor Gate, CCTV Bookmarks & `F12` Mustering |
