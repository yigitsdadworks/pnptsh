# Research 024: Channel Manager (CRS), OTA Connectivity, GDS, Metasearch & B2B Tour Operator XML API Deep Dive

**Target Platform**: Panoptesh Hotel & Timeshare Enterprise Platform (`panoptesh-hotel`, Flagship Deployment: Narven Termal Kasaba, Bolu — 450+ Timeshare Apartments/Villas, Cash Transient Rental Pool, Thermal Spa & Convention Center)  
**Architectural Scope**: Native Zero-Latency Channel Manager & Central Reservation System (CRS), OTA Virtual Credit Card (VCC) Lifecycle & Folio Routing Guardrails, Monthly OTA Commission Reconciliation Workbench, Geo/Mobile/Loyalty Promotion Stacking Firewall, Inbound Modification Hurdle Enforcement, PCI-DSS Level 1 Token Vault Proxy, Airbnb/Vrbo Villa & Timeshare Rental Pool Sync, Google Hotel Ads / Free Booking Links (ARI Feed), and Turkish Domestic Tour Operator / Paximum (SAN TSG) B2B XML API.

---

## 1. Channel Manager, OTA & B2B Distribution Competitor Matrix (55+ Capabilities)

Traditional hotel tech stacks suffer from the **"Two-Hop Interface Split-Brain"**: the PMS (e.g., Opera, Sedna) communicates over an asynchronous HTNG/OTA XML queue to a third-party Channel Manager (e.g., SiteMinder, HotelRunner), which then translates and pushes Availability, Rates, and Inventory (ARI) to external OTAs. During high-velocity flash sales (such as Turkish *Bayram* or school holiday openings at Narven Termal Kasaba), a 45-to-180-second queue lag between PMS room deduction and Channel Manager ARI push causes **Double-Bookings (Overbookings)** on the last remaining 2+1 Deluxe Villa or 3+1 Forest Villa.

Furthermore, third-party channel managers treat a reservation as a simple "Room + Total Price" blob, remaining completely blind to:
1. **Timeshare Owner Rental Pool Splits** (distinguishing an RCI/Developer week from an Owner-Consigned Rental Pool week).
2. **Folio Routing Split Rules** (routing OTA Virtual Credit Cards strictly to Window 1 Room+Board while locking Window 2 for Guest Extras).
3. **Turkish Domestic Tour Operator Child-Age Bracket Pricing** (where ETS, Jolly, Setur, and Tatilbudur price 1st Child 0–6.99 Free, 2nd Child 0–11.99 at 50% multiplier on an Adult Per-Person base rate).

Panoptesh eliminates the external Channel Manager bridge by embedding an **In-Memory Native CRS & Channel Distribution Engine** directly on top of the PostgreSQL + Redis Availability Ledger (`sub-500ms` event-driven delta push).

### 1.1 Comprehensive Competitor Capability Benchmark (55 Capabilities)

| # | Capability / Architectural Feature | SiteMinder | HotelRunner | D-Edge CRS | Sabre SynXis | RateGain | Paximum / Otelz | ElektraWeb CM | **Panoptesh Native CRS & CM** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **A.** | **Core ARI Sync & Inventory Engine** | | | | | | | | |
| 1 | Native In-PMS Shared Database (Zero-Hop Sync) | ❌ (External) | ❌ (External) | ❌ (External) | ❌ (External) | ❌ (External) | ❌ (Extranet) | ✅ Native | ✅ **Native Event-Sourced Ledger** |
| 2 | End-to-End ARI Push Latency (Room Drop to OTA) | 5–30 sec | 10–45 sec | 5–20 sec | 3–15 sec | 10–30 sec | Manual / Pull | 2–10 sec | **< 500ms Delta Webhook Push** |
| 3 | Full 365/730-Day Rolling Window ARI Push | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ (365d) | ✅ | ✅ **730-Day Chunked Delta Push** |
| 4 | Pooled Inventory vs Contracted Base Allocation | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ **Pooled + Hard/Release Block** |
| 5 | Virtual Room Type Mapping (1 Physical -> N Virtual) | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ **DAG Virtual Room Composer** |
| 6 | Component / Connecting Villa Inventory Deduction | ❌ | ❌ | ⚠️ | ✅ | ❌ | ❌ | ⚠️ | ✅ **Atomic Parent/Child Lock** |
| 7 | Timeshare Rental Pool Consignment Auto-Availability | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Native Owner Pool Release** |
| 8 | Last-Room Availability (LRA) vs Non-LRA Channel Cap | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ **Per-Channel Buffer & Cap** |
| 9 | Auto-Throttle / Trickle Inventory ("Show 3 Left") | ⚠️ | ✅ | ✅ | ✅ | ⚠️ | ❌ | ✅ | ✅ **Scarcity Display Masking** |
| 10 | Auto-Close Channel on Sync Failure / Circuit Breaker | ❌ | ❌ | ⚠️ | ✅ | ⚠️ | ❌ | ❌ | ✅ **Dead-Man Switch Stop-Sell** |
| **B.** | **Pricing Models, Derived Rates & Turkish B2B Rules** | | | | | | | | |
| 11 | Room-Based Pricing (RBP) Standard API | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ **Native RBP Engine** |
| 12 | Occupancy-Based Pricing (OBP - 1A, 2A, 3A, 4A) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ **Native OBP Matrix** |
| 13 | Length-of-Stay (LOS) Full-Pattern Pricing (Booking.com) | ✅ | ❌ | ✅ | ✅ | ✅ | ❌ | ⚠️ | ✅ **Full-Pattern LOS String** |
| 14 | Turkish Tour Operator Multiplier (`1.5x` SGL, `2.7x` TRP) | ❌ | ⚠️ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ **Native Multiplier Matrix** |
| 15 | Dynamic Child Age Brackets (1st Chd 0-6 Free, 2nd 50%) | ❌ | ⚠️ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ **Multi-Child Age Bracket Tree** |
| 16 | Derived Rate Cascade (BAR -> Non-Ref -10% -> HB +€25) | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ **DAG Formula Rate Cascade** |
| 17 | Multi-Currency FX Auto-Conversion (EUR/USD -> TRY) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ **TCMB Live FX + Cushion %** |
| 18 | Channel-Specific Markup / Commission Gross-Up | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ **Net-to-Gross Auto-Inflator** |
| 19 | Hard Minimum Price Floor Guardrail (Anti-Error) | ⚠️ | ❌ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ **Pre-Push Floor Hard-Block** |
| **C.** | **Restrictions & Yield Controls** | | | | | | | | |
| 20 | Stop-Sell (Room Level, Rate Level, Channel Level) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ **Granular 3-Tier Stop-Sell** |
| 21 | Closed to Arrival (CTA) & Closed to Departure (CTD) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ **Native CTA / CTD Push** |
| 22 | MinLOS & MaxLOS (Arrival-Based vs Stay-Through) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ **Arrival & Stay-Through LOS** |
| 23 | Min/Max Advance Booking Offset (Early Bird / Last Min) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ **Dynamic Lead-Time Fencing** |
| **D.** | **OTA Virtual Credit Cards (VCC) & Payment Guardrails** | | | | | | | | |
| 24 | Parse `VCC_Activation_Date` & `VCC_Expiration_Date` | ⚠️ (Pass-thru) | ⚠️ (Pass-thru) | ⚠️ (Pass-thru) | ⚠️ (Pass-thru) | ⚠️ | ❌ | ⚠️ | ✅ **Structured VCC State Machine** |
| 25 | Parse `VCC_Exact_Authorized_Balance` & Currency | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ❌ | ⚠️ | ✅ **Exact Balance Validator** |
| 26 | Automated `08:00 AM` Morning Batch VCC Charging | ❌ (PMS job) | ❌ | ❌ | ❌ | ❌ | ❌ | ⚠️ | ✅ **Idempotent 08:00 Cron Charger** |
| 27 | Auto-Route VCC to Folio Window 1 (Room+Board Only) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ⚠️ | ✅ **Enforced Window 1 Binding** |
| 28 | Hard-Block Minibar/Spa Extras from Charging OTA VCC | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **POS/Folio Token Firewall** |
| 29 | Hard-Block Refunding Guest Personal Cash/Card to VCC | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Origin-Token Refund Lock** |
| 30 | PCI-DSS Level 1 Proxy Vault (Zero Raw PAN in DB) | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | ✅ **Edge Detokenization Proxy** |
| **E.** | **OTA Commission Reconciliation & Reporting API** | | | | | | | | |
| 31 | Booking.com / Expedia 1-Click No-Show API Push | ⚠️ | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ **Auto Night-Audit No-Show API** |
| 32 | Invalid Credit Card Reporting API + Grace Timer | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ **Invalid Card API + Auto-Cancel** |
| 33 | Shortened Stay / Early DepartureOTA Gross Update API | ❌ | ❌ | ⚠️ | ❌ | ❌ | ❌ | ⚠️ | ✅ **Stay-Date & Price Sync API** |
| 34 | Monthly OTA Commission Invoice Reconciliation Engine | ❌ | ❌ | ⚠️ | ❌ | ✅ | ❌ | ⚠️ | ✅ **Automated Variance Workbench** |
| 35 | Pre-Cutoff (`4th of Month`) Unreconciled Alert Queue | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Cutoff Countdown Escalation** |
| **F.** | **Promotions, Stacking Firewall & Modification Guard** | | | | | | | | |
| 36 | Booking.com Promotions & Genius Tier API | ✅ | ✅ | ✅ | ✅ | ✅ | N/A | ✅ | ✅ **Native Promotions API** |
| 37 | Expedia Partner Central (EPC) Promotions & OneKey | ✅ | ✅ | ✅ | ✅ | ✅ | N/A | ✅ | ✅ **Native EPC Promotions API** |
| 38 | Country/IP Geo-Rate & Mobile-Only Rate Management | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ **Unified Geo/Mobile Matrix** |
| 39 | Compound Discount Stacking Simulator & Floor Lock | ❌ | ❌ | ⚠️ | ❌ | ✅ | ❌ | ❌ | ✅ **Multiplicative Floor Firewall** |
| 40 | Inbound Modification MinLOS Hurdle Violation Catcher | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **`HURDLE_VIOLATION` Queue** |
| 41 | Inbound Child Count / Age Bracket Surcharge Re-Pricer | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ⚠️ | ✅ **Auto Child-Delta Re-Pricer** |
| **G.** | **Airbnb/Vrbo Villas, Metasearch & Turkish B2B XML** | | | | | | | | |
| 42 | Airbnb Host API Full Content, Photo & Fee Sync | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ **Native Airbnb Host API v2** |
| 43 | Per-Stay Cleaning Fee, Extra Guest Fee & Security Hold | ⚠️ | ✅ | ⚠️ | ❌ | ❌ | ❌ | ⚠️ | ✅ **Villa Fee & Deposit Engine** |
| 44 | Unified Front-Desk Messaging Inbox (Airbnb/BDC/EXP) | ❌ | ✅ | ⚠️ | ❌ | ❌ | ❌ | ⚠️ | ✅ **Omnichannel Guest Inbox** |
| 45 | Google Hotel Ads & Free Booking Links (Live ARI Feed) | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ **Native Google ARI + Bidding** |
| 46 | TripAdvisor / Trivago Cost-Per-Acquisition (CPA) Sync | ✅ | ⚠️ | ✅ | ✅ | ✅ | ❌ | ⚠️ | ✅ **Metasearch ROAS Bid Engine** |
| 47 | Paximum (SAN TSG) / Sejour B2B XML Push/Pull API | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ **Native SAN TSG / Sejour XML** |
| 48 | Domestic Tour Operator Extranet Sync (ETS, Jolly, Setur) | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ **Native Turkish TO Connectors** |
| 49 | Otelz.com Direct XML Instant Confirmation & Allotment | ⚠️ | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ **Native Otelz Two-Way XML** |
| 50 | GDS Seamless Connect (Sabre, Amadeus, Galileo, Worldspan)| ✅ | ❌ | ✅ | ✅ | ✅ | ❌ | ⚠️ | ✅ **GDS Switch Gateway Adapter** |
| 51 | Automated Rate Parity Scraper & Undercut Alerting | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ✅ **Live Parity & Opaque Detector** |
| 52 | Timeshare RCI / Interval International Exchange Sync | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Native Exchange Bank Bridge** |
| 53 | Channel Mapping Drift Detector (Unmapped Room/Rate Alert)| ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ **Zero-Orphan Mapping Guard** |
| 54 | Raw XML/JSON Payload Time-Series Replay & Audit Log | ⚠️ | ⚠️ | ✅ | ✅ | ✅ | ❌ | ⚠️ | ✅ **Immutable Payload Vault** |
| 55 | Multi-Property / Cluster Cross-Sell Fallback | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ **Cluster Alternate Offer API** |

