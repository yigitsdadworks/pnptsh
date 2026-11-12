# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 4A (Part 2 of 2): Complete Canonical Database Schema (`PostgreSQL 16+ DDL`) — Deeded Timeshare (*Devremülk*), `634 KMK` HOA, F&B POS/KDS/WMS, 5D Thermal Spa, Clinic, Recreation, Housekeeping, `CMMS`, Security & Workforce `HR` (`Depts 07–15, 17–20` — `74 Tables across Sections 7–14`)

> **Architectural Scope of Step 4A Part 2 (`74 Canonical Tables in Part 2` + `79 in Part 1` = `153 Total Canonical PostgreSQL 16+ Tables`):**
> * **Sections 7–14 Breakdown:** Section 7 (F&B / POS / KDS), Section 8 (`6 tables: 8.01..8.06`), Section 9 (`10 tables: 9.01..9.10`), Section 10 (Spa / Clinic), Section 11 (`7 tables: 11.01..11.07`), Section 12 (`8 tables: 12.01..12.08`), Section 13 (`11 tables: 13.01..13.11`), and Section 14 (Workforce HR / PUANTAJ). Total in Part 2 = `15 + 22 + 17 + 11 + 9 = 74 Tables` across Domains 5–9.
> * **Domain 5 (`Dept 15`):** Deeded *Devremülk* Period Calendar, OPC Tours, Rep Rotation (*Çark*), `KMK >= 15d` vs. `TKHK` Contracts, 14-Day Cooling-Off (`+ CAYMA_AFTER_UNLOCK`), `TKHK Art. 4(5)` *Nama Yazılı Senet* Vault & `Art. 19` Acceleration, Owner Elections & Stay Allocations, `ClubPoints`, Dual-Mode `634 KMK` HOA (`Art. 20 / 31 / 37`), Assembly Voting, Rental Pool Tri-Party *Aidat Mahsup* & *Tapu* Transfers (`15 Tables`)
> * **Domain 6 (`Depts 09, 10 & 14`):** Multi-Concept Touch POS, Table Reservations, `GMP-3 YN ÖKC` & `e-Adisyon`, Decoupled Course-Paced KDS State, Buffet Pans, Nested Recipe BOM (`14 Allergens`), Butchery Carcass Sub-Cuts, `72h` Witness Samples, Stewarding `OE` Breakage, `WMS` Requisitions, NPV 3-Quote Bids, Purchase Orders, Blind Receiving, `e-İrsaliye Yanıtı`, 3-Way Match, `FEFO` Physical Lots vs. Moving Weighted Average Valuation, and Monthly `AvT` (`22 Tables`)
> * **Domain 7 (`Depts 11, 12 & 13`):** 5D Thermal Spa (`+ GiST Therapist/Equipment/Geothermal Refill Locks`), Service Menu, Local Memberships, *Aile Banyoları* Geothermal Refill Pool, Gender-Transition Turnstile State Machine (`+ Fire Fail-Open Interlock`), Locker/Bathrobe Custody, Basin-Specific Water Logs, FTR Cure Plans, 8-Point `KDVK 13/l` Health Tourism Gate, Kids Club Custody (`+ Court-Order Block`), `< 216m` Minor Waivers, Cabanas & Serialized Equipment Rentals (`17 Tables`)
> * **Domain 8 (`Depts 07, 08 & 19`):** Effort-Credit Housekeeping Dispatch, Mobile *Demirbaş* Audits, Industrial Laundry, Guest Loans, `CMMS` Assets & Work Orders (`Occupancy-Preserving Post-Repair Interlock`), Loop-Specific Legionella Logs, `EPDK` Cost-Reflection Utility Sub-Meters (`TS-09`), Security Incidents, Guard Patrols, Gate ANPR, `Kale Kilit` Master Key Audit, Safe-Deposit Box Custody, Emergency Muster & Infirmary *Revir* (`11 Tables`)
> * **Domain 9 (`Depts 17, 18 & 20`):** Workforce `HR` (`SGK` Gate, Foreign Work Permits, Tourism *Denkleştirme* `4m/6m TİS`, Annual Leave Accruals, `11h/270h` Caps, `MIFARE PDKS`, *Lojman* Clash Guard, `İSG` Certificates, Earning-Code-Only `GROSS | NET_TO_GROSS` Tip/Commission Pools), Gift Cards, and Unified `İYS` Messaging Gateway (`9 Tables`)

---

## 1. Section 8 / Domain 5: Deeded Timeshare (*Devremülk*), `TKHK` Cooling-Off, *Nama Yazılı Senet* & Dual-Mode `634 KMK` HOA (`Dept 15` — `Section 8: 6 Tables: 8.01..8.06 / Domain 5: 15 Tables Total`)

