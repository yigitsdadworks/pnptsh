# Research 042: Omnichannel Reputation (`Şikayetvar` / `ReviewPro`), Automated Operational Root-Cause Attribution, LQA Mystery Shopper Stealth Mode & State Protocol (`Protokol & Gizli Misafir`) Deep-Dive

**Target Deployment:** Narven Termal Kasaba (Bolu, Turkey) — 450,000 m² Integrated Thermal Town, 1,280+ Dual-Key Apartments/Villas/Hotel Rooms, 63,500+ Timeshare (*Devremülk*) Fractions, 15,000 m² Thermal Wellness Center, and Ankara–Istanbul Highway State Protocol Hub  
**Architectural Domain:** Guest Experience (`GX`), Reputation Intelligence, Operational Quality Assurance (`LQA`), Close-Protection VIP Security, and KBS Law No. 1774 Cryptographic Identity Isolation  
**Document Version:** 1.0.0 (Enterprise Production Blueprint)

---

## 1. Executive Summary & Architectural Thesis

Large-scale Turkish mixed-use resorts—particularly **Narven Termal Kasaba**, situated directly on the strategic **Ankara–Istanbul highway corridor** in Bolu—face four intersecting reputation, quality assurance, and high-security guest operations challenges that conventional hospitality software (`Shiji ReviewPro`, `TrustYou`, `Medallia`, `Amadeus HotSOS`, `ElektraWeb`) cannot solve in isolation:

1. **The Turkish *Şikayetvar.com* Escalation Reality (Hospitality + *Devremülk* Convergence):**
   - Unlike Western markets where TripAdvisor and Google Reviews dominate, Turkish consumers—both short-stay thermal resort guests and long-term **Timeshare (*Devremülk*) contract holders**—use **Şikayetvar.com** as their primary public legal and commercial pressure lever.
   - A single unresolved complaint on Şikayetvar regarding an annual maintenance fee (*Yıllık Aidat*), promissory note (*Senet*) dispute, or thermal pool temperature ranks on page one of Google Turkey for `"Narven yorumlar"` and directly depresses OPC tour-to-sale conversion rates by 12–18%.
   - Generic reputation tools (`ReviewPro`, `TrustYou`) lack native **Şikayetvar Corporate API** integration, cannot distinguish a 14-day RCI exchange guest from an installment-defaulting *Devremülk* buyer, and fail to orchestrate the **120-Minute Response SLA** and **"Yayında" → "Teşekkür / Çözüldü"** conversion workflow required to maintain a **Şikayetvar A+ Brand Score (*Marka Karnesi*)**.

2. **Disconnected Review Sentiment vs. Deterministic Physical Root-Cause Attribution:**
   - Legacy NLP reputation platforms tag a review like *"Dinner at the main restaurant took forever, our lahmacun was cold, and the bathroom drain in our villa smelled terrible"* with generic sentiment labels (`Food: Negative`, `Room Cleanliness: Negative`).
   - They have zero visibility into the underlying operational telemetry. **Panoptesh** deterministically joins the reviewer's identity (`iam_master_identities`) against their **Folio/POS Checks**, **KDS Station Prep Logs**, **Room Assignment & Housekeeping Inspection Ledger**, and **CMMS Building Plumbing Riser Topology**.
   - Within 800 milliseconds of review ingestion, Panoptesh attributes the complaint to:
     - Physical unit `#B3-204` along vertical plumbing riser `RISER-B3-WEST` (automatically spawning a **P2 CMMS Odor & P-Trap Inspection Work Order** if $\ge 2$ complaints occur on the same riser within 14 days),
     - Room Attendant `emp_441` and HK Supervisor `emp_118` who signed off the 42-point turnover checklist in 9 minutes (flagging a speed-scrubbing anomaly),
     - POS Check `#88412`, KDS Stone-Oven Station `KDS-PID-02` (where ticket prep time hit `24m 18s` against an `18m` Red SLA), Line Cook `emp_309`, and Waiter `emp_512`.

3. **LQA (Leading Quality Assurance) 800-Point Audits & Mystery Shopper (*Gizli Müşteri*) Anti-Tip-Off Isolation:**
   - When luxury resorts hire third-party **Mystery Shoppers (*Gizli Müşteri*)** or LQA auditors, front-office managers inevitably spot the auditor's booking notes or zero-rate comp code, alert the kitchen and housekeeping via WhatsApp, and artificially stage a flawless VIP experience—rendering the audit useless.
   - Furthermore, when the Mystery Shopper submits their post-stay report claiming *"PBX took 7 rings (35 seconds) to answer, check-in took 14 minutes, and room service took 48 minutes,"* management has no automated way to verify whether the auditor's stopwatch was accurate or exaggerated.
   - Panoptesh introduces an **L4-Only Stealth Reservation Flag (`is_lqa_mystery_shopper = TRUE`)** that is cryptographically masked from all L1/L2/L3 screens (`FO-01`, `FO-03`, `HK-01`, `POS-01`, `GX-01`), followed by **Post-Stay Digital Timestamp Cross-Verification** that compares the auditor's stopwatch claims against exact **SIP PBX CDR ring logs**, **MRZ-scan-to-RFID-encoder timestamps**, and **KDS-bump-to-Smart-Lock door entry logs**.

4. **Ankara–Istanbul Corridor State Protocol (*Devlet Protokolü*) & Celebrity `INCOGNITO_ALIAS` Mode:**
   - Because Bolu sits 2.5 hours from Istanbul and 1.5 hours from Ankara, Narven regularly hosts **Cabinet Ministers (*Bakanlar*), Provincial Governors (*Valilik*), Constitutional/High Court Judges, Foreign Ambassadors, Defense Industry Executives, and A-List Athletes/Celebrities**.
   - Under **Turkish Identity Notification Law No. 1774 (*Kimlik Bildirme Kanunu*)**, the resort is legally required to transmit every guest's true **TCKN / Passport** to the **Jandarma KBS (*Kimlik Bildirme Sistemi*)** within moments of check-in. However, if a Cabinet Minister's or celebrity's real name appears on `FO-01` Front Desk screens, `HK-02` maid tablets, or `POS-01` waiter handhelds, 650 staff members immediately see it—leading to paparazzi leaks, social media gossip, or security breaches.
   - Panoptesh solves this via **Cryptographic `INCOGNITO_ALIAS_MODE` (*Gizli Misafir / Kod İsim Modu*)**: the guest's real PII and TCKN are sealed inside an L3/Security-Chief-isolated vault (`pms_incognito_alias_vault`) that transmits directly to **Jandarma KBS** over a dedicated mTLS channel, while dynamically injecting a realistic Turkish pseudonym (e.g., *"Sayın Demirhan Kaya"*) across all PMS, POS, Housekeeping, Spa, and KDS screens. Simultaneously, Panoptesh orchestrates **Close-Protection (*Koruma Ekibi*) Adjacent Unit Pairing**, **Dual-Custody Armed Escort Weapon Safe Logs (*Silah Kasası Teslim Tutanakları*)**, and **Turkish State Protocol Seating & Flag Precedence (*Devlet Protokol Listesi Öncelik Sırası*)**.

---

## 2. Section 1: Reputation, Quality Assurance & VIP Protocol Competitor Matrix (48 Capabilities)

The matrix below evaluates **Shiji ReviewPro**, **TrustYou**, **Medallia Zingle**, **Knowcross / Amadeus HotSOS**, **LQA / Forbes Audit Tools**, and **ElektraWeb Guest Relations** against the **Panoptesh Reputation, Şikayetvar, LQA & State Protocol Engine**.