---

## 2. OTA Virtual Credit Cards (VCC), Hotel Collect vs OTA Collect & Commission Reconciliation

When a guest books on **Booking.com** or **Expedia**, the reservation arrives under one of two financial settlement models:
1. **Hotel Collect (Agency Model)**: The guest provides their personal credit card (or books without a card on domestic channels like Otelz), pays the hotel the **Gross Amount** (e.g., `€1,000.00`) upon check-in or check-out, and the OTA sends a monthly invoice to the hotel for the **Commission** (e.g., `15% = €150.00`).
2. **OTA Collect / Merchant Model (Booking.com Payments / Expedia Collect)**: The OTA charges the guest's card directly (or accepts alternative payment methods like iDEAL, PayPal, Klarna, Alipay, or multi-installment Turkish credit cards). To pay the hotel, the OTA generates a single-use, reservation-specific **Virtual Credit Card (VCC)**—such as an **Expedia Virtual Card (EVC)** or **Booking.com Virtual Mastercard/Visa**—injected into the reservation XML/JSON payload.

### 2.1 Parsing the VCC Lifecycle Parameters & State Machine
Unlike a guest's personal credit card, an OTA Virtual Credit Card is governed by strict programmatic constraints embedded in the OTA's `OTA_HotelResNotifRQ` (XML) or JSON payload (and inside `TPA_Extensions` / `PaymentCard` remarks):
* **`vcc_flag = true`**: Explicit indicator from the issuer BIN table or OTA payload flag (`CardCode`, `SeriesCode`, `VirtualCardIndicator`) that the card is an OTA-issued VCC.
* **`vcc_funding_model`**: Either **`NET_REMIT`** (Expedia Collect standard: Gross `€1,000.00` minus `18%` commission = VCC loaded with exact Net **`€820.00`**) or **`GROSS_REMIT`** (Booking.com Payments standard in many jurisdictions: VCC loaded with Gross **`€1,000.00`**, while the `€150.00` commission is still billed on the monthly Booking.com invoice).
* **`vcc_activation_date`**: The earliest timestamp at which the issuer bank will approve an authorization/capture.
  * *Non-Refundable Bookings*: Typically active **immediately on booking creation date** (`created_at`).
  * *Flexible / Free-Cancellation Bookings*: Typically active at **`00:01 AM` on the `check_in_date`** (or at cancellation deadline cutoff). Attempting to charge the VCC even 10 minutes before `vcc_activation_date` triggers an **ISO 8583 Decline Code `05` (Do Not Honor) or `57` (Transaction Not Permitted)**, causing receptionists to panic and erroneously demand payment from the arriving guest!
* **`vcc_expiration_date`**: The hard deactivation date (typically **3 to 12 months post-checkout** for Booking.com, or **30 to 90 days** for specific bedbank VCCs). Uncharged VCCs past this window result in 100% write-off loss unless manually reclaimed through extranet dispute tickets.
* **`vcc_exact_authorized_balance` & `vcc_currency`**: The exact down-to-the-cent ceiling loaded onto the virtual card (e.g., `TRY 42,500.00` or `EUR 820.00`). Charging `EUR 820.01` (due to a 1-cent FX rounding variance or city tax mismatch) triggers an immediate **`Decline 51: Insufficient Funds`**.

```
[Inbound OTA Res (VCC)]
       │
       ▼
┌────────────────────────────────────────────────────────┐
│ 1. Tokenize PAN/CVV in PCI-DSS Proxy Vault             │
│ 2. Extract: activation_date, expiration_date,          │
│    exact_authorized_balance, currency, remit_type      │
│ 3. Bind Token STRICTLY to Folio Window 1 (Room+Board)  │
│ 4. Create Empty Folio Window 2 (Guest Extras/Incidental)│
└──────────────────────────┬─────────────────────────────┘
                           │
         ┌─────────────────┴─────────────────┐
         ▼ (Before Activation Date)          ▼ (On/After Activation Date 08:00 AM)
┌───────────────────────────┐       ┌────────────────────────────────────────────┐
│ Status: SCHEDULED_LOCKED  │       │ Morning Batch Daemon (08:00 AM Local)      │
│ UI Charge Button Disabled │       │ Charges exact_authorized_balance -> Win 1  │
│ Shows Activation Countdown│       │ On Success: Status = CAPTURED_SETTLED      │
└───────────────────────────┘       └────────────────────────────────────────────┘
```

### 2.2 Automated `08:00 AM` Morning Batch Charging of Active Arrival VCCs
At a high-volume resort like Narven Termal Kasaba with 120+ Friday check-ins, having front desk agents manually charge 60 OTA Virtual Credit Cards at the reception desk creates massive check-in queues and human errors.
* **The `08:00 AM` VCC Batch Daemon**: Every morning at `08:00:00 Europe/Istanbul`, Panoptesh executes an idempotent background job scanning all reservations where:
  1. `vcc_status = 'SCHEDULED_LOCKED'`
  2. `vcc_activation_date <= CURRENT_DATE`
  3. `reservation_status IN ('CONFIRMED', 'IN_HOUSE')` (or `CANCELLED` / `NO_SHOW` where a penalty fee is authorized on the VCC).