```sql
-- 5.01 Annual Period Calendar (Dönem Takvimi) & Maintenance Weeks (TS-01)
CREATE TABLE ts_period_calendar_master (
    calendar_period_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    block_id                UUID NOT NULL REFERENCES campus_building_block(block_id),
    calendar_year           SMALLINT NOT NULL,
    annual_period_no        SMALLINT NOT NULL CHECK (annual_period_no BETWEEN 1 AND 53),
    period_start_date       DATE NOT NULL,
    period_end_date         DATE NOT NULL,
    period_nights           SMALLINT NOT NULL,
    season_band             VARCHAR(16) NOT NULL CHECK (season_band IN ('RED_PEAK', 'WHITE_HIGH', 'BLUE_SHOULDER')),
    is_annual_bakim_period  BOOLEAN NOT NULL DEFAULT FALSE, -- Locks PMS-01 as OOO_ANNUAL_MAINTENANCE
    club_points_valuation   INTEGER NOT NULL DEFAULT 1000,
    UNIQUE (block_id, calendar_year, annual_period_no)
);

-- 5.02 OPC Lead Qualification, Tour Invitations & Marketing İkram Vouchers (TS-13 / TS-02)
CREATE TABLE ts_opc_lead_tour (
    tour_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prospect_profile_id     UUID NOT NULL REFERENCES golden_profile(profile_id),
    opc_agent_user_id       UUID NOT NULL REFERENCES iam_staff_user(user_id),
    assigned_sales_rep_id   UUID REFERENCES iam_staff_user(user_id),
    closing_to_manager_id   UUID REFERENCES iam_staff_user(user_id),
    tour_table_no           SMALLINT,
    tour_status             VARCHAR(24) NOT NULL DEFAULT 'BOOKED'
        CHECK (tour_status IN ('BOOKED', 'CHECKED_IN_LOUNGE', 'TOUR_COMPLETED', 'SOLD_CONTRACT', 'NO_BUY')),
    gift_voucher_barcode    VARCHAR(32) UNIQUE,
    gift_ikram_cost_try     NUMERIC(18, 2) NOT NULL DEFAULT 0.00, -- Charged back to Dept 15 Marketing Cost Center
    soft_hold_expires_at    TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 5.03 Fair Sales Rep Rotation Wheel (Çark, TS-02)
CREATE TABLE ts_sales_rep_rotation_wheel (
    rotation_entry_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_date           DATE NOT NULL,
    sales_rep_user_id       UUID NOT NULL REFERENCES iam_staff_user(user_id),
    line_queue_type         VARCHAR(16) NOT NULL CHECK (line_queue_type IN ('A_LINE', 'B_LINE', 'MULTILINGUAL')),
    wheel_position_seq      SMALLINT NOT NULL,
    override_director_id    UUID REFERENCES iam_staff_user(user_id),
    override_reason_code    VARCHAR(32)
);

-- 5.04 Deeded Devremülk (KMK >= 15d) & TKHK Right-to-Use Contracts (TS-03 / TS-04)
CREATE TYPE timeshare_legal_regime_enum AS ENUM (
    'KMK_634_DEED_MIN_15D',
    'TKHK_6502_RIGHT_TO_USE'
);

CREATE TABLE timeshare_deed_contract (
    ts_contract_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    contract_no             VARCHAR(24) NOT NULL,
    legal_regime            timeshare_legal_regime_enum NOT NULL,
    unit_id                 UUID NOT NULL REFERENCES physical_unit(unit_id),
    annual_period_no        SMALLINT NOT NULL,
    period_nights           SMALLINT NOT NULL,
    period_co_owner_num     SMALLINT NOT NULL DEFAULT 1,  -- Single-period co-ownership numerator (e.g. 1/1 sole owner of period p)
    period_co_owner_den     SMALLINT NOT NULL DEFAULT 1,  -- Single-period co-ownership denominator
    tapu_unit_share_num     SMALLINT NOT NULL DEFAULT 1,  -- Whole-unit Tapu fraction numerator (e.g. 1/24 or 1/52)
    tapu_unit_share_den     SMALLINT NOT NULL DEFAULT 24, -- Whole-unit Tapu fraction denominator
    buyer_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    construction_permit_ok  BOOLEAN NOT NULL DEFAULT TRUE, -- TKHK Art. 50(8) gate for pre-paid sales
    notary_yevmiye_no       VARCHAR(48),                   -- Official Notary execution ref for KMK_634_DEED_MIN_15D
    tapu_tescil_no          VARCHAR(48),                   -- Official WebTapu / Land Registry tescil ref
    contract_currency       CHAR(3) NOT NULL DEFAULT 'TRY',
    total_contract_price    NUMERIC(18, 2) NOT NULL,
    signed_at               TIMESTAMPTZ NOT NULL,
    pre_info_form_scan_uri  TEXT, -- Nullable during initial entry; if NULL, cooling_off_ends_at extends to signed_at + 1 yr + 14d
    signed_contract_uri     TEXT,
    cayma_notice_form_uri   TEXT,
    handwritten_ack_verified BOOLEAN NOT NULL DEFAULT FALSE,
    cooling_off_ends_at     TIMESTAMPTZ NOT NULL,
    estate_escrow_hold      BOOLEAN NOT NULL DEFAULT FALSE, -- Veraset / İhtilaf Kilidi (TS-06)
    contract_status         VARCHAR(32) NOT NULL DEFAULT 'COOLING_OFF_LOCKED'
        CHECK (contract_status IN (
            'COOLING_OFF_LOCKED',
            'WITHDRAWN_CAYMA_14D',
            'ACTIVE_MATURED',
            'CAYMA_AFTER_UNLOCK_REVERSED',
            'TRANSFERRED_RESALE',
            'DEFAULT_LEGAL_FOLLOWUP'
        )),
    UNIQUE (tenant_id, contract_no),
    CONSTRAINT chk_kmk_59_min_15_days
        CHECK (legal_regime <> 'KMK_634_DEED_MIN_15D' OR period_nights >= 15),
    CONSTRAINT chk_valid_rational_share
        CHECK (period_co_owner_num > 0 AND period_co_owner_num <= period_co_owner_den
           AND tapu_unit_share_num > 0 AND tapu_unit_share_num <= tapu_unit_share_den),
    CONSTRAINT chk_matured_requires_3_statutory_scans
        CHECK (contract_status <> 'ACTIVE_MATURED' OR (
            pre_info_form_scan_uri IS NOT NULL AND
            signed_contract_uri IS NOT NULL AND
            cayma_notice_form_uri IS NOT NULL AND
            handwritten_ack_verified = TRUE
        ))
);

-- 5.05 Post-Sale QA Verification Call & Commission Clawback Ledger (TS-14)
CREATE TABLE ts_qa_and_commission_ledger (
    comm_ledger_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ts_contract_id          UUID NOT NULL REFERENCES timeshare_deed_contract(ts_contract_id),
    qa_officer_user_id      UUID REFERENCES iam_staff_user(user_id),
    qa_10pt_script_passed   BOOLEAN NOT NULL DEFAULT FALSE,
    qa_recording_ref        TEXT,
    recipient_user_id       UUID NOT NULL REFERENCES iam_staff_user(user_id),
    recipient_role          VARCHAR(24) NOT NULL, -- 'OPC', 'SALES_REP', 'TO_MANAGER', 'SALES_DIRECTOR'
    commission_amount_try   NUMERIC(18, 2) NOT NULL,
    commission_state        VARCHAR(24) NOT NULL DEFAULT 'LOCKED_IN_COOLING_OFF'
        CHECK (commission_state IN ('LOCKED_IN_COOLING_OFF', 'MATURED_PAYABLE', 'PAID_VIA_HR07', 'CLAWED_BACK_ON_CAYMA'))
);

-- 5.06 TKHK Art. 4(5) Nama Yazılı Senet Vault & Art. 19 Default Acceleration (TS-05)
CREATE TABLE promissory_senet_note (
    senet_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ts_contract_id          UUID NOT NULL REFERENCES timeshare_deed_contract(ts_contract_id),
    installment_seq_no      SMALLINT NOT NULL,
    total_installments      SMALLINT NOT NULL,
    note_legal_form         VARCHAR(24) NOT NULL DEFAULT 'NAMA_YAZILI_CIRO_EDILEMEZ'
        CHECK (note_legal_form = 'NAMA_YAZILI_CIRO_EDILEMEZ'),
    due_date                DATE NOT NULL,
    amount_try              NUMERIC(18, 2) NOT NULL,
    collection_bank_branch  TEXT,
    custody_status          VARCHAR(40) NOT NULL DEFAULT 'PRINTED_AWAITING_SIGNATURE'
        CHECK (custody_status IN (
            'PRINTED_AWAITING_SIGNATURE',
            'IN_PROPERTY_SAFE',
            'DEPOSITED_FOR_COLLECTION',
            'COLLECTED_PAID',
            'EARLY_WIRE_BANK_RECALL_URGENT',
            'RETURNED_TO_BUYER',
            'OVERDUE_1',
            'OVERDUE_2_ELIGIBLE_FOR_TKHK19_WARNING',
            'WARNING_SENT_30D_CURE_WAIT',
            'ACCELERATED_LEGAL_FOLLOWUP'
        )),
    tkhk19_warning_served_at DATE,
    UNIQUE (ts_contract_id, installment_seq_no)
);

-- 5.07 Owner Annual Usage Elections & Misafir Kullandırım Binding (TS-06 / APP-04)
CREATE TABLE ts_annual_usage_election (
    election_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ts_contract_id          UUID NOT NULL REFERENCES timeshare_deed_contract(ts_contract_id),
    usage_year              SMALLINT NOT NULL,
    election_path           VARCHAR(32) NOT NULL
        CHECK (election_path IN (
            'FULL_PERIOD_OWNER_STAY',
            'SPLIT_PERIOD_STAY',
            'OWNER_GUEST_MISAFIR_VOUCHER',
            'OWNER_DAY_USE_GUNUBIRLIK',
            'CONVERT_TO_CLUB_POINTS',
            'CONSIGN_TO_RENTAL_POOL'
        )),
    linked_reservation_id   UUID REFERENCES reservation_master(reservation_id), -- Primary reservation link
    authorized_guest_name   TEXT,        -- Mandatory for Misafir Kullandırım
    authorized_guest_tckn   VARCHAR(32), -- Verified against optical ID scan & KBS at PMS-03 check-in
    tri_party_mahsup_signed BOOLEAN NOT NULL DEFAULT FALSE,
    elected_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (ts_contract_id, usage_year)
);

-- 5.07B Split-Period & Multi-Visit Stay Allocations per Annual Election (TS-06 Split-Week Support)
CREATE TABLE ts_election_stay_allocation (
    allocation_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    election_id             UUID NOT NULL REFERENCES ts_annual_usage_election(election_id),
    reservation_id          UUID NOT NULL REFERENCES reservation_master(reservation_id),
    allocated_nights        SMALLINT NOT NULL CHECK (allocated_nights >= 0),
    is_day_use_visit        BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (election_id, reservation_id)
);

-- 5.08 Vacation ClubPoints & External Exchange Ledger (TS-07)
CREATE TABLE ts_club_points_ledger (
    points_entry_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    ts_contract_id          UUID REFERENCES timeshare_deed_contract(ts_contract_id),
    points_delta            INTEGER NOT NULL,
    expires_on_date         DATE NOT NULL,
    transaction_type        VARCHAR(24) NOT NULL
        CHECK (transaction_type IN ('ANNUAL_DEPOSIT', 'STAY_REDEMPTION', 'TOP_UP_PURCHASE', 'RCI_II_EXTERNAL_EXCHANGE', 'EXPIRED'))
);

-- 5.09 634 KMK Art. 20 & Art. 37 HOA Annual Operating Budget (İşletme Projesi, TS-08A)
CREATE TABLE hoa_annual_budget_project (
    budget_project_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hoa_vkn_id              UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    fiscal_year             SMALLINT NOT NULL,
    equal_share_pool_try    NUMERIC(18, 2) NOT NULL, -- Security, Concierge, Site Staff (KMK Art. 20/a)
    arsa_payi_pool_try      NUMERIC(18, 2) NOT NULL, -- Insurance, Roof/Facade, Plant (KMK Art. 20/b)
    notified_owners_at      DATE NOT NULL,
    objection_window_ends   DATE NOT NULL,           -- Notified + 7 calendar days (KMK Art. 37)
    project_status          VARCHAR(32) NOT NULL DEFAULT 'NOTIFIED_7D_WAIT'
        CHECK (project_status IN ('DRAFT', 'NOTIFIED_7D_WAIT', 'OBJECTED_PENDING_BOARD', 'FINALIZED_IIK68_ENFORCEABLE'))
);

-- 5.10 HOA Aidat Accruals & Simple 5%/Month Delay Compensation (TS-08B)
CREATE TABLE hoa_aidat_installment_accrual (
    aidat_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    budget_project_id       UUID NOT NULL REFERENCES hoa_annual_budget_project(budget_project_id),
    ts_contract_id          UUID NOT NULL REFERENCES timeshare_deed_contract(ts_contract_id),
    due_date                DATE NOT NULL,
    principal_amount_try    NUMERIC(18, 2) NOT NULL,
    paid_principal_try      NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    simple_delay_comp_try   NUMERIC(18, 2) NOT NULL DEFAULT 0.00, -- Simple 5%/mo on unpaid principal (never compounded)
    settlement_source       VARCHAR(24)
        CHECK (settlement_source IN ('UNPAID', 'LOGO_BANK_WIRE', 'POS_3DS', 'RENTAL_POOL_MAHSUP')),
    fiscal_doc_id           UUID REFERENCES e_document_invoice(invoice_id)
);

-- 5.11 Rental Pool Consignment, Tri-Party Aidat Mahsup & Per-Payee Muhtasar Payout (TS-10)
CREATE TABLE rental_pool_consignment_payout (
    payout_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ts_contract_id          UUID NOT NULL REFERENCES timeshare_deed_contract(ts_contract_id),
    owner_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    fiscal_year             SMALLINT NOT NULL,
    tri_party_mandate_signed BOOLEAN NOT NULL DEFAULT TRUE,
    payout_tax_regime       VARCHAR(32) NOT NULL DEFAULT 'KDVK_17_4D_EXEMPT_STOPAJ_ONLY'
        CHECK (payout_tax_regime IN ('KDVK_17_4D_EXEMPT_STOPAJ_ONLY', 'KDV2_REVERSE_CHARGE_PLUS_STOPAJ')),
    gross_room_revenue_try  NUMERIC(18, 2) NOT NULL,
    ota_agency_comm_try     NUMERIC(18, 2) NOT NULL,
    hk_turnover_fee_try     NUMERIC(18, 2) NOT NULL,
    operator_mgmt_share_try NUMERIC(18, 2) NOT NULL,
    net_distributable_try   NUMERIC(18, 2) NOT NULL,
    aidat_mahsup_offset_try NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    gvk_stopaj_rate_pct     NUMERIC(5, 2) NOT NULL DEFAULT 20.00, -- GVK Art. 70/94 Muhtasar Code 041
    gvk_stopaj_amount_try   NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    kdv2_reverse_charge_try NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    net_bank_payout_try     NUMERIC(18, 2) NOT NULL,
    logo_ext_ref_uid        UUID NOT NULL UNIQUE DEFAULT gen_random_uuid()
);

-- 5.12 Title Deed Transfer (Tapu Devri) 4-Gate Validator (TS-11)
CREATE TABLE ts_tapu_transfer_dossier (
    transfer_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ts_contract_id          UUID NOT NULL REFERENCES timeshare_deed_contract(ts_contract_id),
    seller_profile_id       UUID NOT NULL REFERENCES golden_profile(profile_id),
    buyer_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    gate1_cooling_matured   BOOLEAN NOT NULL DEFAULT FALSE,
    gate2_senet_zero_bal    BOOLEAN NOT NULL DEFAULT FALSE,
    gate3_aidat_borcu_yoktur BOOLEAN NOT NULL DEFAULT FALSE,
    gate4_future_stays_moved BOOLEAN NOT NULL DEFAULT FALSE,
    webtapu_application_no  VARCHAR(32),
    completed_at            TIMESTAMPTZ
);

-- 5.13 634 KMK Art. 31 General Assembly Quorum, 1/3 Cap & 5% Proxy Tally (TS-12)
CREATE TABLE hoa_general_assembly_proxy_vote (
    assembly_vote_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assembly_date           DATE NOT NULL,
    owner_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    proxy_holder_profile_id UUID REFERENCES golden_profile(profile_id),
    raw_share_votes         NUMERIC(10, 4) NOT NULL,
    capped_effective_votes  NUMERIC(10, 4) NOT NULL, -- Enforces KMK Art. 31 1/3 owner cap & 5% proxy cap
    ibra_conflict_excluded  BOOLEAN NOT NULL DEFAULT FALSE
);

-- 5.13B Per-Resolution HOA Assembly Ballot Tally & İbra Conflict Exclusion (TS-12, KMK Art. 31/son)
CREATE TABLE hoa_assembly_resolution_vote (
    ballot_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assembly_vote_id        UUID NOT NULL REFERENCES hoa_general_assembly_proxy_vote(assembly_vote_id),
    resolution_no           SMALLINT NOT NULL,
    resolution_title        TEXT NOT NULL,
    is_ibra_release_vote    BOOLEAN NOT NULL DEFAULT FALSE, -- Excludes Board members if ibra_conflict_excluded = TRUE
    vote_choice             VARCHAR(16) NOT NULL CHECK (vote_choice IN ('APPROVE_KABUL', 'REJECT_RED', 'ABSTAIN_CEKIMSER')),
    counted_votes           NUMERIC(10, 4) NOT NULL,
    UNIQUE (assembly_vote_id, resolution_no)
);
```

