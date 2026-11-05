# PANOPTES ENTERPRISE HOSPITALITY OS (`v4.0`) — PRINCIPAL ARCHITECT & RED-TEAM AUDIT
**Auditor:** Argon (Principal Enterprise System Architect & Hospitality Red-Team Lead)  
**Target Specification:** [`FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md) (`v4.0`, 651 lines)  
**Benchmark Baseline:** Oracle Opera Cloud, ElektraWeb, Mews, Protel, Oracle Simphony POS, Book4Time / TAC Reservation Assistant, Riser Timeshare, and Logo / SAP ERP  
**Audit Philosophy:** Zero regression into physical/sensor trivia (no water temperatures, pipe-freeze percentages, or chip physics). 100% rigorous evaluation of **Top-Down System Planning $\rightarrow$ Competitor Screen Mechanics $\rightarrow$ Panoptes Screen Delivery $\rightarrow$ Backend Execution, State Machines & Data/Schema Contracts** for a universal, multi-tenant, seat-licensed Hospitality & Resort OS.

---

## Executive Architectural Verdict on `v4.0`

`v4.0` is a massive structural leap forward from `v3.0`. It successfully strips out the distracting physical/SCADA minutiae, introduces the **5 Successive Product Layers**, establishes the **4-Zone Application Shell** (solving Opera Cloud's modal hell and ElektraWeb's ribbon-and-tab fragmentation), and incorporates all 13 critical legal/safety fixes from the previous red-team cycle (`TKHK Art. 50(6)` 14-day zero-collection gate, `KMK Art. 31` 3-tier voting caps, `KDV Art. 13/l` 5-point evidence workflow, neutral review invitations, decoupled HR payroll vs. exit clearance, and the `Offline Contingency Lease Pool`).

**However, from a Principal Enterprise System Architect's perspective, `v4.0` currently stops at the "Product Architecture & Screen Concept" level (~650 lines) and has not yet crossed the threshold into an unambiguous, engineering-ready Master System & Screen Specification.**

If a 25-engineer team started building `v4.0` tomorrow morning, they would hit **five systemic architectural and operational blockers** within Sprint 2:
1. **Service & Capability Contract Vacuum:** The 10 Backend Domain Services and 6 Typed Composable Capabilities (`ProfitCenter`, `BookableResource`, `POSCatalog`, `AccessControl`, `TaskWorkflow`, `TelemetryAdapter`) are named as bullet points, without their TypeScript/Go interface contracts, synchronous gRPC/REST vs. asynchronous NATS JetStream event boundaries, or distributed saga compensation rules.
2. **Everyday Hotel/Resort Screen Workflow Gaps:** While `v4.0` shines on flagship flows (Express Family Check-In, Lock-Off Tape Chart, 4D Spa Gantt), it hand-waves **~25 everyday bread-and-butter hotel/POS/back-office screen workflows** that receptionists, night auditors, cashiers, reservationists, and AR accountants use 50 times a day in Opera Cloud, ElektraWeb, and Simphony (e.g., mid-stay room moves with rate deltas, group master billing & routing templates, deposit/prepayment invoice reconciliation at checkout, waiter shift close & blind cash drop, City Ledger AR aging & payment allocation, multi-currency folio rounding, and Night Audit exception resolution).
3. **Missing State Machines & Bare Table Names:** Only 2 state machines (`pms_reservations` and `ops_hk_room_states`) exist in `v4.0`. Every module's data section lists 6–10 bare table names (`pms_folios`, `fnb_pos_checks`, `ts_contracts`, `wms_purchase_orders`) with **zero primary/foreign keys, column types, invariants, or state transition diagrams**.
4. **Cross-Facility Package Wrapper & USALI Allowance Allocation Gap:** When a guest buys an integrated resort package (`Room + Half-Board F&B + 5-Day Thermal Spa Cure`) for a single bundled price (e.g., `40,000 TRY`), how do the composable capabilities split revenue, KDV (`10%` vs `20%` vs `2% Konaklama Vergisi`), and unconsumed package allowances across Departments without corrupting USALI Schedules 1, 2, and 3A or double-charging the guest at the POS? `v4.0` mentions "Auto-Discounts Eligible Items to 0.00" in `FNB-01`, which would **destroy F&B departmental revenue in USALI** unless backed by an internal **Package Allowance Ledger (`Opera-style Package Wrapper`)**!
5. **Seat Licensing & Shift-Handover Edge Cases:** Named Seats vs. Terminal Seats are listed on `EXEC-04A`, but there is no specification for concurrent session displacement, fast cashier PIN/badge switching on shared front-desk/POS terminals without losing open drawer context, or local license lease survival during a 48-hour WAN outage.

Below is the exhaustive **5-Dimension Red-Team Audit & `v5.0` Engineering Upgrade Blueprint**.

---

# DIMENSION 1: Top-Down System Structure, Service Boundaries & Composable Capability Contracts

### 1.1 Critique of the 10 Domain Services: Hidden Coupling & Transaction Boundaries
In Chapter 1.1 (`lines 46–57`), `v4.0` defines 10 Modular Backend Domain Services (`IdentitySvc`, `FacilitySvc`, `InvRateSvc`, `ResFrontSvc`, `FolioFinSvc`, `POSSvc`, `SchedSvc`, `TimeshareHOASvc`, `WMSSvc`, `HRSvc`) sharing a single PostgreSQL 17.11 OLTP cluster and a NATS JetStream event bus.

**Where the Hidden Coupling Points & Distributed Monolith Traps Lie:**
1. **Cross-Service Synchronous ACID vs. Eventual Consistency Ambiguity:**
   * Consider **Action `[Charge to Room Folio (Window 2)]`** on the Restaurant Touch POS (`FNB-01` in `POSSvc`).
   * Does `POSSvc` write directly to `pms_folio_postings` (violating service encapsulation of `FolioFinSvc`), does it make a synchronous internal RPC (`FolioFinSvc.PostCharge()`) before printing the check, or does it publish a NATS event?
   * **Architectural Rule Required:** Room-charge authorization **must be synchronous** (`POSSvc` $\xrightarrow{\text{sync RPC / local DB tx}}$ `FolioFinSvc.AuthorizeAndPostRoomCharge`) because if the guest's Window 2 credit limit / pre-auth is exhausted or the room is already checked out, the waiter's POS screen must reject the room charge **within `<150ms` while the guest is still sitting at the table**! Conversely, **Recipe BOM stock depletion (`POSSvc` $\rightarrow$ `WMSSvc`)** and **USALI/THP analytical cube updates (`FolioFinSvc` $\rightarrow$ `ClickHouse`)** must be **asynchronous via NATS JetStream Transactional Outbox** (`pos.check.closed.v1`) so a warehouse lock never slows down restaurant payment settlement.
2. **`ResFrontSvc` vs. `InvRateSvc` vs. `TimeshareHOASvc` Lock-Off Contention:**
   * When a Timeshare Owner elects a Split-Week or Rental Pool consignment in `TimeshareHOASvc` (`TS-06`), or when Front Office drags a reservation on the Tape Chart (`PMS-01` in `ResFrontSvc`), both mutate physical unit availability (`inv_unit_allocations` in `InvRateSvc`).
   * **Architectural Rule Required:** **Single-Writer Ownership per Schema Domain.** Only `InvRateSvc` may execute `INSERT/UPDATE` on `inv_unit_allocations` (protected by the `coexist_key` GiST exclusion constraint). Neither `ResFrontSvc` nor `TimeshareHOASvc` may touch inventory tables directly; both must call `InvRateSvc.AllocateInventoryLease(tenant_id, property_id, unit_or_category, daterange, source_ref, idempotency_key)`.
3. **Failure Handling & Saga Compensation (`GMP3 EFT-POS` Hardware vs. Folio State):**
   * On `PMS-06` (`line 332`), when a cashier triggers a `14,500 TRY` payment to a LAN `GMP3 EFT-POS` terminal, the physical bank card charge and fiscal receipt print happen on an external hardware device over TCP/IP.
   * What happens if the bank approves the card and the `GMP3` prints the fiscal slip, but the network drops for 3 seconds before `FolioFinSvc` receives the ACK? If the cashier clicks `[Charge]` again, the guest's card is double-charged `29,000 TRY`.
   * **Architectural Rule Required:** Every hardware fiscal/payment command must create a persistent `PENDING_TERMINAL_ACK` intent row (`payment_intent_id` passed in the GMP3 ECR packet field). On timeout, the UI enters a **`[Query Terminal Last Transaction / Reconcile RRN]`** recovery state rather than re-initiating a new sale.

### 1.2 Concrete TypeScript/JSON Contracts for the 6 Typed Composable Capabilities
In Chapter 1.3 (`lines 87–96`), the 6 Typed Capabilities are only 1-sentence descriptions. To make `FacilitySvc` actually buildable without regressing into arbitrary JSON flags, `v5.0` must define explicit **Capability Schemas & Runtime Hook Contracts**:

```typescript
// Concrete Composable Sub-Facility Capability Contracts (v5.0 Target)
export interface SubFacilityDefinition {
  sub_facility_id: UUID;
  tenant_id: UUID;
  property_id: UUID;
  code: string; // e.g., "SPA-ASHVIN", "FNB-MAIN-REST", "REC-KIDS-CLUB"
  archetype: 'ACCOMMODATION' | 'SPA_WELLNESS' | 'PRIVATE_SUITE' | 'CLINIC_FTR' 
           | 'FNB_OUTLET' | 'RETAIL_MINI' | 'LEASED_SHOP' | 'KIDS_CLUB' 
           | 'ADVENTURE_ACTIVITY' | 'EQUIPMENT_RENTAL' | 'EXCURSION_DESK';
  capabilities: {
    profit_center: ProfitCenterCapability;          // Mandatory for all revenue/cost centers
    bookable_resource?: BookableResourceCapability; // Present if reservations/slots apply
    pos_catalog?: POSCatalogCapability;             // Present if ad-hoc items/checks sold
    access_control?: AccessControlCapability;       // Present if turnstile/door gated
    task_workflow?: TaskWorkflowCapability;         // Present if HK/CMMS turnaround needed
    telemetry_adapter?: TelemetryAdapterCapability; // Optional read-only BMS/meter feed
  };
}

export interface ProfitCenterCapability {
  usali_schedule_code: 'SCH_01_ROOMS' | 'SCH_02_FNB' | 'SCH_03A_SPA' | 'SCH_03B_GOLF_REC' 
                     | 'SCH_03C_PARKING' | 'SCH_03D_CLINIC' | 'SCH_04_MISC_RENTALS';
  statutory_gl_revenue_prefix: string;    // e.g., "600.03.01"
  statutory_gl_cost_prefix: string;       // e.g., "740.03.01"
  default_vat_rule_code: string;          // FK -> gov_legal_rule_registry (e.g. "TR_KDV_20", "TR_KDV_10", "TR_KDV_13L_EXEMPT")
  accommodation_tax_applicable: boolean;  // true (2% KV) if bundled into overnight stay or statutory scope
  default_folio_window: 1 | 2 | 3 | 4;    // Default target window on PMS-05
  merchant_model: 'HOTEL_DIRECT' | 'MODEL_A_AGENCY_CLEARING' | 'MODEL_B_CONSIGNMENT' | 'MODEL_C_TURNOVER_RENT';
}

export interface BookableResourceCapability {
  scheduling_mode: 'NIGHTLY_DAG_UNIT' | '4D_APPOINTMENT_GANTT' | 'TIME_BUCKET_CAPACITY' | 'SERIALIZED_GEAR_POOL';
  slot_granularity_mins?: 5 | 10 | 15 | 30 | 60;
  required_dimensions: Array<'UNIT_OR_CABIN' | 'STAFF_PRACTITIONER' | 'MOBILE_EQUIPMENT' | 'SEAT_MAP'>;
  turnaround_buffer_mins: number;         // Auto-appended to occupied_tstzrange
  gender_segregation_schedule?: Array<{ day_of_week: number; start_time: string; end_time: string; allowed_gender: 'FEMALE_ONLY' | 'MALE_ONLY' | 'MIXED' }>;
  cancellation_cutoff_hours: number;
  no_show_penalty_policy_code: string;
}

export interface AccessControlCapability {
  gate_hardware_zones: string[];          // Maps to Edge Bridge turnstile/lock controller IDs
  require_active_pms_stay_or_ticket: boolean;
  age_completed_months_min?: number;      // e.g., 36 months for Mini Club, 144 months for Thermal Sauna
  age_completed_months_max?: number;      // e.g., 143 months for Kids Club
  require_signed_waiver_template_id?: UUID;
  require_minor_guardian_cosign: boolean; // Enforced when guest age < 216 completed months
  require_dual_guardian_pickup_match: boolean;
  clinical_contraindication_check: boolean; // Blocks high-temp thermal turnstile if physician flag active
}
```

### 1.3 Inter-Service Communication Matrix (Sync vs. Async NATS JetStream)
`v5.0` must include an explicit **Service Interaction Matrix** so engineers know which calls are synchronous request/response and which are event-driven:

| Producer Service | Consumer Service(s) | Protocol | Event / RPC Name | Delivery & Failure Semantics |
| :--- | :--- | :--- | :--- | :--- |
| `ResFrontSvc` (Check-In) | `IdentitySvc`, `EdgeBridge` | **Sync RPC** (`<150ms`) | `IssueGuestCredentials` | Atomic with check-in; if physical encoder fails, reservation stays `CHECKED_IN_PENDING_KEY`. |
| `ResFrontSvc` (Check-In) | `IntegrationEdge` (`KBS`) | **Async Outbox** (`NATS`) | `pms.checkin.kbs_queued.v1` | Guaranteed at-least-once delivery; retries with backoff; surfaces red badge on `PMS-10` if unacknowledged before Night Audit. |
| `POSSvc` (Close Check to Room) | `FolioFinSvc` | **Sync RPC** (`<100ms`) | `PostFolioCharge` | Synchronous credit-limit, package-allowance, and window-routing validation. Returns `folio_posting_id`. |
| `POSSvc` (Close Check) | `WMSSvc` | **Async Outbox** (`NATS`) | `fnb.check.settled.v1` | Depletes FEFO ingredient lots in `wms_inventory_lots_fefo` asynchronously within `<2s`. |
| `OPS-02` (Maid Marks Ready) | `ResFrontSvc`, `WebApp` | **Async Event** (`NATS` $\rightarrow$ `WS`) | `ops.hk.room_status_changed.v1` | Updates Tape Chart (`PMS-01`) and Mass Turnover Wave queue (`PMS-07`) in `<300ms`. |
| `TimeshareHOASvc` (Rental Consign) | `InvRateSvc` | **Sync Distributed Tx** | `ReleaseOwnerWeekToTransientPool` | Atomically flips `ts_owner_elections` to `CONSIGNED_POOL` and removes owner block from `inv_unit_allocations`. |

---

# DIMENSION 2: Competitor Screen Parity & Screen Delivery Gaps (Modules 1–13)

Comparing `v4.0` against daily front-line and back-office operations in **Oracle Opera Cloud, ElektraWeb, Mews, Oracle Simphony POS, Book4Time, and Riser**, the following **14 critical operational screen workflows** are currently missing, under-specified, or hand-waved:

### Gap 2.1: Mid-Stay Room Move, Upsell & Lock-Off Reconfiguration Drawer (`Module 4 — PMS-01 / PMS-03`)
* **How Competitors Work (Opera Cloud / ElektraWeb):** When an in-house family complains about noise or wants to upgrade from a `1+1` to a `2+1` on Day 2 of a 5-night stay, Opera opens the **Room Move** dialog prompting:
  1. *What happens to the vacated room's Housekeeping status?* (`OCCUPIED_DIRTY` $\rightarrow$ `VACANT_DIRTY`, or `VACANT_CLEAN` if the guest only stepped in for 5 minutes — "Quick Move").
  2. *What happens to the rate?* (`Keep Original Booked Rate [Free Upgrade / Operational Move]` vs. `Apply New Room Category Rate [Paid Upsell +Δ/night from Tonight onward]`).
  3. *What happens to physical keys, wristbands, and M-Bus sub-meters?*
* **What Is Missing in `v4.0`:** `PMS-01` (`line 287`) only mentions dragging a reservation on the Tape Chart. It does not specify the **Mid-Stay Room Move Inspector Flow**, how partial-stay M-Bus utility meter readings are closed on Room A and opened on Room B for Timeshare Owners (`TS-09`), or how door-lock keys are re-encoded/pushed via mobile BLE (`APP-03`).

### Gap 2.2: Group Master Folio (`PM` / Pseudo-Room) & Automated Routing Templates (`Module 3 & 5 — PMS-05 / PMS-08`)
* **How Competitors Work (Opera Cloud / ElektraWeb):** Every MICE group, wedding block, or B2B Tour Operator allotment requires a **Group Master Reservation & Master Folio (`Virtual PM Room #9001`)** with bulk **Routing Instructions**:
  * *Template A (Full Master):* Route `Room + Tax + Mandatory Board` from all 80 group rooms to `Group Master Folio Window 1`; keep all personal extras (`Minibar, Spa, Pay-TV, Room Service`) on each guest's own `Window 2`.
  * *Template B (Split Rate Limit):* Corporate sponsor pays up to `4,500 TRY/night` to Group Master; any suite upgrade differential above `4,500 TRY` routes to the individual guest's `Window 1/2`.
* **What Is Missing in `v4.0`:** `PMS-08` mentions regulated medical congress companion differences, and `PMS-05` shows a 4-Window Folio for a *single* room, but `v4.0` lacks a **Group Master Folio Console & Bulk Routing Rule Matrix** (`Room-to-MasterFolio` cross-reservation routing, bulk check-in/key packet pre-cutting for tour buses, and single consolidated `e-Fatura` generation for a 100-room group).

### Gap 2.3: Advance Deposit / Prepayment Fiscal Invoicing vs. Checkout Final Invoice Reconciliation (`Module 5 — PMS-05 / PMS-06`)
* **How Competitors Work & Why Cashiers Struggle:** When a guest pays a `15,000 TRY` deposit via 3DS Pay-by-Link (`PMS-15`) 30 days before arrival, or when an agency prepays, how is that handled fiscally under Turkish VUK/GİB rules vs. checkout invoicing?
  * Under Turkish tax practice, an advance payment rests in **`GL 340 / 380 Alınan Sipariş Avansları (Deposit Liability Ledger)`**; the VAT/Accommodation Tax accrual (*vergiyi doğuran olay*) occurs as the service is rendered nightly or upon invoice issuance.
  * However, if a corporate guest demands an **Advance Invoice (*Avans Faturası*)** upon prepayment, or if partial `GMP3 ØKC` fiscal receipts were issued mid-stay, the checkout `e-Fatura / e-Arşiv` (`PMS-05`) **must automatically deduct/reference prior fiscal receipts (*ÖKC Bilgi Fişi mahsubu*)** so revenue and VAT are not double-reported to GİB!
* **What Is Missing in `v4.0`:** `PMS-05` and `PMS-06` do not specify the **Deposit-to-Folio Transfer Lifecycle** (`Deposit Ledger GL 380.01` $\rightarrow$ `Guest Ledger GL 108.01` upon Check-In) or the **Checkout Fiscal Deduction Summary (`Gross Folio Total - Prior ØKC Fiscal Receipts = Remaining Invoiceable Balance`)**.

### Gap 2.4: City Ledger (Accounts Receivable `AR`), Aging, Statement Batching & Payment Allocation (`Module 5 & 12 — FIN-05`)
* **How Competitors Work (Opera AR / ElektraWeb Cari):** On `PMS-06` (`line 331`), `v4.0` allows a cashier to settle a folio via **`City Ledger Transfer (AR)`**. What happens one second later?
  * In a real resort, 30–50% of revenue (Tour Operators like ETS/Jolly, Corporate Accounts, MICE Organizers, Embassy bills) is settled to `City Ledger (GL 120.01)`.
  * Yet `v4.0` has **no screen specification for the Accounts Receivable (`AR`) City Ledger Workbench (`FIN-05`)**!
* **What Must Be Added:**
  * Corporate/Agency Credit Limit enforcement (`hard block on City Ledger transfer at PMS-06 if Agency Balance + Current Folio > Credit Limit`).
  * AR Invoice Dispute & Statement Generator (`30/60/90/120+ Day Aging Grid`).
  * **Partial Wire Allocation & FX Difference Settlement (*Kur Farkı Faturası*):** When a Tour Operator wires `€48,500` against 14 individual guest checkout invoices from last month, the AR screen must match the wire to those 14 invoices, calculate the realized FX gain/loss (`GL 646 / 656`) between the invoice-date TCMB rate and payment-date TCMB rate, and auto-generate the statutory **FX Difference `e-Fatura` (*Kur Farkı Faturası*)**!

### Gap 2.5: Multi-Currency Folio Indexing, Exchange Rate Locking & Penny-Rounding Rules (`Module 5 — PMS-05 / PMS-06`)
* **How Competitors Work (ElektraWeb / Opera):** In Türkiye and international resorts, contracts and room rates are frequently denominated in `EUR / USD / GBP`, while Turkish fiscal invoices (`e-Fatura`) and local `GMP3` POS charges must carry exact `TRY` equivalents at the locked `TCMB` rate (`Döviz Alış / Efektif Alış` per contract rule).
* **What Is Missing in `v4.0`:**
  * Which exchange rate applies to nightly room postings? (`Check-In Date Locked Rate` vs. `Daily Night-Audit TCMB Rate` vs. `Checkout Date Rate` — this is a per-contract parameter on `b2b_tour_contracts` and `rms_rate_plans`!).
  * When a `€1,000` stay is posted across 7 nights (`€142.8571.../night`), how does the rate engine prevent a `€0.02` cumulative rounding discrepancy (`Last-Night Remainder Adjustment Rule`)?

### Gap 2.6: Night Audit Interactive Exception Resolution Flow (`Module 5 — PMS-10`)
* **What Is Missing in `v4.0`:** `PMS-10` (`lines 333–343`) lists the 8 Pre-Audit Checklist items, but does not explain **how the Night Auditor resolves exceptions inline without leaving `PMS-10`**:
  * *Pending Arrivals:* 1-click bulk action `[Mark No-Show & Charge 1st Night Penalty to VCC/Deposit]` vs. `[Reinstate as Late Arrival (Hold Room for Post-03:00 AM Check-In)]`.
  * *Due-Out Departures Still Marked Checked-In:* `[Convert to 1-Night Stayover Extension (Checks Lock-Off GiST conflict!)]` vs. `[Execute Zero-Balance Express Checkout]`.
  * *Room Rate Discrepancy Report (`Rate Variance Check`):* Highlights any in-house room where `Booked Rate != Rack/Contract Rate` or `Adults in Room != KBS Headcount` before posting nightly room charges.

### Gap 2.7: Waiter Shift Close, Blind Cash Drop, Void/Waste Reason Codes & Cover/Course Control (`Module 9 — FNB-01 / FNB-05`)
* **How Competitors Work (Oracle Simphony / Protel POS):**
  * At the end of a restaurant shift, waiters/cashiers cannot simply walk out. They must run a **Waiter Shift Read / Blind Cash Drop (`FNB-05`)**: the waiter counts their physical cash wallet (`TRY, EUR, USD`) and enters the blind amounts into the terminal before the system reveals expected cash, flagging any `Shortage / Overage` and reconciling open tables (`Transfer Open Tables to Next Shift Waiter`).
  * When an item is voided **before** KDS firing (`Pre-Fire Void / Entry Error`) vs. **after** KDS firing (`Post-Fire Void / Kitchen Spoilage / Guest Walked Out`), the inventory impact is completely different: a `Post-Fire Void` **must still deplete `WMS` stock and log to the Waste Ledger (`GL 689 / AvT Waste`)**, whereas a `Pre-Fire Void` does not deplete ingredients!
  * Furthermore, `FNB-01` needs explicit **`[Hold Course]` / `[Fire Course 2 Now]`** buttons for multi-course dining (since guests don't finish starters on a fixed timer) and **`[Transfer Table / Merge Checks / Transfer Item to Seat X]`** actions.

### Gap 2.8: Spa Therapist Commission Tiers, Walk-In Anonymous Guest Flow & Couples/Group Booking (`Module 7 — SPA-01 / SPA-06`)
* **How Competitors Work (Book4Time / TAC):**
  * **Day-Pass / Walk-In Non-Hotel Guests:** Not every spa or restaurant guest is staying in a hotel room! `SPA-01` and `PMS-04` must support **Day-Pass Guest Profiles (`Walk-In Folio + Temporary Day Wristband`)** with required locker deposit/pre-auth.
  * **Couples Massage (`2 Guests × 2 Therapists × 1 Couples Cabin`):** `SPA-01`'s 4D Gantt (`line 436`) assumes `1 Appointment = 1 Therapist × 1 Cabin × 1 Equipment`. In reality, a **Couples Massage** or **Family Hammam Ritual** binds **`1 Cabin` to `2+ Therapists` and `2+ Guests`** simultaneously! Modeling `therapist_id` as a scalar column on `spa_4d_appointments` would make couples treatments impossible.
  * **Therapist Skill Matrix & Commission Ledger (`SPA-06`):** Tracks which therapists are certified for which treatments (`Thai Massage, Hydrotherapy, FTR Electrotherapy`), automates fair turn-rotation when a guest requests *"No Preference"*, and calculates tiered commissions (`e.g., 8% service commission + 10% retail skincare upsell commission`) feeding directly into `HR-03` payroll.

---

# DIMENSION 3: Backend Execution, State Machines & Data Model Completeness

`v4.0` draws only 2 state machines (`pms_reservations` and `ops_hk_room_states`) and lists database tables only by name. For `v5.0` to be engineering-ready, it must include the **5 Missing Core State Machines** and **Concrete Relational Table Contracts (PKs, FKs, Key Columns & Constraints)**.

### 3.1 The 5 Missing Core State Machines (Required in `v5.0`)

#### A. Folio Window & Fiscal Invoice Lifecycle State Machine (`pms_folio_windows` & `fin_gib_edocuments`)
```mermaid
stateDiagram-v2
    [*] --> OPEN_ACCUMULATING : Reservation Confirmed / Window Initialized
    OPEN_ACCUMULATING --> PRE_SETTLEMENT_LOCKED : Cashier Initiates Checkout (PMS-06)
    PRE_SETTLEMENT_LOCKED --> OPEN_ACCUMULATING : Cashier Cancels Checkout / Adds Late Charge
    PRE_SETTLEMENT_LOCKED --> SETTLED_BALANCE_ZERO : Full Payment / AR Transfer / Contingent Hold Posted
    SETTLED_BALANCE_ZERO --> E_DOC_QUEUED : Auto-Builds UBL-TR 1.2 XML (Deducts Prior OKC Receipts)
    E_DOC_QUEUED --> E_DOC_SIGNED_SENT : Special Integrator (Ozel Entegrator) API ACK
    E_DOC_SIGNED_SENT --> E_DOC_GIB_ACCEPTED : GIB Status 1300 (Completed)
    E_DOC_SIGNED_SENT --> E_DOC_GIB_REJECTED : Schema/Tax ID Error -> Routes to FIN-02 Exception Queue
    E_DOC_GIB_ACCEPTED --> CLOSED_ARCHIVED : Locked in Immutable Ledger
    CLOSED_ARCHIVED --> POST_CHECKOUT_ADJUSTMENT : Late Charge / Rebate Approved (Maker-Checker)
    POST_CHECKOUT_ADJUSTMENT --> E_DOC_QUEUED : Generates Linked Credit/Refund Note (Iade/Fark Faturasi)
```

#### B. POS Check & Kitchen KDS Execution State Machine (`fnb_pos_checks`)
```mermaid
stateDiagram-v2
    [*] --> DRAFT_OPEN : Table Seated / Counter Check Opened
    DRAFT_OPEN --> ITEMS_RINGING : Waiter Adds Items (Allergy & Stock Pre-Check)
    ITEMS_RINGING --> FIRED_TO_KDS : Waiter Taps [Send Order] -> Creates KDS Tickets
    FIRED_TO_KDS --> PARTIALLY_SERVED : Course 1 Expod / Course 2 Held or Firing
    PARTIALLY_SERVED --> ITEMS_RINGING : Add-On Round Ordered (Drinks/Dessert)
    FIRED_TO_KDS --> CHECK_PRINTED_LOCKED : Pre-Bill / e-Adisyon Printed (Locks Unauthenticated Edits)
    PARTIALLY_SERVED --> CHECK_PRINTED_LOCKED : Pre-Bill Printed
    CHECK_PRINTED_LOCKED --> SPLIT_IN_PROGRESS : Split by Seat / Item / 1-N
    SPLIT_IN_PROGRESS --> CHECK_PRINTED_LOCKED : Sub-Checks Generated
    CHECK_PRINTED_LOCKED --> SETTLED_CLOSED : Room Folio / Wristband / GMP3 EFT-POS Paid (Triggers WMS Depletion)
    CHECK_PRINTED_LOCKED --> VOIDED_WITH_REASON : L2 Manager Void (Logs Pre-Fire vs Post-Fire Waste)
```

#### C. Compliant Timeshare & Vacation Club Contract State Machine (`ts_contracts` — `TKHK Art. 50` & `KMK`)
```mermaid
stateDiagram-v2
    [*] --> TOUR_IN_PROGRESS : Guest Checked In at Sales Lounge (TS-02)
    TOUR_IN_PROGRESS --> PRE_INFO_DELIVERED : Statutory Pre-Information Form Signed
    PRE_INFO_DELIVERED --> SIGNED_COOLING_OFF_NO_PAYMENT : Contract Signed + Handwritten Receipt Verified (14-Day Zero-Collection Lock!)
    SIGNED_COOLING_OFF_NO_PAYMENT --> WITHDRAWN_CAYMA_EXERCISED : Buyer Withdraws Within Day 1..14 (Zero Penalty; Any Unsolicited Wire Auto-Refunded)
    SIGNED_COOLING_OFF_NO_PAYMENT --> COOLING_OFF_MATURED_DAY15 : 14 Calendar Days Elapsed + Zero Withdrawal Notice
    COOLING_OFF_MATURED_DAY15 --> ACTIVE_INSTALLMENT_COLLECTION : Down Payment Captured & Barcoded Senet Schedule Issued (TS-05)
    COOLING_OFF_MATURED_DAY15 --> ACTIVE_DEED_TRANSFERRED : Immediate Cash/Tapu Transfer Completed (Mode A)
    ACTIVE_INSTALLMENT_COLLECTION --> ACTIVE_DEED_TRANSFERRED : All Installments Paid + Tapu Registered
    ACTIVE_INSTALLMENT_COLLECTION --> DEFAULT_LEGAL_FOLLOWUP : >2 Consecutive Senet Defaults (Subject to TKHK Art. 50 / TBK Notice Rules)
```

#### D. 4D Spa Appointment & Private Suite Turnaround State Machine (`spa_4d_appointments` & `spa_private_suite_sessions`)
```mermaid
stateDiagram-v2
    [*] --> BOOKED_RESERVED : 4D GiST Slot Locked (Cabin + Therapist(s) + Equipment + Buffer)
    BOOKED_RESERVED --> CANCELLED_WITHIN_POLICY : Cancelled Before Cutoff
    BOOKED_RESERVED --> CANCELLED_LATE_PENALTY : Cancelled After Cutoff / No-Show Charged
    BOOKED_RESERVED --> GUEST_ARRIVED_CHECKED_IN : Wristband Tapped at Spa Desk + Waiver/Vitals Verified
    GUEST_ARRIVED_CHECKED_IN --> IN_SESSION_ACTIVE : Therapist Starts Session / Private Suite Fill Valve Opened
    IN_SESSION_ACTIVE --> SESSION_COMPLETED_DRAINING : Treatment Ended -> Suite Enters Drain/Sanitize Window
    SESSION_COMPLETED_DRAINING --> SANITIZATION_IN_PROGRESS : Attendant Disinfecting Cabin/Tub
    SANITIZATION_IN_PROGRESS --> READY_FOR_NEXT_GUEST : Attendant NFC/Tablet Check OR Supervisor Break-Glass Override
```

#### E. Procurement, Blind Receiving & 3-Way Match State Machine (`wms_purchase_orders`)
```mermaid
stateDiagram-v2
    [*] --> REQUISITION_DRAFT : Dept Head Requests Stock (WMS-01)
    REQUISITION_DRAFT --> RFQ_BIDDING_OPEN : Sent to Approved Suppliers (3-Quote NPV Matrix)
    RFQ_BIDDING_OPEN --> PO_APPROVED_ISSUED : Maker-Checker Approves Best NPV Bid
    PO_APPROVED_ISSUED --> DOCK_BLIND_COUNTING : Truck Arrives -> Clerk Counts/Weighs Blindly + Logs Temp (WMS-02)
    DOCK_BLIND_COUNTING --> COLD_CHAIN_REJECTED : Core Temp Violation -> Quarry/Reject Protocol
    DOCK_BLIND_COUNTING --> THREE_WAY_MATCH_VERIFIED : Blind Count == PO Qty == GIB e-Irsaliye/e-Fatura (Within Tolerance)
    DOCK_BLIND_COUNTING --> VARIANCE_DISPUTE_HOLD : Qty or Price Mismatch -> Locks AP Invoice & Alerts Purchasing
    VARIANCE_DISPUTE_HOLD --> THREE_WAY_MATCH_VERIFIED : Credit Note / Partial Acceptance Approved
    THREE_WAY_MATCH_VERIFIED --> STOCKED_IN_FEFO_LOTS : Creates wms_inventory_lots_fefo + Posts GL 150 / 320 Voucher
```

### 3.2 Concrete Relational Schema Contracts (Replacing Bare Table Names)
Instead of listing bare table names at the end of each module, `v5.0` must specify the **Primary Keys, Foreign Keys, Core Columns, and Database Constraints** for the core domain tables. Below is the exact level of specification required:

1. **`inv_physical_units` & `inv_lockoff_dag_edges` & `inv_unit_allocations` (`Module 2`):**
   * `inv_physical_units (unit_id UUID PK, tenant_id UUID, property_id UUID, category_id UUID FK, unit_code VARCHAR, is_virtual_composite BOOLEAN, leaf_coexist_keys UUID[] NOT NULL, hk_effort_credits NUMERIC(4,2), mbus_heat_meter_id VARCHAR, mbus_water_meter_id VARCHAR)`.
   * `inv_unit_allocations (allocation_id UUID PK, tenant_id UUID, property_id UUID, leaf_unit_id UUID FK, reservation_id UUID FK NULL, ooo_work_order_id UUID FK NULL, ts_owner_election_id UUID FK NULL, allocation_pool VARCHAR CHECK (allocation_pool IN ('CLOUD_MASTER', 'EDGE_OFFLINE_CONTINGENCY')), stay_daterange DATERANGE NOT NULL, status VARCHAR, EXCLUDE USING gist (leaf_unit_id WITH =, stay_daterange WITH &&) WHERE (status = 'ACTIVE'))`.
2. **`pms_reservations` & `pms_package_allowance_ledgers` (`Module 3 & 5`):**
   * `pms_reservations (reservation_id UUID PK, tenant_id UUID, property_id UUID, confirmation_no VARCHAR UNIQUE, primary_guest_token_uuid UUID, group_master_res_id UUID FK NULL, b2b_contract_id UUID FK NULL, category_id UUID FK, assigned_unit_id UUID FK NULL, check_in_date DATE, check_out_date DATE, adult_count SMALLINT, child_ages_months SMALLINT[], rate_plan_id UUID FK, currency_code CHAR(3), fx_rate_lock_policy VARCHAR, locked_tcmb_rate NUMERIC(12,6), status VARCHAR, row_version BIGINT NOT NULL)`.
   * `pms_package_allowance_ledgers (allowance_id UUID PK, tenant_id UUID, reservation_id UUID FK, service_date DATE, target_sub_facility_archetype VARCHAR, usali_schedule_code VARCHAR, gl_deferred_account VARCHAR, gl_recognized_revenue_account VARCHAR, vat_rate NUMERIC(5,2), allocated_gross_amount NUMERIC(12,2), consumed_amount NUMERIC(12,2) DEFAULT 0, break_rule VARCHAR CHECK (break_rule IN ('RECOGNIZE_BREAKAGE_DAILY', 'ROLLOVER_STAY', 'REFUNDABLE')))`.
3. **`pms_folios`, `pms_folio_windows`, `pms_folio_postings` (`Module 5`):**
   * `pms_folio_windows (window_id UUID PK, folio_id UUID FK, reservation_id UUID FK, window_number SMALLINT CHECK (window_number BETWEEN 1 AND 8), bill_to_party_type VARCHAR CHECK (bill_to_party_type IN ('GUEST_PERSONAL', 'OTA_VCC', 'B2B_AGENCY_AR', 'CORP_SPONSOR_TITCK', 'FOREIGN_PATIENT_13L', 'TIMESHARE_OWNER_AIDAT')), tax_exemption_dossier_id UUID FK NULL, status VARCHAR)`.
   * `pms_folio_postings (posting_id UUID PK, tenant_id UUID, property_id UUID, window_id UUID FK, business_date DATE, sub_facility_id UUID FK, trx_code VARCHAR, description VARCHAR, quantity NUMERIC(10,3), net_amount_try NUMERIC(12,2), kdv_rate NUMERIC(5,2), kdv_amount_try NUMERIC(12,2), acc_tax_rate NUMERIC(5,2), acc_tax_amount_try NUMERIC(12,2), gross_amount_try NUMERIC(12,2), foreign_currency CHAR(3), foreign_amount NUMERIC(12,2), tcmb_fx_rate NUMERIC(12,6), is_contra_reversal BOOLEAN DEFAULT FALSE, reversed_posting_id UUID FK NULL, okc_fiscal_receipt_no VARCHAR NULL, journal_voucher_id UUID FK NOT NULL)`.
4. **`spa_4d_appointments` & `spa_appointment_therapists` (`Module 7 — Fixing the Couples Massage Scalar Flaw`):**
   * `spa_4d_appointments (appointment_id UUID PK, tenant_id UUID, sub_facility_id UUID FK, cabin_id UUID FK, equipment_id UUID FK NULL, occupied_tstzrange TSTZRANGE NOT NULL, treatment_end_at TIMESTAMPTZ NOT NULL, status VARCHAR, EXCLUDE USING gist (cabin_id WITH =, occupied_tstzrange WITH &&) WHERE (status NOT IN ('CANCELLED', 'NO_SHOW')), EXCLUDE USING gist (equipment_id WITH =, occupied_tstzrange WITH &&) WHERE (equipment_id IS NOT NULL AND status NOT IN ('CANCELLED', 'NO_SHOW')))`.
   * `spa_appointment_therapists (id UUID PK, appointment_id UUID FK, therapist_id UUID FK, occupied_tstzrange TSTZRANGE NOT NULL, commission_amount_try NUMERIC(10,2), status VARCHAR, EXCLUDE USING gist (therapist_id WITH =, occupied_tstzrange WITH &&) WHERE (status NOT IN ('CANCELLED', 'NO_SHOW')))` *(Allows 1, 2, or N therapists per cabin session while still enforcing database-level GiST non-overlap per therapist!).*

---

# DIMENSION 4: Multi-Tenant Seat Licensing & Composable Sub-Facility Edge Cases

### 4.1 Seat Licensing Architecture: Named Seats vs. Terminal Seats Under Real Hotel Conditions
In Chapter 1.2 (`line 81`) and Module 1 (`EXEC-04A`, `lines 170–172`), `v4.0` introduces **Named User Seats** (for back-office/management roles: GM, Revenue Manager, Accountants, Sales Reps, Purchasing) and **Shift-Shared Terminal Seats** (for 24/7 physical operational stations: Front Desk Workstations, Restaurant POS Touchscreens, Spa Reception, Kitchen KDS, Gate Tablets).

**However, three critical operational edge cases are unspecified in `v4.0`:**
1. **Instant Fast-Switch (`PIN / NFC Badge Tap`) on Terminal Seats During Shift Handover:**
   * At a busy hotel reception desk or restaurant POS terminal, 3 receptionists or 8 waiters share the same physical touchscreen (`1 Terminal Seat License`).
   * If Staff Member A has to log out of the browser session and Staff Member B has to complete a full email + password + 2FA login, the terminal becomes unusable during rush hour.Conversely, if all 8 waiters use a generic `"POS_USER_1"` login, the **Audit Trail (`RBAC` & Maker-Checker accountability)** is completely destroyed!
   * **Required `v5.0` Mechanism (`Device-Bound Terminal Token + Ephemeral Operator Context`):**
     * A **Terminal Seat** binds a long-lived cryptographic **Device Certificate / mTLS Token** (`lic_terminal_certificates`) to the physical workstation/POS tablet (consuming `1 Terminal Seat`).
     * The screen stays open permanently, but every action requires an **Active Operator Sub-Session** switched in `<150ms` via **Staff Wristband/Badge NFC Tap or 6-Digit PIN (`POST /api/v1/auth/terminal-operator-switch`)**.
     * Thus, the *device* consumes 1 Terminal Seat, while `created_by_user_id` on every folio posting, check, or check-in records the exact verified human staff member!
2. **Named-Seat Concurrent Login Displacement & Grace Bursting:**
   * What happens when an Accountant (`Named Seat`) leaves their office desktop logged in and opens Panoptes on their laptop in a meeting room?
   * **Required Rule:** Named Seats enforce `max_concurrent_sessions = 1` per user with **Newest-Session Preemption** (logging in on the laptop sends a WebSocket `SESSION_DISPLACED` lock screen to the idle desktop browser rather than blocking the user from logging in!). Additionally, `lic_tenant_subscriptions` should include a **5% Soft-Burst Grace Allowance (24-Hour TTL)** during annual onboarding/training days so a resort never hits a hard operational wall on opening day, logging an automatic billing overage notice instead.
3. **Offline WAN Outage Seat License Survival (`Cryptographic Lease Token`):**
   * If `APIGateway` checks seat licenses against the Cloud database and the resort suffers a 48-hour WAN fiber cut, local staff on the Edge Node must not be locked out of logging in or switching shifts!
   * **Required Rule:** The Cloud Licensing Service issues a **Signed Offline License Lease JWT (`7-Day Rolling Validity, refreshed hourly while online`)** stored in the local Edge PostgreSQL cluster. During a WAN outage, the Edge Gateway validates Named and Terminal seats locally against the signed lease token.

### 4.2 The Cross-Facility Package Wrapper & USALI Allowance Allocation Problem
This is the single most important financial-architecture gap in `v4.0`.

**The Flaw in `v4.0` (`line 482`):**
In Module 9 (`FNB-01`), `v4.0` states:
> *"Tapping a guest's wristband/card at any point loads their Room Number, Board Plan (`e.g., Half-Board Dinner Included -> Auto-Discounts Eligible Items to 0.00`), and Severe Allergy Profile."*

**Why "Auto-Discounting to 0.00" Breaks Hotel Accounting (`USALI` + Turkish Tax Law):**
Suppose a family books a **5-Night Thermal & Half-Board Package** for `50,000 TRY` total (`10,000 TRY/night`).
* That `10,000 TRY/night` package actually comprises:
  1. **Accommodation (`Rooms Dept - USALI Sch 1`):** `6,000 TRY` (subject to `10% KDV` + `2% Konaklama Vergisi`).
  2. **Breakfast & Dinner (`F&B Dept - USALI Sch 2`):** `2,500 TRY` (subject to `10% KDV`, and per GİB Accommodation Tax Communiqué, if bundled into the overnight concept rate, subject to `2% KV` vs. unbundled `0% KV`).
  3. **Daily Thermal Cure & Massage (`Spa Dept - USALI Sch 3A`):** `1,500 TRY` (subject to `20% KDV` for non-clinical spa, or `0% KDV 13/l` if clinical FTR).
* If the hotel posts the entire `10,000 TRY` to `Rooms Revenue (600.01)` during Night Audit and then "discounts Dinner to `0.00`" at the restaurant POS (`FNB-01`) and "discounts the Spa massage to `0.00`" on `SPA-01`:
  1. **Rooms Department** artificially shows `10,000 TRY` revenue (`100%`), while **F&B Department** and **Spa Department** show **`0.00 TRY` revenue** alongside massive food BOM costs (`740.02`) and therapist wages (`740.03`)—completely destroying departmental GOP and USALI P&L!
  2. If the spa portion is taxed at `20% KDV` while accommodation is `10% KDV`, bundling the whole `10,000 TRY` into `10% KDV` triggers a **Tax Underpayment Penalty (*Vergi Ziyaı Cezası*)** during a GİB inspection!

**The Required `v5.0` Solution — The `Package Wrapper & Internal Allowance Sub-Ledger` (`Opera-Grade Package Engine`):**
1. **Rate Plan Package Wrapper Definition (`rms_package_elements`):**
   * Every package rate plan defines its constituent **Sub-Facility Allowance Elements** (`Calculation Rule: Per Adult, Per Child Bracket, Per Room, Per Stay; Posting Rhythm: Nightly, On Arrival, Custom Day; Price Allocation: Fixed Amount or Relative Standalone Value %`).
2. **Guest-Facing vs. Internal Ledger Separation:**
   * **On the Guest's Folio View (`Window 1`):** The guest sees a single clean line item: `Thermal Half-Board Package — 10,000.00 TRY` (never exposing internal departmental splits if `Print_Bundled = true`, or printing statutory tax-split lines on the `e-Fatura` per tax rule).
   * **In the Internal `pms_package_allowance_ledgers` (`GL 380.09 Package Allowance Suspense`):** During Night Audit (`or Check-In for day-1 breakfast/lunch`), the system credits `Rooms Revenue (600.01)` with `6,000 TRY` and parks `2,500 TRY` in `F&B Package Allowance` and `1,500 TRY` in `Spa Package Allowance`.
3. **Consumption at `FNB-01` (POS) and `SPA-01` (Spa):**
   * When the guest taps their wristband at Dinner (`FNB-01`), the guest pays **`0.00 TRY` out of pocket**, **BUT** behind the scenes `POSSvc` draws down `2,500 TRY` from `pms_package_allowance_ledgers` (`Dr GL 380.09 Package Allowance / Cr GL 600.02 F&B Package Revenue`).
   * If the guest orders an extra bottle of wine or a steak upgrade (`+800 TRY` above their package entitlement), `FNB-01` automatically splits the check: the base meal consumes the **Package Allowance (`Window 1 Internal`)**, and only the `+800 TRY` overage posts to **`Window 2 (Guest Personal Extras)`**!
4. **Night Audit Package Breakage / Profit / Loss Recognition:**
   * If a guest skips dinner or doesn't use their included spa token before expiry, Night Audit executes the configured **Breakage Rule**: transfers unconsumed `GL 380.09` balance to **`USALI Package Breakage Revenue (GL 600.09)`** at the legally applicable VAT rate!

---

# DIMENSION 5: Actionable `v5.0` Upgrade Blueprint (Prioritized Engineering Roadmap)

To elevate [`FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md) from `v4.0` into an unambiguous, engineering-ready **Master System, Screen & Backend Specification (`v5.0`)**, execute the following prioritized upgrades:

### Priority 1 (P0 — Must Add for Core Architectural & Financial Integrity)
1. **Add Section 1.3.1: Concrete Composable Capability Schemas & Service Interaction Matrix**
   * Embed the exact TypeScript/JSON schemas for the 6 Typed Capabilities (`ProfitCenter`, `BookableResource`, `POSCatalog`, `AccessControl`, `TaskWorkflow`, `TelemetryAdapter`) and the **Sync RPC vs. Async NATS JetStream Interaction Table** defining transaction boundaries between the 10 Domain Services.
2. **Add Section 2.4 / Module 2 & 5: Cross-Facility Package Wrapper & USALI Allowance Ledger Engine**
   * Specify how bundled packages (`Room + Board + Spa/Activities`) allocate net revenue, multi-rate VAT (`10%` vs `20%` vs `0%`), and `2% Konaklama Vergisi` across sub-facilities (`pms_package_allowance_ledgers`), how POS/Spa orders draw down allowances + bill overages to `Window 2`, and how Night Audit handles unconsumed allowance breakage (`Package Profit/Loss`).
3. **Add the 5 Missing Core State Machines Across Modules 5, 7, 9, 10 & 11**
   * Embed the formal Mermaid `stateDiagram-v2` lifecycles for:
     1. `Folio Window & GİB e-Document Lifecycle` (Module 5)
     2. `POS Check & KDS Course Lifecycle` (Module 9)
     3. `Compliant Timeshare Contract Lifecycle (TKHK Art. 50 14-Day Zero-Collection)` (Module 11)
     4. `4D Spa Appointment & Private Suite Turnaround Lifecycle` (Module 7)
     5. `Procurement, Blind Receiving & 3-Way Match Lifecycle` (Module 10)
4. **Expand All Module Data Sections from Bare Table Names to Concrete Schema Contracts**
   * Replace the 1-line table lists in Modules 1–12 with structured **Core Table Schema Tables** specifying `Primary Key`, `Key Columns & Types`, `Foreign Keys`, and `Database Invariants / GiST Constraints` (specifically fixing `spa_appointment_therapists` to support 1-to-N couples/family treatments).

### Priority 2 (P1 — Must Add for Competitor Screen Parity in Daily Hotel Operations)
5. **Module 4 (`PMS-01 / PMS-03`): Add Mid-Stay Room Move & Upsell Drawer Workflow**
   * Specify the 4-step Room Move drawer: (1) Vacated room HK status (`Quick Move Clean` vs. `Dirty`), (2) Rate handling (`Keep Original Rate` vs. `Apply Upsell Delta`), (3) Keycard/Wristband re-encoding & mobile key push, and (4) Mid-stay M-Bus utility meter split for Timeshare/Extended-Stay units.
6. **Module 3 & 5 (`PMS-05 / PMS-08`): Add Group Master Folio (`PM`) & Automated Routing Templates**
   * Specify Group Master virtual folios, bulk `Room+Tax` routing templates, corporate rate-cap splits, and 1-click consolidated Group `e-Fatura` billing.
7. **Module 5 (`PMS-05 / PMS-06 / PMS-10`) & Module 12 (`FIN-05`): Complete Cashiering, AR City Ledger & Night Audit Exception Flows**
   * **Advance Deposit vs. Checkout Fiscal Reconciliation (`PMS-05`):** Show how advance deposits (`GL 380.01`) and mid-stay `GMP3 ØKC` fiscal receipts are deducted from the final `e-Fatura / e-Arşiv` invoiceable total.
   * **Multi-Currency Folio Rules (`PMS-06`):** Define `TCMB` rate lock rules (`Check-In` vs. `Daily Posting` vs. `Checkout`) and last-night penny-rounding adjustments.
   * **City Ledger (`AR`) & *Kur Farkı* Workbench (`FIN-05`):** Add the missing screen specification for Agency/Corporate credit limits, aging statements, wire allocation across multiple checkout invoices, and automated FX Difference (`Kur Farkı`) `e-Fatura` generation.
   * **Night Audit Inline Resolution (`PMS-10`):** Specify inline batch resolution actions for No-Shows, Stayover Extensions, Open POS Checks, and Rate Variance audits.
8. **Module 9 (`FNB-01 / FNB-05`) & Module 7 (`SPA-01 / SPA-06`): Complete POS & Spa Operational Screens**
   * In `FNB-01 / FNB-05`: Add `Hold/Fire Course`, `Transfer/Merge Table`, `Pre-Fire vs. Post-Fire Waste Void` stock rules, and **Waiter Shift Read & Blind Cash Drop**.
   * In `SPA-01 / SPA-06`: Add **Walk-In / Day-Pass Non-Resident Guest Workflow**, **Couples/Multi-Therapist Booking**, and **Therapist Skill Matrix & Commission Ledger**.

### Priority 3 (P2 — Seat Licensing & Offline Terminal Ergonomics)
9. **Module 1 (`EXEC-04A`): Specify Terminal Seat Fast-Switch (`PIN/NFC`), Named Seat Preemption & Offline Lease Tokens**
   * Document the `Device Certificate + Ephemeral Operator Switch (<150ms NFC/PIN)` model for shared Terminal Seats, newest-session preemption for Named Seats, and the 7-day rolling cryptographic license lease token for Edge WAN outages.

---

### Updated Architectural Readiness Scorecard (`v3.0` vs. `v4.0` vs. Target `v5.0`)

| Evaluation Dimension | `v3.0` Score | `v4.0` Current Score | Target `v5.0` (With Blueprint Applied) |
| :--- | :---: | :---: | :---: |
| **1. Top-Down Layering & Scope Discipline** | 3 / 10 | **8.5 / 10** | **9.5 / 10** |
| **2. Legal, Statutory & Safety Guardrails** | 2 / 10 | **9.0 / 10** | **9.5 / 10** |
| **3. UI/UX Shell & Flagship Screen Delivery** | 6 / 10 | **8.5 / 10** | **9.5 / 10** |
| **4. Competitor Parity on Daily Edge-Case Workflows** | 6 / 10 | **6.5 / 10** | **9.5 / 10** |
| **5. Service Contracts, State Machines & Data Schemas** | 5 / 10 | **5.5 / 10** | **9.5 / 10** |
| **6. Cross-Facility Package & USALI Financial Accounting** | 6 / 10 | **6.0 / 10** | **9.5 / 10** |
| **OVERALL ARCHITECTURAL READINESS** | **4.7 / 10** | **7.3 / 10** | **9.5 / 10 (Engineering Freeze Ready)** |