* **Exact-Cent Execution**: The daemon submits a direct Host-to-Host e-POS / Virtual POS (`MOTO / E-Commerce`) capture request through the PCI-DSS Vault for the exact `vcc_exact_authorized_balance` in the card's native currency (`TRY` or `EUR` multi-currency POS terminal).
* **Exception Handling**:
  * If **Approved**: Posts the payment credit directly to **Folio Window 1**, marks `vcc_status = 'CAPTURED_SETTLED'`, and stamps the reservation badge **`[PREPAID - DO NOT COLLECT ROOM FROM GUEST]`**.
  * If **Declined (`51 Insufficient Funds` or `05 Do Not Honor`)**: Automatically retries once at `99.9%` if FX rounding is suspected, or immediately routes the reservation to the **`VCC_DECLINE_EXCEPTION_QUEUE`** alerting Revenue/Accounting before the guest reaches the front desk at `14:00`.

### 2.3 Hard-Blocking Receptionists from Charging Minibar/Spa Extras to the OTA VCC
One of the most catastrophic operational errors in hotel front desks occurs when a receptionist checks out an OTA guest who ordered `₺3,500` of Thermal Spa massages and room service:
* **The Trap**: If the guest's extra charges sit in the same folio window as the room charge—or if the OTA VCC token is visible as a general payment method on the reservation—the receptionist clicks **"Settle Balance to Card on File"**, charging the guest's spa massage to the OTA's Virtual Credit Card (which fails if the VCC was already drained, or illegally drains the room balance if the VCC hadn't been charged for the room yet!), OR even worse, prints the Net VCC rate on the guest's receipt, violating OTA rate confidentiality agreements!
* **Panoptesh Architectural Guardrail (Mandatory Dual-Window Isolation)**:
  1. **Automatic Dual-Folio Split at Reservation Creation**: Every `OTA_COLLECT` / `VCC` reservation automatically spawns **Folio Window 1 (`OTA_MASTER_CONFIDENTIAL`)** and **Folio Window 2 (`GUEST_INCIDENTALS`)**.
  2. **Transaction Code Routing Matrix**: Only `ROOM_REVENUE`, `PACKAGE_BOARD` (Breakfast/Half-Board included in the OTA rate), and `INCLUDED_TAXES` can post to Window 1. All POS outlets (Thermal Spa, À La Carte Restaurants, Minibar, Laundry, Extra Bed added at desk, Late Check-Out fee) are **hard-routed to Window 2**.
  3. **Token Scope Binding (`allowed_folio_window = 1`)**: The PCI Vault Token for the OTA VCC carries a cryptographic metadata constraint: `is_ota_vcc = true`, `allowed_window_id = window_1_id`, `max_capture_amount = vcc_exact_authorized_balance`.
  4. **Hard UI & API Block on Window 2**: In Folio Window 2, the OTA VCC is **completely hidden and disabled** in the payment method selector. If an API call attempts to charge `token_type = 'OTA_VCC'` against Window 2 or for any transaction code outside `ROOM_BOARD_INCLUSIVE`, the Payment Service throws **`HTTP 422: ERR_VCC_INCIDENTAL_CHARGE_PROHIBITED`**. Reception is forced to swipe the guest's personal credit card or collect cash for Window 2.
  5. **Confidential Rate Masking**: Printing a guest invoice from Window 2 prints *only* the guest's extras. Window 1 (containing the OTA Net rate or Gross-to-VCC settlement) is locked behind the `FINANCE_OTA_BILLING` permission so the guest never sees the wholesale/net margin.

### 2.4 Hard-Blocking Accidental Refunds of Guest Personal Payments onto the OTA VCC
A second notorious front-desk disaster happens when a guest pays a `₺5,000` security deposit or spa pre-payment on their personal Visa card at check-in, and at check-out a junior receptionist clicks **"Refund Credit Balance"** and selects the first card on file—accidentally pushing a `₺5,000` credit refund onto the **Booking.com / Expedia Virtual Credit Card**! Once refunded to a single-use OTA VCC, those funds vanish into the OTA's corporate settlement pool and take months of accounting tickets to recover.
* **Panoptesh Origin-Token Refund Lock**:
  1. **Strict Parent-Transaction Linkage**: Every `REFUND` or `VOID` operation in Panoptesh must reference a specific `parent_payment_transaction_id`. Unreferenced ("blind") credit card refunds are structurally impossible in the API.
  2. **VCC Refund Block**: Any payment token flagged `is_ota_vcc = true` is **hard-blocked** from receiving a `REFUND` transaction unless an explicit `OTA_MODIFICATION_DOWNGRADE_EVENT` has reduced `vcc_exact_authorized_balance` *after* the `08:00 AM` batch capture occurred, and even then requires a dual-signature `FINANCE_CONTROLLER` override.
  3. **Cross-Card Refund Firewall**: A payment captured on `Guest Personal Card Token A` (`4543-XXXX-1122`) can **ONLY** be refunded back to `Token A` (`4543-XXXX-1122`). Attempting to route a refund from Window 2 to the Window 1 VCC token is blocked at the database constraint and payment gateway level (`ERR_CROSS_INSTRUMENT_REFUND_FORBIDDEN`).

### 2.5 Monthly OTA Commission Reconciliation Workbench (No-Shows, Waived Cancellations & Shortened Stays)
Every month, between the **1st and the 4th/5th of the following month**, Booking.com and Expedia lock their **Monthly Commission Invoice** for all reservations with a `check_out_date` in the prior month.
* **The Profit Leakage Trap**: If a guest booked a 5-night stay for `€1,000` (`€150` commission at 15%):
  * **Case A (Unreported No-Show)**: The guest never showed up, and the hotel couldn't charge their invalid personal card. If the night auditor marked the guest as `NO_SHOW` in the PMS *without* pushing the `No-Show + Waive Fee` flag to the Booking.com Reporting API before the **4th of the month**, Booking.com assumes the guest stayed and bills the hotel **`€150` commission on `€0` revenue**!
  * **Case B (Shortened Stay at Front Desk)**: The guest checked in for 5 nights (`€1,000`), had a family emergency on Day 2, and the front desk let them check out after 2 nights, charging only `€400`. If this stay-shortening is not reported to the OTA API before the cutoff, the OTA bills `15%` commission on the original `€1,000` (`€150`) instead of `€400` (`€60`), overcharging the hotel by **`€90`**!
  * **Case C (Invalid Credit Card Cancellation)**: A Hotel-Collect reservation arrives with a fraudulent or zero-balance card. Instead of using the OTA's **Report Invalid Credit Card API** (which gives the guest 12–24 hours to update the card and then allows a commission-free cancellation), a receptionist manually cancels the reservation in the PMS—leaving the booking "Active" on the OTA extranet and incurring full commission!

* **Panoptesh Automated OTA Commission Reconciliation Workbench**:
  1. **Real-Time Night-Audit Reporting API Sync**: When Night Audit flips a reservation to `NO_SHOW`, Panoptesh immediately prompts (or auto-triggers based on rule):
     * Push `OTA_NotifReportRQ` (`NoShow = true`, `WaivePenalty = true/false`) to Booking.com / Expedia / Otelz API.
     * If a No-Show penalty *was* successfully collected (e.g., 1st night `€200`), Panoptesh reports the collected penalty amount so commission is calculated *only* on the `€200` penalty (`€30`), not the `€1,000` full stay.
  2. **Early Check-Out / Stay-Shortening Delta Detector**: Whenever an in-house OTA reservation's `check_out_date` is moved earlier or its total room revenue in Window 1 differs from `ota_reported_gross_amount`, Panoptesh flags the reservation as **`PENDING_OTA_RECONCILIATION`** and queues an automated `ModifyStayDatesAndPrice` API call to Booking.com/Expedia Connectivity API.
  3. **The 1st-to-4th Monthly Reconciliation Workbench UI**:
     * Pulls the draft OTA Monthly Statement via API (or CSV/XML import) on the 1st of the month.
     * Runs an automated 3-way match across every reservation: **`PMS Actual Room Revenue Collected`** vs **`OTA Reported Gross Stay Value`** vs **`OTA Billed Commission`**.
     * Highlights all discrepancies in four actionable buckets (`UNREPORTED_NO_SHOW`, `SHORTENED_STAY_OVERBILL`, `WAIVED_CANCELLATION_FEE`, `COMMISSION_RATE_MISMATCH`) and enables **1-Click Bulk Dispute Submission** to the Booking.com / Expedia Reporting API before the `23:59` cutoff on the 4th of the month.

---

## 3. Geo-Rates, Mobile Rates, Genius/Preferred Stacking Guardrails & Modification Edge Cases

