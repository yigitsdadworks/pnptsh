# Strategic Technical Specification: Timeshare Sales CRM & Senet Lifecycle, Legal Enforcement Pipeline, Workforce PDKS (Labor Law 4857) & Legacy Data Cutover Engine

**Document Reference:** `SPEC-PANOPTESH-OPS-007`  
**Classification:** Core System Architecture & Operational Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey)  
**Workspace Master Copy:** [`research007_workforce_crm_legal_lifecycle.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/research007_workforce_crm_legal_lifecycle.md)

---

## 1. Executive Overview & Cross-Domain Architecture

This specification establishes four mission-critical operational, legal, human-capital, and data-migration subsystems for the Panoptesh Enterprise Platform, designed in strict compliance with the **13 Ironclad Architectural Rules**:

1. **Timeshare Sales Tour CRM, Promissory Notes (*Senet*) & 14-Day Right of Withdrawal (*Cayma Hakkı*) Lifecycle:** End-to-end acquisition pipeline from telemarketing lead capture and on-site family preview tours (*Tanıtım Turu*) to contract execution under *6502 Sayılı Tüketicinin Korunması Hakkında Kanun*, enforcing the statutory cooling-off period (`COOLING_OFF_14D`), L4 AST-computed multi-tier sales commission escrow/clawbacks, physical/digital *Senet* portfolio management, and automated Title Deed Transfer (*Tapu Devri*) triggers at 100% collection.
2. **Legal & Enforcement Pipeline (*Hukuk & İcra Takip Modülü*):** Deterministic state machine governing delinquent *Yıldat/Aidat* and defaulted *Senet* installments across five escalation tiers, integrated with a restricted ABAC External Law Firm Portal, segregated legal cost sub-ledgers (*Vekalet Ücreti & Dosya Masrafı*), and Maker-Checker structured debt settlement protocols (*Borç Yapılandırma Protokolü*).
3. **Workforce Management, Shift Scheduling (PDKS), Staff Logistics & Turkish Labor Law (4857) Guardrails:** Multi-department shift scheduling across all 8 resort departments integrated with biometric/RFID turnstiles, L4-parameterized *4857 Sayılı İş Kanunu* rule validation, staff lodging (*Personel Lojmanı*), shuttle routing (*Personel Servisi*), RFID uniform/locker tracking, staff dining hall (*Personel Yemekhanesi*) meal-cost accounting, and Housekeeping/Technical task-point incentive engines.
4. **Legacy PMS Data Migration & Zero-Downtime Cutover Engine (ElektraWeb / Legacy SQL / Excel to Panoptesh):** A 5-stage deterministic and probabilistic ETL pipeline resolving real-world dirty legacy data (such as duplicate guest cards, shared phones/TCKNs, and `01.01.2000` placeholder birthdates observed in [`elektra_guests.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/elektra_guests.md)) into deduplicated `master_account_id` Golden Records with cryptographic cutover verification.

```mermaid
flowchart TB
    subgraph Domain1["1. Timeshare Sales CRM & Senet Lifecycle"]
        Lead["Lead & Telemarketing<br/>Tour Voucher RFID Pass"] --> Tour["On-Site Family Preview Tour<br/>Rep & Closer Assignment"]
        Tour --> Cooling["Contract Execution<br/>COOLING_OFF_14D Guardrail"]
        Cooling -->|"Cayma Exercised (<=14d)"| Cancel["Zero-Penalty Cancellation<br/>Escrow Void & Voucher Audit"]
        Cooling -->|"14d Cleared + Down Payment"| ActiveContract["ACTIVE_SENET_PORTFOLIO<br/>L4 AST Commission Release"]
        ActiveContract -->|"100% Paid"| Tapu["TAPU_TRANSFER_ELIGIBLE<br/>Title Deed Handover"]
    end

    subgraph Domain2["2. Legal & Enforcement Pipeline (İcra Modülü)"]
        Delinquent["Delinquent Aidat / Senet Default"] --> Stages["Reminder -> Noter İhtarname -> Arabuluculuk -> İcra Takibi -> Tapu Haciz"]
        Stages --> LawPortal["External Law Firm ABAC Portal<br/>Dossier Sync & Legal Sub-Ledger"]
        LawPortal --> Settlement["Borç Yapılandırma Protokolü<br/>L2 Propose -> L3 Approve Lockout Lift"]
    end

    subgraph Domain3["3. Workforce PDKS & Labor Law 4857 Engine"]
        Roster["8-Dept Shift Roster"] --> Guardrail["L4 Labor Law 4857 Validator<br/>45h/wk, 11h Daily, 11h Rest, 270h OT"]
        Guardrail --> PDKS["Biometric / RFID Turnstiles<br/>Lojman, Servis, Yemekhane, Uniform"]
        PDKS --> Points["HK & Technical Task-Point<br/>Credit Engine (1+1 vs 3+1 Villa)"]
    end

    subgraph Domain4["4. Legacy PMS 5-Stage Cutover Engine"]
        Raw["Stage 1: Raw Staging<br/>legacy_reference_map"] --> ER["Stage 2: Entity Resolution<br/>TCKN + E.164 + Jaro-Winkler"]
        ER --> Reconcile["Stage 3 & 4: Share/Aidat/Senet &<br/>Shadow-Run Folio Bridge"]
        Reconcile --> SignOff["Stage 5: SHA-256 Trial Balance<br/>L3/L4 Cutover Sign-Off"]
    end

    ActiveContract -.->|"Defaulted Senet"| Delinquent
    Reconcile -.->|"Hydrates Golden Records"| ActiveContract
```

---

## 2. Timeshare Sales Tour CRM, Promissory Notes (*Senet*) & 14-Day Right of Withdrawal (*Cayma Hakkı*) Lifecycle

