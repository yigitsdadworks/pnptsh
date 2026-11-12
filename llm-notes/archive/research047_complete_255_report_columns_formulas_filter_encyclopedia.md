# Panoptesh Enterprise Reporting & BI Architecture (`research047`)
## Complete 255-Report Column-Level Specification, Mathematical Formula, SQL/ClickHouse Query Logic, Filter Parameter & USALI 12th Ed. / Turkish THP Cross-Reconciliation Encyclopedia (`RPT-001` to `RPT-255`)

**Target Flagship Deployment:** Narven Termal Kasaba (Bolu, Turkey — 450,000 $\text{m}^2$ Hybrid Resort, 7,200+ Deeded *Devremülk* Shares, Transient Hotel, Ashvin Medical SPA & FTR Clinic, *Kapalı Sokaklar* Commercial Town, MICE & Multi-Depot WMS)  
**Database Engine Topology:** PostgreSQL 17.11 OLTP (`SERIALIZABLE` / `REPEATABLE READ` Point-in-Time Snapshot) + ClickHouse 24.8 OLAP Columnar Engine (`ReplacingMergeTree` & `AggregatingMergeTree` with `<50ms` p99 response SLA)  
**Compliance Baseline:** GİB e-Transformation (`UBL-TR 2.1`, `e-Fatura`, `e-Arşiv`, `e-Adisyon`, `e-İrsaliye`, `e-Defter Berat`, `e-Müstahsil`), USALI 12th Revised Edition (2026), Turkish Uniform Chart of Accounts (*Tekdüzen Hesap Planı — THP*), Jandarma/EGM KBS XML, SGK `MUHSGK` XML, MoH `MEDULA 3.0 / USS`, and Law No. 6698 KVKK Zero-PII Export Redaction.

---

## 1. Universal Reporting Engine Invariants, Export Formats & Cross-Reconciliation Rules

Every report in the Panoptesh 255-Report Encyclopedia (`RPT-001` through `RPT-255`) inherits four architectural guarantees:

1. **Temporal Cushion Point-in-Time Replay (`Rule 12`):**
   - Every report accepts `@as_of_timestamp TIMESTAMPTZ` and `@ledger_layer ENUM('LIVE_OPERATIONAL', 'SOFT_CLOSE_INCLUDED', 'HARD_CLOSED_MERKLE_SEALED')`.
   - Queries join `fin_folio_postings` and `fin_usali_thp_gl_entries` filtering by `posted_at <= @as_of_timestamp` and matching `gov_temporal_cushion_periods`, guaranteeing 100% deterministic historical reproduction for statutory tax audits.
2. **Tri-Currency & Inflation-Adjusted Valuation (`VUK Mükerrer 298-Ç` & `TMS 29`):**
   - `@currency_mode ENUM('TRY_STATUTORY', 'EUR_TCMB_HISTORICAL', 'USD_TCMB_HISTORICAL', 'CONSTANT_TRY_TMS29_INDEXED')`.
   - Every transaction row stores `amount_try`, `original_currency`, `original_amount`, and `locked_tcmb_fx_rate` (`15:30` TCMB *Döviz Alış / Satış* effective on business date $D-1$).
3. **8 Native Statutory & Analytical Export Engines:**
   - `PDF`: Vector-rendered A4/A3 print-ready layout with QR verification seal, SHA-256 Merkle hash footer, and L2/L3/L4 digital signature blocks.
   - `XLSX`: OpenXML spreadsheet preserving live Excel formulas (`=SUM()`, `=INDEX/MATCH()`) rather than static text strings, formatted with Turkish/English locale toggles.
   - `CSV`: RFC 4180 UTF-8 with BOM (`;` or `,` delimiter) for ERP/BI ingestion.
   - `UBL-TR XML`: GİB-validated UBL-TR 2.1 schema (`TICARI`, `TEMEL`, `IADE`, `TEVKIFAT`, `ISTISNA 351`).
   - `MERNİS KBS XML`: Jandarma Genel Komutanlığı & EGM *Kimlik Bildirim Sistemi* XML payload (`KonaklayanListesi`, `GirisBildirimi`, `CikisBildirimi`).
   - `MUHSGK XML`: GİB/SGK unified *Muhtasar ve Prim Hizmet Beyannamesi* (`1003A/1003B`) XML package.
   - `MEDULA XML`: SGK *Medula V3* & Ministry of Health *USS / E-Nabız* HL7 FHIR / SOAP XML claim bundle (`FTR Seans Bildirimi`, `Epikriz`).
   - `BA/BS XML`: GİB monthly B2B purchase/sales cross-check XML declaration and *e-Defter Kebir/Yevmiye Berat* XBRL-GL stream.
4. **USALI 12th Ed. $\leftrightarrow$ Turkish THP Dual-Ledger Reconciliation Identity:**
   - Every financial report reconciles USALI Departmental Schedules (`Schedule 1: Rooms`, `Schedule 2: F&B`, `Schedule 3: Spa/Health Clinic`, `Schedule 4: Other Operated Departments / Timeshare HOA`) directly against Turkish THP Class `600–699` Income Statement accounts and Class `740 / 760 / 770` Cost Reflection accounts (`741 / 761 / 771`), asserting:
     $$\sum_{d \in \text{USALI Schedules}} \text{Net Departmental Profit}_d - \sum_{u \in \text{Undistributed}} \text{Expense}_u \equiv \text{THP } (600 + 601 + 602 - 610 - 622 - 631 - 632) \quad (\Delta = 0.00\text{ TRY})$$

---

## 2. Category-by-Category Exhaustive Report Catalog (`Categories A through N`, `RPT-001` to `RPT-255`)

### Category A: Front Office, Arrivals, Departures, KBS & In-House Operations (`RPT-001` to `RPT-025`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-001` Manager Flash Report (*Yönetici Günlük Özet Raporu*)** | `metric_code`, `metric_name`, `actual_today`, `budget_today`, `stly_today`, `mtd_actual`, `mtd_budget`, `mtd_stly`, `ytd_actual`, `ytd_budget`, `full_year_forecast`, `variance_pct` | $\text{Occ}\% = \frac{\text{Sold Rooms}}{\text{Total Physical} - \text{OOO}}$; $\text{ADR} = \frac{\text{Room Rev Net}}{\text{Paid Rooms}}$; $\text{RevPAR} = \frac{\text{Room Rev Net}}{\text{Available Rooms}}$; $\text{TRevPAR} = \frac{\text{Total Resort Net Rev}}{\text{Available Rooms}}$; $\text{GOPPAR} = \frac{\text{GOP}}{\text{Available Rooms}}$ | `ch.fact_daily_manager_flash`, `fin_folio_postings`, `inv_category_day_ledger`, `fin_usali_thp_gl_entries` | `@business_date`, `@property_id`, `@currency_mode`, `@include_timeshare_owners`, `@include_lockoff_virtual` | `PDF`, `XLSX`, `CSV` | USALI Summary Operating Statement (`Sch 1–14`) $\equiv$ THP `600.01..600.09` Net of `610` |
| **`RPT-002` History & Forecast (`H&F`) 365-Day Rolling Horizon** | `stay_date`, `physical_cap`, `virtual_lockoff_cap`, `ooo_units`, `oos_units`, `definite_transient`, `definite_group`, `tentative_group`, `timeshare_owner_occ`, `rci_inbound`, `pax_adult`, `pax_child_0_6`, `pax_child_7_12`, `ro_cnt`, `bb_cnt`, `hb_cnt`, `fb_cnt`, `room_rev_net`, `adr_net`, `remaining_sellable` | $\text{Remaining Sellable} = \text{Physical Cap} - \text{OOO} - \text{Definite Sold} + \text{Overbook Allowance}$; $\text{Forecast Rev} = \text{OTB Net Rev} + \text{Unconstrained Pickup}_{M01} \times \text{BidPrice}$ | `ch.fact_pace_365_horizon`, `inv_category_day_ledger`, `pms_reservations`, `inv_unit_allocations` | `@date_from`, `@date_to`, `@unit_category_id`, `@segment_code`, `@include_tentative` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 Rooms Statistics (`Available vs Occupied Room Nights`) |
| **`RPT-003` Daily Trial Balance (*Günlük Mizan & Üçlü Defter Mutabakatı*)** | `ledger_class`, `opening_balance_try`, `debit_postings_today`, `credit_postings_today`, `net_movement_try`, `closing_balance_try`, `gl_control_account_code`, `gl_control_balance_try`, `reconciliation_delta_try` | $\Delta \text{Guest} + \Delta \text{Deposit} + \Delta \text{City} = \sum \text{Debits}_t - \sum \text{Credits}_t$; $\text{Delta} = \text{Folio Sub-Ledger} - \text{THP Control GL} \equiv 0.00\text{ TRY}$ | `fin_three_ledger_snapshots`, `fin_folio_postings`, `fin_usali_thp_gl_entries` | `@business_date`, `@as_of_timestamp`, `@ledger_layer` | `PDF`, `XLSX`, `CSV`, `BA/BS XML` | Guest Ledger $\leftrightarrow$ THP `108.90 / 120.01`; Deposit Ledger $\leftrightarrow$ THP `340.01`; City Ledger $\leftrightarrow$ THP `120.02` |
| **`RPT-004` Expected Arrivals Detailed Manifest** | `res_no`, `primary_guest_masked`, `vip_tier`, `unit_no`, `unit_type`, `eta_time`, `stay_nights`, `pax_str`, `board_code`, `allergy_flags`, `crib_smiling_babies_flag`, `transfer_flight_no`, `preauth_coverage_pct`, `kbs_precheck_status`, `knx_preheat_state` | $\text{PreAuth}\% = \frac{\text{Authorized Hold TRY}}{\text{Unpaid Stay Total} + \text{Incidental Buffer}} \times 100$; $\text{Preheat SLA} = \mathbb{I}(T_{\text{room}} \ge 22.0^\circ\text{C at } \text{ETA}-30\text{m})$ | `pms_reservations`, `pms_reservation_companions`, `inv_physical_units`, `ops_scada_geothermal_telemetry` | `@arrival_date`, `@vip_only`, `@block_code`, `@unassigned_only`, `@transfer_required` | `PDF`, `XLSX`, `CSV` | Operational Front Office Manifest (Zero GL impact until check-in) |
| **`RPT-005` Expected Departures & Late Check-Out Roster** | `res_no`, `unit_no`, `guest_name`, `scheduled_co_time`, `approved_late_co_time`, `late_co_fee_try`, `open_folio_balance_try`, `unreturned_ski_eq_cnt`, `unreturned_spa_robe_cnt`, `submeter_kwh_m3_unbilled_try`, `valet_ticket_state` | $\text{Exit Clearance} = (\text{Folio Bal} == 0) \land (\text{Unreturned Ski} == 0) \land (\text{Submeter Billed} == \text{TRUE})$ | `pms_reservations`, `fin_folios`, `ops_apartment_demirbas_manifests`, `ts_hoa_aidat_assessments` | `@departure_date`, `@open_balance_only`, `@late_checkout_only`, `@timeshare_only` | `PDF`, `XLSX`, `CSV` | Late Check-Out Fees $\rightarrow$ USALI Sch 1 (`Other Rooms Rev`) / THP `600.01.09` |
| **`RPT-006` In-House Guest & Companion Registry (*Konaklayan Misafir Listesi*)** | `unit_no`, `res_no`, `companion_id`, `full_name`, `nationality_iso`, `age_completed_months`, `age_bracket_code`, `board_code`, `wristband_uid`, `vehicle_plate`, `checkin_at`, `planned_checkout_at`, `kbs_ref_uuid` | $\text{Age}_{\text{mos}} = 12(Y_e - Y_b) + (M_e - M_b) - \mathbb{I}(D_e < D_b)$ (`P2-D01`) | `pms_reservation_companions`, `pms_reservations`, `pms_wristband_credentials`, `pms_kbs_transmission_outbox` | `@as_of_timestamp`, `@building_block`, `@board_code`, `@nationality` | `PDF`, `XLSX`, `CSV`, `MERNİS KBS XML` | Statutory Law No. 1774 Identity Register & USALI House Count |
| **`RPT-007` KBS (Jandarma / EGM) Reconciliation & Discrepancy Audit** | `unit_no`, `companion_id`, `masked_tckn_passport`, `tckn_checksum_valid`, `physical_presence_state`, `kbs_outbox_state`, `kbs_ack_timestamp`, `discrepancy_type`, `minutes_since_checkin`, `statutory_fine_risk_try` | $\text{Discrepancy} \in \{\text{MATCHED}, \text{MISSING\_TCKN}, \text{PENDING\_SEND}, \text{DEPARTED\_NOT\_CLEARED}, \text{IN\_KBS\_NOT\_IN\_PMS}\}$; $\text{SLA Breach} = \mathbb{I}(\Delta t_{\text{checkin}} > 15\text{m} \land \text{ack} == \text{NULL})$ | `pms_kbs_transmission_outbox`, `pms_reservation_companions`, `inv_unit_allocations` | `@business_date`, `@discrepancy_only`, `@authority_type` (`JANDARMA`/`POLIS`) | `PDF`, `XLSX`, `CSV`, `MERNİS KBS XML` | Law No. 1774 Art. 2 & Ek-1 Compliance Gate (`Zero-Tolerance Audit`) |
| **`RPT-008` High-Balance & Floor-Limit Exception Report** | `folio_id`, `unit_no`, `guest_name`, `window_no`, `total_debits_try`, `total_credits_try`, `net_unpaid_balance_try`, `active_preauth_try`, `floor_limit_try`, `coverage_ratio_pct`, `wristband_charge_paused` | $\text{Coverage}\% = \frac{\text{Active PreAuth} + \text{Cash Deposit}}{\text{Net Unpaid Balance}} \times 100$; $\text{Alert} = \mathbb{I}(\text{Net Unpaid} > 25,000\text{ TRY} \lor \text{Coverage}\% < 110\%)$ | `fin_folios`, `fin_folio_postings`, `pms_wristband_credentials`, `gov_constant_panel_parameters` | `@min_balance_try`, `@coverage_below_pct`, `@include_corporate_ar` | `PDF`, `XLSX`, `CSV` | THP `108.90` In-House Guest Receivable Exposure Control |
| **`RPT-009` Rate Variance & Manual Override Audit Report** | `res_no`, `unit_no`, `rate_code`, `published_bar_try`, `contracted_rate_try`, `posted_room_rate_try`, `variance_try`, `variance_pct`, `override_reason_code`, `created_by_staff`, `approved_by_l2_l3`, `maker_checker_id` | $\text{Variance TRY} = \text{Posted Rate} - \text{Published/Contracted Rate}$; $\text{Variance}\% = \frac{\text{Variance TRY}}{\text{Contracted Rate}} \times 100$ | `pms_reservations`, `fin_folio_postings`, `gov_maker_checker_proposals`, `crs_channel_rate_mappings` | `@business_date`, `@variance_threshold_pct`, `@staff_id`, `@unapproved_only` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 Transient/Group Rate Integrity vs THP `610.01` Discounts |
| **`RPT-010` Complimentary & House-Use Justification Report** | `res_no`, `unit_no`, `comp_type` (`COMP`/`HOUSE_USE`), `guest_or_exec_name`, `host_department_code`, `authorization_voucher_id`, `imputed_bar_value_try`, `imputed_konaklama_vergisi_try`, `kdv_self_supply_flag` | $\text{Imputed Tax Base} = \text{Cost Floor}_{\text{Unit}}$; checks Law No. 7194 Art. 9 *Konaklama Vergisi* exemptions (diplomatic/staff vs promotional comp) | `pms_reservations`, `fin_folio_postings`, `gov_maker_checker_proposals` | `@date_range`, `@comp_type`, `@department_code` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 Comp Rooms Count; Promotional Expense $\rightarrow$ THP `760.04` |
| **`RPT-011` No-Show, Late Cancellation & Penalty Retention Report** | `res_no`, `channel_code`, `guarantee_type`, `arrival_date`, `room_nights_lost`, `contracted_penalty_try`, `vcc_or_deposit_charged_try`, `ota_waiver_reported_flag`, `net_retained_penalty_try`, `einvoice_uuid` | $\text{Net Retained} = \text{Penalty Charged} - \text{Approved Waiver}$; reconciles OTA No-Show XML flag within 48h window to avoid illegitimate OTA commission billing | `pms_reservations`, `crs_ota_virtual_cards`, `crs_ota_commission_reconciliation`, `fin_gib_einvoice_outbox` | `@date_range`, `@channel_code`, `@uncollected_only` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | USALI Sch 1 (`No-Show & Cancellation Revenue`) / THP `600.01.08` & `679` |
| **`RPT-012` Walk-In & Same-Day Booking Audit** | `res_no`, `checkin_timestamp`, `unit_no`, `receptionist_id`, `walkin_bar_rate_try`, `charged_rate_try`, `payment_method`, `3ds_or_emv_chip_verified`, `kbs_instant_ack_sec` | $\text{Upsell Delta} = \text{Charged Rate} - \text{Base Category BAR}$; flags cash walk-ins lacking ID scan or deposit | `pms_reservations`, `fin_folio_postings`, `pms_kbs_transmission_outbox` | `@date_range`, `@receptionist_id`, `@cash_only` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 (`Transient Walk-In Segment`) / THP `600.01.01` |
| **`RPT-013` Mid-Stay Room Move & Upgrade Audit Log** | `move_id`, `res_no`, `moved_at`, `from_unit_no`, `from_cat`, `to_unit_no`, `to_cat`, `move_classification` (`MAINT_DEFECT`/`LOCKOFF_OPT`/`PAID_UPSELL`/`FREE_COMP_UPGRADE`), `daily_rate_delta_try`, `imputed_pool_comp_try`, `radius_coa_wifi_rebound` | If transient guest is upgraded free into a Timeshare Rental Pool villa (`P3-27`), $\text{Imputed Credit} = \text{ShadowRate}_{\text{Villa}}$ credited to Owner Pool, debited to `THP 760` | `inv_unit_allocations`, `pms_reservations`, `ts_rental_pool_consignments`, `gx_5651_wifi_worm_logs` | `@date_range`, `@move_classification`, `@staff_id` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 Upsell Revenue (`600.01.05`) vs Promo Expense (`760.04`) |
| **`RPT-014` Early Departure & Stay-Shortening Penalty Report** | `res_no`, `original_co_date`, `actual_co_date`, `nights_shortened`, `fplos_hurdle_violated_flag`, `recalculated_rate_delta_try`, `early_dep_fee_charged_try`, `ota_stayed_nights_synced` | $\text{Total Adjustment} = \sum_{t \in \text{Stayed}} (\text{BAR}_{\text{ActualLOS}, t} - \text{DiscountedRate}_{\text{OrigLOS}, t}) + \text{EarlyDepFee}$ (`WF-04`) | `pms_reservations`, `crs_modification_quarantine_queue`, `fin_folio_postings` | `@date_range`, `@channel_code`, `@hurdle_violated_only` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 (`Early Departure Fees`) / THP `600.01.08` |
| **`RPT-015` Companion Split-Arrival & Partial Check-Out Log** | `res_no`, `unit_no`, `companion_id`, `companion_name`, `master_ci_date`, `companion_actual_ci`, `companion_actual_co`, `stayed_nights_companion`, `board_recalc_delta_try`, `kbs_partial_co_xml_uuid` | $\Delta \text{Board}_{t} = \sum_{c \in \text{Present}(t)} \text{BoardTariff}(\text{AgeBracket}_c) - \text{BookedBoard}_t$ (`WF-02`) | `pms_reservation_companions`, `fin_folio_postings`, `pms_kbs_transmission_outbox` | `@date_range`, `@unit_no` | `PDF`, `XLSX`, `CSV`, `MERNİS KBS XML` | USALI Sch 1 & Sch 2 Package Board Allocation (`THP 600.01 / 600.02`) |
| **`RPT-016` Lock-Off Virtual Inventory Split & Combination Efficiency** | `parent_unit_id`, `child_2plus1_id`, `child_1plus0_id`, `days_sold_whole_3plus1`, `days_sold_split_both`, `days_sold_split_single`, `whole_unit_adr_try`, `combined_split_yield_try`, `extra_hk_turnover_cost_try`, `lockoff_net_premium_pct` | $\text{LockOff Premium}\% = \frac{(\text{Rev}_{2+1} + \text{Rev}_{1+0} - \text{Extra HK Cost}) - \text{ShadowRev}_{3+1}}{\text{ShadowRev}_{3+1}} \times 100$ | `inv_lockoff_dag_edges`, `inv_unit_allocations`, `fin_folio_postings`, `ops_hk_turnover_tasks` | `@date_range`, `@building_block` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 Rooms Yield Optimization & Sch 1 HK Variable Cost |
| **`RPT-017` Child-Bracket Age Verification & Revenue Leakage Prevented** | `res_no`, `companion_id`, `booked_declared_age_yrs`, `mrz_nfc_dob`, `exact_completed_months`, `booked_bracket`, `verified_bracket`, `daily_surcharge_try`, `stay_nights`, `total_recovered_rev_try`, `routed_window_no` | $\text{Recovered Rev} = (\text{Rate}(\text{Age}_{\text{mos}}) - \text{Rate}(\text{DeclaredAge})) \times \text{Nights}$ (`P2-D01`, `WF-03`) | `pms_reservation_companions`, `fin_folio_postings`, `gov_ast_rule_definitions` | `@date_range`, `@channel_code`, `@receptionist_id` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 & Sch 2 Recovered Extra-Person/Board Revenue (`THP 600.01/02`) |
| **`RPT-018` Front Desk Upsell Leaderboard & Incentive Statement** | `staff_id`, `staff_name`, `shift_count`, `eligible_checkins`, `room_upgrades_sold`, `early_ci_sold`, `late_co_sold`, `thermal_cure_addons_sold`, `gross_incremental_rev_try`, `conversion_rate_pct`, `incentive_commission_try` | $\text{Conversion}\% = \frac{\text{Upsold Check-Ins}}{\text{Eligible Check-Ins}} \times 100$; $\text{Commission} = \sum_k \text{NetUpsellRev}_k \times \text{TierRate}_k$ | `fin_folio_postings`, `pms_reservations`, `hr_employees_certifications` | `@payroll_month`, `@staff_id`, `@upsell_category` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 Payroll & Related (`Bonuses & Incentives`) / THP `740.01.05` |
| **`RPT-019` VIP, State Protocol (`INCOGNITO_ALIAS`) & Repeat Guest Dossier** | `res_no`, `display_alias_or_name`, `vip_code`, `incognito_protocol_level`, `lifetime_stays`, `lifetime_spend_try`, `past_dof_count`, `pillow_minibar_prefs`, `assigned_unit_no`, `adjacent_security_unit_no`, `gm_welcome_status` | Masks real name with `INCOGNITO_ALIAS` unless caller holds `L3_SECURITY_CHIEF` or `RING_0_EMERGENCY` (`P3-19`) | `pms_reservations`, `iam_master_identities`, `gov_iso_dof_capa_records` | `@arrival_date`, `@vip_tier`, `@incognito_only` | `PDF`, `XLSX` | Guest Relations Operational Briefing |
| **`RPT-020` Group Block Pickup, Wash & Attrition Cutoff Monitor** | `group_block_id`, `group_name`, `company_or_agency`, `cutoff_date`, `days_to_cutoff`, `contracted_room_nights`, `picked_up_room_nights`, `pickup_pct`, `allowed_wash_pct`, `billable_attrition_nights`, `attrition_penalty_try` | $\text{Billable Attrition} = \max\left(0, \; \text{Contracted} \times (1 - \text{Wash}\%) - \text{PickedUp}\right) \times \text{ContractADR}$ | `crs_tour_operator_allotments`, `pms_reservations`, `pos_mice_beo_versions` | `@date_range`, `@sales_manager_id`, `@at_risk_only` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 (`Group Attrition Revenue`) / THP `600.01.08` |
| **`RPT-021` Out-of-Order (`OOO`) & Out-of-Service (`OOS`) Revenue Loss Impact** | `unit_no`, `unit_category`, `status_type` (`OOO`/`OOS`), `reason_category`, `cmms_ticket_id`, `start_date`, `end_date`, `room_nights_blocked`, `campus_occ_pct_during_block`, `displaced_rev_loss_try` | $\text{Displaced Loss} = \sum_{t} \mathbb{I}(\text{CatOcc}_t \ge 95\%) \times \text{BidPrice}_{c, t}$ | `inv_unit_allocations`, `ops_cmms_work_orders`, `ch.fact_pace_365_horizon` | `@date_range`, `@status_type`, `@building_block` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 Available Room Night Deduction (`OOO reduces denominator`) |
| **`RPT-022` Wake-Up Call Execution & Missed-Call Welfare Log** | `call_id`, `unit_no`, `guest_name`, `scheduled_time`, `pbx_dial_attempts`, `answered_at`, `status` (`ANSWERED`/`NO_ANSWER_3X`/`RUNNER_DISPATCHED`), `welfare_check_staff_id`, `cleared_at` | $\text{Escalation Trigger} = (\text{Attempts} == 3 \land \text{Answered} == \text{FALSE}) \implies \text{Spawn Security/FO Runner Task}$ | `collab_entity_threads`, `pms_reservations`, `gx_security_patrols_contractors` | `@business_date`, `@unanswered_only` | `PDF`, `XLSX`, `CSV` | LQA Service Audit & Duty-of-Care Compliance |
| **`RPT-023` Lost & Found 90-Day Custody & TMK Art. 769 Register** | `item_id`, `found_at`, `found_location_unit`, `finder_staff_id`, `item_description`, `high_value_vault_flag`, `matched_res_no`, `custody_state` (`VAULT`/`SHIPPED_TO_GUEST`/`DONATED_90D`), `days_in_custody`, `chain_of_custody_hash` | Tracks statutory custody timeline under Turkish Civil Code (`TMK Art. 769–771`) with dual-signature vault release | `ops_hk_turnover_tasks`, `gov_immutable_audit_trail` | `@date_range`, `@custody_state`, `@high_value_only` | `PDF`, `XLSX`, `CSV` | Custody Control Register |
| **`RPT-024` Valet Vehicle Custody, Damage Inspection & EV Charging Revenue** | `valet_ticket_id`, `unit_no`, `license_plate`, `vehicle_make_model`, `checkin_damage_photos_cnt`, `key_cabinet_slot`, `ev_charger_kwh`, `ev_charging_fee_try`, `parking_fee_try`, `retrieval_sla_sec` | $\text{EV Rev} = \text{kWh}_{\text{dispensed}} \times \text{EPDK EV Tariff}$; $\text{Retrieval SLA} = t_{\text{delivered}} - t_{\text{requested}}$ | `pms_reservations`, `fin_folio_postings`, `ops_scada_geothermal_telemetry` | `@date_range`, `@ev_charged_only`, `@sla_breach_only` | `PDF`, `XLSX`, `CSV` | USALI Sch 4 (`Minor Operated — Parking & EV Charging`) / THP `600.04.06` |
| **`RPT-025` Gate ANPR Vehicle Entry/Exit & U-ETDS Bus Manifest Barrier Log** | `event_id`, `gate_id`, `timestamp`, `license_plate`, `vehicle_class`, `matched_entity_type` (`GUEST`/`OWNER`/`VENDOR`/`TOUR_BUS`), `uetds_sefer_ref_no`, `winter_tire_verified_flag`, `barrier_action` | Enforces `chk_uetds_gate_release` (`uetds_sefer_ref_no IS NOT NULL` for passenger buses) and Bolu Winter Tire Gate (`Nov 15 – Apr 15`) | `gx_security_patrols_contractors`, `pms_reservations` | `@date_range`, `@vehicle_class`, `@blocked_attempts_only` | `PDF`, `XLSX`, `CSV` | Ministry of Transport `U-ETDS` & Law No. 1618 TÜRSAB Compliance |