---

## 2. Section 9 / Domain 6: F&B Service, POS, Course-Paced KDS, Culinary, Butchery & `WMS` (`Depts 09, 10 & 14` — `Section 9: 10 Tables: 9.01..9.10 / Domain 6: 22 Tables Total`)

```sql
-- 6.01 Warehouse Depots & Outlet Stores (WMS-04)
CREATE TABLE wms_depot_location (
    depot_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    depot_code              VARCHAR(24) NOT NULL UNIQUE, -- 'MAIN_DRY', 'COLD_MEAT', 'BUTCHERY', 'MAIN_KITCHEN', 'MINIMARKET'
    depot_name_tr           TEXT NOT NULL,
    profit_center_id        UUID REFERENCES profit_center_facility(profit_center_id),
    temperature_regime      VARCHAR(16) NOT NULL DEFAULT 'AMBIENT'
        CHECK (temperature_regime IN ('AMBIENT', 'CHILLED_0_4C', 'FROZEN_MINUS_18C', 'WINE_CELLAR'))
);

-- 6.02 Item Master, 3-Tier UoM & Moving Weighted Average Valuation (WMS-11)
CREATE TABLE wms_sku_master (
    sku_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku_code                VARCHAR(32) NOT NULL UNIQUE,
    sku_name_tr             TEXT NOT NULL,
    purchasing_uom          VARCHAR(16) NOT NULL,
    stocking_uom            VARCHAR(16) NOT NULL,
    recipe_uom              VARCHAR(16) NOT NULL,
    purchase_to_stock_factor NUMERIC(12, 4) NOT NULL DEFAULT 1.0000,
    stock_to_recipe_factor  NUMERIC(12, 4) NOT NULL DEFAULT 1000.0000,
    base_allergen_mask      BIT(14) NOT NULL DEFAULT B'00000000000000',
    moving_weighted_avg_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    logo_inventory_gl_code  VARCHAR(32) NOT NULL,
    logo_cogs_gl_code       VARCHAR(32) NOT NULL
);

-- 6.03 Physical FEFO Lots & Vendor-Brand Allergen Overrides (WMS-02 / WMS-04)
CREATE TABLE wms_depot_physical_lot (
    lot_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    depot_id                UUID NOT NULL REFERENCES wms_depot_location(depot_id),
    sku_id                  UUID NOT NULL REFERENCES wms_sku_master(sku_id),
    vendor_brand_name       TEXT,
    lot_allergen_mask       BIT(14) NOT NULL,
    received_date           DATE NOT NULL,
    expiry_date_skt         DATE NOT NULL,
    qty_on_hand_stock_uom   NUMERIC(18, 4) NOT NULL CHECK (qty_on_hand_stock_uom >= 0),
    lot_purchase_unit_cost  NUMERIC(18, 4) NOT NULL
);

-- 6.04 Nested Recipe BOM Header & Yield/Shrinkage Rules (WMS-05)
CREATE TABLE culinary_recipe_bom_header (
    recipe_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipe_code             VARCHAR(32) NOT NULL UNIQUE,
    recipe_name_tr          TEXT NOT NULL,
    is_sub_recipe_prep      BOOLEAN NOT NULL DEFAULT FALSE,
    portion_yield_count     NUMERIC(10, 2) NOT NULL DEFAULT 1.00,
    cooking_shrinkage_pct   NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    rolled_up_allergen_mask BIT(14) NOT NULL DEFAULT B'00000000000000',
    calculated_portion_cost NUMERIC(18, 4) NOT NULL DEFAULT 0.0000
);

-- 6.05 Nested Recipe BOM Ingredients (Raw SKU or Sub-Recipe, WMS-05)
CREATE TABLE culinary_recipe_bom_line (
    bom_line_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_recipe_id        UUID NOT NULL REFERENCES culinary_recipe_bom_header(recipe_id),
    component_sku_id        UUID REFERENCES wms_sku_master(sku_id),
    component_sub_recipe_id UUID REFERENCES culinary_recipe_bom_header(recipe_id),
    gross_qty_recipe_uom    NUMERIC(12, 4) NOT NULL,
    trim_yield_pct          NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
    CHECK ((component_sku_id IS NOT NULL) <> (component_sub_recipe_id IS NOT NULL))
);

-- 6.06 Butchery Carcass Yield & Relative Market-Value Sub-Cut Allocation (WMS-06)
CREATE TABLE butchery_carcass_breakdown (
    breakdown_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_carcass_lot_id   UUID NOT NULL REFERENCES wms_depot_physical_lot(lot_id),
    input_weight_kg         NUMERIC(12, 3) NOT NULL,
    total_carcass_cost_try  NUMERIC(18, 2) NOT NULL,
    yielded_subcuts_jsonb   JSONB NOT NULL, -- [{sub_sku_id, weight_kg, market_multiplier, allocated_unit_cost}]
    trim_waste_weight_kg    NUMERIC(12, 3) NOT NULL,
    executed_by_user_id     UUID NOT NULL REFERENCES iam_staff_user(user_id),
    executed_at             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 6.07 HACCP Cold-Room & Mandatory 72-Hour Witness Samples (Şahit Numune, WMS-07)
CREATE TABLE haccp_witness_sample_72h (
    sample_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sample_qr_code          VARCHAR(32) NOT NULL UNIQUE,
    recipe_id               UUID NOT NULL REFERENCES culinary_recipe_bom_header(recipe_id),
    meal_period             VARCHAR(16) NOT NULL,
    collected_at            TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    retention_unlocks_at    TIMESTAMPTZ NOT NULL, -- collected_at + INTERVAL '72 hours'
    fridge_location_code    VARCHAR(24) NOT NULL,
    locked_by_med01_alert   BOOLEAN NOT NULL DEFAULT FALSE
);

-- 6.08 POS Menu PLU Items, Effective-Dated Tax Category & Law 4250 Alcohol Class (FNB-11 / FNB-03)
CREATE TABLE pos_menu_plu_item (
    plu_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profit_center_id        UUID NOT NULL REFERENCES profit_center_facility(profit_center_id),
    plu_code                VARCHAR(24) NOT NULL UNIQUE,
    ean13_or_scale_prefix   VARCHAR(16),
    scale_barcode_profile   VARCHAR(24) CHECK (scale_barcode_profile IN ('NONE', 'EAN_2_5_5_WEIGHT', 'EAN_2_6_4_WEIGHT', 'EAN_PRICE_EMBEDDED')),
    item_name_tr            TEXT NOT NULL,
    recipe_id               UUID REFERENCES culinary_recipe_bom_header(recipe_id),
    kds_station_code        VARCHAR(24) NOT NULL, -- 'GRILL', 'FISH', 'HOT', 'COLD', 'PASTRY', 'BAR'
    target_prep_minutes     SMALLINT NOT NULL DEFAULT 10,
    sale_price_try          NUMERIC(18, 2) NOT NULL,
    tax_type_code           VARCHAR(32) NOT NULL DEFAULT 'KDV_ROOM_FNB'
        CHECK (tax_type_code IN ('KDV_RETAIL_STAPLE_FOOD', 'KDV_ROOM_FNB', 'KDV_ALCOHOL_GENERAL')), -- Resolves 1% / 10% / 20% from statutory_tax_rate_schedule
    alcohol_regulatory_class VARCHAR(24) NOT NULL DEFAULT 'NONE'
        CHECK (alcohol_regulatory_class IN ('NONE', 'ON_PREMISE_OPEN', 'RETAIL_PACKAGED')), -- RETAIL_PACKAGED blocked 22:00-06:00 under Law 4250
    is_alcoholic_beverage   BOOLEAN NOT NULL DEFAULT FALSE, -- Blocked for <216m minors
    ai_package_included     BOOLEAN NOT NULL DEFAULT FALSE,
    remaining_86_portions   SMALLINT
);

-- 6.09 POS Floor Tables & Active Course State (FNB-01 / FNB-10)
CREATE TABLE pos_dining_table (
    table_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profit_center_id        UUID NOT NULL REFERENCES profit_center_facility(profit_center_id),
    table_number            VARCHAR(16) NOT NULL,
    max_seats               SMALLINT NOT NULL,
    table_state             VARCHAR(24) NOT NULL DEFAULT 'VACANT'
        CHECK (table_state IN ('VACANT', 'SEATED_COURSE_1', 'COURSE_2_FIRED', 'CHECK_PRINTED', 'DIRTY'))
);

-- 6.09B A-la-Carte Restaurant Table Reservations & AI Free-Visit Quota (FNB-10)
CREATE TABLE restaurant_table_reservation (
    table_res_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profit_center_id        UUID NOT NULL REFERENCES profit_center_facility(profit_center_id),
    table_id                UUID REFERENCES pos_dining_table(table_id),
    reservation_id          UUID REFERENCES reservation_master(reservation_id),
    guest_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    seating_start_ts        TIMESTAMPTZ NOT NULL,
    seating_end_ts          TIMESTAMPTZ NOT NULL,
    party_size_pax          SMALLINT NOT NULL,
    consumes_ai_free_quota  BOOLEAN NOT NULL DEFAULT FALSE,
    cover_charge_try        NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    booking_status          VARCHAR(24) NOT NULL DEFAULT 'CONFIRMED'
        CHECK (booking_status IN ('CONFIRMED', 'SEATED', 'CANCELLED', 'NO_SHOW'))
);

-- 6.10 POS Check Header, e-Adisyon ETTN & Settlement Mode (FNB-01 / FNB-12)
CREATE TABLE pos_check_header (
    pos_check_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profit_center_id        UUID NOT NULL REFERENCES profit_center_facility(profit_center_id),
    seller_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    table_id                UUID REFERENCES pos_dining_table(table_id),
    waiter_user_id          UUID NOT NULL REFERENCES iam_staff_user(user_id),
    stay_id                 UUID REFERENCES reservation_stay_occupant(stay_id),
    folio_window_id         UUID,
    business_date           DATE NOT NULL,
    opened_at               TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    closed_at               TIMESTAMPTZ,
    guest_cover_count       SMALLINT NOT NULL DEFAULT 1,
    e_adisyon_ettn_uuid     UUID UNIQUE,
    gmp3_okc_receipt_no     VARCHAR(32),
    settlement_tender       VARCHAR(32)
        CHECK (settlement_tender IN ('OPEN', 'ROOM_FOLIO_CHARGE', 'PREPAID_WRISTBAND_WALLET', 'GMP3_YN_OKC_CARD', 'CASH', 'INTERNAL_IKRAM_DEPT_CHARGE')),
    ikram_target_dept_no    SMALLINT,
    voluntary_tip_amt_try   NUMERIC(18, 2) NOT NULL DEFAULT 0.00, -- Routed to 335.09 TIP_LIABILITY
    FOREIGN KEY (folio_window_id, seller_vkn_id) REFERENCES folio_window(folio_window_id, seller_vkn_id)
);

-- 6.11 POS Check Financial Line Items (Append-Only Ledger, FNB-01 / FNB-02)
CREATE TABLE pos_check_line (
    check_line_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pos_check_id            UUID NOT NULL REFERENCES pos_check_header(pos_check_id),
    plu_id                  UUID NOT NULL REFERENCES pos_menu_plu_item(plu_id),
    seat_no                 SMALLINT NOT NULL DEFAULT 1,
    course_no               SMALLINT NOT NULL DEFAULT 1,
    quantity                NUMERIC(10, 3) NOT NULL,
    unit_price_try          NUMERIC(18, 2) NOT NULL,
    allowance_covered_try   NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    net_payable_try         NUMERIC(18, 2) NOT NULL,
    modifiers_jsonb         JSONB NOT NULL DEFAULT '[]'::jsonb, -- e.g. [{"type":"COOK_TEMP","val":"MEDIUM_RARE"}]
    allergy_clean_protocol  BOOLEAN NOT NULL DEFAULT FALSE,
    kds_fire_at_ts          TIMESTAMPTZ, -- Computed by Course-Paced Target Prep Delay Engine
    reverses_check_line_id  UUID REFERENCES pos_check_line(check_line_id),
    void_classification     VARCHAR(24) CHECK (void_classification IN ('PRE_FIRE_VOID', 'POST_FIRE_VOID_WASTE')),
    void_reason_code        VARCHAR(32) REFERENCES master_reason_code(reason_code),
    void_authorizer_id      UUID REFERENCES iam_staff_user(user_id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 6.11B / 7.04 Mutable Kitchen Display System (KDS) Preparation State (Decoupled from Append-Only pos_check_line, FNB-02 / M-OPS-03 / T-444)
CREATE TABLE pos_kds_ticket_state (
    check_line_id           UUID PRIMARY KEY REFERENCES pos_check_line(check_line_id),
    kds_station_code        VARCHAR(24) NOT NULL,
    kds_status              VARCHAR(24) NOT NULL DEFAULT 'HOLD_SYNC'
        CHECK (kds_status IN ('HOLD_SYNC', 'FIRED_PREP', 'BUMPED_READY', 'DELIVERED', 'VOIDED_CANCELLED')),
    fired_at                TIMESTAMPTZ,
    bumped_ready_at         TIMESTAMPTZ,
    expo_ready_at           TIMESTAMPTZ,
    table_delivered_at      TIMESTAMPTZ,
    delivered_at            TIMESTAMPTZ,
    expo_acknowledged_by    UUID REFERENCES iam_staff_user(user_id),
    is_experiment           BOOLEAN NOT NULL DEFAULT FALSE,
    is_reconstructed        BOOLEAN NOT NULL DEFAULT FALSE
);

-- 6.12 Buffet Pan Replenishment, Leftover Return & AI Diner Flow (FNB-05 / FNB-13)
CREATE TABLE buffet_pan_replenishment_log (
    pan_log_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profit_center_id        UUID NOT NULL REFERENCES profit_center_facility(profit_center_id),
    business_date           DATE NOT NULL,
    meal_period             VARCHAR(16) NOT NULL,
    recipe_id               UUID NOT NULL REFERENCES culinary_recipe_bom_header(recipe_id),
    gn_pans_issued_qty      NUMERIC(8, 2) NOT NULL,
    issued_weight_kg        NUMERIC(10, 3) NOT NULL,
    usable_chiller_return_kg NUMERIC(10, 3) NOT NULL DEFAULT 0.000,
    discarded_waste_kg      NUMERIC(10, 3) NOT NULL DEFAULT 0.000
);

-- 6.13 Bar Shift Open-Bottle Tenths & Pour Variance (FNB-06)
CREATE TABLE bar_shift_bottle_count (
    bar_count_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    depot_id                UUID NOT NULL REFERENCES wms_depot_location(depot_id),
    business_date           DATE NOT NULL,
    sku_id                  UUID NOT NULL REFERENCES wms_sku_master(sku_id),
    opening_bottles_tenths  NUMERIC(10, 1) NOT NULL, -- e.g. 4.6 bottles
    closing_bottles_tenths  NUMERIC(10, 1) NOT NULL,
    theoretical_pos_cl      NUMERIC(12, 2) NOT NULL,
    variance_cl             NUMERIC(12, 2) NOT NULL
);

-- 6.14 Departmental Requisitions & Store Pull Requests (WMS-01A / WMS-10)
CREATE TABLE wms_requisition_header (
    requisition_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requesting_dept_no      SMALLINT NOT NULL,
    request_type            VARCHAR(24) NOT NULL CHECK (request_type IN ('INTERNAL_STORE_PULL', 'EXTERNAL_PURCHASE_REQ')),
    target_depot_id         UUID NOT NULL REFERENCES wms_depot_location(depot_id),
    req_status              VARCHAR(24) NOT NULL DEFAULT 'APPROVED'
);

-- 6.15 Purchasing RFQ, Payment-Term NPV 3-Quote Matrix & POs (WMS-01B / WMS-13)
CREATE TABLE wms_rfq_bid_comparison (
    rfq_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku_id                  UUID NOT NULL REFERENCES wms_sku_master(sku_id),
    vendor_1_cari_id        UUID NOT NULL REFERENCES b2b_cari_account(cari_id),
    vendor_1_npv_unit_cost  NUMERIC(18, 4) NOT NULL,
    vendor_2_cari_id        UUID REFERENCES b2b_cari_account(cari_id),
    vendor_2_npv_unit_cost  NUMERIC(18, 4),
    vendor_3_cari_id        UUID REFERENCES b2b_cari_account(cari_id),
    vendor_3_npv_unit_cost  NUMERIC(18, 4),
    selected_vendor_cari_id UUID NOT NULL REFERENCES b2b_cari_account(cari_id),
    sole_source_reason_code VARCHAR(32) REFERENCES master_reason_code(reason_code)
);

CREATE TABLE wms_purchase_order (
    po_id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_number               VARCHAR(24) NOT NULL UNIQUE,
    vendor_cari_id          UUID NOT NULL REFERENCES b2b_cari_account(cari_id),
    expected_delivery_date  DATE NOT NULL,
    po_lines_jsonb          JSONB NOT NULL, -- [{sku_id, ordered_qty, contracted_unit_price, kdv_pct}]
    po_status               VARCHAR(24) NOT NULL DEFAULT 'OPEN_AWAITING_DOCK'
);

-- 6.16 Blind Receiving Dock Slip, Cold-Chain & e-İrsaliye Yanıtı (WMS-02)
CREATE TABLE wms_blind_receiving_slip (
    receiving_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id                   UUID NOT NULL REFERENCES wms_purchase_order(po_id),
    inbound_e_irsaliye_ettn UUID,
    e_irsaliye_yaniti_ettn  UUID, -- Outbound GİB Receipt Advice (Accepted / Partial / Rejected)
    truck_temp_celsius      NUMERIC(5, 2),
    received_lines_jsonb    JSONB NOT NULL, -- Clerk's blind-weighed actual quantities & SKT dates
    received_by_user_id     UUID NOT NULL REFERENCES iam_staff_user(user_id),
    received_at             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 6.17 Automated 3-Way Match & RTV Return Console (WMS-03 / WMS-09B)
CREATE TABLE wms_three_way_match_voucher (
    match_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id                   UUID NOT NULL REFERENCES wms_purchase_order(po_id),
    receiving_id            UUID NOT NULL REFERENCES wms_blind_receiving_slip(receiving_id),
    supplier_e_fatura_ettn  UUID NOT NULL UNIQUE,
    qty_variance_pct        NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    price_variance_try      NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    match_status            VARCHAR(24) NOT NULL
        CHECK (match_status IN ('VERIFIED_READY_FOR_LOGO', 'BLOCKED_PRICE_DIFF', 'E_FATURA_RED_REJECTED')),
    logo_ext_ref_uid        UUID NOT NULL UNIQUE DEFAULT gen_random_uuid()
);

-- 6.18 Stock Movement Sub-Ledger & Monthly AvT Variance (WMS-04 / WMS-08 / WMS-09A)
CREATE TABLE wms_stock_movement_ledger (
    movement_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lot_id                  UUID NOT NULL REFERENCES wms_depot_physical_lot(lot_id),
    sku_id                  UUID NOT NULL REFERENCES wms_sku_master(sku_id),
    movement_type           VARCHAR(24) NOT NULL
        CHECK (movement_type IN ('DOCK_RECEIPT', 'INTER_DEPOT_TRANSFER', 'POS_RECIPE_DEPLETION', 'BUFFET_NET_ISSUE', 'STAFF_MEAL', 'IKRAM_DEPT_CHARGE', 'SPOILAGE_ZAYI_WMS09A', 'CYCLE_COUNT_ADJ')),
    qty_delta_stock_uom     NUMERIC(18, 4) NOT NULL,
    weighted_avg_unit_cost  NUMERIC(18, 4) NOT NULL,
    occurred_at             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 6.18B Stewarding Operating Equipment (OE) Par, Breakage & Banquet Custody Log (FNB-14)
CREATE TABLE stewarding_oe_breakage_log (
    oe_log_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profit_center_id        UUID NOT NULL REFERENCES profit_center_facility(profit_center_id),
    sku_id                  UUID NOT NULL REFERENCES wms_sku_master(sku_id), -- China, glassware, silverware, chafing dishes
    beo_id                  UUID REFERENCES banquet_event_order_beo(beo_id),
    issued_count            INTEGER NOT NULL DEFAULT 0,
    returned_count          INTEGER NOT NULL DEFAULT 0,
    broken_missing_count    INTEGER NOT NULL DEFAULT 0,
    recorded_by_user_id     UUID NOT NULL REFERENCES iam_staff_user(user_id),
    recorded_at             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
```