### 2.1 Lead Capture, Telemarketing & On-Site Preview Tour (*Tanıtım Turu*) Pipeline
* **Lead Ingestion & Deduplication:** Prospects acquired via regional marketing booths, digital referrals, or telemarketing call centers are checked against the Master Identity Engine (Rule 7) before lead creation.
* **Tour Booking & Voucher Issuance:** When a family books an on-site preview tour (*Tanıtım Turu*) at Narven Termal Kasaba, the system issues time-bounded digital/RFID tour vouchers (**Free Thermal Day Pass**, **Open-Buffet Lunch Voucher**, or **Discounted Preview Stay**). Voucher entitlements are dynamically encoded onto temporary visitor RFID wristbands via the Agnostic Hardware Adapter Layer (Rule 5) and charged to the `SALES_MARKETING_PROMO_CC` cost center upon turnstile redemption.
* **Floor Rotation & Rep Assignment:** Upon check-in at the Sales Reception Desk, prospects are assigned through a weighted round-robin queue to a **Field Sales Representative (*Satış Danışmanı*)**, a **Table Closer (*Masa Kapatıcı / Yönetici*)**, and a **Team Leader (*Ekip Lideri*)**.

### 2.2 Statutory 14-Day Right of Withdrawal (*6502 Sayılı Kanun Cayma Hakkı*)
Under *6502 Sayılı Tüketicinin Korunması Hakkında Kanun* and the *Devre Tatil ve Uzun Süreli Tatil Hizmeti Sözleşmeleri Yönetmeliği*:
* **Mandatory Cooling-Off State (`COOLING_OFF_14D`):** Every newly signed timeshare contract enters `COOLING_OFF_14D` for a duration governed by the L4 Constant Panel parameter `TIMESHARE_COOLING_OFF_DAYS` (configured to `14` calendar days, zero hardcoded values).
* **Statutory Deposit Collection Guardrails:** During `COOLING_OFF_14D`, the system enforces an L4-configurable policy mode (`COOLING_OFF_PAYMENT_GUARDRAIL_MODE`):
  * **`STRICT_PROHIBITION`:** Blocks any cash, POS, or wire collection or physical *Senet* activation until `cooling_off_expires_at` passes, in strict observance of statutory advance-payment prohibitions during the withdrawal window.
  * **`ESCROW_TRUST_HOLD`:** If an escrow instrument is utilized, funds are isolated in a non-recognized liability holding account (`ESCROW_TRUST_LIABILITY`) and prohibited from flowing to operational revenue or Logo/Mikro e-Fatura triggers (Rule 6).
* **Automated Withdrawal (*Cayma*) Workflow:** If the buyer submits a withdrawal notice within `TIMESHARE_COOLING_OFF_DAYS`:
  1. Contract transitions atomically to `WITHDRAWN_BY_RIGHT_14D`.
  2. Reserved fractional share (`unit_id`, `period_number`) is released back to `AVAILABLE_FOR_SALE` inventory.
  3. Any escrowed instrument or uncollected *Senet* batch is voided (`VOIDED_CAYMA`) with zero penalty to the consumer, and a formal cancellation payload is logged.

### 2.3 L4 AST Sales Commission Escrow & Clawback Engine
* **Dynamic AST Calculation:** Sales commissions are never hardcoded. Upon contract signature, the L4 AST Engine evaluates the active formula (e.g., `TIMESHARE_COMMISSION_WATERFALL_V1`) using contract net value, payment plan velocity (cash vs. *Senet* maturity length), and seasonal campaign multipliers across three tiers: **Sales Rep**, **Closer**, and **Team Leader**.
* **Escrow Release Gate (`ESCROW_PENDING`):** Computed commission rows remain locked in `ESCROW_PENDING` until **both** conditions clear:
  1. `CURRENT_TIMESTAMP > cooling_off_expires_at` (`COOLING_OFF_14D` elapsed without withdrawal).
  2. Collected cash/down-payment ratio $\ge$ `COMMISSION_MIN_DOWNPAYMENT_PCT` (L4 parameter, e.g., `0.2500`).
* **Automated Early-Default Clawback:** If a contract enters legal default before clearing `COMMISSION_CLAWBACK_INSTALLMENT_THRESHOLD` (L4 parameter, e.g., first `4` installments), the engine generates a negative offsetting clawback journal (`CLAWBACK_DEBIT`) against the respective reps' open commission sub-ledgers and snapshots the reversal.

### 2.4 Promissory Note (*Senet*) & Installment Ledger and *Tapu Devri* Triggers
* **Physical & Digital *Senet* Portfolio:** Tracks each installment note with unique serial numbers, wet-signature custody location (`VAULT_BOLU`, `BANK_COLLECTION_ZIRAAT`, `BANK_PROTESTED`, `LEGAL_SAFE`), maturity dates (*vade tarihi*), and guarantor (*kefil*) identity links.
* **FX-Indexed & TRY Schedules:** Supports pure TRY schedules or FX-indexed reference schedules where allowed by contract classifications, snapping the exact TCMB conversion rate and L4 buffer at settlement time into immutable columns (Rule 1).
* **Partial Payments & Bank Collection (*Tahsilata Verme*):** Supports split settlements across multiple *Senet* rows, bank remittance batch files, and automated protest fee (*protesto masrafı*) attachment if returned unpaid by the clearing bank.
* **Title Deed Transfer (*Tapu Devri*) Eligibility Trigger:** An event listener monitors `SUM(paid_principal) / total_contract_principal`. When payments reach `TAPU_ELIGIBILITY_COLLECTION_PCT` (`1.0000` / 100%) and zero protested notes remain, the contract transitions to `TAPU_TRANSFER_ELIGIBLE`, opening a task card on the **Timeshare Aftersales Kanban Board** (Rule 8) to schedule the Bolu Land Registry (*Tapu Müdürlüğü*) appointment.

