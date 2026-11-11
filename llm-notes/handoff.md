# PANOPTES ENTERPRISE PLATFORM — ARCHITECTURAL HANDOFF & STANDALONE GUIDE

> **CRITICAL CONTEXT-WINDOW, WORKFLOW & DOCUMENT HYGIENE RULES FOR ALL AGENTS:**
> 1. **Keep `FINAL_PRODUCT_OUTLINE.md` 100% Pure Product Content:** [`/Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md) is the live master product specification. **NEVER contaminate `FINAL_PRODUCT_OUTLINE.md` with version history, draft lineage, red-team IDs (`CRITICAL-xx`, `RT-xx`, `I-1`, `P-1`), or references to which model/subagent suggested a change.**
> 2. **Multi-Step Top-Down Methodology (Never Dump the Whole System in One Run):** The Founder intentionally structured this project from **Big Picture $\rightarrow$ Smaller Parts**. Do NOT attempt to write all 192 screen wireframes, state machines, and SQL tables in a single monolithic turn. Work step-by-step and department-by-department with the user.
> 3. **Reading Comfort & Interactive HTML Polls:** Dense walls of IDE text are fatiguing for the user. Keep chat responses concise and well-structured; when presenting multi-question architectural decisions, generate a clean, high-contrast, eye-friendly HTML poll file (with dark/warm-sepia theme, large typography, and 1-click Markdown export).
> 4. **Track All Revisions & Red-Team History in `llm-notes/REVISION_HISTORY.md`:** All prior drafts (`draft-2.md`, `draft-3.md`) and red-team logs (`out-redteam/`) are cataloged in [`llm-notes/REVISION_HISTORY.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/REVISION_HISTORY.md).
> 5. **Do NOT Bulk-Read `llm-notes/archive/`:** All 55 early research specifications (`research001`–`research050`) and archived drafts live in `/Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/archive/`. Never scan or bulk-read `llm-notes/archive/` unless you need to check a specific reference file from the index in Section 3 below.
> 6. **Model Policy:** **NEVER invoke `opus` or `sonnet` (via CLI or subagent) without a direct, explicit command from the user.**

---

## 1. Current Project Status & Founder-Approved Architectural Decisions

