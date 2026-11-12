# Research 027: Multi-Property Enterprise Operations, Holding Financial Consolidation, Internal ClubPoints Clearinghouse, White-Label Property Onboarding & Open API / Universal Edge Hardware Ecosystem

**Target Deployment**: **Narven Termal Kasaba (Bolu, Turkey)** Flagship Campus + Sister Urban Ashvin Medical Spa Clinics, Partner Coastal Resorts, and Regional Sales Offices  
**Architecture Tier**: Panoptesh Enterprise Multi-Property Holding Core, Inter-Company Clearinghouse, Zero-Code Provisioning Launchpad, Open Integration Hub (OHIP-Grade REST/GraphQL + 65 Signed Webhooks), and Edge Hardware Abstraction Layer (HAL)  
**Compliance Baseline**: KVKK Cross-Entity Consent Boundaries, Turkish Uniform Chart of Accounts (*Tekdüzen Hesap Planı - THP*), USALI 12th Revised Edition, GİB e-Fatura / e-Arşiv / e-İrsaliye / YN ÖKC GMP-3, TFRS/IFRS 10 Consolidated Financial Statements

---

## Section 1: Multi-Property & Open Integration Platform Competitor Matrix (55 Capabilities)

Modern hospitality, timeshare (*Devremülk*), and medical wellness holdings operate across heterogeneous legal entities (`A.Ş.` and `Ltd. Şti.`), physical resorts, urban satellite clinics, and regional sales offices. Legacy PMS vendors either force isolated per-property databases with brittle batch exports or provide surface-level multi-property switching without inter-company accounting (`Due-To / Due-From`), Turkish fiscal hardware drivers (GMP-3), or deeded timeshare clearinghouses.

| # | Capability / Architectural Dimension | Oracle Opera Cloud + OHIP | Apaleo API-First PMS | Mews Multi-Property & Marketplace | Protel Air / Planet | Zenoti Multi-Center Enterprise | ElektraWeb Group Hotel | **Panoptesh Enterprise Multi-Property & Integration Hub** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1.1** | **Multi-Tenant Hierarchy (Holding → Legal Entity → Brand → Property → Profit Center)** | Partial (Enterprise / Chain / Property, weak multi-tax-ID ERP coupling) | Account → Property (No native Legal Entity tax consolidation) | Enterprise → Chain → Property (Weak legal entity ledger boundary) | Multi-Property HQ Server (Shared DB, weak legal separation) | Organization → Zone → Center (Strong franchise, no hotel PMS) | Group → Hotel (Separate DBs per hotel with central reporting) | **Native 6-Tier Graph**: Holding → Legal Entity (`VKN/MERSİS`) → Brand → Property → Building/Zone → Dept/Profit Center |
| **1.2** | **Cross-Property Master Guest & Owner Golden Record (MDM)** | OCIS (Opera Customer Information System) | Custom via external CRM / webhook apps | Mews Multi-Property Profile (Basic guest fields) | Protel Central Profile (Legacy sync lags) | Zenoti Global Guest Profile (Strong spa/med-aesthetic history) | Central Guest Card (Basic ID + repeat stay count) | **Federated MDM Golden Record**: Real-time deterministic + probabilistic merge across Resort, Deeded Owner, Clinic Patient & Lead |
| **1.3** | **KVKK / GDPR Per-Legal-Entity Consent & Purpose Isolation** | Global opt-in/out flags; weak Turkish İYS per-VKN isolation | App-dependent | Global profile consent; no Turkish İYS multi-brand routing | Basic marketing checkboxes | Center-level privacy flags; no Turkish İYS integration | Single İYS integration per hotel DB | **Cryptographic Per-Entity Consent Matrix**: Separate `VKN` + Brand + Channel (`SMS/Email/Call`) synced bi-directionally with Turkish İYS |
| **1.4** | **Household, Family Tree & Corporate Parent-Child Federation** | Basic Travel Agent / Company linking; weak family point pooling | None native | Company + Travel Agency profiles only | Company / Agent hierarchy | Family membership sharing (Spa packages) | Family cards inside single stay | **Multi-Generational Household Graph**: Pooled/delegated *Devremülk* ClubPoints, shared medical/allergy alerts, guardian authorization |
| **1.5** | **Central Reservation Office (CRO) Multi-Property Availability Grid** | OWS / Opera Cloud Sales & Catering cross-property screen | Custom UI required over Inventory API | Mews Multi-Property booking engine (Web only, weak call-center grid) | Protel CRO module (Desktop-heavy) | Appointment book switcher across centers | Group availability screen (Read-only summary) | **Single-Screen Unified CRO Matrix**: Side-by-side room, villa, thermal cabin & FTR clinic slot matrix across all sister properties |
| **1.6** | **CRO Alternate-Property Spillover & Cross-Sell Engine** | Manual property toggle when primary hotel is full | None native | None native | Manual search across sister hotels | Suggests nearby clinic for same-day slot | None native | **Automated Spillover Ranked Matrix**: Auto-computes sister-property distance, package parity, point conversion & agent commission |
| **1.7** | **Inter-Property Deeded Timeshare (*Devremülk*) to ClubPoints Clearing** | Opera Vacation Ownership (OVOS) — no automated inter-company GL | None | None | None | None | Basic timeshare module; no multi-entity point clearinghouse | **Algorithmic Deeded-to-ClubPoints Clearinghouse**: Dynamic point valuation + automated `Due-To / Due-From` liability journal entries |
| **1.8** | **Cross-Property ClubPoints Redemption at Urban Clinics & Coastal Resorts** | Manual voucher / external loyalty interface | Requires custom middleware | None | Custom voucher export | Cross-center membership redemption (Fixed currency) | None | **Real-Time Inter-Company Redemption Formula**: `Reimbursement = max(Floor_Cost, X% of BAR)` + automated monthly *Mahsup Fişi* |
| **1.9** | **Multi-Property Gift Card, Wallet & Prepaid Package Liability Ledger** | Opera Stored Value (SVS) — single currency, complex settlement | External gift card app required | Mews Gift Vouchers (Manual accounting reconciliation) | Planet Gift Card integration | Built-in Cross-Center Gift Card Liability & Clearing | Single-property RFID wallet only | **Central Escrow Liability Ledger (`380/480`)**: Issue at Property A, redeem partial at Spa Clinic B & Resort C with instant GL split |
| **1.10** | **Cross-Property Room Charge ("Charge to My Resort Folio from Sister Property")** | Supported only via custom OXI/OHIP posting bridge | Not supported natively | Not supported across distinct legal entities | Supported within shared DB cluster | Cross-center invoice charge | Not supported across separate VKNs | **Instant Cross-Property Folio Routing**: Guest at Urban Beach Club charges to Resort Room Folio; generates real-time `136/336` inter-company line |
| **1.11** | **Holding Multi-Legal-Entity Financial Consolidation (THP + USALI 12)** | Exports to Oracle NetSuite / Hyperion (No native Turkish THP) | Exports to third-party accounting | Exports to Xero / Exact / NetSuite | Exports to SAP / Logo / Mikro | Exports to QuickBooks / NetSuite | ElektraWeb ERP (Single legal entity focus; manual consolidation) | **Native Dual-Ledger Holding Consolidation**: Simultaneous Turkish THP (`100–799`) + USALI 12th Ed. with 1-click Holding Rollup |
| **1.12** | **Automated Inter-Company Revenue/Expense Elimination (*Eliminasyon*)** | External EPM tool required | None | None | None | None | Manual Excel adjustments | **Rule-Driven Elimination Engine**: Auto-eliminates `136/336` balances, internal management fees, and ClubPoints clearing on Holding P&L |
| **1.13** | **Automated Monthly Inter-Company e-Fatura Settlement** | None (Manual ERP invoicing) | None | None | None | Center royalty invoice generation (Non-GİB) | Manual e-Fatura creation per company | **GİB-Integrated Inter-Company Settlement**: Auto-generates monthly net settlement e-Fatura (*Mahsuplaşma Faturası*) with KDV split |
| **1.14** | **Group Procurement Framework Contracts (*Grup Çerçeve Sözleşmeleri*)** | Requires Oracle Fusion / Materials Control (simphony/MC) | None | None | None | Basic central vendor catalog | Central purchasing module (Basic price ceilings) | **Holding Framework Contract Engine**: Group-wide price caps, regional delivery matrices, and real-time property call-off orders |
| **1.15** | **Supplier Volume Rebate Tiers (*Ciro Primi / Risturn Faturası*)** | None native | None | None | None | None | Manual year-end rebate calculation | **Automated Retroactive Tier Accrual**: Tracks cumulative purchases across all properties; auto-calculates & drafts quarterly *Ciro Primi* e-Fatura |
| **1.16** | **Inter-Property Stock & Asset Transfers (*Şubeler Arası e-İrsaliye*)** | Materials Control (MC) transfer without GİB e-İrsaliye | None | None | None | Inventory transfer between centers (No Turkish e-İrsaliye) | Depot transfer (Same VKN only) | **Cross-Property & Cross-VKN Transfer Engine**: Dispatches *e-İrsaliye* (same VKN) or *e-İrsaliye + Cost e-Fatura* (different VKN) with QR check |
| **1.17** | **Central Kitchen / Laundry / Bakery Commissary Internal Billing** | External ERP required | None | None | None | None | Basic recipe transfer | **Commissary Production & Internal Transfer Pricing**: Tracks batch cost + overhead markup from Narven Central Bakery/Laundry to satellite units |
| **1.18** | **Zero-Code Property Provisioning Wizard ("Hotel-in-a-Box")** | Opera Cloud Template Copy (Still takes weeks of consulting) | Apaleo Property Cloning API (JSON config only, no ERP/Spa/POS) | Mews Property Setup (Manual configuration across 40+ screens) | Heavy on-premise/cloud specialist setup | Center Cloning Wizard (Spa/Clinic only) | DB clone script by support team (2–5 days) | **12-Step Autonomous Property Launchpad**: Provisions complete PMS, POS, Spa, Timeshare, THP/USALI & Night Audit in `< 4 hours` |
| **1.19** | **Pre-Seeded Industry Blueprints (Thermal, Coastal UAI, Clinic, MICE)** | Generic hotel template only | Basic room/rate JSON blueprint | Generic hotel / hostel templates | Generic hotel template | Med-Spa / Salon templates only | Resort / City hotel DB templates | **4 Deep Industry Blueprints (`BP-01` to `BP-04`)**: Complete with 500+ Constant Panel parameters, workflows, and tax matrices |
| **1.20** | **Central Constant Panel Inheritance & Override Hierarchy** | Opera Parameters (Chain vs Property level, rigid UI) | Property-level JSON configs | No hierarchical parameter inheritance | HQ vs Local settings (Partial) | Org vs Center settings | Hotel-level parameter table | **4-Level Parameter Cascade**: `Holding Default → Brand Template → Legal Entity Rule → Property Override` with lockable governance flags |
| **1.21** | **Franchise / White-Label Royalty, Marketing Fee & Tech Fee Engine** | None native in PMS (Done in corporate ERP) | None | None | None | **Native Franchise Royalty Engine** (% of gross/net revenue) | None | **Automated Franchise & Management Contract Billing**: Computes % RevPAR, % GOP, % Timeshare Sales, & per-room tech fees monthly |
| **1.22** | **Open API Architecture (REST + GraphQL + Async Event Bus)** | OHIP (REST + Async streaming, complex enterprise licensing/per-call fee) | **Apaleo Open API** (REST + Webhooks, 100% API-first, no GraphQL) | Mews Connector API (REST + WebSockets, rate-limited) | Planet / Protel IO (SOAP/REST hybrid, partner-gated) | Zenoti Open API (REST, spa-centric) | ElektraWeb REST API (Limited coverage of ERP/Timeshare) | **Dual Open API (OpenAPI 3.1 REST + Federated GraphQL)**: 100% surface coverage with zero per-call tax for property owners |
| **1.23** | **OAuth 2.1 + mTLS Partner Authentication & Fine-Grained Scopes** | OAuth 2.0 + API Gateway keys | OAuth 2.0 Client Credentials / Auth Code | AccessToken + ClientToken static pair (Legacy design) | API Keys / OAuth 2.0 | OAuth 2.0 / API Keys | Bearer JWT / Static Token | **OAuth 2.1 + PKCE + Optional mTLS**: 80+ granular resource/property scopes (`pms:folio:write`, `iot:bms:read`, `devremulk:deed:read`) |
| **1.24** | **Per-Partner Rate Limiting (Token Bucket) & Quota Governance** | OHIP tier-based throttling (Strict & expensive) | Fair-use rate limits | Strict leaky bucket (Often throttles bulk syncs) | Partner-level throttling | Standard API rate limits | Basic IP rate limit | **Adaptive Token Bucket + Priority Lanes**: Separate burst/sustained quotas per partner, guaranteeing POS/Lock traffic never starves |
| **1.25** | **Strict Idempotency Keys (`Idempotency-Key` UUID) on Mutations** | Supported on select OHIP endpoints | Supported on booking/payment POSTs | Partial support | Weak / endpoint-specific | Partial support | Not standard | **Mandatory Redis-Backed Idempotency Engine**: 72-hour payload fingerprint + response caching across all financial, booking & fiscal mutations |
| **1.26** | **Signed Webhook Event Catalog & Granular Topic Subscriptions** | OHIP Business Events (Polling or Streaming Push) | ~25 Webhook event types | ~15 Webhook + WebSocket events | Limited event hooks | ~20 Webhook events | Basic reservation webhook | **65 Cryptographically Signed Webhook Events (`HMAC-SHA256`)**: Covering PMS, Folio, POS, Spa, WMS, Deeded Timeshare & BMS/IoT |
| **1.27** | **Dead-Letter Queue (DLQ) & Self-Service Webhook Replay Workbench** | OHIP Developer Portal (Basic error logs) | Webhook logs with basic retry | No self-service DLQ replay UI | Vendor support ticket required | Basic webhook retry | None | **Interactive DLQ Replay Workbench**: Exponential backoff (`1s → 24h`), payload inspection, circuit-breaker status & 1-click bulk replay |
| **1.28** | **App Marketplace & 1-Click Sandboxed Partner Installation** | Oracle Cloud Marketplace (Requires OHIP provisioning) | **Apaleo Store** (1-click OAuth install) | **Mews Marketplace** (1-click connector activation) | Protel Services Marketplace | Zenoti Marketplace | Integration partner list (Manual setup) | **Panoptesh Partner Marketplace**: 1-click OAuth 2.1 consent, property scope selector, sandbox testing & automated webhook registration |
| **1.29** | **Universal Edge Hardware Abstraction Layer (Local Go/Rust Daemon)** | OPI (Oracle Payment Interface) + IFC8 (Heavy Windows/Java stack) | Relies 100% on 3rd-party cloud bridges | Mews Open API Connector (Windows service for printers/locks) | Protel Air Box / Planet Edge | Zenoti Hardware Connector (Payments/Printers) | ElektraWeb Local Device Bridge (Windows `.exe`) | **Panoptesh Edge Bridge (`panoptesh-hald`)**: Lightweight cross-platform Go/Rust daemon with offline SQLite queue & mTLS cloud tunnel |
| **1.30** | **Offline LAN Survival Mode (Locks, Fiscal POS, Turnstiles)** | Requires local Opera/Simphony workstations | Fails if internet drops (Cloud-only bridges) | Fails if cloud connector loses internet | Partial offline POS | Offline POS caching | Fails on cloud disconnect for most locks | **Zero-Downtime Local LAN Mesh**: Edge daemon encodes keycards, prints GMP-3 fiscal receipts & validates turnstiles during WAN blackouts |
| **1.31** | **Electronic Door Locks: Salto Space / ProAccess (`SHIP` Protocol)** | Certified via IFC8 | Via 3rd-party marketplace app | Certified via Mews Connector | Certified | None | Supported via Windows utility | **Native `SHIP` TCP/IP & Mobile BLE Driver**: Instant room move, family suite multi-door encoding, wristband RFID UID sync |
| **1.32** | **Electronic Door Locks: Assa Abloy Visionline / Dormakaba / Häfele** | Certified via IFC8 | Via 3rd-party app | Certified via Mews Connector | Certified | None | Supported | **Native Unified Lock Trait (`DoorLockDriver`)**: Supports Visionline REST/SOAP, Dormakaba Ambiance, and Häfele Dialock (`TLI`) |
| **1.33** | **Optical & Tripod Turnstiles (Özdisan, Tansa, Boon Edam)** | Custom integrator middleware required | None | None | None | Basic gym turnstile integration | Basic pool turnstile app | **Sub-150ms Edge Turnstile Controller**: Local RS-485/TCP relay control validating RFID wristband entitlement, debt lock & zone quota |
| **1.34** | **Turkish Fiscal Cash Registers (YN ÖKC / GMP-3: Ingenico, Beko, Hugin, Paygo)** | Requires 3rd-party local Turkish integrator | None | None | Requires local Turkish integrator | None | Basic Ingenico/Beko integration | **Native GİB GMP-3 Wired/TCP Driver Suite**: Full pairing, department tax mapping, split tender (Credit + Meal Card) & Z-report auto-audit |
| **1.35** | **Passport, KTC & Turkish Kimlik Optical + NFC Readers (Desko, Regula, Thales)** | Via 3rd-party scanner middleware | Via marketplace app | Via 3rd-party app | Certified (Desko) | None | Supported via local utility | **Direct ICAO 9303 MRZ + NFC BAC/PACE Driver**: Sub-2-second scan with instant KBS (*Kimlik Bildirim Sistemi*) & KVKK redaction |
| **1.36** | **Smart Room GRMS (Siemens KNX, Schneider EcoStruxure, ABB i-bus)** | Via IFC8 BMS interface | Via 3rd-party IoT app | Via marketplace app | Certified via IFC | None | Basic KNX check-in/out trigger | **Bi-Directional GRMS Telemetry & Control**: Check-in pre-conditioning, window-open HVAC cut-off, DND/MUR sync & SOS distress alarm |
| **1.37** | **Thermal Pool & Geothermal SCADA (Prominent Dulcomarin, Grundfos)** | None | None | None | None | None | None | **Native Modbus TCP / BACnet Telemetry**: Real-time pool pH, free chlorine, ORP, radon/mineral temp & Ministry of Health compliance log |
| **1.38** | **POS Retail Scales (Bizerba, Digi, CAS) & Weighted Barcode Parser** | Simphony scale interface (Limited) | None | None | None | None | Basic market barcode reader | **Live RS-232/TCP Weight Stream + EAN-13 Prefix (`27/28/29`) Parser**: Seamless Narven Market charcuterie/deli & central butcher integration |
| **1.39** | **Kitchen Printers & KDS (Epson TM-T88, Bixolon, Sunmi)** | Simphony KDS + Kitchen Printers | None | Mews POS printers | Xing POS printers | None | ElektraWeb POS printer utility | **Multicast ESC/POS + Bi-Directional KDS Bus**: Paper-out/cover-open SNMP alerts, auto-failover routing to backup printer |
| **1.40** | **Electronic Shelf & Buffet Labels (Pricer / Hanshow 4-Color E-Ink)** | None | None | None | None | None | None | **Automated Buffet & Retail ESL Gateway**: Pushes recipe allergens, calories, multi-language names & dynamic Happy Hour pricing to E-Ink tags |
| **1.41** | **Multi-Property Staff Roaming, Cross-Charging & Shared Labor Pool** | None | None | Multi-property user login only | Multi-property user login | Staff cross-center scheduling & payroll split | Multi-hotel login only | **Inter-Property Labor Allocation**: Housekeeper or FTR therapist roams between Resort & Clinic; shifts auto-accrue to borrowing entity's GL |
| **1.42** | **Centralized Call Center CTI / Omnichannel WhatsApp Context Popup** | Opera Cloud CTI hook | Via 3rd-party app | Via marketplace app | Planet CTI | Built-in call popup | Basic call center screen | **Sub-Second Omnichannel CTI Screen-Pop**: Displays caller's Golden Record, *Devremülk* deeds, ClubPoints balance, open complaints & medical notes |
| **1.43** | **Consolidated Night Audit Orchestrator Across 20+ Properties** | Property-by-property manual or scheduled run | Automated per-property stateless cutover | Automated midnight cutover (No formal audit gates) | Per-property night audit | Automated nightly close | Per-hotel manual night audit | **Holding Night Audit Command Center**: Parallel execution tracker across all properties with hard-stop anomaly escalation to HQ Finance |
| **1.44** | **Multi-Currency & High-Inflation Accounting (IAS 29 / TMS 29 + TCMB)** | Basic multi-currency; no Turkish TMS 29 inflation accounting | Single base currency per property | Basic multi-currency | Basic multi-currency | Multi-currency reporting | TCMB daily rates + basic inflation module | **Automated TCMB Kur Farkı + TMS 29 Purchasing Power Engine**: Daily FX revaluation plus non-monetary asset indexation for Holding reports |
| **1.45** | **Sandboxed Webhook & Hardware Simulator for CI/CD Integration Testing** | OHIP Mock Server (Static responses) | Apaleo sandbox account | Mews Demo environment | Partner test server | Sandbox environment | Test DB | **Interactive Digital Twin Simulator**: Simulates keycard encoders, GMP-3 fiscal POS, KNX thermostats & 65 webhook payloads in browser |