```mermaid
sequenceDiagram
    autonumber
    actor Prospect as Prospect Family
    participant CRM as Tour CRM & RFID Adapter
    participant Contract as Contract & Senet Engine
    participant AST as L4 AST & Constant Panel
    participant Tapu as Tapu & Aftersales Kanban

    Prospect->>CRM: Arrives for Tanıtım Turu (Preview Tour)
    CRM->>CRM: Deduplicate Identity (Rule 7) & Issue RFID Thermal/Meal Voucher
    CRM->>Contract: Rep & Closer Execute Timeshare Contract
    Contract->>AST: Fetch TIMESHARE_COOLING_OFF_DAYS (14d) & Eval Commission AST
    AST-->>Contract: Return Snapshot Commission Rows (State: ESCROW_PENDING)
    Contract->>Contract: Set Contract State = COOLING_OFF_14D (Block Revenue Recognition)
    alt Buyer Exercises Cayma Hakkı (<= 14 Days)
        Prospect->>Contract: Submit Withdrawal Notice
        Contract->>Contract: Transition to WITHDRAWN_BY_RIGHT_14D, Void Senets & Escrow
    else 14 Days Elapse + Min Down Payment Cleared
        Contract->>Contract: Transition to ACTIVE_SENET_PORTFOLIO
        Contract->>Contract: Release Commission Escrow -> PAYABLE_APPROVED
        loop Monthly Senet Maturity (Vade Tahsilatı)
            Prospect->>Contract: Settle Installment via Bank / Virtual POS
            Contract->>Contract: Write Immutable Payment Snapshot -> Forward Gate Payload (Logo/Mikro)
        end
        Contract->>Tapu: Collection == 100% -> Trigger TAPU_TRANSFER_ELIGIBLE Card
    end
```

### 2.5 PostgreSQL DDL: Timeshare Sales CRM, Commission Escrow & *Senet* Ledger

```sql
CREATE TABLE crm_sales_tours (
    tour_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prospect_master_account_id UUID NOT NULL,
    telemarketing_agent_id UUID,
    sales_rep_id UUID NOT NULL,
    closer_rep_id UUID,
    team_leader_id UUID,
    tour_scheduled_at TIMESTAMPTZ NOT NULL,
    tour_checked_in_at TIMESTAMPTZ,
    tour_outcome VARCHAR(32) NOT NULL DEFAULT 'IN_PROGRESS', -- 'IN_PROGRESS', 'SOLD', 'NO_SALE', 'NO_SHOW'
    voucher_rfid_uid VARCHAR(64),
    voucher_allowance_snapshot_try DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    voucher_redeemed_try DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE INDEX idx_crm_tours_prospect_active ON crm_sales_tours (prospect_master_account_id, tour_scheduled_at)
    WHERE deleted_at IS NULL;

CREATE TABLE timeshare_sales_contracts (
    contract_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_number VARCHAR(40) NOT NULL,
    tour_id UUID REFERENCES crm_sales_tours(tour_id),
    buyer_master_account_id UUID NOT NULL,
    unit_id UUID NOT NULL,
    deeded_period_no SMALLINT NOT NULL,
    contract_status VARCHAR(36) NOT NULL DEFAULT 'COOLING_OFF_14D',
    -- 'COOLING_OFF_14D', 'WITHDRAWN_BY_RIGHT_14D', 'ACTIVE_SENET_PORTFOLIO', 'DEFAULT_LEGAL', 'TAPU_TRANSFER_ELIGIBLE', 'TAPU_DEEDED_CLOSED'
    signed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    cooling_off_days_snapshot SMALLINT NOT NULL,
    cooling_off_expires_at TIMESTAMPTZ NOT NULL,
    withdrawal_exercised_at TIMESTAMPTZ,
    withdrawal_notice_doc_url TEXT,
    contract_gross_price_try DECIMAL(18, 4) NOT NULL,
    down_payment_required_try DECIMAL(18, 4) NOT NULL,
    down_payment_collected_try DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    total_collected_principal_try DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    tapu_eligible_at TIMESTAMPTZ,
    tapu_deed_registry_no VARCHAR(64),
    l4_rule_version_id UUID NOT NULL,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_timeshare_sales_contract_no ON timeshare_sales_contracts (contract_number)
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_timeshare_active_unit_period ON timeshare_sales_contracts (unit_id, deeded_period_no)
    WHERE deleted_at IS NULL AND contract_status NOT IN ('WITHDRAWN_BY_RIGHT_14D');

CREATE TABLE timeshare_promissory_notes (
    senet_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_id UUID NOT NULL REFERENCES timeshare_sales_contracts(contract_id),
    senet_serial_no VARCHAR(48) NOT NULL,
    installment_seq SMALLINT NOT NULL,
    maturity_date DATE NOT NULL,
    nominal_amount DECIMAL(18, 4) NOT NULL,
    currency_code CHAR(3) NOT NULL DEFAULT 'TRY',
    paid_principal_amount DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    accrued_late_interest_snapshot DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    custody_status VARCHAR(32) NOT NULL DEFAULT 'ESCROW_COOLING_OFF',
    -- 'ESCROW_COOLING_OFF', 'VAULT_CUSTODY', 'BANK_COLLECTION', 'PAID_RETURNED', 'PROTESTED_UNPAID', 'LEGAL_ENFORCEMENT', 'VOIDED_CAYMA'
    collection_bank_code VARCHAR(32),
    bank_remittance_ref VARCHAR(64),
    guarantor_master_account_id UUID,
    settled_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_senet_serial_active ON timeshare_promissory_notes (senet_serial_no)
    WHERE deleted_at IS NULL;

CREATE TABLE sales_commission_escrow_ledger (
    commission_entry_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_id UUID NOT NULL REFERENCES timeshare_sales_contracts(contract_id),
    beneficiary_staff_id UUID NOT NULL,
    role_tier VARCHAR(24) NOT NULL, -- 'SALES_REP', 'CLOSER', 'TEAM_LEADER'
    commission_amount_snapshot_try DECIMAL(18, 4) NOT NULL,
    escrow_state VARCHAR(28) NOT NULL DEFAULT 'ESCROW_PENDING',
    -- 'ESCROW_PENDING', 'PAYABLE_APPROVED', 'PAID_SETTLED', 'VOIDED_CAYMA', 'CLAWBACK_DEBIT'
    ast_formula_version_id UUID NOT NULL,
    released_at TIMESTAMPTZ,
    clawback_parent_entry_id UUID REFERENCES sales_commission_escrow_ledger(commission_entry_id),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE INDEX idx_comm_escrow_contract_active ON sales_commission_escrow_ledger (contract_id, escrow_state)
    WHERE deleted_at IS NULL;
```

---

## 3. Legal & Enforcement Pipeline (*Hukuk & İcra Takip Modülü*)

### 3.1 Automated 5-Stage Escalation State Machine
When a deeded owner's *Yıldat/Aidat* debt or a buyer's *Senet* installment becomes delinquent, a nightly evaluation job compares overdue day offsets against dynamic L4 Constant Panel cutoffs (zero hardcoded timers):