---

## 3. Section 11 / Domain 7: 5D Thermal Spa, *Aile Banyoları*, FTR Clinic, Health Tourism & Recreation (`Depts 11, 12 & 13` — `Section 11: 7 Tables: 11.01..11.07 / Domain 7: 17 Tables Total`)

```sql
-- 7.01 Spa Cabins & Private Family Bath Suites (Aile Banyoları 6-State Machine, SPA-05)
CREATE TABLE spa_cabin_resource (
    cabin_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cabin_code              VARCHAR(24) NOT NULL UNIQUE,
    is_private_family_bath  BOOLEAN NOT NULL DEFAULT FALSE,
    capability_tags         VARCHAR(32)[] NOT NULL,
    aile_banyosu_state      VARCHAR(32) NOT NULL DEFAULT 'READY_INSPECTED'
        CHECK (aile_banyosu_state IN (
            'READY_INSPECTED',
            'OCCUPIED_IN_SESSION',
            'T_MINUS_10M_WARNING',
            'DRAINING_VENTILATING',
            'ATTENDANT_CLEANING',
            'REFILLING_FRESH_THERMAL_WATER'
        )),
    pull_cord_tested_ok     BOOLEAN NOT NULL DEFAULT TRUE
);

-- 7.01B Spa & Wellness Treatment Service Catalog & 5D Requirements (SPA-13)
CREATE TABLE spa_service_menu_item (
    service_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profit_center_id        UUID NOT NULL REFERENCES profit_center_facility(profit_center_id),
    service_code            VARCHAR(24) NOT NULL UNIQUE,
    service_name_tr         TEXT NOT NULL,
    duration_minutes        SMALLINT NOT NULL,
    turnaround_buffer_mins  SMALLINT NOT NULL DEFAULT 15,
    required_therapist_cnt  SMALLINT NOT NULL DEFAULT 1, -- e.g. 2 for Four-Hands Massage
    required_modality_tag   VARCHAR(32) NOT NULL,
    requires_thermal_refill BOOLEAN NOT NULL DEFAULT FALSE,
    fatigue_points_score    NUMERIC(4, 2) NOT NULL DEFAULT 2.00,
    back_bar_recipe_id      UUID REFERENCES culinary_recipe_bom_header(recipe_id), -- SPA-09 Back-bar oil/mud BOM
    sale_price_try          NUMERIC(18, 2) NOT NULL,
    tax_type_code           VARCHAR(32) NOT NULL DEFAULT 'KDV_ALCOHOL_GENERAL'
);

-- 7.01C Local Health-Club Memberships & Multi-Session Freeze Rules (SPA-11)
CREATE TABLE spa_local_membership_contract (
    membership_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_profile_id       UUID NOT NULL REFERENCES golden_profile(profile_id),
    membership_tier_code    VARCHAR(24) NOT NULL,
    valid_from              DATE NOT NULL,
    valid_until             DATE NOT NULL,
    remaining_session_punch SMALLINT,
    freeze_days_used        SMALLINT NOT NULL DEFAULT 0 CHECK (freeze_days_used <= 30),
    membership_status       VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
        CHECK (membership_status IN ('ACTIVE', 'FROZEN', 'EXPIRED', 'CANCELLED'))
);

-- 7.02 Therapist Skill Matrix, Gender Rules & Daily Fatigue Cap (SPA-10)
CREATE TABLE spa_therapist_roster (
    therapist_user_id       UUID PRIMARY KEY REFERENCES iam_staff_user(user_id),
    therapist_gender        CHAR(1) NOT NULL CHECK (therapist_gender IN ('F', 'M')),
    certified_modalities    VARCHAR(32)[] NOT NULL,
    daily_fatigue_cap_pts   NUMERIC(5, 2) NOT NULL DEFAULT 14.00
);

-- 7.03 / 10.02 5D Multi-Resource Appointment & Geothermal Refill Capacity Lock (SPA-01 / SPA-05 / M-OPS-04 / T-444)
CREATE TABLE spa_appointment_booking (
    spa_booking_id          UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    guest_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    service_id              UUID REFERENCES spa_service_menu_item(service_id),
    cabin_id                UUID NOT NULL REFERENCES spa_cabin_resource(cabin_id),
    assigned_therapist_ids  UUID[] NOT NULL,
    mobile_equipment_ids    UUID[],
    treatment_range         TSTZRANGE NOT NULL,
    turnaround_clean_range  TSTZRANGE NOT NULL,
    requires_thermal_refill BOOLEAN NOT NULL DEFAULT FALSE,
    refill_window_range     TSTZRANGE,
    therapist_ready_at      TIMESTAMPTZ,
    session_completed_at    TIMESTAMPTZ,
    fatigue_points_score    NUMERIC(4, 2) NOT NULL DEFAULT 2.00,
    health_intake_signed    BOOLEAN NOT NULL DEFAULT FALSE,
    booking_status          VARCHAR(24) NOT NULL DEFAULT 'BOOKED',
    is_experiment           BOOLEAN NOT NULL DEFAULT FALSE,
    is_reconstructed        BOOLEAN NOT NULL DEFAULT FALSE,
    EXCLUDE USING gist (
        cabin_id WITH =,
        tstzrange(lower(treatment_range), upper(turnaround_clean_range), '[)') WITH &&
    ) WHERE (booking_status NOT IN ('CANCELLED', 'NO_SHOW'))
);

-- 7.03B 5D Dimension 2: Atomic Therapist Time-Slot Exclusion Lock (SPA-01 / SPA-10)
CREATE TABLE spa_booking_therapist_lock (
    spa_booking_id          UUID NOT NULL REFERENCES spa_appointment_booking(spa_booking_id),
    therapist_user_id       UUID NOT NULL REFERENCES spa_therapist_roster(therapist_user_id),
    service_date            DATE NOT NULL,
    treatment_range         TSTZRANGE NOT NULL,
    fatigue_points_score    NUMERIC(4, 2) NOT NULL,
    PRIMARY KEY (spa_booking_id, therapist_user_id),
    EXCLUDE USING gist (
        therapist_user_id WITH =,
        treatment_range WITH &&
    )
);

-- 7.03C 5D Dimension 3: Atomic Shared Mobile Equipment Exclusion Lock (SPA-01 / SPA-02)
CREATE TABLE spa_booking_equipment_lock (
    spa_booking_id          UUID NOT NULL REFERENCES spa_appointment_booking(spa_booking_id),
    equipment_asset_code    VARCHAR(32) NOT NULL,
    treatment_range         TSTZRANGE NOT NULL,
    PRIMARY KEY (spa_booking_id, equipment_asset_code),
    EXCLUDE USING gist (
        equipment_asset_code WITH =,
        treatment_range WITH &&
    )
);

-- 7.03D 5D Dimension 5: Atomic Geothermal Header Concurrent Refill Slot Pool (SPA-05)
CREATE TABLE geothermal_refill_slot_token (
    spa_booking_id          UUID PRIMARY KEY REFERENCES spa_appointment_booking(spa_booking_id),
    header_pool_code        VARCHAR(24) NOT NULL DEFAULT 'MAIN_GEOTHERMAL_HEADER',
    concurrent_slot_no      SMALLINT NOT NULL CHECK (concurrent_slot_no BETWEEN 1 AND 8), -- Max K concurrent tub refills
    refill_window_range     TSTZRANGE NOT NULL,
    EXCLUDE USING gist (
        header_pool_code WITH =,
        concurrent_slot_no WITH =,
        refill_window_range WITH &&
    )
);

-- 7.04 Locker, Towel & Bathrobe Custody Counter (SPA-07)
CREATE TABLE spa_locker_towel_custody (
    custody_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stay_id                 UUID REFERENCES reservation_stay_occupant(stay_id), -- Nullable for Walk-In Day-Pass & Local Members
    holder_profile_id       UUID NOT NULL REFERENCES golden_profile(profile_id),
    locker_number           VARCHAR(16),
    towels_issued_open      SMALLINT NOT NULL DEFAULT 0,
    bathrobes_issued_open   SMALLINT NOT NULL DEFAULT 0
);

-- 7.05 Basin-Specific Pool & Natural Geothermal Water Quality Log (SPA-08)
CREATE TABLE pool_thermal_water_quality_log (
    water_log_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    basin_code              VARCHAR(24) NOT NULL,
    basin_regime_type       VARCHAR(32) NOT NULL
        CHECK (basin_regime_type IN ('TYPE_A_CHLORINATED_POOL', 'TYPE_B_NATURAL_FLOW_GEOTHERMAL_KAPLICA')),
    water_temp_celsius      NUMERIC(5, 2) NOT NULL,
    ph_value                NUMERIC(4, 2) NOT NULL,
    free_chlorine_ppm       NUMERIC(5, 2), -- Required for Type A
    thermal_flow_m3_per_hr  NUMERIC(8, 2), -- Required for Type B
    tested_by_user_id       UUID NOT NULL REFERENCES iam_staff_user(user_id),
    tested_at               TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 7.06 Gender-Segregated Turnstile State & Fire Fail-Open Interlock (GX-04)
CREATE TABLE gender_zone_transition_log (
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    zone_code               VARCHAR(24) NOT NULL,
    current_access_state    VARCHAR(32) NOT NULL
        CHECK (current_access_state IN ('WOMEN_ONLY', 'TRANSITION_SWEEP_LOCKED', 'MEN_ONLY', 'MIXED_FAMILY', 'EMERGENCY_EGRESS_FAIL_OPEN')),
    max_opposite_child_mos  SMALLINT NOT NULL DEFAULT 71, -- <= 71 months (under 6 yrs) permitted with parent
    last_sweep_verified_by  UUID REFERENCES iam_staff_user(user_id),
    last_sweep_verified_at  TIMESTAMPTZ,
    PRIMARY KEY (tenant_id, zone_code)
);

-- 7.07 Medical/FTR Cure Prescription & Vital Signs Log (SPA-02 / SPA-03)
CREATE TABLE ftr_clinical_cure_session (
    ftr_session_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_profile_id      UUID NOT NULL REFERENCES golden_profile(profile_id),
    physician_user_id       UUID NOT NULL REFERENCES iam_staff_user(user_id),
    icd10_diagnosis_code    VARCHAR(16) NOT NULL,
    hbys_external_sync_ref  VARCHAR(48),
    pre_bp_systolic_mmhg    SMALLINT,
    post_bp_systolic_mmhg   SMALLINT,
    patient_signature_uri   TEXT,
    routed_folio_window_id  UUID NOT NULL REFERENCES folio_window(folio_window_id)
);

-- 7.08 8-Point International Health Tourism KDVK Art. 13/l Gate (SPA-04)
CREATE TABLE health_tourism_exemption_dossier (
    dossier_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio_window_id         UUID NOT NULL UNIQUE REFERENCES folio_window(folio_window_id),
    patient_profile_id      UUID NOT NULL REFERENCES golden_profile(profile_id),
    clinic_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    citizenship_country     CHAR(2) NOT NULL CHECK (citizenship_country <> 'TR'),
    holds_tr_ykn_residence  BOOLEAN NOT NULL CHECK (holds_tr_ykn_residence = FALSE),
    days_in_tr_last_365d    SMALLINT NOT NULL CHECK (days_in_tr_last_365d < 180),
    passport_no             VARCHAR(32) NOT NULL,
    foreign_home_address    TEXT NOT NULL,
    entry_stamp_scan_uri    TEXT NOT NULL,
    licensed_clinic_premise BOOLEAN NOT NULL CHECK (licensed_clinic_premise = TRUE),
    service_class           VARCHAR(24) NOT NULL CHECK (service_class IN ('PREVENTIVE', 'CURATIVE', 'REHABILITATIVE_FTR')),
    gib_exemption_code      VARCHAR(8) NOT NULL DEFAULT '325',
    physician_approved_by   UUID NOT NULL REFERENCES iam_staff_user(user_id),
    auditor_approved_by     UUID NOT NULL REFERENCES iam_staff_user(user_id)
);

-- 7.09 Foreign Patient Insurance & GOP Tracker (SPA-04B)
CREATE TABLE medical_insurance_gop_guarantee (
    gop_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    insurer_cari_id         UUID NOT NULL REFERENCES b2b_cari_account(cari_id),
    patient_profile_id      UUID NOT NULL REFERENCES golden_profile(profile_id),
    gop_reference_no        VARCHAR(48) NOT NULL,
    approved_limit_eur      NUMERIC(18, 2) NOT NULL,
    patient_copay_eur       NUMERIC(18, 2) NOT NULL DEFAULT 0.00
);

-- 7.10 Kids Club Custody & Babysitting Session Log (GX-02 / GX-16)
CREATE TABLE kids_club_custody_session (
    custody_session_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    child_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    age_zone_code           VARCHAR(24) NOT NULL CHECK (age_zone_code IN ('TODDLER_0_35M', 'MINI_36_83M', 'JUNIOR_84_143M', 'TEEN_144_215M', 'PRIVATE_BABYSITTING')),
    drop_off_guardian_id    UUID NOT NULL REFERENCES golden_profile(profile_id),
    pickup_guardian_id      UUID REFERENCES golden_profile(profile_id),
    checked_in_at           TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    checked_out_at          TIMESTAMPTZ,
    custody_state           VARCHAR(24) NOT NULL DEFAULT 'IN_CLUB_CUSTODY'
        CHECK (custody_state IN ('IN_CLUB_CUSTODY', 'MUSTERED_SAFE_SEC05', 'RELEASED_TO_GUARDIAN'))
);

-- 7.11 Adventure Park Risk Waiver (< 216 Months Minor Guardian Gate, GX-03)
CREATE TABLE activity_risk_waiver_log (
    waiver_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_profile_id  UUID NOT NULL REFERENCES golden_profile(profile_id),
    completed_months_age    SMALLINT NOT NULL,
    guardian_co_signer_id   UUID REFERENCES golden_profile(profile_id),
    activity_code           VARCHAR(24) NOT NULL,
    participant_weight_kg   NUMERIC(5, 1) NOT NULL,
    signed_waiver_uri       TEXT NOT NULL,
    signed_at               TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_minor_under_216m_requires_guardian
        CHECK (completed_months_age >= 216 OR guardian_co_signer_id IS NOT NULL)
);

-- 7.12 VIP Cabana & Serialized Bike/ATV Equipment Rentals (GX-06 / GX-09 / GX-15)
CREATE TABLE recreation_rental_and_cabana_booking (
    rental_booking_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stay_id                 UUID REFERENCES reservation_stay_occupant(stay_id), -- Nullable for Walk-In Day-Pass & Owner Day-Use
    holder_profile_id       UUID NOT NULL REFERENCES golden_profile(profile_id),
    resource_type           VARCHAR(24) NOT NULL CHECK (resource_type IN ('VIP_CABANA', 'MOUNTAIN_BIKE', 'ATV_QUAD', 'TENNIS_COURT')),
    serialized_asset_barcode VARCHAR(32),
    waiver_id               UUID REFERENCES activity_risk_waiver_log(waiver_id),
    rented_at               TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    returned_at             TIMESTAMPTZ,
    checkout_hold_active    BOOLEAN NOT NULL DEFAULT TRUE -- Blocks PMS-03-OUT until serialized bike/ATV returned
);
```