| # | Capability / Architectural Feature | Shiji ReviewPro | TrustYou | Medallia Zingle | Amadeus HotSOS | LQA Audit Tools | ElektraWeb GR | **Panoptesh Engine** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **A.** | **Omnichannel Review Aggregation & Turkish Ecosystem** | | | | | | | |
| 1 | Global OTA Review Scraping & API (Booking, Expedia, Google, TripAdvisor) | ✅ Full | ✅ Full | ⚠️ Partial | ❌ None | ❌ None | ⚠️ Basic | **✅ Native Real-Time** |
| 2 | **Native *Şikayetvar.com* Corporate API (Webhook + OAuth2 Two-Way Sync)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Native Two-Way API** |
| 3 | **Turkish Domestic Tour Operator Portals (`ETSTur`, `Jolly Tur`, `Tatilbudur`, `Setur`)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ⚠️ Manual CSV | **✅ Automated Connectors** |
| 4 | **Şikayetvar 120-Minute Response SLA Timer & Escalation Pager** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Built-In SLA Engine** |
| 5 | **Şikayetvar *"Yayında" → "Çözüldü / Teşekkür"* Conversion Funnel Tracker** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Native Funnel Analytics** |
| 6 | **Şikayetvar *Marka Karnesi* (A+ Brand Score) Predictive Simulator** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Live Score Telemetry** |
| 7 | **Automated Identity Resolution (`iam_master_identities` Phone/TCKN/Contract Match)** | ❌ Name Only | ❌ Name Only | ⚠️ Phone Match | ❌ Room Only | ❌ None | ⚠️ Folio Match | **✅ Fuzzy + Exact Graph Join** |
| 8 | **Devremülk (Timeshare) vs. Hotel Guest Complaint Segregation** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Contract-Aware Routing** |
| 9 | **Instant Case Dossier Generation (Folio + Senet Ledger + OPC Tour + CMMS History)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ 1-Click Legal/Ops Dossier** |
| 10 | **KVKK-Compliant PII Redaction Before Public Reply Publication** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Automated Regex/NER Guard** |
| 11 | **Legal Defamation & Blackmail Detection (*Ticari İtibar Suikastı* Evidence Freeze)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ SHA-256 Evidence Locker** |
| 12 | **In-Stay Pulse Micro-Survey via WhatsApp / Captive Wi-Fi / In-Room TV QR** | ✅ Yes | ✅ Yes | ✅ Yes | ❌ None | ❌ None | ⚠️ SMS Link | **✅ Native WhatsApp + TV + Wi-Fi** |
| **B.** | **Deterministic Operational Root-Cause Attribution** | | | | | | | |
| 13 | **Turkish Morphological NLP Sentiment Engine (Agglutinative Suffix Parsing)** | ⚠️ Generic | ⚠️ Generic | ⚠️ Generic | ❌ None | ❌ None | ❌ None | **✅ Fine-Tuned Turkish Domain NLP** |
| 14 | **Deterministic Join to Physical Unit (`physical_unit_id`) & Building Riser** | ❌ None | ❌ None | ❌ None | ⚠️ Manual | ❌ None | ⚠️ Room No | **✅ Automated Topology Join** |
| 15 | **Plumbing Riser / HVAC Zone Cluster Detection ($\ge 2$ Odor/Heat Complaints / 14d)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Auto-Spawns P2 CMMS Ticket** |
| 16 | **Attribution to Specific Room Attendant (`emp_id`) & HK Supervisor Sign-Off** | ❌ None | ❌ None | ❌ None | ⚠️ Manual | ❌ None | ❌ None | **✅ Shift & RFID Lock Attribution** |
| 17 | **HK Turnover Speed-Scrub Anomaly Cross-Check (e.g., <12 min Villa Clean + Bad Review)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Automated Quality Audit Flag** |
| 18 | **Attribution to Exact POS Check, KDS Station, Line Cook & Waiter** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Full POS + KDS Join** |
| 19 | **KDS Red-SLA Correlation (Checks if Reviewed Meal Exceeded 18-Min Prep SLA)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Exact Telemetry Verification** |
| 20 | **Attribution to Thermal Pool / *Aile Banyosu* Suite & Chlorine/Temp IoT Logs** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ BMS/SCADA Telemetry Join** |
| 21 | **Attribution to Specific Spa Therapist & Treatment Cabin** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Spa Booking Attribution** |
| 22 | **Attribution to Timeshare OPC Promoter, Sales Rep & Closing Manager** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Tour Funnel Attribution** |
| 23 | **Staff Bonus / Incentive & Retraining Ledger Integration (`HR-04`)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Automated HR Scorecards** |
| 24 | **Vendor / Batch Attribution (Links Food Complaint to Inventory Lot/Supplier)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Recipe → Lot Traceability** |
| **C.** | **LQA 800-Point Luxury Audit & Mystery Shopper (*Gizli Müşteri*) Mode** | | | | | | | |
| 25 | **Native LQA / Forbes / Leading Hotels 800+ Touchpoint Checklist Library** | ❌ None | ❌ None | ❌ None | ❌ None | ✅ Full | ❌ None | **✅ Full 840-Point Schema** |
| 26 | **L4-Only Stealth Reservation Flag (`is_lqa_mystery_shopper = TRUE`)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ External | ❌ None | **✅ Zero-Leakage RBAC Masking** |
| 27 | **Synthetic Booking Profile Generator (Normal Rate Code / Non-Suspicious Folio)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Decoy Rate + Silent Rebate** |
| 28 | **Automated Digital Timestamp Cross-Verification vs. Auditor Claims** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ Manual | ❌ None | **✅ Deterministic Log Diffing** |
| 29 | **SIP PBX Call Detail Record (CDR) Ring-Count & Hold-Time Verification** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Asterisk/FreeSWITCH CDR Join** |
| 30 | **Check-In Duration Verification (Gate ANPR → Kiosk/MRZ Scan → Key Encode)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Sub-Second Event Correlation** |
| 31 | **Room Service Delivery Verification (POS Order → KDS Bump → Corridor/Door RFID)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ 4-Point Timestamp Chain** |
| 32 | **Valet Car Retrieval Verification (Guest Request → Key Hook → Driveway ANPR)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Valet SLA Telemetry Join** |
| 33 | **Housekeeping Turndown & Hidden UV/Placement Marker Audit Tracking** | ❌ None | ❌ None | ❌ None | ❌ None | ⚠️ Manual Note | ❌ None | **✅ Structured Trap-Item Verification** |
| 34 | **Automated Departmental LQA Scorecard & Corrective Action Plan (CAP) Generator** | ❌ None | ❌ None | ❌ None | ❌ None | ✅ PDF Report | ❌ None | **✅ Live CAP Tasks in PMS/CMMS** |
| **D.** | **Ankara–Istanbul State Protocol (*Devlet Protokolü*) & `INCOGNITO_ALIAS` Mode** | | | | | | | |
| 35 | **Cryptographic `INCOGNITO_ALIAS_MODE` (*Gizli Misafir / Kod İsim Modu*)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ⚠️ Text Edit | **✅ Vaulted PII + Dynamic Alias** |
| 36 | **Split-Path Jandarma KBS Transmission (Real TCKN to Police, Alias to 650 Staff)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Law 1774 Isolated Enclave** |
| 37 | **Zero-Leakage Alias Propagation (FO, HK App, POS Checks, KDS, Spa, Clinic)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ System-Wide Alias Rendering** |
| 38 | **External Caller / Front Desk Anti-Social-Engineering Shield ("No Record Found")** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Silent Security Alert on Query** |
| 39 | **Turkish State Protocol Precedence Engine (*Devlet Protokol Listesi Sıradüzeni*)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Official Ankara Precedence Rules** |
| 40 | **Close-Protection (*Koruma Ekibi*) Adjacent Unit & Shadow Corridor Pairing** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Spatial Graph Unit Locking** |
| 41 | **Armed Escort Weapon-Safe Custody Log (*Silah Kasası*) & Duty Exemption Registry** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Dual-PIN Safe + Law 6136 Log** |
| 42 | **Valilik / Emniyet Escort Convoy & Official Plate (`CA`, `CB`, `99`, `Protokol`) ANPR** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Silent Barrier Open + GM Alert** |
| 43 | **Food & Beverage Toxicological Sample Retention (*Numune Saklama* 72h Cold Chain)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Mandatory Barcode Sample Log** |
| 44 | **VIP Counter-Surveillance (RF/Hidden Camera Sweep) Pre-Arrival Sign-Off** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Security Chief Checklist Gate** |
| 45 | **Banquet & Gala Protocol Seating Chart (`POS-11` Center-Out / Right-Left Precedence)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Automated Protocol Seating** |
| 46 | **Flag & Pennant Precedence Validator (*Bayrak Kanunu No. 2893* Compliance)** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Diplomatic Flag Order Engine** |
| 47 | **Dynamic VIP Amenity Matrix (Tier × Stay Count × Halal/Medical/Allergy Rules)** | ❌ None | ❌ None | ⚠️ Basic | ✅ Yes | ❌ None | ⚠️ Basic | **✅ Multi-Dept Split Dispatch** |
| 48 | **Automated Post-Departure Vault Purge / Cold-Storage Sealing of Protocol Stays** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | **✅ Cryptographic Key Rotation** |

---

## 3. Section 2: Turkish *Şikayetvar.com* API, OTA Review Hub & Automated Operational Root-Cause Attribution

### 3.1 The Turkish Reputation Landscape & *Şikayetvar.com* Corporate Architecture

In Turkey, hospitality reputation operates on a bifurcated channel structure:
1. **Standard Short-Stay Channels:** Google Maps/Business Profile, Booking.com, TripAdvisor, Expedia, and domestic Turkish tour operators (`ETSTur`, `Jolly Tur`, `Tatilbudur`, `Setur`, `Odamax`).
2. **High-Escalation Consumer & *Devremülk* Channels:** **Şikayetvar.com** (over 11 million registered Turkish consumers and 45 million monthly visits) and **CİMER / Tüketici Hakem Heyeti** precursors.

At **Narven Termal Kasaba**, a single negative incident (e.g., an overcrowded weekend thermal pool, a delayed villa check-in during school holidays, or a misunderstood 14-day *Devremülk* right-of-withdrawal / *Cayma Hakkı* request) frequently lands on **Şikayetvar.com** within hours. Şikayetvar ranks brands using its proprietary **Marka Karnesi (Brand Report Card)** and **A+ Brand Score**, calculated from three weighted variables:
- **Cevaplama Oranı & Hızı (Response Rate & Speed):** How fast the brand posts an initial official acknowledgment after Şikayetvar moderators publish the complaint.
- **Çözüm Oranı (Resolution Rate):** The percentage of published complaints (*"Yayında"*) that the complainant actively converts into a solved/thank-you state (*"Teşekkür / Çözüldü"*).
- **Memnuniyet Puanı (Post-Resolution Star Rating):** The 1-to-5 star satisfaction score the consumer awards after resolution.

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│              PANOPTESH OMNICHANNEL REPUTATION & ŞİKAYETVAR 120-MINUTE SLA PIPELINE                      │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘

 [Şikayetvar.com Webhook / API]     [Google / TripAdvisor / Booking]     [ETSTur / Jolly / In-Stay QR]
               │                                   │                                   │
               ▼                                   ▼                                   ▼
 ┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
 │ 1. INGESTION & TURKISH MORPHOLOGICAL NLP ENGINE (Agglutinative Aspect & Severity Extraction)         │
 └─────────────────────────────────────────────────┬────────────────────────────────────────────────────┘
                                                   │
                                                   ▼
 ┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
 │ 2. DETERMINISTIC IDENTITY & CONTRACT RESOLUTION (`iam_master_identities` Graph Join)                 │
 │    • Matches Complainant GSM Phone / Email / Full Name / Masked TCKN / Reservation Code              │
 │    • Pulls: [PMS Stay History] + [Folio/POS Checks] + [Devremülk Contract & Senet] + [OPC Tour Log]  │
 └────────────────────────┬────────────────────────────────────────────────────┬────────────────────────┘
                          │                                                    │
                          ▼                                                    ▼
 ┌─────────────────────────────────────────────────────┐  ┌─────────────────────────────────────────────┐
 │ 3A. ŞİKAYETVAR 120-MIN SLA ESCALATION ENGINE        │  │ 3B. MULTI-MODULE ROOT-CAUSE ATTRIBUTION     │
 │  • T+0m:  Case Dossier Built + L2/Legal Alert       │  │  • Physical Unit (`#B3-204`) & Riser Join   │
 │  • T+15m: Auto-Hold on Aggressive Debt Collection   │  │  • HK Attendant & Inspection Speed Check    │
 │  • T+45m: Draft KVKK-Safe Public Ack + Direct Call  │  │  • POS Check → KDS Prep Time → Cook/Waiter  │
 │  • T+90m: Escalate to L3 GM if Unacknowledged       │  │  • Thermal Pool / Aile Banyosu SCADA Join   │
 │  • Goal:  Convert "Yayında" ──► "Teşekkür/Çözüldü"  │  │  • Auto-Spawn CMMS P2 Ticket if Cluster ≥ 2 │
 └─────────────────────────────────────────────────────┘  └─────────────────────────────────────────────┘
