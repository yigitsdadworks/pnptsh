# Strategic Functional & Technical Specification: Revenue Management (RMS), Fixed Assets & Apartment Furnishings (*Demirbaş*), UHF-RFID Laundry, Concessionaire Retail (*Kapalı Sokaklar*) & Reputation Hub

**Document Reference:** `SPEC-PANOPTESH-RMS-ASSET-014`  
**Classification:** Core Functional, Revenue Optimization & Asset Lifecycle Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey) — 450+ Furnished Timeshare Apartments & Villas, Thermal Bathrobe/Linen Laundry, *Kapalı Sokaklar* Commercial Shops & Thermal Competitor Rate Shopping  
**Competitive Benchmarks:** IDeaS G3 RMS, Duetto (GameChanger / BlockBuster), ReviewPro (Shiji), TrustYou, Amadeus HotSOS / Maximo CMMS, Infor Hospitality

---

## 1. Executive Overview & Retrospective Architectural Reasoning

Why are these five operational subsystems essential for a complete hybrid resort and timeshare platform?
1. **The Furnished Timeshare Apartment Problem (*Daire İçi Demirbaş ve Hasar Kontrolü*):**
   * *Reasoning:* Unlike a standard hotel room that only contains a bed, TV, and minibar, Narven's 1+1, 2+1, 3+1 apartments and villas are **fully furnished homes** equipped with refrigerators, dishwashers, ovens, toaster/kettle sets, 6-person porcelain dinnerware sets, pots, pans, and thermal bath fixtures. When 450 families rotate out on a Friday, items get broken or accidentally packed. Without a **Unit Furnishing Inventory & Turnover Damage Checklist (*Daire Demirbaş ve Hasar Tutanak Sistemi*)** integrated into the maid's mobile app and Front Desk checkout screen, the resort absorbs hundreds of thousands of TRY in unrecovered breakage every season.
2. **The Thermal Resort Bathrobe & Towel Velocity Problem (*Termal Bornoz ve Havlu Sirkülasyonu*):**
   * *Reasoning:* In a standard city hotel, a guest uses 1 towel per day. In a thermal resort with indoor/outdoor pools, *Hamam*, saunas, and private family baths, a family of 4 uses **8 to 12 heavy towels and 4 bathrobes (*bornoz*) per day**! Losing or over-washing textiles is a massive hidden cost. Embedding washable **UHF-RFID tags** into every bathrobe, sheet, and thermal towel allows bulk portal scanning at laundry chutes, floor carts, and spa towel desks.
3. **The *Kapalı Sokaklar* Concessionaire / Tenant Shop Economy (*Ciro Kirası ve Bileklik Tahsilatı*):**
   * *Reasoning:* Narven's indoor covered streets (*Kapalı Sokaklar*) feature third-party leased shops (barber/hairdresser, photography studio, boutique clothing, local Bolu gourmet shop, toy store). Guests want to pay everywhere with their **cashless Narven RFID wristband**, even in leased shops! Panoptesh acts as the **Campus Clearinghouse**: the tenant shop accepts wristband taps via a Panoptesh Merchant Terminal, the charge posts to the guest's folio, and Panoptesh settles the net payout to the tenant after deducting contracted base rent, utilities, and **Turnover Rent % (*Ciro Kirası*)**.

```mermaid
graph TB
    subgraph RMS_Engine["1. AI Revenue Management & Open Pricing (IDeaS G3 / Duetto Superset)"]
        RateShopper[Thermal Competitor Rate Shopper<br/>Bolu, Abant, Sapanca, AfyonOTA Scrape]
        OpenPricing[Open Pricing & FPLOS Hurdle Solver<br/>Independent Segment/Channel/Unit Pricing]
        BlockBuster[MICE Group Displacement Analyzer<br/>Group Room + BEO Margin vs Displaced Transient + Spa]
        PoolYield[Rental Pool Consignment Yield Optimizer]
    end

    subgraph Fixed_Assets_CMMS["2. Fixed Assets, Apartment Demirbaş & CMMS"]
        UnitBOM[Apartment Furnishing Manifest<br/>Daire İçi Demirbaş & Mutfak Envanteri]
        DamageCheck[Checkout Damage & Missing Item Flow<br/>Maid Photo -> Instant Folio Charge / Deposit Hold]
        AssetZimmet[Enterprise Fixed Assets & Staff Zimmet<br/>Barcodes, Warranties, AMC & Preventive Maintenance]
    end

    subgraph Laundry_UHF["3. Commercial Laundry & UHF-RFID Textile Engine"]
        RFIDPortal[Bulk UHF-RFID Chute & Cart Scanners<br/>Soil In -> Wash Cycle Count -> Clean Out]
        SpaTowel[Spa Towel Card / Wristband Deposit Gate<br/>Prevents Unreturned Bathrobes & Pool Towels]
    end

    subgraph Retail_Reputation["4. Kapalı Sokaklar Retail Clearinghouse & Reputation Hub"]
        Concession[Leased Shop Wristband Clearinghouse<br/>Base Rent + Ciro Kirası Auto-Offset]
        Reputation[ReviewPro / TrustYou Sentiment Hub<br/>Google, Booking, ETS, Şikayetvar -> Linked to Room & Staff]
    end

    RateShopper --> OpenPricing
    OpenPricing --> PoolYield
    BlockBuster --> OpenPricing
    UnitBOM --> DamageCheck
    RFIDPortal --> SpaTowel
```