---

### Category B: Cashiering, Multi-Window Folios, AR, FX & Night Audit (`RPT-026` to `RPT-055`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-026` Cashier Shift Closure & Blind Drop Over/Short Report** | `shift_id`, `cashier_staff_id`, `outlet_or_desk`, `opened_at`, `closed_at`, `system_expected_try`, `system_expected_eur`, `system_expected_usd`, `blind_declared_try`, `blind_declared_eur`, `blind_declared_usd`, `over_short_try`, `cc_slip_total_try` | $\text{Over/Short} = \text{Blind Declared Physical Count} - (\text{Opening Float} + \text{Cash Receipts} - \text{Paid Outs} - \text{FX Payouts})$ | `fin_cashier_shifts`, `fin_folio_postings` | `@business_date`, `@cashier_id`, `@variance_only` | `PDF`, `XLSX`, `CSV` | Cash Vault (`THP 100.01/02`) vs Shortage/Overage (`THP 197 / 397`) |
| **`RPT-027` Rebate, Allowance, Void & Adjustment Forensic Report** | `posting_id`, `folio_id`, `unit_no`, `posting_time`, `trx_code`, `original_amount_try`, `rebate_allowance_try`, `reason_code`, `initiated_by_staff`, `approved_by_l3`, `linked_gib_iade_uuid`, `onvif_cctv_bookmark_url` | Enforces `Rule 3-bis`: zero destructive edits; every rebate requires an offsetting reversal entry + linked GİB *İade / Fiyat Farkı e-Fatura* (`P2-D02`) | `fin_folio_postings`, `fin_gib_einvoice_outbox`, `gov_immutable_audit_trail` | `@date_range`, `@trx_code`, `@approver_id`, `@min_amount_try` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | USALI Allowances (`Sch 1/2/3`) $\leftrightarrow$ THP `610.01 / 610.02` Sales Returns |
| **`RPT-028` Open Folios on Checked-Out / Post-Master (`PM`) Accounts** | `folio_id`, `account_type` (`DEPARTED_GUEST`/`PM_HOUSE_ACCOUNT`/`GROUP_MASTER`), `unit_or_pm_code`, `checkout_at`, `hours_open_post_co`, `debit_try`, `credit_try`, `net_open_balance_try`, `assigned_owner_staff` | $\text{Aging Hours} = \text{NOW}() - \text{checkout\_at}$; flags any `PM` account open $> 24\text{h}$ without L3 Finance authorization | `fin_folios`, `fin_folio_postings`, `pms_reservations` | `@as_of_timestamp`, `@account_type`, `@open_over_hours` | `PDF`, `XLSX`, `CSV` | THP `108.90` Unsettled Guest Ledger Clearance Gate |
| **`RPT-029` Deposit Ledger Liability & Unapplied Advance Payment Schedule** | `res_no`, `guest_or_agency`, `arrival_date`, `deposit_receipt_date`, `deposit_currency`, `original_deposit_amt`, `historical_fx_rate`, `deposit_balance_try`, `amortized_to_date_try`, `remaining_unapplied_try` | $\text{Remaining Deposit}_{t} = \text{Initial Deposit} - \sum_{\tau \le t} \text{Transferred to Guest/City Ledger}_{\tau}$ | `fin_folio_postings`, `fin_three_ledger_snapshots`, `pms_reservations` | `@as_of_timestamp`, `@arrival_month`, `@currency` | `PDF`, `XLSX`, `CSV` | THP `340.01` (*Alınan Sipariş Avansları*) Sub-Ledger Tie-Out |
| **`RPT-030` Foreign Currency Exchange (`Döviz Bozdurma`) & TCMB Valuation** | `fx_trx_id`, `timestamp`, `unit_no`, `guest_name`, `foreign_curr`, `foreign_amt`, `applied_hotel_buy_rate`, `tcmb_official_buy_rate`, `payout_try`, `realized_fx_gain_loss_try`, `unrealized_reval_try` | $\text{Realized FX Gain/Loss} = \text{Foreign Amt} \times (\text{Settlement FX} - \text{Locked Posting FX})$ (`WF-05`) | `fin_folio_postings`, `fin_cashier_shifts`, `fin_usali_thp_gl_entries` | `@date_range`, `@currency_code`, `@cashier_id` | `PDF`, `XLSX`, `CSV` | THP `100.02` (`Döviz Kasası`) & `646 / 656` (`Kambiyo Kâr/Zararları`) |
| **`RPT-031` Daily Credit Card Settlement by Bank, POS Terminal & Installment (`Taksit`)** | `settlement_id`, `acquiring_bank`, `gmp3_terminal_id`, `batch_no`, `card_brand`, `installment_count`, `gross_slip_try`, `contracted_mdr_comm_pct`, `expected_comm_try`, `expected_valor_date`, `net_expected_bank_credit_try` | $\text{Net Expected} = \text{Gross Slip} \times (1 - \text{MDR}_{\text{bank, taksit}})$; $\text{Valor Date} = \text{Trx Date} + \Delta d_{\text{valor}}$ | `fin_bank_pos_valor_settlements`, `fin_folio_postings` | `@date_range`, `@acquiring_bank`, `@installment_count` | `PDF`, `XLSX`, `CSV` | THP `108.01` (*Kredi Kartı Slipleri*) $\rightarrow$ `102` (*Bankalar*) & `780` (*Finansman*) |
| **`RPT-032` OTA Virtual Credit Card (`VCC`) Uncharged & Expiring Balance Alert** | `vcc_id`, `res_no`, `channel_name` (`Expedia EVC`/`Booking VCC`/`Hotelbeds`), `vcc_activation_date`, `vcc_expiry_date`, `days_to_expiry`, `authorized_vcc_limit`, `charged_to_date`, `uncharged_remaining_balance`, `window_1_balance` | $\text{Uncharged Risk} = \text{Authorized VCC Limit} - \text{Charged Amount}$; alerts at $T_{\text{expiry}} - 7\text{d}$ (`RPT-023` in summary) | `crs_ota_virtual_cards`, `fin_folios`, `pms_reservations` | `@expiry_within_days`, `@channel_code`, `@uncharged_only` | `PDF`, `XLSX`, `CSV` | THP `108.05` (`OTA Sanal Kart Alacakları`) Collection Protection |
| **`RPT-033` City Ledger (`Cari Hesap`) 30/60/90/120+ Day Aging & Credit Limit** | `ar_account_id`, `company_or_agency_name`, `tax_vkn`, `credit_limit_try`, `current_0_30_try`, `aging_31_60_try`, `aging_61_90_try`, `aging_91_120_try`, `aging_120_plus_try`, `total_ar_balance_try`, `limit_utilization_pct`, `booking_block_active` | $\text{Total AR} = \sum_{b \in \text{Buckets}} \text{Bucket}_b$; $\text{Util}\% = \frac{\text{Total AR} + \text{In-House Unbilled Window 1}}{\text{Credit Limit}} \times 100$ | `fin_city_ledger_accounts`, `fin_gib_einvoice_outbox`, `fin_three_ledger_snapshots` | `@as_of_date`, `@account_type`, `@over_limit_only`, `@overdue_only` | `PDF`, `XLSX`, `CSV`, `BA/BS XML` | THP `120.02` (*Acenta ve Kurumsal Alıcılar*) & `128 / 129` Doubtful AR |
| **`RPT-034` Travel Agency Voucher-to-Invoice Reconciliation Matrix** | `voucher_no`, `agency_name`, `res_no`, `guest_name`, `voucher_room_type`, `voucher_eb_tier`, `voucher_net_amt`, `system_computed_amt`, `rate_discrepancy_try`, `eb_advance_recoupment_try`, `gib_efatura_uuid` | $\text{Invoice Payable} = \text{System Verified Stay} - \text{EB Advance Amortization}_{\text{30–50\%}} \pm \text{Kur Farkı}_{\text{KDV 24/c}}$ (`P3-04`) | `pms_reservations`, `crs_tour_operator_allotments`, `fin_gib_einvoice_outbox` | `@agency_id`, `@departure_date_range`, `@discrepancy_only` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | THP `120.02` vs `340.02` (*Tur Operatörü EB Avans Mahsubu*) |
| **`RPT-035` Package Unbundling & USALI Departmental Allocation Journal** | `res_no`, `stay_date`, `package_code` (`HB`/`FB`/`THERMAL_CURE`/`MICE_DDP`), `gross_package_try`, `net_rooms_alloc_try`, `net_breakfast_alloc_try`, `net_dinner_alloc_try`, `net_spa_ftr_alloc_try`, `kdv_10_try`, `kdv_20_try`, `kdv_0_code351_try`, `konaklama_vergisi_2_try` | Deterministic reverse tax calculation (`P3-26`, `P3-02`): $\text{Net} = \text{ROUND}(\text{Gross} / 1.12, 2)$ for Room/Board; isolates `0% KDV` FTR procedures to `Window 3` | `fin_folio_postings`, `fin_usali_thp_gl_entries`, `gov_ast_rule_definitions` | `@business_date`, `@package_code`, `@department_code` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 (`Rooms`), Sch 2 (`F&B`), Sch 3 (`Spa`) $\leftrightarrow$ THP `600.01/02/03` |
| **`RPT-036` Wristband Float, Prepaid Top-Up & Unspent Balance Liability** | `wristband_uid`, `res_no`, `holder_name`, `age_tier`, `online_credit_limit_try`, `desfire_offline_purse_try`, `prepaid_topup_try`, `spent_pos_try`, `spent_market_try`, `spent_kapali_sokaklar_try`, `unspent_refundable_try` | $\text{Total Exposure} = \text{Online Spent} + \text{Offline Purse}_{\le 750\text{ TRY}}$ (`P2-C01`); reconciles prepaid unspent float at checkout | `pms_wristband_credentials`, `fin_folio_postings` | `@as_of_timestamp`, `@active_only`, `@unrefunded_departed_only` | `PDF`, `XLSX`, `CSV` | THP `340.09` / `336.05` (*Bileklik Ön Ödeme Emanet Hesabı*) |
| **`RPT-037` Automated Chargeback (`Ters İbraz`) Defense Evidence Register** | `dossier_id`, `bank_case_ref`, `res_no`, `trx_date`, `disputed_amt_try`, `reason_code`, `3ds_cryptogram_present`, `mrz_nfc_scan_present`, `kbs_police_ack_present`, `salto_door_logs_cnt`, `submission_deadline`, `outcome_status` | Compiles 6-point cryptographic proof bundle in $<60\text{s}$ (`WF-10`) to win acquiring bank disputes | `fin_chargeback_defense_dossiers`, `fin_bank_pos_valor_settlements` | `@date_range`, `@acquiring_bank`, `@outcome_status` | `PDF`, `XLSX` | THP `108.99` (*İtirazlı Kredi Kartı Slipleri*) |
| **`RPT-038` Multi-Window Folio Routing & TİTCK Pharma Congress Firewall Audit** | `congress_block_id`, `pharma_sponsor_name`, `res_no`, `hcp_doctor_name`, `window_1_sponsor_sgl_try`, `window_2_hcp_companion_diff_try`, `window_2_extras_minibar_try`, `blocked_sponsor_leakage_cnt`, `titck_compliant_xml_flag` | Enforces `P3-03`: bills strictly contracted `SGL` rate to Sponsor (`Window 1`), routes `DBL - SGL` (`Refakatçi Farkı`) and extras to Doctor (`Window 2`), strips non-HCP names from UBL XML | `fin_folios`, `fin_folio_routing_rules`, `fin_gib_einvoice_outbox` | `@congress_block_id`, `@pharma_sponsor`, `@date_range` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | Ministry of Health *TİTCK* Congress Transparency & THP `600.01.03` |
| **`RPT-039` Night Audit 20-Step Execution Certificate & Merkle Seal Log** | `business_date`, `audit_run_id`, `started_at`, `completed_at`, `duration_sec`, `step_01_pos_closed`, `step_07_kbs_parity`, `step_14_room_tax_posted`, `step_18_three_ledger_zero_var`, `merkle_root_sha256`, `auditor_staff_id` | Verifies all 20 Night Audit steps completed with `0.00 TRY` Three-Ledger variance and cryptographic SHA-256 chain continuity (`WF-07`) | `fin_three_ledger_snapshots`, `gov_immutable_audit_trail`, `gov_temporal_cushion_periods` | `@date_range`, `@auditor_id` | `PDF`, `XLSX`, `CSV` | Statutory Daily Closure Certificate (`VUK Art. 219`) |
| **`RPT-040`..`RPT-055` Extended Cashiering, Folio & Night Audit Reports** | *Includes:* **`RPT-040`** *Split-Stay OTA Extension Window Segregation (`P3-21`)*; **`RPT-041`** *GİB e-Fatura `TICARI` 8-Day Rejection Countdown Tracker*; **`RPT-042`** *GİB e-Arşiv & e-Adisyon Real-Time Matching Audit*; **`RPT-043`** *Paid-Out (`Kasadan Ödeme`) & Guest Cash Advance Register*; **`RPT-044`** *Tax-Inclusive Gross-to-Net Sub-Cent Rounding Audit (`P3-26`)*; **`RPT-045`** *Temporal Cushion Soft-Close Adjustment Delta Report (`Rule 12`)*; **`RPT-046`** *Advance Deposit FX *Kur Farkı* Invoice Schedule (`P3-04`)*; **`RPT-047`** *Electronic Stamp Tax Register (*Elektronik Damga Vergisi Defteri — 9.48‰ / 1.89‰*, `P3-06`)*; **`RPT-048`** *Returnable Container & Carboy Deposit Ledger (*Depozitolu Kap Defteri*, `P3-51`)*; **`RPT-049`** *Tourist Tax-Free & KDV 13/l 0% VAT Exemption Register (`P3-02`)*; **`RPT-050`** *Unbilled Utility Sub-Meter Folio Posting Audit*; **`RPT-051`** *Group Master Folio Cross-Transfer Reconciliation*; **`RPT-052`** *POS-to-PMS Room Charge Interface Integrity Report*; **`RPT-053`** *Credit Card Pre-Authorization Release & Partial Capture Log (`P3-45`)*; **`RPT-054`** *Bad Debt Write-Off (*Şüpheli Alacak Karşılığı*) Dossier*; **`RPT-055`** *Nightly Revenue Journal Voucher (`Mahsup Fişi`) Preview*. | Deterministic SQL projections over `fin_folios`, `fin_folio_postings`, `fin_gib_einvoice_outbox`, `fin_usali_thp_gl_entries`, and `gov_temporal_cushion_periods` | `fin_*`, `pms_*`, `gov_*` | `@business_date`, `@date_range`, `@window_no`, `@tax_code`, `@ledger_layer` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML`, `BA/BS XML` | Full tie-out across THP `100`, `102`, `108`, `120`, `126`, `326`, `340`, `360`, `391`, `600`, `610` |

---

### Category C: Channel Manager (CRS), OTA Parity, Tour Operators & AI Total-RMS (`RPT-056` to `RPT-075`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-056` Source of Business & Channel Production Matrix** | `channel_id`, `channel_name`, `room_nights`, `gross_room_rev_try`, `ota_commission_try`, `net_room_rev_try`, `ancillary_fnb_spa_rev_try`, `net_trevpar_contribution_try`, `acquisition_cost_pct`, `cancel_rate_pct` | $\text{Net Channel Margin} = \text{Gross Room Rev} - \text{OTA Commission} - \text{VCC MDR} + \text{Ancillary Margin}$ | `ch.fact_channel_production`, `pms_reservations`, `crs_distribution_channels`, `fin_folio_postings` | `@date_range`, `@channel_type`, `@unit_category` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 (`Commissions & Reservation Expenses`) / THP `760.02` |
| **`RPT-057` Market Segment Production & GOPPAR Contribution** | `segment_code` (`TRANSIENT_BAR`/`OTA_PROMO`/`TOUR_OP_EB`/`TIMESHARE_OWNER`/`RCI_EXCHANGE`/`MICE_CORP`/`HEALTH_FTR`/`SPORTS_CAMP`), `rn_sold`, `pax_nights`, `adr_net`, `fnb_spend_per_pax`, `spa_spend_per_pax`, `variable_hk_cost`, `goppar_try` | $\text{GOPPAR}_s = \frac{\text{Net Room}_s + \text{Net F\&B Margin}_s + \text{Net Spa Margin}_s - \text{Variable Turnover Cost}_s}{\text{Available Room Nights}}$ | `ch.fact_segment_goppar`, `pms_reservations`, `fin_folio_postings`, `ops_hk_turnover_tasks` | `@date_range`, `@segment_code`, `@include_owners` | `PDF`, `XLSX`, `CSV` | USALI 12th Ed. Departmental Contribution to GOP |
| **`RPT-058` Geographic & Nationality Origin (*TÜİK Turizm İstatistikleri*)** | `country_iso3`, `province_city_tr`, `arrivals_pax`, `overnight_stays_pax`, `room_nights`, `alos_days`, `room_rev_try`, `health_tourism_pax_cnt`, `tuik_xml_ready_flag` | $\text{ALOS} = \frac{\text{Total Overnight Stays}}{\text{Total Arrivals}}$; formatted for monthly TÜİK & Ministry of Culture and Tourism statutory submission | `pms_reservation_companions`, `pms_reservations` | `@month_year`, `@country_iso3`, `@domestic_city` | `PDF`, `XLSX`, `CSV` | Statutory TÜİK & Ministry Tourism Statistics |
| **`RPT-059` Booking Lead-Time & On-The-Books (`OTB`) Pickup Pace** | `stay_date`, `dow`, `otb_rn_today`, `pickup_last_24h`, `pickup_last_7d`, `pickup_last_30d`, `stly_otb_same_leadtime`, `pace_var_rn`, `pace_var_rev_try`, `em_unconstrained_demand` | $\text{Pace Variance} = \text{OTB}(t, \Delta L) - \text{OTB}_{\text{STLY}}(t - 364, \Delta L)$ | `ch.fact_booking_pace_snapshots`, `pms_reservations` | `@stay_date_range`, `@as_of_lead_date`, `@segment_code` | `PDF`, `XLSX`, `CSV` | Revenue Management Pace & Forecast Analytics |
| **`RPT-060` AI Total-RMS Bid-Price (`\pi_{c,t}`) & 14-Bit `FPLOS` Hurdle Audit** | `stay_date`, `unit_category`, `remaining_cap`, `em_unconstrained_mean`, `shadow_bid_price_try`, `owner_parity_floor_try`, `published_open_rate_try`, `fplos_14bit_string`, `midweek_cure_bundle_active` | $\text{Accept}(\text{Arrival } t, \text{LOS } k) \iff \sum_{\tau=t}^{t+k-1} \text{NetContribution}_{\tau} \ge \sum_{\tau=t}^{t+k-1} \pi_{c, \tau}$ and $\text{Rate} \ge \text{Owner Parity Floor}$ (`P3-24`) | `crs_channel_rate_mappings`, `ai_recommendations`, `inv_category_day_ledger` | `@date_range`, `@unit_category` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 Yield Optimization Governance |
| **`RPT-061` OTA Commission Reconciliation & Dispute Savings Ledger** | `channel_name`, `billing_month`, `ota_claimed_rn`, `pms_actual_stayed_rn`, `no_show_waived_cnt`, `invalid_card_cnt`, `shortened_stay_cnt`, `ota_claimed_comm_eur`, `pms_verified_comm_eur`, `disputed_savings_try` | $\text{Verified Comm} = \sum_{r \in \text{Stayed}} \text{ActualStayedRev}_r \times \text{Comm}\%$; auto-exports OTA extranet dispute CSV before monthly auto-debit cutoff | `crs_ota_commission_reconciliation`, `pms_reservations` | `@billing_month`, `@channel_id`, `@disputed_only` | `PDF`, `XLSX`, `CSV` | THP `760.02` (*OTA Komisyon Giderleri*) Expense Recovery |
| **`RPT-062` Rate Parity Undercut & Wholesale B2B Leakage Incident Log** | `scrape_id`, `scraped_at`, `check_in_date`, `unit_category`, `direct_web_rate_try`, `undercutting_channel`, `undercut_rate_try`, `undercut_pct`, `suspected_b2b_wholesaler`, `test_booking_voucher_trace`, `stop_sale_triggered` | $\text{Undercut}\% = \frac{\text{Direct Rate} - \text{Scraped OTA Rate}}{\text{Direct Rate}} \times 100$; traces unauthorized B2B bedbank rate stripping | `crs_distribution_channels`, `crs_channel_rate_mappings` | `@date_range`, `@min_undercut_pct`, `@channel_name` | `PDF`, `XLSX`, `CSV` | Direct Channel Parity Protection |
| **`RPT-063` Promotion Stacking Firewall & Net-ADR Floor Breach Prevention** | `quote_or_res_id`, `channel_code`, `base_bar_try`, `eb_discount_pct`, `geo_discount_pct`, `free_night_ratio`, `mobile_genius_pct`, `raw_stacked_rate_try`, `hard_mvc_floor_try`, `final_clamped_rate_try`, `prevented_loss_try` | Enforces $\text{Rate}_{\text{net}} = \max(\text{Floor}_{\text{RoomClass}}, \text{StackedRate})$ (`Formula 3`) so compound OTA/Tour Op discounts never breach variable cost | `crs_channel_rate_mappings`, `pms_reservations`, `gov_constant_panel_parameters` | `@date_range`, `@channel_code`, `@clamped_only` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 Net ADR Floor Enforcement |
| **`RPT-064` Tour Operator Allotment (`Kontenjan`), Release (`Opsiyon`) & EB Name-Swap Audit** | `contract_id`, `tour_operator`, `stay_date`, `contracted_allotment_rn`, `release_days`, `picked_up_rn`, `released_unsold_rn`, `eb1_45pct_rn`, `name_swap_attempts_blocked`, `re_priced_to_bar_try` | Blocks primary guest identity swaps after EB cutoff (`Levenshtein > 2`, `P3-22`) and re-prices speculative rooming-list swaps to current BAR | `crs_tour_operator_allotments`, `pms_reservations`, `gov_immutable_audit_trail` | `@tour_operator_id`, `@stay_date_range`, `@blocked_swaps_only` | `PDF`, `XLSX`, `CSV` | B2B Tour Operator Contract Governance |
| **`RPT-065`..`RPT-075` Additional CRS, Metasearch, CRO Call Center & RMS Reports** | *Includes:* **`RPT-065`** *Midweek (`Mon–Thu`) Thermal Cure Orphan-Night Pairing Yield*; **`RPT-066`** *MICE & Sports Camp `BlockBuster` Total-GOP Displacement Analysis*; **`RPT-067`** *Google Hotel Ads, Meta & TripAdvisor Metasearch ROAS*; **`RPT-068`** *Airbnb/Vrbo Cleaning Fee Isolation & 14-Day Clawback Escrow (`P3-23`)*; **`RPT-069`** *CRO Call Center `444/0850` Agent Conversion, CTI Screen-Pop Latency (`<200ms`) & Abandon Rate*; **`RPT-070`** *3-Tier WhatsApp Interactive Quote Card (`Good/Better/Best`) Click-to-Book Funnel*; **`RPT-071`** *İYS (*İleti Yönetim Sistemi*) Pre-Dial Consent Firewall & Blocked Outbound Call Log*; **`RPT-072`** *Booking Engine Regret, Denial & Unconstrained Demand Reconstruction Log*; **`RPT-073`** *Counter-Signed B2B Stop-Sale Transmission & Override Penalty Audit*; **`RPT-074`** *Length-of-Stay (`ALOS`) & Day-of-Week Occupancy Heatmap*; **`RPT-075`** *CRS 2-Way XML Sync Latency (`<3s`) & Circuit-Breaker Quarantine Log*. | Full OLTP + ClickHouse analytical rollups across `crs_*`, `pms_*`, and `ai_*` | `crs_*`, `pms_*`, `ch.fact_*` | `@date_range`, `@channel_id`, `@agent_id`, `@campaign_code` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 & Marketing/Sales Undistributed (`THP 760`) |