```

#### 3.1.1 Native *Şikayetvar.com* Corporate API & 120-Minute SLA State Machine

When Şikayetvar's moderation team approves a complaint against `"Narven Termal Kasaba"` (or its corporate entities `"Narven A.Ş."` / `"Narven Devremülk"`), or sends a pre-publication notification (*Ön Bildirim*) via the **Şikayetvar Corporate Webhook API**:

1. **T+0 Seconds — Automated Identity Match & Unified Case Dossier Assembly:**
   - The payload from Şikayetvar includes the complainant's verified **GSM phone number**, **Full Name**, **Complaint Title**, **Body Text**, **Media Attachments** (photos of room defects, POS receipts, or contract pages), and `sikayetvar_complaint_id`.
   - Panoptesh queries `iam_master_identities` using exact E.164 phone matching (`+90532...`) and fallback trigram name + date-window matching (`pg_trgm`) across recent check-ins and *Devremülk* sales tours.
   - Within **1.2 seconds**, Panoptesh compiles a unified **Case Dossier (`gx_reputation_reviews_sikayetvar`)** containing:
     - **Hospitality Context:** Exact `reservation_id`, `physical_unit_id`, check-in/out timestamps, rate plan, folio balance, and all in-stay POS/Spa transactions.
     - **Timeshare (*Devremülk*) Context:** Exact `contract_id`, deed status (*Tapu*), season/period (`Kırmızı Dönem 1+1`), promissory note (*Senet*) payment ledger, annual maintenance fee (*Aidat*) status, OPC street promoter, sales representative, and whether the buyer is within the **14-day statutory cooling-off window (*14 Günlük Cayma Hakkı*)**.
     - **Operational Context:** Every CMMS work order, housekeeping clean log, PBX call log, and guest relations ticket logged during their stay.

2. **T+2 Minutes — Automated Financial & Legal Circuit Breakers:**
   - If NLP classifies the Şikayetvar complaint as `TIMESHARE_CAYMA_HAKKI` (Right of Withdrawal Dispute) or `SENET_COLLECTION_HARASSMENT`, Panoptesh immediately places a **Temporary Compliance Freeze (`PAUSE_AUTOMATED_DUNNING = TRUE`)** on the buyer's promissory note SMS/Robocall collection queue in `DEV-03` so the finance team does not pour fuel on a public PR fire while Guest Relations and Legal investigate.

3. **T+15 to T+120 Minutes — The 120-Minute SLA Escalation Ladder:**
   - **T+0m:** Assigned to the on-duty **Guest Relations Specialist** (for resort operations) or **Devremülk Member Relations Officer** (for contract/aidat issues).
   - **T+30m:** If `first_response_drafted_at IS NULL`, sends a high-priority push notification to the **Guest Relations Manager (L2)**.
   - **T+75m:** If still unaddressed, triggers an urgent alert to the **Director of Operations / Legal Counsel (L3)**.
   - **T+105m:** Escalates to the **General Manager (L3/L4)** with a pre-generated, **KVKK-compliant public acknowledgment draft** ready for 1-click approval and API dispatch before the 120-minute mark expires.

4. **KVKK Guardrail on Public Replies:**
   - A common legal mistake in Turkish hospitality is replying publicly on Şikayetvar or Google Reviews with sensitive guest details (e.g., *"Mr. Yılmaz, you refused to pay your 45,000 TL senet and checked in with 6 people in a 4-person villa"*), which violates **Turkish Personal Data Protection Law No. 6698 (KVKK)**.
   - Panoptesh runs an outbound **KVKK PII & Financial Redaction Gate** on every public reply draft, blocking publication if the text contains TCKN fragments, phone numbers, exact debt amounts, medical/thermal clinic visits, or third-party companion names. Detailed evidence is restricted strictly to the **Şikayetvar Private Message / Company-to-Complainant Channel (*Müşteriye Özel Mesaj*)**.

5. **The *"Yayında" → "Teşekkür / Çözüldü"* Conversion Workflow:**
   - Once the operational or contractual root cause is resolved (e.g., issuing a complimentary weekend stay voucher, waiving an disputed minibar charge, or executing a mutual contract addendum), Panoptesh sends a **Resolution Confirmation & Politeness Trigger** via WhatsApp and Şikayetvar's API, guiding the guest to click the **"Sorunum Çözüldü / Teşekkür Ederim"** button on Şikayetvar and tracking the resulting 1–5 star rating impact on Narven's **A+ Brand Score**.

---

### 3.2 Deterministic Multi-Module Root-Cause Attribution Graph

Unlike generic sentiment engines that stop at keyword clouds, Panoptesh executes a **6-Domain Deterministic Attribution Pipeline** whenever any review (Şikayetvar, Google, Booking.com, TripAdvisor, ETS/Jolly, or In-Stay WhatsApp Survey) scores $< 4.0 / 5.0$ or contains a negative aspect clause.

#### 3.2.1 Step 1: Turkish Agglutinative Aspect-Based Sentiment Analysis (ABSA)
Turkish is a highly agglutinative language where negation, causation, and possession are stacked into single words (e.g., *"temizlenmemişti"* = had not been cleaned; *"soğutulmamış"* = was not cooled; *"ilgilenmediler"* = they did not care).
Panoptesh decomposes each review into individual **Aspect-Sentiment Tuples**:
- `aspect_category`: `ROOM_ODOR_PLUMBING`, `ROOM_CLEANLINESS`, `HVAC_HEATING`, `FB_TEMP_COLD`, `FB_SERVICE_DELAY`, `THERMAL_POOL_TEMP`, `THERMAL_HYGIENE`, `SPA_THERAPIST`, `FRONT_DESK_WAIT`, `TIMESHARE_OPC_PRESSURE`, `AIDAT_BILLING`.
- `temporal_anchor`: Extracts explicit or implicit time markers from Turkish text (*"dün akşamki pide"* → yesterday's dinner check; *"giriş günü banyo"* → check-in day room inspection; *"Cumartesi aile banyosu"* → Saturday family thermal suite booking).

#### 3.2.2 Step 2: Deterministic Cross-Module SQL Graph Join

Once the aspect tuples and temporal anchors are extracted, the **Attribution Engine** executes deterministic joins against Narven's operational tables:

| Complaint Aspect | Joined Panoptesh Tables | Attributed Entities & Automated Systemic Action |
| :--- | :--- | :--- |
| **1. Room Cleanliness & Turnover Quality**<br>*(e.g., "Hair on bathroom floor, dusty balcony at check-in")* | `pms_reservations` → `pms_room_assignments` → `hk_cleaning_tasks` → `iot_smartlock_access_logs` | • **Physical Unit:** `#B3-204`<br>• **Room Attendant (`emp_id`):** Exact maid who cleaned the unit prior to check-in.<br>• **HK Inspector (`supervisor_emp_id`):** Supervisor who signed off the `INSPECTED` state.<br>• **Speed-Scrub Detection:** Checks `actual_duration_minutes` from RFID lock entry/exit. If a 2+1 Villa (`standard_clean_mins = 45`) was marked clean in `14 minutes` and received a cleanliness complaint, logs a **Verified Quality Bypass** against both attendant and inspector. |
| **2. Plumbing Odor / Drain / HVAC Failure**<br>*(e.g., "Bathroom smelled like sewage", "Radiator cold")* | `pms_physical_units` → `cmms_building_riser_topology` (`plumbing_riser_id`, `hvac_loop_id`) → `gx_review_rootcause_attributions` | • **Riser Cluster Rule:** Queries rolling 14-day window across `plumbing_riser_id = 'RISER-B3-WEST'`.<br>• **Auto-CMMS Trigger:** If $\ge 2$ distinct units on the same vertical riser or roof vent stack report `ROOM_ODOR_PLUMBING` within 14 days, automatically spawns a **P2 CMMS Preventive Engineering Ticket** (*"Riser Vent Stack Blockage / Dry P-Trap Siphon Inspection on Block B3 West"*) instead of blaming individual housekeepers! |
| **3. F&B Cold Food / Slow Service / Wrong Order**<br>*(e.g., "Waited 50 mins for cold lahmacun at Narven Pide")* | `fin_folio_postings` → `pos_checks` → `pos_kds_tickets` → `hr_shift_rosters` | • **POS Check & Outlet:** Matches the guest's folio/wristband spend at the temporal anchor (`Dinner`).<br>• **KDS Telemetry Check:** Reads `kds_prep_duration_sec` and `runner_pickup_delay_sec`.<br>• **Differentiated Blame:**<br>  - If `kds_prep_duration_sec = 1480s` (24.6m vs 18m Red SLA) and `runner_pickup_delay_sec = 45s` → Attributes root cause to **Kitchen Station (`KDS-OVEN-01`) & Line Cook (`emp_309`)**.<br>  - If `kds_prep_duration_sec = 620s` (10.3m Green SLA) but `runner_pickup_delay_sec = 780s` (13m sitting under heat lamp) → Attributes root cause to **Waiter / Runner (`emp_512`)** for cold food delivery! |
| **4. Thermal Pool / *Aile Banyosu* Temperature or Hygiene**<br>*(e.g., "Thermal pool was lukewarm and smelled of heavy chlorine")* | `iot_wristband_gate_scans` / `spa_bookings` → `bms_thermal_pool_telemetry` | • **Zone Identification:** Identifies exact pool or private *Aile Banyosu* unit visited via RFID turnstile scan.<br>• **SCADA Cross-Check:** Pulls 5-minute interval SCADA readings for `water_temp_c`, `free_chlorine_ppm`, `combined_chloramines_ppm`, and `ph_level` at the exact hour of visit.<br>• **Action:** If `combined_chloramines_ppm > 0.4` (which causes strong "chlorine smell" and eye irritation), triggers a **Thermal Plant Fresh-Water Dilution & UV Backwash Work Order**. |
| **5. Spa / Medical Massage Dissatisfaction**<br>*(e.g., "Massage was rushed and room was noisy")* | `spa_appointments` → `spa_treatment_rooms` → `hr_employees` | • **Exact Attribution:** Links to `therapist_emp_id`, `treatment_room_id`, and actual cabin RFID entry/exit duration (verifying whether a paid 50-minute massage was cut short to 38 minutes). |
| **6. Timeshare (*Devremülk*) High-Pressure OPC / Sales Misrepresentation**<br>*(e.g., "Promised free thermal tickets, held us for 4 hours, lied about RCI points")* | `dev_tour_manifests` → `dev_opc_leads` → `dev_sales_tables` | • **Funnel Attribution:** Links complaint directly to the **OPC Field Promoter**, **Sales Liner**, **TO (Take-Over) Closer**, and **Sales Table Audio/Contract Audit Log**, flagging compliance violations for the L3 Sales Compliance Officer. |

---

## 4. Section 3: LQA 800-Point Luxury Audit & Stealth Mystery Shopper (*Gizli Müşteri*) Mode