---

## 2. AI Revenue Management System (RMS) & Dynamic Open Pricing Suite

### 2.1 Open Pricing vs. Derived BAR Hierarchy (Duetto / IDeaS Hybrid)
* **Base & Derived Rate Hierarchies:** Supports traditional parent-child rate derivation (e.g., `HB = BB + 850 TRY`; `2+1 Apartment = 1+1 Apartment * 1.35`; `Non-Refundable = Flexible - 12%`) evaluated via the L4 AST Engine.
* **Independent Segment & Channel Open Pricing:** Allows Revenue Managers to break lockstep when needed—yielding OTA channels down by only 5% while discounting direct web/loyalty repeat guests by 15% during shoulder midweeks without violating public rate-parity displays.
* **Full Pattern Length of Stay (FPLOS) & Hurdle Price Matrix:**
  * Calculates a hurdle revenue value per room-night for every future date based on unconstrained demand forecasts.
  * Automatically recommends or enforces `MinLOS`, `MaxLOS`, `CTA` (Closed to Arrival), and `CTD` (Closed to Departure)—for instance, preventing a 1-night Saturday stay from blocking a 4-night Friday-to-Tuesday thermal package!

### 2.2 Thermal & Regional Competitor Rate Shopper (*Rakip Fiyat Takibi*)
* Tracks daily public rates, board types, child policies, and stop-sale statuses across a configurable comp-set (e.g., Gazelle Resort Bolu, Abant Palace, Büyük Abant, NG Sapanca, NG Afyon, Akrones Thermal) on Booking.com, ETS Tur, Jolly Tur, and Otelz.
* Displays a **Market Price Position Index** right inside Rule 10's **Strategic Pricing & Proposal Workspace**, alerting L2 Revenue Managers when a competitor closes sales (`Stop-Sell`) on a holiday week so Narven can immediately yield up its remaining transient and rental-pool inventory.

### 2.3 MICE Group Displacement Calculator (*BlockBuster*)
When Corporate Sales enters a 120-room inquiry in Suite 2:
$$\text{Net Group Value} = (\text{Group Room Rev} + \text{BEO F\&B Profit} + \text{Hall/AV Profit} - \text{Group Acquisition/Comp Cost})$$
$$\text{Displaced Transient Value} = \sum_{d} \text{Displaced Rooms}_d \times (\text{Expected Transient ADR}_d + \text{Expected Thermal/POS Ancillary Margin}_d - \text{OTA Commission}_d)$$
* The engine outputs a green/red **Accept / Counter-Offer / Reject Recommendation** and calculates the **Minimum Walk-Away Group Rate** required to remain profit-neutral.

---

## 3. Fixed Assets (*Demirbaş*), Apartment Furnishing Audits & CMMS

### 3.1 Apartment Bill of Furnishings (*Daire İçi Demirbaş ve Mutfak Envanteri*)
Every unit type (`1+1`, `2+1`, `3+1`, `Villa`) maintains a structured **Standard Unit Inventory Template (*Standart Daire Donanım Listesi*)**:
* **White Goods & Electronics:** Serial-numbered refrigerator, dishwasher, washing machine, built-in stove, Smart TV, hairdryer, iron, kettle/tea maker.
* **Furniture & Bedding:** Sofa bed, dining table, chairs, balcony set, mattresses, duvets.
* **Kitchen Smallwares (*Mutfak Çeyiz Paketi*):** 6 dinner plates, 6 soup bowls, 6 forks/knives/spoons, 6 tea glasses, 2 pots, 1 frying pan.
* **Turnover Damage & Missing Item Workflow:**
  1. During check-out inspection (`10:00–12:00`), if a housekeeper or floor supervisor spots a cracked TV screen, burned carpet, or missing smallwares, they tap **"Report Unit Damage/Missing Item"** on the mobile app, snap a photo, and select the item from the unit's manifest.
  2. The L4 Constant Panel looks up the item's replacement price (`demirbas_replacement_price_list`), immediately flags the departing reservation's Front Desk checkout screen (`PENDING_INSPECTION_HOLD`), and creates a replacement requisition for the Technical/Housekeeping depot.