---

## Section 2: Multi-Property Operations, Internal ClubPoints Clearinghouse & Holding Consolidation

```
                               ┌─────────────────────────────────────────────────────────────┐
                               │          NARVEN HOLDING / ENTERPRISE CONSOLIDATION          │
                               │    (USALI 12th Ed. + Turkish THP + Inter-Company Engine)    │
                               └──────────────┬───────────────────────────────┬──────────────┘
                                              │                               │
                ┌─────────────────────────────┴───────────┐       ┌───────────┴─────────────────────────────┐
                ▼                                         ▼       ▼                                         ▼
┌───────────────────────────────┐         ┌───────────────────────────────┐         ┌───────────────────────────────┐
│   ENTITY A: NARVEN A.Ş.       │         │  INTERNAL CLEARINGHOUSE HUB   │         │   ENTITY B: ASHVIN LTD. ŞTİ.  │
│   (Bolu Thermal Resort &      │         │  • Deeded Week → ClubPoints   │         │   (Urban Medical Spa Clinics  │
│    Deeded Timeshare Campus)   │────────▶│  • Due-To (336) / Due-From    │────────▶│    & Partner Coastal Resort)  │
│   VKN: 6290000001             │         │    (136) Auto-Journal         │         │   VKN: 0860000002             │
│   Issues Points / Deeds       │         │  • Monthly Net e-Fatura       │         │   Redeems Points / Vouchers   │
└───────────────────────────────┘         └───────────────────────────────┘         └───────────────────────────────┘
```

### 2.1 Cross-Property Master Identity & Household Federation (KVKK-Compliant MDM)

When a guest interacts with any node in the Holding ecosystem—buying a *Devremülk* deed at a regional Istanbul sales office, staying at **Narven Termal Kasaba (Bolu)**, or receiving physical therapy at an urban **Ashvin Clinic** in Ankara—they resolve to a single **Panoptesh Golden Record (`master_profile_id`)** while enforcing strict cryptographic boundaries for sensitive data and legal-entity marketing consent.

#### 1. Deterministic & Probabilistic Identity Resolution Pipeline
1. **Tier-1 Deterministic Match (Auto-Merge, Confidence `1.00`)**:
   - Verified Turkish National ID (`TCKN` via SHA-256 salted blind index + AES-256-GCM encrypted column) or Verified Passport Number + Nationality + Date of Birth.
2. **Tier-2 High-Confidence Match (Auto-Link with Audit Log, Confidence `>= 0.92`)**:
   - Normalized E.164 Mobile Phone (`+90532...`) + Normalized Full Name (`Jaro-Winkler >= 0.95`) + Birth Year.