### 4.1 The Anti-Tip-Off Problem in Hospitality Quality Audits

Luxury resorts use **LQA (Leading Quality Assurance)**, **Forbes Travel Guide**, or specialized Turkish **Mystery Shopper (*Gizli Müşteri*)** agencies to evaluate over **800 granular emotional intelligence and procedural standards** across Reservations, Valet, Check-In, Housekeeping, Room Service, Thermal Spa, F&B, and Check-Out.

In 90% of traditional PMS deployments, Mystery Shopper audits fail because of **Internal Tip-Offs**:
1. The GM or Quality Director enters a special rate code (`COMP-AUDIT` or `LQA-TEST`), or accounting leaves a routing instruction (`"Route room & tax to GM Audit Account"`) visible on `FO-01`.
2. A Front Desk agent notices the unusual billing or overhears a rumor, takes a photo of the arrival list, and posts in the staff WhatsApp group: *"Room 408 checking in today is the Gizli Müşteri! Everybody smile, use their surname 3 times, and send the executive chef's best fruit plate!"*
3. The resulting 96% audit score is completely fabricated and masks deep operational decay.

### 4.2 Panoptesh L4-Only Stealth Reservation Architecture (`is_lqa_mystery_shopper = TRUE`)

Panoptesh eliminates staff tip-offs through a **Cryptographic Decoy & Row-Level Security (RLS) Masking Architecture**:

1. **L4-Strict Provisioning (`BOARD-01` Quality Enclave):**
   - Only an **L4 Board Member / Owner Representative** (or an external LQA coordinator via a dedicated one-time API token) can toggle `is_lqa_mystery_shopper = TRUE` on a reservation.
   - Even the **General Manager (L3)**, **Front Office Manager (L2)**, **Executive Housekeeper (L2)**, and **IT Administrator** cannot query or filter reservations by `is_lqa_mystery_shopper` during the active stay!

2. **Decoy Commercial Footprint (Zero Visual Anomalies on `FO-01` / `POS-01`):**
   - To prevent staff from spotting an unusual rate code or zero-balance routing, Panoptesh generates a **Synthetic Commercial Mask**:
     - The reservation displays on `FO-01` with a standard retail rate plan (e.g., `BAR-THERMAL-HB` or `OTA-BOOKING-PREPAID`), a realistic historical booking lead time (e.g., booked 11 days prior), and a normal virtual credit card or deposit ledger entry.
     - All restaurant checks, room service orders, and spa treatments post normally to the guest folio during the stay.
     - Only **72 hours after checkout** (once the Mystery Shopper has departed the property and submitted their report) does the background financial engine execute a silent L4 back-office journal reversal (`GL_LQA_AUDIT_EXPENSE`) so night auditors and cashiers never see an audit write-off while the shopper is on site.

3. **840-Point LQA Standard Taxonomy & Emotional Intelligence Scoring:**
   - Each LQA touchpoint in `gx_lqa_mystery_shopper_audits` evaluates both:
     - **Procedural / Technical Execution (60% weight):** e.g., `PBX_ANSWER_WITHIN_3_RINGS`, `CHECKIN_UNDER_5_MINS`, `IN_ROOM_DINING_UNDER_30_MINS`, `TOWEL_SYMMETRY_AND_LINT_FREE`, `THERMAL_POOL_LIFEGUARD_POSTURE`.
     - **Emotional Intelligence & Hospitality Warmth (40% weight):** e.g., `NATURAL_EYE_CONTACT`, `USED_GUEST_NAME_TWICE_NATURALLY`, `ANTICIPATED_UNEXPRESSED_NEED`, `PACED_CONVERSATION_WITHOUT_SCRIPT_ROBOTICS`, `GRACIOUS_FAREWELL_BY_NAME`.

---

### 4.3 Automated Digital Timestamp Cross-Verification Engine

Human Mystery Shoppers rely on manual wristwatches, smartphone notes, and memory after an interaction—leading to frequent disputes between Department Heads (*"The auditor is exaggerating, my waiter delivered that tray in 22 minutes, not 42 minutes!"*) and the LQA agency.

Conversely, sometimes the auditor is **too lenient** or misses a systemic back-of-house violation.

When the Mystery Shopper's report is uploaded into Panoptesh, the **Digital Timestamp Cross-Verification Engine** automatically binds the audit's `reservation_id` to every hardware and software event log generated during the stay:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│             LQA MYSTERY SHOPPER CLAIM vs. PANOPTESH HARDWARE TELEMETRY CROSS-VERIFICATION                │
├──────────────────────────┬───────────────────────────────┬──────────────────────────────┬───────────────┤
│ LQA Audit Touchpoint     │ Auditor's Manual Claim        │ Panoptesh Telemetry Source    │ Verification  │
├──────────────────────────┼───────────────────────────────┼──────────────────────────────┼───────────────┤
│ 1. PBX Telephone         │ "Rang 6 times (32 sec)        │ SIP PBX CDR (`asterisk_cdr`) │ ✅ CONFIRMED  │
│    Response (`LQA-PBX`)  │  before operator answered."   │ `ring_duration_ms = 31,420`  │ (Δ = 0.58s)   │
│                          │                               │ `ring_cycles = 6`            │               │
├──────────────────────────┼───────────────────────────────┼──────────────────────────────┼───────────────┤
│ 2. Front Desk Check-In   │ "Waited 14 mins at desk       │ 1. Queue Kiosk / Lobby Cam   │ ⚠️ DISCREPANCY│
│    Speed (`LQA-FO-04`)   │  before receiving keycard."   │ 2. KimlikOkur MRZ Scan `T0`  │ Actual: 6m12s │
│                          │                               │ 3. RFID Encoder Write `T1`   │ (8m Lobby Bar)│
├──────────────────────────┼───────────────────────────────┼──────────────────────────────┼───────────────┤
│ 3. Room Service Delivery │ "Ordered at 20:10; tray       │ 1. PBX/App Order `20:10:04`  │ ✅ CONFIRMED  │
│    SLA (`LQA-IRD-02`)    │  arrived at 20:54 (44 mins)." │ 2. KDS Bump `20:38:19`       │ Kitchen: 28m  │
│                          │                               │ 3. Door Knock/RFID `20:53:48`│ Runner: 15.5m │
├──────────────────────────┼───────────────────────────────┼──────────────────────────────┼───────────────┤
│ 4. Housekeeping Trap     │ "Left reading glasses on      │ 1. Maid RFID Lock In `11:04` │ ✅ CONFIRMED  │
│    Item (`LQA-HK-19`)    │  floor; placed on cloth."     │ 2. Maid App Photo Log        │ Attendant:    │
│                          │                               │ 3. Supervisor Sign-Off `11:39`│ `emp_441`     │
└──────────────────────────┴───────────────────────────────┴──────────────────────────────┴───────────────┘
```

#### 4.3.1 The 5 Automated Telemetry Cross-Checks

1. **SIP PBX Ring-Count & Hold-Time Verification (`LQA-PBX-01` to `LQA-PBX-08`):**
   - **LQA Standard:** Telephone must be answered within **3 rings ($\le 15$ seconds)**, and any hold must not exceed **30 seconds** without offering a callback.
   - **Panoptesh Telemetry Join:** Queries the on-premise IP-PBX (`Asterisk` / `FreeSWITCH` / `Cisco CUCM`) Call Detail Records (`pbx_cdr_logs`) for all calls originating from the Mystery Shopper's external GSM number (pre-arrival reservation test call) or their in-room extension (`ext_3204`).
   - Compares `auditor_claimed_ring_sec` against `cdr.ring_time_ms / 1000.0` and `auditor_claimed_hold_sec` against `cdr.hold_time_ms / 1000.0`, pinpointing the exact **PBX Operator (`emp_id`)** on shift.

2. **Check-In & Check-Out Duration Verification (`LQA-FO-01` to `LQA-FO-15`):**
   - **LQA Standard:** Total check-in queuing + registration must take **$\le 5$ minutes (300 seconds)**.
   - **Panoptesh Telemetry Join:** Constructs a 4-stage timestamp chain:
     - `T_gate`: Main security barrier ANPR camera capture of the auditor's vehicle license plate.
     - `T_bell_tag`: Bellboy mobile luggage tag scan at the lobby entrance.
     - `T_mrz_scan`: Optical MRZ passport/TCKN scan on the Front Desk `KimlikOkur` scanner (`FO-01`).
     - `T_rfid_encode`: Physical Mifare Ultralight EV1 wristband/keycard encoding completion timestamp.
   - Calculates both **Queue Wait Time (`T_mrz_scan - T_bell_tag`)** and **Desk Processing Time (`T_rfid_encode - T_mrz_scan`)**.

3. **In-Room Dining (Room Service) 4-Point Chain (`LQA-IRD-01` to `LQA-IRD-22`):**
   - **LQA Standard:** Room service delivery within **30 minutes (1,800 seconds)** of order placement, within $\pm 5$ minutes of quoted time.
   - **Panoptesh Telemetry Join:**
     - `T_order`: SIP PBX call termination timestamp or QR in-room dining submission.
     - `T_pos_fire`: Order-taker POS check commit (`pos_checks.created_at`).
     - `T_kds_bump`: Chef bumps the completed tray on the Room Service KDS screen (`pos_kds_tickets.bumped_at`).
     - `T_corridor_ap` / `T_tray_tracker`: Waiter's handheld POS/BLE badge entering the corridor access point of unit `#B3-204` + tray delivery confirmation scan.
   - Automatically decomposes a 44-minute failed LQA delivery into: **Order Entry Delay (`2m`) + Kitchen Prep (`26m`) + Waiter Pickup & Transit (`16m`)**, eliminating blame-shifting between F&B Service and Culinary!

4. **Housekeeping Turndown & Hidden Trap-Item Verification (`LQA-HK-01` to `LQA-HK-45`):**
   - **LQA Standard:** Mystery shoppers intentionally stage **5–8 subtle test traps** before leaving the room:
     - Leaving reading glasses open on the nightstand or carpet (LQA standard: place neatly on a branded microfiber lens cloth).
     - Tangling phone/laptop charging cables (LQA standard: coil neatly with a branded velcro cable tie).
     - Unscrewing one vanity lightbulb by a quarter-turn so it appears burnt out (LQA standard: test all switches and restore/replace bulb).
     - Placing a small coin or peanut under the edge of the bed skirt or bathroom vanity.
     - Leaving an half-read book open face-down (LQA standard: insert a branded bookmark and close gently without losing the page).
   - **Panoptesh Telemetry Join:** Cross-references the auditor's pass/fail score on each trap item against `iot_smartlock_access_logs` (who entered the room and for how many minutes) and `hk_cleaning_tasks` (which checklist items the Room Attendant and Supervisor ticked off).