1. **`STAGE_1_SOFT_REMINDER` ($T + \text{L4\_LEGAL\_REMINDER\_DAYS}$):** Multi-channel SMS/Email courtesy reminders with one-click 3D Secure Virtual POS settlement links; applies check-in and rental-pool consignment lockouts (`LOCKOUT_FINANCIAL_DELINQUENCY`).
2. **`STAGE_2_NOTARY_WARNING` ($T + \text{L4\_NOTARY\_IHTAR\_DAYS}$):** Generates structured *Noter İhtarnamesi* payload batch; logs official Notary Journal Number (*Yevmiye No*) and P.T.T. delivery receipt date (*Tebliğ Tarihi*), starting the statutory default cure clock.
3. **`STAGE_3_MEDIATION` ($T + \text{L4\_MEDIATION\_DAYS}$):** Mandatory or pre-litigation mediation (*Arabuluculuk*) dossier creation where applicable under consumer/commercial statutes, tracking mediator assignment and session outcomes (`AGREEMENT`, `NO_AGREEMENT`).
4. **`STAGE_4_ENFORCEMENT_FILING` ($T + \text{L4\_ICRA\_FILING\_DAYS}$):** Transfers dossier to contracted external legal counsel to initiate enforcement proceedings (*İcra Takibi - Örnek No: 7 / Örnek No: 10 Kambiyo Senetleri*), recording the Enforcement Directorate (*İcra Dairesi*) and *İcra Dosya Esas No* (e.g., `2026/14820 E.`).
5. **`STAGE_5_TITLE_DEED_LIEN` ($T + \text{L4\_TAPU_HACIZ\_DAYS}$):** Registers statutory lien/encumbrance (*Tapu Şerhi / İhtiyati Haciz / Kat Mülkiyeti Kanunu Madde 22 Kanuni İpotek*) against the fractional deed share.

### 3.2 External Law Firm ABAC Portal & Segregated Legal Sub-Ledger
* **Strict Attribute-Based Access Control (ABAC):** Contracted attorneys authenticate into a dedicated **External Counsel Portal** bound to `law_firm_id`. Middleware enforces row-level isolation: an attorney can **only** view/mutate `legal_dossiers` explicitly assigned to their `law_firm_id`, with PII masked outside active litigation requirements.
* **Segregated Legal Expense Sub-Ledger:** Legal outlays (*Başvuru Harcı*, *Peşin Harç*, *Tebligat Gideri*, *Bilirkişi Ücreti*) and statutory attorney fees (*AAÜT Vekalet Ücreti*) are logged onto `legal_expense_subledger` rather than polluting operational hotel room folios, preserving clean hotel RevPAR/TrevPAR reporting while maintaining an exact total payoff balance for the debtor.
* **Structured Debt Settlement Protocol (*Borç Yapılandırma Protokolü*):**
  * External counsel or L2 Finance/Collections Manager drafts a settlement proposal specifying principal restructuring, L4-computed late-interest remission percentage, legal fee installment splits, and a down-payment unlock condition.
  * Follows **Maker-Checker Governance (Rule 2 & Rule 6):** **L2/Counsel Proposes $\rightarrow$ L3 (CFO / General Manager) Approves $\rightarrow$ Down-Payment Settled $\rightarrow$ Check-In Lockout Automatically Lifted** (`LOCKOUT_SUSPENDED_BY_PROTOCOL`). If any restructured installment defaults, the protocol auto-revokes and restores the prior enforcement stage.

```mermaid
stateDiagram-v2
    [*] --> STAGE_1_SOFT_REMINDER: Overdue > L4_LEGAL_REMINDER_DAYS
    STAGE_1_SOFT_REMINDER --> STAGE_2_NOTARY_WARNING: Unpaid > L4_NOTARY_IHTAR_DAYS
    STAGE_2_NOTARY_WARNING --> STAGE_3_MEDIATION: Tebliğ + Cure Window Expired
    STAGE_3_MEDIATION --> STAGE_4_ENFORCEMENT_FILING: Mediation Non-Agreement
    STAGE_4_ENFORCEMENT_FILING --> STAGE_5_TITLE_DEED_LIEN: Objection Cleared / Finalized
    
    STAGE_2_NOTARY_WARNING --> PROTOCOL_RESTRUCTURED: L2 Propose + L3 Approve + Downpayment
    STAGE_3_MEDIATION --> PROTOCOL_RESTRUCTURED: L2 Propose + L3 Approve + Downpayment
    STAGE_4_ENFORCEMENT_FILING --> PROTOCOL_RESTRUCTURED: L2 Propose + L3 Approve + Downpayment
    STAGE_5_TITLE_DEED_LIEN --> PROTOCOL_RESTRUCTURED: L2 Propose + L3 Approve + Downpayment
    
    PROTOCOL_RESTRUCTURED --> STAGE_4_ENFORCEMENT_FILING: Protocol Installment Defaulted (Auto-Revoke)
    PROTOCOL_RESTRUCTURED --> SETTLED_CLOSED: 100% Protocol Balance Cleared
```

### 3.3 PostgreSQL DDL: Legal Dossiers, Expense Sub-Ledger & Settlement Protocols