---

### Category D: Deeded Timeshare (*Devremülk*), ClubPoints, Rental Pool & RCI Exchange (`RPT-076` to `RPT-100`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-076` 4D Fractional Inventory Master Status (*Blok × Daire × 52 Hafta*)** | `deed_id`, `block_code`, `unit_no`, `unit_type`, `week_no` (`1..52`), `season_color` (`RED`/`WHITE`/`BLUE`), `parity_mode` (`ANNUAL`/`ODD`/`EVEN`), `ownership_state` (`SOLD_DEEDED`/`DEVELOPER_UNSOLD`/`MAINT_WEEK_W16_W45`/`ROFR_TREASURY`), `tapu_cilt_sayfa`, `encumbrance_state` (`CLEAR`/`IPOTEK`/`HACIZ`/`COURT_INJUNCTION`) | $\sum_{b, u, w} \text{Fraction}_{b, u, w} = \text{Total Campus Fractional Capacity}$; enforces `P3-29` (*TMK 640 Heir Unanimity*) and `P3-30` (*Family Court Injunction Freeze*) | `ts_fractional_deeds`, `inv_physical_units`, `ts_contracts_6502` | `@block_code`, `@week_no`, `@season_color`, `@ownership_state`, `@encumbrance_state` | `PDF`, `XLSX`, `CSV` | Developer Real Estate Inventory (`THP 152 / 153`) & Tapu Registry |
| **`RPT-077` Annual Owner Usage Election & 90-Day Banking Cutoff Report** | `election_year`, `deed_id`, `owner_id`, `week_no`, `cutoff_date_t_minus_90d`, `elected_option` (`OWNER_OCCUPY`/`SPLIT_3_PLUS_4`/`CLUBPOINTS`/`RENTAL_POOL`/`RCI_II_SPACEBANK`/`DEFAULT_UNCONFIRMED`), `aidat_clearance_verified`, `senet_clearance_verified` | Blocks `CLUBPOINTS`, `RENTAL_POOL`, or `RCI` banking if `aidat_arrears_try > 0` or `overdue_senet_count > 0` (`WF-13`) | `ts_owner_annual_elections`, `ts_fractional_deeds`, `ts_hoa_aidat_assessments` | `@election_year`, `@elected_option`, `@week_no`, `@blocked_by_debt_only` | `PDF`, `XLSX`, `CSV` | Owner Inventory Allocation vs Transient Release |
| **`RPT-078` ClubPoints Issuance, Redemption, Expiration & IFRS 15 Liability Roll-Forward** | `period_month`, `opening_points_bal`, `opening_deferred_liab_try`, `points_minted`, `minted_liab_added_try`, `points_redeemed_rooms`, `points_redeemed_spa_fnb`, `redeemed_rev_recognized_try`, `points_expired_breakage`, `breakage_rev_try`, `closing_points_bal`, `closing_deferred_liab_try` | $\text{Closing Liab}_t = \text{Opening Liab}_t + \text{Minted}_t \cdot v_{\text{pt}} - \text{Redeemed}_t \cdot v_{\text{pt}} - \text{Expired Breakage}_t \cdot v_{\text{pt}}$ (IFRS 15 Standalone Selling Price recognition) | `ts_clubpoints_ledger`, `fin_usali_thp_gl_entries`, `mp_intercompany_clearing_ledger` | `@period_month`, `@owner_tier`, `@property_id` | `PDF`, `XLSX`, `CSV` | THP `380 / 480` (*Gelecek Aylara/Yıllara Ait Gelirler*) $\rightarrow$ `600` Recognized Revenue |
| **`RPT-079` Rental Pool (*Kiralama Havuzu*) Consignment Performance & Owner Payout** | `consignment_id`, `deed_id`, `owner_name`, `week_no`, `transient_nights_sold`, `gross_room_rev_try`, `ota_commission_deduction_try`, `turnover_cleaning_deduction_try`, `narven_mgmt_fee_try`, `gmsi_stopaj_or_kdv_mode`, `withholding_tax_try`, `aidat_auto_offset_try`, `net_owner_payout_try` | Supports `MODE_1_AGENCY_COMMISSION` (`20% KDV` invoice) and `MODE_2_SUBLEASE_GIDER_PUSULASI` (`20% GVK 94/5 Stopaj`) (`P3-07`); holds 14-day Airbnb clawback escrow (`P3-23`) | `ts_rental_pool_consignments`, `ts_hoa_aidat_assessments`, `fin_gib_einvoice_outbox` | `@settlement_month`, `@week_no`, `@tax_mode`, `@offset_to_aidat_only` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | THP `329.05` (*Kiralama Havuzu Malik Cari*) & `600.04.02` Management Fee |
| **`RPT-080` RCI / Interval International (`II`) Spacebank & Inbound Exchange Balance** | `exchange_network` (`RCI`/`II`), `outbound_weeks_deposited`, `total_tpu_generated`, `inbound_exchange_bookings`, `inbound_room_nights`, `exchange_guest_ancillary_spend_try`, `inbound_utility_submeter_billed_try`, `net_exchange_balance_weeks` | Routes check-in/out `kWh/m³` utility sub-meter delta strictly to Inbound RCI Guest `Window 2` (`P3-34`), never to depositing owner | `ts_rci_ii_spacebank_deposits`, `pms_reservations`, `fin_folio_postings` | `@date_range`, `@exchange_network`, `@season_color` | `PDF`, `XLSX`, `CSV` | USALI Sch 4 Exchange Fee & Ancillary Spend |
| **`RPT-081` Official Secondary Resale (*İkinci El Devir*) Board & 15-Day ROFR Audit** | `listing_id`, `deed_id`, `seller_owner_id`, `buyer_prospect_id`, `listed_price_try`, `developer_primary_floor_try`, `discount_vs_primary_pct`, `rofr_window_expiry`, `rofr_decision` (`WAIVED`/`EXERCISED_BUYBACK`), `aidat_deducted_at_escrow_try`, `resale_transfer_fee_try`, `scheduled_cutover_date` | Enforces 15-day ROFR (`WF-16`) and blocks mid-stay `devir_tarihi` transfer until `checkout_date + 1` (`P3-20`) | `ts_secondary_resale_listings`, `ts_fractional_deeds`, `ts_hoa_aidat_assessments` | `@date_range`, `@rofr_decision`, `@season_color` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | Resale Commission $\rightarrow$ THP `600.04.05`; ROFR Buyback $\rightarrow$ THP `153` |
| **`RPT-082`..`RPT-100` Extended Timeshare Inventory, Split-Week & Exchange Reports** | *Includes:* **`RPT-082`** *Biennial/Triennial (`Tek/Çift Yıl`) Parity Compliance Audit (`P3-36`)*; **`RPT-083`** *Split-Week (`3-Night Weekend + 4-Night Midweek`) Utilization & Cleaning Recovery*; **`RPT-084`** *Floating-Week Lottery Fairness-Weighted Priority Score Audit (`P3-33`)*; **`RPT-085`** *Guest Certificate (*Misafir Sertifikası*) Issuance & Commercial Sub-Lease Detection*; **`RPT-086`** *Deceased Owner (*Vefat / Veraset İlamı*) TMK Art. 640 Heir Unanimity Tracker (`P3-29`)*; **`RPT-087`** *Family Court Injunction (*İhtiyati Tedbir*) Frozen Deeds Register (`P3-30`)*; **`RPT-088`** *Annual Maintenance Week (`W16` Spring / `W45` Autumn) Deep-Refurbishment Completion*; **`RPT-089`** *Inter-Property ClubPoints Redemption Clearing (`Property A vs Property B`)*; **`RPT-090`** *Owner Upgrade/Trade-In (`1+1 -> 2+1 / 3+1`) Equity Rollover Ledger*; **`RPT-091`..`RPT-100`** *Owner Retention, Referral Leaderboard, Ancillary Wallet Spend, Bonus Week Allocation & Timeshare Occupancy vs Transient Mix*. | Complete 4D fractional analytics across `ts_*`, `inv_*`, and `pms_*` | `ts_*`, `inv_*`, `pms_*` | `@year`, `@block_code`, `@season_color`, `@owner_tier` | `PDF`, `XLSX`, `CSV` | USALI Sch 4 & Timeshare Deferred Revenue / Equity Schedules |

---