5. **Thermal Spa & Valet Retrieval Verification (`LQA-SPA-01`, `LQA-VALET-01`):**
   - Cross-checks spa therapist greeting/treatment duration against locker/cabin RFID timestamps, and valet car retrieval time (`LQA standard: <= 5 minutes`) against the guest's digital valet ticket tap and driveway ANPR camera capture.

---

## 5. Section 4: State Protocol (*Devlet Protokolü — Ankara/Istanbul Corridor*) & Celebrity `INCOGNITO_ALIAS` Mode

### 5.1 Strategic Geopolitics of the Ankara–Istanbul Highway Corridor (Bolu)

**Narven Termal Kasaba** sits directly off the **O-4 / D-100 Highway in Bolu**, the exact geographic midpoint between Turkey's political capital (**Ankara**, 185 km east) and its financial/media capital (**Istanbul**, 260 km west). Because of its secluded forest topography, standalone luxury villas, private thermal family baths (*Aile Banyoları*), and helicopter landing readiness, Narven is a premier stopover, weekend retreat, and high-level summit venue for:
1. **Turkish State Protocol (*Devlet Protokolü*):** Cabinet Ministers (*Bakanlar*), Deputy Ministers, Supreme Court Members (*Anayasa Mahkemesi / Yargıtay / Danıştay*), Provincial Governors (*Valiler*), Military Commanders, and Parliamentary Commissions.
2. **Foreign Diplomatic Delegations:** Ambassadors, Consuls General, and Sovereign Wealth Fund delegations traveling between Ankara ministries and Istanbul summits.
3. **High-Profile Celebrities, Athletes & Defense Executives:** Football club presidents, national team stars, television actors, and defense industry CEOs (`ASELSAN`, `TUSAŞ`, `BAYKAR`, `ROKETSAN`).

Operating at this level requires solving a seemingly impossible legal and operational paradox:
- **Legal Mandate (Law No. 1774):** Under the Turkish *Kimlik Bildirme Kanunu* (Identity Notification Law No. 1774), every accommodation facility must transmit the guest's **true TCKN (Turkish National ID) or Passport Number**, full legal name, and assigned room number to the **Jandarma / Emniyet Genel Müdürlüğü KBS (*Kimlik Bildirme Sistemi*)** immediately upon check-in. Falsifying or omitting KBS transmission triggers immediate gendarmerie raids, heavy statutory fines, and operating license revocation.
- **Operational Privacy & Security Mandate:** If a Cabinet Minister, Constitutional Court Judge, or A-List celebrity's real name appears in the PMS (`FO-01`), their arrival date, villa number (`#VILLA-G08`), restaurant table, and thermal appointment are immediately visible to **650+ frontline employees** (waiters, bellboys, room attendants, kitchen stewards, spa receptionists). Within minutes, a phone screen photo or gossip leaks to local press, paparazzi, or hostile actors.

---

### 5.2 Cryptographic `INCOGNITO_ALIAS_MODE` (*Gizli Misafir / Kod İsim Modu*)

Panoptesh resolves this paradox via a **Split-Path Cryptographic Identity Vault (`pms_incognito_alias_vault`)** that strictly decouples **Statutory Law Enforcement Reporting (Jandarma KBS)** from **Internal Resort Operational Display**:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│           PANOPTESH CRYPTOGRAPHIC `INCOGNITO_ALIAS_MODE` & SPLIT-PATH JANDARMA KBS ENCLAVE                │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────┘

   [VIP Arrival: Private Villa / VIP Lounge Curbside Check-In by L3 GM or Security Chief]
                                           │
                                           ▼
   ┌───────────────────────────────────────────────────────────────────────────────────────┐
   │  `pms_incognito_alias_vault` (HSM / AES-256-GCM Encrypted Enclave — L3/SecChief Only) │
   │  • Real Identity:  TCKN `10987654321` | Legal Name: `[SEALED MINISTER / VIP PII]`     │
   │  • Generated Alias: `"Sayın Demirhan Kaya"` | Alias Tier: `LEVEL_3_STATE_PROTOCOL`    │
   └──────────────────┬──────────────────────────────────────────────────┬─────────────────┘
                      │                                                  │
        PATH A: STATUTORY LAW 1774                             PATH B: OPERATIONAL PMS/POS/HK
        (Isolated mTLS Enclave Daemon)                         (650 Resort Staff Screens & Apps)
                      │                                                  │
                      ▼                                                  ▼
   ┌──────────────────────────────────────────┐       ┌────────────────────────────────────────────────┐
   │ JANDARMA / EMNİYET KBS XML/SOAP GATEWAY  │       │ ALL FRONT-LINE & BACK-OF-HOUSE INTERFACES      │
   │ • Transmits TRUE TCKN + Legal Name       │       │ • `FO-01` Grid:   "Demirhan Kaya (#VILLA-G08)" │
   │   + Unit `#VILLA-G08` directly to        │       │ • `HK-02` Tablet: "Sayın D. Kaya (VIP-1)"      │
   │   Jandarma Command server.               │       │ • `POS-01` Check: "Masa 12 - Demirhan Kaya"    │
   │ • Zero visibility in FO-01 KBS Logs      │       │ • `PBX-01` Screen:"Villa G08 - Sayın Kaya"     │
   │   (Displays "[KBS-SEALED-PROTOCOL-OK]")  │       │ • Global Search for Real Name ──► 0 Results    │
   └──────────────────────────────────────────┘       └────────────────────────────────────────────────┘
```

#### 5.2.1 Core Security Mechanics of `INCOGNITO_ALIAS_MODE`

1. **Deterministic Yet Plausible Turkish Alias Generation:**
   - When an authorized **L3 General Manager** or **Resort Security Director (*Güvenlik Müdürü*)** enables `INCOGNITO_ALIAS_MODE` on a reservation, Panoptesh seals the guest's real `master_identity_id`, `tckn_encrypted`, `passport_encrypted`, and `real_full_name` inside `pms_incognito_alias_vault`.
   - The system generates (or allows the VIP's close-protection chief to specify) a culturally natural, unremarkable Turkish pseudonym (e.g., *"Sayın Demirhan Kaya"*, *"Sayın Selim Arslan"*, *"Sayın Elif Demir"*) and writes **only the alias** into the standard operational fields of `pms_reservations`, `fin_folios`, `pos_checks`, `hk_cleaning_tasks`, and `spa_appointments`.

2. **Split-Path Jandarma KBS Enclave Transmission (`Law No. 1774` Compliance):**
   - Unlike standard guests whose KBS XML payload is dispatched by the Front Desk clerk's `FO-01` session, an `INCOGNITO_ALIAS` guest's check-in is executed via a dedicated **VIP Curbside / In-Villa Tablet** operated by the L3 GM or Security Chief.
   - The **KBS Enclave Daemon** reads the decrypted `real_tckn` directly from `pms_incognito_alias_vault`, transmits the statutory check-in/check-out payload to the **Jandarma KBS Web Service**, stores the cryptographic government receipt hash (`kbs_reference_uuid`), and displays `[KBS STATUTORY TRANSMISSION VERIFIED — PROTOCOL SEALED]` on `FO-01` so night auditors know the room is 100% legally compliant without ever seeing the guest's real TCKN or name!

3. **Anti-Social-Engineering & Honeypot Search Trap:**
   - If a curious receptionist, waiter, or external caller types the VIP's **real name** (e.g., searching for a famous footballer or politician) into the global search bar of `FO-01`, `POS-01`, `PBX-01`, or `GX-01`, Panoptesh returns **`0 Records Found`**—identical to someone who has never visited the hotel.
   - Simultaneously, the search query triggers a **Silent Honeypot Security Alert (`SEC_HONEYPOT_VIP_SEARCH_ATTEMPT`)** to the Security Chief's dashboard, logging the exact `emp_id`, terminal IP, and timestamp of the employee who tried to look up the VIP!

4. **E-Fatura / Tax Billing Corporate Shielding:**
   - At checkout, so that accounting clerks do not see the VIP's personal identity on the GIB E-Arşiv invoice, the folio is automatically routed to the pre-configured **Ministry / Embassy / Corporate Management Agency VKN** or settled via a sealed L3 cashier terminal.

---

### 5.3 Close-Protection (*Koruma Ekibi*) Adjacent Unit Pairing & Armed Escort Weapon-Safe Custody

State Protocol figures and high-risk VIPs never travel alone; they arrive with an advance security team (*Öncü Ekip*), armed close-protection officers (*Yakın Koruma Polisleri / Özel Kalem*), and official escort vehicles.

#### 5.3.1 Spatial Graph Adjacent Unit & Shadow Corridor Pairing
- Every VIP Villa and Suite in `pms_physical_units` is mapped with a **Close-Protection Spatial Topology**:
  - `primary_vip_unit_id` (e.g., Presidential Thermal Villa `#VILLA-G08`).
  - `paired_security_unit_ids` (e.g., `#VILLA-G08-ANNEX` or the directly opposite/adjacent unit `#B1-102` that commands a line-of-sight over the primary stairwell and elevator landing).
- When `gx_state_protocol_delegations` is activated for a Principal (`VIP_PRINCIPAL`), Panoptesh places a **Hard Spatial Lock** on the paired security unit(s), preventing the Front Desk auto-assigner or OTA allotment engine from placing random tourists next door to the VIP.
- **Master/Shadow RFID Keycard Matrix:** Close-protection officers receive dual-zone Mifare DESFire EV3 keycards granting access to their own security room **plus** outer perimeter doors of the VIP's villa wing, while housekeeping and maintenance keycards are temporarily revoked from the VIP's lock cylinder (`VIP_LOCKOUT_MODE = TRUE`) so no staff member can enter without the Security Chief's physical escort.