### 1.1 Where We Are Right Now
* **Step 1 (`FINAL_PRODUCT_OUTLINE.md`) — COMPLETED & SIGNED OFF:**
  * [`FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md) is the **Step 1 Master Catalog** across **20 Departments**, **157 Staff Positions + 8 External Personas**, **Competitor Ecosystem Mapping**, **Operational Tools**, **192 Cataloged Screen Entries (`129 Primary Workspaces + 63 Contextual Drawers/Modes`)**, and **32 Departmental Report Families (`~200 standard reports in EXEC-08`)**.
  * Independently audited and verified by Claude Opus 5.5 (`out-redteam/261111-opus-review.md`) and Gemini 4 Carbon (`out-redteam/261111-carbon-review.md`), with all 6 final refinement sets approved by the Founder and applied.
* **Next Step (`Step 2+` on Antigravity Standalone):**
  * Drill down from the Step 1 Master Catalog into detailed module/department specifications (workflows, screen layouts/actions, edge cases, and data contracts) **one department or pillar at a time**, using `draft-2.md`, `draft-3.md`, and `llm-notes/archive/` strictly as selective reference material.

### 1.2 The 6 Non-Negotiable Founder Architectural Decisions
1. **Rollout Strategy (Alpha Test $\rightarrow$ Beta Full `ElektraWeb` Replacement at Narven):**
   * Panoptes will **NOT** run side-by-side with `ElektraWeb` in production.
   * It will be validated in **Alpha** at **Narven Thermal Resort & Residence** (using `EXEC-10` Shadow Transaction Replay & Parity Verification) and will **completely replace `ElektraWeb` in Beta** (including seamless overnight transfer of mid-stay `IN-HOUSE` open folios and active `KBS` arrival states).
   * Scope is a **complete `ElektraWeb` alternative and functional upgrade** across all resort & *Devremülk* operations.
2. **Native 2-Way Channel Management (`PMS-11`) in Alpha/Beta:**
   * Channel management is a core pillar of `ElektraWeb` parity and is **included natively in Alpha/Beta**.
   * Rather than an exaggerated "150+ OTAs", the real market is covered by the **core global OTA/bedbank switches** (`Booking.com, Expedia, Airbnb, Hotelbeds, GDS, Metasearch`) that downstream OTAs pull from, plus the **3–4 major local Turkish channels/switches** (`ETS, Jolly, Setur, Tatilbudur, Sejour, Paximum`).
3. **Statutory Accounting & Payroll Boundary (`Logo / Mikro` Stays Indefinitely):**
   * Official statutory tax accounting (`Tekdüzen Hesap Planı / Resmi Muhasebe`, `e-Defter`, monthly tax declarations) and official statutory payroll filing remain in **`Logo / Mikro / Netsis`**.
   * Panoptes owns 100% of operational sub-ledgers (`Folios, City Ledger AR, Tour Operator Mutabakat, WMS Stock/Lots, Recipe/Butchery Costing, USALI 12th Ed. Schedules 1–16, PDKS Puantaj, Salary Advances, Tip/Commission Pools`) and connects to `Logo / Mikro` under 5 strict boundary rules:
     1. **1-Way Operational Voucher Push + Reverse `Logo` Overhead/Payroll Summary Pull** (so Panoptes computes true `GOP / GOPPAR` without importing individual salary PII).
     2. **Single E-Document Issuer (`ETTN` Lock):** Sales e-documents issued by Panoptes carry a locked GİB `ETTN` into `Logo / Mikro` so `Logo / Mikro` never double-sends to GİB.
     3. **Clean `Cari` Master Boundary:** B2C guests post to consolidated *Muhtelif Müşteriler* accounts in `Logo / Mikro`; 1:1 `Cari` cards sync only for B2B Agencies, Corporates, Suppliers, Commercial Tenants, and *Devremülk* Owners.
     4. **Stock Sub-Ledger Boundary:** Panoptes (`WMS-04`) is the sole physical SKU/lot sub-ledger and exports GL-summarized purchase (`150`) and monthly consumption (`740`) vouchers to `Logo / Mikro`.
     5. **Multi-VKN Inter-Company Clearing (`136 <-> 336`) & Month-End Straddle Accruals (with Day-1 *Ters Kayıt*).**
4. **Two-Tier Policy Toggles (`EXEC-04C`):**
   * **Tier 1 — Operational Policy Toggles:** Every operational lock/check (`child-age mismatch at check-in, POS allergy lock, blind receiving dock, HK Demirbaş audit, credit limits, blind cash drops, approval thresholds`) is freely configurable by the Admin (`Strict Block`, `Supervisor PIN Override`, `Warning + Audit Queue`, or `Disabled`).
   * **Tier 2 — Protected Statutory Compliance Guards:** Mandatory laws (`KBS` police/jandarma reporting, `TKHK Art. 50` 14-day timeshare cooling-off lock, `TKHK Art. 18` *Nama Yazılı Senet* rules, `KVKK` masking, `<216m` minor co-signature) sit in a protected **Statutory Compliance** tab requiring Super-Admin/Legal warning confirmation.
5. **Pragmatic Hardware, IoT & Offline Survival Posture:**
   * Zero invented hardware/sensor bloat (removed Bluetooth bottle-scale math, Coravin nitrogen timers, Nature Quests, shuttle route solvers, and Ski `DIN`/Lift-Pass bloat). Any physical IoT/telemetry will be checked directly with Narven.
   * Law No. `5651` hotspot log signing remains in Narven's existing hotspot/firewall appliance; Panoptes provides the real-time `PMS-01` Room/Guest check-in authentication hook.
   * Tier-0 stations (`PMS-03/04`, `FNB-01`, `OPS-02`, `SEC-03`, `SEC-05`) maintain local offline queues and auto-cached **Printable Downtime Report Packs** (`EXEC-08`).
6. **Real-World Turkish Thermal Resort, `ElektraWeb` & *Devremülk* Physics:**
   * **Timeshare (*Devremülk*):** Annual Period Calendars (*Dönem Takvimi*) with annual Maintenance Weeks (*Bakım Haftası*), 53rd-week handling, staggered `Fri/Sat/Sun` block changeover days (`TS-01`), Owner Guest Authorization (*Misafir Kullandırım*) & Owner Day-Use (`TS-06 / APP-04`), and Rental Pool $\rightarrow$ *Aidat Mahsup* offset (`TS-10`).
   * **Daily Hotel Operations:** Pre-Paid Wristband Cashless Wallet (`Top-Up & Refund` in `PMS-04/06/SPA-01`), Daily `TCMB` FX Rate Manager (`FIN-01/PMS-06`), Folio-to-City-Ledger Batch Agency Invoicing (*Toplu Acenta Faturası*, `FIN-05`), Internal Departmental Consumption & OPC Tour Gift Chargebacks (*İç Tüketim / İkram*, `FNB-12/TS-13`), Mid-Stay Concept Upgrades (`BB->HB->AI`, `PMS-02-RES`), Driver/Guide & `20+1` Free-Pax rules (`PMS-14A/08`), Guest Blacklist flag (`PMS-09`), and Tourism 4–6 Month *Denkleştirme* & Salary Advances (`HR-01/03A`).

---

## 2. Active Files & Red-Team Review Index

| File Path | Role |
| :--- | :--- |
| [`FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md) | **Step 1 Master Catalog (Complete):** 20 Departments, 157 Staff Positions + 8 Personas, 192 Screen Entries, 32 Report Families. |
| [`STEP_2_CORE_BACKBONE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md) | **Step 2 Shared Core Backbone (Complete):** Hybrid Cloud + On-Site Facility Edge Server, Zero-Middleman Native 2-Way Channel Manager, Direct Automated `Logo REST API` Bridge, Greenfield Hardware Kit, and the 7 Shared Backbone Engines. |
| [`STEP_3A_ROOMS_CRS_FRONT_OFFICE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md) | **Step 3A Specification (`47 Screens`):** Depts 02, 03, 04, 05, 06 (RMS, Lock-Off `DAG`, Native Channel Mgr, CRS, TO Contracting & *Fiyat Kontrol*, MICE, Front Office, Folios, Night/Income Audit, Golden Profile, Bell/Valet). |
| [`STEP_3B_TIMESHARE_DEVREMULK_HOA.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3B_TIMESHARE_DEVREMULK_HOA.md) | **Step 3B Specification (`14 Screens + Cross-Links`):** Dept 15 + `TS-09` & `APP-04` (*Devremülk*, *Dönem Takvimi*, Maintenance Weeks, OPC & *Çark*, `TKHK` 14-Day Cooling-Off, *Nama Yazılı Senet* Vault, Rental Pool & *Aidat Mahsup*, `634 KMK` HOA). |
| [`STEP_3C_FNB_POS_KITCHEN_WMS.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3C_FNB_POS_KITCHEN_WMS.md) | **Step 3C Specification (`27 Screens`):** Depts 09, 10, 14 (Multi-Concept Touch POS, Course-Paced KDS, Allergy Clean-Station, Nested Recipe BOMs, Butchery Sub-Cut Costing, *İç Tüketim / İkram*, Blind Receiving, 3-Way Match, `FEFO` Stock, Monthly `AvT`). |
| [`STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md) | **Step 3D Specification (`23 Screens`):** Depts 11, 12, 13 (4D Spa Solver, *Aile Banyoları* Turnaround Board, Gender-Transition Turnstiles, FTR Cure Scheduler, Health Tourism `KDV` Gate, Kids Club Custody, Activity Waivers, Bike/ATV Rentals). |
| [`STEP_3E_HOUSEKEEPING_CMMS_SECURITY.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3E_HOUSEKEEPING_CMMS_SECURITY.md) | **Step 3E Specification (`22 Screens`):** Depts 07, 08, 19 (Effort-Credit HK Dispatch, Mobile Room Execution & Configurable *Demirbaş* Check, Industrial Laundry, `CMMS` Work Orders & `OOO/OOS`, Legionella/Pool Logs, Main Gate ANPR, `Kale Kilit` Access Audit, Emergency Muster, *Revir*). |
| [`STEP_3F_FINANCE_LOGO_HR_DIGITAL.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md) | **Step 3F Specification (`59 Screens`):** Depts 01, 16, 17, 18, 20 (Executive Governance, Two-Tier Policy Toggles, Alpha Shadow-Replay & Beta Cutover, USALI 12th Ed. P&L, 2-Way `Logo REST API` Bridge, Multi-VKN E-Docs, *Acenta & OTA Mutabakat*, HR / *Denkleştirme* / *Lojman*, Guest/Owner App, Direct `IBE`). |
| [`STEP_4A_DATABASE_SCHEMA_AND_ERD.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_4A_DATABASE_SCHEMA_AND_ERD.md) | **Step 4A Specification (`PostgreSQL 16+ DDL & ERD`):** Complete canonical relational schema, `GiST` range exclusions, integer rational share math, orthogonal FO $\times$ HK state enums, `1 Folio Window = 1 Seller VKN`, and `KVKK` crypto-shredding envelope keys. |
| [`STEP_4B_EXTERNAL_API_AND_HARDWARE_CONTRACTS.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_4B_EXTERNAL_API_AND_HARDWARE_CONTRACTS.md) | **Step 4B Specification (`External API & Hardware Wire Contracts`):** Complete 2-Way `Logo REST API` push/pull contracts, Narven `Kale Kilit` & MIFARE hardware encoder payloads, Self-Hosted PCI-DSS Vault & OTA ARI contracts, and `KBS` / `UBL-TR 1.2` statutory XML payloads. |
| [`STEP_5_ENGINEERING_BLUEPRINT_CUTOVER_AND_TEST_HARNESS.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_5_ENGINEERING_BLUEPRINT_CUTOVER_AND_TEST_HARNESS.md) | **Step 5 Specification (`Engineering Blueprint, Test Harness & Cutover Runbook`):** Zero-duplication PNPM + `uv` monorepo layout, Active/Passive Edge HA & WAN partition lease mechanics, 6-milestone build order, HIL simulators, and the minute-by-minute `ElektraWeb` $\rightarrow$ Panoptes Beta Cutover Runbook. |
| [`out-redteam/261111-opus-step3-review.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261111-opus-step3-review.md) | **Claude Opus 5.5 Audit of Step 2 & Step 3A–3F:** Full architectural, concurrency, and Turkish statutory red-team review (all Group A & Group B decisions integrated). |
| [`llm-notes/archive/draft-2.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/archive/draft-2.md) & [`llm-notes/archive/draft-3.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/archive/draft-3.md) | **Archived Reference Material:** Earlier drafts stored purely in `llm-notes/archive/`. |
| [`out-redteam/261111-opus-review.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261111-opus-review.md) | Claude Opus 5.5 (`claude-opus-5-5-high`) review of the reconciled Step 1 outline (all approved items integrated). |
| [`out-redteam/261111-carbon-review.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261111-carbon-review.md) | Gemini 4 Carbon (`gemini-4-carbon-high`) review of the reconciled Step 1 outline (all approved items integrated). |
| [`out-redteam/261108-opus_redteam.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261108-opus_redteam.md) & [`out-redteam/261108-argonreview.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261108-argonreview.md) | Earlier architectural red-team reviews of Draft 3 (`v5.0`). |
| [`llm-notes/REVISION_HISTORY.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/REVISION_HISTORY.md) | Complete changelog and draft lineage ledger. |