---

## 4. Section 12 / Domain 8: Housekeeping (`HK`), Laundry, `CMMS`, Utilities, Security & Infirmary (`Depts 07, 08 & 19` — `Section 12: 8 Tables: 12.01..12.08 / Domain 8: 11 Tables Total`)

```sql
-- 8.01 Route-Stable Effort-Credit HK Tasks & SLEEP/SKIP Discrepancy (OPS-01 / OPS-02 / OPS-07)
CREATE TABLE hk_room_cleaning_task (
    hk_task_id              UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    unit_id                 UUID NOT NULL REFERENCES physical_unit(unit_id),
    business_date           DATE NOT NULL,
    assigned_attendant_id   UUID REFERENCES iam_staff_user(user_id),
    task_type               VARCHAR(32) NOT NULL
        CHECK (task_type IN ('DEPARTURE_TURNOVER', 'STAYOVER_CLEAN', 'POST_CMMS_TOUCHUP', 'CONNECTING_DOOR_BOLT_VERIFY', 'ANNUAL_BAKIM_DEEP_CLEAN')),
    effort_credits          NUMERIC(5, 2) NOT NULL,
    queue_position_order    SMALLINT NOT NULL,
    is_locked_current_next1 BOOLEAN NOT NULL DEFAULT FALSE, -- Prevents corridor thrashing
    hypoallergenic_kit_req  BOOLEAN NOT NULL DEFAULT FALSE,
    sleep_skip_discrepancy  VARCHAR(16) NOT NULL DEFAULT 'NONE' CHECK (sleep_skip_discrepancy IN ('NONE', 'SLEEP_FOUND', 'SKIP_FOUND')),
    dnd_door_photo_uri      TEXT,
    task_status             VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
    queued_at               TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    strip_done_at           TIMESTAMPTZ,
    clean_started_at        TIMESTAMPTZ,
    clean_done_at           TIMESTAMPTZ,
    inspector_requested_at  TIMESTAMPTZ,
    inspected_at            TIMESTAMPTZ,
    is_experiment           BOOLEAN NOT NULL DEFAULT FALSE,
    is_reconstructed        BOOLEAN NOT NULL DEFAULT FALSE
);

-- 8.02 Policy-Toggled Residence Demirbaş Audit & Guest Loan Items (OPS-02 / OPS-08)
CREATE TABLE hk_demirbas_and_loan_custody (
    audit_custody_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id                 UUID NOT NULL REFERENCES physical_unit(unit_id),
    reservation_id          UUID REFERENCES reservation_master(reservation_id),
    record_type             VARCHAR(24) NOT NULL CHECK (record_type IN ('CHECKOUT_DEMIRBAS_AUDIT', 'GUEST_LOAN_ITEM_OPS08')),
    loan_item_barcode       VARCHAR(32),
    missing_damaged_jsonb   JSONB,
    damage_photo_uri        TEXT,
    cleared_at              TIMESTAMPTZ
);

-- 8.03 Industrial & Guest Laundry Cycle Batches (OPS-04 / OPS-06)
CREATE TABLE laundry_batch_and_valet_order (
    laundry_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_type              VARCHAR(24) NOT NULL CHECK (batch_type IN ('INTERNAL_LINEN_PAR', 'OUTSOURCED_PLANT_BATCH', 'GUEST_VALET_LAUNDRY_OPS06')),
    soiled_weight_kg        NUMERIC(10, 2),
    clean_returned_kg       NUMERIC(10, 2),
    guest_stay_id           UUID REFERENCES reservation_stay_occupant(stay_id),
    express_surcharge_apply BOOLEAN NOT NULL DEFAULT FALSE
);

-- 8.04 CMMS Assets, Work Orders & Occupancy-Preserving Post-Repair Interlock (OPS-05 / OPS-05-PM / PTW / FLT)
CREATE TABLE cmms_engineering_work_order (
    wo_id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id                 UUID REFERENCES physical_unit(unit_id),
    asset_qr_code           VARCHAR(32),
    wo_priority             VARCHAR(16) NOT NULL CHECK (wo_priority IN ('P1_IN_ROOM_EMERGENCY', 'P2_QUEUE_ROOM_BLOCKER', 'P3_VACANT_FIX', 'P4_PREVENTIVE_PM')),
    hold_classification     VARCHAR(16) NOT NULL CHECK (hold_classification IN ('IN_PLACE', 'OOS_HOLD', 'OOO_INVENTORY_DEDUCT')),
    ptw_permit_type         VARCHAR(24), -- 'HOT_WORK', 'WORKING_AT_HEIGHT', 'CONFINED_SPACE', 'LOTO'
    assigned_tech_user_id   UUID REFERENCES iam_staff_user(user_id),
    wo_status               VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    spawned_post_repair_hk  UUID REFERENCES hk_room_cleaning_task(hk_task_id)
);

-- 8.05 Loop-Specific Legionella, Geothermal & ESG Energy Telemetry (OPS-05-LEG / OPS-05-NRG)
CREATE TABLE engineering_legionella_and_energy_log (
    eng_log_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_date           DATE NOT NULL,
    loop_type               VARCHAR(32) NOT NULL
        CHECK (loop_type IN ('LOOP_A_DOMESTIC_SANITARY_60C', 'LOOP_B_GEOTHERMAL_MINERAL_SOURCE', 'DAILY_ESG_MAIN_METERS')),
    boiler_or_source_temp_c NUMERIC(5, 2),
    return_loop_temp_c      NUMERIC(5, 2),
    lab_legionella_cfu_l    INTEGER,
    electricity_kwh         NUMERIC(14, 2),
    geothermal_intake_m3    NUMERIC(14, 2),
    sorted_waste_kg         NUMERIC(12, 2)
);

-- 8.06 EPDK Cost-Reflection Utility Sub-Meter Readings (TS-09 / FIN-17 Model C)
CREATE TABLE utility_sub_meter_reading (
    reading_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id                 UUID NOT NULL REFERENCES physical_unit(unit_id),
    reservation_id          UUID REFERENCES reservation_master(reservation_id),
    lease_id                UUID REFERENCES retail_tenant_lease_contract(lease_id), -- Links commercial arcade shop sub-meters
    meter_type              VARCHAR(16) NOT NULL CHECK (meter_type IN ('ELECTRICITY_KWH', 'HEATING_CALORIMETER', 'HOT_WATER_M3', 'COLD_WATER_M3')),
    index_check_in          NUMERIC(14, 3) NOT NULL,
    index_check_out         NUMERIC(14, 3),
    checkin_photo_uri       TEXT,
    checkout_photo_uri      TEXT,
    distributor_unit_cost   NUMERIC(12, 4) NOT NULL, -- Strict birebir Gider Yansıtma cost (zero commercial markup)
    routed_folio_window_id  UUID REFERENCES folio_window(folio_window_id)
);

-- 8.07 Security Incidents, CCTV Bookmarks & NFC Guard Patrols (SEC-01 / SEC-02)
CREATE TABLE security_incident_and_patrol_log (
    sec_record_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    record_type             VARCHAR(24) NOT NULL CHECK (record_type IN ('INCIDENT_SEC01', 'GUARD_PATROL_TAP_SEC02')),
    campus_zone_code        VARCHAR(32) NOT NULL,
    involved_profile_id     UUID REFERENCES golden_profile(profile_id),
    cctv_camera_bookmark    TEXT,
    witness_statement_uris  TEXT[],
    occurred_at             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 8.07B Front-Office Safe-Deposit Box Custody & Checkout Key Hold (SEC-06)
CREATE TABLE safe_deposit_box_custody (
    safe_custody_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    safe_box_number         VARCHAR(16) NOT NULL,
    stay_id                 UUID NOT NULL REFERENCES reservation_stay_occupant(stay_id),
    dual_key_issued_at      TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    key_returned_at         TIMESTAMPTZ,
    checkout_hold_active    BOOLEAN NOT NULL DEFAULT TRUE -- Blocks PMS-03-OUT until physical safe box key is returned
);

-- 8.08 Main Gate ANPR, Visitor, Contractor & Delivery Truck Access Log (SEC-03)
CREATE TABLE main_gate_access_log (
    gate_entry_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lane_category           VARCHAR(24) NOT NULL
        CHECK (lane_category IN ('IN_HOUSE_GUEST', 'DEVREMULK_OWNER', 'EXTERNAL_VISITOR', 'SUBCONTRACTOR_PTW', 'SUPPLIER_TRUCK_WMS02')),
    vehicle_plate           VARCHAR(20),
    matched_reservation_id  UUID REFERENCES reservation_master(reservation_id),
    matched_po_id           UUID REFERENCES wms_purchase_order(po_id),
    entered_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    exited_at               TIMESTAMPTZ,
    kvkk_purge_after_date   DATE NOT NULL
);

-- 8.09 Kale Kilit Master-Key Short-TTL Custody & Floor Cancellation Audit (SEC-04)
CREATE TABLE master_key_custody_audit (
    key_custody_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_user_id           UUID NOT NULL REFERENCES iam_staff_user(user_id),
    kale_master_card_uid    VARCHAR(32) NOT NULL,
    building_floor_scope    VARCHAR(32) NOT NULL,
    valid_shift_from        TIMESTAMPTZ NOT NULL,
    valid_shift_until       TIMESTAMPTZ NOT NULL, -- Short single-shift TTL
    returned_to_cabinet_at  TIMESTAMPTZ,
    emergency_cancel_card_issued BOOLEAN NOT NULL DEFAULT FALSE
);

-- 8.10 Emergency Muster Roll-Call & Resort Infirmary Outbreak Log (SEC-05 / MED-01)
CREATE TABLE infirmary_and_muster_log (
    med_muster_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    record_category         VARCHAR(24) NOT NULL CHECK (record_category IN ('INFIRMARY_VISIT_MED01', 'EMERGENCY_MUSTER_SEC05')),
    profile_id              UUID REFERENCES golden_profile(profile_id),
    staff_user_id           UUID REFERENCES iam_staff_user(user_id),
    vitals_bp_hr_spo2_jsonb JSONB,
    is_sgk_workplace_accident BOOLEAN NOT NULL DEFAULT FALSE, -- Triggers 3-business-day SGK İş Kazası notification in HR-05
    acute_gi_or_legionella  BOOLEAN NOT NULL DEFAULT FALSE,   -- >=2 in 24h triggers İl Sağlık Müdürlüğü & WMS-07 lock
    muster_safe_verified_at TIMESTAMPTZ,
    recorded_at             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
```