### 3.1 Country/IP Geo-Rates, Mobile-Only Rates & The Promotion Stacking Firewall ("Rate Leakage")
OTAs aggressively nudge hotel revenue managers to activate multiple targeted discounts to gain algorithmic ranking boosts ("Visibility Booster", "Genius Tier 1/2/3", "Expedia OneKey Silver/Gold/Platinum", "Mobile-Only 10% Deal", "Country Geo-Rate 15% for GCC/UK/DE", "Early Bird / Last-Minute Deal").
* **The Compounding Disaster ("Rate Leakage")**: When a hotelier unwittingly leaves stacking flags enabled on Booking.com or Expedia Partner Central, a traveler searching on an iPhone from London who is a Genius Level 3 member during a seasonal sale triggers **compound discounting**:
  $$\text{Net Rate} = \text{BAR} \times (1 - d_{\text{Seasonal}}) \times (1 - d_{\text{Geo}}) \times (1 - d_{\text{Mobile}}) \times (1 - d_{\text{Loyalty}})$$
  For a `€200` room with a `20%` Seasonal Deal, `15%` UK Geo-Rate, `10%` Mobile Rate, and `15%` Genius Level 3 discount:
  $$\text{Price} = €200 \times 0.80 \times 0.85 \times 0.90 \times 0.85 = €104.04 \quad (\text{a } \mathbf{47.98\%} \text{ discount!})$$
  After deducting `18%` OTA commission (`€18.73`), the hotel nets **`€85.31`**—below the variable housekeeping and thermal utility cost of a Narven 2+1 Villa!

* **Panoptesh Promotion Stacking Simulator & Floor Firewall**:
  1. **Extranet Promotion Sync & Mutually Exclusive Buckets**: Panoptesh pulls all active promotions via the **Booking.com Promotions API** and **Expedia Promotions API** and categorizes them into three stacking classes:
     * **Class 1 (Base Campaign)**: Early Bird, Last Minute, Multi-Night Deal (Strictly Mutually Exclusive — only 1 can apply).
     * **Class 2 (Channel/Device/Geo Fence)**: Mobile Rate (`10%`) OR Country Geo-Rate (`10-15%`). Panoptesh configures the API `stacking_rules` so Mobile and Geo-Rates **never stack with each other**.
     * **Class 3 (Loyalty)**: Genius / OneKey Member (`10-15%`).
  2. **Worst-Case Effective Rate Simulator**: Before any rate or promotion is pushed to an OTA, the Panoptesh Pricing Grid displays an inline **"Worst-Case Stacked OTA Price"** column alongside the BAR rate, showing the exact final price if a Genius 3 + Mobile + Campaign guest books, plus the post-commission **Net ADR**.
  3. **Hard Rate Floor Guardrail (`min_acceptable_net_adr`)**: Every room type and season has a hard floor (e.g., `1+1 Villa Floor = €110 Gross / €92 Net`). If a combination of OTA promotions would push the worst-case stacked price below `€110`, Panoptesh **automatically inflates the channel's Base Rate push** or disables promotion stacking via API for those dates (`ERR_STACKED_RATE_BELOW_FLOOR`).

### 3.2 Inbound OTA Reservation Modifications That Violate MinLOS Hurdles (The "Saturday Night Loophole")
A notorious guest gaming tactic at weekend thermal/mountain resorts like Narven Termal Kasaba (where Friday/Saturday nights have high demand and a strict **`MinLOS = 3 Nights`** hurdle, or where a `4-Night Stay-Pay Discount` reduces the nightly rate by `20%`):
* **The Gaming Vector**:
  1. The guest cannot book Saturday night alone because the Channel Manager enforces `MinLOS = 3`.
  2. The guest books a **4-night stay (Thursday–Monday)** on an OTA at the discounted 4-night rate (`€150/night` instead of the `€220/night` 1-night rack rate).
  3. Ten minutes later (or 2 days before arrival), the guest uses the OTA app to **Modify the Reservation**, shortening the stay to **1 night (Saturday only)**!
  4. Because standard channel managers blindly ingest `OTA_HotelResModifyNotifRQ` messages as authoritative truth without re-validating historical yield hurdles, the PMS overwrites the reservation to 1 Saturday night at `€150`—bypassing both the `MinLOS = 3` restriction and stealing the 4-night LOS discount!

* **Panoptesh Inbound Modification Hurdle & Re-Pricing Firewall**:
  1. **Full-Pattern LOS Pricing (Booking.com / Expedia LOS Strings)**: First, instead of sending a single nightly price + MinLOS flag, Panoptesh pushes **Full-Pattern Length-of-Stay (LOS) Pricing Strings** (`LOS_1 = Closed or €260`, `LOS_2 = €210/nt`, `LOS_3 = €175/nt`, `LOS_4 = €150/nt`) so the OTA's own modification engine knows the exact price for a 1-night vs 4-night stay.
  2. **Pre-Commit Modification Validation Engine**: When an inbound `OTA_HotelResModifyNotifRQ` arrives reducing `nights_count` or shifting `check_in_date` / `check_out_date`, Panoptesh intercepts the payload before updating the core room ledger and checks:
     * **Check 1 (MinLOS / CTA / CTD Hurdle Violation)**: Does the new stay pattern violate the active `MinLOS`, `Closed to Arrival (CTA)`, or `Closed to Departure (CTD)` restriction that was in effect on `original_booking_timestamp` OR `current_timestamp`?
     * **Check 2 (LOS Discount / Promotion Forfeiture)**: Did the original booking include a multi-night discount (`MinNights >= 3`) that the shortened stay no longer qualifies for, while the OTA payload failed to re-price the nightly ADR upward?
  3. **Automated Quarantine (`HURDLE_VIOLATION_MODIFICATION_QUEUE`)**:
     * If a violation is detected, Panoptesh **does NOT overwrite the original reservation dates/rates silently**.
     * Instead, it holds the modification delta in `HURDLE_VIOLATION_MODIFICATION_QUEUE`, locks the original room inventory so it cannot be double-sold during review, and triggers an automated **OTA Guest Message via Messaging API**:
       > *"Dear Guest, we received your request to shorten your reservation to 1 night (Saturday). Please note that Saturday arrivals require a minimum 3-night stay (or are subject to our 1-night weekend rate of €260/night rather than the 4-night package rate of €150/night). Please confirm within 4 hours if you wish to keep your original dates or accept the revised rate."*
     * Simultaneously, if the OTA is a B2B/Extranet pull channel where the hotel controls modification acceptance, Panoptesh returns an XML `Error / ModificationRejected: MinLOS Restriction Violated` response.