### Category E: KMK HOA (*Aidat*), Utility Sub-Metering, Timeshare Sales CRM, 6502 *Cayma*, *Senet* & *İcra* (`RPT-101` to `RPT-125`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-101` Annual *Aidat* (HOA Maintenance Fee) Assessment, Collection & KMK Art. 20 Penalty Aging** | `assessment_id`, `deed_id`, `owner_id`, `fiscal_year`, `tranche_type` (`ANNUAL_REGULAR`/`EK_ISLETME_PROJESI_P3_32`), `principal_assessed_try`, `paid_principal_try`, `unpaid_principal_try`, `due_date`, `days_overdue`, `raw_5pct_monthly_calc_try`, `statutory_capped_penalty_try`, `total_payable_try`, `reservation_lock_active` | **KMK Art. 20 Statutory Cap (`P2-F03`, `Formula 7`):** $\text{Penalty}(t) = \min\left(\text{Principal}_{\text{unpaid}}, \; \text{Principal}_{\text{unpaid}} \times 0.05 \times \frac{\text{DaysLate}(t)}{30}\right)$ | `ts_hoa_aidat_assessments`, `ts_hoa_late_penalties`, `ts_fractional_deeds` | `@fiscal_year`, `@tranche_type`, `@overdue_days_min`, `@block_code` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | HOA Operating Fund (`THP 120.05 / 340.05`) & Late Fee Income (`THP 642 / 602`) |
| **`RPT-102` Stay-Based Utility Sub-Metering (`kWh` Electricity / `m³` Thermal & Water) Audit** | `stay_id`, `unit_no`, `deed_or_res_id`, `checkin_at`, `checkout_at`, `elec_start_kwh`, `elec_end_kwh`, `elec_delta_kwh`, `thermal_start_mwh`, `thermal_end_mwh`, `thermal_delta_mwh`, `water_delta_m3`, `shared_riser_prorata_flag`, `kmk_tariff_billed_try`, `block_master_meter_var_pct` | $\text{Utility Bill} = \sum_{u \in \{\text{kWh}, \text{MWh}, \text{m}^3\}} (\text{Meter}_{\text{end}, u} - \text{Meter}_{\text{start}, u}) \times \text{KMK Cost Tariff}_u$; applies heated-area $\times$ occupied-hour split if Lock-Off shares a riser (`P3-09`) | `ts_hoa_aidat_assessments`, `ops_scada_geothermal_telemetry`, `fin_folio_postings` | `@date_range`, `@block_code`, `@shared_riser_only`, `@variance_above_pct` | `PDF`, `XLSX`, `CSV` | Utility Cost Recovery (`THP 740.03` Offset / KMK Pass-Through) |
| **`RPT-103` KMK Annual General Assembly (*Kat Malikleri Kurulu*) Quorum & Proxy Cap Certificate** | `assembly_id`, `meeting_date`, `total_campus_shares` (`7,200`), `total_arsa_payi`, `in_person_shares_present`, `proxy_shares_present`, `total_quorum_pct`, `proxy_holder_id`, `delegated_shares_raw`, `kmk_art31_5pct_cap` (`360`), `accepted_voting_shares`, `rejected_excess_proxies` | **KMK Art. 31 Proxy Cap (`Formula 8`, `WF-15`):** $\text{MaxVotes}_{\text{Proxy}}(p) = \min(\lfloor 0.05 \times N_{\text{TotalShares}} \rfloor, V_{\text{delegated}}(p))$ when $N > 40$ (`40%` for single-unit co-owners) | `ts_kmk_general_assembly_votes`, `ts_fractional_deeds`, `iam_master_identities` | `@assembly_id`, `@proxy_holder_id`, `@capped_proxies_only` | `PDF`, `XLSX`, `CSV` | Statutory KMK Art. 30–31 General Assembly Legal Validity Certificate |
| **`RPT-104` Timeshare Sales Tour Funnel & OPC Source Attribution Report** | `campaign_or_opc_booth`, `opc_promoter_id`, `leads_generated`, `tour_bus_arrivals`, `qualified_tours_60m`, `liner_presentations`, `to_closer_handovers`, `gross_contracts_signed`, `cayma_14d_rescissions`, `net_post_cayma_contracts`, `net_closing_pct`, `gift_voucher_cost_try`, `cps_cost_per_net_sale_try` | $\text{Net Closing}\% = \frac{\text{Signed} - \text{Cayma Rescissions}}{\text{Qualified Tours}} \times 100$; $\text{CPS} = \frac{\text{OPC Comm} + \text{Tour Bus} + \text{Gift Vouchers}}{\text{Net Contracts}}$ | `ts_sales_tours_opc_leads`, `ts_contracts_6502`, `ts_sales_commissions_clawbacks` | `@date_range`, `@opc_booth_location`, `@sales_team_id` | `PDF`, `XLSX`, `CSV` | Timeshare Marketing & Sales Cost (`THP 760.10`) |
| **`RPT-105` 14-Day *Cayma Hakkı* (Right of Withdrawal) Escrow & Zero-Payment Monitor (`P2-F01`)** | `contract_id`, `buyer_name`, `contract_signed_date`, `cooling_off_unlock_date`, `days_remaining_in_cayma`, `contract_price_try`, `collected_cash_cc_try`, `collected_senet_cnt`, `zero_payment_trigger_compliant`, `welcome_call_verified`, `m03_rescission_risk_score`, `cayma_exercised_flag` | Asserts $\text{Collected Cash} + \text{Collected CC} + \text{Collected Senet} \equiv 0.00\text{ TRY}$ while $t \le \text{signed\_date} + 14\text{d}$ (`TKHK Art. 50`, `P2-F01`, `P3-35`) | `ts_contracts_6502`, `fin_folio_postings`, `ts_promissory_notes_senet` | `@status` (`IN_COOLING_OFF`/`UNLOCKED`/`RESCINDED`), `@high_risk_only` | `PDF`, `XLSX`, `CSV` | Statutory Law No. 6502 Art. 50 Compliance Certificate |
| **`RPT-106` *Nama Yazılı Senet* (Promissory Note) Maturity, Custody & *Protesto* Portfolio** | `senet_id`, `contract_id`, `debtor_name`, `installment_no`, `maturity_date`, `nominal_amt_try`, `is_nama_yazili_verified`, `physical_custody_state` (`KASADA`/`BANKADA_TAHSILDE`/`AVUKATTA_ICRADA`/`ODENDI_IADE`), `direct_wire_protest_recall_sent`, `days_past_maturity`, `notary_protesto_deadline` | Enforces `is_nama_yazili = TRUE` (`TKHK Art. 4/5`, `P2-F02`) and instant TTK Art. 714 Bank Protest Recall if debtor wires to IBAN while note is at bank (`P3-31`) | `ts_promissory_notes_senet`, `ts_contracts_6502`, `ts_legal_icra_dossiers` | `@maturity_month`, `@custody_state`, `@protest_window_only` | `PDF`, `XLSX`, `CSV` | THP `121.01` (*Cüzdandaki Senetler*), `121.02` (*Tahsildeki Senetler*), `121.03` (*Protestolu Senetler*) |
| **`RPT-107` *Tapu* (Title Deed) Transfer Eligibility & Mortgage (*İpotek*) Release Queue** | `contract_id`, `deed_id`, `buyer_name`, `contract_total_try`, `total_senet_count`, `paid_senet_count`, `remaining_senet_balance_try`, `aidat_balance_try`, `tapu_transfer_status`, `ipotek_release_eligible_flag`, `notary_appointment_date` | $\text{Eligible} \iff (\text{Remaining Senet} == 0.00) \land (\text{Cayma Unlocked}) \land (\text{KYC/TCKN Verified})$ | `ts_contracts_6502`, `ts_promissory_notes_senet`, `ts_fractional_deeds` | `@eligible_only`, `@block_code`, `@tapu_status` | `PDF`, `XLSX`, `CSV` | Title Transfer & Deferred Real Estate Revenue Recognition (`THP 480 -> 600`) |
| **`RPT-108` Off-Plan Pre-Paid Timeshare (*Ön Ödemeli Devre Tatil*) 36-Month & Insurance Audit** | `project_phase_id`, `block_code`, `statutory_completion_deadline_36m`, `months_remaining`, `engineering_completion_pct`, `cumulative_buyer_collections_try`, `bina_tamamlama_sigortasi_limit_try`, `bank_garanti_limit_try`, `coverage_surplus_try`, `tkhk_art51_compliant` | Enforces TKHK Art. 51: $\text{Bina Tamamlama Sigortası} + \text{Banka Garantisi} \ge 100\% \times \text{Cumulative Pre-Sales Collections}$ | `ts_preconstruction_escrow`, `ts_contracts_6502`, `fin_usali_thp_gl_entries` | `@project_phase_id`, `@block_code` | `PDF`, `XLSX`, `CSV` | Ministry of Trade Consumer Protection Audit & THP `258` / `340` |
| **`RPT-109` Legal Enforcement (*Hukuk & İcra Takibi*) Dossier & UYAP Recovery Pipeline** | `icra_dossier_id`, `debtor_id`, `debt_source` (`SENET`/`KMK_AIDAT`), `uyap_esasi_no`, `icra_mudurlugu`, `principal_claim_try`, `accrued_interest_try`, `court_attorney_advance_try`, `collected_recovery_try`, `remaining_claim_try`, `dossier_stage` (`PAYMENT_ORDER`/`OBJECTION`/`HACIZ`/`CLOSED`) | Tracks UYAP `.udf` XML batch filings, legal cost advances (`THP 195`), and FIFO recovery allocation (`Costs -> Interest -> Principal`) | `ts_legal_icra_dossiers`, `ts_promissory_notes_senet`, `ts_hoa_aidat_assessments` | `@debt_source`, `@dossier_stage`, `@law_firm_id` | `PDF`, `XLSX`, `CSV` | THP `128` (*Şüpheli Ticari Alacaklar*) & `129` (*Karşılıklar*) |
| **`RPT-110` Sales Rep, Liner, TO Closer & OPC Commission, Holdback & Clawback Statement** | `staff_id`, `role_type` (`OPC`/`LINER`/`TO_CLOSER`/`SALES_MGR`), `payroll_month`, `gross_commission_earned_try`, `cayma_14d_holdback_try`, `senet_collection_released_try`, `early_default_clawback_try`, `net_payable_commission_try` | $\text{Net Payable} = \text{Released Post-Cayma Pool} + \text{Pro-Rata Collected Senet Pool} - \text{Default Clawbacks}$ | `ts_sales_commissions_clawbacks`, `ts_contracts_6502`, `hr_turkish_payroll_bordro` | `@payroll_month`, `@role_type`, `@staff_id` | `PDF`, `XLSX`, `CSV`, `MUHSGK XML` | THP `760.01` (*Pazarlama Satış Personel Primleri*) & `335` |
| **`RPT-111`..`RPT-125` Extended HOA, Reserve Fund & Sales Floor Compliance Reports** | *Includes:* **`RPT-111`** *HOA Reserve Fund (*Yedek Akçe*) Capital Expenditure & Interest Tracker*; **`RPT-112`** *KMK Art. 37 Supplementary Budget (*Ek İşletme Projesi*) Notice & Collection Audit (`P3-32`)*; **`RPT-113`** *Sales Floor Table Timer (`90m Max`), Gift Voucher Inventory & Tour Bus Cost Report*; **`RPT-114`** *Pre-Contract *Ön Bilgilendirme Formu* Wet-Ink Scan Completeness Audit*; **`RPT-115`** *14-Day *Cayma* Rescission Zero-Deduction Compliance Certificate (`P3-35`)*; **`RPT-116`** *Senet Bank Collection vs Direct IBAN Wire Protest-Recall Audit (`P3-31`)*; **`RPT-117`** *Apartment Sub-Meter vs Block Master Meter Loss/Leakage Matrix*; **`RPT-118`** *Lock-Off Shared Riser Pro-Rata Utility Split Audit (`P3-09`)*; **`RPT-119`** *Owner Delinquency Impact on RCI/ClubPoints Freeze*; **`RPT-120`..`RPT-125`** *Timeshare Cohort Default Vintage Analysis, Sales Price Realization per $\text{m}^2$/Week, Tour Promoter Conversion Quality, and KMK Auditor (*Denetçi*) Quarterly Statutory Report*. | Full relational + analytical coverage over `ts_*` and `fin_*` | `ts_*`, `fin_*` | `@fiscal_year`, `@date_range`, `@block_code` | `PDF`, `XLSX`, `CSV` | Full KMK Law No. 634 & TKHK Law No. 6502 Statutory Alignment |

---