3. **Tier-3 Stewardship Queue (Confidence `0.75 – 0.91`)**:
   - Same email or household address with differing phone/first name (commonly spouse or child booking under owner's contact). Routed to the **CRO Data Stewardship Workbench** for 1-click *Household Link* vs *Profile Merge*.

#### 2. Household & Family Entitlement Graph
- A **Household (`household_id`)** links a Primary Owner (*Tapu Sahibi*) to Spouses, Children, Parents, and Authorized Guests with explicit permission edges:
  - `CAN_SPEND_CLUBPOINTS`: Allowed to burn pooled family ClubPoints up to an optional annual cap (`max_points_per_year`).
  - `CAN_BOOK_OWNER_WEEK`: Allowed to check in against the deeded *Devremülk* week without the primary owner present (triggers automated digital authorization letter + KBS pre-registration).
  - `CAN_CHARGE_TO_MASTER_FOLIO`: Allowed to charge POS/Spa spend to the primary room folio up to a daily TRY limit.

#### 3. Cross-Entity KVKK & Turkish İYS (*İleti Yönetim Sistemi*) Partitioning
- Under Turkish KVKK Law No. 6698, marketing consent granted to **Narven Termal A.Ş. (`VKN: 629...`)** does **not** automatically grant commercial electronic message (`ETK`) consent to **Ashvin Sağlık Hizmetleri Ltd. Şti. (`VKN: 086...`)** unless explicitly executed via a Holding Joint Consent Text (*Açık Rıza Metni*).
- Panoptesh partitions the Golden Record into four visibility rings:
  1. **Ring 0 — Core Identity & Operational Safety (Shared Across All Properties under Legitimate Interest)**: Name, masked TCKN/Passport for KBS, VIP tier, blacklisted/security flags, and life-safety dietary allergies (e.g., severe peanut/celiac allergy visible to all F&B POS terminals).
  2. **Ring 1 — Hospitality Preferences (Shared with Guest Opt-In)**: Pillow type, room temperature preference (`22.5°C`), preferred newspaper, minibar setup, housekeeping time window.
  3. **Ring 2 — Commercial & Marketing Consent (Strictly Per-Legal-Entity `VKN` + Brand + Channel)**: Every `VKN` maintains its own `iys_code` and real-time webhook sync with `iys.org.tr` for `SMS`, `EMAIL`, and `CALL`.
  4. **Ring 3 — Protected Health Information (`Özel Nitelikli Kişisel Veri` - Medical/FTR Records)**: Strictly isolated to licensed healthcare personnel (`Doctor`, `Physiotherapist`) within the treating medical facility or explicitly authorized sister clinic via patient OTP verification. Front-desk receptionists at a sister hotel **never** see medical diagnoses (`ICD-10`), only scheduling blocks (e.g., `"Thermal Cabin Busy 14:00–15:00"`).

---

### 2.2 Inter-Property ClubPoints, Gift Card & Loyalty Redemption Clearinghouse (`Due-To / Due-From`)

In a hybrid hospitality and timeshare holding, points and stored-value liabilities are issued by one legal entity (**Originating / Issuing Entity**) and redeemed at another (**Fulfilling / Redeeming Entity**). Without a mathematically rigorous clearinghouse, the Issuing Entity inflates its profits while the Redeeming Entity suffers uncompensated food, labor, and room costs, and Turkish tax authorities (*Vergi Müfettişleri*) penalize the holding for disguised profit transfer (*Örtülü Kazanç Dağıtımı* under KVK Art. 13).

#### 1. Exact Mathematical Valuation & Reimbursement Formulas

##### Step A — Deeded Week (*Devremülk Haftası*) to ClubPoints Conversion at Issuing Entity ($E_{\text{issue}}$)
When a Narven Bolu owner deposits their deeded week $w$ (with season multiplier $S_w$, unit capacity factor $U_w$, and paid annual maintenance fee $\text{Aidat}_w$) into the **Panoptesh Exchange Pool**:
$$\text{Points}_{\text{minted}}(w) = \text{BasePoints}(U_w) \times S_w \times \kappa_{\text{early\_deposit}}$$
The monetary book value per point ($\text{BV}_{\text{pt}}$) backed by deferred maintenance fee or loyalty reserve at $E_{\text{issue}}$ is:
$$\text{BV}_{\text{pt}} = \frac{\text{NetDeferredValue}(w)}{\text{Points}_{\text{minted}}(w)} \quad (\text{in TRY})$$

##### Step B — Cross-Property Transfer Pricing Formula upon Redemption at Redeeming Entity ($E_{\text{redeem}}$)
When the member burns $P_{\text{burn}}$ ClubPoints at $E_{\text{redeem}}$ (e.g., a 3-night stay at a sister Coastal Resort or a 5-session ozone/FTR package at an Urban Ashvin Clinic), the **Internal Inter-Company Reimbursement Rate ($R_{\text{inter}}$)** paid by $E_{\text{issue}}$ to $E_{\text{redeem}}$ depends on the real-time occupancy $\mathcal{O}_{t}$ of $E_{\text{redeem}}$ on service date $t$:

$$R_{\text{inter}}(t) = \begin{cases} \max\left( C_{\text{floor}}, \; \alpha_{\text{low}} \times \text{BAR}_{t} \right) & \text{if } \mathcal{O}_{t} < \tau_{\text{occ}} \;\; (\text{e.g., } < 85\% \text{ Occupancy}) \\[6pt] \max\left( C_{\text{floor}}, \; \alpha_{\text{high}} \times \text{BAR}_{t} \right) & \text{if } \mathcal{O}_{t} \ge \tau_{\text{occ}} \;\; (\text{Displacement Regime } \ge 85\%) \end{cases}$$

Where:
- $C_{\text{floor}}$ = **Departmental Direct Variable Cost Floor** (Housekeeping linen/cleaning + thermal water/utilities + F&B raw material cost + therapist commission + statutory `10%` transfer pricing arm's-length cost-plus margin to satisfy KVK Art. 13).
- $\text{BAR}_{t}$ = Best Available Public Net Rate (excluding KDV & Konaklama Vergisi) at $E_{\text{redeem}}$ on date $t$.
- $\alpha_{\text{low}}$ = Off-peak reimbursement coefficient (default `0.35` or `35% of BAR`).
- $\alpha_{\text{high}}$ = High-occupancy displacement coefficient (default `0.78` or `78% of BAR`, compensating $E_{\text{redeem}}$ for displacing a cash-paying transient guest).
- **Breakage (*Kullanılmayan Puan / Hediye Çeki*) Allocation**: Unredeemed points/gift cards that expire at contract maturity are recognized under IFRS 15 / TFRS 15 proportional to historical redemption patterns across participating entities.

#### 2. Worked Accounting Example & Turkish THP (`Tekdüzen Hesap Planı`) Journal Entries

**Scenario**:
- **Owner**: Ahmet Yılmaz (Narven Bolu *Devremülk* Owner, Legal Entity **Narven A.Ş.**).
- **Action 1 (Deposit)**: Deposits 1 Red-Season 2+1 Villa Week (`Aidat` = `24,000 TRY` excl. tax) into `12,000 ClubPoints` (`Book Value = 2.00 TRY / pt`).
- **Action 2 (Redemption)**: Redeems `6,000 ClubPoints` (Book Value = `12,000 TRY`) at **Ashvin Urban Medical Spa Ltd. Şti.** (separate `VKN`) for a Longevity & Hydrotherapy Package.
  - Ashvin's public price ($\text{BAR}_{t}$) = `20,000 TRY` (+ 20% KDV).
  - Ashvin's clinic occupancy $\mathcal{O}_{t} = 68\%$ ($< 85\%$).
  - Ashvin's direct floor cost $C_{\text{floor}} = 6,500\text{ TRY}$; $\alpha_{\text{low}} \times \text{BAR}_{t} = 0.45 \times 20,000 = 9,000\text{ TRY}$.
  - **Computed Inter-Company Reimbursement ($R_{\text{inter}}$)** = $\max(6,500, \; 9,000) = \mathbf{9,000.00\text{ TRY}}$ (+ 20% KDV = `1,800 TRY`, Total = `10,800 TRY`).
  - **Clearinghouse Variance (Yield Gain to Issuing Entity)**: `12,000 TRY (Liability Released) - 9,000 TRY (Reimbursement Cost) = 3,000 TRY`.

##### Real-Time Automated THP Journal Entries (*Yevmiye Maddeleri*):

**1. At Issuing Entity (`Narven A.Ş.`) upon Point Minting:**
```text
BORÇ (DR)  380.01 Gelecek Aylara Ait Aidat Gelirleri (Deferred Maintenance)   24,000.00 TRY
    ALACAK (CR) 380.90 ClubPoints Sadakat ve Takas Karşılıkları (Point Escrow)        24,000.00 TRY
```

**2. At Issuing Entity (`Narven A.Ş.`) upon Service Check-Out at Sister Clinic (`Ashvin Ltd.`):**
```text
BORÇ (DR)  380.90 ClubPoints Sadakat ve Takas Karşılıkları                   12,000.00 TRY
    ALACAK (CR) 336.02 Grup İçi Cari Hesap - Ashvin Ltd. (Due-To Sister Co)            9,000.00 TRY
    ALACAK (CR) 602.05 Grup İçi Puan Takas Dönüşüm Geliri (Point Clearing Gain)        3,000.00 TRY
```

**3. At Redeeming Entity (`Ashvin Ltd. Şti.`) upon Service Delivery:**
```text
BORÇ (DR)  136.01 Grup İçi Cari Hesap - Narven A.Ş. (Due-From Sister Co)      9,000.00 TRY
    ALACAK (CR) 600.12 Grup İçi Puan Karşılığı Spa & FTR Hizmet Gelirleri              9,000.00 TRY
```

**4. Automated Month-End Inter-Company Netting & GİB e-Fatura Settlement (*Ay Sonu Mahsuplaşma*):**
On the last day of each month at `23:55`, the **Panoptesh Inter-Company Clearing Engine** nets all bilateral transactions between `Narven A.Ş.` and `Ashvin Ltd. Şti.`, generates the itemized **GİB Ticari e-Fatura** XML with full KDV breakdown (`20%` for Spa/FTR, `10%` for Accommodation + `2%` Konaklama Vergisi where applicable), and posts the final settlement *Mahsup Fişi*:
```text
-- At Ashvin Ltd. Şti. (Issuing the Monthly Inter-Company Settlement e-Fatura):
BORÇ (DR)  120.99 Grup Şirketleri Alacakları - Narven A.Ş.                   10,800.00 TRY
    ALACAK (CR) 136.01 Grup İçi Cari Hesap - Narven A.Ş. (Unbilled Clearing)           9,000.00 TRY
    ALACAK (CR) 391.20 Hesaplanan KDV (%20)                                            1,800.00 TRY

-- At Narven A.Ş. (Auto-Ingesting & Matching the Incoming e-Fatura):
BORÇ (DR)  336.02 Grup İçi Cari Hesap - Ashvin Ltd.                           9,000.00 TRY
BORÇ (DR)  191.20 İndirilecek KDV (%20)                                       1,800.00 TRY
    ALACAK (CR) 320.99 Grup Şirketleri Borçları - Ashvin Ltd.                         10,800.00 TRY
```

---

### 2.3 Multi-Property Central Reservation Office (CRO) Alternate-Property Spillover & Cross-Sell Matrix

When a call center agent or web booking engine queries dates/unit types that are **Sold Out (`0` inventory)** or restricted (`CTA / MinLOS`) at the primary requested property, the **CRO Spillover Engine** automatically evaluates sister properties and alternative inventory pools within `< 120ms`.

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│  PANOPTESH CRO UNIFIED MULTI-PROPERTY SPILLOVER & ALTERNATE MATRIX  |  Query: 14–18 Aug (4N) | 2 Adults, 2Ch │
├──────────────────────────┬──────────────────┬──────────────┬─────────────────┬──────────────┬──────────────┤
│ Property & Unit Option   │ Status           │ Cash Rate    │ ClubPoints      │ Match Score  │ Agent Incentive│
├──────────────────────────┼──────────────────┼──────────────┼─────────────────┼──────────────┼──────────────┤
│ 1. Narven Bolu - 2+1 Villa│ [SOLD OUT]       │ —            │ —               │ Primary Req  │ —            │
│ 2. Narven Bolu - 1+1 +   │ [AVAILABLE: 3]   │ 42,500 TRY   │ 4,800 Pts       │ 94% (Same    │ +250 TRY     │
│    Connecting Studio     │ (Split/Connect)  │ (Incl. Thermal│ (0 TRY Co-pay)  │  Campus)     │ Upsell Bonus │
│ 3. Narven Bolu Hotel     │ [AVAILABLE: 6]   │ 38,000 TRY   │ 4,200 Pts       │ 89% (Same    │ +150 TRY     │
│    Wing - Family Suite   │                  │              │                 │  Campus)     │              │
│ 4. Sister Sapanca Thermal│ [AVAILABLE: 4]   │ 39,200 TRY   │ 4,400 Pts +     │ 82% (95 km   │ +400 TRY     │
│    Forest Villas (2+1)   │ (Spillover)      │ + Free VIP   │ Free Shuttle    │  West / A4)  │ Spillover    │
│                          │                  │ Transfer     │                 │              │ Rescue Bonus │
└──────────────────────────┴──────────────────┴──────────────┴─────────────────┴──────────────┴──────────────┘
```

#### Spillover Scoring & Split-Stay Synthesis Algorithm
For every candidate option $k$ across the Holding's property graph, the engine computes a composite **Spillover Match Score ($M_k \in [0, 100]$)**:
$$M_k = w_1 \cdot \text{AttributeParity}_k + w_2 \cdot \text{GeoProximity}_k + w_3 \cdot \text{PriceElasticityFit}_k + w_4 \cdot \text{HoldingContributionMargin}_k$$
- **Split-Stay Combinator**: If a 7-night request at Narven Bolu only has Nights 1–4 available in a 2+1 Villa and Nights 5–7 available in a Deluxe Suite (or at a sister Sapanca property), the engine constructs a **Single-PNR Multi-Segment Itinerary (`super_pnr_id`)** with automated luggage transfer tasks for Housekeeping/Bellboy and unified guest folio settlement.
- **CRO Agent Rescue Commission**: Converting a sold-out call into a sister-property spillover booking tags the reservation with `source_attribution = CRO_SPILLOVER_RESCUE` and credits the agent's payroll ledger with a configurable rescue bounty.

---

### 2.4 Group Procurement Framework Contracts (*Grup Çerçeve Sözleşmeleri*), Volume Rebate Tiers (*Ciro Primi*) & Inter-Property Transfers (*Şubeler Arası e-İrsaliye*)

#### 1. Holding Framework Contracts & Call-Off Orders
- HQ Procurement negotiates a master contract (`framework_contract_id`) with national suppliers (e.g., *Pınar Et*, *Eczacıbaşı Profesyonel*, *Diversey*) covering all properties across Bolu, Ankara, Istanbul, and Antalya.
- Each contract defines:
  - **Ceiling Price Formula**: Fixed TRY price, FX-indexed corridor (`EUR/TRY ± 5%`), or TÜİK food inflation index formula.
  - **Committed Holding Volume & Minimum Order Quantities (MOQ)** per delivery depot.
  - **Retroactive Volume Rebate Tiers (*Kademeli Ciro Primi / Risturn*)**:
    - Tier 1 (`0 – 5,000,000 TRY`): `2.0%` rebate.
    - Tier 2 (`5,000,001 – 12,000,000 TRY`): `4.5%` retroactive rebate on **all** volume from TRY 1.
    - Tier 3 (`> 12,000,000 TRY`): `7.0%` retroactive rebate.
- **Automated Quarter-End *Ciro Primi* Accrual & Allocation**:
  - Panoptesh aggregates all posted supplier e-Faturas across every property's `VKN`. When a tier threshold is crossed, the engine calculates the retroactive rebate, generates the outgoing **Hizmet / Ciro Primi e-Faturası** (+ 20% KDV) to the vendor, and distributes the credit across each property's USALI Cost of Goods Sold (`710/740`) strictly proportional to each property's purchase share:
    $$\text{RebateCredit}_{\text{prop } i} = \text{TotalRebateEarned} \times \frac{\text{NetPurchases}_{\text{prop } i}}{\sum_{j=1}^{N} \text{NetPurchases}_{\text{prop } j}}$$

#### 2. Inter-Property Stock & Asset Transfers (*Şubeler Arası Sevk*)
- **Case A — Same Legal Entity (`Same VKN`, e.g., Narven Central Depot Bolu → Narven Downtown Sales Office)**:
  - Generates a **GİB e-İrsaliye (Electronic Waybill)** with movement reason `Şubeler Arası Sevk` (No e-Fatura required; inventory moves between `150.01` and `150.02` sub-accounts at Weighted Average Cost / FIFO).
- **Case B — Different Legal Entities (`Different VKN`, e.g., Narven A.Ş. Central Bakery → Ashvin Clinic Cafe Ltd. Şti.)**:
  - Generates a **GİB e-İrsaliye** upon truck loading (with driver `TCKN`, vehicle plate `14 ABC 123`, and QR code), and automatically issues an **Inter-Company Transfer e-Fatura** upon receiving scan at `Weighted Average Cost + Arm's-Length Logistics Markup (e.g., +3%)`.

---

### 2.5 Holding Financial Consolidation Engine (Multi-Entity USALI 12 + Turkish THP)

The **Panoptesh Holding Consolidation Engine** produces real-time and period-end consolidated financial statements across $N$ legal entities (`A.Ş.`, `Ltd. Şti.`, and foreign subsidiaries) in dual accounting standards: **Turkish Uniform Chart of Accounts (*THP / VUK*)** and **USALI 12th Revised Edition / IFRS 10**.

#### 5-Step Automated Consolidation Pipeline
1. **Chart of Accounts Harmonization**: Every property transaction carries a deterministic tuple: `(legal_entity_id, property_id, cost_center_id, thp_account_code, usali_department_code, usali_line_code, counterparty_entity_id)`.
2. **Multi-Currency & TMS 29 Inflation Normalization**: Foreign-currency folios/ledgers translate P&L items at daily TCMB Effective Buying Rate (*Döviz Alış*) and Balance Sheet monetary items at period-end closing rate; non-monetary assets optionally apply TÜİK Yİ-ÜFE coefficients for TMS 29/IAS 29 reporting.
3. **Automated Inter-Company Matching & Elimination (*Grup İçi Eliminasyon*)**:
   - The engine queries all ledger lines where `counterparty_entity_id IS NOT NULL`.
   - Verifies zero-discrepancy symmetry: $\sum \text{Entity}_A(136/120.\text{Group}) \equiv \sum \text{Entity}_B(336/320.\text{Group})$. Any mismatch $> 0.01\text{ TRY}$ flags an immediate red alert before consolidation lock.
   - Posts to a virtual **Consolidation Elimination Entity (`ENTITY_ELIM`)** so underlying statutory tax books (`VUK Yevmiye Defteri`) of individual companies remain 100% untouched:
     - Eliminates Inter-Company Receivables (`120.99 / 136`) against Payables (`320.99 / 336`).
     - Eliminates Inter-Company ClubPoints, Commissary & Management Fee Revenues (`600.12 / 602.05`) against Inter-Company Expenses (`740.99 / 770.99`).
     - Eliminates Unrealized Profit in Ending Inventory (*Stoktaki Gerçekleşmemiş Grup İçi Kâr*) for goods transferred from Central Commissary that remain unsold at month-end.
4. **Minority Interest (*Azınlık Payları / Kontrol Gücü Olmayan Paylar*) Allocation**: If a coastal partner resort is 70% owned by the Holding and 30% by local investors, the engine splits Net Income and Equity (`590` / `500`) automatically (`70% Controlling`, `30% Non-Controlling Interest`).
5. **Drill-Down Audit Trail**: Clicking any consolidated USALI line (e.g., *Consolidated F&B Revenue: 148.2M TRY*) drills down through `Holding → Legal Entity → Property → Outlet → POS Check # → GİB e-Arşiv UUID`.

---

## Section 3: Zero-Code Property Provisioning Wizard & 4 Industry Templates ("Hotel-in-a-Box")

Opening a new hotel, clinic, or resort traditionally requires 6–12 weeks of database scripting, chart-of-accounts mapping, tax setup, and hardware wiring. Panoptesh compresses this into a **< 4-Hour Zero-Code Property Launchpad**.

### 3.1 The 12-Step Autonomous Property Launchpad (`< 240 Minutes` End-to-End)

| Step | Wizard Stage | Duration | Automated System Actions & Validation Gates |
| :--- | :--- | :--- | :--- |
| **01** | **Legal Entity & Fiscal Identity** | `10 min` | Inputs `VKN`, `MERSİS`, Tax Office, Trade Registry, GİB Integrator credentials, e-Fatura/e-Arşiv/e-İrsaliye 3-letter serial prefixes (e.g., `NRV`, `ASH`), and KBS Police/Jandarma facility codes. |
| **02** | **Industry Blueprint Selection** | `5 min` | Selects `BP-01` (Thermal/Timeshare), `BP-02` (Coastal UAI), `BP-03` (Medical Spa Clinic), or `BP-04` (Urban MICE). Clones 500+ Constant Panel parameters, workflows, and role matrices. |
| **03** | **Physical Topology & Digital Twin Importer** | `30 min` | Uploads structured CSV/Excel or CAD JSON of Buildings, Blocks, Floors, Room Numbers, Bed Configurations, Villa/Deed Parcel IDs (`Ada/Parsel/Bağımsız Bölüm`), and Spa Treatment Cabins. |
| **04** | **Chart of Accounts (THP + USALI 12) & Tax Matrix** | `15 min` | Auto-generates 650+ Turkish THP sub-accounts (`100–799`) mapped 1:1 to USALI 12th Ed. schedules and Turkish tax rules (`10%` Room KDV + `2%` Konaklama Vergisi, `10%/20%` F&B/Spa KDV). |
| **05** | **Rate Plans, Seasons, Packages & Point Tables** | `25 min` | Configures BAR tiers, Corporate/Agency grids, Board bases (`RO, BB, HB, FB, UAI`), child age buckets (`0–5.99 Free`, `6–11.99 50%`), and *Devremülk* seasonal ClubPoints matrices. |
| **06** | **Outlets, Menus, Warehouses & Cost Centers** | `30 min` | Scaffolds Main Depot, Cold Storage, Floor Sub-Depots, Restaurant/Bar POS outlets, KDS stations, and imports standard recipe cards (*Reçete Kartları*) from Holding Master Catalog. |
| **07** | **Spa, Thermal & Clinical Resource Matrix** | `20 min` | Provisions gender-segregated/mixed thermal zones, turnstile capacity limits, FTR doctor rooms, hydrotherapy equipment interlocks, and therapist skill matrices. |
| **08** | **RBAC Security Roles, Approval Limits & Sod** | `15 min` | Seeds 28 standard job roles (GM, Front Office Manager, Night Auditor, Cost Controller, Chief Physician, Deed Consultant) with Segregation of Duties (SoD) and discount/rebate limits. |
| **09** | **Edge Hardware Discovery & Driver Pairing** | `35 min` | Launches local `panoptesh-hald` container; runs mDNS/ARP sweep to auto-discover Salto encoders, GMP-3 Ingenico/Beko terminals, Desko passport readers, Epson kitchen printers, and KNX gateways. |
| **10** | **Channel Manager, OTA & Payment Gateway Bind** | `20 min` | Connects Booking/Expedia/HotelRunner/SiteMinder room/rate mappings, Turkish bank Virtual POS (Garanti, İşbank, Akbank, Yapı Kredi 3D Secure), and İYS consent hooks. |
| **11** | **Night Audit Checklist & Cutover Simulation** | `20 min` | Configures the property's Night Audit sequence; executes an automated **Synthetic 48-Hour Simulation** (50 virtual check-ins, POS sales, Spa bookings, e-Fatura mocks, and 2 Night Audits). |
| **12** | **Go-Live Certification & Cutover Seal** | `15 min` | Verifies 100% green checks across Fiscal, KBS, Hardware, and GL balance invariants; wipes synthetic test data; switches property status to `LIVE_PRODUCTION`. |

---

### 3.2 Deep Specification of the 4 Industry Blueprints (`BP-01` to `BP-04`)

| Blueprint Dimension | `BP-01`: Thermal Health Town & Deeded Timeshare Hybrid (*Narven Bolu Model*) | `BP-02`: 5-Star Coastal Ultra All-Inclusive Resort (*Antalya/Bodrum Model*) | `BP-03`: Standalone Medical Wellness, FTR & Longevity Clinic (*Ashvin Urban Model*) | `BP-04`: Urban Business, Congress & MICE Hotel (*Istanbul/Ankara Model*) |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Inventory & Unit Model** | Hybrid Deeded Villas/Apartments (`52 Weeks × Unit`) + Transient Hotel Wing + RCI/ClubPoints Exchange Pool | 400–1,200 Transient Rooms/Suites; high Tour Operator allotment & Hard/Soft Block release schedules | **Zero Overnight Rooms** (or 5–15 Post-Op Recovery Suites); primary inventory = `15-min` Clinical Cabins, Hyperbaric/Ozone Pods & MD Slots | 150–500 Transient Rooms + Divisible Ballrooms (`A+B+C`), Breakout Rooms & Co-working Day Passes |
| **Default Board & Entitlement Engine** | Owner Self-Catering (`SC` + Metered Electricity/Water/Gas on checkout) + Transient Half-Board (`HB`) + Day-Use Thermal Pass | Ultra All-Inclusive (`UAI`) 24h F&B entitlement + Premium Imported Alcohol surcharge rules + À-la-Carte reservation quotas (`1 free / 7 nights`) | Session Package Credits (`10x FTR`, `5x IV Glutathione`), Doctor Prescription orders, and Membership Subscription wallets | Bed & Breakfast (`BB`), Corporate Dynamic Negotiated Rates (`LRA / NLRA`), and MICE Delegate Day Packages (`DDR`) |
| **Wearable / Access Control Default** | Waterproof Silicone RFID Wristband (`Mifare DESFire EV3`): Opens Villa door, segregated male/female thermal turnstiles, and prepaid/postpaid wallet | Color-Coded RFID Wristband by Age/VIP Tier (`Adult Gold`, `Adult Standard`, `Under-18 No-Alcohol`): Enforced automatically on bar POS terminals | Smart Patient Card / Mobile QR Pass: Checks in at reception kiosk, unlocks locker, and routes patient through diagnostic circuit | Mobile BLE Key + Apple/Google Wallet Pass + NFC Conference Badge for ballroom access tracking |
| **Tax & Fiscal Matrix (Turkey)** | Maintenance Fee (`Aidat` e-Fatura), Utility Pass-Through (`Elektrik/Su`), Tapu Installment Promissory Notes (*Senet*), plus Hotel `10% KDV + 2% KV` | Tour Operator Foreign Currency (`EUR/GBP/USD`) e-Fatura with TCMB Kur Farkı automation; `UAI` bundled tax split (`10% KDV + 2% KV` vs `20%` alcohol/spa) | Healthcare/FTR Medical Service `10% KDV` vs Cosmetic/Retail `20% KDV`; e-SMM / e-Fatura; SGK/Private Health Insurance (`ÖSS/TSS`) co-pay split | Corporate Master Account (`City Ledger`) split routing: Room/BB (`10%+2%`) to Company e-Fatura, Incidental Minibar/Spa to Guest e-Arşiv |
| **Housekeeping & Engineering Defaults** | Friday/Saturday/Sunday **Mass Timeshare Turnover Mode** (300+ villas in 5 hours) + Utility Meter Photo OCR reading task on check-out | Daily stayover cleaning + minibar replenishment route truck + beach towel card exchange tracking | **10-Minute Clinical Cabin Sanitization** + UV-C cycle verification + Biohazard/Sharps waste manifest logging between every patient | Express stayover + VIP turndown + automated **Banquet Room Setup Turnover** (`Theater → Classroom → Gala Banquet`) |
| **Pre-Seeded USALI / THP Accounts** | Includes `380/480` Deferred Maintenance Fees, `121/221` Deed Notes Receivable (*Senetler*), `600.50` Devremülk Sales, `740.30` Geothermal Well OpEx | Includes Tour Operator Rebate/Override accruals, high-granularity 15-bar Beverage Cost (`740.10`), Entertainment/Animation Cost Center | Includes Clinical Consumables (`150.40`), Doctor Revenue Share / Per-Procedure Commission (`335/740`), Diagnostic Lab outsourcing | Includes Banquet Audio-Visual (`AV`) rental revenue, Service Charge distribution pool, Corporate City Ledger aging buckets |
| **Night Audit Gate Sequence** | 1. Timeshare Week Rollover (`Fri/Sat/Sun`) 2. Utility Meter Billing 3. Thermal Turnstile Purge 4. Room/Aidat Posting 5. Fiscal Z-Match 6. KBS Verify | 1. Tour Operator No-Show/Allotment Release 2. 15-Bar Open Check Auto-Close 3. Package Meal Allowance Split 4. Room Posting 5. FX Reval | 1. Unclosed Clinical Session Audit 2. Package Session Burn Recognition (`380 → 600`) 3. Doctor Commission Accrual 4. Narcotic/Cold-Chain Stock Check | 1. MICE Master Folio Event Posting 2. Audio-Visual Rental Posting 3. City Ledger Credit Limit Check 4. Room Posting 5. Corporate Rate Audit |

---

## Section 4: Panoptesh Open Integration Platform (OHIP-Grade REST/GraphQL API + 65 Signed Webhook Events)

Unlike legacy hospitality platforms that charge punitive per-call API fees or require proprietary Windows middleware, **Panoptesh Open Integration Hub** exposes 100% of platform capabilities via an **OpenAPI 3.1 REST API**, a **Federated GraphQL Gateway**, and an **Asynchronous Signed Webhook Event Mesh** with zero per-call tax for property owners.

### 4.1 Partner Security, Rate-Limiting, Idempotency & DLQ Replay Architecture

#### 1. OAuth 2.1 + PKCE + Mutual TLS (mTLS) Authentication
- **OAuth 2.1 Grant Flows**:
  - `Authorization Code + PKCE (S256)` for interactive user/staff marketplace apps.
  - `Client Credentials + JWT Client Assertion (RFC 7523)` or **mTLS Certificate-Bound Access Tokens (`RFC 8705`)** for server-to-server channel managers, ERP connectors, and payment gateways.
- **Multi-Tenant & Property-Scoped Claims**: Every short-lived JWT (`TTL = 900s`) encodes `holding_id`, allowed `legal_entity_ids[]`, allowed `property_ids[]`, and fine-grained resource scopes (e.g., `pms:reservations:write`, `folio:postings:create`, `devremulk:deeds:read`, `hal:locks:encode`).

#### 2. Hierarchical Token-Bucket Rate Limiting & Priority Traffic Lanes
- Enforced at the Envoy/Rust API Gateway using distributed Redis Lua atomic token buckets:
  - **Standard Marketplace App Tier**: `120 req/sec` sustained, `300 req/sec` burst per `(partner_app_id, property_id)`.
  - **Enterprise Channel Manager / PMS Sync Tier**: `500 req/sec` sustained, `1,200 req/sec` burst.
  - **Mission-Critical Edge Hardware Lane (`hal:*`)**: Isolated non-preemptible queue (`2,000 req/sec`) so a runaway BI reporting script can **never** delay a guest door keycard encoding or GMP-3 fiscal POS receipt.
- Standard HTTP response headers on every call: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and `Retry-After`.

#### 3. Strict Mutation Idempotency (`Idempotency-Key` UUIDv4/v7)
- Every `POST`, `PUT`, or `PATCH` endpoint that mutates reservations, folios, payments, stock, or fiscal documents **mandates** an `Idempotency-Key` header:
  1. Gateway computes `SHA-256(partner_id + method + path + canonical_json_body)`.
  2. If key is unseen: acquires a distributed Redis lock (`SET NX EX 30`), executes the transaction inside PostgreSQL, stores the `idempotency_key` + `request_hash` + `status_code` + `response_payload` for `72 hours`, and returns `X-Idempotency-Replayed: false`.
  3. If key is currently in-flight: returns `409 Conflict (IDEMPOTENCY_KEY_IN_FLIGHT)` so the client backs off safely.
  4. If key completed previously with **identical** `request_hash`: returns the cached response immediately (`X-Idempotency-Replayed: true`) with zero duplicate folio charges or double bookings.
  5. If key completed previously with **different** `request_hash`: returns `422 Unprocessable Entity (IDEMPOTENCY_PAYLOAD_MISMATCH)`.

#### 4. Cryptographically Signed Webhooks & Self-Service Dead-Letter Queue (DLQ) Workbench
- **Webhook Envelope & HMAC-SHA256 Signature**:
  - Every webhook delivery includes headers:
    - `X-Panoptesh-Event-Id`: Globally unique UUIDv7 (`evt_0192f4...`)
    - `X-Panoptesh-Event-Type`: e.g., `folio.charge.posted.v1`
    - `X-Panoptesh-Timestamp`: Unix epoch seconds (`1762246000`)
    - `X-Panoptesh-Signature`: `t=1762246000,v1=hex(HMAC_SHA256(webhook_secret, timestamp + "." + raw_json_body))`
  - **Dual-Secret Zero-Downtime Rotation**: Partners can roll secrets with an overlap window (`v1` primary, `v2` secondary signature emitted simultaneously during rotation).
- **Exponential Backoff, Circuit Breaker & DLQ Replay UI**:
  - Delivery timeout = `5,000ms`. Non-`2xx` responses trigger 10 retries with full-jitter exponential backoff: `5s → 15s → 1m → 5m → 15m → 1h → 3h → 6h → 12h → 24h`.
  - If an endpoint fails 50 consecutive deliveries across 30 minutes, its **Circuit Breaker trips (`HALF_OPEN`)** and alerts the partner via email/Slack while queuing events safely in the **Dead-Letter Queue (`webhook_dlq_events`)** for 30 days.
  - Property IT and Partner Developers can inspect exact HTTP request/response traces in the **DLQ Replay Workbench** and trigger filtered bulk replay (`Replay all failed reservation.* events from 14:00 to 16:00 in chronological order`).

---

### 4.2 Complete Catalog of 65 Signed Webhook Events

| # | Event Topic (`event_type`) | Domain | Trigger Condition | Key Payload Attributes |
| :--- | :--- | :--- | :--- | :--- |
| **01** | `reservation.created.v1` | Reservations | New transient, group, or owner booking confirmed | `reservation_id`, `super_pnr_id`, `property_id`, `arrival`, `departure`, `rate_plan_id`, `total_net` |
| **02** | `reservation.modified.v1` | Reservations | Dates, room type, pax count, or rate plan changed | `reservation_id`, `diff_fields[]`, `previous_stay_dates`, `new_stay_dates`, `price_delta` |
| **03** | `reservation.cancelled.v1` | Reservations | Booking cancelled by guest, OTA, or CRO | `reservation_id`, `cancellation_code`, `penalty_amount`, `refund_due`, `cancelled_by` |
| **04** | `reservation.no_show.v1` | Reservations | Night Audit marks arrival as No-Show | `reservation_id`, `business_date`, `no_show_fee_posted`, `allotment_released` |
| **05** | `reservation.waitlist_offered.v1` | Reservations | Inventory opens for a waitlisted guest/owner | `waitlist_id`, `master_profile_id`, `offered_unit_type`, `offer_expires_at` |
| **06** | `reservation.spillover_routed.v1` | Reservations | Sold-out inquiry converted to sister property | `source_property_id`, `target_property_id`, `reservation_id`, `cro_agent_id`, `rescue_bonus` |
| **07** | `group.block.created.v1` | Groups & MICE | New MICE or Tour Operator allotment block created | `group_block_id`, `status` (`DEF/TEN`), `cutoff_date`, `room_grid_json` |
| **08** | `group.block.washed.v1` | Groups & MICE | Automated or manual block wash releases unsold rooms | `group_block_id`, `rooms_released`, `wash_rule_applied`, `remaining_blocked` |
| **09** | `group.rooming_list.imported.v1` | Groups & MICE | Batch rooming list creates child reservations | `group_block_id`, `created_reservation_ids[]`, `unmatched_rows_count` |
| **10** | `checkin.pre_registration.completed.v1` | Check-In/Out | Guest completes web/mobile pre-check-in + KVKK sign | `reservation_id`, `kbs_pre_validated`, `estimated_arrival_time`, `digital_signature_hash` |
| **11** | `checkin.completed.v1` | Check-In/Out | Room assigned & stay status transitions to `IN_HOUSE` | `reservation_id`, `room_id`, `wristband_uids[]`, `keycard_encoded`, `kbs_transmitted_at` |
| **12** | `checkin.room_moved.v1` | Check-In/Out | In-house guest moved to another room/villa | `reservation_id`, `old_room_id`, `new_room_id`, `reason_code`, `locks_rekeyed`, `grms_migrated` |
| **13** | `checkout.initiated.v1` | Check-In/Out | Express/mobile or front-desk checkout started | `reservation_id`, `room_id`, `minibar_audit_status`, `utility_meter_reading_status` |
| **14** | `checkout.completed.v1` | Check-In/Out | Folio zeroed out, keys revoked, KBS departure sent | `reservation_id`, `room_id`, `final_invoice_uuid`, `kbs_checkout_ack` |
| **15** | `profile.golden_record.merged.v1` | MDM & KVKK | Two guest/owner profiles merged into Golden Record | `surviving_master_profile_id`, `deprecated_profile_id`, `confidence_score`, `merged_by` |
| **16** | `profile.kvkk_consent.updated.v1` | MDM & KVKK | Guest updates SMS/Email/Call consent or İYS sync | `master_profile_id`, `legal_entity_vkn`, `channel`, `consent_state`, `iys_transaction_id` |
| **17** | `profile.vip_or_blacklist.flagged.v1` | MDM & KVKK | VIP tier upgraded or security blacklist triggered | `master_profile_id`, `flag_type`, `severity`, `reason_notes` |
| **18** | `folio.created.v1` | Folios & Billing | New guest, master, or non-resident folio opened | `folio_id`, `property_id`, `window_type` (`GUEST/COMPANY/OWNER`), `currency` |
| **19** | `folio.charge.posted.v1` | Folios & Billing | Room, POS, Spa, or utility charge posted to folio | `folio_id`, `line_id`, `department_code`, `net_amount`, `vat_amount`, `accomm_tax_amount` |
| **20** | `folio.charge.routed_intercompany.v1` | Folios & Billing | Sister property outlet charges guest's home resort folio | `source_property_id`, `target_property_id`, `folio_id`, `intercompany_clearing_id`, `amount_try` |
| **21** | `folio.payment.captured.v1` | Folios & Billing | Credit card, cash, EFT, or GMP-3 payment recorded | `folio_id`, `payment_id`, `method`, `amount`, `gmp3_receipt_no`, `bank_auth_code` |
| **22** | `folio.split_or_transferred.v1` | Folios & Billing | Line items transferred between windows or rooms | `source_folio_id`, `target_folio_id`, `transferred_line_ids[]`, `operator_id` |
| **23** | `folio.efatura.issued.v1` | Folios & Billing | GİB e-Fatura or e-Arşiv signed and assigned UUID | `folio_id`, `gib_ettn_uuid`, `invoice_number`, `invoice_type` (`EFATURA/EARSIV`), `pdf_url` |
| **24** | `folio.city_ledger.transferred.v1` | Folios & Billing | Checked-out folio balance moved to Accounts Receivable | `folio_id`, `ar_account_id`, `company_vkn`, `due_date`, `amount_try` |
| **25** | `housekeeping.room_status.changed.v1` | Housekeeping | Room switches between `DIRTY`, `CLEAN`, `INSPECTED`, `OOO` | `property_id`, `room_id`, `old_status`, `new_status`, `attendant_id`, `timestamp` |
| **26** | `housekeeping.discrepancy.detected.v1` | Housekeeping | Sleep/Skip occupancy mismatch between FO and HK | `property_id`, `room_id`, `fo_status`, `hk_physical_status`, `grms_presence_detected` |
| **27** | `housekeeping.minibar.posted.v1` | Housekeeping | Attendant mobile app logs minibar consumption | `room_id`, `reservation_id`, `items_consumed[]`, `folio_line_id` |
| **28** | `housekeeping.turnover_wave.alert.v1` | Housekeeping | Mass timeshare check-out wave SLA falls behind target | `property_id`, `wave_date`, `pending_villas_count`, `minutes_behind_sla` |
| **29** | `maintenance.work_order.created.v1` | Engineering | Preventive or guest-reported defect ticket opened | `work_order_id`, `room_id`, `asset_id`, `priority`, `category`, `blocks_room_inventory` |
| **30** | `maintenance.work_order.resolved.v1` | Engineering | Technician closes repair and releases room back to HK | `work_order_id`, `room_id`, `parts_used[]`, `downtime_minutes`, `resolved_by` |
| **31** | `spa.appointment.booked.v1` | Spa & Medical | Massage, thermal cabin, or FTR session scheduled | `appointment_id`, `property_id`, `guest_id`, `therapist_id`, `cabin_id`, `start_at`, `end_at` |
| **32** | `spa.appointment.checked_in.v1` | Spa & Medical | Guest scans wristband at spa reception/turnstile | `appointment_id`, `cabin_id`, `vital_signs_cleared`, `contraindication_override` |
| **33** | `spa.appointment.completed.v1` | Spa & Medical | Session completed; triggers cabin sanitization & commission | `appointment_id`, `therapist_commission_try`, `consumables_deducted[]`, `sanitization_task_id` |
| **34** | `medical.ftr_prescription.approved.v1` | Spa & Medical | Physician signs FTR/rehabilitation treatment protocol | `prescription_id`, `patient_profile_id`, `doctor_id`, `session_count`, `allowed_thermal_zones[]` |
| **35** | `thermal.turnstile.access_denied.v1` | Spa & Medical | Turnstile blocks entry (expired pass, gender mismatch, medical block) | `turnstile_id`, `wristband_uid`, `denial_reason` (`MEDICAL_CONTRAINDICATION/NO_ENTITLEMENT`) |
| **36** | `pos.check.opened.v1` | F&B POS | Table or bar tab opened in restaurant/cafe | `check_id`, `outlet_id`, `table_no`, `covers`, `waiter_id` |
| **37** | `pos.kds.order_fired.v1` | F&B POS | Course fired to kitchen/bar KDS screens | `check_id`, `kds_station_id`, `course_number`, `items[]`, `allergy_warnings[]` |
| **38** | `pos.kds.order_bumped.v1` | F&B POS | Chef bumps completed dish on KDS; alerts runner | `check_id`, `kds_station_id`, `prep_duration_seconds`, `runner_notified` |
| **39** | `pos.check.closed.v1` | F&B POS | Check settled via GMP-3 cash/card, wristband, or room charge | `check_id`, `outlet_id`, `total_gross`, `settlement_mode`, `gmp3_z_no`, `gmp3_receipt_no` |
| **40** | `pos.void_or_comp.authorized.v1` | F&B POS | Post-fire void, waste, or manager complimentary applied | `check_id`, `item_id`, `void_reason`, `cost_amount_try`, `authorized_by_manager_id` |
| **41** | `wms.stock.below_par.v1` | WMS & Purchasing | Depot stock drops below reorder point (`Min Par`) | `warehouse_id`, `sku_id`, `current_qty`, `min_par_qty`, `auto_pr_created_id` |
| **42** | `wms.interproperty_transfer.shipped.v1` | WMS & Purchasing | Truck leaves central depot with GİB e-İrsaliye | `transfer_id`, `from_property_id`, `to_property_id`, `eirsaliye_uuid`, `lines[]` |
| **43** | `wms.interproperty_transfer.received.v1` | WMS & Purchasing | Receiving property confirms count; logs variances | `transfer_id`, `received_by`, `discrepancy_lines[]`, `intercompany_invoice_uuid` |
| **44** | `wms.cold_chain.breach.v1` | WMS & Purchasing | Meat/dairy/medical fridge exceeds temperature threshold | `sensor_id`, `warehouse_id`, `recorded_temp_c`, `max_allowed_c`, `duration_minutes` |
| **45** | `procurement.rebate_tier.crossed.v1` | WMS & Purchasing | Group purchasing volume hits new *Ciro Primi* rebate tier | `framework_contract_id`, `supplier_vkn`, `new_tier_pct`, `retroactive_rebate_accrued_try` |
| **46** | `devremulk.contract.signed.v1` | Deeded Timeshare | New *Devremülk* sales contract executed at sales office | `contract_id`, `buyer_profile_id`, `parcel_unit_id`, `week_no`, `total_price_try`, `cooling_off_ends` |
| **47** | `devremulk.cooling_off.expired.v1` | Deeded Timeshare | 14-day statutory right of withdrawal (*Cayma Hakkı*) passes | `contract_id`, `commission_released`, `revenue_recognition_eligible` |
| **48** | `devremulk.tapu.transferred.v1` | Deeded Timeshare | Official title deed (*Tapu*) registered to owner | `contract_id`, `tapu_takbis_ref`, `ada`, `parsel`, `bagimsiz_bolum`, `period_code` |
| **49** | `devremulk.senet.overdue.v1` | Deeded Timeshare | Promissory note (*Senet*) installment passes maturity unpaid | `senet_id`, `contract_id`, `owner_profile_id`, `amount_due`, `days_overdue`, `reservation_lock_active` |
| **50** | `devremulk.aidat.invoiced.v1` | Deeded Timeshare | Annual maintenance fee (*Yıllık Aidat*) accrued & billed | `aidat_period_year`, `unit_deed_id`, `owner_profile_id`, `amount_try`, `due_date` |
| **51** | `devremulk.week.deposited_to_points.v1` | Deeded Timeshare | Owner converts deeded week into Holding ClubPoints | `deed_id`, `year`, `week_no`, `minted_points`, `book_value_try`, `issuing_entity_id` |
| **52** | `clubpoints.redeemed.intercompany.v1` | Loyalty Clearing | Member burns ClubPoints at sister property/clinic | `redemption_id`, `issuing_entity_id`, `redeeming_entity_id`, `points_burned`, `reimbursement_try` |
| **53** | `giftcard.transacted.v1` | Loyalty Clearing | Multi-property gift card issued, reloaded, or redeemed | `giftcard_code_hash`, `action` (`ISSUE/REDEEM`), `property_id`, `amount_try`, `remaining_balance` |
| **54** | `holding.intercompany.netted.v1` | Holding Finance | Month-end bilateral `Due-To / Due-From` settlement completed | `period_month`, `creditor_entity_id`, `debtor_entity_id`, `net_amount_try`, `settlement_efatura_uuid` |
| **55** | `holding.night_audit.completed.v1` | Holding Finance | Property finishes Night Audit & rolls business date | `property_id`, `closed_business_date`, `next_business_date`, `total_room_rev_try`, `z_report_balanced` |
| **56** | `iot.grms.room_state_changed.v1` | IoT & BMS | Smart room KNX reports occupancy, window open, or DND/MUR | `room_id`, `occupied_sensor`, `window_open`, `hvac_mode`, `setpoint_c`, `dnd_active`, `mur_active` |
| **57** | `iot.grms.sos_alarm.triggered.v1` | IoT & BMS | Bathroom/bedside emergency pull-cord activated | `room_id`, `zone`, `guest_name`, `medical_risk_level`, `triggered_at` |
| **58** | `iot.pool.water_quality_alert.v1` | IoT & BMS | Thermal pool ORP, pH, or free chlorine drifts out of spec | `pool_id`, `ph_value`, `free_chlorine_ppm`, `orp_mv`, `temp_c`, `auto_dosing_status` |
| **59** | `iot.geothermal.well_telemetry.v1` | IoT & BMS | Wellhead SCADA reports pressure/flow/re-injection anomaly | `well_id`, `extraction_m3h`, `reinjection_m3h`, `supply_temp_c`, `scaling_pressure_bar` |
| **60** | `iot.utility_meter.checkout_read.v1` | IoT & BMS | Automated M-Bus or OCR reads villa electric/water/heat meters | `room_id`, `reservation_id`, `kwh_consumed`, `water_m3_consumed`, `calculated_charge_try` |
| **61** | `hal.device.offline_alert.v1` | Edge HAL | Fiscal POS, keycard encoder, or turnstile drops offline | `device_id`, `property_id`, `device_type`, `last_heartbeat_at`, `fallback_device_id` |
| **62** | `hal.gmp3.z_report_closed.v1` | Edge HAL | Turkish YN ÖKC fiscal terminal prints daily Z-Report | `device_id`, `okc_serial_no`, `z_no`, `cash_total`, `credit_total`, `vat_breakdown_json` |
| **63** | `hal.lock.key_encoded.v1` | Edge HAL | Physical RFID card/wristband or BLE mobile key issued | `lock_system`, `room_id`, `encoder_id`, `key_uid`, `valid_from`, `valid_until` |
| **64** | `hal.esl.buffet_tags_synced.v1` | Edge HAL | E-Ink buffet/shelf labels updated with allergens/prices | `outlet_id`, `meal_period`, `tags_updated_count`, `failed_tag_ids[]` |
| **65** | `security.sod_override.executed.v1` | Governance | Manager uses 2FA/PIN override for restricted financial action | `property_id`, `action_type`, `operator_id`, `approver_id`, `amount_try`, `reason` |

---

### 4.3 Core 40 Open API Endpoints (`/api/v1/...`)

| # | Method & Endpoint Path | Domain | Required OAuth Scope | Key Request / Response Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **01** | `GET /v1/holding/entities` | Holding | `holding:entities:read` | Lists all Legal Entities (`VKN`), Brands, and Properties in the Holding graph |
| **02** | `POST /v1/holding/properties/provision` | Provisioning | `holding:provision:write` | Triggers the 12-Step Zero-Code Property Launchpad from Blueprint `BP-01..04` |
| **03** | `GET /v1/holding/consolidation/trial-balance` | Holding Finance | `holding:gl:read` | Returns consolidated USALI 12 + Turkish THP Trial Balance & Elimination lines |
| **04** | `POST /v1/holding/intercompany/settle` | Clearinghouse | `holding:clearing:write` | Executes bilateral `Due-To / Due-From` netting & dispatches GİB Settlement e-Fatura |
| **05** | `GET /v1/profiles/golden-record` | MDM & KVKK | `mdm:profiles:read` | Resolves guest/owner by TCKN, phone, or `master_profile_id` with Ring 0–3 filtering |
| **06** | `POST /v1/profiles/{id}/kvkk-consents` | MDM & KVKK | `mdm:consents:write` | Updates per-`VKN` marketing consent and pushes real-time sync to Turkish İYS |
| **07** | `POST /v1/profiles/households/link` | MDM & KVKK | `mdm:households:write` | Links family members with ClubPoints & owner-week delegation rules |
| **08** | `GET /v1/cro/availability/multi-property` | CRO & Inventory | `pms:availability:read` | Returns unified availability, BAR, ClubPoints & Spillover Match Scores across properties |
| **09** | `POST /v1/reservations` | Reservations | `pms:reservations:write` | Creates single or multi-segment (`super_pnr_id`) booking (`Idempotency-Key` required) |
| **10** | `PATCH /v1/reservations/{id}` | Reservations | `pms:reservations:write` | Modifies stay dates, occupants, rate plan, or special service requests (`SSR`) |
| **11** | `POST /v1/reservations/{id}/cancel` | Reservations | `pms:reservations:write` | Cancels booking, applies cancellation policy fee, and triggers refund/point return |
| **12** | `POST /v1/reservations/{id}/checkin` | Front Desk | `pms:checkin:write` | Assigns room, validates KBS identity, triggers GRMS pre-cool & encodes RFID wristband |
| **13** | `POST /v1/reservations/{id}/checkout` | Front Desk | `pms:checkout:write` | Verifies zero balance, bills villa utility meters, revokes keys & transmits KBS exit |
| **14** | `GET /v1/folios/{id}` | Folios & Billing | `folio:read` | Retrieves multi-window folio lines, tax breakdown (`KDV + KV`), and balance |
| **15** | `POST /v1/folios/{id}/charges` | Folios & Billing | `folio:postings:write` | Posts charge or cross-property inter-company charge (`Idempotency-Key` required) |
| **16** | `POST /v1/folios/{id}/payments` | Folios & Billing | `folio:payments:write` | Records Virtual POS, cash, wire, or triggers local GMP-3 payment terminal |
| **17** | `POST /v1/folios/{id}/issue-einvoice` | Folios & Billing | `folio:einvoice:write` | Generates and signs GİB e-Fatura or e-Arşiv invoice for the folio window |
| **18** | `GET /v1/housekeeping/rooms` | Housekeeping | `hk:rooms:read` | Lists real-time HK status, FO status, GRMS presence, and turnover priority score |
| **19** | `PATCH /v1/housekeeping/rooms/{id}/status` | Housekeeping | `hk:rooms:write` | Updates room cleaning state (`DIRTY → CLEAN → INSPECTED`) and logs attendant duration |
| **20** | `POST /v1/maintenance/work-orders` | Engineering | `eng:workorders:write` | Creates maintenance ticket and optionally places room/cabin on `Out of Order (OOO)` |
| **21** | `GET /v1/spa/slots` | Spa & Medical | `spa:availability:read` | Queries simultaneous availability of Therapist + Treatment Cabin + Equipment |
| **22** | `POST /v1/spa/appointments` | Spa & Medical | `spa:appointments:write` | Books treatment or FTR session; enforces medical contraindication checks |
| **23** | `POST /v1/medical/prescriptions` | Spa & Medical | `med:prescriptions:write` | Doctor-only endpoint to prescribe FTR sessions & whitelist thermal turnstile zones |
| **24** | `POST /v1/pos/checks` | F&B POS | `pos:checks:write` | Opens POS check, validates UAI wristband entitlements & fires courses to KDS |
| **25** | `POST /v1/pos/checks/{id}/settle` | F&B POS | `pos:checks:settle` | Settles POS check via room charge, prepaid wristband wallet, or GMP-3 terminal |
| **26** | `GET /v1/wms/stock-levels` | WMS & Depot | `wms:inventory:read` | Returns real-time stock quantities, batch expiry dates, and FIFO/WAC valuation |
| **27** | `POST /v1/wms/interproperty-transfers` | WMS & Depot | `wms:transfers:write` | Creates inter-property stock transfer and dispatches GİB e-İrsaliye |
| **28** | `POST /v1/procurement/framework-calloffs` | Procurement | `proc:orders:write` | Places property call-off purchase order against Holding Framework Contract |
| **29** | `GET /v1/devremulk/deeds` | Timeshare | `devremulk:deeds:read` | Queries *Devremülk* deeds (`Ada/Parsel/Period`), Aidat status, and promissory notes |
| **30** | `POST /v1/devremulk/deeds/{id}/deposit-points` | Timeshare | `devremulk:points:write` | Converts owner's deeded week into ClubPoints and posts `380.90` liability journal |
| **31** | `POST /v1/loyalty/clubpoints/redeem` | Clearinghouse | `loyalty:points:write` | Burns ClubPoints at any property/clinic and calculates $R_{\text{inter}}$ reimbursement |
| **32** | `POST /v1/loyalty/giftcards/transact` | Clearinghouse | `loyalty:giftcards:write` | Issues, reloads, or redeems multi-property stored-value gift cards |
| **33** | `GET /v1/iot/rooms/{id}/telemetry` | IoT & BMS | `iot:grms:read` | Reads room temperature, humidity, HVAC state, window contact, and utility meters |
| **34** | `POST /v1/iot/rooms/{id}/command` | IoT & BMS | `iot:grms:write` | Sends KNX/BACnet command to set room HVAC scene (`WELCOME`, `ECO`, `VACANT`) |
| **35** | `GET /v1/iot/pools/telemetry` | IoT & BMS | `iot:scada:read` | Returns live thermal/swimming pool pH, ORP, free chlorine, and geothermal flow |
| **36** | `POST /v1/hal/locks/encode` | Edge HAL | `hal:locks:write` | Instructs Edge Bridge to encode RFID keycard/wristband or issue mobile BLE key |
| **37** | `POST /v1/hal/gmp3/print-receipt` | Edge HAL | `hal:gmp3:write` | Sends signed fiscal basket to paired Ingenico/Beko/Hugin YN ÖKC terminal |
| **38** | `POST /v1/hal/esl/sync-outlet` | Edge HAL | `hal:esl:write` | Pushes menu item names, allergens, calories & prices to Pricer/Hanshow E-Ink tags |
| **39** | `POST /v1/webhooks/subscriptions` | Developer Hub | `webhooks:manage` | Registers partner webhook URL, event filters, and generates dual HMAC secrets |
| **40** | `POST /v1/webhooks/dlq/replay` | Developer Hub | `webhooks:manage` | Replays selected failed webhook events from the Dead-Letter Queue |

---

## Section 5: Universal Edge Hardware HAL (Hardware Abstraction Layer) & Certified Driver Matrix

Cloud-only hospitality systems fail catastrophically when a resort's fiber internet line is severed by roadwork or winter storms in Bolu: guests cannot unlock doors, bars cannot print Turkish fiscal receipts, and thermal turnstiles freeze.

Panoptesh solves this via **`panoptesh-hald` (Panoptesh Universal Edge Hardware Daemon)**—a zero-dependency, memory-safe **Rust/Go daemon** deployed on two redundant local mini-servers (Active/Passive VRRP cluster) inside each property's LAN. `panoptesh-hald` maintains persistent mTLS WebSockets to Panoptesh Cloud while housing an embedded **SQLite WAL Offline Survival Queue** and local drivers for all 5 hardware classes.

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                       PANOPTESH CLOUD CORE (mTLS / WSS)                                   │
└────────────────────────────────────────────────────┬─────────────────────────────────────────────────────┘
                                                     │ (Survives WAN Cutover via Local SQLite WAL Queue)
┌────────────────────────────────────────────────────▼─────────────────────────────────────────────────────┐
│                     PANOPTESH EDGE HARDWARE DAEMON (`panoptesh-hald` Active/Passive HA)                    │
│   ┌──────────────────┬────────────────────┬────────────────────┬───────────────────┬─────────────────┐   │
│   │  Lock & Access   │  Turkish Fiscal    │  ID / Passport     │  Smart Room GRMS  │  POS Scales,    │   │
│   │  Driver Trait    │  GMP-3 Trait       │  OCR + NFC Trait   │  & SCADA Trait    │  KDS & ESL Trait│   │
└───┴────────┬─────────┴─────────┬──────────┴─────────┬──────────┴─────────┬─────────┴────────┬────────┘───┘
             ▼                   ▼                    ▼                    ▼                  ▼
      • Salto Space       • Ingenico 5000      • Desko Penta        • Siemens KNX      • Bizerba / Digi
      • Assa Visionline   • Beko 300TR/X30     • Regula 7024M       • Prominent Pool   • Epson TM-T88
      • Özdisan Turnstile • Hugin / Paygo      • Thales CR5400      • Grundfos SCADA   • Pricer E-Ink
```

### 5.1 Certified Hardware Driver Matrix & Offline Fallback Specification

| Hardware Category | Vendor & Models | Wire Protocol & Transport | Core Operations Supported | Offline / Degraded Fallback Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **1A. Electronic Door Locks** | **Salto** Space / ProAccess<br>**Assa Abloy** Visionline<br>**Dormakaba** Ambiance<br>**Häfele** Dialock | Salto `SHIP` (XML/TCP `8100`), Visionline REST/PMI SOAP, Dialock `TLI` TCP, BLE Mobile Key SDK | • New Check-In Key (`CN`)<br>• Duplicate/Joiner Key (`CC`)<br>• One-Shot / Checkout Extend<br>• Instant Key Revocation (`CA`)<br>• Multi-Door Villa + Thermal Zone Matrix | If Cloud WAN is down, Front Desk PWA talks directly to local `panoptesh-hald` over LAN (`https://edge.local:8443`) to encode Mifare DESFire EV3 cards/wristbands; syncs audit log on WAN restore. |
| **1B. Optical & Tripod Turnstiles** | **Özdisan**, **Tansa**, **Boon Edam** (Spa, Thermal Pools, Kids Club, Staff Dining) | Wiegand 26/34-bit, OSDP v2 (`RS-485` AES-128), Modbus TCP Dry-Contact Relay (`< 150ms` budget) | • Read Wristband UID<br>• Check Age/Gender/Medical/Aidat Debt<br>• Decrement Package Session<br>• Fire Green Relay (`500ms`) + RGB LED / Buzzer | `panoptesh-hald` caches an encrypted **Local Entitlement Bloom Filter + SQLite Replica** refreshed every 30s; turnstile decisions take `< 45ms` locally even with zero internet. |
| **2. Turkish Fiscal Cash Registers (YN ÖKC)** | **Ingenico** Move/Desk 5000<br>**Beko** 300TR / X30TR<br>**Hugin** Tiger T300<br>**Paygo** / **Profilo** | GİB **GMP-3** Wired USB/RS-232 & Ethernet TCP/IP (`TLV` Frame + `SHA-256` + `3DES/AES` Session Pairing) | • Cryptographic Terminal Pairing<br>• Dept Tax Mapping (`10%/20%`)<br>• Split Payment (`Credit + Cash + Multinet/Sodexo`)<br>• e-Fatura Info Slip (*Bilgi Fişi*)<br>• Auto Z-Report Reconciliation | If primary terminal jams or loses battery, `panoptesh-hald` transparently reroutes the POS basket to the declared `backup_device_id` at the same bar counter within `1.5s`. |
| **3. Passport & Turkish ID Scanners** | **Desko** Penta Scanner<br>**Regula** 7024M<br>**Thales Gemalto** CR5400 | USB HID / WebUSB / Local `panoptesh-hald` WebSocket (`WSS` on `localhost:9220`) | • Visible/IR/UV Optical Capture<br>• ICAO 9303 MRZ Parsing<br>• NFC Chip (`BAC/PACE`) Read<br>• Auto-Masking (`KVKK` stamp) & KBS XML Packaging | If NFC chip is damaged, falls back seamlessly to Optical MRZ + VIZ OCR; if WAN to Police/Jandarma KBS is down, queues encrypted KBS payload in local SQLite for automatic retry every 60s. |
| **4A. Smart Room GRMS & Villa Metering** | **Siemens** Gamma KNX<br>**Schneider** EcoStruxure<br>**ABB** i-bus KNX<br>**Kamstrup / Baylan** M-Bus | KNXnet/IP Routing/Tunneling (`UDP 3671`), BACnet/IP (`UDP 47808`), Wired/Wireless M-Bus (`EN 13757`) | • Check-In Welcome Scene (`22°C`)<br>• Unoccupied Eco Setback (`18°C/26°C`)<br>• Balcony Door Open HVAC Cut-off<br>• Live DND/MUR & Bathroom SOS<br>• Villa Electric/Water/Heat Pulse Read | KNX room controllers execute local autonomous logic (balcony door cut-off, master card switch, SOS local corridor siren) in hardware even if LAN switch fails. |
| **4B. Pool Chemistry & Geothermal SCADA** | **Prominent** Dulcomarin 3<br>**Grundfos** CUE / MPC<br>**Siemens** S7-1500 PLC | Modbus TCP (`TCP 502`), OPC-UA (`TCP 4840`) | • 60-second poll of Pool pH (`7.2–7.6`), Free Chlorine (`1.0–3.0 ppm`), ORP (`>= 700 mV`), Temp<br>• Geothermal Well Extraction vs Re-injection Flow & Pressure | If pH or chlorine crosses safety bounds, PLC triggers hardware dosing interlock immediately and `panoptesh-hald` fires local SMS/siren + `iot.pool.water_quality_alert.v1`. |
| **5. POS Scales, Kitchen Printers & E-Ink Buffet Tags** | **Bizerba / Digi / CAS** Scales<br>**Epson** TM-T88 / **Bixolon**<br>**Pricer / Hanshow** 4-Color ESL | RS-232/TCP Weight Stream + EAN-13 (`27-29` prefix); ESC/POS (`TCP 9100`); Pricer Optical/Sub-GHz Base Station API | • Live Tare + Stable Weight capture<br>• Weighted Barcode Parse (`27 + SKU(5) + Weight_g(5) + Check(1)`)<br>• Kitchen Printer Auto-Failover<br>• Buffet E-Ink Allergen/Calorie Sync | If Kitchen Hot-Line Printer #1 reports `PAPER_OUT` or `OFFLINE`, `panoptesh-hald` immediately reprints the ticket on Kitchen Printer #2 with a bold `*** REROUTED FROM HOT-LINE #1 ***` banner. |

---

### 5.2 Production PostgreSQL DDL Schema (8 Enterprise Multi-Property, Clearing, API & HAL Tables)

```sql
-- =============================================================================
-- MIGRATION: 20261104_027_multi_property_holding_clearing_api_hal.sql
-- =============================================================================

-- 1. HOLDING LEGAL ENTITIES (A.Ş. / Ltd. Şti. Tax & GİB Boundaries)
CREATE TABLE holding_legal_entities (
    legal_entity_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    holding_id              UUID NOT NULL,
    entity_code             VARCHAR(24) NOT NULL UNIQUE,           -- e.g., 'NARVEN_AS', 'ASHVIN_LTD'
    legal_title             VARCHAR(255) NOT NULL,
    tax_office              VARCHAR(120) NOT NULL,
    vkn                     CHAR(10) NOT NULL UNIQUE,              -- 10-digit Turkish Tax ID
    mersis_no               CHAR(16) NOT NULL UNIQUE,
    functional_currency     CHAR(3) NOT NULL DEFAULT 'TRY',
    ownership_percentage    NUMERIC(5,2) NOT NULL DEFAULT 100.00 CHECK (ownership_percentage > 0 AND ownership_percentage <= 100),
    consolidation_method    VARCHAR(24) NOT NULL DEFAULT 'FULL_CONSOLIDATION'
                            CHECK (consolidation_method IN ('FULL_CONSOLIDATION', 'EQUITY_METHOD', 'ELIMINATION_VEHICLE')),
    gib_integrator_code     VARCHAR(40) NOT NULL,
    efatura_prefix          CHAR(3) NOT NULL,                      -- e.g., 'NRV'
    earsiv_prefix           CHAR(3) NOT NULL,                      -- e.g., 'NRA'
    eirsaliye_prefix        CHAR(3) NOT NULL,                      -- e.g., 'NRI'
    iys_brand_code          VARCHAR(64),                           -- Turkish İYS Brand Code per VKN
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. MULTI-PROPERTY TENANT REGISTRY & BLUEPRINT GOVERNANCE
CREATE TABLE enterprise_properties (
    property_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    legal_entity_id         UUID NOT NULL REFERENCES holding_legal_entities(legal_entity_id),
    property_code           VARCHAR(24) NOT NULL UNIQUE,           -- e.g., 'NRV-BOLU-01', 'ASH-ANK-01'
    property_name           VARCHAR(160) NOT NULL,
    blueprint_code          VARCHAR(16) NOT NULL
                            CHECK (blueprint_code IN ('BP-01_THERMAL_TIMESHARE', 'BP-02_COASTAL_UAI', 'BP-03_MED_CLINIC', 'BP-04_URBAN_MICE')),
    current_business_date   DATE NOT NULL,
    timezone                VARCHAR(64) NOT NULL DEFAULT 'Europe/Istanbul',
    kbs_facility_code       VARCHAR(64),                           -- Police / Jandarma KBS ID
    geo_lat                 NUMERIC(9,6),
    geo_lng                 NUMERIC(9,6),
    spillover_cluster_code  VARCHAR(32),                           -- Groups nearby sister properties for CRO spillover
    constant_panel_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
    operational_status      VARCHAR(24) NOT NULL DEFAULT 'PROVISIONING'
                            CHECK (operational_status IN ('PROVISIONING', 'SIMULATION', 'LIVE_PRODUCTION', 'SUSPENDED')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_enterprise_properties_entity ON enterprise_properties(legal_entity_id);
CREATE INDEX idx_enterprise_properties_cluster ON enterprise_properties(spillover_cluster_code);

-- 3. FEDERATED MASTER IDENTITY GOLDEN RECORD & PER-ENTITY KVKK CONSENT
CREATE TABLE mdm_master_profiles (
    master_profile_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id            UUID,
    household_role          VARCHAR(24) DEFAULT 'PRIMARY'
                            CHECK (household_role IN ('PRIMARY', 'SPOUSE', 'CHILD', 'PARENT', 'AUTHORIZED_GUEST')),
    tckn_blind_index        CHAR(64) UNIQUE,                       -- HMAC-SHA256 salted hash for O(1) lookup
    tckn_encrypted          BYTEA,                                 -- AES-256-GCM encrypted TCKN
    passport_blind_index    CHAR(64),
    first_name              VARCHAR(100) NOT NULL,
    last_name               VARCHAR(100) NOT NULL,
    birth_date              DATE,
    mobile_e164             VARCHAR(24),
    email_normalized        VARCHAR(180),
    vip_tier                VARCHAR(24) NOT NULL DEFAULT 'STANDARD',
    dietary_life_safety_tags TEXT[] NOT NULL DEFAULT '{}',         -- Ring 0 shared safety alerts
    hospitality_preferences JSONB NOT NULL DEFAULT '{}'::jsonb,    -- Ring 1 preferences
    kvkk_entity_consents    JSONB NOT NULL DEFAULT '{}'::jsonb,    -- Ring 2: keyed by VKN -> {sms, email, call, iys_tx_id}
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_mdm_profiles_household ON mdm_master_profiles(household_id);
CREATE INDEX idx_mdm_profiles_mobile ON mdm_master_profiles(mobile_e164);

-- 4. INTER-COMPANY CLUBPOINTS, GIFT CARD & FOLIO CLEARINGHOUSE LEDGER (DUE-TO / DUE-FROM)
CREATE TABLE intercompany_clearing_ledger (
    clearing_tx_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tx_type                 VARCHAR(32) NOT NULL
                            CHECK (tx_type IN ('CLUBPOINTS_REDEMPTION', 'GIFTCARD_REDEMPTION', 'CROSS_PROPERTY_FOLIO_CHARGE', 'COMMISSARY_TRANSFER', 'SHARED_LABOR_ALLOCATION')),
    issuing_entity_id       UUID NOT NULL REFERENCES holding_legal_entities(legal_entity_id),
    issuing_property_id     UUID NOT NULL REFERENCES enterprise_properties(property_id),
    redeeming_entity_id     UUID NOT NULL REFERENCES holding_legal_entities(legal_entity_id),
    redeeming_property_id   UUID NOT NULL REFERENCES enterprise_properties(property_id),
    master_profile_id       UUID REFERENCES mdm_master_profiles(master_profile_id),
    source_reference_id     UUID NOT NULL,                         -- Folio line ID, Spa Appointment ID, or Transfer ID
    business_date           DATE NOT NULL,
    points_burned           INTEGER NOT NULL DEFAULT 0,
    released_liability_try  NUMERIC(14,2) NOT NULL DEFAULT 0.00,   -- Book value released from 380.90
    redeeming_occ_pct       NUMERIC(5,2),                          -- Occupancy % at redeeming property on service date
    public_bar_net_try      NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    floor_cost_try          NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    reimbursement_net_try   NUMERIC(14,2) NOT NULL,                -- Computed R_inter = max(Floor_Cost, alpha * BAR)
    vat_rate_pct            NUMERIC(5,2) NOT NULL DEFAULT 20.00,
    vat_amount_try          NUMERIC(14,2) NOT NULL,
    settlement_status       VARCHAR(24) NOT NULL DEFAULT 'PENDING_NETTING'
                            CHECK (settlement_status IN ('PENDING_NETTING', 'NETTED_INVOICED', 'SETTLED_PAID', 'DISPUTED')),
    settlement_efatura_uuid UUID,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_ic_clearing_entities_date ON intercompany_clearing_ledger(issuing_entity_id, redeeming_entity_id, business_date, settlement_status);

-- 5. GROUP PROCUREMENT FRAMEWORK CONTRACTS & RETROACTIVE REBATE TIERS (CİRO PRİMİ)
CREATE TABLE group_framework_contracts (
    framework_contract_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    holding_id              UUID NOT NULL,
    contract_number         VARCHAR(40) NOT NULL UNIQUE,
    supplier_vkn            CHAR(10) NOT NULL,
    supplier_title          VARCHAR(200) NOT NULL,
    valid_from              DATE NOT NULL,
    valid_until             DATE NOT NULL,
    currency                CHAR(3) NOT NULL DEFAULT 'TRY',
    price_ceiling_catalog   JSONB NOT NULL DEFAULT '[]'::jsonb,    -- [{sku_id, max_unit_price, indexation_rule}]
    rebate_tiers_json       JSONB NOT NULL DEFAULT '[]'::jsonb,    -- [{min_volume_try, max_volume_try, retroactive_pct}]
    cumulative_spend_try    NUMERIC(16,2) NOT NULL DEFAULT 0.00,
    accrued_rebate_try      NUMERIC(16,2) NOT NULL DEFAULT 0.00,
    status                  VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. OPEN API OAUTH 2.1 CLIENTS & MUTATION IDEMPOTENCY REGISTRY
CREATE TABLE open_api_idempotency_keys (
    idempotency_key         UUID NOT NULL,
    partner_client_id       UUID NOT NULL,
    http_method             VARCHAR(10) NOT NULL,
    endpoint_path           VARCHAR(255) NOT NULL,
    request_sha256          CHAR(64) NOT NULL,
    execution_state         VARCHAR(16) NOT NULL DEFAULT 'IN_FLIGHT'
                            CHECK (execution_state IN ('IN_FLIGHT', 'COMPLETED', 'FAILED_RETRYABLE')),
    http_status_code        SMALLINT,
    response_headers_json   JSONB,
    response_body_json      JSONB,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at              TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '72 hours'),
    PRIMARY KEY (partner_client_id, idempotency_key)
);
CREATE INDEX idx_api_idempotency_expiry ON open_api_idempotency_keys(expires_at);

-- 7. SIGNED WEBHOOK SUBSCRIPTIONS & DEAD-LETTER QUEUE (DLQ) WORKBENCH
CREATE TABLE webhook_delivery_dlq (
    dlq_entry_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id         UUID NOT NULL,
    partner_client_id       UUID NOT NULL,
    property_id             UUID NOT NULL REFERENCES enterprise_properties(property_id),
    event_id                UUID NOT NULL,
    event_type              VARCHAR(80) NOT NULL,                  -- e.g., 'folio.charge.posted.v1'
    target_url              TEXT NOT NULL,
    payload_json            JSONB NOT NULL,
    signature_header        TEXT NOT NULL,
    attempt_count           SMALLINT NOT NULL DEFAULT 1,
    last_http_status        SMALLINT,
    last_error_excerpt      TEXT,
    next_retry_at           TIMESTAMPTZ,
    dlq_state               VARCHAR(24) NOT NULL DEFAULT 'RETRY_SCHEDULED'
                            CHECK (dlq_state IN ('RETRY_SCHEDULED', 'DEAD_LETTER_PARKED', 'REPLAYED_SUCCESS', 'DISCARDED')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_webhook_dlq_schedule ON webhook_delivery_dlq(dlq_state, next_retry_at) WHERE dlq_state = 'RETRY_SCHEDULED';
CREATE INDEX idx_webhook_dlq_property_event ON webhook_delivery_dlq(property_id, event_type, created_at);

-- 8. UNIVERSAL EDGE HARDWARE HAL REGISTRY & OFFLINE TELEMETRY HEARTBEATS
CREATE TABLE edge_hal_devices (
    device_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id             UUID NOT NULL REFERENCES enterprise_properties(property_id),
    edge_daemon_node_id     VARCHAR(64) NOT NULL,                  -- e.g., 'narven-bolu-hald-01'
    device_category         VARCHAR(32) NOT NULL
                            CHECK (device_category IN ('DOOR_LOCK_ENCODER', 'OPTICAL_TURNSTILE', 'FISCAL_GMP3_OKC', 'PASSPORT_NFC_READER', 'GRMS_KNX_GATEWAY', 'POOL_SCADA_PLC', 'POS_SCALE', 'KDS_PRINTER', 'ESL_BASE_STATION')),
    vendor_driver           VARCHAR(48) NOT NULL,                  -- e.g., 'SALTO_SHIP', 'INGENICO_GMP3', 'DESKO_PENTA'
    device_name             VARCHAR(120) NOT NULL,
    ip_address              INET,
    port_or_serial_path     VARCHAR(80),
    hardware_serial_no      VARCHAR(80),                           -- e.g., YN ÖKC Sicil No 'JB20123456'
    fallback_device_id      UUID REFERENCES edge_hal_devices(device_id),
    driver_config_json      JSONB NOT NULL DEFAULT '{}'::jsonb,
    connection_status       VARCHAR(20) NOT NULL DEFAULT 'ONLINE'
                            CHECK (connection_status IN ('ONLINE', 'DEGRADED', 'OFFLINE_LAN_SURVIVAL', 'FAULT')),
    last_heartbeat_at       TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_edge_hal_property_cat ON edge_hal_devices(property_id, device_category, connection_status);
```

---

### 5.3 Architectural Retrospective & Key Design Decisions

1. **Why Arm's-Length Dynamic Inter-Company Reimbursement ($R_{\text{inter}} = \max(C_{\text{floor}}, \alpha \cdot \text{BAR}_t)$) is Non-Negotiable**:
   - In Turkish hospitality holdings where *Devremülk* sales and maintenance fees reside in Entity A (`Narven A.Ş.`) while urban wellness clinics or partner coastal hotels reside in Entity B (`Ashvin Ltd. Şti.`), arbitrary or zero-cost point redemptions violate **Turkish Corporate Tax Law (KVK Art. 13 — *Transfer Fiyatlandırması Yoluyla Örtülü Kazanç Dağıtımı*)**. By enforcing a Departmental Variable Cost Floor ($C_{\text{floor}}$) plus an occupancy-sensitive BAR multiplier and automating the monthly net **GİB e-Fatura** and `136/336` *Mahsup Fişi*, both legal entities maintain audit-proof statutory books while the Holding Consolidation Engine eliminates internal margins at the group level in one click.
2. **Why `panoptesh-hald` Uses a Local LAN Survival Architecture**:
   - Resort campuses spanning hundreds of acres of forest (like Narven Bolu) require sub-150ms turnstile actuation, uninterrupted GMP-3 fiscal printing, and keycard encoding even during regional telecom outages. Deploying the lightweight Rust/Go `panoptesh-hald` daemon with a local SQLite WAL queue and Bloom filter entitlement cache guarantees zero guest-facing disruption during WAN blackouts.