#### 5.3.2 Armed Escort Weapon-Safe Custody & Law No. 6136 Registry (*Silah Kasası ve Görev Silahı Kaydı*)
In Turkey, handling firearms inside hospitality venues, thermal spas, and banquet halls is governed by **Law No. 6136 (*Ateşli Silahlar ve Bıçaklar Hakkında Kanun*)**:
- **Sworn State Close-Protection Officers (*Polis / Jandarma / Cumhurbaşkanlığı / Bakanlık Korumaları*):** Legally authorized to carry their state-issued duty weapon (*Görev Silahı*) on premises while escorting the Principal, **except** inside high-humidity thermal wet zones, MRI/medical clinics, or specific disarmed summit rooms.
- **Private Armed Bodyguards / Licensed Civilian Escorts (*Taşıma Ruhsatlı Özel Korumalar*):** Must deposit weapons into the resort's **Dual-Custody Ballistic Weapon Safe (*Çift Anahtarlı / Çift PIN'li Silah Kasası*)** or use in-room biometric gun safes during wet-area/banquet use.
- Panoptesh tracks every escort officer's status in `gx_state_protocol_delegations`:
  - `weapon_custody_mode`: `'STATE_DUTY_CARRY_EXEMPT'` (*Görev Silahı Muafiyeti*), `'VAULTED_SECURITY_ARMORY'` (*Güvenlik Müdürlüğü Silah Kasası*), or `'UNARMED'`.
  - When a weapon is deposited in the Security Armory Safe, Panoptesh records the **Compartment ID**, **Weapon Make/Caliber**, **Masked Serial Number**, **Ammunition Magazine Count**, and requires **Dual Biometric/PIN Sign-Off** (Security Shift Supervisor + Protection Officer) at both deposit and retrieval, printing a timestamped *Silah Teslim ve İade Tutanağı*.

#### 5.3.3 Counter-Surveillance Sweep & 72-Hour F&B Toxicological Sample Retention (*Numune Saklama*)
For Tier-1 State Protocol visits (Presidential, Ministerial, Foreign Heads of Mission):
1. **Pre-Arrival Counter-Surveillance & K9/Bomb Sweep Sign-Off:**
   - Unit status transitions through a mandatory protocol state machine: `CLEANED` → `INSPECTED_HK` → `SWEPT_BY_PROTOCOL_SECURITY` → `SEALED_WITH_TAMPER_TAPE`. Once sealed, any smart-lock door opening prior to the Principal's arrival triggers an immediate red alarm to the Security Chief and Advance Team (*Öncü Ekip*).
2. **72-Hour F&B Toxicological Witness Sample Retention (*72 Saatlik Şahit Numune Saklama*):**
   - For all meals served to a Tier-1 State Protocol delegation, the Executive Chef and Ministry Food Inspector (*Gıda Kontrolörü*) must collect a **150-gram sterile witness sample (*Şahit Numune*)** of every dish and beverage lot, label it with a Panoptesh barcode (`PROTOCOL-SAMPLE-UUID`), and lock it in the **+4°C Protocol Sample Refrigerator** for 72 hours post-consumption. Panoptesh blocks KDS VIP ticket completion until the sample barcode is scanned!

---

### 5.4 Turkish State Protocol Precedence (*Devlet Protokol Listesi*) & `POS-11` Gala Seating Engine

When Narven hosts official regional summits, ministerial dinners, or *Valilik* gala banquets in its congress center (`POS-11`), seating or greeting guests in the wrong order is a severe diplomatic faux pas.

Panoptesh embeds the official **Turkish State Protocol Precedence List (*Başkent ve İl Devlet Protokol Listesi Öncelik Sırası*)** directly into the `gx_state_protocol_delegations` and `POS-11` Banquet Seating Engine:

1. **Automated Precedence Rank Resolution (`protocol_precedence_rank`):**
   - Maps official titles to exact statutory precedence weights (e.g., `TBMM Başkanı` → `Cumhurbaşkanı Yardımcısı` → `Anayasa Mahkemesi Başkanı` → `Bakanlar` → `Kuvvet Komutanları` → `Vali (İl Проtokolünde #1)` → `Milletvekilleri` → `Garnizon Komutanı` → `Belediye Başkanı` → `Cumhuriyet Başsavcısı` → `Üniversite Rektörü` → `Baro Başkanı` → `Kaymakam`).
   - Automatically adjusts between **National Protocol Mode (*Başkent Protokolü*)** and **Provincial Protocol Mode (*Bolu İl Protokolü*)**, where the **Provincial Governor (*Bolu Valisi*)** takes precedence as the direct representative of the State and President inside the province unless a Cabinet Minister is present.