---

## 5. Section 13 / Domain 9: Workforce `HR` (*Puantaj*, *Denkleştirme*, *Lojman*), Digital & `İYS` Marketing (`Depts 17, 18 & 20` — `Section 13: 11 Tables: 13.01..13.11 / Domain 9: 9 Tables Total`)

```sql
-- 9.01 Employee Operational Card, SGK Gate, Foreign Work Permit & Logo Advance Ceiling (HR-01..10)
CREATE TABLE hr_employee_operational_card (
    employee_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    tckn_no                 CHAR(11) NOT NULL,
    full_name               TEXT NOT NULL,
    worker_type             VARCHAR(32) NOT NULL DEFAULT 'PERMANENT'
        CHECK (worker_type IN ('PERMANENT', 'SEASONAL', 'DAILY_CASUAL_SLS02', 'SUBCONTRACTOR_PTW', 'INTERN_3308')),
    sgk_ise_giris_bildirge  VARCHAR(32) NOT NULL, -- Hard gate before shift assignment in HR-01/HR-02/SLS-02
    work_permit_expires_on  DATE,                 -- HR-10 T-60d alert & roster gate for foreign therapists/animators
    birth_date              DATE NOT NULL,
    is_under_18_intern      BOOLEAN NOT NULL DEFAULT FALSE,
    department_no           SMALLINT NOT NULL,
    role_code               VARCHAR(48) NOT NULL,
    mifare_pdks_badge_uid   VARCHAR(32) NOT NULL,
    biometric_opt_in_signed BOOLEAN NOT NULL DEFAULT FALSE, -- KVKK optional consent
    tis_union_active        BOOLEAN NOT NULL DEFAULT FALSE, -- False = 4m Denkleştirme; True = 6m
    denklestirme_bank_hours NUMERIC(7, 2) NOT NULL DEFAULT 0.00,
    ytd_overtime_hours      NUMERIC(6, 2) NOT NULL DEFAULT 0.00 CHECK (ytd_overtime_hours <= 270.00),
    max_advance_limit_try   NUMERIC(18, 2) NOT NULL DEFAULT 0.00, -- Pulled from Logo REST API
    employment_status       VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    UNIQUE (tenant_id, tckn_no),
    UNIQUE (tenant_id, mifare_pdks_badge_uid)
);

-- 9.02 Demand-Driven Shift Roster & Law 4857 Labor Guards (HR-01)
CREATE TABLE hr_shift_roster_assignment (
    shift_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id             UUID NOT NULL REFERENCES hr_employee_operational_card(employee_id),
    shift_date              DATE NOT NULL,
    shift_start_ts          TIMESTAMPTZ NOT NULL,
    shift_end_ts            TIMESTAMPTZ NOT NULL,
    net_working_hours       NUMERIC(4, 2) NOT NULL CHECK (net_working_hours <= 11.00), -- Law 4857 Art. 63 cap
    is_night_shift          BOOLEAN NOT NULL DEFAULT FALSE,
    shuttle_route_code      VARCHAR(24)
);

-- 9.03 MIFARE PDKS Timekeeping Punches & Leave/e-Rapor Log (HR-02 / HR-11)
CREATE TABLE hr_pdks_attendance_punch (
    punch_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id             UUID NOT NULL REFERENCES hr_employee_operational_card(employee_id),
    shift_id                UUID REFERENCES hr_shift_roster_assignment(shift_id),
    clock_in_ts             TIMESTAMPTZ NOT NULL,
    clock_out_ts            TIMESTAMPTZ,
    overtime_disposition    VARCHAR(24) DEFAULT 'NONE'
        CHECK (overtime_disposition IN ('NONE', 'BANK_TO_DENKLESTIRME', 'APPROVED_PAID_OVERTIME')),
    sgk_e_rapor_leave_ref   VARCHAR(32)
);

-- 9.03B Annual Leave (14/20/26-Day Seniority), Excuse & Compensatory Time Ledger (HR-11)
CREATE TABLE hr_leave_accrual_and_request (
    leave_request_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id             UUID NOT NULL REFERENCES hr_employee_operational_card(employee_id),
    leave_type              VARCHAR(32) NOT NULL
        CHECK (leave_type IN ('ANNUAL_PAID_LEAVE', 'DENKLESTIRME_COMP_REST', 'SGK_SICK_E_RAPOR', 'MARRIAGE_PATERNITY_BEREAVEMENT', 'UNPAID_LEAVE')),
    leave_start_date        DATE NOT NULL,
    leave_end_date          DATE NOT NULL,
    days_or_hours_deducted  NUMERIC(6, 2) NOT NULL,
    approval_status         VARCHAR(24) NOT NULL DEFAULT 'APPROVED'
);

-- 9.04 Staff Dormitory (Lojman) Bed Matrix & Day/Night Clash Guard (HR-04)
CREATE TABLE hr_lojman_bed_assignment (
    lojman_bed_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    building_room_code      VARCHAR(24) NOT NULL,
    bed_no                  SMALLINT NOT NULL,
    occupant_employee_id    UUID REFERENCES hr_employee_operational_card(employee_id),
    dominant_shift_band     VARCHAR(16) CHECK (dominant_shift_band IN ('MORNING_DAY', 'NIGHT_SHIFT')),
    UNIQUE (building_room_code, bed_no)
);

-- 9.05 Occupational Health & Safety (İSG Law 6331) Certificates (HR-05)
CREATE TABLE hr_isg_safety_certificate (
    cert_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id             UUID NOT NULL REFERENCES hr_employee_operational_card(employee_id),
    cert_type               VARCHAR(32) NOT NULL
        CHECK (cert_type IN ('HYGIENE', 'LIFEGUARD_BRONZE_SILVER', 'WORKING_AT_HEIGHT', 'HIGH_VOLTAGE', 'BOILER_OPERATOR', 'FIRST_AID')),
    expires_on_date         DATE NOT NULL
);

-- 9.06 Variable Earning Pool & Earning-Code-Only Logo Bordro Export (HR-07 / HR-03A)
CREATE TABLE hr_variable_earning_export_line (
    earning_line_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id             UUID NOT NULL REFERENCES hr_employee_operational_card(employee_id),
    payroll_month           CHAR(7) NOT NULL,
    earning_source          VARCHAR(32) NOT NULL
        CHECK (earning_source IN ('FO_UPSELL_PMS01', 'CRO_COMMISSION_PMS15', 'SPA_COMMISSION_SPA06', 'TS_SALES_COMM_TS14', 'FNB_TIP_POOL_FNB07', 'MID_MONTH_SALARY_ADVANCE')),
    logo_bordro_earning_code VARCHAR(24) NOT NULL,
    amount_try              NUMERIC(18, 2) NOT NULL,
    tax_calculation_basis   VARCHAR(16) NOT NULL CHECK (tax_calculation_basis IN ('GROSS', 'NET_TO_GROSS')),
    logo_ext_ref_uid        UUID NOT NULL UNIQUE DEFAULT gen_random_uuid()
);

-- 9.07 Monetary Gift Cards & Experience Vouchers (380/340 Liability, MKT-03)
CREATE TABLE gift_card_stored_value_voucher (
    voucher_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    voucher_code_qr         VARCHAR(32) NOT NULL UNIQUE,
    seller_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    initial_amount_try      NUMERIC(18, 2) NOT NULL,
    remaining_balance_try   NUMERIC(18, 2) NOT NULL CHECK (remaining_balance_try >= 0),
    expires_on_date         DATE NOT NULL
);

-- 9.08 Unified Outbound İYS (Transactional vs. Commercial) Messaging Log (MKT-01 / MKT-04 / GX-10)
CREATE TABLE outbound_iys_message_dispatch_log (
    message_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_profile_id    UUID NOT NULL REFERENCES golden_profile(profile_id),
    origin_screen_code      VARCHAR(16) NOT NULL, -- 'MKT-01', 'MKT-04', 'GX-10', 'GX-13', 'PMS-07'
    channel_type            VARCHAR(16) NOT NULL CHECK (channel_type IN ('SMS', 'WHATSAPP', 'EMAIL')),
    message_legal_class     VARCHAR(24) NOT NULL
        CHECK (message_legal_class IN ('STRICT_TRANSACTIONAL', 'COMMERCIAL_PROMOTIONAL')),
    iys_consent_verified    BOOLEAN NOT NULL,
    dispatched_at           TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_commercial_requires_iys_opt_in
        CHECK (message_legal_class = 'STRICT_TRANSACTIONAL' OR iys_consent_verified = TRUE)
);
```