### Category F: Ashvin Medical SPA, FTR Clinic, *Aile Banyoları*, SGK Medula & Health Tourism (`RPT-126` to `RPT-160`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-126` 4D Spa Resource Utilization Matrix (`Therapist × Room × Equipment`)** | `resource_type`, `resource_id`, `resource_name`, `wing_gender` (`MEN`/`WOMEN`/`MIXED`/`VIP`), `available_minutes`, `booked_treatment_minutes`, `sanitization_buffer_minutes`, `idle_minutes`, `utilization_pct`, `rev_per_available_hour_try` | $\text{Util}\% = \frac{\text{Treatment Mins} + \text{Sanitization Mins}}{\text{Available Shift/Room Mins}} \times 100$; $\text{RevPAH} = \frac{\text{Net Treatment Rev}}{\text{Available Hours}}$ | `spa_4d_appointments`, `spa_treatment_catalog`, `fin_folio_postings` | `@date_range`, `@wing_gender`, `@resource_type` | `PDF`, `XLSX`, `CSV` | USALI Sch 3 (`Health Club & Spa`) Operational Efficiency |
| **`RPT-127` *Aile Banyoları* (Private Family Suites) Turnaround, Hydro-Cycle & Overstay Report** | `suite_id`, `suite_name`, `sessions_completed`, `avg_drain_mins`, `avg_sanitize_mins`, `avg_fill_mins`, `total_turnaround_mins`, `grace_15m_exits`, `paid_overstay_extensions`, `overstay_rev_try`, `red_cord_emergency_pulls`, `thermal_water_m3` | Tracks PLC state machine (`OCCUPIED -> GRACE_15M -> DRAINING_6M -> SANITIZING_15M -> FILLING_12M -> READY`, `WF-21`) and emergency pull-cord overrides (`P3-37`) | `spa_aile_banyosu_suites`, `spa_4d_appointments`, `fin_folio_postings` | `@date_range`, `@suite_id`, `@overstay_only`, `@emergency_only` | `PDF`, `XLSX`, `CSV` | USALI Sch 3 (`Private Thermal Suite Revenue`) / THP `600.03.02` |
| **`RPT-128` Balneotherapy & FTR Clinical Outcomes (`VAS Pain Delta` & `ROM Improvement`)** | `icd10_cohort`, `diagnosis_name`, `completed_patients_cnt`, `avg_cure_days`, `avg_sessions_completed`, `mean_vas_admission`, `mean_vas_discharge`, `mean_vas_reduction_delta`, `mean_rom_gain_deg`, `barthel_adl_gain` | $\Delta \text{VAS} = \overline{\text{VAS}}_{\text{admission}} - \overline{\text{VAS}}_{\text{discharge}}$; anonymized clinical efficacy aggregation (Zero PII) | `spa_ftr_clinical_emr`, `spa_thermal_cure_prescriptions` | `@date_range`, `@icd10_cohort`, `@physician_id` | `PDF`, `XLSX`, `CSV`, `MEDULA XML` | Ministry of Health Clinical Quality & Balneotherapy Outcome Dossier |
| **`RPT-129` Contraindication Gatekeeper & *Revir* Medical Hold Audit Log** | `hold_id`, `patient_guest_id`, `triggered_at`, `source_unit` (`FTR_INTAKE`/`REVIR_INFIRMARY`), `bp_systolic_diastolic`, `clinical_reason` (`HYPERTENSION_160_100`/`SYNCOPE`/`CARDIAC`/`FEVER`), `wristband_locked_zones`, `blocked_turnstile_taps_cnt`, `cleared_by_md_at` | Verifies instant wristband lockout at High-Temp Thermal Pools/Saunas upon `BP >= 160/100` or syncope (`WF-22`) | `spa_thermal_cure_prescriptions`, `gx_revir_infirmary_incidents`, `pms_wristband_credentials` | `@date_range`, `@active_holds_only`, `@blocked_taps_only` | `PDF`, `XLSX` | Clinical Patient Safety & Duty-of-Care Audit |
| **`RPT-130` Therapist Productivity, Request-Rate & 5-Tier Commission Statement** | `therapist_id`, `therapist_name`, `specialty`, `treatment_hours`, `total_treatments`, `specific_guest_requests_cnt`, `request_rate_pct`, `retail_homecare_sold_try`, `service_rev_net_try`, `commission_tier` (`T1..T5`), `total_commission_try` | $\text{Request Rate}\% = \frac{\text{Client-Requested Bookings}}{\text{Total Bookings}} \times 100$; computes tiered service + retail bonus | `spa_therapist_commissions`, `spa_4d_appointments`, `hr_turkish_payroll_bordro` | `@payroll_month`, `@therapist_id`, `@specialty` | `PDF`, `XLSX`, `CSV`, `MUHSGK XML` | USALI Sch 3 (`Spa Payroll & Commissions`) / THP `740.03.01` |
| **`RPT-131` Spa Back-Bar Theoretical BOM vs Physical Cabin Consumption Variance** | `sku_id`, `product_name` (`Massage Oil`/`Peloid Mud`/`FTR Gel`), `unit_uom`, `theoretical_bom_usage`, `actual_fefo_cabin_scans`, `variance_qty`, `variance_cost_try`, `variance_pct`, `unscanned_shrinkage_alert` | $\text{Theoretical Usage} = \sum_{a \in \text{Completed Appts}} \text{RecipeBOM}(a, \text{sku})$; flags cabin variance $> 5\%$ | `spa_4d_appointments`, `wms_fefo_inventory_lots`, `wms_nested_recipe_boms` | `@date_range`, `@sku_category`, `@variance_above_pct` | `PDF`, `XLSX`, `CSV` | USALI Sch 3 (`Operating Supplies & Consumables`) / THP `740.03.02` |
| **`RPT-132` Gender-Segregated Thermal Zone Bather Load & Turnstile Peak Heatmap** | `zone_id`, `zone_name` (`Men Thermal`/`Women Thermal`/`Mixed Indoor`/`Kids Pool`), `hour_bucket`, `ministry_max_bather_cap`, `active_inside_headcount`, `occupancy_density_pct`, `turnstile_capacity_throttled_mins`, `female_wing_3point_nfc_sweeps` | Tracks live bather load vs Ministry limits and audits 3-point NFC privacy sweeps before male technician escort into Women's Wing (`P3-10`) | `spa_smart_locker_allocations`, `ops_pool_chemistry_logs` | `@date_range`, `@zone_id`, `@throttled_only` | `PDF`, `XLSX`, `CSV` | Ministry of Health Pool Capacity & *TS OIC/SMIIC 9* Privacy Audit |
| **`RPT-133` SGK *Medula V3*, International Insurance `GOP` & Health Tourism (`KDV 13/l`) Register** | `claim_id`, `patient_res_no`, `payer_type` (`SGK_MEDULA_FTR_ABCD`/`INTL_INSURANCE_GOP`/`SELF_PAY_KDV_13L`), `passport_country`, `entry_stamp_verified`, `uss_enabiz_synced_sessions`, `window_3_0pct_kdv_try`, `window_1_10pct_room_try`, `medula_claim_state`, `aging_days` | Enforces 4-point `KDV 13/l` (`Code 351`) `0% VAT` gate (`P3-02`) and reconciles completed *USS/E-Nabız* sessions before invoicing (`P3-38`) | `spa_ftr_clinical_emr`, `fin_folios`, `fin_gib_einvoice_outbox` | `@date_range`, `@payer_type`, `@claim_state`, `@unpaid_only` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML`, `MEDULA XML` | USALI Sch 3 Medical Revenue (`THP 600.03 / 601.03` Export Health Services) |
| **`RPT-134`..`RPT-160` Extended Spa, Peloid, Geriatric Rehab & Local Membership Reports** | *Includes:* **`RPT-134`** *Local Bolu Community Membership Retention, Freeze & Punch-Card Liability*; **`RPT-135`** *Peloid Thermal Mud Pasteurization Batch & Ministry Lab Certificate Audit (`P3-44`)*; **`RPT-136`** *Smart Locker Anti-Clustering Efficiency (`<25%` adjacent assignment)*; **`RPT-137`** *Unreturned UHF-RFID Spa Robe & Towel Shrinkage*; **`RPT-138`** *InBody Bio-Impedance Assessment to Personal Training Conversion*; **`RPT-139`** *Couples Massage Per-Companion Therapist Gender Preference Match (`P3-43`)*; **`RPT-140`** *Responsible FTR Physician On-Campus PDKS Interlock Audit (`P3-41`)*; **`RPT-141`** *Wet Cupping (*Hacamat*) / Acupuncture `UN-3291` Sharps Container Mass Balance (`P3-40`)*; **`RPT-142`** *Geriatric Rehab Morse Fall-Risk & Barthel ADL Barrier-Free Room Assignment Audit*; **`RPT-143`** *e-MAR Pre-Bath Vital Sign & Medication Schedule Compliance*; **`RPT-144`** *Pro Sports Camp Cryo/Ice-Bath & Team Physiotherapy Block Utilization*; **`RPT-145`..`RPT-160`** *Spa Retail Attachment, Gift Certificate Liability, Hydrotherapy Equipment PPM, Midweek Cure Package Margin, and Cancellation/No-Show Fee Capture*. | Full clinical & wellness operational analytics over `spa_*`, `wms_*`, and `fin_*` | `spa_*`, `wms_*`, `fin_*` | `@date_range`, `@wing_gender`, `@physician_id`, `@membership_tier` | `PDF`, `XLSX`, `CSV`, `MEDULA XML` | USALI Sch 3 (`Health Club, Spa & Medical Clinic`) Complete Schedule |
|===

---

### Category G: F&B Touch POS, Kitchen KDS, Open Buffet, *Kasaba Market* & MICE Banquets (`RPT-161` to `RPT-190`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-161` Menu Engineering Matrix (*Kasavana & Smith Stars / Plowhorses / Puzzles / Dogs*)** | `outlet_id`, `menu_item_id`, `dish_name`, `qty_sold`, `popularity_mix_pct`, `popularity_benchmark_pct`, `net_selling_price_try`, `live_nested_bom_cost_try`, `unit_contribution_margin_try`, `weighted_avg_cm_try`, `kasavana_quadrant` (`STAR`/`PLOWHORSE`/`PUZZLE`/`DOG`) | $\text{Popularity Benchmark} = \frac{100\%}{\text{Menu Items}} \times 0.70$; $\text{Unit CM} = P_{\text{sell}} - C_{\text{BOM}}$; classifies high/low CM vs high/low volume | `pos_check_line_items`, `wms_nested_recipe_boms`, `wms_fefo_inventory_lots` | `@date_range`, `@outlet_id`, `@meal_period`, `@quadrant` | `PDF`, `XLSX`, `CSV` | USALI Sch 2 (`Food & Beverage Revenue vs Cost of Sales`) |
| **`RPT-162` Open-Buffet Per-PAX Consumption, GN Pan Replenishment & Leftover Waste** | `service_date`, `meal_period` (`BREAKFAST`/`DINNER`/`RAMADAN_IFTAR`), `adult_covers`, `child_7_12_covers`, `child_0_6_covers`, `effective_adult_equiv_pax`, `total_produced_kg`, `safe_chill_to_staff_cafeteria_kg`, `plate_pan_waste_kg`, `waste_grams_per_cover`, `net_buffet_cost_per_pax_try` | $\text{Effective PAX} = N_{\text{adult}} + 0.5 \cdot N_{7..12} + 0.15 \cdot N_{0..6}$; $\text{Net Cost/PAX} = \frac{\text{Issued BOM Cost} - \text{Safe Staff Transfer Credit}}{\text{Effective PAX}}$ | `pos_buffet_eink_batches`, `wms_fefo_inventory_lots`, `ops_esg_gstc_sustainability_ledger` | `@date_range`, `@outlet_id`, `@meal_period` | `PDF`, `XLSX`, `CSV` | USALI Sch 2 Buffet Cost (`THP 622.02`) & Staff Meal Transfer (`THP 740 -> 770`) |
| **`RPT-163` POS Void, Post-Print Cancellation, Complimentary (*İkram*) & `NO_SALE` Forensic Log** | `event_id`, `outlet_id`, `check_id`, `gmp3_eadisyon_uuid`, `waiter_id`, `cashier_id`, `event_type` (`PRE_FIRE_VOID`/`POST_KDS_FIRE_VOID`/`COMP_IKRAM`/`NO_SALE_DRAWER_OPEN`), `voided_amt_try`, `kds_prep_already_started_flag`, `waste_written_off_try`, `onvif_cctv_clip_url` | Correlates waiter/cashier voids and `NO_SALE` cash-drawer kicks with KDS fire states and CCTV timestamps (`M16`) | `pos_checks_headers`, `pos_check_line_items`, `pos_kds_station_tickets`, `gov_immutable_audit_trail` | `@date_range`, `@outlet_id`, `@event_type`, `@staff_id` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | USALI Sch 2 Void/Waste Control & Promotional *İkram* (`THP 760.04`) |
| **`RPT-164` Kitchen KDS Pacing, Prep-Time SLA & `86'd` Item Revenue Loss** | `kds_station_id`, `station_name` (`GRILL`/`COLD`/`PASTRY`/`MAMAHANE`), `tickets_fired`, `avg_prep_sec`, `p95_prep_sec`, `table_course_sync_pct`, `sla_breaches_cnt`, `item_86d_duration_mins`, `estimated_lost_sales_try` | $\text{Table Sync}\% = \frac{\text{Checks where all seats bumped within } 90\text{s}}{\text{Total Multi-Seat Checks}} \times 100$ | `pos_kds_station_tickets`, `pos_checks_headers` | `@date_range`, `@outlet_id`, `@kds_station_id` | `PDF`, `XLSX`, `CSV` | Kitchen Operational SLA & LQA Dining Benchmark |
| **`RPT-165` Buffet Hostess Board-Entitlement vs Walk-In Extra Meal Capture** | `service_date`, `meal_period`, `in_house_entitled_pax`, `actual_turnstile_tapped_pax`, `no_show_entitled_pax`, `ro_walkin_paid_covers`, `extra_meal_rev_captured_try`, `anaphylactic_sealed_back_kitchen_plates` | Reconciles in-house `BB/HB/FB` entitlements against turnstile taps and tracks sealed allergen-safe back-kitchen plates (`P3-48`) | `pos_checks_headers`, `pms_reservation_companions`, `fin_folio_postings` | `@date_range`, `@meal_period`, `@board_code` | `PDF`, `XLSX`, `CSV` | USALI Sch 2 (`Package Board Allocation vs Walk-In F&B Revenue`) |
| **`RPT-166` *Kasaba Market* & Deli Variable-Weight Scale Sales, Margin & Shrinkage** | `sku_id`, `product_name`, `is_catch_weight_scale_item`, `preauth_plus15pct_try`, `digi_scale_actual_kg`, `partial_capture_settled_try`, `gross_sales_try`, `wac_cost_try`, `gross_margin_pct`, `apartment_delivery_sla_mins`, `fefo_markdown_sales_try` | Enforces atomic partial capture $\min(\text{ActualScaleTRY}, \text{PreAuth}_{+15\%})$ (`P3-45`) and tracks 30-min apartment delivery SLA | `pos_checks_headers`, `pos_check_line_items`, `wms_fefo_inventory_lots` | `@date_range`, `@category_code`, `@delivery_only` | `PDF`, `XLSX`, `CSV` | USALI Sch 4 (`Kasaba Market Retail Revenue & COGS`) / THP `600.04 / 621` |
| **`RPT-167` MICE & Banquet Event Profitability (`BEO Actual vs Estimated Margin`)** | `beo_id`, `event_name`, `function_space_dag`, `guaranteed_pax`, `actual_turnstile_pax`, `buffer_5pct_plates_staged`, `overage_pax_signed_try`, `room_hire_rev_try`, `ddp_fnb_rev_try`, `av_rev_try`, `actual_kitchen_cost_try`, `casual_labor_cost_try`, `net_event_gop_try`, `gop_margin_pct` | Enforces `5%` kitchen buffer + tablet sign-off for `Pax > Guaranteed` (`P3-52`); computes exact event GOP | `pos_mice_beo_versions`, `pos_mice_function_spaces`, `wms_fefo_inventory_lots`, `hr_shifts_pdks_biometrics` | `@date_range`, `@event_type`, `@sales_manager_id` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | USALI Sch 2 (`Banquet / Catering Revenue & Direct Expenses`) |
| **`RPT-168` ISO 22000 72-Hour Witness Sample (*Şahit Numune*) & `Cook-Chill` Custody Log** | `sample_jar_barcode`, `production_date`, `meal_period`, `dish_name`, `sample_weight_g` (`>=150g`), `blast_chill_start_temp_c`, `blast_chill_90m_end_temp_c` (`<= +3.0°C`), `fridge_id`, `retention_expiry_72h`, `disposal_verified_by` | Hard-blocks label printing if weight $< 150\text{g}$ or blast-chill fails $+65^\circ\text{C} \to +3^\circ\text{C}$ within 90 minutes | `pos_witness_samples_72h`, `pos_buffet_eink_batches` | `@date_range`, `@outlet_id`, `@breach_only` | `PDF`, `XLSX`, `CSV` | Ministry of Agriculture & ISO 22000 Food Safety Statutory Register |
| **`RPT-169`..`RPT-190` Extended POS, Banquet, Wedding & Ramadan Dining Reports** | *Includes:* **`RPT-169`** *Modifier BOM Multiplier Impact (`NO=0x / LIGHT=0.5x / EXTRA=1.5x`)*; **`RPT-170`** *Forest Villa Private BBQ Kit & Butler In-Villa Dining Margin*; **`RPT-171`** *In-Room Dining Corridor Tray Retrieval RFID SLA*; **`RPT-172`** *Patisserie Custom Celebration Cake Production & Allergen Schedule*; **`RPT-173`** *4-Color E-Ink Buffet Tag Live Allergen & Calorie Sync Log*; **`RPT-174`** *Ramadan 1,800-Cover *İftar* Wave Staggering & `03:15 AM` Silent *Sahur* Box Delivery Audit (`P3-14`, `P3-46`)*; **`RPT-175`** *Turkish Wedding Outdoor/Indoor Weather Backup Dual-Hold (`B Planı`) & Dual-Custody Gold Safe (*Takı Kasası*) Protocol*; **`RPT-176`** **Smiling Babies (`0–36m`)* *Mamahane* `IDDSI Level 3/4` Puree KDS Log*; **`RPT-177`** *Pro Sports Team Nutritionist Custom Macro Buffet & Pre-Match Meal Audit*; **`RPT-178`..`RPT-190`** *Waiter Check Average, Table Turn Time, Split-Check (`1/N`) Audit, MESAM/MSG Music Royalty Log, and Outlet Hourly Cover Velocity*. | Complete POS + KDS + Banquet operational coverage | `pos_*`, `wms_*`, `fin_*` | `@date_range`, `@outlet_id`, `@meal_period` | `PDF`, `XLSX`, `CSV` | USALI Sch 2 (`Food & Beverage`) Complete Departmental Schedule |

---

### Category H: Multi-Depot WMS, e-Procurement, Butchery Yield & Monthly SMM Cost Control (`RPT-191` to `RPT-215`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-191` Actual vs Theoretical (`AvT`) Food & Beverage Cost (`SMM`) Reconciliation** | `depot_or_outlet_id`, `sku_id`, `sku_name`, `opening_inv_try`, `purchases_grn_try`, `transfers_in_out_try`, `staff_meals_credit_try`, `closing_physical_count_try`, `actual_smm_try`, `theoretical_pos_bom_smm_try`, `unexplained_variance_try`, `variance_pct_of_sales` | $\text{Actual SMM} = \text{Open} + \text{Purch} \pm \text{Trans} - \text{StaffMeals} - \text{Close}$; $\text{Theo SMM} = \sum_i \text{SoldQty}_i \times \text{NestedBOM}_{i, \text{sku}}$; $\Delta_{\text{AvT}} = \text{Actual} - \text{Theo}$ | `wms_monthly_smm_reconciliations`, `wms_fefo_inventory_lots`, `wms_nested_recipe_boms`, `pos_check_line_items` | `@accounting_month`, `@depot_id`, `@sku_category`, `@variance_threshold_pct` | `PDF`, `XLSX`, `CSV` | USALI Sch 2 Cost of Sales $\leftrightarrow$ THP `150 / 153` $\rightarrow$ `620 / 621 / 622` |
| **`RPT-192` Butchery (*Kasaphane*) Carcass Yield & Market-Value Coefficient Cost Allocation** | `test_id`, `batch_lot_id`, `carcass_species`, `whole_carcass_weight_kg`, `total_carcass_cost_try`, `subcut_sku_name` (`Bonfile`/`Antrikot`/`Kıyma`/`Kemik`/`Fire`), `subcut_weight_kg`, `yield_pct`, `anatomical_tolerance_band`, `market_price_ref_try`, `allocated_cost_per_kg_try`, `net_savings_vs_boxed_try` | **Market-Value Allocation (`Formula 5`):** $\text{UnitCost}_k = \text{TotalCarcassCost} \times \frac{w_k \cdot P_{\text{mkt}, k}}{\sum_j w_j \cdot P_{\text{mkt}, j}} \div w_k$; enforces anatomical yield band (`e.g. Bonfile 1.6%–2.2%`, `P3-50`) | `wms_butchery_carcass_yields`, `wms_fefo_inventory_lots`, `wms_sku_master` | `@date_range`, `@species`, `@anomaly_only` | `PDF`, `XLSX`, `CSV` | THP `150` Raw Carcass $\rightarrow$ `152` Portioned Cuts Inventory Valuation |
| **`RPT-193` 3-Quote Purchasing Compliance, NPV Payment-Term Normalization & Price Drift (`M13`)** | `rfq_id`, `po_id`, `sku_id`, `buyer_staff_id`, `quotes_collected_cnt`, `single_source_override_reason`, `quote_1_nominal_try`, `quote_1_credit_days`, `quote_1_npv_try`, `winning_vendor_vkn`, `npv_savings_try`, `tuik_hal_index_drift_pct` | **NPV Normalization (`Formula 4`):** $\text{NPV}(\text{Quote}_i) = \frac{\text{Price}_{\text{Nominal}, i}}{(1 + r_{\text{annual}}/365)^{\Delta t_{\text{credit days}, i}}}$ | `wms_purchase_requisitions_rfqs`, `wms_sku_master`, `gov_maker_checker_proposals` | `@date_range`, `@buyer_id`, `@single_source_only`, `@drift_above_pct` | `PDF`, `XLSX`, `CSV` | THP `320` (*Satıcılar*) & Procurement Audit Governance |
| **`RPT-194` Blind Receiving (*Kör Mal Kabul*) Discrepancy, HACCP Cold-Chain & Halal Gate Log** | `grn_id`, `po_id`, `vendor_name`, `e_irsaliye_uuid`, `sku_id`, `po_ordered_qty_masked`, `blind_scale_weighed_qty`, `qty_discrepancy`, `bluetooth_probe_temp_c`, `haccp_max_temp_c`, `halal_cert_expiry_valid`, `mycologist_foraged_signoff`, `acceptance_status` | Hard-blocks dock acceptance if $T_{\text{probe}} > T_{\text{HACCP max}}$ (`WF-24`), Halal cert expired (`P3-49`), or wild mushrooms lack mycologist sign-off (`P3-18`) | `wms_blind_receiving_grns`, `wms_fefo_inventory_lots`, `fin_gib_einvoice_outbox` | `@date_range`, `@vendor_id`, `@rejected_only`, `@discrepancy_only` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | ISO 22000 Dock Gate & 3-Way Match (`PO <-> Blind GRN <-> e-Fatura`) |
| **`RPT-195` FEFO Lot Expiry Horizon (`7 / 14 / 30 Days`) & Dead Stock Alert** | `depot_id`, `sku_id`, `sku_name`, `lot_batch_no`, `expiry_date`, `days_to_expiry`, `on_hand_qty`, `wac_unit_cost_try`, `total_lot_value_try`, `avg_daily_depletion_rate`, `projected_spoilage_qty`, `suggested_chef_special_dish` | $\text{Projected Spoilage} = \max\left(0, \; \text{OnHandQty} - \text{DailyUsageRate} \times \text{DaysToExpiry}\right)$ | `wms_fefo_inventory_lots`, `wms_sku_master`, `wms_depots_locations` | `@depot_id`, `@expiry_horizon_days` (`7`/`14`/`30`), `@min_value_try` | `PDF`, `XLSX`, `CSV` | THP `150 / 153` Inventory Provision & Waste Prevention |
| **`RPT-196` Villager Artisanal Sourcing (*GİB e-Müstahsil Makbuzu*) & GVK Art. 54 Cap Tracker** | `emustahsil_uuid`, `villager_tckn_masked`, `villager_name`, `product_type` (`Pine Honey`/`Clotted Cream`/`Wild Kanlıca Mushroom`), `gross_amount_try`, `gvk94_11_stopaj_pct`, `stopaj_withheld_try`, `mera_fonu_ bagkur_deduction_try`, `net_paid_try`, `ytd_villager_cumulative_try`, `gvk54_small_farmer_cap_pct` | Computes statutory GVK Art. 94/11 agricultural withholding (*Stopaj*) and monitors annual cumulative purchases per villager against GVK Art. 54 commercial farmer thresholds (`P3-47`) | `wms_blind_receiving_grns`, `fin_gib_einvoice_outbox`, `fin_usali_thp_gl_entries` | `@date_range`, `@villager_tckn`, `@approaching_cap_only` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML`, `MUHSGK XML` | GİB *e-Müstahsil* & THP `360.01` (*Gelir Vergisi Stopajı*) |
| **`RPT-197`..`RPT-215` Extended WMS, Central Kitchen, Bar Weighing & Stewarding Reports** | *Includes:* **`RPT-197`** *Beverage 3-Second BLE Scale Bottle Weighing & Draft Flow-Meter Variance*; **`RPT-198`** *Stewarding Chinaware, Glassware & Silverware (`CGS`) Breakage & Loss Ratio*; **`RPT-199`** *Staff Cafeteria (*Personel Yemekhanesi*) Per-Capita Cost & Subcontractor Worker Deduction (`P3-16`)*; **`RPT-200`** *Inter-Depot Requisition & Kitchen Sub-Depot Transfer Ledger*; **`RPT-201`** *Waste Cooking Oil (`EWC 20 01 25` $\ge 65\%$ Recovery) vs Fresh Fryer Oil Mass Balance*; **`RPT-202`** *4-Level Nested Recipe BOM Cost Roll-Up & Margin Erosion Alert*; **`RPT-203`** *Consignment Store Inventory Settlement Statement*; **`RPT-204`** *Cycle Count Blind Physical Inventory Variance & Adjustment Voucher*; **`RPT-205`..`RPT-215`** *Supplier OTIF (On-Time In-Full) Scorecard, Halal Ingredient Traceability Matrix, Central Commissary Cook-Chill Yield, Minibar Consumption vs Restock, and Chemical/Cleaning Supply Consumption per Occupied Room*. | Complete multi-depot supply chain & cost control coverage | `wms_*`, `pos_*`, `fin_*` | `@accounting_month`, `@depot_id`, `@vendor_id`, `@sku_category` | `PDF`, `XLSX`, `CSV`, `BA/BS XML` | THP `150`, `152`, `153`, `157`, `320`, `620–622`, `740` |

---

### Category I: Predictive Housekeeping, UHF-RFID Laundry, Engineering SCADA & Geothermal (`RPT-216` to `RPT-225`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-216` Cuma/Pazar 450-Unit Mass Turnover Velocity & Maid Credit Productivity** | `turnover_date`, `attendant_id`, `inspector_id`, `units_assigned`, `total_maid_credits`, `avg_clean_mins_1plus1`, `avg_clean_mins_2plus1`, `avg_clean_mins_3plus1`, `first_pass_inspection_pct`, `ready_by_1600_sla_pct`, `tv_wipe_verified_cnt`, `pest_ventilation_holds_cnt` | Tracks Friday/Sunday 450-apartment mass turnover velocity, 4-hour pest ventilation holds (`WF-25`), and manual TV reset checks when unplugged (`P3-13`) | `ops_hk_turnover_tasks`, `ops_hk_pest_control_holds`, `inv_physical_units` | `@turnover_date`, `@block_code`, `@attendant_id`, `@sla_breach_only` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 (`Housekeeping Labor & Productivity`) |
| **`RPT-217` Continuous DND (`24h / 48h`) Welfare Check & Door Photo Compliance Audit** | `escalation_id`, `unit_no`, `res_no`, `dnd_started_at`, `continuous_dnd_hours`, `photo_1400_day1_hash`, `photo_1400_day2_hash`, `welfare_call_answered`, `dual_custody_entry_at`, `security_staff_id`, `duty_mgr_staff_id`, `resolution_outcome` | Enforces mandatory `14:00` timestamped door-hanger proof photo and `>=48h` Dual-Custody Security + Duty Manager physical welfare check (`WF-25`) | `ops_hk_dnd_welfare_escalations`, `ops_hk_turnover_tasks`, `gov_immutable_audit_trail` | `@date_range`, `@min_dnd_hours`, `@pending_only` | `PDF`, `XLSX` | Guest Life-Safety & Duty-of-Care Audit |
| **`RPT-218` UHF-RFID Laundry Cycle Aging (`<=120 Washes`), Wash Loss & Pro Sports Kit GPS Gate** | `epc_category` (`Bath Sheet`/`Duvet`/`Spa Robe`/`Sports Squad Kit`), `total_active_epcs`, `sent_to_laundry_cnt`, `returned_clean_cnt`, `overdue_at_vendor_cnt`, `items_over_120_washes_rag`, `wash_loss_pct`, `sports_gps_pods_docked_verified` | Tracks individual UHF-RFID linen tags; blocks pro sports team laundry start until all Lithium-Ion GPS pods are scanned into the charging dock (`P3-11`) | `ops_uhf_rfid_laundry_items`, `wms_depots_locations` | `@date_range`, `@epc_category`, `@external_vendor_id` | `PDF`, `XLSX`, `CSV` | USALI Sch 1 & Sch 3 (`Linen Replacement & Laundry Expense`) / THP `740.02` |
| **`RPT-219` Apartment *Daire Demirbaş* (68-Item Inventory) Missing/Damage & Deposit Deduction Log** | `inspection_id`, `unit_no`, `res_or_deed_id`, `checkout_at`, `inspector_id`, `missing_damaged_items_json`, `replacement_cost_try`, `wear_and_tear_waived_flag`, `charged_to_folio_or_deposit_try`, `evidence_photo_urls` | Audits 68-item apartment inventory (cutlery, small appliances, linens) during turnover and posts verified damage charges to exit folio | `ops_apartment_demirbas_manifests`, `fin_folio_postings`, `ops_hk_turnover_tasks` | `@date_range`, `@block_code`, `@charged_only` | `PDF`, `XLSX`, `CSV` | THP `255` (*Demirbaşlar*) Recovery & `679` Damage Reimbursement |
| **`RPT-220` Geothermal Wellfield Extraction-to-Reinjection Mass Balance (*Law 5686*) & PHE Fouling ($R_f$)** | `reading_date`, `production_well_id`, `extracted_m3`, `extraction_temp_c`, `reinjection_well_id`, `reinjected_m3`, `reinjection_temp_c`, `mass_balance_ratio_pct`, `wellhead_backpressure_bar`, `phe_unit_id`, `lmtd_delta_t`, `u_actual_w_m2k`, `fouling_resistance_rf`, `predicted_cip_descale_date` | **Thermodynamic Fouling (`Formula 6`):** $R_f(t) = \frac{A \cdot \Delta T_{\text{LMTD}}(t)}{\dot{Q}(t)} - \frac{1}{U_{\text{clean}}}$; enforces Law No. 5686 reinjection parity and $\ge 3.5\text{ bar}$ anti-flashing back-pressure (`P3-39`) | `ops_scada_geothermal_telemetry`, `ops_cmms_work_orders` | `@date_range`, `@well_id`, `@phe_unit_id` | `PDF`, `XLSX`, `CSV` | Law No. 5686 Geothermal License Compliance & USALI POM/Utilities (`Sch 9/10`) |
| **`RPT-221` Ministry of Health Pool Water Chemistry (`ORP/pH/Free & Bound Cl`) & *Legionella* Log** | `pool_id`, `pool_type` (`ADULT_THERMAL`/`KIDS_POOL_P3_42`/`INDOOR_SWIM`), `timestamp`, `scada_free_cl_ppm`, `scada_bound_cl_ppm`, `scada_ph`, `scada_orp_mv`, `scada_temp_c`, `manual_photometer_cl_ppm`, `drift_delta_ppm`, `turnstile_interlock_closed_flag`, `legionella_70c_shock_completed` | Enforces Ministry of Health adult (`Free Cl 0.5–1.5 ppm`) and stricter pediatric bounds (`1.0–1.5 ppm, pH 7.0–7.4, <=33°C`, `P3-42`) with instant RFID turnstile closure (`WF-27`) | `ops_pool_chemistry_logs`, `ops_cmms_work_orders` | `@date_range`, `@pool_id`, `@interlock_triggered_only` | `PDF`, `XLSX`, `CSV` | Ministry of Health *Yüzme Suyu Yönetmeliği* Statutory Inspection Book |
| **`RPT-222`..`RPT-225` Smart Campus KNX/BMS, CMMS, `AAT` Wastewater & 45-Vehicle Fleet (`UTTS`) Reports** | *Includes:* **`RPT-222`** *Smart-Room KNX/BMS 8-State Pre-Heating Accuracy, Vacant Energy Savings & Grandparent-in-Room Setback Guard (`P3-12`)*; **`RPT-223`** *CMMS Preventive/Reactive Maintenance SLA, Riser Odor/Noise Cluster Tickets & 24-Month Vendor Warranty Guard*; **`RPT-224`** *Municipal-Scale `AAT` Wastewater (`COD/BOD5/AKM`), 450-Ha Forest Fire-Hydrant Ring (`>=6.0 bar`) & VIP Villa 30-Burn Chimney Soot Lock*; **`RPT-225`** *45-Vehicle Campus Fleet, GİB `UTTS` Fuel Theft Radar & Bolu Winter Tire Mandate Gate (`Nov 15 – Apr 15`)*. | Complete engineering, SCADA, fleet, and life-safety infrastructure telemetry | `ops_*`, `inv_*` | `@date_range`, `@building_block`, `@vehicle_id`, `@pool_id` | `PDF`, `XLSX`, `CSV` | USALI Sch 9 (`Property Operation & Maintenance`) & Sch 10 (`Utilities`) / THP `740.04` |