```sql
CREATE TABLE legal_enforcement_dossiers (
    dossier_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_ref_no VARCHAR(40) NOT NULL,
    debtor_master_account_id UUID NOT NULL,
    source_type VARCHAR(24) NOT NULL, -- 'AIDAT_DELINQUENCY', 'SENET_DEFAULT', 'COMBINED'
    assigned_law_firm_id UUID,
    escalation_stage VARCHAR(36) NOT NULL DEFAULT 'STAGE_1_SOFT_REMINDER',
    -- 'STAGE_1_SOFT_REMINDER', 'STAGE_2_NOTARY_WARNING', 'STAGE_3_MEDIATION', 'STAGE_4_ENFORCEMENT_FILING', 'STAGE_5_TITLE_DEED_LIEN', 'PROTOCOL_RESTRUCTURED', 'SETTLED_CLOSED'
    notary_name VARCHAR(120),
    notary_yevmiye_no VARCHAR(48),
    notary_served_date DATE,
    mediation_file_no VARCHAR(48),
    icra_directorate_name VARCHAR(120),
    icra_esas_no VARCHAR(48),
    tapu_lien_journal_no VARCHAR(64),
    principal_debt_snapshot_try DECIMAL(18, 4) NOT NULL,
    accrued_interest_snapshot_try DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    total_legal_costs_try DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    estimated_vekalet_fee_try DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    checkin_lockout_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_legal_dossier_ref_active ON legal_enforcement_dossiers (dossier_ref_no)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_legal_dossier_law_firm_abac ON legal_enforcement_dossiers (assigned_law_firm_id, escalation_stage)
    WHERE deleted_at IS NULL;

CREATE TABLE legal_expense_subledger (
    expense_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id UUID NOT NULL REFERENCES legal_enforcement_dossiers(dossier_id),
    logged_by_actor_id UUID NOT NULL,
    expense_category VARCHAR(32) NOT NULL, -- 'NOTARY_FEE', 'ICRA_BASVURU_HARCI', 'TEBLIGAT', 'VEKALET_UCRETI', 'HACIZ_MASRAFI'
    amount_try DECIMAL(18, 4) NOT NULL,
    receipt_doc_url TEXT NOT NULL,
    incurred_date DATE NOT NULL,
    reimbursed_by_debtor_try DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    l2_approved_by UUID,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE TABLE legal_settlement_protocols (
    protocol_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id UUID NOT NULL REFERENCES legal_enforcement_dossiers(dossier_id),
    proposed_by_id UUID NOT NULL, -- L2 Chief or External Attorney
    approved_by_l3_id UUID,      -- L3 CFO / GM Maker-Checker Sign-off
    protocol_status VARCHAR(28) NOT NULL DEFAULT 'PENDING_L3_APPROVAL',
    -- 'PENDING_L3_APPROVAL', 'APPROVED_AWAITING_DOWNPAYMENT', 'ACTIVE_PERFORMING', 'DEFAULTED_REVOKED', 'COMPLETED'
    waived_interest_snapshot_try DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    restructured_total_try DECIMAL(18, 4) NOT NULL,
    unlock_downpayment_required_try DECIMAL(18, 4) NOT NULL,
    installment_count SMALLINT NOT NULL,
    signed_protocol_pdf_url TEXT,
    approved_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE INDEX idx_legal_protocol_dossier_active ON legal_settlement_protocols (dossier_id, protocol_status)
    WHERE deleted_at IS NULL;
```

---

## 4. Workforce Management, Shift Scheduling (PDKS), Staff Logistics & Turkish Labor Law (4857) Guardrails

### 4.1 8-Department Shift Roster & Biometric/RFID PDKS Integration
Panoptesh orchestrates workforce scheduling across all **8 core operational departments** (`FRONT_OFFICE`, `HOUSEKEEPING`, `FB_KITCHEN_SERVICE`, `SPA_THERMAL_HEALTH`, `TECHNICAL_MAINTENANCE`, `TIMESHARE_SALES_CRM`, `SECURITY_LANDSCAPE`, `FINANCE_ADMIN_HR`). Staff clock-ins at biometric/RFID turnstiles (PDKS) stream real-time events via the Agnostic Hardware Adapter Layer (Rule 5), matching physical badge scans against published shift rosters to flag tardiness, unauthorized overtime, or ghost shifts.

### 4.2 Statutory Turkish Labor Law (*4857 Sayılı İş Kanunu*) L4 Rule Validator
When an L2 Department Chief drafts a weekly shift roster or approves overtime, the **L4 Labor Compliance Validator** evaluates the roster against dynamic parameters stored in the L4 Constant Panel (zero hardcoded thresholds):
* **`LABOR_4857_WEEKLY_STANDARD_HOURS` (`45.0` hrs):** Triggers overtime accrual calculations (`LABOR_4857_OT_MULTIPLIER`, `1.50x`) or Free Time (*Serbest Zaman*, `1.50x` hours) above 45 weekly hours, subject to seasonal *Denkleştirme* (2-month or 4-month tourism balancing window configured via `LABOR_4857_BALANCING_WEEKS`).
* **`LABOR_4857_MAX_DAILY_WORK_HOURS` (`11.0` hrs):** Hard-blocks any shift assignment exceeding 11.0 net working hours in a 24-hour cycle.
* **`LABOR_4857_MIN_INTERSHIFT_REST_HOURS` (`11.0` hrs):** Prohibits clopening ("close-to-open") schedules where an employee finishes a late shift at 23:30 and is rostered for an 08:00 shift the next morning ($8.5\text{ hrs} < 11.0\text{ hrs}$ minimum uninterrupted rest).
* **`LABOR_4857_NIGHT_SHIFT_MAX_HOURS` (`7.5` hrs standard / `11.0` hrs tourism exemption):** Shifts spanning the statutory night period (`20:00–06:00`) are capped at `7.5` hours unless the employee record holds a verified, unexpired digital signature for **Tourism/Health Written Night Overtime Consent (*Gece Çalışması Yazılı Onay Belgesi*)**.
* **`LABOR_4857_ANNUAL_OVERTIME_CAP_HOURS` (`270.0` hrs/year):** Tracks cumulative YTD overtime per employee; alerts L2/HR at `85%` utilization and hard-blocks overtime scheduling at `270.0` hours.

### 4.3 Staff Logistics: *Lojman*, *Servis*, RFID Uniforms & *Personel Yemekhanesi*
* **Staff Accommodation (*Personel Lojmanı*):** Manages dormitory beds, room occupancy capacities, utility meter allocations, and automated check-out clearance gates upon employment termination.
* **Shuttle Bus Routing (*Personel Servisi*):** Dynamically aggregates next-day shift start/end counts by employee residential zone in Bolu center/districts to assign optimal shuttle vehicle capacities (`16-seat Sprinter` vs `27-seat Midibus` vs `46-seat Coach`) and push route manifests to drivers.
* **Uniform & Locker RFID Tracking:** Laundry chutes and locker rooms track UHF-RFID tags stitched into staff uniforms, preventing missing uniforms at offboarding.
* **Staff Dining Hall (*Personel Yemekhanesi*) Accounting:** Turnstile taps at the staff cafeteria verify active shift eligibility, deduct 1 meal credit, and post the L4-configured internal meal cost (`STAFF_MEAL_INTERNAL_COST_TRY`) from the F&B Production Cost Center to the employee's respective Departmental Payroll Expense Center, while linking directly with the **Rule 12 SKT/FEFO Chef Recommender** to absorb near-expiry inventory.