---

## 3. Retrospective Research Archive Index (`llm-notes/archive/`)

| Operational Domain | Retrospective Deep-Dive File(s) in `llm-notes/archive/` |
| :--- | :--- |
| **Platform Vision & Architectural Laws** | `research001.md`, `research008_opus_redteam_phase2.md`, `research040_opus_redteam_phase3.md` |
| **Executive Management, BI & Multi-Property** | `research003_god_view_collaboration_bi.md`, `research025_ai_copilot_frontier_delta_godview_analytics_deep_dive.md`, `research027_multi_property_holding_consolidation_franchise_api_webhook_marketplace.md`, `research031_government_incentives_turquality_yatirim_tesvik_inspection_readiness_deep_dive.md` |
| **Revenue Management (`RMS`) & Pricing** | `research014_rms_yield_fixed_assets_quality_reputation.md`, `research043_rms_open_pricing_fplos_goppar_yield_midweek_solver_deep_dive.md` |
| **CRS, Call Center (`CRO`) & Channel Manager** | `research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md`, `research024_channel_manager_ota_gds_metasearch_b2b_api_deep_dive.md`, `research037_callcenter_cro_telemarketing_whatsapp_iys_paybylink_deep_dive.md` |
| **B2B Tour Operators, Groups & MICE** | `research011_mice_banquet_groups_b2b_tour_operators.md`, `research028_mice_weddings_congress_tour_operator_contracting_deep_dive.md` |
| **Front Office, Folios, Bell Desk & Guest Relations** | `research002_guests_folios_pos_fnb.md`, `research009_competitor_matrix_turkish_global_pms.md`, `research013_guest_experience_crm_iot_bms_concierge.md`, `research042_reputation_sikayetvar_lqa_mystery_shopper_state_protocol_deep_dive.md` |
| **Housekeeping (`HK`), *Demirbaş* & Laundry** | `research021_housekeeping_engineering_hr_payroll_deep_dive.md` |
| **Digital Guest & Owner Channels (App, Kiosk, TV)** | `research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md`, `research026_guest_owner_superapp_pwa_kiosk_ux_deep_dive.md` |
| **Timeshare (*Devremülk*), ClubPoints & KMK HOA** | `research_timeshare.md`, `research007_workforce_crm_legal_lifecycle.md`, `research010_competitor_timeshare_hoa_resale_club.md` |
| **Spa, Thermal Suites & Medical/FTR Clinic** | `research005_spa_activities_iot_channels.md`, `research016_competitor_spa_wellness_balneotherapy_clinic.md`, `research029_international_health_tourism_sgk_medula_geriatric_rehab_deep_dive.md`, `research039_halal_family_tourism_ramadan_bayram_smiic_privacy_deep_dive.md` |
| **Recreation, Kids Club, Rentals & Excursions** | `research023_animation_arcade_excursions_seismic_mustering_preconstruction.md`, `research030_forest_villas_glamping_equestrian_agriculture_pet_hotel_deep_dive.md`, `research036_winter_ski_room_iso11088_din_kartalkaya_shuttle_apresski_deep_dive.md`, `research045_kids_club_smiling_babies_teen_esports_pegi_workshops_deep_dive.md` |
| **F&B Service, POS, KDS, Bar & Retail Leasing** | `research020_fnb_pos_kds_banquet_table_service_deep_dive.md`, `research035_retail_leasing_kapali_sokaklar_concessionaires_ciro_kirasi_deep_dive.md` |
| **Culinary, Butchery, Cost Control & `WMS`** | `research004_proposals_upsell_warehouse.md`, `research012_procurement_costcontrol_fnb_kitchen_ops.md`, `research032_procurement_wms_costcontrol_butchery_central_kitchen_deep_dive.md` |
| **Human Resources (`HR`), Payroll & *Lojman*** | `research021_housekeeping_engineering_hr_payroll_deep_dive.md`, `research034_employee_housing_lojman_shuttle_servis_uniform_zimmet_deep_dive.md` |
| **Finance (`USALI + THP`), E-Docs & Treasury** | `research_erp_fiscal.md`, `research006_ai_copilot_analytics_fiscal_nightaudit.md`, `research017_accounting_finops_treasury_budget_usali.md`, `research033_accounting_finops_usali_thp_e_transformation_treasury_deep_dive.md`, `research041_fixed_assets_capex_subcontractor_hakedis_unit_commissioning_deep_dive.md` |
| **Technical Services (`CMMS`), Security & Edge IT** | `research018_security_guard_patrol_fleet_sustainability_esg.md`, `research022_it_cybersecurity_5651_dr_offline_edge_architecture.md`, `research038_iot_bms_smart_campus_5651_cybersecurity_offline_mesh_dr_deep_dive.md`, `research044_water_treatment_aat_motat_medical_waste_campus_fleet_utts_deep_dive.md` |
| **Screen, Report & ERD Encyclopedias** | `research046_synthetic_digital_twin_hil_emulator_shadow_cutover_deep_dive.md`, `research047_complete_255_report_columns_formulas_filter_encyclopedia.md`, `research048_complete_150_table_erd_foreign_key_index_dictionary.md`, `research049_complete_115_screen_wireframes_buttons_shortcuts_api_bindings.md`, `research050_legacy_migration_elektraweb_netsis_riser_data_cleansing_playbook.md` |