---

### Category J: Turkish 4857 HR, PDKS, Payroll (*Bordro*), *Lojman*, *Servis* & *Zimmet* (`RPT-226` to `RPT-232` — mapped to HR/FinOps IDs)

> **Note on Canonical Report Numbering Alignment (`RPT-223` to `RPT-234` in Section 18.5):** To preserve 1-to-1 backward compatibility with Section 18.5 of `FINAL_PRODUCT_OUTLINE.md`, the exact canonical IDs `RPT-223` through `RPT-234` are detailed below with their expanded sub-schedules, followed by Categories K, L, M, and N (`RPT-235` to `RPT-255`).

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-223` Law No. 4857 Overtime (`270h Cap`), 11-Hour Inter-Shift Rest & Night-Work Consent Audit** | `employee_id`, `full_name`, `department_code`, `shift_date`, `prev_shift_end`, `curr_shift_start`, `inter_shift_rest_hours` (`>=11h`), `weekly_hours_worked` (`<=45h`), `ytd_overtime_hours` (`<=270h`), `night_shift_hours`, `art69_written_night_consent_flag`, `ubgt_holiday_pay_try` | Enforces Law No. 4857: $\text{Rest}_{\Delta t} \ge 11.0\text{h}$, $\sum_{\text{YTD}} \text{OT} \le 270\text{h}$, and written Tourism Night-Shift Consent (`>7.5h`, `P3-55`); zero raw biometric templates stored (`DESFire EV3 Badge + Random Snapshot`, `P3-60`) | `hr_shifts_pdks_biometrics`, `hr_employees_certifications` | `@payroll_month`, `@department_code`, `@violation_risk_only` | `PDF`, `XLSX`, `CSV` | Ministry of Labor (*ÇSGB*) Inspection Readiness & USALI Departmental Payroll |
| **`RPT-224` Staff Certification, *Hijyen Belgesi*, Lifeguard, Mycologist & *Zimmet / Lojman* Radar** | `employee_id`, `full_name`, `role_title`, `hijyen_belgesi_expiry`, `silver_lifeguard_expiry`, `work_permit_expiry`, `days_to_expiry`, `roster_hard_lock_active`, `lojman_room_id`, `anti_sleep_clash_verified`, `six_point_zimmet_clearance_status` | Hard-locks shift rostering if mandatory certificate expires; enforces 4-hour supervised *Lojman* packing window on termination (`P3-56`) and 6-point *Zimmet* clearance before final severance | `hr_employees_certifications`, `hr_shifts_pdks_biometrics` | `@expiry_within_days`, `@cert_type`, `@terminated_pending_zimmet` | `PDF`, `XLSX`, `CSV` | Law No. 6331 Occupational Safety (*İSG*) & HR Custody Control |
| **`RPT-225` Monthly Turkish Payroll (*Bordro*), SGK `MUHSGK`, BES & **İİK Art. 83** Garnishment Summary** | `payroll_run_id`, `employee_id`, `sgk_kanun_no` (`05510`/`06111`), `gross_base_pay_try`, `overtime_ubgt_try`, `sales_spa_commission_try`, `total_gross_try`, `sgk_worker_14pct_try`, `unemployment_1pct_try`, `income_tax_gv_try`, `stamp_tax_dv_try`, `net_before_deductions_try`, `iik83_1_ongoing_alimony_nafaka_try`, `iik83_2_fifo_icra_25pct_try`, `iik83_3_salary_advance_try`, `bes_3pct_try`, `final_bank_net_pay_try` | **İİK Art. 83 Priority Waterfall (`P3-53`):** (1) $D_{\text{nafaka}} = \text{Ongoing Monthly Alimony}$, (2) $D_{\text{icra}} = 0.25 \times (\text{NetPay} - D_{\text{nafaka}})$ to oldest FIFO *İcra* file, (3) voluntary advances from remainder | `hr_turkish_payroll_bordro`, `hr_employees_certifications`, `fin_usali_thp_gl_entries` | `@payroll_year_month`, `@department_code`, `@sgk_branch_id` | `PDF`, `XLSX`, `CSV`, `MUHSGK XML` | THP `740 / 760 / 770` $\rightarrow$ `335` (*Personele Borçlar*), `360` (*Vergiler*), `361` (*SGK Primleri*) |

---

### Category K: USALI 12th Ed. FinOps, Turkish THP (`100–799`), Statutory Tax, Pos Valor & *Kapalı Sokaklar* (`RPT-226` to `RPT-230`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-226` USALI 12th Revised Edition Departmental & Undistributed Operating Statement (`Summary P&L`)** | `usali_schedule_no` (`Sch 1..14`), `line_item_code`, `line_item_name`, `actual_period_try`, `pct_of_rev`, `budget_period_try`, `stly_period_try`, `ytd_actual_try`, `ytd_budget_try`, `per_occupied_room_por`, `per_available_room_par` | Computes Departmental Profit (`Sch 1 Rooms`, `Sch 2 F&B`, `Sch 3 Spa`, `Sch 4 Timeshare HOA & Retail`) minus Undistributed Expenses (`Sch 5 A&G`, `Sch 6 IT`, `Sch 7 S&M`, `Sch 9 POM`, `Sch 10 Utilities`) $=$ **GOP** $\to$ **EBITDA** | `fin_usali_thp_gl_entries`, `ch.fact_usali_monthly_pl`, `gov_temporal_cushion_periods` | `@accounting_period`, `@property_id`, `@currency_mode`, `@ledger_layer` | `PDF`, `XLSX`, `CSV` | Master Bridge: USALI 12th Ed. Schedules 1–14 $\equiv$ THP `600–699` & `740/760/770` |
| **`RPT-227` Turkish Uniform Chart of Accounts (*Tekdüzen Hesap Planı — THP*) Official Trial Balance (*Mizan*) & *Yevmiye*** | `thp_account_code` (`100..799`), `thp_account_name`, `opening_debit_try`, `opening_credit_try`, `period_debit_try`, `period_credit_try`, `closing_debit_balance_try`, `closing_credit_balance_try`, `tms29_inflation_PurchasingPower_coef`, `tms29_adjusted_balance_try`, `edefter_berat_uuid` | Enforces $\sum \text{Debits} \equiv \sum \text{Credits}$, automates `741 / 761 / 771` reflection closing to `622 / 631 / 632`, and applies *VUK Mükerrer 298-Ç / TMS 29* inflation adjustment to non-monetary accounts (`150, 252, 255, 500`) | `fin_usali_thp_gl_entries`, `gov_temporal_cushion_periods` | `@date_from`, `@date_to`, `@account_level` (`3`/`6`/`9-digit`), `@include_tms29` | `PDF`, `XLSX`, `CSV`, `BA/BS XML`, `UBL-TR XML` | Official GİB *e-Defter Yevmiye & Kebir Berat* Statutory Ledger |
| **`RPT-228` TGA *Turizm Payı* (`Binde 7.5`), Municipal *Konaklama Vergisi* (`2%`) & KDV 1/2 Tax Working Paper** | `tax_period_month`, `revenue_stream`, `gross_turnover_try`, `exempt_health_tourism_351_try`, `exempt_diplomatic_try`, `net_taxable_base_try`, `konaklama_vergisi_2pct_try`, `tga_turizm_payi_075pct_try`, `kdv1_output_tax_try`, `kdv2_tevkifat_withheld_try` | **TGA *Turizm Payı* (`Law No. 7183`):** $0.0075 \times \text{Net Operating Sales Base}$; ***Konaklama Vergisi* (`Law No. 7194`):** $0.02 \times \text{Taxable Overnight Base}$ (excluding `0% KDV` FTR procedures in `Window 3`, `P3-02`) | `fin_folio_postings`, `fin_usali_thp_gl_entries`, `fin_gib_einvoice_outbox` | `@tax_period_month`, `@property_id` | `PDF`, `XLSX`, `CSV`, `BA/BS XML` | THP `360.02` (*Konaklama Vergisi*), `360.03` (*TGA Turizm Payı*), `391` (*Hesaplanan KDV*) |
| **`RPT-229` Bank POS Valor (*Valör*) Cash-Flow Forecast & MDR Commission Over-Deduction Claim** | `acquiring_bank`, `valor_settlement_date`, `gross_slips_maturing_try`, `contracted_mdr_rate_pct`, `expected_commission_try`, `actual_bank_mt940_deducted_try`, `over_deducted_variance_try`, `expected_net_cash_inflow_try`, `claim_letter_generated` | $\text{Commission Over-Deduction} = \text{Bank MT940 Deducted} - (\text{Gross Slip} \times \text{Contracted MDR}_{\text{taksit}})$ | `fin_bank_pos_valor_settlements`, `fin_usali_thp_gl_entries` | `@valor_date_range`, `@acquiring_bank`, `@over_deducted_only` | `PDF`, `XLSX`, `CSV` | THP `108.01` $\rightarrow$ `102.01` (*Bankalar*) & `780.01` (*POS Komisyon Giderleri*) |
| **`RPT-230` *Kapalı Sokaklar* Commercial Tenant Wristband Clearing & *Ciro Kirası* Settlement (`P3-01`)** | `lease_id`, `tenant_shop_name`, `vuk_operating_model` (`MODEL_A_PASS_THROUGH_329`/`MODEL_B_SUBCONTRACT_740`), `gross_wristband_taps_try`, `guaranteed_base_rent_try`, `ciro_kirasi_turnover_pct`, `computed_turnover_rent_try`, `effective_rent_try`, `submeter_utility_try`, `chargeback_reserve_5pct_60d_try`, `net_5th_of_month_payout_try` | **VUK Double-VAT Firewall (`P3-01`):** Under `Model A`, guest wristband taps post to `THP 329.90` (*Emanet*); requires `preauth >= spend` and retains a rolling 60-day `5%` chargeback reserve before 5th-of-month net payout | `fin_commercial_tenant_leases`, `fin_folio_postings`, `fin_gib_einvoice_outbox` | `@settlement_month`, `@tenant_id`, `@vuk_operating_model` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | THP `329.90` (*Kiracı Emanet Cari*), `600.04.08` (*Kira Gelirleri*), `340` |

---

