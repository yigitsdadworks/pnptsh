# Strategic Technical Specification: Strategic Pricing Proposals, Dynamic Board Matrix, Multi-Location WMS & SKT Engine

**Document Reference:** `SPEC-PANOPTESH-OPS-004`  
**Classification:** Core System Architecture & Operational Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey)  
**Workspace Master Copy:** [`research004_proposals_upsell_warehouse.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/research004_proposals_upsell_warehouse.md)

---

## 1. Executive Overview

This specification establishes three expansive operational pillars for the Panoptesh enterprise platform, engineered with complete administrative flexibility:
1. **Strategic Pricing & Proposal Workspace:** A unified negotiation, simulation, and approval canvas for both **Yıldat (Annual Maintenance Fees)** and **Dynamic Seasonal/Holiday Room Tariffs** (e.g., Ramazan/Kurban Bayramı, winter thermal peak, school breaks). Includes proactive system triggers prompting L2 directors to initiate proposals before key deadlines.
2. **Universal Board & Meal Plan Matrix (Total Dining Flexibility):** A decoupled board-type engine supporting standard regimes (RO, BB, HB, FB, AI, UAI) as well as arbitrary composite packages (e.g., Dinner-Only Group Packages, Ramadan Iftar+Sahur plans, Conference Lunches) with automated revenue unbundling and RFID entitlement tracking.
3. **Timeshare Resident Pre-Arrival Lifecycle & Parameterized Consignment:** Automated multi-channel engagement prompting deeded owners ahead of their stay to confirm occupancy or release into the Rental Pool (*Kiralama Havuzu*), with cutoffs and revenue shares managed dynamically in the L4 Constant Panel.
4. **Enterprise Multi-Location Warehouse Management System (Multi-Depot WMS) & FEFO/SKT Engine:** Full inventory management covering Central Goods Inwarding (*Mal Kabul / Ana Depo*), distributed departmental sub-warehouses (Kitchens, Bars, Housekeeping Linen, Technical Spares, Pool Chemistry), inter-depot transfers, and proactive chef expiration radar (*Son Kullanma Tarihi - SKT*).

```mermaid
graph TD
    subgraph Multi-Location Warehouse Network (Multi-Depot WMS)
        Receiving[Central Dock & Receiving Hub<br/>Mal Kabul & Lot/SKT Tagging]
        CentralDepo[(Central Warehouse / Ana Depo)]
        KitchenDepo[(Main Kitchen Sub-Depot)]
        AlaCarteDepo[(A La Carte Kitchen Depot)]
        BarDepo[(Thermal & Vitamin Bar Depot)]
        LinenDepo[(Housekeeping Linen Depot)]
        TechDepo[(Technical Spares & Maintenance Depot)]
        PoolChemDepo[(Pool & Water Chemistry Depot)]
        
        Receiving --> CentralDepo
        CentralDepo -->|Transfer Slip| KitchenDepo
        CentralDepo -->|Transfer Slip| AlaCarteDepo
        CentralDepo -->|Transfer Slip| BarDepo
        CentralDepo -->|Transfer Slip| LinenDepo
        CentralDepo -->|Transfer Slip| TechDepo
        CentralDepo -->|Transfer Slip| PoolChemDepo
    end

    subgraph Dynamic Meal Plan Matrix & Food Waste Engine
        UniversalBoard[Universal Board Matrix<br/>RO, BB, HB, FB, AI, Custom Dinner-Only]
        FEFOEngine[FEFO Stock Depletion Engine]
        ExpiryRadar[Daily 06:00 AM Expiry Radar]
        ChefNudge[Proactive Chef Recipe Recommender<br/>Open-Buffet Specials & Staff Cafeteria]
        
        KitchenDepo --> FEFOEngine
        FEFOEngine --> ExpiryRadar
        ExpiryRadar --> ChefNudge
        ChefNudge --> UniversalBoard
    end

    subgraph Governance & Resident Pipeline
        ProposalSpace[Strategic Proposal Workspace<br/>L2 Propose -> L3 Approve -> L4 Commit]
        ResidentEngine[Pre-Arrival Decision Pipeline<br/>Parameterized Cutoffs via Constant Panel]
        
        ProposalSpace --> UniversalBoard
        ResidentEngine --> UniversalBoard
    end
```

---

## 2. Enterprise Multi-Location Warehouse Management System (Multi-Depot WMS)

A resort and timeshare property like Narven cannot operate with a single inventory bucket. Food, beverages, chemicals, linens, and machinery parts move through a complex physical supply chain.

### 2.1 Multi-Tier Storage Topology & Depot Hierarchy
The platform establishes an arbitrary, multi-level warehouse hierarchy:
1. **Central Receiving & Main Depots (*Ana Depolar*):**
   * **Central F&B Receiving Hub (*Mal Kabul*):** Physical dock where all external vendor shipments arrive. Inspects quality, weight, temperature, and captures Lot/SKT data.
   * **Central Dry Food Warehouse (*Kuru Gıda Ana Depo*).**
   * **Central Cold Chain Facility (*Soğuk Hava Depoları*):** Sub-divided into Meat (-18°C), Poultry (+2°C), Dairy (+4°C), and Fresh Produce (+8°C).
   * **Central Non-Food Warehouse (*Genel Tüketim & Kimyasal Depo*):** Paper goods, guest amenities, cleaning chemicals.
   * **Central Technical Spares Depot (*Teknik Malzeme & Yedek Parça Deposu*).**
2. **Departmental & Satellite Sub-Warehouses (*Tali / Departman Depoları*):**
   * **Main Open-Buffet Kitchen Depo (*Ana Mutfak Tali Depo*):** Daily working inventory.
   * **A La Carte Restaurant Kitchens (*A La Carte Mutfak Depoları*):** Specialized fine-dining inventory.
   * **Pastry & Bakery Workshop (*Pastane Depo*):** Flour, chocolate, dairy, sugars.
   * **Thermal & Vitamin Bar Depots (*Vitamin Bar & Havuz Büfe Depoları*):** Fresh fruits, syrups, bottled waters, retail snacks.
   * **Housekeeping Floor Linen Stations (*Kat Ofisleri & Çamaşırhane Depoları*):** Clean bed linens, bathrobes, towels, soaps, mini-bars.
   * **Pool & Thermal Chemistry Depot (*Havuz Kimyasalları Depo*):** Chlorine, pH regulators, flocculants.

### 2.2 Inter-Depot Requisitions & Stock Transfers
* **Requisition Workflows (*Ambar Talep Fişi*):**
  * Department chiefs (L2 - e.g., Head Baker, Vitamin Bar Supervisor) submit internal material requisitions to the Central Warehouse.
  * System enforces par-level thresholds: if the Vitamin Bar requests 50 cases of mineral water, but its designated maximum storage capacity is 30, the system flags the variance for manager override.
* **Transfer Slips & In-Transit Auditing (*Ambar Transfer Fişi*):**
  * Stock does not simply vanish from one location and appear in another. The central warehouse picker scans the dispatch pallet, placing items in `IN_TRANSIT` state.
  * The receiving satellite depot scans items upon physical arrival to complete the transfer, eliminating stock shrinkage between buildings.
* **Wastage, Breakage & Spoilage Slips (*Fire & Zayi Fişleri*):**
  * Damaged goods, broken bottles, or spoiled perishables require formal disposal ticketing with required photo evidence and L2 department chief sign-off.
* **Periodic Cycle Counting (*Sayım Fark Fişi*):**
  * Supports perpetual inventory counting without halting entire resort operations. Warehouse staff count specific bins via mobile terminals; variances trigger automated reconciliation adjustments tagged to cost centers.

### 2.3 Lot-Level Expiry (SKT) & Multi-Depot FEFO Engine
* **Universal Lot Registration:** Mandatory capture of `lot_number` and `expiry_date` (*Son Kullanma Tarihi - SKT*) during Goods Receipt.
* **Location-Based FEFO Routing:** Requisitions from the Main Kitchen automatically allocate stock from the lot nearing expiration across all accessible warehouses, preventing older stock from being buried behind new pallets.
* **The Daily 06:00 AM Expiry Radar:**
  * Automated background agent scans all central and satellite depot inventories.
  * Detects items reaching configurable warning windows ($T-7$, $T-5$, $T-3$ days).
  * Dispatches actionable menus to the Executive Chef's tablet:
    * Recommends specific hot dishes, soups, or cold appetizers (*meze*) for tonight's open-buffet.
    * Recommends bulk ingredient absorption in the 350-seat staff dining hall (*Personel Yemekhanesi*).
    * Recommends fruit/dairy transfers to the pastry bakery for boiling into compotes, purees, or bakery glazes.

---

## 3. Universal Board & Meal Plan Matrix (Total Dining Flexibility)

Standard PMS platforms hardcode meal plans into rigid enumerations (e.g., Bed & Breakfast, Half Board). Panoptesh treats dining regimes as **decoupled, dynamic composite entities**.

### 3.1 Composite Board Engine Architecture
Every board type is constructed as a bundle of meal privileges, each with its own internal financial valuation and access window:

| Board Plan Code | Full Designation | Included Meal Components | Unbundled Revenue Allocation |
| :--- | :--- | :--- | :--- |
| **RO** | Room Only (*Sadece Oda*) | None | 100% Accommodation |
| **BB** | Bed & Breakfast (*Oda Kahvaltı*) | Morning Open-Buffet | Room Rate + Breakfast Cost Center |
| **HB** | Half Board (*Yarım Pansiyon*) | Breakfast + Evening Buffet | Room Rate + Breakfast CC + Dinner CC |
| **FB** | Full Board (*Tam Pansiyon*) | Breakfast + Lunch + Dinner | Room Rate + Breakfast CC + Lunch CC + Dinner CC |
| **AI** | All-Inclusive (*Her Şey Dahil*) | 3 Buffets + Snacks + Select Beverages | Unbundled across F&B outlets & pool bars |
| **UAI** | Ultra All-Inclusive | 24h Dining + Premium Beverages + Mini-bar | Comprehensive departmental allocation |
| **CUSTOM-GRP** | **Arbitrary Group Plans** | e.g., Evening-Only Buffet, Iftar+Sahur | Custom-defined per contract/group agreement |

### 3.2 Tailored Group & Corporate Meal Packages
* **Dinner-Only Corporate/Group Demand:** When corporate retreats or bus tours request packages excluding breakfast (e.g., early departure tours or external morning seminars), sales teams can configure a custom contract:
  * `Plan: GRP-DINNER-ONLY`
  * Includes: Evening Open-Buffet entry only.
  * Financials: Excludes breakfast cost center allocation, reflecting transparent group discount pricing without corrupting standard hotel accounting.
* **Ramadan Packages (*İftar & Sahur Paketi*):**
  * Dynamic shifting of operational hours: Breakfast meal privilege shifts to night *Sahur* buffet; dinner shifts to scheduled sunset *İftar* banquet.

### 3.3 RFID Wristband Access Integration
* **Buffet Turnstile / Reader Validation:** When a guest taps their RFID wristband at the open-buffet entrance, the terminal queries the live board entitlement engine:
  * Verifies if the reservation includes dinner for the current calendar date.
  * Enforces single-entry or multi-entry rules (preventing wristband hand-backs).
  * Renders guest photo and board type on the hostess terminal screen (*e.g., "Ahmet Yılmaz - HB (Akşam Yemeği Dahil)"*).
  * If a Room-Only (RO) guest arrives, the hostess screen prompts: *"Guest is Room Only. Charge 650 TRY buffet fee to room folio?"* with one-tap posting.

---

## 4. Strategic Pricing & Proposal Workspace

### 4.1 Collaborative Negotiation & Simulation Canvas
Pricing decisions for both timeshare maintenance fees (*Yıldat*) and holiday room tariffs (Bayram, Sömestr, New Year) are collaborative institutional projects:
* **Pre-Proposal System Nudges:** Automated alarms warn L2 department heads $T-90$ and $T-60$ days ahead of high-demand periods or budget windows to open a proposal.
* **Discussion Drawer & Scenario Modeling:** Team members debate assumptions, test inflation models, and review historical YoY pace directly inside the proposal record.
* **Three-Stage Maker-Checker Workflow:**
  $$\text{L2 Compiles Proposal} \longrightarrow \text{L3 Executive Reviews/Approves} \longrightarrow \text{L4 Commits to Active Constant Registry}$$

---

## 5. Parameterized Timeshare Consignment & Pre-Arrival Engine

### 5.1 Fully Dynamic Admin Policy Windows
* **Zero Hardcoded Cutoffs:** The cutoff window for timeshare owners to consign their week into the resort's Rental Pool (*Kiralama Havuzu*) is an **administrative parameter in the Constant Panel**.
  * Narven can configure a 30-day cutoff, while another boutique facility can set a 14-day or 7-day cutoff.
  * Parameters are versioned with effective dates and can be adjusted per season (e.g., 45 days for peak summer; 15 days for off-peak winter).

### 5.2 Pre-Arrival Upsell Funnel
* **Usage Decision Notification ($T-\text{Configured Days}$):** Automated SMS/Email prompting the owner:
  * **Option A: Release to Rental Pool:** Digital consignment agreement, revenue split terms, instant public inventory release.
  * **Option B: Owner Confirms Stay:** Direct earlybird upsell of discounted meal plans (open-buffet weekly/daily passes) and interactive pre-booking of private thermal family baths and therapy appointments.
