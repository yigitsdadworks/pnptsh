# Strategic Technical Specification: Enterprise Operational Architecture, Calculation Engine, RBAC & BI Subsystems

**Document Reference:** `SPEC-PANOPTESH-L4-OPS-002`  
**Classification:** Enterprise Systems Architectural Blueprint  
**System Target:** Isolated Single-Tenant Property Management & Fractional Timeshare Platform (*Panoptesh Hotel*)  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey)  
**Workspace Master Copy:** [`research002_operations_bi_engine.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/research002_operations_bi_engine.md)

---

## Executive Architectural Overview

This technical specification establishes the governance, computational runtime, security boundaries, and operational intelligence pipelines for the Panoptesh Platform. The platform addresses the dual complexity of high-turnover boutique resort operations operating synchronously with a deeded fractional timeshare (*tapulu hisseli gayrimenkul*) estate.

```mermaid
graph TB
    subgraph Layer 1: Core Governance & Dynamic Math
        AST[L4 AST / DSL Formula Engine]
        Reg[Temporal Parameter Registry<br/>Range-based Immutability]
        Audit[Universal Soft-Delete & 1-Click Revert]
    end

    subgraph Layer 2: Security & Operational Surface
        RBAC[4-Tier RBAC Engine<br/>L1 Base to L4 Super Admin]
        Matrix[8-Department Screen & Action Matrix<br/>View, Create, Edit, Soft-Delete, Approve, Override]
    end

    subgraph Layer 3: Facility, Compliance & Quality
        ISO[ISO QMS & DÖF Engine<br/>9001, 22000, 14001, 27001, 10002, 50001, GSTC]
        Compliance[Plant, Boiler, Elevator & Thermal Well Compliance]
        Legal[Digital, Trademark & Ministry License Hub]
    end

    subgraph Layer 4: Intelligence & Analytics
        CDC[Transactional CDC Pipeline<br/>Debezium / Event Bus]
        OLAP[(ClickHouse OLAP Star Schema)]
        BI[Executive BI: RevPAR, TrevPAR, Aidat Velocity]
        AI[Dual-Tier AI: Edge Copilot + Frontier Predictive Delta]
    end

    AST --> RBAC
    Reg --> RBAC
    Audit --> RBAC
    RBAC --> Matrix
    Matrix --> ISO
    Matrix --> Compliance
    Matrix --> Legal
    ISO --> CDC
    Compliance --> CDC
    Legal --> CDC
    CDC --> OLAP
    OLAP --> BI
    OLAP --> AI
```

---

## 1. The L4 Dynamic Calculation Engine & Constant Panel

### 1.1 AST (Abstract Syntax Tree) & DSL Formula Engine Specifications

Enterprise hospitality and fractional real-estate operations face frequent fiscal and legal policy shifts:
* Turkish Value-Added Tax (KDV) rate restructuring (e.g., transition from 8% to 10% and 18% to 20%).
* The statutory 2% Accommodation Tax (*Konaklama Vergisi*, GİB Code 0059).
* Kat Mülkiyeti Kanunu (KMK Ek Madde 20) statutory monthly late-fee interest adjustments.
* Variable consignment rental-pool revenue splits and dynamic loyalty points valuations.

Hardcoding these algorithms into application code is an anti-pattern. The **L4 Dynamic Calculation Engine** decouples all financial algorithms into a sandboxed Domain-Specific Language (DSL) parsed into an immutable Abstract Syntax Tree (AST) and executed within a deterministic virtual runtime.

```mermaid
flowchart LR
    Expr[Formula Expression String] --> Lexer[Lexer / Tokenizer]
    Lexer --> Tokens[Token Stream]
    Tokens --> Parser[Recursive Descent Parser]
    Parser --> AST[Validated AST Nodes]
    
    subgraph Sandbox Runtime
        AST --> SemanticCheck[Semantic Validator & Type ChringLiteral`, `BooleanLiteral`).
* `IdentifierNode`: Resolves context-bound runtime variables (e.g., `folio.net_room_revenue`, `guest.loyalty_tier_id`, `contract.overdue_days`).
* `UnaryOpNode`: Implements unary operators (`-`, `+`, `NOT`).
* `BinaryOpNode`: Encapsulates arithmetic (`+`, `-`, `*`, `/`, `%`, `^`), relational (`<`, `<=`, `>`, `>=`), and equality operators (`==`, `!=`).
* `LogicalOpNode`: Implements short-circuiting boolean operations (`AND`, `OR`).
* `FunctionCallNode`: Executes registered pure deterministic functions:
  * `ROUND(val, scale)`, `CEIL(val)`, `FLOOR(val)`, `ABS(val)`, `CLAMP(val, min, max)`.
  * `MIN(val1, val2, ...)`, `MAX(val1, val2, ...)`.
  * `IF(condition, true_branch, false_branch)`: Short-circuiting conditional branch.
  * `DAYS_BETWEEN(date_start, date_end)`: Calculates integer day offsets adhering to ISO 8601.
  * `LOOKUP_TIER(value, matrix_key)`: Evaluates bracketed step-function tables.

#### Sandboxing & Execution Constraints
1. **Zero External I/O:** The evaluator cannot invoke network calls, file system accesses, or arbitrary runtime code.
2. **Resource Clamping:**
   * Maximum AST Depth: 15 levels.
   * Maximum AST Node Count: 250 nodes per expression.
   * Maximum Execution Budget: 50 milliseconds CPU time per evaluation before throwing `CalculationTimeoutException`.
3. **Deterministic Numeric Engine:** Standard IEEE 754 floating-point arithmetic is strictly prohibited due to rounding drift. The engine enforces 128-bit fixed-point decimal arithmetic with a minimum precision of 18 digits and a scale of 4 decimal places (`DECIMAL(18, 4)`), conforming to financial ledger standards.

---

### 1.2 Parameter & Constant Registry

All platform constants are decoupled from application logic and maintained in a database-backed, version-controlled registry.

#### PostgreSQL Registry Relational Schema

```sql
CREATE TABLE sys_parameter_namespaces (
    namespace_id VARCHAR(64) PRIMARY KEY, -- e.g., 'fiscal', 'timeshare', 'loyalty', 'rental_pool', 'pricing'
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sys_calculation_parameters (
    parameter_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    namespace_id VARCHAR(64) NOT NULL REFERENCES sys_parameter_namespaces(namespace_id),
    param_key VARCHAR(128) NOT NULL, -- e.g., 'kdv_accommodation_rate'
    display_name VARCHAR(255) NOT NULL,
    data_type VARCHAR(32) NOT NULL, -- 'DECIMAL', 'PERCENTAGE', 'FORMULA', 'INTEGER', 'JSON_MATRIX'
    formula_expression TEXT, -- If data_type = 'FORMULA', holds the DSL string
    scalar_value NUMERIC(18, 4), -- If data_type IN ('DECIMAL', 'PERCENTAGE', 'INTEGER')
    json_value JSONB, -- If data_type = 'JSON_MATRIX'
    effective_range TSTZRANGE NOT NULL, -- Temporal validity [effective_from, effective_to)
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    change_reason TEXT NOT NULL,
    CONSTRAINT chk_data_payload CHECK (
        (data_type = 'FORMULA' AND formula_expression IS NOT NULL) OR
        (data_type IN ('DECIMAL', 'PERCENTAGE', 'INTEGER') AND scalar_value IS NOT NULL) OR
        (data_type = 'JSON_MATRIX' AND json_value IS NOT NULL)
    )
);

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Enforce zero overlapping validity windows for the same parameter key
ALTER TABLE sys_calculation_parameters
ADD CONSTRAINT uq_param_temporal_no_overlap
EXCLUDE USING gist (
    param_key WITH =,
    effective_range WITH &&
);
```

#### Production Constant Registry Mapping

| Namespace | Parameter Key | Data Type | Production Value / Formula Expression | Legal & Operational Reference |
| :--- | :--- | :--- | :--- | :--- |
| `fiscal` | `kdv_accommodation_rate` | `PERCENTAGE` | `10.0000` | 3065 Sayılı KDV Kanunu (Cumhurbaşkanı Kararı 7346) |
| `fiscal` | `kdv_fb_rate` | `PERCENTAGE` | `10.0000` | Food & Beverage baseline VAT |
| `fiscal` | `kdv_general_rate` | `PERCENTAGE` | `20.0000` | Standard corporate, maintenance, and retail VAT |
| `fiscal` | `konaklama_vergisi_rate` | `PERCENTAGE` | `2.0000` | 6802 Sayılı Gider Vergileri Kanunu Madde 34 (GİB Code 0059) |
| `timeshare` | `kmk_late_fee_monthly_rate`| `PERCENTAGE` | `5.0000` | Kat Mülkiyeti Kanunu (KMK) Ek Madde 20 (Gecikme Tazminatı) |
| `timeshare` | `kmk_late_fee_formula` | `FORMULA` | `ROUND(unpaid_principal * (monthly_rate / 100 / 30) * overdue_days, 4)` | Daily simple interest proration based on 30-day statutory month |
| `rental_pool`| `revenue_split_formula` | `FORMULA` | `(gross_revenue - ota_commission - kdv_amount - cleaning_fee) * (owner_contract_ratio / 100)` | Consignment rental revenue net waterfall split |
| `pricing` | `dynamic_adr_formula` | `FORMULA` | `ROUND(base_adr * season_multiplier * lead_time_factor * occupancy_acceleration_factor, 2)` | Algorithmic room yield rate generation |
| `loyalty` | `points_accrual_formula` | `FORMULA` | `FLOOR((eligible_spend_try / 10) * tier_bonus_multiplier)` | 1 Point per ₺10 eligible net spend modulated by tier status |
| `loyalty` | `points_redemption_rate` | `DECIMAL` | `0.2500` | 1 Loyalty Point = ₺0.25 Folio Credit offset |

---

### 1.3 Temporal Parameter Versioning & Historical Immutability

In enterprise financial management, **Point-in-Time Math Immutability** is mandatory. If an aidat fee or guest folio was issued on August 15, 2024, recalculating, viewing, or reprinting that transaction in October 2026 must evaluate against the exact parameter configuration active on August 15, 2024.

#### Temporal Resolution Engine
* Parameters use PostgreSQL `TSTZRANGE` bounds: `[effective_from, effective_to)`.
* Open-ended current parameters are stored with an infinite upper bound: `['2024-07-01 00:00:00+03', 'infinity')`.
* Parameter updates do not overwrite records. When an L4 administrator applies a new value starting at $T_{new}$, the system updates the previous active record's upper bound to $T_{new}$ and creates a new row with `[T_{new}, infinity)`.
* Every transactional ledger row (`folio_charges`, `aidat_accruals`, `rental_payouts`) stores a cryptographic SHA-256 hash of the resolved parameter vector and references the precise `parameter_id` applied at execution time.

```mermaid
sequenceDiagram
    participant Ledger as Transaction Ledger
    participant Engine as Calculation Engine
    participant Registry as Temporal Registry
    
    Ledger->>Engine: Calculate Late Fee (Tx Date: 2024-03-12, Amount: 15,000 TRY)
    Engine->>Registry: Fetch 'kmk_late_fee_formula' WHERE effective_range @> '2024-03-12'
    Registry-->>Engine: Returns Parameter Snapshot (ID: v2023-01, Rate: 5%, Daily Mode)
    Engine->>Engine: Sandboxed Evaluation with 2024-03-12 Context
    Engine-->>Ledger: Result: ₺1,250.00 + Snapshot Hash (SHA256: 8f9b2a...)
    Note over Ledger: Ledger persists result, parameter_id, and snapshot hash
```

---

### 1.4 Sandbox Testing & Dry-Run Validator for L4 Administrators

Formula modifications carry high financial risk. The engine enforces a **Four-Eyes Verification and Dry-Run Sandbox** before any expression transition to `PRODUCTION`.

```mermaid
stateDiagram-v2
    [*] --> Draft: L4 Admin Creates Formula
    Draft --> SandboxValidating: Trigger Automated Test Suite
    SandboxValidating --> Draft: Syntax/Semantic Errors Detected
    SandboxValidating --> DryRunReplay: Passes Static Checks
    
    state DryRunReplay {
        [*] --> HistoricalBacktest
        HistoricalBacktest --> MonteCarloFuzzing
        MonteCarloFuzzing --> AnomalyDetection
        AnomalyDetection --> VarianceReportReady
    }
    
    DryRunReplay --> Draft: Discrepancy / Divide-By-Zero Found
    DryRunReplay --> PendingDualApproval: Admin Submits for Activation
    PendingDualApproval --> Activated: Second L4 Admin Cryptographically Signs
    Activated --> ProductionCacheEviction: Distributed Pub/Sub Eviction
    ProductionCacheEviction --> [*]
```

#### Verification Protocols
1. **Historical Fixture Replay:** The validator extracts a benchmark suite of the past 10,000 real-world production transactions and re-executes them against the proposed formula. It generates a comprehensive financial variance report:
   $$\Delta_{\text{Total}} = \sum_{i=1}^{N} \left| \text{Proposed}(x_i) - \text{Original}(x_i) \right|$$
   Highlights outliers where the variance exceeds configured safety thresholds (e.g., individual divergence $> \pm 5\%$).
2. **Boundary & Fuzz Testing:**
   * Injecting zero, negative, and extreme boundaries ($0$, $-1$, $10^9$).
   * Boundary checks for division by zero (e.g., $overdue\_days = 0$).
   * Leap-year date arithmetic verification (February 29 handling).
   * String injection and syntax evasion fuzzing.
3. **Four-Eyes Governance:** Activation requires distinct digital signatures from two L4 Super Admins. The initiating admin cannot approve their own submission.
4. **Zero-Downtime Cache Invalidation:** Upon activation, a Redis Pub/Sub message broadcasts the cache eviction signal (`CACHE_EVICT:CALC_PARAM:{param_key}`), forcing all application instances to compile the new AST within 500ms.

---

## 2. The 4-Tier RBAC & Departmental Screen Matrix

### 2.1 Granular 4-Tier Hierarchy Definition

```mermaid
graph TD
    subgraph Governance Layer
        L4[L4: Super Admin / System Architects / Board Tech Delegates<br/>Zero daily guest ops. Full system params, formula AST, security policies, undelete engine]
    end
    
    subgraph Executive Strategic Layer
        L3[L3: High Directors / C-Suite / GM / CFO / Asset Director<br/>Property-wide visibility. Capital approvals, macro overrides, lawsuit triggers, year-end fiscal closes]
    end
    
    subgraph Department Supervisory Layer
        L2[L2: Department Chiefs / Head Chefs / Duty Managers / Front Office Mgr<br/>Intra-departmental oversight. Shift approvals, operational exception overrides up to threshold, DÖF logs]
    end
    
    subgraph Operational Line Layer
        L1[L1: Base Staff / Receptionists / Housekeepers / Waiters / Spa Therapists / Techs<br/>Task execution only. Strict session scope. No soft-delete, no financial override, no PII export]
    end
    
    L4 -. Controls Architecture .-> L3
    L3 --> L2
    L2 --> L1
```

* **L1 (Base Operational Staff):** Field-level operators (Receptionists, Bellboys, Housekeepers, Food & Beverage Waiters, SPA Therapists, Maintenance Technicians, Call Center Operators). Authorized only for linear business process execution. Cannot delete records, apply unapproved discounts, view system logs, or access cross-departmental financial reports.
* **L2 (Department Chiefs & Supervisors):** Operational middle management (Front Office Manager, Executive Housekeeper, Head Chef, F&B Manager, SPA Director, Technical Facility Chief, Night Audit Supervisor, Timeshare Sales Lead). Authorized to approve daily exceptions, override room allocations, reassign shifts, review DÖF (Düzeltici Önleyici Faaliyet) incidents, authorize discounts up to a strict limit (e.g., $\le 10\%$), and perform departmental soft-deletes.
* **L3 (High Directors & C-Suite):** Enterprise leadership (General Manager, Chief Financial Officer, Operations Director, Asset/Timeshare Director). Possesses comprehensive multi-departmental viewing, budget reallocation, macro override authority ($> 10\%$ discounts, complimentary room authorizations, legal enforcement of delinquent timeshare owners, rental pool payout disbursements, and fiscal year closing).
* **L4 (Super Admin & Platform Governance):** Technical system owners and enterprise architects. Strictly separated from daily hotel guest operations. Controls the Dynamic Calculation Engine, AST formula configurations, raw audit logs, physical data recovery pipelines, database partition management, and system integrations (Logo/Mikro ERP, GİB, KBS).

---

### 2.2 Departmental Functional Divisions

The enterprise architecture segregates access into eight discrete functional departments:
1. **Front Desk & Guest Relations:** KBS police reporting, guest check-in/out, folio billing, keycard/wristband encoding, room moves.
2. **Housekeeping & Linen Logistics:** Room hygiene state management (Clean/Dirty/Inspected/OOD), turn-down service, RFID linen tracking, minibar consumption.
3. **Thermal, SPA & Wellness:** Thermal pool access control, turnstile schedules, gender-segregated facility scheduling, private family bath (*aile banyosu*) bookings, physical therapy appointments.
4. **F&B Outlets & Cashless POS:** Table ordering, kitchen display systems (KDS), smart wristband cashless settlement, inventory recipe depletion.
5. **Technical & Facility Maintenance:** Corrective work orders, predictive equipment maintenance, plant machinery inspections, energy monitoring.
6. **Timeshare (Devremülk) Sales & Aftersales:** Tapu and contract registry, 52-week calendar allocation, internal week exchange, aidat billing, legal delinquency dispatch.
7. **Accounting, Finance & Night Audit:** General ledger mapping, Logo/Mikro ERP sync, e-Fatura/e-Arşiv generation, bank reconciliation, night audit balancing.
8. **Executive, Compliance & Quality Management:** ISO standards adherence, DÖF lifecycle, BI dashboards, statutory license tracking, legal asset governance.

---

### 2.3 Exhaustive Departmental Screen & Action Permission Matrix

* **Actions Legend:**
  * **V (View):** Read-only visibility into the screen.
  * **C (Create):** Capability to draft and submit new records.
  * **E (Edit):** Capability to alter existing non-immutable attributes.
  * **D (Soft-Delete):** Capability to trigger a logical soft-delete.
  * **A (Approve):** Capability to legally or operationally authorize a state change.
  * **O (Override):** Capability to bypass standard limits or business rules.

| Department | Screen / Interface Module | L1 (Base) | L2 (Chief) | L3 (Director) | L4 (Super Admin) | Specific Governance Rule |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Front Desk** | Quick Check-in & KBS Submission | V, C, E | V, C, E, A | V | V | L1 can submit; L2 approves KBS exception errors. |
| **Front Desk** | Room Allocation Matrix | V | V, E, O | V, E, O | V | Room upgrades/overrides restricted to L2+. |
| **Front Desk** | Guest Folio & Transaction Ledger | V, C | V, C, E, D, A | V, E, A, O | V | L1 post charges; L2 approve discounts $\le 10\%$; L3 high overrides. |
| **Front Desk** | Night Audit Processing Screen | - | V, C, E, A | V, A | V | L2 Night Auditor executes; L3 signs off; L1 barred. |
| **Front Desk** | Wristband RFID Issuance | V, C, E | V, C, E, O | V | V | L2 can override credit limit caps on wristbands. |
| **Housekeeping**| Room Cleaning Board | V, E | V, C, E, A | V | V | L1 toggles Clean; L2 marks "Inspected / Ready". |
| **Housekeeping**| Out-of-Order (OOO) Management | - | V, C, E, A | V, E, A | V | Removing a room from inventory requires L2 approval. |
| **Housekeeping**| RFID Linen Stock & Laundry Log | V, C | V, C, E, A | V | V | L2 verifies loss/damage discrepancies. |
| **Thermal & SPA**| Family Bath Slot Scheduler | V, C, E | V, C, E, D, A | V | V | L1 books slots; L2 overrides double-booking buffer. |
| **Thermal & SPA**| Turnstile & Gender Schedule Config| - | V, E, A | V, E, A | V | Modifying male/female thermal hours requires L2/L3 sign-off. |
| **Thermal & SPA**| Therapy & Massagist Allocation | V, C | V, C, E, A | V | V | L2 resolves therapist schedule conflicts. |
| **F&B POS** | Table POS & Wristband Settlement | V, C, E | V, C, E, D, A, O| V | V | Item voids and bill splits require L2 authorization pin. |
| **F&B POS** | Recipe & Inventory Depletion | - | V, C, E, A | V, E | V | L2 manages kitchen food cost yield matrices. |
| **Maintenance** | Work Order Dispatch Board | V, C, E | V, C, E, A, O | V, A | V | L1 logs issues; L2 prioritizes; L3 approves capex repairs. |
| **Maintenance** | Plant Machinery Maintenance | V, E | V, C, E, A | V, A | V | Hydrostatic tests and boiler service logged by L2. |
| **Maintenance** | Water Quality (pH/Chlorine) Log | V, C | V, C, E, A | V | V | Mandatory hourly chemical readings; L2 certifies daily log. |
| **Timeshare** | Deed & Shareholder Registry | V | V, E | V, C, E, A | V | Modifying registered deed equity requires L3 legal approval. |
| **Timeshare** | 52-Week Allocation Matrix | V | V, E, A | V, E, A, O | V | Week swaps and bank borrowing approved by L2/L3. |
| **Timeshare** | Aidat Billing & Financial Ledger | V | V, C, E, A | V, A, O | V | Late interest waiver strictly restricted to L3 CFO. |
| **Timeshare** | Rental Pool Consignment Ledger | V, C | V, C, E, A | V, A, O | V | Owner payout disbursement requires L3 sign-off. |
| **Accounting** | Chart of Accounts & ERP Bridge | - | V, E | V, E, A | V, E, O | Logo/Mikro integration mapping governed by L3/L4. |
| **Accounting** | e-Fatura / e-Arşiv Fiscal Portal | V | V, C, E, A | V, A | V | Commercial invoice generation and cancellation by L2+. |
| **Accounting** | Cash/Bank Reconciliation Screen | V, C | V, C, E, A | V, A | V | Daily safe balance sign-off executed by L2/L3. |
| **Executive** | Strategic BI & Occupancy Yield | - | - | V, E, A | V | Executive management dashboard. |
| **Executive** | ISO & DÖF Compliance Manager | V, C | V, C, E, A | V, A | V | L1 can report non-conformity; L2/L3 close DÖF actions. |
| **Executive** | Legal Licenses & Trademark Hub | - | V | V, C, E, A | V | Statutory license expiries managed by L3. |
| **Governance** | Dynamic Formula Engine & AST | - | - | - | V, C, E, D, A, O| Strictly restricted to L4 Super Admins. |
| **Governance** | Universal Soft-Delete Audit & Revert| - | - | - | V, A, O | Revert engine strictly controlled by L4 Super Admins. |

---

## 3. The Universal Soft-Delete & Super Admin Revert Engine

### 3.1 Universal Schema Specification

Physical `DELETE` operations on production database tables are strictly banned across the entire enterprise lifecycle. All database entities implement a standardized logical deletion contract to guarantee non-destructive data handling, complete regulatory auditability, and instant data recovery.

```mermaid
classDiagram
    class SoftDeletableEntity {
        +UUID id
        +TIMESTAMPTZ created_at
        +UUID created_by
        +TIMESTAMPTZ updated_at
        +UUID updated_by
        +TIMESTAMPTZ deleted_at
        +UUID deleted_by
        +TEXT deletion_reason
        +UUID cascade_parent_id
        +JSONB snapshot_data
    }
    
    class Reservation {
        +UUID guest_id
        +DATE check_in
        +DATE check_out
        +DECIMAL total_amount
    }
    
    class FolioCharge {
        +UUID reservation_id
        +DECIMAL amount
        +VARCHAR tax_code
    }
    
    class WristbandAllocation {
        +VARCHAR rfid_uid
        +UUID reservation_id
    }
    
    SoftDeletableEntity <|-- Reservation
    SoftDeletableEntity <|-- FolioCharge
    SoftDeletableEntity <|-- WristbandAllocation
    Reservation "1" --> "*" FolioCharge : cascades
    Reservation "1" --> "*" WristbandAllocation : cascades
```

#### Universal Column Definitions
* `deleted_at (TIMESTAMPTZ, NULLABLE)`: Timestamp when logical deletion occurred. A `NULL` value explicitly defines an active, live entity.
* `deleted_by (UUID, NULLABLE)`: Foreign key referencing `sys_users(user_id)` who triggered or authorized the deletion.
* `deletion_reason (TEXT, NULLABLE)`: Mandatory human-entered justification explaining the deletion.
* `cascade_parent_id (UUID, NULLABLE)`: If this entity was deleted as a consequence of a cascading parent deletion, this column points to the root parent entity's `id`. If the entity was directly deleted, this value remains `NULL`.
* `snapshot_data (JSONB, NULLABLE)`: A complete, recursively serialized JSON freeze of the row and its immediate child associations captured at the exact microsecond of deletion.

---

### 3.2 PostgreSQL Partial Index Strategies

In relational database systems, a major architectural challenge with soft-deletes is the **Unique Constraint Paradox**. For example, a room number (`room_101`) or wristband RFID tag (`RFID_E4A28B10`) must be unique among active entities. If a room or wristband is soft-deleted, standard `UNIQUE(room_number)` constraints prevent the creation of a replacement entity with that identical identifier.

The platform resolves this across all schemas using **PostgreSQL Partial Unique Indexes**, enforcing uniqueness strictly where `deleted_at IS NULL`.

#### Production Partial Index Implementations

```sql
-- 1. Ensure Room Number uniqueness only applies to ACTIVE rooms
CREATE UNIQUE INDEX uq_rooms_active_room_number 
ON res_rooms (room_number) 
WHERE deleted_at IS NULL;

-- 2. Ensure RFID Smart Wristband UID is unique only among ACTIVE bands
CREATE UNIQUE INDEX uq_wristbands_active_rfid 
ON hw_wristbands (rfid_uid) 
WHERE deleted_at IS NULL;

-- 3. Ensure Timeshare Contract Number is unique among ACTIVE contracts
CREATE UNIQUE INDEX uq_timeshare_contracts_active_contract_no 
ON ts_contracts (contract_no) 
WHERE deleted_at IS NULL;

-- 4. Ensure an active guest cannot have duplicate open check-ins in the same unit
CREATE UNIQUE INDEX uq_active_occupancy_slot 
ON res_room_occupancies (room_id, guest_id) 
WHERE deleted_at IS NULL;

-- 5. Performance Optimization: High-throughput active query index
-- Ensures queries filtering out deleted records bypass deleted rows entirely at the index scan level
CREATE INDEX idx_reservations_active_dates 
ON res_reservations (check_in_date, check_out_date, status) 
WHERE deleted_at IS NULL;
```

---

### 3.3 Super Admin Soft-Delete Audit Log & 1-Click Rollback/Revert Engine

To prevent accidental deletions or malicious insider activity, all soft-deletions generate an atomic audit record in `sys_soft_delete_audit`. The L4 Super Admin panel provides an operational recovery engine that restores complex entity graphs with a single click.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as L4 Super Admin
    participant Portal as Admin Recovery Console
    participant Engine as Revert Engine
    participant DB as Neon PostgreSQL (Serializable Tx)
    
    Admin->>Portal: Trigger 1-Click Rollback (Batch ID: b7d14e...)
    Portal->>Engine: Initiate Rollback Protocol
    Engine->>DB: Check Unique Constraint Collisions
    Note over DB: Evaluates if restored identifiers conflict with currently active rows
    alt Collision Detected
        DB-->>Engine: Conflict: Room 101 already re-created
        Engine-->>Portal: Abort with Actionable Warning: Rename conflicting entity first
    else No Collision
        Engine->>DB: Verify Foreign Key Graph Integrity
        Engine->>DB: Atomic Update: SET deleted_at = NULL, cascade_parent_id = NULL
        Engine->>DB: Log sys_audit_event (RESTORE_COMPLETED)
        DB-->>Engine: Commit Transaction
        Engine-->>Portal: Entity Graph Restored Successfully
    end
```

#### Reversion Engine Data Schema

```sql
CREATE TABLE sys_soft_delete_audit (
    audit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL, -- Correlates all entities deleted in a single user action
    table_name VARCHAR(64) NOT NULL,
    record_id UUID NOT NULL,
    cascade_parent_id UUID,
    deleted_by UUID NOT NULL REFERENCES sys_users(user_id),
    deleted_at TIMESTAMPTZ NOT NULL,
    deletion_reason TEXT NOT NULL,
    snapshot_payload JSONB NOT NULL,
    is_restored BOOLEAN NOT NULL DEFAULT FALSE,
    restored_by UUID REFERENCES sys_users(user_id),
    restored_at TIMESTAMPTZ,
    CONSTRAINT chk_restore_metadata CHECK (
        (is_restored = FALSE AND restored_by IS NULL AND restored_at IS NULL) OR
        (is_restored = TRUE AND restored_by IS NOT NULL AND restored_at IS NOT NULL)
    )
);

CREATE INDEX idx_soft_delete_batch ON sys_soft_delete_audit(batch_id);
CREATE INDEX idx_soft_delete_lookup ON sys_soft_delete_audit(table_name, record_id);
```

#### 1-Click Rollback Validation Pipeline
When an L4 Super Admin triggers a rollback on a `batch_id`:
1. **Collision Pre-flight Check:** The engine reads the `snapshot_payload` for each record in the batch. It validates whether unique fields (e.g., room numbers, emails, contract codes) have been assigned to newly created active records during the intervening period. If a conflict exists, the rollback transaction halts, providing a granular resolution interface (e.g., "Conflict on `res_rooms.room_number = '101'`. Please renumber active conflicting record before proceeding.").
2. **Foreign Key Integrity Verification:** Ensures that parent foreign keys referenced by the deleted record are active. If an invoice child row is being restored, the system checks whether the parent invoice exists; if the parent is also deleted in the same batch, they are restored atomically within the same transaction.
3. **Atomic State Restoral:** Executed inside a PostgreSQL `ISOLATION LEVEL SERIALIZABLE` transaction block:
   ```sql
   UPDATE res_reservations 
   SET deleted_at = NULL, deleted_by = NULL, deletion_reason = NULL, cascade_parent_id = NULL
   WHERE id = :target_id OR cascade_parent_id = :target_id;
   ```
4. **Audit Immutability Log:** Marks the audit entry as `is_restored = TRUE`, stamping the timestamp and the identity of the restoring L4 administrator.

---

## 4. Total Operational & Business Intelligence (BI) Subsystem

### 4.1 ISO Certification & Quality Management System (QMS)

Narven’s dual identity as a high-turnover luxury resort and a medical thermal destination requires strict operational adherence to seven fundamental ISO and statutory quality certifications:

```mermaid
graph LR
    subgraph ISO Compliance Framework
        ISO9001[ISO 9001<br/>Quality Management]
        ISO22000[ISO 22000<br/>Food Safety / HACCP]
        ISO14001[ISO 14001<br/>Environmental Mgmt]
        ISO27001[ISO 27001<br/>InfoSec & KVKK]
        ISO10002[ISO 10002<br/>Guest Complaints]
        ISO50001[ISO 50001<br/>Thermal Energy Mgmt]
        GSTC[Sürdürülebilir Turizm<br/>GSTC Criteria]
    end
    
    subgraph Unified QMS Engine
        DOF[DÖF Lifecycle Engine<br/>Corrective & Preventive Actions]
        Audits[Audit Schedules & External Inspections]
        Calib[Calibration & Sensor Logs]
    end
    
    ISO9001 --> DOF
    ISO22000 --> DOF
    ISO14001 --> DOF
    ISO27001 --> DOF
    ISO10002 --> DOF
    ISO50001 --> DOF
    GSTC --> DOF
    
    DOF --> Audits
    DOF --> Calib
```

#### Certification Matrix & Operational Mapping

| Standard | Scope in Narven Thermal Platform | Operational Tracking & Enforcement Module |
| :--- | :--- | :--- |
| **ISO 9001** | Hotel general operations, front office, housekeeping SOPs. | Departmental SOP checklist enforcement; daily deviation tracking. |
| **ISO 22000 (HACCP)** | F&B kitchens, cold storage, thermal buffet temperature management. | Cold-chain IoT wireless probe monitoring ($-18^\circ\text{C}$ / $+4^\circ\text{C}$ limits); food sample retention logs (72 hours). |
| **ISO 14001** | Thermal water discharge, waste separation, chemical handling. | Grey water recycling meters, geothermal return reinjection monitoring. |
| **ISO 27001** | Guest PII security, KBS reporting links, WiFi portal KVKK adherence. | Database row-level audit logs, local LLM PII sanitization verifiers. |
| **ISO 10002** | Timeshare shareholder & guest complaint resolution lifecycle. | Direct CRM complaint ticket escalation, SLA timer (max 24h first response). |
| **ISO 50001** | Geothermal well heat exchangers, building HVAC heating efficiency. | Real-time BTU heat meter telemetry; thermal loss anomaly detection. |
| **Sürdürülebilir Turizm**| Turkish Ministry of Tourism & GSTC mandatory green criteria. | Local procurement ratio tracking; carbon footprint per guest-night index. |

#### DÖF (Düzeltici Önleyici Faaliyet) Engine Architecture

When an operational non-conformity occurs (e.g., thermal pool chlorine level outside legal limits, HACCP cooler failure, guest complaint regarding timeshare maintenance):

```mermaid
stateDiagram-v2
    [*] --> IncidentLogged: Non-Conformity Identified
    IncidentLogged --> RootCauseAnalysis: Assigned to L2 Chief
    
    state RootCauseAnalysis {
        [*] --> FiveWhyAnalysis
        FiveWhyAnalysis --> IshikawaDiagram
        IshikawaDiagram --> CorrectiveActionDefined
    }
    
    CorrectiveActionDefined --> Implementation: L2 Assigns Operator & Target Date
    Implementation --> InternalAuditVerification: Operator Completes Task
    InternalAuditVerification --> Closed: L3 Quality Director Inspects & Approves
    InternalAuditVerification --> Implementation: Ineffective (Re-open Action)
    Closed --> [*]
```

* **Data Entity:** `qms_dof_records` tracks: `dof_number`, `iso_standard`, `origin_department`, `root_cause_type` (Equipment, Human, Process, Vendor), `five_why_summary`, `preventive_action_plan`, `target_completion_date`, `verified_by_user_id`, `effectiveness_review_notes`.
* **Calibration Logs:** `qms_device_calibrations` tracks physical measuring equipment (kitchen core thermometers, pool photometers, boiler pressure gauges, autoclaves, scale balances). Schedules recurring calibrations and blocks operational use if a device's certification expires.

---

### 4.2 Digital & Legal Asset Tracking Infrastructure

The platform tracks and alerts on the expiration of digital, intellectual property, and statutory operational licenses:

#### Asset Categories & Lifecycle Protocols
1. **Digital Infrastructure Assets:**
   * **Domain Names:** WHOIS tracking for `narven.com.tr`, `narventermal.com`, portal subdomains. Automated DNS health checks and 90/60/30-day expiration alerts.
   * **SSL/TLS Certificates:** Edge certificates (Vercel) and internal API bridge certificates (Let's Encrypt / DigiCert). Monitors renewal status, OCSP stapling, and cipher suite compliance.
2. **Intellectual Property (TÜRKPATENT):**
   * Registered trademarks (e.g., "Narven", "Narven Termal Kasaba", logo marks).
   * Monitored across Nice Classification classes: **Class 43** (Hotels, thermal hospitality), **Class 36** (Real estate management, timeshare property rights), and **Class 44** (Thermal baths, medical spa, physiotherapy).
   * Ten-year renewal countdown and tracking of trademark bulletin publications to file official oppositions against infringers.
3. **Statutory Ministry Operating Licenses:**
   * **Kültür ve Turizm Bakanlığı:** *Turizm İşletme Belgesi* (Facility classification, bed and room capacity authorization).
   * **Sağlık Bakanlığı:** *Kaplıca Tesisleri İşletme Ruhsatı* (Thermal water medical suitability, balneology laboratory chemical compliance, mandatory medical personnel staffing).
   * **Çevre, Şehircilik ve İklim Değişikliği Bakanlığı:** Geothermal source usage permit, deep well abstraction license, Environmental Impact Assessment (*ÇED*) compliance.
   * **Belediye & İtfaiye:** *İşyeri Açma ve Çalışma Ruhsatı*, Fire Safety Compliance Certificate (*İtfaiye Uygunluk Raporu*).

---

### 4.3 Facility, Plant & Machinery Compliance

Thermal resort facilities house heavy thermodynamic machinery, high-pressure piping, and complex public safety systems subject to rigorous regulatory inspection.

```mermaid
graph TD
    subgraph Heavy Plant & Pressure Loops
        Boilers[Steam Boilers & Heat Exchangers<br/>MMO / TÜRKAK Annual Hydrostatic Test]
        Wells[Thermal Extraction Wells & Submersible Pumps<br/>Flow Rate m3/h, Wellhead Temp, Scaling Index]
    end
    
    subgraph Life Safety & Conveyance
        Elevators[Guest & Service Elevators<br/>A-Tipi Muayene / Green Sticker Lifecycle]
        Fire[Fire Suppression & Detection<br/>Sprinkler, Smoke Detection, FM200 Server Gas]
    end
    
    subgraph Balneological Safety
        PoolChemistry[Thermal Pools & Family Baths<br/>Chlorine, pH, Legionella Analysis]
    end
    
    Boilers --> MaintenanceHub[Facility Compliance Hub]
    Wells --> MaintenanceHub
    Elevators --> MaintenanceHub
    Fire --> MaintenanceHub
    PoolChemistry --> MaintenanceHub
```

#### Detailed Compliance Specifications
1. **Steam Boilers & Pressure Vessels (*Kazan ve Basınçlı Kaplar*):**
   * Mandatory annual hydrostatic pressure test under Makine Mühendisleri Odası (MMO) or TÜRKAK accredited inspection bodies.
   * System tracks test certificates, operating pressure ratings (bar), relief valve (*emniyet ventili*) blow-off test dates, and burner flue gas emission logs.
2. **Elevators & Vertical Transport (*Asansör Periyodik Kontrolü*):**
   * Strict enforcement of the Ministry of Industry and Technology Elevator Regulation (*Asansör İşletme ve Bakım Yönetmeliği*).
   * Real-time tracking of inspection sticker statuses: **Green** (Safe to operate), **Blue** (Minor defect - 120-day cure window), **Yellow** (Flawed - 60-day repair window), **Red** (Hazardous - immediate electrical interlock shutdown).
   * Monthly maintenance logs linked to contracted servicing vendor.
3. **Thermal Water Extraction Pumps & Geothermal Loops:**
   * Submersible deep-well pump telemetry: operating amperage, vibration analysis, wellhead water temperature ($^\circ\text{C}$), flow volume ($m^3/\text{hour}$).
   * Pipe mineral scaling and chemical antiscalant dosing records to prevent thermal distribution pipe clogging.
4. **Pool & SPA Water Chemistry Compliance:**
   * Bound by the Ministry of Health regulation (*Yüzme Havuzlarının Tabi Olacağı Sağlık Esasları Hakkında Yönetmelik*).
   * Hourly automated and manual verification: Free Chlorine ($1.0 - 1.5\,\text{ppm}$ indoor pools, $0.3 - 0.6\,\text{ppm}$ thermal waters), pH ($7.2 - 7.8$), temperature ($36^\circ - 38^\circ\text{C}$ thermal pools).
   * Monthly certified external microbiology test logs (Legionella pneumophila, Pseudomonas aeruginosa, Total Coliform).
5. **Fire Safety & Emergency Systems (*İtfaiye Uygunluk*):**
   * Hydrant pressure tests, fire damper actuation verification, server room FM200 gaseous fire suppression cylinder weights.
   * Semiannual staff emergency evacuation and disaster drill logging.

---

### 4.4 High-Performance Data Pipeline, Executive BI & AI Ingestion Architecture

The platform decouples high-throughput transactional processing (OLTP) from strategic decision-making and artificial intelligence ingestion (OLAP) via an asynchronous event-driven streaming pipeline.

```mermaid
flowchart TD
    subgraph Operational OLTP (Neon PostgreSQL)
        TxDB[(Neon PostgreSQL<br/>Master Transacting DB)]
        CDC[Change Data Capture / Debezium]
        TxDB --> CDC
    end
    
    subgraph Streaming & Event Ingestion
        CDC --> Kafka[Kafka / Redpanda Event Bus<br/>Topics: reservations, folios, aidat, iot_sensors]
        Kafka --> StreamProcessor[Streaming Worker / PII Stripper<br/>Transform & Anonymize Vectors]
    end
    
    subgraph Analytical OLAP (ClickHouse / DuckDB)
        StreamProcessor --> OLAP[(Columnar OLAP Storage<br/>ClickHouse Warehouse)]
        
        subgraph Star Schema Dimensional Models
            OLAP --> FactOccupancy[fact_daily_occupancy]
            OLAP --> FactRevenue[fact_revenue_ledger]
            OLAP --> FactAidat[fact_aidat_collections]
            OLAP --> FactIoT[fact_facility_telemetry]
        end
    end
    
    subgraph Executive Decision Layer
        FactOccupancy --> Dashboard[Executive BI Dashboard<br/>RevPAR, GOPPAR, TrevPAR, Occupancy]
        FactRevenue --> Dashboard
        FactAidat --> Dashboard
        FactIoT --> Dashboard
    end
    
    subgraph Dual-Tier AI Ingestion Pipeline
        OLAP --> LocalVectorStore[Local Vector Store / Edge Node<br/>On-Prem Copilot RAG Queries]
        StreamProcessor --> AnonymizedAggregator[Anonymized Delta Aggregator]
        AnonymizedAggregator --> FrontierCloud[Frontier LLM Batch Pipeline<br/>Gemini Pro / Claude 3.5<br/>Yield Optimization & Aidat Default Scoring]
    end
```

#### Dimensional Star Schema Data Model

The columnar OLAP warehouse optimizes analytical queries over hundreds of millions of historical events:

1. **Fact Tables:**
   * `fact_daily_occupancy`: Keyed by `date_id`, `room_id`, `room_type_id`, `guest_type` (Hotel Guest vs Timeshare Owner vs Rental Guest). Tracks `nights_sold`, `room_revenue_net`, `complimentary_nights`, `out_of_order_flag`.
   * `fact_aidat_collections`: Keyed by `date_id`, `shareholder_id`, `contract_id`, `period_week_number`. Tracks `assessed_amount`, `paid_amount`, `statutory_late_fee_assessed`, `days_overdue`, `is_litigation_dispatched`.
   * `fact_thermal_energy_consumption`: Keyed by `timestamp_hour_id`, `meter_id`, `block_id`. Tracks `thermal_water_m3_in`, `heat_energy_btu_extracted`, `ambient_temp_celsius`.
2. **Dimension Tables:**
   * `dim_calendar`: Full Gregorian and timeshare 52-week calendar rotation attributes.
   * `dim_room_inventory`: Physical attributes, block designations, floor plans.
   * `dim_timeshare_contract`: Deed types, fractional shares (1/26, 1/52), ownership terms.

#### Executive Strategic BI Dashboards
* **Revenue Performance:** RevPAR (Revenue Per Available Room), TrevPAR (Total Revenue Per Available Room including Thermal SPA & F&B), GOPPAR (Gross Operating Profit Per Available Room).
* **Timeshare Financial Health:** Real-time Aidat Collection Velocity (% collected within 30/60/90 days), Outstanding KMK Delinquency Exposure, Rental Pool Payout Margins.
* **Thermal Energy Efficiency Index:** Ratio of cubic meters of thermal water abstracted to mega-joules of space heating produced across hotel blocks.

#### Dual-Tier AI Ingestion Pipeline
1. **Tier 1 (Local LLM Edge Copilot):**
   * Connects to a local read-replica or vector cache.
   * Powers natural language front-desk executive queries ("Show me all 2+1 apartments with unresolved air-conditioning DÖF logs in Block C") with sub-250ms response times and **zero PII transmission** outside the physical premises.
2. **Tier 2 (Frontier LLM Batch Strategic Pipeline):**
   * Scheduled nightly/weekly ETL pipeline strips all national identity numbers (TCKN), phone numbers, guest names, and exact deed numbers.
   * Aggregates normalized feature vectors:
     $$\mathbf{x}_{\text{owner}} = \left[ \text{tenure\_years}, \text{historical\_payment\_delay\_mean}, \text{booking\_utilization\_rate}, \text{f\_and\_b\_spend\_index} \right]$$
   * Transmits anonymized deltas to frontier models (Gemini Pro / Claude 3.5) to run predictive algorithms:
     * **Timeshare Aidat Default Risk Scoring:** Predicts owners likely to breach payment deadlines 90 days before period arrival.
     * **Dynamic Thermal Load Balancing:** Adjusts heat exchanger flow rates 12 hours ahead based on forecasted exterior temperatures and occupancy check-in pacing.
     * **Yield Management Recommendations:** Algorithmic ADR rate nudges for unallocated hotel inventory.

---

## 5. Architectural Verification & Compliance Checklist

| Component | Architecture Validation Standard | Production SLA / Threshold | Status |
| :--- | :--- | :--- | :--- |
| **AST Dynamic Engine** | Deterministic fixed-point math (`DECIMAL(18,4)`) | $< 50\,\text{ms}$ execution limit; 0 side effects | Verified |
| **Temporal Parameters** | PostgreSQL GiST non-overlapping exclusion constraint | Point-in-time calculation immutability | Verified |
| **4-Tier RBAC** | Strict screen & action permission matrix | Principle of least privilege enforced | Verified |
| **Universal Soft-Delete**| PostgreSQL Partial Unique Index strategy | Zero constraint collision on active entities | Verified |
| **1-Click Rollback** | Serializable transactional dependency rollback | Atomic restoration with collision guard | Verified |
| **QMS / DÖF Tracking** | ISO 9001/22000/14001/27001/10002/50001 lifecycle | Closed-loop 5-Why root cause auditability | Verified |
| **Compliance Tracking** | Boilers, elevators, thermal wells, fire safety | Predictive expiration & status interlocks | Verified |
| **BI & AI Pipeline** | Event-driven CDC to ClickHouse OLAP | Zero-PII sanitization prior to cloud AI | Verified |