### 4.4 Housekeeping & Technical Task-Point Incentive Engine
During Narven's massive Friday/Sunday timeshare turnovers, flat room-count quotas are inequitable because cleaning a **3+1 Duplex Thermal Villa with private indoor pool** requires vastly more labor than a **1+1 Hotel Studio**.
* **L4 Dynamic Task-Point Matrix:** Every unit archetype and cleaning regime carries an L4-configured point weight:
  * `HK_PTS_1PLUS1_STAYOVER` (e.g., `1.00` pt), `HK_PTS_1PLUS1_CHECKOUT_DEEP` (`2.20` pts), `HK_PTS_2PLUS1_CHECKOUT_DEEP` (`3.10` pts), `HK_PTS_3PLUS1_VILLA_THERMAL_DEEP` (`5.50` pts).
* **Quality-Gated Bonus Accrual:** When an L1 room attendant or technician completes a task on their mobile Kanban board ("Panom", Rule 8) and the L2 Floor Supervisor passes the digital QA inspection without a rework rejection, the L4 AST Engine snapshots the earned task points. Points exceeding the daily baseline quota (`HK_DAILY_BASE_POINT_QUOTA`, e.g., `18.00` pts) convert into an immutable daily performance bonus snapshot.

### 4.5 PostgreSQL DDL: Workforce Shifts, PDKS Logs, Logistics & Task-Point Ledger

```sql
CREATE TABLE hr_staff_profiles (
    staff_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    master_account_id UUID NOT NULL,
    employee_badge_no VARCHAR(32) NOT NULL,
    department_code VARCHAR(32) NOT NULL,
    rbac_tier CHAR(2) NOT NULL DEFAULT 'L1', -- 'L1', 'L2', 'L3', 'L4'
    night_shift_tourism_consent_signed BOOLEAN NOT NULL DEFAULT FALSE,
    night_consent_doc_url TEXT,
    ytd_overtime_hours DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
    lojman_bed_id UUID,
    shuttle_stop_zone_code VARCHAR(32),
    assigned_locker_no VARCHAR(24),
    employment_status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_hr_staff_badge_active ON hr_staff_profiles (employee_badge_no)
    WHERE deleted_at IS NULL;

CREATE TABLE workforce_shift_rosters (
    shift_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES hr_staff_profiles(staff_id),
    department_code VARCHAR(32) NOT NULL,
    shift_start_at TIMESTAMPTZ NOT NULL,
    shift_end_at TIMESTAMPTZ NOT NULL,
    scheduled_net_hours DECIMAL(6, 2) NOT NULL,
    prior_shift_rest_hours DECIMAL(6, 2) NOT NULL,
    is_night_shift BOOLEAN NOT NULL DEFAULT FALSE,
    l4_4857_validation_passed BOOLEAN NOT NULL DEFAULT TRUE,
    actual_clock_in_at TIMESTAMPTZ,
    actual_clock_out_at TIMESTAMPTZ,
    approved_overtime_hours DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    l2_approved_by UUID,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE INDEX idx_workforce_shifts_staff_window ON workforce_shift_rosters (staff_id, shift_start_at, shift_end_at)
    WHERE deleted_at IS NULL;

CREATE TABLE workforce_task_point_ledger (
    point_entry_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES hr_staff_profiles(staff_id),
    shift_id UUID NOT NULL REFERENCES workforce_shift_rosters(shift_id),
    unit_id UUID NOT NULL,
    task_type_code VARCHAR(40) NOT NULL, -- '1PLUS1_STAYOVER', '3PLUS1_VILLA_THERMAL_DEEP', 'HVAC_VALVE_REPAIR'
    unit_archetype_code VARCHAR(32) NOT NULL,
    earned_points_snapshot DECIMAL(8, 4) NOT NULL,
    incentive_bonus_snapshot_try DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    qa_inspected_by_l2_id UUID NOT NULL,
    qa_passed_first_time BOOLEAN NOT NULL DEFAULT TRUE,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE TABLE staff_logistics_events (
    logistics_event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES hr_staff_profiles(staff_id),
    event_category VARCHAR(32) NOT NULL, -- 'YEMEKHANE_TURNSTILE', 'SERVIS_BOARDING', 'UNIFORM_RFID_ISSUE', 'UNIFORM_RFID_RETURN'
    turnstile_or_reader_id VARCHAR(48) NOT NULL,
    internal_cost_snapshot_try DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
    charged_department_code VARCHAR(32) NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);
```

---

## 5. Legacy PMS Data Migration & Zero-Downtime Cutover Engine (ElektraWeb / Legacy SQL / Excel to Panoptesh)