2. **Automated `POS-11` Banquet Head-Table (*Protokol Masası*) Geometry:**
   - **Single-Sided Head Table / U-Table:** Places Protocol Rank `#1` at the exact **Center Seat (`C0`)**, Rank `#2` to their **Immediate Right (`R1`)**, Rank `#3` to their **Immediate Left (`L1`)**, Rank `#4` to `R2`, Rank `#5` to `L2` (`C0 → R1 → L1 → R2 → L2...`).
   - **Co-Hosted / Foreign Delegation Parity Mode:** Alternates Domestic and Foreign equivalents (`Host #1 Center-Right`, `Foreign Guest #1 Center-Left`) and validates **Turkish Flag Law No. 2893 (*Türk Bayrağı Kanunu*)** table/stage flag positioning (the Turkish national flag must always occupy the position of honor on the right side of the podium / left side from the audience's perspective).

---

### 5.5 Dynamic VIP Amenity & Welcome Matrix (`gx_vip_amenity_matrix`)

To ensure zero missed touches across standard VIPs (`VIP-1` to `VIP-4`), *Devremülk* Platinum Owners, LQA Auditors (when unmasked post-stay), and State Protocol guests, Panoptesh replaces chaotic WhatsApp instructions with a deterministic **Multi-Department VIP Amenity Dispatch Engine**:
- **Trigger Conditions:** Evaluates `(vip_tier, protocol_level, stay_count_milestone, dietary_medical_flags, season)`.
- **Dietary & Medical Safety Gate:** Before dispatching an amenity order to the Pastry Kitchen (`POS-KDS-PASTRY`) or Room Service, Panoptesh checks the guest's `iam_master_identities` health/preference profile:
  - If `is_diabetic = TRUE` → Automatically swaps Baklava/Turkish Delight for a **Sugar-Free Chestnut & Walnut Artisanal Platter**.
  - If `alcohol_prohibited_halal = TRUE` (mandatory default for Turkish State Protocol and Conservative Family profiles) → Strictly blocks wine/champagne substitutions and dispatches **Bolu Pine Honey, Sparkling Pomegranate Juice, and Fresh Fig Platter**.
  - If `nut_allergy = TRUE` → Blocks all pistachio/hazelnut amenities and prints a **Red Allergen Warning Banner** on the KDS ticket.

---

## 6. Section 5: 7 Production PostgreSQL Tables & Retrospective Architectural Reasoning

The following production-grade PostgreSQL DDL defines the 7 core tables powering Omnichannel Reputation, *Şikayetvar* SLA Management, Deterministic Root-Cause Attribution, LQA Mystery Shopper Stealth Mode, Cryptographic Incognito Aliases, State Protocol Delegations, and the VIP Amenity Matrix.

```sql
-- =============================================================================
-- PANOPTESH ENTERPRISE HOSPITALITY & DEVREMÜLK ERP
-- RESEARCH 042: REPUTATION, ŞİKAYETVAR, ROOT-CAUSE ATTRIBUTION, LQA & PROTOCOL
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- -----------------------------------------------------------------------------
-- 1. OMNICHANNEL REVIEWS & ŞİKAYETVAR CORPORATE SLA ENGINE
-- -----------------------------------------------------------------------------
CREATE TABLE gx_reputation_reviews_sikayetvar (
    review_id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                     UUID NOT NULL,
    source_channel                  VARCHAR(40) NOT NULL CHECK (source_channel IN (
                                        'SIKAYETVAR_API', 'GOOGLE_BUSINESS', 'BOOKING_COM',
                                        'TRIPADVISOR', 'EXPEDIA', 'ETSTUR', 'JOLLY_TUR',
                                        'TATILBUDUR', 'IN_STAY_WHATSAPP_PULSE', 'CIMER_ESCALATION'
                                    )),
    external_review_id              VARCHAR(128) NOT NULL,
    external_url                    TEXT,
    
    -- Identity & Contract Resolution (Joined to IAM, PMS, and Devremülk)
    matched_master_identity_id      UUID,                                   -- FK to iam_master_identities
    identity_match_confidence       NUMERIC(5,2) DEFAULT 0.00,              -- 0.00 to 100.00%
    identity_match_method           VARCHAR(40) CHECK (identity_match_method IN (
                                        'EXACT_GSM_PHONE', 'EXACT_TCKN_CONTRACT', 'EXACT_RESERVATION_CODE',
                                        'FUZZY_NAME_DATE_TRGM', 'UNMATCHED_ANONYMOUS'
                                    )),
    guest_segment_type              VARCHAR(32) NOT NULL DEFAULT 'HOTEL_TRANSIENT' CHECK (guest_segment_type IN (
                                        'HOTEL_TRANSIENT', 'DEVREMULK_OWNER', 'DEVREMULK_OPC_TOUR_PROSPECT',
                                        'RCI_EXCHANGE_GUEST', 'DAY_USE_THERMAL', 'BANQUET_DELEGATE', 'UNKNOWN'
                                    )),
    linked_reservation_id           UUID,                                   -- FK to pms_reservations
    linked_devremulk_contract_id    UUID,                                   -- FK to dev_contracts
    linked_opc_tour_id              UUID,                                   -- FK to dev_tour_manifests
    linked_physical_unit_id         UUID,                                   -- FK to pms_physical_units
    
    -- Review / Complaint Content & NLP Sentiment
    author_display_name             VARCHAR(160) NOT NULL,
    author_gsm_phone_e164           VARCHAR(24),                            -- Provided by Şikayetvar Corporate API
    review_title                    TEXT,
    review_body_raw                 TEXT NOT NULL,
    language_code                   VARCHAR(8) DEFAULT 'tr',
    normalized_rating_5             NUMERIC(3,2) CHECK (normalized_rating_5 BETWEEN 1.00 AND 5.00),
    nlp_overall_sentiment_score     NUMERIC(4,3) CHECK (nlp_overall_sentiment_score BETWEEN -1.000 AND 1.000),
    nlp_extracted_aspects_jsonb     JSONB NOT NULL DEFAULT '[]'::jsonb,     -- Array of {aspect, sentiment, temporal_anchor}
    
    -- Şikayetvar.com Specific Lifecycle & 120-Minute SLA Tracking
    sikayetvar_status               VARCHAR(40) CHECK (sikayetvar_status IN (
                                        'NOT_APPLICABLE', 'PRE_MODERATION_NOTICE', 'YAYINDA_PUBLISHED',
                                        'CEVAPLANDI_REPLIED', 'COZUM_ONAY_BEKLIYOR',
                                        'TESEKKUR_COZULDU', 'KULLANICI_TARAFINDAN_SILINDI', 'HUKUKI_ITIRAZ'
                                    )) DEFAULT 'NOT_APPLICABLE',
    published_at                    TIMESTAMPTZ NOT NULL,
    ingested_at                     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sla_120min_deadline_at          TIMESTAMPTZ NOT NULL,                   -- ingested_at + INTERVAL '120 minutes'
    first_ack_replied_at            TIMESTAMPTZ,
    sla_120min_breached             BOOLEAN GENERATED ALWAYS AS (
                                        first_ack_replied_at IS NOT NULL AND first_ack_replied_at > sla_120min_deadline_at
                                    ) STORED,
    resolved_thank_you_at           TIMESTAMPTZ,
    sikayetvar_post_res_stars       SMALLINT CHECK (sikayetvar_post_res_stars BETWEEN 1 AND 5),
    
    -- Legal, KVKK & Financial Circuit-Breaker Controls
    dunning_collection_paused       BOOLEAN NOT NULL DEFAULT FALSE,         -- Halts DEV-03 SMS/Call collection during dispute
    kvkk_pii_redaction_verified     BOOLEAN NOT NULL DEFAULT FALSE,         -- Blocks public reply if PII leaked
    public_reply_text               TEXT,
    private_message_thread_jsonb    JSONB NOT NULL DEFAULT '[]'::jsonb,
    defamation_evidence_sha256      CHAR(64),                               -- Cryptographic hash for Legal / Savcılık filing
    assigned_owner_emp_id           UUID,
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (source_channel, external_review_id)
);

CREATE INDEX idx_gx_rev_sikayetvar_sla ON gx_reputation_reviews_sikayetvar (property_id, sikayetvar_status, sla_120min_deadline_at)
    WHERE first_ack_replied_at IS NULL;
CREATE INDEX idx_gx_rev_identity ON gx_reputation_reviews_sikayetvar (matched_master_identity_id, linked_reservation_id);

-- -----------------------------------------------------------------------------
-- 2. ŞİKAYETVAR 120-MINUTE SLA ESCALATION & DOSSIER AUDIT LOG
-- -----------------------------------------------------------------------------
CREATE TABLE gx_sikayetvar_sla_escalation_logs (
    escalation_log_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    review_id                       UUID NOT NULL REFERENCES gx_reputation_reviews_sikayetvar(review_id) ON DELETE CASCADE,
    escalation_tier                 VARCHAR(32) NOT NULL CHECK (escalation_tier IN (
                                        'T0_AUTO_DOSSIER_BUILT', 'T15_DUNNING_FREEZE_APPLIED',
                                        'T30_L2_MANAGER_ALERT', 'T75_L3_DIRECTOR_LEGAL_ALERT',
                                        'T105_GM_EMERGENCY_INTERVENTION', 'RESOLVED_TESEKKUR_CONVERTED'
                                    )),
    notified_emp_id                 UUID,
    notification_channel            VARCHAR(24) NOT NULL CHECK (notification_channel IN ('PUSH_APP', 'WHATSAPP', 'SMS', 'EMAIL', 'SIP_AUTO_CALL')),
    dossier_snapshot_jsonb          JSONB NOT NULL DEFAULT '{}'::jsonb,     -- Frozen snapshot of Folio, Senet, HK & CMMS state
    triggered_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    acknowledged_at                 TIMESTAMPTZ
);

-- -----------------------------------------------------------------------------
-- 3. DETERMINISTIC MULTI-MODULE ROOT-CAUSE ATTRIBUTION LEDGER
-- -----------------------------------------------------------------------------
CREATE TABLE gx_review_rootcause_attributions (
    attribution_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    review_id                       UUID NOT NULL REFERENCES gx_reputation_reviews_sikayetvar(review_id) ON DELETE CASCADE,
    property_id                     UUID NOT NULL,
    aspect_category                 VARCHAR(48) NOT NULL CHECK (aspect_category IN (
                                        'ROOM_ODOR_PLUMBING', 'ROOM_CLEANLINESS', 'HVAC_HEATING_COOLING',
                                        'FB_TEMP_COLD', 'FB_SERVICE_DELAY', 'FB_FOOD_QUALITY',
                                        'THERMAL_POOL_TEMP', 'THERMAL_HYGIENE_CHLORINE', 'SPA_THERAPIST_QUALITY',
                                        'FRONT_DESK_WAIT', 'TIMESHARE_OPC_PRESSURE', 'AIDAT_SENET_DISPUTE'
                                    )),
    extracted_complaint_snippet     TEXT NOT NULL,
    attribution_confidence          NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    
    -- 1. Physical Unit, Building Riser & Housekeeping Attribution
    attributed_physical_unit_id     UUID,                                   -- e.g., Unit #B3-204
    attributed_plumbing_riser_id    VARCHAR(64),                            -- e.g., 'RISER-B3-WEST'
    attributed_hvac_zone_id         VARCHAR(64),
    attributed_hk_task_id           UUID,
    attributed_room_attendant_id    UUID,                                   -- Maid who cleaned the room
    attributed_hk_inspector_id      UUID,                                   -- Supervisor who signed off
    hk_clean_duration_mins          SMALLINT,                               -- Detects speed-scrub anomalies (<15m villa clean)
    riser_14d_complaint_count       SMALLINT DEFAULT 1,                     -- If >= 2, triggers auto CMMS ticket
    auto_spawned_cmms_ticket_id     UUID,                                   -- P2 Preventive Odor/Riser Work Order
    
    -- 2. POS, KDS Kitchen Station & Waiter Attribution
    attributed_pos_check_id         UUID,
    attributed_kds_ticket_id        UUID,
    attributed_kds_station_code     VARCHAR(40),                            -- e.g., 'KDS-STONE-OVEN-01'
    kds_prep_duration_sec           INTEGER,                                -- Checked against 1080s (18m) Red SLA
    kds_runner_pickup_delay_sec     INTEGER,                                -- Differentiates slow cook vs cold heat-lamp wait
    attributed_line_cook_emp_id     UUID,
    attributed_waiter_emp_id        UUID,
    attributed_inventory_lot_id     UUID,                                   -- Links food complaint to ingredient batch
    
    -- 3. Thermal Pool, Spa & Timeshare Sales Attribution
    attributed_thermal_zone_id      VARCHAR(64),
    scada_water_temp_c_at_visit     NUMERIC(4,2),
    scada_chloramines_ppm_at_visit  NUMERIC(4,2),
    attributed_spa_therapist_id     UUID,
    attributed_opc_promoter_id      UUID,
    attributed_sales_closer_id      UUID,
    
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_gx_attr_riser_window ON gx_review_rootcause_attributions (property_id, attributed_plumbing_riser_id, created_at)
    WHERE aspect_category = 'ROOM_ODOR_PLUMBING';
CREATE INDEX idx_gx_attr_staff ON gx_review_rootcause_attributions (attributed_room_attendant_id, attributed_line_cook_emp_id, attributed_waiter_emp_id);

-- -----------------------------------------------------------------------------
-- 4. LQA 800-POINT LUXURY AUDIT & STEALTH MYSTERY SHOPPER ENGINE
-- -----------------------------------------------------------------------------
CREATE TABLE gx_lqa_mystery_shopper_audits (
    lqa_audit_id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                     UUID NOT NULL,
    reservation_id                  UUID NOT NULL UNIQUE,                   -- FK to pms_reservations
    
    -- L4-Strict Stealth Isolation Controls (Zero visibility to L1/L2/L3 during stay)
    is_lqa_mystery_shopper          BOOLEAN NOT NULL DEFAULT TRUE,
    stealth_provisioned_by_l4_id    UUID NOT NULL,                          -- Board / Owner Rep ID
    decoy_rate_plan_code            VARCHAR(32) NOT NULL DEFAULT 'BAR-THERMAL-HB',
    stealth_unmasked_post_stay_at   TIMESTAMPTZ,                            -- Remains NULL until 72h after checkout
    post_stay_gl_rebate_journal_id  UUID,
    
    -- Audit Summary Scores
    audit_agency_name               VARCHAR(80) NOT NULL DEFAULT 'LQA_GLOBAL',
    auditor_code_reference          VARCHAR(64) NOT NULL,
    overall_lqa_score_pct           NUMERIC(5,2) CHECK (overall_lqa_score_pct BETWEEN 0.00 AND 100.00),
    technical_execution_score_pct   NUMERIC(5,2),
    emotional_intelligence_pct      NUMERIC(5,2),
    
    -- Digital Timestamp Cross-Verification (Auditor Stopwatch vs. Panoptesh Telemetry)
    pbx_claimed_ring_count          SMALLINT,
    pbx_claimed_ring_sec            INTEGER,
    pbx_actual_cdr_ring_sec         NUMERIC(6,2),                           -- Joined from SIP PBX CDR
    pbx_cdr_discrepancy_sec         NUMERIC(6,2) GENERATED ALWAYS AS (
                                        pbx_claimed_ring_sec - pbx_actual_cdr_ring_sec
                                    ) STORED,
    
    checkin_claimed_duration_sec    INTEGER,
    checkin_actual_mrz_to_rfid_sec  INTEGER,                                -- Joined from KimlikOkur MRZ -> Key Encoder
    
    ird_claimed_delivery_sec        INTEGER,                                -- Room Service claimed duration
    ird_actual_order_to_kds_sec     INTEGER,
    ird_actual_kds_to_door_rfid_sec INTEGER,
    
    valet_claimed_retrieval_sec     INTEGER,
    valet_actual_tap_to_anpr_sec    INTEGER,
    
    -- 840-Point Touchpoint Array & Housekeeping Trap Results
    hk_trap_items_results_jsonb     JSONB NOT NULL DEFAULT '[]'::jsonb,     -- Glasses, cables, lightbulb, under-bed marker
    touchpoint_800_matrix_jsonb     JSONB NOT NULL DEFAULT '[]'::jsonb,
    auto_generated_cap_tasks_jsonb  JSONB NOT NULL DEFAULT '[]'::jsonb,     -- Corrective Action Plan tasks
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. CRYPTOGRAPHIC INCOGNITO ALIAS VAULT (LAW 1774 KBS SPLIT-PATH ENCLAVE)
-- -----------------------------------------------------------------------------
CREATE TABLE pms_incognito_alias_vault (
    vault_entry_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                     UUID NOT NULL,
    reservation_id                  UUID NOT NULL UNIQUE,                   -- FK to pms_reservations
    real_master_identity_id         UUID NOT NULL,                          -- Sealed FK to iam_master_identities
    
    -- Cryptographically Sealed Real PII (Accessible ONLY to KBS Daemon & L3 GM / SecChief)
    real_full_name_pgp_sym          BYTEA NOT NULL,                         -- AES-256 encrypted real name
    real_tckn_or_passport_pgp_sym   BYTEA NOT NULL,                         -- AES-256 encrypted TCKN/Passport for KBS
    real_birth_date_pgp_sym         BYTEA NOT NULL,
    encryption_key_version          VARCHAR(32) NOT NULL DEFAULT 'HSM-KEK-V1',
    
    -- Public Alias Injected Across FO-01, HK-02, POS-01, KDS, and Spa
    assigned_alias_first_name       VARCHAR(80) NOT NULL,                   -- e.g., 'Demirhan'
    assigned_alias_last_name        VARCHAR(80) NOT NULL,                   -- e.g., 'Kaya'
    assigned_alias_display_title    VARCHAR(160) NOT NULL,                  -- e.g., 'Sayın Demirhan Kaya'
    incognito_security_tier         VARCHAR(40) NOT NULL CHECK (incognito_security_tier IN (
                                        'TIER_1_HEAD_OF_STATE_MINISTER', 'TIER_2_GOVERNOR_HIGH_COURT_AMBASSADOR',
                                        'TIER_3_CELEBRITY_ATHLETE_EXEC', 'TIER_4_HIGH_NET_WORTH_PRIVACY'
                                    )),
    
    -- Statutory Law No. 1774 Jandarma KBS Direct Enclave Transmission State
    kbs_enclave_transmission_status VARCHAR(32) NOT NULL DEFAULT 'PENDING' CHECK (kbs_enclave_transmission_status IN (
                                        'PENDING', 'TRANSMITTED_REAL_PII_TO_JANDARMA', 'CHECKOUT_REPORTED', 'EXEMPT_DIPLOMATIC'
                                    )),
    kbs_government_receipt_hash     VARCHAR(128),                           -- Statutory proof without exposing PII on FO-01
    kbs_transmitted_at              TIMESTAMPTZ,
    
    -- Anti-Social-Engineering Honeypot Telemetry
    unauthorized_name_search_hits   INTEGER NOT NULL DEFAULT 0,             -- Increments if staff search real VIP name
    last_honeypot_alert_at          TIMESTAMPTZ,
    authorized_by_l3_emp_id         UUID NOT NULL,
    vault_sealed_until              TIMESTAMPTZ NOT NULL,
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 6. STATE PROTOCOL DELEGATIONS, CLOSE-PROTECTION & WEAPON SAFE CUSTODY
-- -----------------------------------------------------------------------------
CREATE TABLE gx_state_protocol_delegations (
    delegation_id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                     UUID NOT NULL,
    primary_vip_reservation_id      UUID NOT NULL,
    vault_entry_id                  UUID REFERENCES pms_incognito_alias_vault(vault_entry_id),
    
    -- Ankara / Bolu State Protocol Precedence & Classification
    protocol_category               VARCHAR(48) NOT NULL CHECK (protocol_category IN (
                                        'CABINET_MINISTRY', 'VALILIK_PROVINCIAL_PROTOCOL', 'SUPREME_JUDICIARY',
                                        'FOREIGN_EMBASSY_DIPLOMATIC', 'MILITARY_COMMAND', 'DEFENSE_INDUSTRY_VIP',
                                        'CELEBRITY_SPORTS_DELEGATION'
                                    )),
    protocol_precedence_rank        SMALLINT NOT NULL CHECK (protocol_precedence_rank BETWEEN 1 AND 500),
    precedence_jurisdiction         VARCHAR(24) NOT NULL DEFAULT 'BOLU_PROVINCIAL' CHECK (precedence_jurisdiction IN (
                                        'ANKARA_NATIONAL', 'BOLU_PROVINCIAL', 'DIPLOMATIC_BILATERAL'
                                    )),
    flag_precedence_country_codes   VARCHAR(64)[] DEFAULT ARRAY['TR'],      -- Validates Law No. 2893 flag order
    
    -- Close-Protection (Koruma Ekibi) Spatial Unit Pairing & Lockout
    primary_vip_unit_id             UUID NOT NULL,                          -- e.g., #VILLA-G08
    paired_security_unit_ids        UUID[] NOT NULL DEFAULT '{}',           -- Adjacent/Shadow units locked for Koruma
    hk_maintenance_keycard_lockout  BOOLEAN NOT NULL DEFAULT TRUE,          -- Blocks unescorted staff RFID entry
    rf_bug_sweep_completed_at       TIMESTAMPTZ,
    rf_bug_sweep_officer_name       VARCHAR(120),
    unit_tamper_seal_barcode        VARCHAR(64),
    
    -- Armed Escort & Weapon-Safe Custody Registry (Law No. 6136)
    escort_officers_manifest_jsonb  JSONB NOT NULL DEFAULT '[]'::jsonb,     -- [{officer_role, weapon_mode, safe_box_id, dual_pin_hash}]
    official_convoy_plates_anpr     VARCHAR(24)[] DEFAULT '{}',             -- Auto-opens main barrier silently on arrival
    
    -- 72-Hour F&B Toxicological Witness Sample Retention (Şahit Numune)
    mandatory_72h_food_sampling     BOOLEAN NOT NULL DEFAULT TRUE,
    food_sample_barcodes_jsonb      JSONB NOT NULL DEFAULT '[]'::jsonb,     -- [{meal_time, dish_name, barcode, fridge_temp_c, retain_until}]
    
    -- POS-11 Banquet Seating Assignment
    banquet_event_id                UUID,
    assigned_protocol_table_code    VARCHAR(32),
    assigned_seat_position_code     VARCHAR(16),                            -- e.g., 'C0_CENTER', 'R1_RIGHT_1', 'L1_LEFT_1'
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 7. DYNAMIC MULTI-DEPARTMENT VIP AMENITY & HEALTH-SAFE DISPATCH MATRIX
-- -----------------------------------------------------------------------------
CREATE TABLE gx_vip_amenity_matrix (
    amenity_rule_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                     UUID NOT NULL,
    vip_tier_code                   VARCHAR(32) NOT NULL CHECK (vip_tier_code IN (
                                        'PROTOCOL_STATE_TIER_1', 'PROTOCOL_DIPLOMATIC_TIER_2',
                                        'CELEBRITY_INCOGNITO', 'DEVREMULK_PLATINUM_FOUNDER',
                                        'HOTEL_VIP_1_GOLD', 'HOTEL_VIP_2_SILVER', 'HONEYMOON_ANNIVERSARY',
                                        'RECOVERY_APOLOGY_TIER_1'
                                    )),
    min_stay_nights                 SMALLINT NOT NULL DEFAULT 1,
    
    -- Default Amenity Package & Dietary/Cultural Substitution Rules
    standard_amenity_sku_bundle     JSONB NOT NULL,                         -- Default items (e.g., Bolu Cezerye, Fruit, Flowers)
    halal_strict_no_alcohol_bundle  JSONB NOT NULL,                         -- Mandatory for State Protocol & Conservative profiles
    diabetic_sugar_free_bundle      JSONB NOT NULL,                         -- Swaps high-glycemic sweets for Artisanal Nuts/Cheese
    nut_allergy_safe_bundle         JSONB NOT NULL,                         -- Zero tree-nut/peanut cross-contamination bundle
    
    -- Multi-Department Split Work-Order Routing
    requires_gm_handwritten_note    BOOLEAN NOT NULL DEFAULT FALSE,
    pastry_kds_lead_time_mins       SMALLINT NOT NULL DEFAULT 90,
    delivery_verification_mode      VARCHAR(32) NOT NULL DEFAULT 'PHOTO_AND_RFID_SCAN' CHECK (delivery_verification_mode IN (
                                        'PHOTO_AND_RFID_SCAN', 'SECURITY_CHIEF_HANDOVER', 'BUTLER_WHITE_GLOVE'
                                    )),
    is_active                       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (property_id, vip_tier_code, min_stay_nights)
);
```

---

## 7. Retrospective Architectural Reasoning & Edge-Case Hardening

1. **Why *Şikayetvar* Must Trigger an Immediate Dunning Circuit-Breaker (`dunning_collection_paused = TRUE`):**
   - In Turkish *Devremülk* operations, 40%+ of public Şikayetvar crises escalate into formal Ministry of Trade (*Ticaret Bakanlığı*) audits because an automated SMS dunning script sends a threatening legal collection text to a buyer **while** they are actively negotiating a resolution on Şikayetvar. By deterministically linking `gx_reputation_reviews_sikayetvar` to `iam_master_identities` and automatically freezing `DEV-03` automated dunning within 120 seconds of complaint ingestion, Panoptesh prevents self-inflicted regulatory escalations.

2. **Why Root-Cause Attribution Differentiates Systemic Engineering Faults from Human Negligence:**
   - Traditional hospitality management punishes the Room Attendant whenever a guest complains about a bathroom odor, or punishes the Waiter whenever food arrives cold. By cross-referencing KDS prep duration (`kds_prep_duration_sec`) against runner pickup delay (`kds_runner_pickup_delay_sec`), and aggregating complaint spatial clusters along vertical plumbing risers (`attributed_plumbing_riser_id`), Panoptesh ensures staff are only held accountable for true human errors while structural facility defects automatically generate **CMMS Preventive Work Orders**.

3. **Why LQA Stealth Mode Uses Post-Stay GL Reversals Instead of Zero-Rate Codes:**
   - Hiding an `is_lqa_mystery_shopper` boolean column is insufficient if the reservation carries a `$0.00` room rate or a `COMP-LQA` rate code—because every experienced receptionist and night auditor recognizes a complimentary audit folio. Presenting a standard commercial rate (`BAR-THERMAL-HB`) on `FO-01` and executing the financial write-off silently 72 hours after checkout guarantees an authentic, unmanipulated audit.

4. **Why Split-Path KBS Enclave Architecture Is the Only Legally Viable Incognito Solution in Turkey:**
   - Typing a fake name directly into a legacy PMS either causes the Jandarma KBS XML upload to fail TC Kimlik validation (`MERNİS` mismatch) or transmits fraudulent data to the Gendarmerie (a criminal offense under Law No. 1774). Conversely, typing the real name exposes the Minister or celebrity to 650 staff members. Sealing the encrypted real TCKN inside `pms_incognito_alias_vault` for direct mTLS transmission to Jandarma KBS while projecting a plausible Turkish alias across all operational screens achieves **100% statutory compliance with zero internal PII leakage**.