### Category L: IT Cybersecurity (`Law 5651`), Guard Patrols, Seismic Mustering, ESG (`GSTC`) & CAPEX (`RPT-231` to `RPT-242`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-231` Law No. 5651 Guest Wi-Fi DHCP/NAT Session & TÜBİTAK Time-Stamped WORM Integrity** | `log_date`, `vlan_id` (`7-VLAN Architecture`), `archive_file_name`, `total_dhcp_nat_sessions`, `radius_coa_room_moves_cnt`, `ppsk_isolation_verified`, `sha256_archive_digest`, `tubitak_kamusm_rfc3161_token`, `worm_retention_until_2y`, `signature_verification_status` | Verifies daily `.log.gz` archives are signed with TÜBİTAK Kamu SM RFC 3161 cryptographic time-stamps and tracks RFC 5176 RADIUS `CoA` room-move re-bindings (`P3-54`) | `gx_5651_wifi_worm_logs`, `gov_immutable_audit_trail` | `@date_range`, `@vlan_id`, `@verification_status` | `PDF`, `XLSX`, `CSV` | Law No. 5651 & BTK Statutory 2-Year WORM Retention Certificate |
| **`RPT-232` NFC Guard Tour Patrol Completion, Missed-Checkpoint, Man-Down & Contractor *6331 İSG* Log** | `shift_date`, `guard_staff_id`, `patrol_route_id`, `scheduled_nfc_checkpoints`, `scanned_checkpoints`, `completion_pct`, `missed_checkpoint_ids`, `mandown_accelerometer_alarms`, `active_contractors_on_site`, `sgk_isg_permit_verified_pct` | Audits 450,000 $\text{m}^2$ forest perimeter NFC patrols, guard Man-Down alerts, and Law No. 6331 contractor hot-work/SGK permits | `gx_security_patrols_contractors`, `hr_employees_certifications` | `@date_range`, `@patrol_route_id`, `@missed_only` | `PDF`, `XLSX`, `CSV` | Campus Security & Law No. 6331 Occupational Safety Audit |
| **`RPT-233` Seismic / Fire Emergency RFID Mustering Roll-Call & ADA Priority Extraction Report** | `incident_or_drill_id`, `triggered_at`, `total_in_house_persons`, `ada_wheelchair_fallrisk_persons`, `last_seen_rfid_zone_mapped_cnt`, `mustered_at_8_assembly_points_cnt`, `departed_via_anpr_gate_cnt`, `unaccounted_persons_cnt`, `time_to_100pct_accounted_sec` | Real-time life-safety roll-call across 8 Assembly Points + ADA/Barthel/Morse priority extraction list (`WF-28`) | `pms_reservation_companions`, `spa_ftr_clinical_emr`, `gx_security_patrols_contractors` | `@incident_id`, `@assembly_point_id`, `@unaccounted_only` | `PDF`, `XLSX`, `CSV` | Emergency Life-Safety & AFAD / Fire Brigade Command Manifest |
| **`RPT-234` Mandatory GSTC Stage-3 Carbon (`Scope 1, 2, 3`), Water & *Sıfır Atık / MoTAT* ESG Dossier** | `reporting_month`, `total_guest_nights`, `scope1_natural_gas_fleet_tco2e`, `scope2_grid_elec_tco2e`, `geothermal_avoided_tco2e`, `scope3_fnb_laundry_tco2e`, `kg_co2e_per_guest_night`, `liters_water_per_guest_night`, `motat_180103_medical_waste_kg`, `motat_200125_oil_recovery_pct`, `landfill_diversion_pct` | $\text{Carbon Intensity} = \frac{\text{Scope } 1 + 2 + 3 \text{ kg CO}_2\text{e}}{\text{Total Guest-Nights}}$; reconciles `EWC 18 01 03*` medical waste against `UN-3291` sharps containers (`P3-40`) | `ops_esg_gstc_sustainability_ledger`, `ops_scada_geothermal_telemetry`, `wms_fefo_inventory_lots` | `@reporting_period`, `@waste_stream_ewc` | `PDF`, `XLSX`, `CSV` | Mandatory Turkish GSTC Stage-3 & TSRS / IFRS S1-S2 Sustainability Dossier |
| **`RPT-235`..`RPT-242` Construction CAPEX *Hakediş*, State Grants (*DYS / E-TUYS*), Winter Ski Room & Kids Ecosystem** | *Includes:* **`RPT-235`** *Subcontractor Progress Billing (*Taşeron Hakediş & Yeşil Defter*), GVK Art. 42 `5%` Stopaj, `4/10` KDV2 Tevkifat & SGK *Borcu Yoktur / Ücret Dekontu* Gate (`P3-16`, `P3-57`)*; **`RPT-236`** *120-Point Apartment Commissioning (*Geçici Kabul*) & Fixed-Asset Capitalization (`THP 258 -> 252/253/255`)*; **`RPT-237`** *Ministry of Trade *DYS* (`Karar 5448`) Grant Claim 4-Way Match (`P3-58`) & *E-TUYS* `0% VAT` (`KDV 13/d`) 5-Year Asset Disposal Lock (`P3-17`)*; **`RPT-238`** *7-Authority Ministry Inspection Simulator Readiness Scorecard*; **`RPT-239`** *Winter Ski Room ISO 11088 DIN Torque Certificate, Kartalkaya Mountain Bus Roll-Call (`T-31`) & Unreturned Ski Checkout Block (`P3-15`)*; **`RPT-240`** *4-Tier Kids Club Dual-RFID Guardian Custody, Ceramic Kiln Artifact Tracker & `PEGI` Age-Gated E-Sports Lounge Audit*; **`RPT-241`** *Equestrian Horse Daily Work-Hour Cap (`<=4h`), Pet Hotel (*Pati Kasabası*) Vaccination Gate & Coinless Arcade `e-Ticket` Prize WMS*; **`RPT-242`** **Şikayetvar.com* 120-Minute SLA, Deterministic Root-Cause Attribution & LQA Stealth Mystery Shopper Audit*. | Full cross-domain statutory & operational coverage across Domains 17–28 | `ops_*`, `gx_*`, `fin_*`, `gov_*` | `@date_range`, `@subcontractor_id`, `@authority_code` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML`, `MUHSGK XML` | THP `252`, `253`, `255`, `258`, `320`, `360`, `602` (*Devlet Teşvikleri*) |

---

### Category M & N: Multi-Property Holding Consolidation, AI Frontier Models (`M01–M20`), Digital Twin (`Panoptesh-Sim`) & Migration (`RPT-243` to `RPT-255`)

| Report ID & Name | Key Columns (Exact Schema Projections) | Mathematical Formulas & Business Logic | Source Tables (`PG 17` / `ClickHouse`) | Filter Parameters | Export Formats | USALI 12th / THP Reconciliation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`RPT-243` Multi-Property Holding Consolidated P&L & Balance Sheet (`IFRS 10` / `TMS`)** | `property_id`, `property_name`, `blueprint_type` (`BP-01..04`), `gross_rev_try`, `intercompany_elimination_try`, `consolidated_net_rev_try`, `departmental_profit_try`, `undistributed_exp_try`, `consolidated_gop_try`, `consolidated_ebitda_try` | Eliminates inter-company ClubPoints, central commissary transfers, and management fees across holding entities | `mp_intercompany_clearing_ledger`, `fin_usali_thp_gl_entries`, `ch.fact_usali_monthly_pl` | `@accounting_period`, `@holding_group_id`, `@currency_mode` | `PDF`, `XLSX`, `CSV` | Consolidated Holding USALI & THP (`136 / 336` Eliminated) |
| **`RPT-244` Arm's-Length Inter-Company ClubPoints Due-To / Due-From Clearing Statement (`KVK Art. 13`)** | `settlement_month`, `home_property_id`, `host_property_id`, `redeemed_points`, `occupancy_tier_alpha`, `host_bar_try`, `mvc_cost_floor_try`, `computed_transfer_price_try`, `due_to_336_try`, `due_from_136_try`, `net_settlement_efatura_uuid` | **Transfer Pricing Formula:** $R_{\text{inter}}(t) = \max(C_{\text{floor}}, \; \alpha_{\text{occ}}(t) \times \text{BAR}_t)$ | `mp_intercompany_clearing_ledger`, `ts_clubpoints_ledger`, `fin_gib_einvoice_outbox` | `@settlement_month`, `@property_pair` | `PDF`, `XLSX`, `CSV`, `UBL-TR XML` | THP `136` (*Diğer Çeşitli Alacaklar*) $\leftrightarrow$ `336` (*Diğer Çeşitli Borçlar*) |
| **`RPT-245` AI Frontier Models (`M01–M20`) Forecast Accuracy (`MAPE`) & Accepted-Proposal ROI Ledger** | `model_code` (`M01..M20`), `model_name`, `proposals_generated`, `accepted_by_human_cnt`, `rejected_cnt`, `forecast_mape_pct`, `verified_incremental_rev_try`, `verified_cost_savings_try`, `net_ai_roi_try` | $\text{MAPE} = \frac{1}{n}\sum_{t=1}^n \left|\frac{A_t - F_t}{A_t}\right|$; tracks actual financial lift of human-approved AI proposals | `ai_action_proposals`, `ai_recommendations`, `gov_maker_checker_proposals` | `@date_range`, `@model_code`, `@accepted_only` | `PDF`, `XLSX`, `CSV` | AI Governance & Value Attribution Ledger |
| **`RPT-246` Zero-PII AI Copilot (`T01–T45`) Query Audit & Redaction Security Log (`P2-J05`)** | `tool_call_id`, `timestamp`, `user_id`, `user_role_tier`, `tool_code` (`T01..T45`), `security_barrier_view_queried`, `rows_returned`, `pii_redaction_triggered_cnt`, `blocked_unauthorized_scope_flag`, `execution_ms` | Verifies every AI Copilot tool call executed strictly under `ai_copilot_ro` with zero TCKN/Phone/EMR leakage (`P2-J05`) | `gov_immutable_audit_trail`, `ai_action_proposals` | `@date_range`, `@tool_code`, `@user_id` | `PDF`, `XLSX`, `CSV` | KVKK Art. 12 Technical Security & Zero-PII AI Audit |
| **`RPT-247`..`RPT-255` God View Replay, Webhook Health, KVKK Cold Vault, `Panoptesh-Sim` & ElektraWeb Cutover Reports** | *Includes:* **`RPT-247`** *God View 1-Minute Flight-Recorder Anomaly & Crisis Replay Log (`fact_godview_state_1m`)*; **`RPT-248`** *Open API & 65 Signed Webhook (`WH-01..65`) Delivery SLA & DLQ Retry Report*; **`RPT-249`** *Universal Hardware HAL (`panoptesh-hald`) Device Heartbeat & Edge Offline Mesh Survival Audit*; **`RPT-250`** *KVKK Art. 7/11 Crypto-Shredding Certificate & Statutory Cold Vault (`ROLE_TAX_AUDITOR_ONLY`) Register (`P3-59`)*; **`RPT-251`** *ISO 9001/14001/22000/45001/50001 `DÖF` (CAPA) Root-Cause & Recurring Defect Matrix*; **`RPT-252`** *Shift Handover (*Vardiya Devir Defteri*) Counter-Signature Compliance*; **`RPT-253`** *`Panoptesh-Sim` 365-Day Digital Twin 12-Invariant (`INV-01..12`) Verification Certificate*; **`RPT-254`** *Legacy ElektraWeb Golden Record Deduplication (`HOUSEHOLD_LINKED` `P2-I02` & `TCKN_INVALID_LEGACY` `P2-I01`) Audit*; **`RPT-255`** *14-Day Parallel Shadow Run & Thursday `03:00 AM` `GENESIS_CUTOVER_SEAL` Reconciliation Certificate*. | Complete platform governance, cutover, and observability verification | `gov_*`, `iam_*`, `collab_*`, `ch.fact_godview_state_1m` | `@date_range`, `@invariant_id`, `@cutover_batch` | `PDF`, `XLSX`, `CSV` | Enterprise Audit & Cutover Sign-Off |

---

## 3. Concrete SQL & ClickHouse Materialized View Definitions for the Top 15 Mission-Critical Daily Reconciliation Reports

### 3.1 `MV-01`: Daily Trial Balance vs. GL Control & Three-Ledger Conservation (`RPT-003`) — PostgreSQL 17.11
```sql
CREATE MATERIALIZED VIEW mv_rpt003_daily_trial_balance_reconciliation AS
WITH folio_movements AS (
    SELECT
        fp.business_date,
        f.ledger_class, -- 'GUEST_LEDGER', 'DEPOSIT_LEDGER', 'CITY_LEDGER'
        SUM(CASE WHEN fp.posting_direction = 'DEBIT'  THEN fp.amount_try ELSE 0 END) AS debits_try,
        SUM(CASE WHEN fp.posting_direction = 'CREDIT' THEN fp.amount_try ELSE 0 END) AS credits_try,
        SUM(CASE WHEN fp.posting_direction = 'DEBIT'  THEN fp.amount_try ELSE -fp.amount_try END) AS net_delta_try
    FROM fin_folio_postings fp
    JOIN fin_folios f ON f.folio_id = fp.folio_id
    GROUP BY fp.business_date, f.ledger_class
),
gl_controls AS (
    SELECT
        gl.business_date,
        CASE
            WHEN gl.thp_account_code LIKE '108.90%' THEN 'GUEST_LEDGER'
            WHEN gl.thp_account_code LIKE '340.01%' THEN 'DEPOSIT_LEDGER'
            WHEN gl.thp_account_code LIKE '120.02%' THEN 'CITY_LEDGER'
        END AS ledger_class,
        SUM(gl.debit_try - gl.credit_try) AS gl_net_delta_try
    FROM fin_usali_thp_gl_entries gl
    WHERE gl.thp_account_code SIMILAR TO '(108\.90|340\.01|120\.02)%'
    GROUP BY gl.business_date, 2
)
SELECT
    s.business_date,
    s.ledger_class,
    s.opening_balance_try,
    COALESCE(fm.debits_try, 0.00) AS debit_postings_today,
    COALESCE(fm.credits_try, 0.00) AS credit_postings_today,
    COALESCE(fm.net_delta_try, 0.00) AS subledger_net_movement_try,
    s.opening_balance_try + COALESCE(fm.net_delta_try, 0.00) AS computed_closing_balance_try,
    s.closing_balance_try AS snapshot_closing_balance_try,
    COALESCE(gc.gl_net_delta_try, 0.00) AS thp_gl_control_movement_try,
    (COALESCE(fm.net_delta_try, 0.00) - COALESCE(gc.gl_net_delta_try, 0.00)) AS subledger_vs_gl_variance_try
FROM fin_three_ledger_snapshots s
LEFT JOIN folio_movements fm
    ON fm.business_date = s.business_date AND fm.ledger_class = s.ledger_class
LEFT JOIN gl_controls gc
    ON gc.business_date = s.business_date AND gc.ledger_class = s.ledger_class
WITH DATA;

CREATE UNIQUE INDEX ux_mv_rpt003_date_ledger ON mv_rpt003_daily_trial_balance_reconciliation (business_date, ledger_class);
```

### 3.2 `MV-02`: Jandarma / EGM KBS Mismatch & Statutory SLA Matrix (`RPT-007`) — PostgreSQL 17.11
```sql
CREATE MATERIALIZED VIEW mv_rpt007_kbs_mismatch_matrix AS
SELECT
    r.property_id,
    u.unit_no,
    r.reservation_id,
    c.companion_id,
    c.nationality_iso,
    fn_tckn_is_valid(c.raw_tckn_encrypted_ref) AS tckn_checksum_valid,
    c.actual_checkin_at,
    c.actual_checkout_at,
    k.kbs_transmission_status,
    k.kbs_authority_ack_no,
    k.transmitted_at,
    EXTRACT(EPOCH FROM (COALESCE(k.transmitted_at, NOW()) - c.actual_checkin_at)) / 60.0 AS checkin_to_kbs_minutes,
    CASE
        WHEN c.actual_checkin_at IS NOT NULL AND c.actual_checkout_at IS NULL AND k.kbs_transmission_status = 'ACK_IN_HOUSE' THEN 'MATCHED_IN_HOUSE'
        WHEN c.actual_checkin_at IS NOT NULL AND c.actual_checkout_at IS NULL AND fn_tckn_is_valid(c.raw_tckn_encrypted_ref) = FALSE THEN 'ERR_INVALID_OR_MISSING_TCKN'
        WHEN c.actual_checkin_at IS NOT NULL AND c.actual_checkout_at IS NULL AND (k.kbs_transmission_status IS NULL OR k.kbs_transmission_status <> 'ACK_IN_HOUSE') THEN 'ERR_IN_HOUSE_NOT_REPORTED_TO_KBS'
        WHEN c.actual_checkout_at IS NOT NULL AND k.kbs_transmission_status = 'ACK_IN_HOUSE' THEN 'ERR_DEPARTED_STILL_ACTIVE_IN_KBS'
        ELSE 'MATCHED_DEPARTED'
    END AS kbs_reconciliation_state
FROM pms_reservation_companions c
JOIN pms_reservations r ON r.reservation_id = c.reservation_id
LEFT JOIN inv_physical_units u ON u.physical_unit_id = r.physical_unit_id
LEFT JOIN pms_kbs_transmission_outbox k ON k.companion_id = c.companion_id AND k.is_latest_event = TRUE
WHERE c.actual_checkin_at >= CURRENT_DATE - INTERVAL '30 days'
WITH DATA;

CREATE UNIQUE INDEX ux_mv_rpt007_comp ON mv_rpt007_kbs_mismatch_matrix (companion_id);
```

### 3.3 `MV-03`: KMK *Aidat* Arrears & Statutory 5%/Month Capped Late Penalty (`RPT-101`) — PostgreSQL 17.11
```sql
CREATE MATERIALIZED VIEW mv_rpt101_kmk_aidat_arrears_statutory_interest AS
SELECT
    a.assessment_id,
    a.deed_id,
    d.block_code,
    d.unit_no,
    d.week_no,
    a.owner_identity_id,
    a.fiscal_year,
    a.tranche_type,
    a.due_date,
    a.assessed_principal_try,
    a.paid_principal_try,
    (a.assessed_principal_try - a.paid_principal_try) AS unpaid_principal_try,
    GREATEST(0, (CURRENT_DATE - a.due_date)) AS days_overdue,
    ROUND(
        (a.assessed_principal_try - a.paid_principal_try) * 0.05 * (GREATEST(0, (CURRENT_DATE - a.due_date))::NUMERIC / 30.0),
        2
    ) AS uncapped_raw_penalty_try,
    -- KMK Art. 20 & Finding P2-F03: Simple 5%/month pro-rata strictly capped at 100% of unpaid principal
    LEAST(
        (a.assessed_principal_try - a.paid_principal_try),
        ROUND((a.assessed_principal_try - a.paid_principal_try) * 0.05 * (GREATEST(0, (CURRENT_DATE - a.due_date))::NUMERIC / 30.0), 2)
    ) AS statutory_capped_penalty_try,
    (a.assessed_principal_try - a.paid_principal_try) + LEAST(
        (a.assessed_principal_try - a.paid_principal_try),
        ROUND((a.assessed_principal_try - a.paid_principal_try) * 0.05 * (GREATEST(0, (CURRENT_DATE - a.due_date))::NUMERIC / 30.0), 2)
    ) AS total_collectible_balance_try,
    (a.assessed_principal_try > a.paid_principal_try AND CURRENT_DATE > a.due_date) AS is_voting_and_booking_locked
FROM ts_hoa_aidat_assessments a
JOIN ts_fractional_deeds d ON d.deed_id = a.deed_id
WHERE a.assessed_principal_try > a.paid_principal_try
WITH DATA;

CREATE UNIQUE INDEX ux_mv_rpt101_assessment ON mv_rpt101_kmk_aidat_arrears_statutory_interest (assessment_id);
```

### 3.4 `MV-04`: F&B Actual vs. Theoretical (`AvT`) Cost (`SMM`) Variance (`RPT-191`) — PostgreSQL 17.11
```sql
CREATE MATERIALIZED VIEW mv_rpt191_fnb_avt_smm_variance AS
WITH theoretical_depletion AS (
    SELECT
        DATE_TRUNC('month', h.business_date)::DATE AS period_month,
        h.depot_id,
        bom.raw_sku_id AS sku_id,
        SUM(
            li.quantity
            * bom.net_qty_per_portion
            * (1.0 / NULLIF(1.0 - bom.prep_yield_loss_pct, 0))
            * CASE li.modifier_intensity
                WHEN 'NO'    THEN 0.0
                WHEN 'LIGHT' THEN 0.5
                WHEN 'EXTRA' THEN 1.5
                ELSE 1.0
              END
        ) AS theoretical_qty_used
    FROM pos_check_line_items li
    JOIN pos_checks_headers h ON h.check_id = li.check_id
    JOIN wms_nested_recipe_boms bom ON bom.parent_menu_item_id = li.menu_item_id
    WHERE h.check_status = 'CLOSED_PAID' AND li.is_voided = FALSE
    GROUP BY 1, 2, 3
)
SELECT
    smm.reconciliation_id,
    smm.period_month,
    smm.depot_id,
    smm.sku_id,
    s.sku_name,
    s.base_uom,
    smm.opening_qty,
    smm.received_grn_qty,
    smm.net_transfer_qty,
    smm.staff_meal_credit_qty,
    smm.closing_physical_qty,
    (smm.opening_qty + smm.received_grn_qty + smm.net_transfer_qty - smm.staff_meal_credit_qty - smm.closing_physical_qty) AS actual_consumed_qty,
    COALESCE(td.theoretical_qty_used, 0.000) AS theoretical_bom_qty,
    (smm.opening_qty + smm.received_grn_qty + smm.net_transfer_qty - smm.staff_meal_credit_qty - smm.closing_physical_qty) - COALESCE(td.theoretical_qty_used, 0.000) AS unexplained_variance_qty,
    ROUND(
        ((smm.opening_qty + smm.received_grn_qty + smm.net_transfer_qty - smm.staff_meal_credit_qty - smm.closing_physical_qty) - COALESCE(td.theoretical_qty_used, 0.000)) * smm.wac_unit_cost_try,
        2
    ) AS unexplained_variance_try
FROM wms_monthly_smm_reconciliations smm
JOIN wms_sku_master s ON s.sku_id = smm.sku_id
LEFT JOIN theoretical_depletion td
    ON td.period_month = smm.period_month AND td.depot_id = smm.depot_id AND td.sku_id = smm.sku_id
WITH DATA;
```

### 3.5 `MV-05`: ClubPoints & RCI Deferred Revenue Liability Roll-Forward (`RPT-078`) — PostgreSQL 17.11
```sql
CREATE MATERIALIZED VIEW mv_rpt078_clubpoints_liability_rollforward AS
SELECT
    DATE_TRUNC('month', cp.transaction_at)::DATE AS accounting_month,
    cp.property_id,
    SUM(CASE WHEN cp.trx_type = 'OPENING_BALANCE'     THEN cp.points_delta ELSE 0 END) AS opening_points,
    SUM(CASE WHEN cp.trx_type = 'MINT_ANNUAL_ELECTION' THEN cp.points_delta ELSE 0 END) AS minted_points,
    SUM(CASE WHEN cp.trx_type = 'REDEEM_STAY_OR_SPA'  THEN ABS(cp.points_delta) ELSE 0 END) AS redeemed_points,
    SUM(CASE WHEN cp.trx_type = 'EXPIRE_BREAKAGE'     THEN ABS(cp.points_delta) ELSE 0 END) AS expired_breakage_points,
    SUM(cp.points_delta) AS net_points_movement,
    SUM(CASE WHEN cp.trx_type = 'MINT_ANNUAL_ELECTION' THEN cp.ifrs15_deferred_try ELSE 0 END) AS deferred_liability_added_try,
    SUM(CASE WHEN cp.trx_type = 'REDEEM_STAY_OR_SPA'  THEN cp.ifrs15_recognized_rev_try ELSE 0 END) AS revenue_recognized_on_redemption_try,
    SUM(CASE WHEN cp.trx_type = 'EXPIRE_BREAKAGE'     THEN cp.ifrs15_recognized_rev_try ELSE 0 END) AS breakage_revenue_recognized_try,
    SUM(cp.ifrs15_deferred_try - cp.ifrs15_recognized_rev_try) AS net_thp_380_480_liability_delta_try