### 3.2 Enterprise Fixed Assets, Staff Custody (*Zimmet*) & Preventive Maintenance (CMMS)
* **Asset Lifecycle & Staff *Zimmet*:**
  * Tracks all IT hardware (laptops, POS terminals, handheld terminals, walkie-talkies), kitchen machinery, medical spa devices, and maintenance tools via QR/UHF-RFID tags.
  * Generates digital **Staff Custody Receipts (*Personel Zimmet Tutanakları*)** signed on tablet; HR offboarding (`Suite 9`) blocks final clearance until all *zimmet* items are returned!
* **Preventive Maintenance (PM) & Calibration Scheduler:**
  * Schedules recurring maintenance by **Calendar Interval** (e.g., quarterly chiller descaling, monthly fire extinguisher check) or **Meter/Run-Hours** (e.g., thermal well pump every 500 run-hours).
  * Tracks external vendor **Annual Maintenance Contracts (AMC / *Yıllık Bakım Sözleşmeleri*)** and warranty expiration dates—warming L2 Technical Chief before paying for a repair on a machine that is still under manufacturer warranty!

---

## 4. Commercial Laundry & UHF-RFID Textile Circulation Engine (*Çamaşırhane*)

### 4.1 Washable UHF-RFID Textile Tracking
Every bathrobe, thermal towel, bedsheet, duvet cover, and staff uniform carries an industrial heat/water-resistant UHF-RFID transponder:
1. **Bulk Chute & Cart Scanning:** Housekeeping carts pass through a UHF portal antenna at the laundry dock, counting 300 soiled items in 2 seconds without manual sorting of dirty linen.
2. **Wash-Cycle Aging & Vendor Quality Benchmarking:**
   * Tracks exact wash count per individual item. If Supplier A's towels fray at 65 washes while Supplier B's last 140 washes, the system feeds **Cost-Per-Wash-Cycle** directly into Suite 8's Procurement e-Bidding comparison matrix!
3. **Spa Towel & Bathrobe Deposit Gate (*Havlu Kartı / Bileklik Zimmeti*):**
   * When a guest picks up a fresh thermal towel at the Ashvin SPA counter, the attendant scans the guest's wristband + the towel's UHF tag (`towel_loan_count + 1`). When dropped into the smart return bin, the antenna decrements `towel_loan_count`. Unreturned bathrobes/towels at check-out prompt the receptionist automatically.

---

## 5. *Kapalı Sokaklar* Concessionaire Retail Clearinghouse & Online Reputation Hub

### 5.1 Leased Shop Wristband Clearinghouse & *Ciro Kirası* Accounting
* **Lease Models Supported:**
  1. `FIXED_MONTHLY_RENT` (*Sabit Kira* — indexed to CPI/contract rules).
  2. `TURNOVER_PCT_RENT` (*Ciro Kirası* — e.g., 12% of gross sales).
  3. `HYBRID_MAX_OR_ADDITIVE` (*Asgari Sabit Kira + Ciro Farkı* — `MAX(FixedRent, Sales * Pct)`).
* **Frictionless Guest Wristband Spend at Leased Shops:**
  * Leased shops (hairdresser, photo studio, souvenir boutique) use a restricted **Panoptesh Concessionaire POS Terminal**.
  * Guest taps wristband $\rightarrow$ Charge posts to Guest Folio (`CONCESSION_PASS_THROUGH_LIABILITY`, **0% resort revenue distortion**) $\rightarrow$ End-of-month settlement statement automatically nets out the shop's owed Rent, Common Area Maintenance (*Ortak Alan Gider Payı*), and Sub-Metered Shop Electricity/Water before forwarding the net payable voucher to Logo/Mikro!

### 5.2 Online Reputation Management & Root-Cause Attribution (ReviewPro / TrustYou Superset)
* Aggregates post-stay surveys + public reviews (Google, Booking.com, TripAdvisor, Otelpuan, Şikayetvar, ETS Tur).
* **Deterministic Operational Attribution:** When a verified guest leaves a review complaining about *"slow dinner check-in"* or *"lukewarm room radiator"*, Panoptesh automatically attaches the metadata of that stay: **Unit Number (`Block C-302`), Housekeeper Assigned, BMS Room Temperature Log (`20.1°C`), and Buffet Turnstile Tap Timestamp (`19:42`)**, converting vague complaints into hard engineering DÖF actions!