---

## 6. Complete Step 4A (`Part 1 + Part 2`) Verification Summary

| Domain Group | Specification File | Canonical Tables Defined |
| :--- | :--- | :---: |
| **Domain 1 (`Dept 01 & Step 7` — Governance, Multi-VKN, Policy Toggles, Audit, Dual-Plane AI, Terminals, Events)** | [`STEP_4A_DATABASE_SCHEMA_AND_ERD.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_DATABASE_SCHEMA_AND_ERD.md) | `24 Tables` |
| **Domain 2 (`Depts 02 & 05` — Units `DAG`, `RMS`, Pricing, Packages, Channels)** | [`STEP_4A_DATABASE_SCHEMA_AND_ERD.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_DATABASE_SCHEMA_AND_ERD.md) | `15 Tables` |
| **Domain 3 (`Depts 03 & 04` — Golden Profile, Document History, B2B TO Contracts, MICE/`BEO`)** | [`STEP_4A_DATABASE_SCHEMA_AND_ERD.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_DATABASE_SCHEMA_AND_ERD.md) | `17 Tables` |
| **Domain 4 (`Depts 05, 06 & 16` — Stays, `Kale Kilit`, Folios, Routing, Cashier, Finance)** | [`STEP_4A_DATABASE_SCHEMA_AND_ERD.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_DATABASE_SCHEMA_AND_ERD.md) | `23 Tables` |
| **Domain 5 (`Dept 15` — *Devremülk*, `TKHK`, *Nama Yazılı Senet*, `634 KMK` HOA & Ballots)** | [`STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md) | `15 Tables` |
| **Domain 6 (`Depts 09, 10 & 14` — POS, KDS State, Table Res, Culinary, Butchery, `WMS`, OE)** | [`STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md) | `22 Tables` |
| **Domain 7 (`Depts 11, 12 & 13` — 5D Spa GiST Locks, *Aile Banyoları*, Clinic, Recreation)** | [`STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md) | `17 Tables` |
| **Domain 8 (`Depts 07, 08 & 19` — HK, Laundry, `CMMS`, Utilities, Safe Box, Security, *Revir*)** | [`STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md) | `11 Tables` |
| **Domain 9 (`Depts 17, 18 & 20` — `HR` *Denkleştirme*, Leave Ledger, *Lojman*, Digital, `İYS`)** | [`STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md) | `9 Tables` |
| **TOTAL CANONICAL POSTGRESQL 16+ TABLES** | **All 20 Departments (`192 / 192 Screens`)** | **`153 Tables` (`79 in Part 1 + 74 in Part 2 — 100% Complete across Sections 1–14`)** |