FROM ts_clubpoints_ledger cp
GROUP BY 1, 2
WITH DATA;
```

### 3.6 `MV-06`: SGK *Medula V3* & International Health Tourism (`KDV 13/l`) Claim Aging (`RPT-133`) — PostgreSQL 17.11
```sql
CREATE MATERIALIZED VIEW mv_rpt133_medula_health_tourism_claim_aging AS
SELECT
    emr.emr_dossier_id,
    emr.reservation_id,
    emr.payer_type, -- 'SGK_MEDULA_FTR', 'INTL_GOP_INSURANCE', 'FOREIGN_SELF_PAY_KDV13L'
    emr.medula_takip_no,
    emr.prescribed_ftr_sessions,
    emr.completed_uss_synced_sessions,
    (emr.passport_non_resident_verified AND emr.border_entry_stamp_scanned AND emr.ministry_auth_cert_active) AS kdv_13l_0pct_eligible,
    f_med.window_balance_try AS window3_0pct_clinical_billed_try,
    f_acc.window_balance_try AS window1_10pct_accommodation_billed_try,
    emr.claim_submitted_at::DATE AS submission_date,
    (CURRENT_DATE - emr.claim_submitted_at::DATE) AS claim_aging_days,
    CASE
        WHEN CURRENT_DATE - emr.claim_submitted_at::DATE <= 30 THEN '0_30_DAYS'
        WHEN CURRENT_DATE - emr.claim_submitted_at::DATE <= 60 THEN '31_60_DAYS'
        WHEN CURRENT_DATE - emr.claim_submitted_at::DATE <= 90 THEN '61_90_DAYS'
        ELSE '90_PLUS_OVERDUE'
    END AS aging_bucket
FROM spa_ftr_clinical_emr emr
LEFT JOIN fin_folios f_med ON f_med.reservation_id = emr.reservation_id AND f_med.window_no = 3
LEFT JOIN fin_folios f_acc ON f_acc.reservation_id = emr.reservation_id AND f_acc.window_no = 1
WHERE emr.claim_settlement_status <> 'SETTLED_PAID'
WITH DATA;
```

### 3.7 `MV-07`: *Kapalı Sokaklar* Concessionaire *Ciro Kirası* & VUK Double-VAT Settlement (`RPT-230`) — PostgreSQL 17.11
```sql
CREATE MATERIALIZED VIEW mv_rpt230_kapali_sokaklar_ciro_kirasi_settlement AS
WITH monthly_taps AS (
    SELECT
        DATE_TRUNC('month', fp.business_date)::DATE AS settlement_month,
        fp.commercial_lease_id AS lease_id,
        SUM(fp.amount_try) AS gross_wristband_sales_try
    FROM fin_folio_postings fp
    WHERE fp.commercial_lease_id IS NOT NULL AND fp.is_reversal = FALSE
    GROUP BY 1, 2
)
SELECT
    l.lease_id,
    l.shop_unit_code,
    l.tenant_legal_name,
    l.tenant_vkn,
    l.vuk_operating_model, -- 'MODEL_A_PASS_THROUGH_GL329' vs 'MODEL_B_SUBCONTRACT_GL740'
    mt.settlement_month,
    COALESCE(mt.gross_wristband_sales_try, 0.00) AS gross_wristband_turnover_try,
    l.monthly_minimum_base_rent_try,
    l.turnover_rent_pct,
    ROUND(COALESCE(mt.gross_wristband_sales_try, 0.00) * l.turnover_rent_pct, 2) AS raw_ciro_kirasi_try,
    GREATEST(l.monthly_minimum_base_rent_try, ROUND(COALESCE(mt.gross_wristband_sales_try, 0.00) * l.turnover_rent_pct, 2)) AS effective_rent_ex_kdv_try,
    ROUND(GREATEST(l.monthly_minimum_base_rent_try, ROUND(COALESCE(mt.gross_wristband_sales_try, 0.00) * l.turnover_rent_pct, 2)) * 1.20, 2) AS effective_rent_inc_20pct_kdv_try,
    l.current_month_submeter_utility_try,
    -- P3-01: Rolling 60-day 5% Chargeback Reserve on Model A Pass-Through
    CASE WHEN l.vuk_operating_model = 'MODEL_A_PASS_THROUGH_GL329'
         THEN ROUND(COALESCE(mt.gross_wristband_sales_try, 0.00) * 0.05, 2)
         ELSE 0.00
    END AS retained_chargeback_reserve_5pct_try,
    COALESCE(mt.gross_wristband_sales_try, 0.00)
      - ROUND(GREATEST(l.monthly_minimum_base_rent_try, ROUND(COALESCE(mt.gross_wristband_sales_try, 0.00) * l.turnover_rent_pct, 2)) * 1.20, 2)
      - l.current_month_submeter_utility_try
      - CASE WHEN l.vuk_operating_model = 'MODEL_A_PASS_THROUGH_GL329' THEN ROUND(COALESCE(mt.gross_wristband_sales_try, 0.00) * 0.05, 2) ELSE 0.00 END
      AS net_payable_to_tenant_on_5th_try
FROM fin_commercial_tenant_leases l
LEFT JOIN monthly_taps mt ON mt.lease_id = l.lease_id
WITH DATA;
```

### 3.8 `MV-08` to `MV-15`: Additional Mission-Critical Daily Reconciliation Views (PostgreSQL 17.11 & ClickHouse 24.8)

```sql
-- MV-08: 14-Day Law No. 6502 Cayma Hakkı Zero-Payment & Escrow Compliance (RPT-105)
CREATE MATERIALIZED VIEW mv_rpt105_6502_cayma_zero_payment_audit AS
SELECT
    c.contract_id,
    c.buyer_identity_id,
    c.contract_signed_date,
    (c.contract_signed_date + INTERVAL '14 days')::DATE AS statutory_unlock_date,
    c.contract_price_try,
    COALESCE(SUM(fp.amount_try), 0.00) AS total_cash_or_cc_collected_in_window_try,
    COUNT(s.senet_id) FILTER (WHERE s.created_at::DATE <= (c.contract_signed_date + INTERVAL '14 days')::DATE) AS senet_issued_in_window_cnt,
    (COALESCE(SUM(fp.amount_try), 0.00) = 0.00 AND COUNT(s.senet_id) FILTER (WHERE s.created_at::DATE <= (c.contract_signed_date + INTERVAL '14 days')::DATE) = 0) AS is_p2_f01_compliant
FROM ts_contracts_6502 c
LEFT JOIN fin_folio_postings fp ON fp.ts_contract_id = c.contract_id AND fp.posted_at::DATE <= (c.contract_signed_date + INTERVAL '14 days')::DATE
LEFT JOIN ts_promissory_notes_senet s ON s.contract_id = c.contract_id
WHERE CURRENT_DATE <= (c.contract_signed_date + INTERVAL '14 days')::DATE
GROUP BY c.contract_id;

-- MV-09: TİTCK Pharma Congress Sponsor Window 1 vs HCP Personal Window 2 Firewall (RPT-038)
CREATE MATERIALIZED VIEW mv_rpt038_titck_pharma_congress_firewall AS
SELECT
    r.group_block_id,
    r.pharma_sponsor_code,
    r.reservation_id,
    SUM(fp.amount_try) FILTER (WHERE f.window_no = 1 AND fp.trx_category = 'ROOM_SGL_CONTRACTED') AS sponsor_window1_sgl_try,
    SUM(fp.amount_try) FILTER (WHERE f.window_no = 1 AND fp.trx_category NOT IN ('ROOM_SGL_CONTRACTED', 'CONGRESS_DDP_SCIENTIFIC')) AS illegal_sponsor_leakage_try,
    SUM(fp.amount_try) FILTER (WHERE f.window_no = 2 AND fp.trx_category = 'COMPANION_DBL_SGL_DIFF') AS hcp_window2_companion_diff_try,
    SUM(fp.amount_try) FILTER (WHERE f.window_no = 2 AND fp.trx_category IN ('MINIBAR', 'ALCOHOL', 'SPA_LEISURE', 'ROOM_UPGRADE')) AS hcp_window2_personal_extras_try
FROM pms_reservations r
JOIN fin_folios f ON f.reservation_id = r.reservation_id
JOIN fin_folio_postings fp ON fp.folio_id = f.folio_id
WHERE r.is_titck_pharma_congress = TRUE
GROUP BY r.group_block_id, r.pharma_sponsor_code, r.reservation_id;

-- MV-10: TGA Turizm Payı (0.75%) & Konaklama Vergisi (2%) Statutory Tax Working Paper (RPT-228)
CREATE MATERIALIZED VIEW mv_rpt228_statutory_tourism_accommodation_taxes AS
SELECT
    DATE_TRUNC('month', fp.business_date)::DATE AS tax_month,
    fp.property_id,
    SUM(fp.net_amount_try) FILTER (WHERE fp.is_konaklama_vergisi_subject = TRUE AND fp.gib_exemption_code IS DISTINCT FROM '351') AS konaklama_taxable_base_try,
    ROUND(SUM(fp.net_amount_try) FILTER (WHERE fp.is_konaklama_vergisi_subject = TRUE AND fp.gib_exemption_code IS DISTINCT FROM '351') * 0.02, 2) AS konaklama_vergisi_2pct_try,
    SUM(fp.net_amount_try) FILTER (WHERE fp.is_tga_turizm_payi_subject = TRUE) AS tga_taxable_base_try,
    ROUND(SUM(fp.net_amount_try) FILTER (WHERE fp.is_tga_turizm_payi_subject = TRUE) * 0.0075, 2) AS tga_turizm_payi_binde75_try
FROM fin_folio_postings fp
WHERE fp.posting_direction = 'DEBIT'
GROUP BY 1, 2;

-- MV-11: Bank POS Valor Cash-Flow & MDR Commission Variance (RPT-229)
CREATE MATERIALIZED VIEW mv_rpt229_pos_valor_commission_reconciliation AS
SELECT
    v.acquiring_bank_code,
    v.expected_valor_date,
    COUNT(v.settlement_id) AS slip_count,
    SUM(v.gross_slip_try) AS gross_maturing_try,
    SUM(ROUND(v.gross_slip_try * v.contracted_mdr_pct, 2)) AS contracted_mdr_commission_try,
    SUM(COALESCE(v.bank_mt940_deducted_comm_try, ROUND(v.gross_slip_try * v.contracted_mdr_pct, 2))) AS actual_deducted_comm_try,
    SUM(COALESCE(v.bank_mt940_deducted_comm_try, 0.00) - ROUND(v.gross_slip_try * v.contracted_mdr_pct, 2)) FILTER (WHERE v.bank_mt940_reconciled = TRUE) AS mdr_over_deduction_claim_try,
    SUM(v.gross_slip_try - ROUND(v.gross_slip_try * v.contracted_mdr_pct, 2)) AS expected_net_valor_cash_try
FROM fin_bank_pos_valor_settlements v
GROUP BY v.acquiring_bank_code, v.expected_valor_date;

-- MV-12: Timeshare Rental Pool (Kiralama Havuzu) Consignment Payout & Aidat Offset (RPT-079)
CREATE MATERIALIZED VIEW mv_rpt079_rental_pool_owner_settlement AS
SELECT
    rpc.consignment_id,
    rpc.deed_id,
    rpc.owner_identity_id,
    rpc.settlement_month,
    rpc.transient_nights_sold,
    rpc.gross_room_revenue_try,
    rpc.ota_commission_deduction_try,
    rpc.turnover_cleaning_deduction_try,
    rpc.narven_management_share_try,
    rpc.withholding_stopaj_20pct_try,
    (rpc.gross_room_revenue_try - rpc.ota_commission_deduction_try - rpc.turnover_cleaning_deduction_try - rpc.narven_management_share_try - rpc.withholding_stopaj_20pct_try) AS net_owner_distributable_try,
    LEAST(
        (rpc.gross_room_revenue_try - rpc.ota_commission_deduction_try - rpc.turnover_cleaning_deduction_try - rpc.narven_management_share_try - rpc.withholding_stopaj_20pct_try),
        COALESCE(aid.unpaid_principal_try, 0.00)
    ) AS auto_aidat_offset_try
FROM ts_rental_pool_consignments rpc
LEFT JOIN mv_rpt101_kmk_aidat_arrears_statutory_interest aid ON aid.deed_id = rpc.deed_id
WHERE CURRENT_DATE >= rpc.stay_checkout_date + INTERVAL '14 days'; -- P3-23 14-day Airbnb clawback escrow

-- MV-13: Subcontractor CAPEX Hakediş, GVK Art. 42 (5% Stopaj), 4/10 KDV2 Tevkifat & SGK Gate (RPT-235)
CREATE MATERIALIZED VIEW mv_rpt235_subcontractor_hakedis_sgk_gate AS
SELECT
    w.work_order_id AS hakedis_id,
    w.vendor_id,
    w.gross_boq_metraj_try,
    w.advance_amortization_try,
    w.retention_nakit_teminat_try,
    w.cafeteria_and_utility_deduction_try, -- P3-16
    ROUND((w.gross_boq_metraj_try - w.advance_amortization_try) * 0.05, 2) AS gvk_art42_5pct_stopaj_try,
    ROUND((w.gross_boq_metraj_try - w.advance_amortization_try) * 0.20 * 0.40, 2) AS kdv2_4_10_tevkifat_code601_try,
    (w.sgk_borcu_yoktur_valid_current_month AND w.worker_payroll_dekont_matched) AS eft_release_unlocked
FROM ops_cmms_work_orders w
WHERE w.is_capex_subcontractor_hakedis = TRUE;

-- MV-14: ClickHouse Real-Time Manager Flash & GOPPAR AggregatingMergeTree View (RPT-001)
-- Executed on ClickHouse 24.8 OLAP Cluster:
CREATE MATERIALIZED VIEW ch_panoptesh.mv_rpt001_manager_flash_rt
ENGINE = AggregatingMergeTree()
PARTITION BY toYYYYMM(business_date)
ORDER BY (property_id, business_date, segment_code)
AS SELECT
    property_id,
    business_date,
    segment_code,
    sumState(occupied_room_nights) AS rn_sold_state,
    sumState(net_room_revenue_try) AS room_rev_state,
    sumState(net_fnb_revenue_try) AS fnb_rev_state,
    sumState(net_spa_revenue_try) AS spa_rev_state,
    sumState(direct_variable_cost_try) AS var_cost_state
FROM ch_panoptesh.fact_daily_segment_postings
GROUP BY property_id, business_date, segment_code;

-- MV-15: ClickHouse Geothermal PHE Fouling (R_f) & Pool Chemistry Anomaly Rollup (RPT-220 / RPT-221)
CREATE MATERIALIZED VIEW ch_panoptesh.mv_rpt220_scada_phe_fouling_hourly
ENGINE = ReplacingMergeTree()
PARTITION BY toYYYYMM(reading_hour)
ORDER BY (phe_unit_id, reading_hour)
AS SELECT
    phe_unit_id,
    toStartOfHour(reading_timestamp) AS reading_hour,
    avg(lmtd_delta_t_c) AS avg_lmtd_c,
    avg(heat_duty_kw) AS avg_duty_kw,
    avg(fouling_resistance_rf_m2k_w) AS avg_rf,
    max(fouling_resistance_rf_m2k_w) >= 0.00035 AS cip_acid_descale_required
FROM ch_panoptesh.fact_scada_geothermal_1m
GROUP BY phe_unit_id, reading_hour;
```

---

## 4. Master USALI 12th Revised Edition $\leftrightarrow$ Turkish Uniform Chart of Accounts (`THP`) Cross-Reconciliation Matrix

| USALI 12th Ed. Schedule / Department | USALI Revenue & Cost Buckets | Turkish THP Revenue Accounts (`600–602`) | Turkish THP Cost & Expense Accounts (`620–632` / `740–780`) | Turkish THP Balance Sheet Control (`100–480`) | Reconciling Panoptesh Reports |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Schedule 1: Rooms** (`Transient, Group, Package, Lock-Off`) | Rooms Revenue, Allowances, HK/FO Labor, Laundry, OTA Commissions | `600.01` *Konaklama Gelirleri*, `610.01` *Satıştan İadeler/İskontolar* | `740.01` *Oda Direkt İşçilik*, `740.02` *Çamaşırhane*, `760.02` *OTA Komisyonları* (`-> 741/761 -> 622/631`) | `108.90` *Konaklayan Misafir Cari*, `120.02` *Acentalar*, `340.01` *Avanslar* | `RPT-001`, `RPT-003`, `RPT-009`, `RPT-016`, `RPT-027`, `RPT-035`, `RPT-061`, `RPT-226` |
| **Schedule 2: Food & Beverage** (`Restaurants, Buffet, Banquet, IRD`) | Food Sales, Beverage Sales, Room Hire, AV, Cost of F&B Sold (`SMM`), Kitchen/Service Payroll | `600.02` *Yiyecek & İçecek Gelirleri*, `600.05` *Banket & MICE Salon Gelirleri* | `150/152/153 -> 620/621/622` *SMM*, `740.02` *Mutfak/Servis İşçilik* | `150` *İlk Madde ve Malzeme*, `153` *Ticari Mallar*, `320` *Satıcılar* | `RPT-161`, `RPT-162`, `RPT-165`, `RPT-167`, `RPT-191`, `RPT-192`, `RPT-226` |
| **Schedule 3: Health Club, Medical SPA & FTR Clinic** (`Ashvin`) | Balneotherapy, FTR Sessions, *Aile Banyoları*, Local Memberships, Peloid/Back-Bar Cost | `600.03` *Yurtiçi Spa & FTR*, `601.03` *Uluslararası Sağlık Turizmi (`KDV 13/l Code 351`)* | `740.03` *Terapist/Hekim İşçilik & Prim*, `740.03.02` *Peloid & Sarf Malzeme* | `120.08` *SGK Medula & Uluslararası Sigorta GOP Alacakları*, `380.03` *Üyelik Gelirleri* | `RPT-126`, `RPT-127`, `RPT-130`, `RPT-131`, `RPT-133`, `RPT-134`, `RPT-226` |
| **Schedule 4: Other Operated Departments & Deeded Timeshare (`Devremülk & HOA`)** | *Kasaba Market*, Rental Pool Mgmt Fee, ClubPoints Breakage, Secondary Resale ROFR, *Kapalı Sokaklar* Rent, Ski Room | `600.04` *Market, Kiralama Havuzu Komisyonu, Ciro Kirası*, `642` *Aidat Gecikme Tazminatı* | `621.04` *Market SMM*, `740.04` *Ortak Alan & KMK Bakım Giderleri*, `760.10` *Devremülk Satış Primleri* | `120.05` *Aidat Alacakları*, `121` *Nama Yazılı Senetler*, `329.90` *Kiracı Emanet*, `380/480` *ClubPoints Erteleme* | `RPT-076`..`RPT-110`, `RPT-166`, `RPT-230`, `RPT-239`, `RPT-244` |
| **Schedules 5–10: Undistributed Operating Expenses** (`A&G, IT, S&M, POM, Utilities`) | Executive/FinOps, IT (`5651/HAL`), Sales/CRO, Engineering CMMS, Geothermal/Elec/Water Utilities | `602` *DYS / E-TUYS Devlet Teşvikleri*, `646/656` *Kambiyo Kâr/Zarar* | `770` *Genel Yönetim* (`-> 771 -> 632`), `760` *Pazarlama Satış* (`-> 761 -> 631`), `740.09` *Teknik Bakım & Enerji* | `252/253/255` *Maddi Duran Varlıklar*, `258` *Yapılmakta Olan Yatırımlar*, `335` *Personele Borçlar*, `360/361` *Vergi/SGK* | `RPT-220`..`RPT-229`, `RPT-231`..`RPT-237`, `RPT-243` |