---

## 6. Production PostgreSQL DDL Schema (RMS, Fixed Assets, UHF Laundry & Concessionaires)

```sql
-- =============================================================================
-- 1. APARTMENT FURNISHING MANIFEST & TURNOVER DAMAGE INSPECTIONS
-- =============================================================================
CREATE TABLE ast_unit_furnishing_manifests (
    manifest_item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    node_id UUID NOT NULL,
    item_code VARCHAR(64) NOT NULL,
    item_name VARCHAR(128) NOT NULL,
    item_category VARCHAR(32) NOT NULL CHECK (item_category IN (
        'WHITE_GOODS','ELECTRONICS','FURNITURE','KITCHEN_SMALLWARES','BATH_TEXTILES'
    )),
    serial_number VARCHAR(128),
    standard_qty INTEGER NOT NULL DEFAULT 1,
    replacement_charge_amount NUMERIC(18,4) NOT NULL,
    warranty_expires_at DATE,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE TABLE hk_turnover_damage_reports (
    damage_report_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    node_id UUID NOT NULL,
    reservation_id UUID NOT NULL,
    manifest_item_id UUID NOT NULL REFERENCES ast_unit_furnishing_manifests(manifest_item_id),
    incident_type VARCHAR(24) NOT NULL CHECK (incident_type IN ('DAMAGED_BROKEN','MISSING_UNRETURNED')),
    missing_or_damaged_qty INTEGER NOT NULL DEFAULT 1,
    evidence_photo_uris TEXT[] NOT NULL,
    proposed_charge_amount NUMERIC(18,4) NOT NULL,
    resolution_status VARCHAR(24) NOT NULL DEFAULT 'PENDING_FO_REVIEW' CHECK (resolution_status IN (
        'PENDING_FO_REVIEW','POSTED_TO_FOLIO','WAIVED_BY_L2','WEAR_AND_TEAR_ABSORBED'
    )),
    reported_by_staff_id UUID NOT NULL,
    reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 2. UHF-RFID TEXTILE & BATHROBE CIRCULATION REGISTRY
-- =============================================================================
CREATE TABLE lnd_rfid_textile_items (
    textile_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    epc_uhf_tag VARCHAR(64) NOT NULL,
    textile_type VARCHAR(32) NOT NULL CHECK (textile_type IN (
        'THERMAL_BATHROBE','POOL_TOWEL','BATH_TOWEL','BEDSHEET_KING','DUVET_COVER','STAFF_UNIFORM'
    )),
    vendor_account_id UUID,
    put_in_service_date DATE NOT NULL DEFAULT CURRENT_DATE,
    wash_cycle_count INTEGER NOT NULL DEFAULT 0,
    max_rated_wash_cycles INTEGER NOT NULL DEFAULT 120,
    current_location_state VARCHAR(32) NOT NULL DEFAULT 'CLEAN_STORAGE' CHECK (current_location_state IN (
        'CLEAN_STORAGE','FLOOR_CART','IN_ROOM','LOANED_TO_GUEST_WRISTBAND',
        'SOILED_CHUTE','IN_WASH_TUNNEL','RAG_RETIRED','MISSING_LOST'
    )),
    loaned_to_band_id UUID,
    last_scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_lnd_epc_uhf_tag
    ON lnd_rfid_textile_items (epc_uhf_tag) WHERE deleted_at IS NULL;

-- =============================================================================
-- 3. KAPALI SOKAKLAR CONCESSIONAIRE LEASE & WRISTBAND CLEARINGHOUSE
-- =============================================================================
CREATE TABLE ret_concessionaire_leases (
    lease_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_account_id UUID NOT NULL,
    shop_unit_code VARCHAR(32) NOT NULL,
    shop_brand_name VARCHAR(128) NOT NULL,
    lease_daterange DATERANGE NOT NULL,
    rent_model VARCHAR(24) NOT NULL CHECK (rent_model IN (
        'FIXED_ONLY','TURNOVER_PCT_ONLY','MAX_OF_FIXED_OR_PCT','FIXED_PLUS_PCT'
    )),
    monthly_base_rent NUMERIC(18,4) NOT NULL DEFAULT 0,
    turnover_rent_pct NUMERIC(8,4) NOT NULL DEFAULT 0,
    wristband_clearing_fee_pct NUMERIC(8,4) NOT NULL DEFAULT 2.5000,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);
```