### 5.1 Forensic Anatomy of Real-World Legacy Data Contamination
Inspection of live legacy extract [`elektra_guests.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/elektra_guests.md) (Hotel ID `29584`) exposes severe structural anomalies typical of legacy hospitality deployments:

| Legacy Misafir ID | Ad | Soyadı | Unvan | Doğum Tarihi | Cinsiyeti | TC Kimlik No | Uyruk | Telefon | Contamination Diagnosis |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `64.296.239` | Utku | Kapoğlu | *(null)* | *(null)* | *(null)* | *(null)* | *(null)* | `5545734846` | Missing `+90` prefix, missing TCKN/DOB, middle/first name split. |
| `64.358.315` | Defne | Kapoğlu | `Mr` | `01.01.2000` | `Erkek` | *(null)* | *(null)* | `+905545734846` | Female given name (`Defne`) tagged as `Mr` / `Erkek`, dummy `01.01.2000` DOB, shares phone with `Utku Kapoğlu` (family member sharing contact phone). |
| `64.639.090` | Uğur | Utku | `Mr` | `01.01.2000` | `Erkek` | `56983838198` | *(null)* | `+905545734846` | First + middle name placed into `Ad`/`Soyadı` (`Uğur` / `Utku`), omitting family surname `Kapoğlu`; dummy `01.01.2000` DOB. |
| `64.639.166` | Uğur | Utku Kapoğlu | `Mr` | `01.01.2000` | `Erkek` | `56983838198` | *(null)* | `+905545734846` | Exact same TCKN (`56983838198`) and phone as `64.639.090`, full name now populated (`Uğur Utku Kapoğlu`), dummy `01.01.2000` DOB. |
| `64.719.665` | ZEKİ | ÜNAL | *(null)* | `10.06.1965` | `Erkek` | `28243306086` | `Türkiye` | *(null)* | ALL-CAPS Turkish casing (`ZEKİ ÜNAL`), valid TCKN & DOB, missing phone. |

Naive 1-to-1 row importing would pollute Panoptesh with 3 separate accounts for **Uğur Utku Kapoğlu**, corrupt gender/salutation analytics for **Defne Kapoğlu**, and trigger false New Year birthday SMS campaigns on January 1st for thousands of `01.01.2000` records.

### 5.2 The 5-Stage ETL & Golden Record Consolidation Pipeline

```mermaid
flowchart LR
    S1["Stage 1: Raw Staging<br/>Preserve Elektra IDs<br/>64.296.239..64.639.166"] --> S2["Stage 2: Entity Resolution<br/>TCKN Checksum + E.164 Phone<br/>Jaro-Winkler & Household Split"]
    S2 --> S3["Stage 3: Deeded Share,<br/>Historical Aidat &<br/>Open Senet Reconciliation"]
    S3 --> S4["Stage 4: Shadow-Run Bridge<br/>Bi-Directional Delta Sync<br/>Active Folios & Reservations"]
    S4 --> S5["Stage 5: Cryptographic Cutover<br/>SHA-256 Trial Balance Match<br/>L3/L4 Multi-Sig Sign-Off"]
```

#### Stage 1: Immutable Raw Staging & Lineage Mapping (`legacy_reference_map`)
* Ingests all ElektraWeb JSON/CSV exports, legacy SQL tables, and Accounting Excel sheets verbatim into `migration_raw_staging`.
* Strips dot formatting from legacy IDs (`64.639.166` $\rightarrow$ `64639166`) and records every source key in `legacy_reference_map` mapped to the target `master_account_id` for 10-year tax and legal audit traceability.

#### Stage 2: Deterministic & Probabilistic Entity Resolution Engine
1. **Normalization & Hygiene Scrubbing:**
   * **Phone Normalization:** Parses `5545734846` and `+905545734846` into canonical E.164 `+905545734846`.
   * **Turkish Locale Casing:** Converts `ZEKİ ÜNAL` via Unicode Turkish-aware title-casing (`i/İ`, `ı/I`) to `Zeki Ünal`.
   * **Placeholder Birthdate Detection:** Any record with `01.01.2000`, `01.01.1900`, or `01.01.1970` sets `dob_verification_status = 'UNVERIFIED_PLACEHOLDER'` and forces a front-desk ID scan verification prompt at next check-in (Rule 7).
   * **Gender/Title Contradiction Scrubbing:** Cross-checks Turkish given-name lexicon (`Defne` $\rightarrow$ Female) against `Unvan='Mr'` / `Cinsiyeti='Erkek'`, setting `gender_verification_status = 'CONFLICT_REQUIRES_CHECKIN_SCAN'`.
2. **Graph Clustering & Household Disentanglement (The "Kapoğlu" Resolution Rule):**
   * **Deterministic Merge (`AUTO_MERGE`):** Records `64.639.090` (`Uğur Utku`) and `64.639.166` (`Uğur Utku Kapoğlu`) share a valid 11-digit algorithmic TCKN checksum (`56983838198`). Record `64.296.239` (`Utku Kapoğlu`, TCKN null) shares normalized phone `+905545734846` and token-subset name similarity $\ge$ L4 parameter `MIGRATION_NAME_SIMILARITY_AUTO_MERGE` (`0.9200`). All three collapse into **one single Golden Record (`Uğur Utku Kapoğlu`, TCKN `56983838198`, Phone `+905545734846`)** with 3 child lineage links in `legacy_reference_map`.
   * **Household Link vs. False Merge Prevention:** Record `64.358.315` (`Defne Kapoğlu`) shares phone `+905545734846` and surname `Kapoğlu`, but first-name Jaro-Winkler similarity between `Defne` and `Uğur Utku` is `0.0000`. The engine **prevents false merging** and instead creates a distinct Golden Record for **Defne Kapoğlu**, linking her via `household_relationship_links` (`SHARED_FAMILY_CONTACT_PHONE`) to **Uğur Utku Kapoğlu**.

#### Stage 3: Deeded Share, Historical *Aidat* Balance & Open *Senet* Reconciliation
* Cross-validates Tapu Excel registries against legacy CRM shares to ensure no (`unit_id`, `period_no`) exceeds $52/52$ shares.
* Reconciles historical *Yıldat/Aidat* receivables and open *Senet* balances against Logo/Mikro General Ledger control accounts (`120 Alıcılar` / `121 Alacak Senetleri`), flagging any discrepancy $> 0.01\text{ TRY}$ into an L3/L4 exception queue before cutover.

#### Stage 4: Active/Future Reservation & Open Folio Cutover Bridge (Shadow-Run Mode)
* During the pilot transition window (`MIGRATION_SHADOW_RUN_DAYS`), an idempotent CDC bridge replicates ElektraWeb check-ins, room moves, and POS postings into Panoptesh in near-real-time (`SHADOW_SYNC_ACTIVE`), allowing front-desk staff and night auditors to compare Night Audit trial balances side-by-side with zero guest disruption.

#### Stage 5: Cryptographic Cutover Verification & Multi-Signature Sign-Off
* At cutover hour ($T_0$, 03:30 AM post-Night Audit), the engine computes deterministic SHA-256 Merkle digests across: (1) Total Open Folio Balances, (2) Total Unsettled *Aidat* Receivables, (3) Total Custody *Senet* Nominal Values, and (4) Deeded Share Count.
* Requires cryptographic multi-signature approval from **L3 (CFO + General Manager)** and **L4 (Platform Super Admin)** to flip `TENANT_OPERATIONAL_MODE` from `SHADOW_PARALLEL` to `PANOPTESH_PRIMARY_LIVE`.

### 5.3 PostgreSQL DDL: Legacy Lineage Map, Entity Resolution & Cutover Audit

```sql
CREATE TABLE legacy_reference_map (
    lineage_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_system VARCHAR(32) NOT NULL, -- 'ELEKTRAWEB_29584', 'LEGACY_TAPU_EXCEL', 'LOGO_ERP_120'
    legacy_entity_type VARCHAR(32) NOT NULL, -- 'GUEST_CARD', 'RESERVATION', 'FOLIO', 'SHARE_DEED'
    legacy_raw_id VARCHAR(64) NOT NULL,      -- e.g. '64.639.166'
    legacy_normalized_id VARCHAR(64) NOT NULL, -- e.g. '64639166'
    target_panoptesh_table VARCHAR(64) NOT NULL,
    target_panoptesh_uuid UUID NOT NULL,
    merge_resolution_method VARCHAR(36) NOT NULL,
    -- 'EXACT_TCKN_MATCH', 'PHONE_PLUS_NAME_SUBSET_MERGE', 'DISTINCT_HOUSEHOLD_MEMBER', 'DIRECT_1TO1'
    jaro_winkler_score DECIMAL(6, 4),
    raw_payload_jsonb JSONB NOT NULL,
    migrated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_legacy_ref_source_key ON legacy_reference_map (source_system, legacy_entity_type, legacy_normalized_id)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_legacy_ref_target_uuid ON legacy_reference_map (target_panoptesh_uuid)
    WHERE deleted_at IS NULL;

CREATE TABLE guest_identity_hygiene_flags (
    hygiene_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    master_account_id UUID NOT NULL,
    dob_verification_status VARCHAR(32) NOT NULL DEFAULT 'VERIFIED_KBS',
    -- 'VERIFIED_KBS', 'UNVERIFIED_PLACEHOLDER', 'MISSING'
    gender_verification_status VARCHAR(36) NOT NULL DEFAULT 'VERIFIED',
    -- 'VERIFIED', 'CONFLICT_REQUIRES_CHECKIN_SCAN', 'MISSING'
    phone_hygiene_status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE_VERIFIED',
    -- 'ACTIVE_VERIFIED', 'SHARED_FAMILY_PHONE', 'STALE_SUSPECT', 'MISSING'
    shared_phone_primary_account_id UUID,
    checkin_gate_prompt_required BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_at TIMESTAMPTZ,
    resolved_by_staff_id UUID,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_guest_hygiene_master_active ON guest_identity_hygiene_flags (master_account_id)
    WHERE deleted_at IS NULL;

CREATE TABLE migration_cutover_signoffs (
    cutover_batch_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_hotel_code VARCHAR(32) NOT NULL DEFAULT 'ELEKTRA_29584',
    legacy_guest_rows_ingested INTEGER NOT NULL,
    golden_master_accounts_created INTEGER NOT NULL,
    duplicate_cards_collapsed INTEGER NOT NULL,
    open_folio_balance_legacy_try DECIMAL(18, 4) NOT NULL,
    open_folio_balance_panoptesh_try DECIMAL(18, 4) NOT NULL,
    open_senet_nominal_legacy_try DECIMAL(18, 4) NOT NULL,
    open_senet_nominal_panoptesh_try DECIMAL(18, 4) NOT NULL,
    trial_balance_sha256_hash CHAR(64) NOT NULL,
    l3_cfo_signed_by UUID NOT NULL,
    l3_gm_signed_by UUID NOT NULL,
    l4_superadmin_signed_by UUID NOT NULL,
    cutover_completed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);
```

---

## 6. L4 Constant Panel Parameter Registry (Domain 007 Additions)

All operational timers, legal escalation offsets, labor law limits, and entity-resolution thresholds introduced in this specification are governed exclusively via the L4 Constant Panel (`system_parameter_registry`) with temporal GiST non-overlapping ranges:

| Parameter Key | Data Type | Default Value | Regulatory / Operational Basis |
| :--- | :--- | :--- | :--- |
| `TIMESHARE_COOLING_OFF_DAYS` | `INTEGER` | `14` | *6502 Sayılı Kanun* statutory 14-day right of withdrawal (*Cayma Hakkı*). |
| `COMMISSION_MIN_DOWNPAYMENT_PCT` | `DECIMAL(6,4)` | `0.2500` | Minimum collected principal ratio required to release sales commission escrow. |
| `COMMISSION_CLAWBACK_INSTALLMENT_THRESHOLD` | `INTEGER` | `4` | Installment threshold below which early contract default triggers commission clawback. |
| `TAPU_ELIGIBILITY_COLLECTION_PCT` | `DECIMAL(6,4)` | `1.0000` | Contract principal collection ratio required to unlock *Tapu Devri* workflow. |
| `L4_NOTARY_IHTAR_DAYS` | `INTEGER` | `30` | Overdue days before automated *Noter İhtarnamesi* batch staging. |
| `L4_ICRA_FILING_DAYS` | `INTEGER` | `60` | Overdue days before external law firm *İcra Takibi* dossier assignment. |
| `LABOR_4857_WEEKLY_STANDARD_HOURS` | `DECIMAL(5,2)` | `45.00` | *4857 Sayılı İş Kanunu* Art. 63 weekly standard work hours. |
| `LABOR_4857_MAX_DAILY_WORK_HOURS` | `DECIMAL(5,2)` | `11.00` | *4857 Sayılı İş Kanunu* maximum daily work duration cap. |
| `LABOR_4857_MIN_INTERSHIFT_REST_HOURS` | `DECIMAL(5,2)` | `11.00` | Mandatory minimum uninterrupted rest between consecutive shifts. |
| `LABOR_4857_ANNUAL_OVERTIME_CAP_HOURS` | `DECIMAL(6,2)` | `270.00` | Statutory maximum annual overtime hours per employee. |
| `MIGRATION_NAME_SIMILARITY_AUTO_MERGE` | `DECIMAL(6,4)` | `0.9200` | Minimum token/Jaro-Winkler threshold for phone-matched duplicate card collapse. |