### 3.3 Handling Inbound Child-Count & Child-Age Modifications
At family-centric resorts like Narven Termal Kasaba (where thermal pools, kids' clubs, and half-board buffets depend heavily on exact headcount and child ages), guests frequently book on Booking.com or Otelz as **`2 Adults`** (to get the lowest room rate) and then either:
* Send an OTA modification changing occupancy to **`2 Adults + 2 Children (Ages 9 and 13)`** at the same `2-Adult` rate, OR
* Write in the free-text `SpecialRequests / GuestComments`: *"We will arrive with our two children aged 8 and 14, please prepare extra beds."*

* **Panoptesh Child-Count & Child-Age Surcharge Engine**:
  1. **Structured Occupancy Delta Re-Pricer**: When an inbound modification alters `adult_count`, `child_count`, or the `child_ages[]` array, Panoptesh runs the property's **Child Age Bracket Pricing Tree** (e.g., *Child 1 aged 0–6.99 = Free; Child 1 aged 7–11.99 = +€35/night; Any guest aged 12+ = Adult Rate +€65/night*).
  2. **Discrepancy Detection**: If the OTA modification payload increased occupancy/ages *without* increasing the `total_amount` by the required `€100/night` board/extra-bed supplement, Panoptesh flags the reservation with **`OCCUPANCY_RATE_MISMATCH`**, posts the unpaid child supplement as a pending charge in **Folio Window 2 (Payable by Guest at Check-in)**, and notifies the guest via the OTA Messaging API of the exact child policy supplement.
  3. **NLP Special-Request Scanner**: An NLP/regex classifier scans all inbound `guest_comments` for keywords (`child`, `kids`, `baby`, `extra bed`, `crib`, `çocuk`, `bebek`, `ek yatak`, `yaşında`). If `child_count == 0` in the structured XML but the comment mentions bringing children, the reservation is flagged in the **`UNDECLARED_CHILD_ARRIVAL_QUEUE`** for Reservations follow-up prior to arrival.

### 3.4 PCI-DSS Level 1 Token Vault Integration for Hotel-Collect & VCC Raw Card Numbers
Because OTA XML payloads (`OTA_HotelResNotifRQ`) deliver raw 16-digit Primary Account Numbers (`CardNumber`), expiration dates (`ExpireDate`), and 3-digit CVVs (`SeriesCode`) in clear XML over HTTPS, storing or logging that XML inside the PMS database would drag the entire Panoptesh application and PostgreSQL cluster into **PCI-DSS Level 1 Cardholder Data Environment (CDE)** scope.
* **Zero-PAN Edge Proxy Architecture**:
  1. **Inbound Edge Interception**: All inbound webhooks from Booking.com, Expedia, Sabre GDS, and Paximum terminate first at an isolated **PCI-DSS Level 1 Tokenization Proxy Vault** (e.g., PCI Booking / Spreedly / Panoptesh Isolated CDE Enclave).
  2. **XML/JSON Scrubbing & Token Substitution**: Before the payload ever reaches the Panoptesh CRS/PMS application server, the proxy extracts `<PaymentCard CardNumber="541275XXXXXX1234" SeriesCode="987" />`, vaults it under an AES-256-GCM hardware-HSM key, and replaces the XML attribute with `<PaymentCard CardToken="tok_vcc_9981234a" MaskedPAN="541275******1234" BIN="541275" CardType="MC_VIRTUAL" />`.
  3. **CVV Auto-Purge Rule**: Per PCI-DSS 4.0 standards, for **Hotel Collect** personal cards, the `SeriesCode (CVV)` is permitted to be held in volatile encrypted vault storage *only* until the initial pre-authorization is executed (or maximum 48 hours / check-in completion), after which the CVV is cryptographically shredded while the reusable payment token remains valid for check-out settlement.

---

## 4. Airbnb / Vrbo Villa & Timeshare Rental Pool Sync, Google Free Booking Links (Metasearch) & Paximum/TÜRSAB B2B XML API

### 4.1 Airbnb / Vrbo Villa & Timeshare Rental Pool Sync
Narven Termal Kasaba operates a hybrid inventory of **1+1, 2+1, and 3+1 Timeshare Apartments** alongside luxury **Forest Villas (`Orman Evleri`)**. When timeshare owners deposit their unused weeks into the **Narven Rental Pool** (or for developer-owned villa inventory), Airbnb and Vrbo are prime high-ADR distribution channels for families and GCC/European long-stay guests. However, vacation rental platforms operate on a fundamentally different data model than hotel OTAs:

```
┌────────────────────────────────────────────────────────────────────────────┐
│           PANOPTESH VILLA & TIMESHARE RENTAL POOL ENGINE                    │
│                                                                            │
│  1. Unit-Type vs Multi-Unit Listing Sync (1+1, 2+1, 3+1, Forest Villa)     │
│  2. Per-Stay Fees: Cleaning Fee (₺2,500) + Extra Guest Fee (>4 pax)        │
│  3. LOS Discounts: Weekly (-12% for >=7n) & Monthly (-25% for >=28n)       │
│  4. Security Deposit: Airbnb API Offline Deposit / Vrbo Hold Authorization │
│  5. Housekeeping Auto-Split: Cleaning Fee -> HK Revenue (Not Room ADR!)    │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │
                   ┌──────────────────┴──────────────────┐
                   ▼                                     ▼
        ┌─────────────────────┐               ┌─────────────────────┐
        │ Airbnb Host API v2  │               │   Vrbo / Expedia    │
        │ (REST / Webhooks)   │               │ Vacation Rental API │
        └─────────────────────┘               └─────────────────────┘
```

* **Concrete Airbnb & Vrbo Integration Capabilities**:
  1. **Multi-Unit vs Single-Unit Listing Architecture**:
     * Standardized apartments (`1+1 Classic`, `2+1 Deluxe`) are synced via Airbnb's **`multi_unit` room-type inventory mode**, pooling availability across identical units while enforcing Airbnb's strict photo and amenity accuracy rules.
     * Signature VIP Forest Villas with unique views/jacuzzis are synced as **`single_unit` individual listings**, mapped 1-to-1 to a specific physical room number (`Villa #402`) with hard-locked room assignment in the PMS tape chart.
  2. **Per-Stay Cleaning Fees & Folio Split Accounting**:
     * Pushing a per-stay `cleaning_fee` (e.g., `₺2,500 / stay` for a 3+1 Villa) via the Airbnb Pricing API ensures 1-to-2 night stays cover heavy villa turnaround laundry/cleaning costs without inflating the base nightly rate for 10-night stays.
     * **Accounting & Owner Rental Pool Protection**: When an Airbnb booking drops into Panoptesh, the parser splits `room_Accommodation_fare` from `cleaning_fee`. If the unit belongs to a **Timeshare Owner in the Rental Pool**, the `cleaning_fee` is routed directly to **`HOUSEKEEPING_COST_RECOVERY_GL`** rather than the Owner's Commissionable Room Revenue pool—preventing the hotel from accidentally paying the timeshare owner a 60% revenue share on the housekeeping cleaning fee!
  3. **Length-of-Stay (Weekly / Monthly) Rules & Custom Promotional Rulesets**:
     * Native sync of `weekly_price_factor` (e.g., `0.88` = 12% off for 7+ nights) and `monthly_price_factor` (e.g., `0.75` = 25% off for 28+ nights), plus seasonal custom rulesets pushed directly to Airbnb's Calendar Rules API.
  4. **Security Deposit Holds & Damage Resolution**:
     * Since Airbnb prohibits charging arbitrary off-platform security deposits unless declared in the API **`security_deposit` fee field** (for API-connected software hosts), Panoptesh syncs the explicit `security_deposit` disclosure parameter to Airbnb/Vrbo.
     * Upon check-in (or 24h prior via online check-in link), Panoptesh places a **Pre-Authorization Hold** on the guest's card (for Vrbo/Direct) or logs timestamped **Housekeeping Check-Out Inspection Photos** directly convertible into an **Airbnb Resolution Center / AirCover Reimbursement Claim packet** via API.
  5. **Unified Omnichannel Messaging Inbox (Airbnb + Booking.com + Expedia + WhatsApp)**:
     * Integrates the **Airbnb Messaging API (Webhooks)**, **Booking.com Messaging API**, and **Expedia Guest Messaging API** directly into the Panoptesh Front Desk & Reservations Unified Inbox.
     * Agents reply to Airbnb pre-booking inquiries, send automated thermal pool rules, share gate QR codes, and answer modification requests from a single screen without ever logging into the Airbnb Host app or sharing personal phone numbers.

### 4.2 Google Hotel Ads & Free Booking Links (Metasearch Live ARI Feed)
Why pay `15%–18%` commission to an OTA when a guest searches **"Narven Termal Kasaba"** by name on Google Search or Google Maps?
* **Native Google Travel Partner ARI Integration**:
  1. **Push/Delta ARI Feed (Transaction Messages)**: Panoptesh acts as a direct **Google Hotel Center Connectivity Partner**, pushing real-time XML/Protobuf `<Transaction>` messages containing live availability, occupancy-based pricing, taxes, cancellation policies, and room photos for the property's direct booking engine.
  2. **Google Free Booking Links (Zero-Commission Organic Listings)**: By maintaining `< 1%` price accuracy variance between the Google ARI cache and the Panoptesh Direct Booking Engine landing page, the hotel appears organically in the **"All Options / Official Site"** block on Google Search and Google Maps at **`0%` commission**.
  3. **Paid Metasearch Bidding (Google Hotel Ads, TripAdvisor, Trivago)**:
     * Supports **Cost-Per-Click (CPC)**, **Return-on-Ad-Spend (ROAS)**, and **Pay-Per-Stay (CPA — e.g., 8% to 10% commission ONLY on completed stays after check-out, zero risk on cancellations)**.
     * **Automated Parity Guardrail on Metasearch**: If the Panoptesh Parity Scraper detects that an OTA is undercutting the direct website on Google Hotel Ads (by sacrificing part of its own commission on an Opaque/Mobile rate), Panoptesh automatically triggers a **Direct Booking Engine Member Promo Match (`-5% Direct Club Discount`)** injected into the Google ARI feed so the "Official Site" badge always wins the price comparison auction.

### 4.3 Paximum (SAN TSG), Otelz & Domestic Turkish Tour Operator B2B XML API
In the Turkish hospitality market, international channel managers (like SiteMinder or D-Edge) fail to address the dominant domestic distribution ecosystem: **ETS Tur, Jolly Tur, Setur, Tatilbudur, Otelz.com**, and the **SAN TSG (Sejour / Paximum)** B2B travel agency backbone.
* **How Turkish Tour Operators & Paximum Differ from Global OTAs**:
  1. **Adult Per-Person Base Rate + Multiplier Matrix (`Çarpan Tablosu`)**: Unlike Booking.com (which prices by room), Turkish tour operators contract hotels using a **Per-Person Double Occupancy (`PP DBL`) Base Rate** paired with decimal multipliers:
     * `Single (1 Adult)` = `1.50 × PP_DBL`
     * `Double (2 Adults)` = `2.00 × PP_DBL`
     * `Triple (3 Adults)` = `2.70 × PP_DBL` (3rd adult gets 30% discount)
     * `Family / Villa (4 Adults)` = `3.40 × PP_DBL`
  2. **Complex Multi-Child Age Brackets (`Çocuk Yaş Kırılımları`)**:
     * `1 Adult + 1 Child (0–6.99)` = Charged as `Single (1.50x)` (or `Double 2.00x` depending on contract!).
     * `2 Adults + 1st Child (0–11.99)` = `2.00 × PP_DBL` (1st Child Free!).
     * `2 Adults + 1st Child (0–6.99) + 2nd Child (0–11.99)` = `2.50 × PP_DBL` (2nd Child pays 50% of PP_DBL).
  3. **Contracted Base Allotment (`Kontenjan`) + Release Period (`Opsiyon Süresi`)**:
     * ETS or Jolly may hold a **Contracted Allotment of 15 Rooms/day** with a **3-day Release Period** and **On-Request (`Sor-Sat`)** fallback once the 15-room allotment is exhausted.
  4. **Actionable EB (Early Booking / `Erken Rezervasyon`) Rolling Tiers**:
     * Domestic agencies sell summer/winter inventory in rolling Early Booking waves (e.g., *EB Tier 1: Book by Jan 31 = 35% Off; EB Tier 2: Book by Feb 28 = 25% Off*), requiring the PMS to verify that the booking's `sale_date` falls inside the valid EB window and automatically split the **Agency Commission / Kickback (`Teşvik`)** ledger.

* **Panoptesh Native Turkish B2B & Paximum / Otelz XML Connectors**:
  * **Paximum / SAN TSG (Sejour) Two-Way XML Bridge**: Native implementation of SAN TSG's `HotelSejour` / `Paximum` XML/JSON specification, allowing 3,000+ global and Turkish B2B agencies on the Paximum marketplace to pull real-time availability, calculate multi-child age brackets accurately, and push instant vouchers directly into Panoptesh.
  * **Otelz.com Direct Two-Way API**: Full integration with Otelz (Turkey's largest zero-prepayment/pay-at-hotel and prepaid domestic OTA), including **Instant No-Show / Cancellation Reporting API** so Otelz commissions are automatically reconciled before monthly invoicing.
  * **ETS, Jolly, Setur & Tatilbudur Extranet Connectors**: Bi-directional sync supporting contracted allotment pools (`Kontenjan`), `Stop-Sell` pushes, `Sor-Sat (On-Request)` approval queues inside the Panoptesh Reservations desk, and automated **B2B Agency AR Ledger (`Cari Hesap`)** voucher matching against incoming tour operator bank wire statements.

---

## 5. 25+ Distribution & Channel Performance Reports + PostgreSQL DDL Schemas

### 5.1 Suite of 28 Distribution, Channel, VCC & Metasearch Reports

| # | Report Name | Primary Audience | Key Metrics, Dimensions & Actionable Purpose |
| :--- | :--- | :--- | :--- |
| 1 | **Net ADR vs Gross ADR by Channel (True Profit Matrix)** | Revenue / GM | Compares Gross ADR, Channel Commission %, Payment Processing/VCC FX Cost, and **Net ADR** across Direct, Booking.com, Expedia, Airbnb, Otelz, and ETS. |
| 2 | **Uncharged Active VCC Aging & Expiry Risk Report** | Finance / Front Office | Lists all active OTA Virtual Credit Cards (`vcc_activation_date <= TODAY`) with remaining uncharged balance and days until `vcc_expiration_date`. |
| 3 | **Morning `08:00 AM` VCC Batch Execution & Decline Log** | Front Office / AR | Daily audit of automated morning VCC charges: Approved count, Declined count (`51 Insufficient Funds`, `05 Do Not Honor`), and retry status. |
| 4 | **Monthly OTA Commission Reconciliation Variance Workbench** | Finance / Revenue | Pre-cutoff (1st–4th of month) line-by-line diff between PMS Actual Room Revenue and Booking.com/Expedia Draft Commission Invoice. |
| 5 | **Unreported No-Show & Shortened-Stay Leakage Alert** | Night Audit / RevMgr | Real-time exception report of OTA No-Shows or Early Check-Outs not yet acknowledged by the OTA Reporting API prior to the monthly cutoff. |
| 6 | **Promotion Stacking & Effective Discount Depth Audit** | Revenue Manager | Breaks down every OTA booking by stacked promotion codes (`Genius 3 + Mobile + Seasonal`), alerting whenever cumulative discount exceeds target threshold. |
| 7 | **Inbound Modification MinLOS Hurdle Violation Log** | Revenue / Reservations | Tracks all OTA modifications quarantined in `HURDLE_VIOLATION_MODIFICATION_QUEUE` (e.g., 4-night stay shortened to 1 Saturday night). |
| 8 | **Undeclared Child / Occupancy Discrepancy Audit** | Front Desk / RevMgr | Identifies OTA bookings where check-in headcount or NLP comment parsing revealed undeclared children, tracking extra-bed/board upsell collected at desk. |
| 9 | **Channel Lead-Time & Booking Window Pace Matrix** | Revenue Manager | Analyzes average booking lead-time (0–3d, 4–14d, 15–30d, 31–90d, 90d+) per channel to optimize Early Bird vs Last-Minute fencing. |
| 10 | **Cancellation & Wash Ratio by Channel & Rate Plan** | Revenue Manager | Tracks gross bookings vs cancellations and net materialization % by channel (highlighting high-wash channels like Pay-at-Hotel Otelz/Booking Flexible). |
| 11 | **Rate Parity Violation & Undercut Incidence Report** | Revenue / E-Commerce | Logs every timestamp where an OTA or bedbank undercut the Direct Booking Engine, identifying the culprit source (e.g., Paximum wholesale leak). |
| 12 | **Airbnb / Vrbo Villa Performance & Cleaning Fee Recovery** | Villa Ops / Finance | Tracks villa occupancy, ADR, collected `cleaning_fee` vs actual housekeeping turnaround cost, and Timeshare Rental Pool net owner split. |
| 13 | **Google Hotel Ads & Free Booking Links ROAS Report** | Digital Marketing | Compares organic Free Booking Link conversions (`0%` cost) vs Paid CPC/CPA campaigns, tracking clicks, conversion rate, and net direct revenue. |
| 14 | **Turkish Tour Operator Allotment (`Kontenjan`) Utilization** | Sales / Contracting | Monitors contracted base allocations for ETS, Jolly, Setur, and Tatilbudur: Allotment size, Sold count, Released count, and Stop-Sell days. |
| 15 | **Early Booking (`Erken Rezervasyon`) Tier Pace & Kickback** | Finance / Sales | Audits domestic tour operator sales across EB periods (35%, 25%, 15% waves), verifying booking creation timestamps against contract cutoffs. |
| 16 | **Channel ARI Sync Latency & Error Circuit-Breaker Log** | IT / Distribution | P50/P95/P99 push latency (ms) per OTA channel, XML error responses, and automated Stop-Sell circuit-breaker activations. |
| 17 | **Geo-Source Market Production by Channel** | Marketing / RevMgr | Cross-tabulates guest nationality / IP origin country (TR, DE, UK, KSA, UAE, RU) against booking channel to optimize Geo-Rates. |
| 18 | **Mobile vs Desktop Booking Share by OTA** | E-Commerce | Measures conversion share of Mobile-Only rates on Booking.com and Expedia to evaluate whether the 10% mobile discount drives incremental share. |
| 19 | **Invalid Credit Card Notification & Cancellation Conversion** | Reservations | Tracks Hotel-Collect bookings reported via the `InvalidCard API`: % updated by guest within 24h vs % auto-cancelled commission-free. |
| 20 | **Folio Window 1 vs Window 2 Ancillary Capture by Channel** | Finance / F&B / Spa | Measures how much incremental Window 2 spend (Thermal Spa, À La Carte, Minibar) guests from each OTA channel generate on property. |
| 21 | **GDS Corporate & Consortia Production Report** | Corporate Sales | Tracks Sabre, Amadeus, Galileo, and Worldspan bookings by IATA agency number, LRA corporate rate code, and consortia fee cost. |
| 22 | **Channel Mapping Health & Orphan Rate Plan Audit** | Revenue / System Admin| Lists any PMS room types or rate plans that are unmapped, disabled, or failing validation on external extranets. |
| 23 | **Stop-Sell & Restriction Opportunity Cost (Regret/Denial)** | Revenue Manager | Estimates demand turned away during CTA / MinLOS / Stop-Sell periods using booking engine and metasearch look-to-book denial logs. |
| 24 | **Wholesale / Bedbank Opaque Rate Leakage Tracker** | Sales / Distribution | Identifies B2B net rates (Hotelbeds, Paximum, WebBeds) that leaked onto public B2C metasearch engines without package bundling. |
| 25 | **Omnichannel Messaging SLA & First-Response Time Report** | Front Office Manager | Tracks median response time (minutes) to Airbnb, Booking.com, and Expedia guest messages, protecting Airbnb Superhost / BDC Preferred badges. |
| 26 | **Timeshare Rental Pool Channel Contribution Report** | Timeshare Administration| Tracks which external OTAs sell the highest volume of owner-consigned weeks and calculates net owner payout after channel commission deduction. |
| 27 | **Multi-Currency FX Realized Gain/Loss on OTA Settlements** | Finance / Treasury | Compares EUR/USD reservation booking-date TCMB exchange rate against actual TRY settlement on date of VCC capture or B2B wire payment. |
| 28 | **Look-to-Book Ratio on B2B XML Pull API (Paximum/TOs)** | IT / Distribution | Monitors search query volume vs confirmed bookings per B2B XML partner to throttle abusive scrapers or caching bots. |

---

### 5.2 PostgreSQL DDL Schemas for Channel Manager, VCC Guardrails & Commission Reconciliation

```sql
-- =============================================================================
-- PANOPTESH NATIVE CRS, CHANNEL MANAGER, OTA VCC & RECONCILIATION SCHEMA
-- =============================================================================

CREATE TYPE channel_payment_model AS ENUM ('HOTEL_COLLECT', 'OTA_COLLECT_NET_VCC', 'OTA_COLLECT_GROSS_VCC', 'B2B_AR_VOUCHER');
CREATE TYPE vcc_lifecycle_status AS ENUM ('NOT_APPLICABLE', 'SCHEDULED_LOCKED', 'ACTIVE_READY', 'CAPTURED_SETTLED', 'PARTIALLY_CAPTURED', 'DECLINED_EXCEPTION', 'EXPIRED_UNCHARGED', 'CANCELLED_VOID');
CREATE TYPE ota_reconciliation_status AS ENUM ('MATCHED_OK', 'PENDING_NO_SHOW_PUSH', 'PENDING_STAY_SHORTENED_PUSH', 'PENDING_INVALID_CARD_CANCEL', 'DISPUTE_SUBMITTED', 'SETTLED_FINAL');

-- 1. Distribution Channels & Connectivity Endpoints
CREATE TABLE crs_distribution_channels (
    channel_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id             UUID NOT NULL,
    channel_code            VARCHAR(32) NOT NULL UNIQUE, -- 'BOOKING_COM', 'EXPEDIA', 'AIRBNB', 'OTELZ', 'PAXIMUM_XML', 'ETSTUR'
    channel_name            VARCHAR(120) NOT NULL,
    channel_category        VARCHAR(32) NOT NULL,        -- 'GLOBAL_OTA', 'VACATION_RENTAL', 'METASEARCH', 'TURKISH_TO', 'B2B_XML', 'GDS'
    default_commission_pct  NUMERIC(5,2) NOT NULL DEFAULT 15.00,
    pricing_model           VARCHAR(32) NOT NULL DEFAULT 'OBP', -- 'RBP', 'OBP', 'LOS_STRING', 'TURKISH_PP_MULTIPLIER'
    invoice_cutoff_day      SMALLINT NOT NULL DEFAULT 4, -- e.g. 4th day of following month for Booking.com/Expedia
    max_allowed_stack_disc  NUMERIC(5,2) NOT NULL DEFAULT 30.00, -- Hard ceiling on cumulative stacked promotions %
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    circuit_breaker_tripped BOOLEAN NOT NULL DEFAULT FALSE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Room, Rate & Turkish Tour Operator Multiplier Mapping
CREATE TABLE crs_channel_rate_mappings (
    mapping_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id              UUID NOT NULL REFERENCES crs_distribution_channels(channel_id),
    pms_room_type_id        UUID NOT NULL,
    pms_rate_plan_id        UUID NOT NULL,
    external_room_code      VARCHAR(64) NOT NULL,
    external_rate_code      VARCHAR(64) NOT NULL,
    gross_up_markup_pct     NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    hard_floor_gross_rate   NUMERIC(12,2) NOT NULL,      -- Anti-rate-leakage absolute minimum floor
    per_stay_cleaning_fee   NUMERIC(12,2) NOT NULL DEFAULT 0.00, -- Airbnb/Vrbo Villa Cleaning Fee routed to HK GL
    -- Turkish Tour Operator (ETS/Jolly/Paximum) Multiplier & Child Age Brackets (JSONB)
    to_multiplier_matrix    JSONB DEFAULT '{"sgl": 1.50, "dbl": 2.00, "trp": 2.70, "quad": 3.40, "chd1_max_age": 11.99, "chd1_factor": 0.00, "chd2_max_age": 11.99, "chd2_factor": 0.50}'::JSONB,
    UNIQUE (channel_id, external_room_code, external_rate_code)
);

-- 3. OTA Virtual Credit Card (VCC) Vault Binding & Window 1 Isolation Guardrail
CREATE TABLE crs_ota_virtual_cards (
    vcc_id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id              UUID NOT NULL UNIQUE,
    channel_id                  UUID NOT NULL REFERENCES crs_distribution_channels(channel_id),
    pci_vault_token             VARCHAR(128) NOT NULL,   -- Tokenized in PCI-DSS Level 1 Proxy; ZERO raw PAN stored
    masked_pan                  VARCHAR(24) NOT NULL,    -- e.g. '541275******8821'
    card_bin                    VARCHAR(8) NOT NULL,
    payment_model               channel_payment_model NOT NULL,
    vcc_activation_date         DATE NOT NULL,           -- Earliest allowed charge date
    vcc_expiration_date         DATE NOT NULL,           -- Hard card expiry date
    vcc_currency                CHAR(3) NOT NULL,        -- 'TRY', 'EUR', 'USD'
    vcc_exact_authorized_amount NUMERIC(12,2) NOT NULL,  -- Exact ceiling loaded by OTA
    vcc_captured_amount         NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    vcc_status                  vcc_lifecycle_status NOT NULL DEFAULT 'SCHEDULED_LOCKED',
    bound_folio_window_id       UUID NOT NULL,           -- STRICTLY Folio Window 1 (Room + Board Only)
    bound_window_number         SMALLINT NOT NULL DEFAULT 1 CHECK (bound_window_number = 1),
    allow_incidental_charges    BOOLEAN NOT NULL DEFAULT FALSE CHECK (allow_incidental_charges = FALSE),
    allow_guest_refunds         BOOLEAN NOT NULL DEFAULT FALSE CHECK (allow_guest_refunds = FALSE),
    last_batch_attempt_at       TIMESTAMPTZ,
    last_decline_code           VARCHAR(32),
    last_decline_reason         TEXT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vcc_morning_batch_charger 
    ON crs_ota_virtual_cards (vcc_activation_date, vcc_status) 
    WHERE vcc_status IN ('SCHEDULED_LOCKED', 'ACTIVE_READY');

-- 4. Database Trigger Guardrail: Hard-Block Extras & Cross-Instrument Refunds on OTA VCC
CREATE OR REPLACE FUNCTION fn_enforce_ota_vcc_folio_guardrails()
RETURNS TRIGGER AS $$
DECLARE
    v_is_vcc BOOLEAN;
    v_bound_window UUID;
    v_authorized_max NUMERIC(12,2);
    v_already_captured NUMERIC(12,2);
BEGIN
    SELECT TRUE, bound_folio_window_id, vcc_exact_authorized_amount, vcc_captured_amount
      INTO v_is_vcc, v_bound_window, v_authorized_max, v_already_captured
      FROM crs_ota_virtual_cards
     WHERE pci_vault_token = NEW.payment_instrument_token;

    IF v_is_vcc IS TRUE THEN
        -- Guardrail 1: Never allow charging OTA VCC on Folio Window 2+ (Minibar/Spa/Extras)
        IF NEW.folio_window_id <> v_bound_window OR NEW.folio_window_number <> 1 THEN
            RAISE EXCEPTION 'ERR_VCC_INCIDENTAL_CHARGE_PROHIBITED: OTA Virtual Credit Card can ONLY settle Folio Window 1 (Room & Package Board). Route guest extras to Window 2.';
        END IF;

        -- Guardrail 2: Never allow over-capturing beyond exact authorized VCC balance
        IF NEW.transaction_type = 'CAPTURE' AND (v_already_captured + NEW.amount) > v_authorized_max THEN
            RAISE EXCEPTION 'ERR_VCC_BALANCE_EXCEEDED: Attempted capture (%) exceeds exact authorized OTA VCC balance (%).', (v_already_captured + NEW.amount), v_authorized_max;
        END IF;

        -- Guardrail 3: Block blind or guest-deposit refunds onto OTA VCC
        IF NEW.transaction_type = 'REFUND' AND NEW.is_ota_modification_downgrade IS NOT TRUE THEN
            RAISE EXCEPTION 'ERR_VCC_REFUND_FORBIDDEN: Guest personal refunds cannot be routed to an OTA Virtual Credit Card.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Inbound OTA Modification Hurdle Quarantine & Re-Pricing Queue
CREATE TABLE crs_modification_quarantine_queue (
    quarantine_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id              UUID NOT NULL,
    channel_id                  UUID NOT NULL REFERENCES crs_distribution_channels(channel_id),
    external_reservation_code   VARCHAR(64) NOT NULL,
    violation_type              VARCHAR(48) NOT NULL, -- 'MIN_LOS_SHORTENED_BYPASS', 'CTA_VIOLATION', 'LOS_DISCOUNT_FORFEITED', 'UNPRICED_CHILD_ADDITION'
    original_check_in           DATE NOT NULL,
    original_check_out          DATE NOT NULL,
    original_gross_amount       NUMERIC(12,2) NOT NULL,
    requested_check_in          DATE NOT NULL,
    requested_check_out         DATE NOT NULL,
    ota_submitted_gross_amount  NUMERIC(12,2) NOT NULL,
    recalculated_fair_amount    NUMERIC(12,2) NOT NULL,
    active_min_los_hurdle       SMALLINT NOT NULL,
    raw_ota_xml_payload         TEXT NOT NULL,
    resolution_status           VARCHAR(32) NOT NULL DEFAULT 'PENDING_REVIEW', -- 'PENDING_REVIEW', 'REPRICED_ACCEPTED', 'REJECTED_KEPT_ORIGINAL', 'CANCELLED'
    guest_notified_at           TIMESTAMPTZ,
    resolved_by                 UUID,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Monthly OTA Commission Reconciliation Workbench Ledger
CREATE TABLE crs_ota_commission_reconciliation (
    recon_id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id                  UUID NOT NULL REFERENCES crs_distribution_channels(channel_id),
    billing_month               CHAR(7) NOT NULL,        -- e.g. '2026-10'
    reservation_id              UUID NOT NULL,
    external_reservation_code   VARCHAR(64) NOT NULL,
    pms_reservation_status      VARCHAR(32) NOT NULL,    -- 'CHECKED_OUT', 'NO_SHOW', 'CANCELLED', 'EARLY_DEPARTURE'
    ota_recorded_status         VARCHAR(32) NOT NULL,
    original_ota_gross_amount   NUMERIC(12,2) NOT NULL,
    pms_actual_room_revenue     NUMERIC(12,2) NOT NULL,  -- Actual collected room revenue (e.g. 0.00 on waived no-show, or shortened stay total)
    ota_billed_commission_amt   NUMERIC(12,2) NOT NULL,
    pms_expected_commission_amt NUMERIC(12,2) NOT NULL,
    commission_overcharge_diff  NUMERIC(12,2) GENERATED ALWAYS AS (ota_billed_commission_amt - pms_expected_commission_amt) STORED,
    recon_status                ota_reconciliation_status NOT NULL DEFAULT 'MATCHED_OK',
    ota_reporting_api_tx_id     VARCHAR(128),            -- Confirmation ID from Booking.com/Expedia Reporting API
    cutoff_deadline_at          TIMESTAMPTZ NOT NULL,    -- e.g. '2026-11-04 23:59:59+03'
    submitted_by                UUID,
    submitted_at                TIMESTAMPTZ,
    UNIQUE (channel_id, billing_month, external_reservation_code)
);
```


### 5.3 Extended PostgreSQL DDL: Turkish Tour Operator Allotments, Airbnb Rental Pool Splits & Omnichannel Inbox

```sql
-- 7. Turkish Tour Operator Contracted Allotment (Kontenjan) & Early Booking (EB) Ledger
CREATE TABLE crs_tour_operator_allotments (
    allotment_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id                  UUID NOT NULL REFERENCES crs_distribution_channels(channel_id), -- e.g. 'ETSTUR', 'JOLLY', 'SETUR'
    pms_room_type_id            UUID NOT NULL,
    stay_date                   DATE NOT NULL,
    contracted_base_allotment   SMALLINT NOT NULL DEFAULT 0, -- Guaranteed allotment rooms
    sold_allotment_count        SMALLINT NOT NULL DEFAULT 0,
    release_days_prior          SMALLINT NOT NULL DEFAULT 3, -- Release period before stay_date
    allow_on_request_sorsat     BOOLEAN NOT NULL DEFAULT TRUE,
    eb_tier_code                VARCHAR(32),                 -- 'EB_TIER_1_35PCT', 'EB_TIER_2_25PCT'
    eb_booking_window_start     DATE,
    eb_booking_window_end       DATE,
    eb_discount_pct             NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    agency_kickback_pct         NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    UNIQUE (channel_id, pms_room_type_id, stay_date)
);

-- 8. Airbnb / Vrbo Villa & Timeshare Rental Pool Fee Split Ledger
CREATE TABLE crs_vacation_rental_fee_splits (
    split_id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id              UUID NOT NULL UNIQUE,
    channel_id                  UUID NOT NULL REFERENCES crs_distribution_channels(channel_id),
    external_listing_id         VARCHAR(64) NOT NULL,
    timeshare_owner_contract_id UUID,                        -- NULL if developer-owned; populated if Owner Rental Pool week
    gross_accommodation_fare    NUMERIC(12,2) NOT NULL,      -- Subject to Owner Rental Pool revenue share
    per_stay_cleaning_fee       NUMERIC(12,2) NOT NULL DEFAULT 0.00, -- Routed 100% to Housekeeping GL (Excluded from Owner Split!)
    extra_guest_fee             NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    ota_host_service_fee        NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    security_deposit_hold_amt   NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    security_deposit_status     VARCHAR(32) NOT NULL DEFAULT 'NONE', -- 'NONE', 'AUTHORIZED_HOLD', 'RELEASED', 'AIRCOVER_CLAIM_FILED'
    net_commissionable_room_rev NUMERIC(12,2) GENERATED ALWAYS AS (gross_accommodation_fare - ota_host_service_fee) STORED,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Unified Omnichannel OTA Guest Messaging Inbox (Airbnb, Booking.com, Expedia)
CREATE TABLE crs_omnichannel_guest_messages (
    message_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id                  UUID NOT NULL REFERENCES crs_distribution_channels(channel_id),
    reservation_id              UUID,                        -- Nullable for Airbnb pre-booking inquiries
    external_thread_id          VARCHAR(128) NOT NULL,
    external_message_id         VARCHAR(128) NOT NULL UNIQUE,
    direction                   VARCHAR(16) NOT NULL CHECK (direction IN ('INBOUND_GUEST', 'OUTBOUND_HOTEL', 'SYSTEM_AUTO')),
    sender_name                 VARCHAR(120),
    message_body                TEXT NOT NULL,
    attachments_json            JSONB DEFAULT '[]'::JSONB,
    contains_undeclared_child   BOOLEAN NOT NULL DEFAULT FALSE, -- Flagged by NLP scanner
    sla_due_at                  TIMESTAMPTZ,
    replied_at                  TIMESTAMPTZ,
    handled_by_user_id          UUID,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

### 5.4 Retrospective Architectural Reasoning & Design Trade-Offs

1. **Why Embed the CRS & Channel Manager Inside the Core PMS Database Instead of Using an External Rest/HTNG Bridge?**
   * *Context*: At Narven Termal Kasaba, a single 3+1 Forest Villa or a last-available Timeshare Rental Pool apartment can be simultaneously viewed on Booking.com, Airbnb, Otelz, and ETS Tur.
   * *Decision*: By sharing the exact same PostgreSQL + Redis atomic availability counter (`SELECT ... FOR UPDATE` + sub-500ms event-driven webhook emitter), any direct walk-in, phone reservation, timeshare owner usage lock, or OTA booking decrements the central inventory pool in `< 50ms` and broadcasts delta ARI pushes to all connected OTAs in `< 500ms`, completely eliminating the 30–180 second "Two-Hop Split-Brain" window of external channel managers.
2. **Why Enforce Dual-Window Folio Isolation (`Window 1 = OTA VCC`, `Window 2 = Guest Incidentals`) at the PostgreSQL Trigger Layer?**
   * *Context*: UI-only warnings fail during high-stress Friday check-outs or shift changes. When a receptionist accidentally charges a guest's `₺3,500` thermal spa massage to an OTA Virtual Credit Card—or refunds a guest's cash deposit onto a Booking.com VCC—accounting loses hours of reconciliation labor and risks violating OTA rate confidentiality.
   * *Decision*: Enforcing `bound_window_number = 1`, `allow_incidental_charges = FALSE`, and `allow_guest_refunds = FALSE` via `fn_enforce_ota_vcc_folio_guardrails()` makes it mathematically and structurally impossible for any POS charge or guest refund to touch the OTA VCC token.
3. **Why Quarantine Shortened-Stay Modifications (`HURDLE_VIOLATION_MODIFICATION_QUEUE`) Instead of Auto-Accepting OTA Modification XMLs?**
   * *Context*: OTAs allow guests to self-modify stay dates on mobile apps. Without pre-commit validation, guests routinely book 4 nights to bypass a 3-night Saturday `MinLOS` hurdle (and capture a 4-night multi-day discount), then modify the booking down to 1 Saturday night.
   * *Decision*: Intercepting inbound `OTA_HotelResModifyNotifRQ` payloads against historical and current `MinLOS`/`CTA` hurdles protects high-demand weekend occupancy and forces automated re-pricing to the 1-night rack rate before committing ledger changes.
