# PANOPTES HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 7: Dual-Plane Intelligence Architecture — Local Zero-PII AI Copilot (`Layer 1 & 2`), Frontier Encoded Structural Plane (`STRUCTURAL_ALLOWLIST`), 20 Hospitality Optimization Models, Three-Margin Truth & Omniscient "God View" Flight Recorder (`EXEC-02`)

> **Architectural Scope of Step 7:**
> Adapts and refines the battle-tested **Panoptes Dual-Plane Intelligence Architecture (`@panoptes/domain/intelligence` & `@panoptes/domain/fulfilment`)** for **Panoptes Hospitality (`panoptes-hotel`, Flagship: Narven Thermal Resort & Residence)**:
> 1. **The Local AI Model Plane (`AI Layer 1` Realtime Scoped Q&A + `AI Layer 2` Nightly Staging Sweep):** Runs 100% inside the facility's local hardware boundary (`Local Facility Edge Server + pg-ro-copilot Read-Replica`), strictly enforcing `@panoptes/kernel` ABAC/territory scoping (`byte-identical refusal for nonexistent vs. unauthorized records`), honest `MODEL_UNAVAILABLE` reporting (`never returning canned answers`), Zero-PII security-barrier views (`ai_ro_*`), and **45 Departmental Function-Calling Tools** that write **zero** domain records directly (`staging all actions into ai_action_proposal for explicit human approval`).
> 2. **The Frontier Encoded Model Plane (`PanoptesPlaneService` & `CollectiveIntelligenceService`):** Enforces a **Default-Proprietary `HOSPITALITY_STRUCTURAL_ALLOWLIST`** (`any unregistered field cannot leave the local database; zero PII, zero TRY/FX prices, zero revenues/costs, and zero guest/owner/agency/supplier names ever depart`), **Header-Only `INSTALLATION_ID`**, **Line-by-Line Full JSON Pre-Send Inspection**, **20 Frontier Encoded Optimization Models** (`depositing into quarantined ai_recommendation`), and **Structural Cohort Benchmarks**.
> 3. **Versioned `MetricRegistry`, Three-Margin Snapshots (`Quoted / Current Standard / Realised` with Isolated `Kur Farkı`), Six-Component Variance Decomposition & Corridor Analytics (`Best / Mean / Worst / Width`).**
> 4. **The Omniscient "God View" Executive Canvas (`EXEC-02`), 18 Live Widgets, 1-Minute Flight Data Recorder Time-Machine & ClickHouse OLAP Star Schema.**

---

## 1. Dual-Plane Intelligence Topology & Non-Negotiable Security Laws

```mermaid
flowchart TB
    subgraph LocalEdgeBoundary["1. LOCAL FACILITY HARDWARE BOUNDARY (100% On-Premise / Private Edge — Zero Data Leakage)"]
        direction TB
        OLTP[("PostgreSQL 16 Primary\n(150 Canonical Tables)")]
        ROReplica[("PostgreSQL 16 Read-Replica\nrole: ai_copilot_ro\nViews: ai_ro_* (Zero-PII + security_barrier)")]
        ClickHouse[("ClickHouse Local OLAP\n8 Conformed Dims + 7 Core Facts\n+ 1-Min Flight Recorder Ring")]
        Layer1["AI Layer 1: Local Realtime Scoped Copilot\n• Omnibox Ask Mode (Cmd/Ctrl+K) + 45 Dept Tools\n• Enforces assertCan(actor, action, resource)\n• Byte-Identical Refusal (Nonexistent == Unauthorized)\n• Honest MODEL_UNAVAILABLE (Zero Canned Answers)"]
        Layer2["AI Layer 2: Local Nightly Proposal Sweep\n• Runs Post-Night Audit (03:15 TRT)\n• Writes 0 Domain Records Directly\n• Stages Drafts to ai_action_proposal"]
        StructGate["Default-Proprietary Structural Serializer\n(PanoptesPlaneService / CollectiveIntelligenceService)\n• Enforces HOSPITALITY_STRUCTURAL_ALLOWLIST\n• Strips 100% of PII, Prices, Revenues, Costs & Names\n• Line-by-Line Full JSON Pre-Send Review UI"]

        OLTP -->|"Sync / Logical WAL"| ROReplica
        OLTP -->|"CDC / Event Stream"| ClickHouse
        ROReplica --> Layer1
        ROReplica --> Layer2
        ClickHouse --> Layer2
        ClickHouse --> StructGate
    end

    subgraph HumanLoop["Human-in-the-Loop Governance & Executive Command (EXEC-02 / EXEC-03)"]
        ProposalInbox["ai_action_proposal & ai_recommendation\nQuarantined Staging Inbox\n(Requires Explicit Human Sign-Off -> tRPC Mutation)"]
        GodView["Omniscient God View Canvas (EXEC-02)\n• 18 Live Widgets + 1-Min Flight Recorder Slider\n• Versioned MetricRegistry + Three-Margin Truth\n• 1-Click @mention, Kanban Task & DÖF (CAPA)"]
        PreSendUI["Panoptes External Plane Console (EXEC-06A)\n• Line-by-Line Exact JSON Inspection\n• Unregistered Fields Check (0 Violations)"]
    end

    subgraph FrontierPlane["2. FRONTIER ENCODED MODEL PLANE (Zero-PII, Zero-Price Structural Vectors Only)"]
        FrontierModels["20 Frontier Encoded Optimization & Cohort Models\n• Header carries INSTALLATION_ID once; records carry 0 IDs\n• Operates purely on dimensionless ratios, cycle mins & HMAC tokens\n• Returns Quarantined Recommendations & Cohort Quartiles"]
    end

    Layer1 -->|"Draft Proposals Only"| ProposalInbox
    Layer2 -->|"Staged Morning Inbox"| ProposalInbox
    StructGate -->|"Inspectable Full JSON"| PreSendUI
    PreSendUI -->|"Approved ExportEnvelope"| FrontierModels
    FrontierModels -->|"Quarantined Insights + Cohort Measure"| ProposalInbox
    ClickHouse --> GodView
    ProposalInbox --> GodView
```

### 1.1 The 7 Ironclad Laws of the Panoptes Dual-Plane AI Architecture
1. **Law 1 — Strict Actor Scope & Byte-Identical Refusal (`V-011 / W-011`):**
   * **AI Layer 1** (`PanoptesPlaneService.queryAiLayer1`) resolves the target entity on the server (`Room, Reservation, Folio, Banquet BEO, POS Check, Stock Lot, Timeshare Contract`), derives its **Department, Building Block, Outlet, and Seller VKN scope strictly from the database record** (`never trusting caller-supplied scope parameters`), and evaluates `@panoptes/kernel` `assertCan(actor, action, resource)`.
   * **AI Layer 1 can never surface a record that the asking user could not open directly in the UI.**
   * If a user asks about a non-existent record (`RES-999999`) or a record outside their authorized scope (`e.g., an F&B Supervisor querying HR Payroll or another VKN's private folio`), the endpoint returns a **byte-identical refusal payload**:
     ```json
     {
       "permitted": false,
       "status": "REFUSED",
       "code": "ENTITY_NOT_FOUND_OR_UNAUTHORIZED",
       "message": "omnibox.refusal"
     }
     ```
     Zero entity metadata or existence hints are ever leaked.
2. **Law 2 — Honest Model-Absence Guarantee (`Never Return a Canned Answer`):**
   * If the local LLM inference engine (`vLLM / Ollama` on the Facility Edge Server) is disabled, offline, or unconfigured, both **AI Layer 1** and **AI Layer 2** immediately return:
     ```json
     {
       "permitted": true,
       "modelAvailable": false,
       "status": "MODEL_UNAVAILABLE",
       "message": "omnibox.modelUnavailable"
     }
     ```
   * The system **never** fabricates a canned, template, or heuristic string disguised as an AI answer.
3. **Law 3 — Read-Only Zero-PII Database Role (`ai_copilot_ro`) & Proposal-Only Writes:**
   * All Layer 1 & Layer 2 queries execute on the read-replica (`replicaPrisma`) under PostgreSQL role `ai_copilot_ro`, which has `REVOKE ALL ON ALL TABLES IN SCHEMA public` and `SELECT` granted **only** on curated `WITH (security_barrier = true)` views prefixed `ai_ro_*`.
   * No `ai_ro_*` view ever projects `tckn`, `passport_no`, `full_name`, `father_name`, `mother_name`, `phone`, `email`, `iban`, `credit_card_masked`, `street_address`, or clinical notes. Entities are referenced by **Unit Code (`B3-204`)**, **Short Code (`RES-88412`)**, or **HMAC Cohort Token (`coh_8f92a1`)**.
   * **Zero Direct Domain Writes:** Neither Layer 1 nor Layer 2 can `INSERT`, `UPDATE`, or `DELETE` any operational table (`recordsWritten = 0`). Action-oriented tools validate parameters and stage a draft row in `ai_action_proposal` (`status = 'PENDING_HUMAN_APPROVAL'`). Only when an authorized human clicks **"Approve & Execute"** does the standard audited tRPC mutation execute.
4. **Law 4 — Default-Proprietary `HOSPITALITY_STRUCTURAL_ALLOWLIST` (`W8-034 / T-560..561`):**
   * For the **Frontier Encoded Model Plane**, **every database field is `PROPRIETARY` by default**. A field not explicitly registered in `HOSPITALITY_STRUCTURAL_ALLOWLIST` **cannot leave the local database**.
   * All PII, all monetary amounts (`TRY/FX prices, ADR, RevPAR, folio balances, contract prices, Senet amounts, supplier unit costs, salaries`), and all identifying strings (`guest names, owner names, agency names, supplier names, VKNs, IBANs`) are stripped at the serializer boundary.
5. **Law 5 — Header-Only `INSTALLATION_ID` & Line-by-Line Pre-Send Inspection (`T-563`):**
   * In every `ExportEnvelope` prepared for the Frontier Encoded Plane, `installationId` (`INSTALLATION_ID`) appears **once in the envelope header**; individual structural entity records **never** carry `installationId` or `tenant_id`.
   * Before any payload is transmitted, the **Panoptes External Plane Console (`EXEC-06A`)** renders the **exact formatted JSON payload line-by-line in full** (never an abbreviated summary), verifying `hasUnregisteredFields === false` and `0` prohibited keys.
6. **Law 6 — Versioned Database `MetricRegistry` (`V-003`) & Honest Empty `Measure`s:**
   * Every KPI (`ADR, RevPAR, TRevPAR, GOPPAR, Buffet CPG, Recipe AvT Variance, Turnover Corridor`) is defined as data in `metric_definition` + append-only `metric_definition_version` (`recording author_id, author_name, change_note, created_at`). An ad-hoc report (`EXEC-08`) and a live dashboard widget (`EXEC-01A / EXEC-02`) evaluate the exact same registry definition.
   * If a required input is missing (e.g., an FX quote in `GBP` when no `GBP/TRY` rate exists on or before that date, or an optional sensor source not configured at the property, or a cohort benchmark with `0` peer observations), the engine never divides by zero or invents a fallback — it returns a structured `Measure` with `value: null` and an explicit `emptyReason` (`e.g., 'metric.empty.missing_fx_gbp_try'`, `'metric.empty.no_sensor_source'`, or `'metric.empty.no_cohort_data'`).
7. **Law 7 — Config-Only Resumable External Ingest (`Acceptance 9 & 10`):**
   * Optional telemetry or external benchmark feeds (`weather, highway feed, optional boilers/chillers`) are registered purely via configuration in `external_ingest_source_config` (`with zero source-specific hardcoded logic`). If an ingest worker is killed mid-batch and restarted, its high-water mark cursor (`last_ingested_external_id`) resumes cleanly, **losing nothing and duplicating nothing**.

---

## 2. The Frontier Encoded Model Side: `HOSPITALITY_STRUCTURAL_ALLOWLIST` & Serializer (`W8-034`)

To allow the **Frontier Encoded Model Plane** to run cross-resort structural optimization, physics-informed thermal modeling, and anonymous cohort benchmarking without ever exposing Narven's commercial secrets, financial figures, or guest/owner identities, `@panoptes/domain/intelligence` enforces the **`HOSPITALITY_STRUCTURAL_ALLOWLIST`**:

```typescript
// packages/domain/src/intelligence/panoptes-plane-service.ts
import { INSTALLATION_ID } from '@panoptes/kernel/installation';

/**
 * Default for EVERY field in the 150-table schema is PROPRIETARY.
 * Only dimensionless ratios, cycle durations, physical attributes, and
 * HMAC-salted structural hashes listed below can ever enter an ExportEnvelope.
 * ZERO prices, ZERO TRY/FX amounts, ZERO names, and ZERO PII are permitted.
 */
export const HOSPITALITY_STRUCTURAL_ALLOWLIST: Record<string, readonly string[]> = {
  PhysicalUnitStructure: [
    'id_structural_hash',        // Salted SHA-256 of unit_id (no room number or block name)
    'unitCategoryArchetype',     // 'HOTEL_ROOM' | 'SUITE_LOCKOFF' | 'RESIDENCE_1B' | 'RESIDENCE_2B' | 'VILLA_3B'
    'lockOffDagDepth',           // 0 (single), 1 (parent-child)
    'floorLevelBand',            // 'GROUND' | 'MID' | 'TOP'
    'netAreaM2Band',             // 'BAND_30_50' | 'BAND_50_85' | 'BAND_85_150' | 'BAND_150_PLUS'
    'hasPrivateThermalTub',      // boolean
    'hasAccessibleDesign',       // boolean
    'standardHkEffortCredits',   // numeric effort credits
  ],
  TurnoverCycleObservation: [
    'id_structural_hash',
    'dayOfWeekIndex',            // 1..7 (e.g., 5 = Friday Devremulk turnover wave)
    'isTimeshareChangeoverWave', // boolean
    'stripDurationMinutes',      // integer minutes
    'cleanDurationMinutes',      // integer minutes
    'inspectWaitMinutes',        // integer minutes
    'totalTurnoverMinutes',      // integer minutes
    'pantryLinenParRatioPct',    // dimensionless % of par available at shift start
    'lobbyWaitPastSlaMinutes',   // integer minutes past 16:00 check-in SLA
  ],
  KitchenAndBuffetCycle: [
    'id_structural_hash',
    'serviceConceptCode',        // 'OPEN_BUFFET' | 'ALA_CARTE' | 'BANQUET_BEO'
    'mealPeriodCode',            // 'BREAKFAST' | 'LUNCH' | 'DINNER'
    'adultToChildRatioPct',      // dimensionless demographic ratio
    'kdsPrepCycleMinutes',       // integer minutes from fire to bump
    'panReplenishmentLagMins',   // integer minutes
    'bomTheoreticalYieldPct',    // dimensionless recipe yield %
    'unconsumedPanWastePct',     // dimensionless waste % of prepared weight
  ],
  SpaAndAileBanyosuCycle: [
    'id_structural_hash',
    'resourceArchetype',         // 'MASSAGE_CABIN' | 'AILE_BANYOSU_THERMAL_TUB' | 'FTR_CLINIC_BAY'
    'treatmentDurationMinutes',  // integer minutes
    'geothermalRefillMinutes',   // integer minutes
    'sanitationTurnaroundMins',  // integer minutes
    'slotUtilizationRatioPct',   // dimensionless %
    'orphanGapMinutesRatioPct',  // dimensionless % of schedule lost to unbookable gaps
  ],
  ThermalAndUtilityBenchmark: [
    'id_structural_hash',
    'assetCategory',             // 'PLATE_HEX' | 'GEOTHERMAL_LOOP' | 'HVAC_BLOCK' | 'COLDROOM_ZONE'
    'heatingDegreeDayBucket',    // ambient weather normalization bucket
    'kwhPerOccupiedRoomNight',   // physical energy intensity (kWh / POR, zero monetary cost)
    'waterLitersPerOccupiedRm',  // physical water intensity (Liters / POR)
    'hexDeltaPBarRatio',         // current delta-P / nominal delta-P ratio
    'foulingResistanceIndex',    // dimensionless thermal fouling index R_f
  ],
  TimeshareAndHoaStructure: [
    'id_structural_hash',
    'seasonBandCode',            // 'RED_HIGH' | 'WHITE_MID' | 'BLUE_LOW'
    'contractDurationDays',      // e.g., >= 15 days under KMK Art. 59
    'coolingOffDayIndex',        // 1..14
    'rescissionOccurredFlag',    // boolean (zero contract prices or owner PII)
    'aidatDelayDaysBucket',      // 'ON_TIME' | 'DELAY_1_30' | 'DELAY_31_60' | 'DELAY_60_PLUS'
    'ownerUtilizationRatioPct',  // % of deeded nights occupied vs. exchanged/pooled
  ],
} as const;
```

### 2.1 Prohibited-Key Guard & Line-by-Line Pre-Send Inspection (`EXEC-06A`)
Before any `ExportEnvelope` leaves the Local Facility Edge Server, `CollectiveIntelligenceService.generatePreSendReview(envelope)` runs a two-stage verification:
1. **Positive Allowlist Filter:** Strips any key not present in `HOSPITALITY_STRUCTURAL_ALLOWLIST[entityType]` and guarantees `installationId` is absent from every child record.
2. **Negative Prohibited-Keyword Scan:** Scans the serialized JSON for any forbidden commercial or PII key (`tenant`, `tenantId`, `vkn`, `guest`, `owner`, `customer`, `agency`, `supplier`, `price`, `adr`, `revpar`, `cost`, `revenue`, `amount`, `balance`, `salary`, `wage`, `tckn`, `passport`, `name`, `email`, `phone`, `iban`, `address`) and blocks transmission if `violations.length > 0`.

---

## 3. Three-Margin Truth (`T-440`), Six-Component Variance Decomposition (`T-441`) & Corridor Analytics (`T-451`)

To prevent historical baselines from being silently overwritten when input costs or exchange rates move, `@panoptes/domain` (`IntelligenceService`) enforces three core analytical invariants across **Banquet `BEO`s (`PMS-13B`), B2B Tour Operator Contracts (`PMS-14A`), and Kitchen Recipe `AvT` (`FNB-11 / WMS-05`)**:

### 3.1 Three Margin Snapshots & Isolated Currency Effect (`T-440`)
Every commercial contract, group/banquet event (`BEO`), and costed F&B cycle stores **three immutable margin snapshots** (never overwriting the original quoted margin) and isolates **`Kur Farkı` (`Currency Effect`) separately**:
1. **Snapshot 1 — Quoted / Contracted Margin (`quotedMarginAmount`, `quotedMarginPercent`):**
   $$\text{Margin}_{\text{quoted}} = R_{\text{contract}} - C_{\text{standard\_at\_quote}}$$
2. **Snapshot 2 — Current Standard Margin (`currentMarginAmount`, `currentMarginPercent`):**
   $$\text{Margin}_{\text{current}} = R_{\text{contract}} - C_{\text{current\_moving\_avg\_bom}}$$
3. **Snapshot 3 — Realised Operational Margin (`realisedMarginAmount`, `realisedMarginPercent`):**
   $$\text{Margin}_{\text{realised}} = R_{\text{contract}} - C_{\text{actual\_incurred\_floor}}$$
4. **Isolated Currency Effect (`currencyEffectAmount` — Never Folded into Operational Margin):**
   $$\Delta_{\text{FX}} = R_{\text{FX}} \cdot (\text{FX}_{\text{settled}} - \text{FX}_{\text{quoted}})$$
   *(So the Executive Chef or Banquet Manager is evaluated purely on operational kitchen/floor execution, while Treasury/Finance sees the exact `TCMB` exchange-rate gain/loss separately).*

### 3.2 Six-Component Exact Variance Decomposition (`T-441`)
The total gap between `Quoted Margin` and `Realised Margin` ($\Delta_{\text{total}} = \text{Margin}_{\text{quoted}} - \text{Margin}_{\text{realised}}$) decomposes into **6 orthogonal components whose sum equals $\Delta_{\text{total}}$ to the exact kuruş (`Decimal.js` verified)**:

$$\Delta_{\text{total}} = \underbrace{\Delta_{\text{material}}}_{\text{1. SKU Purchase Price Drift}} + \underbrace{\Delta_{\text{yield}}}_{\text{2. Butchery / Portion / Waste Drift}} + \underbrace{\Delta_{\text{labour}}}_{\text{3. Shift / Extra Casual Labor}} + \underbrace{\Delta_{\text{utility}}}_{\text{4. Energy / Thermal / Laundry}} + \underbrace{\Delta_{\text{commercial}}}_{\text{5. Comp / Rebate / SPO Override}} + \underbrace{\Delta_{\text{overhead}}}_{\text{6. Breakage / OE / Packaging}}$$

### 3.3 Cycle-Time Corridor Calculation (`Best / Mean / Worst / Width`, `T-451`)
For every operational turnaround metric (`Housekeeping Room Clean`, `Aile Banyosu Drain-Clean-Refill`, `Kitchen KDS Course Prep`, `Bell Luggage Delivery`), Panoptes calculates the **Operational Corridor**:
* **`best`** ($\min$), **`mean`** ($\mu$), **`worst`** ($\max$), **`corridorWidth`** ($\max - \min$), and **`observationCount`** ($N$).
* **Default Filter Invariant (`Acceptance 6 & 8`):** By default, every chart and corridor calculation **excludes** experimental/training runs (`includeExperiments: false`) and **excludes** reconstructed offline recovery records (`includeReconstructed: false`), providing a single visible UI toggle that displays the exact observation count delta when switched on.

---

## 4. AI Layer 1: Local Zero-PII Departmental Copilot — Complete Catalog of 45 Scoped Tools

All 45 tools execute locally via `executeScopedCopilotTool(ctx, prompt, toolFn, args)` with:
1. **Input Prompt-Injection & PII-Fishing Shield** (blocks `ignore previous instructions`, SQL keywords, and requests for `TCKN / Pasaport / IBAN / Kredi Kartı`).
2. **Untrusted Text Sanitization** (wraps free-text database remarks in `<inert_data>...</inert_data>`).
3. **Output Regex + Checksum Scrubber** (suppresses any output accidentally matching an 11-digit Turkish `TCKN` or `TR` `IBAN`).

### 4.1 Front Office, Reservations & Guest Relations (`Tools T01–T07`)
| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T01** | `fd_get_arrival_wave_readiness(arrival_date, block_code?, vip_only?)` | `FRONT_OFFICE`, `HK`, `EXEC` | `READ_ONLY` | `ai_ro_fd_arrival_readiness` | *"Bugün B3 bloğuna gelecek devremülk girişlerinden kaç tanesinin dairesi şu an temiz (`INSPECTED`) ve teslime hazır?"* |
| **T02** | `fd_match_ready_unit_for_early_checkin(unit_type, accessible_req, thermal_tub_req)` | `FRONT_OFFICE`, `EXEC` | `READ_ONLY` | `ai_ro_fd_available_clean_units` | *"Lobide bekleyen engelsiz erişim talepli aile için zemin katta şu an hazır 2+1 termal küvetli daire var mı?"* |
| **T03** | `fd_propose_unit_swap(reservation_code, target_unit_code, reason_code)` | `FRONT_OFFICE` | `PROPOSAL` | Validates Lock-Off `DAG` $\rightarrow$ Stages `UNIT_SWAP` in `ai_action_proposal` | *"RES-88412 kodlu rezervasyonun dairesi teknik arızada; aynı kategorideki hazır B2-104 dairesine oda değişim taslağı hazırla."* |
| **T04** | `fd_get_kbs_pending_compliance_status(grace_minutes_exceeded = 30)` | `FRONT_OFFICE`, `SEC`, `EXEC` | `READ_ONLY` | `ai_ro_fd_kbs_outbox_masked` | *"Check-in yapılalı 30 dakikayı geçtiği halde Jandarma/Polis KBS bildirimi henüz ACK almamış hangi oda numaraları var?"* |
| **T05** | `fd_check_folio_extra_spend_anomalies(folio_code?, min_unauthed_try = 5000)` | `FRONT_OFFICE`, `FIN`, `EXEC` | `READ_ONLY` | `ai_ro_fd_folio_summary` | *"Yarın çıkış yapacak odalar arasında açık ekstra folyo bakiyesi 10.000 TL'yi aşan ve kredi kartı ön provizyonu olmayan daireleri listele."* |
| **T06** | `fd_propose_late_checkout_allocation(unit_code, requested_hour, fee_tier)` | `FRONT_OFFICE` | `PROPOSAL` | Checks next arrival & Lock-Off `DAG` $\rightarrow$ Stages `LATE_CO_APPROVAL` | *"A4-302 dairesi saat 14:00'e kadar geç çıkış istiyor; bugün yeni giriş var mı kontrol et ve uygunsa geç çıkış onay taslağı oluştur."* |
| **T07** | `fd_get_inhouse_complaint_sla_status(zone_code?, only_unack = true)` | `FRONT_OFFICE`, `GX`, `EXEC` | `READ_ONLY` | `ai_ro_gx_active_requests` | *"Son 20 dakikada açılıp henüz hiçbir departmanın üstlenmediği misafir taleplerini oda numarasına göre getir."* |

### 4.2 Housekeeping, *Demirbaş* & Laundry (`Tools T08–T14`)
| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T08** | `hk_get_friday_turnover_bottlenecks(wave_date, min_delay_mins = 15)` | `HK`, `EXEC` | `READ_ONLY` | `ai_ro_hk_turnover_velocity` | *"Cuma devremülk dönüşümünde saat 16:00 SLA hedefine göre en çok geride kalan 3 bloğu ve temizlik koridor sürelerini göster."* |
| **T09** | `hk_propose_maid_zone_rebalance(from_block, to_block, staff_count, max_credits)` | `HK` | `PROPOSAL` | Reads Effort-Credit balance $\rightarrow$ Stages `HK_REBALANCE_TASKS` | *"A1 bloğu erken bitti; oradaki 3 oda görevlisini şu an sıkışan B3 bloğundaki boşalmış kirli dairelere kaydırma taslağı hazırla."* |
| **T10** | `hk_get_block_pantry_linen_par_deficit(block_code?, item_category?)` | `HK`, `LAUNDRY` | `READ_ONLY` | `ai_ro_hk_pantry_linen_stock` | *"Kalan çıkış sayılarına göre hangi kat ofislerinde çift kişilik nevresim veya termal bornoz stoğu kritik seviyenin altına düştü?"* |
| **T11** | `hk_propose_emergency_linen_transfer(source_loc, target_pantry, items_json)` | `HK`, `LAUNDRY` | `PROPOSAL` | Stages `LINEN_RUNNER_DISPATCH` in `ai_action_proposal` | *"Merkez çamaşırhane rezervinden C2 kat ofisine acil 45 takım nevresim ve 90 adet termal havlu sevkiyat görevi taslağı aç."* |
| **T12** | `hk_get_inspector_queue_backlog(block_code?, waiting_mins_gt = 15)` | `HK` | `READ_ONLY` | `ai_ro_hk_inspection_queue` | *"Temizliği bittiği (`CLEAN`) halde 15 dakikadan uzun süredir kat şefi onayı (`INSPECTED`) bekleyen daireleri listele."* |
| **T13** | `hk_get_demirbas_and_minibar_discrepancies(shift_date)` | `HK`, `FIN` | `READ_ONLY` | `ai_ro_hk_demirbas_audit` | *"Bugün çıkış yapan rezidanslarda bildirilen demirbaş eksiği veya minibar uyuşmazlığı olan daireler hangileri?"* |
| **T14** | `hk_propose_deep_clean_schedule(block_code, target_week, max_units = 6)` | `HK`, `CMMS` | `PROPOSAL` | Reads OTB occupancy $\rightarrow$ Stages `DEEP_CLEAN_BATCH` | *"Önümüzdeki hafta doluluğu en düşük günlerde D1 bloğunda son 90 gündür derin temizlik görmemiş 15 daire için plan taslağı çıkar."* |

### 4.3 5D Thermal Spa, *Aile Banyoları* & FTR Clinic (`Tools T15–T20`)
| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T15** | `spa_get_aile_banyosu_slot_utilization(target_date, include_refill_gaps = true)` | `SPA`, `EXEC` | `READ_ONLY` | `ai_ro_spa_family_suites_timeline` | *"Bugün Aile Banyolarında hangi saat dilimleri boş ve jeotermal dolum + dezenfeksiyon süresi 25 dakikayı aşan ünite var mı?"* |
| **T16** | `spa_propose_therapist_schedule_swap(appointment_code, new_therapist_code, reason)` | `SPA` | `PROPOSAL` | Validates 5D `GiST` & fatigue $\rightarrow$ Stages `SPA_THERAPIST_REASSIGN` | *"Saat 15:00'teki masaj randevusu için terapist TR-08 izinli; aynı sertifikaya ve uygun yorgunluk puanına sahip terapiste aktarım taslağı oluştur."* |
| **T17** | `spa_get_thermal_pool_bather_load_and_chemistry(pool_zone?)` | `SPA`, `CMMS`, `EXEC` | `READ_ONLY` | `ai_ro_spa_pool_telemetry` | *"Kadınlar ve erkekler termal havuzlarında şu anki anlık turnike içerideki kişi sayısı, su sıcaklığı ve son serbest klor/pH kaydı nedir?"* |
| **T18** | `spa_propose_offpeak_promo_slot_release(target_date, time_window, discount_pct)` | `SPA`, `MKT` | `PROPOSAL` | Stages `SPA_OFFPEAK_CAMPAIGN` in `ai_action_proposal` | *"Yarın sabah 10:00-13:00 arası masaj kabini doluluğu %35'in altında; içerideki misafirlere SuperApp üzerinden %20 indirimli slot açma taslağı hazırla."* |
| **T19** | `spa_get_towel_and_robe_custody_losses(date_from, date_to)` | `SPA`, `HK`, `FIN` | `READ_ONLY` | `ai_ro_spa_towel_wristband_balance` | *"Bu hafta SPA çıkış turnikelerinde iade edilmeyen RFID bornoz ve havlu sayısını gün bazında dök."* |
| **T20** | `clinic_check_kdvk_13l_dossier_completeness(stay_code?)` | `MED_CLINIC`, `FIN`, `EXEC` | `READ_ONLY` | `ai_ro_clinic_13l_checklist_status` | *"Yarın çıkış yapacak sağlık turizmi (`KDVK 13/l Kod 325`) hastaları arasında 8 zorunlu belgeden herhangi biri eksik olan dosya var mı?"* |

### 4.4 Multi-Concept POS, Kitchen KDS & `FEFO` `WMS` (`Tools T21–T27`)
| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T21** | `fb_get_buffet_cover_pace_vs_prep(meal_period, target_date)` | `KITCHEN`, `FNB`, `EXEC` | `READ_ONLY` | `ai_ro_fb_buffet_live_pacing` | *"Akşam açık büfesinde şu ana kadar kaç yetişkin ve çocuk giriş yaptı, hazırlanan kuzu tandır GN küvet miktarıyla uyumlu mu?"* |
| **T22** | `fb_propose_mid_service_batch_firing(dish_code, gn_pan_count, target_station)` | `KITCHEN` | `PROPOSAL` | Stages `KDS_PRODUCTION_ORDER` in `ai_action_proposal` | *"Misafir giriş hızı beklenenden %18 yüksek; sıcak mutfağa 4 küvet (GN 1/1) ilave pilav ve 3 küvet ızgara köfte üretim emri taslağı gönder."* |
| **T23** | `wms_get_fefo_expiring_lots(hours_threshold = 48, depot_code?)` | `KITCHEN`, `WMS`, `FIN` | `READ_ONLY` | `ai_ro_wms_fefo_expiry_radar` | *"Soğuk hava depolarında son kullanma tarihine (`SKT`) 48 saatten az kalmış süt ürünleri ve et partilerini (`LOT` kodlarıyla) listele."* |
| **T24** | `wms_propose_requisition_from_central_store(outlet_code, pax_forecast, meal_date)` | `KITCHEN`, `WMS` | `PROPOSAL` | Explodes nested BOM $\rightarrow$ Stages `WMS_INTERNAL_REQUISITION` | *"Yarınki 1.150 kişilik Cuma akşam büfesi reçetelerine göre ana depodan sıcak mutfak koltuk deposuna malzeme talep fişi taslağını oluştur."* |
| **T25** | `fb_get_kds_station_lag_breakdown(outlet_code, window_mins = 60)` | `KITCHEN`, `FNB`, `EXEC` | `READ_ONLY` | `ai_ro_fb_kds_station_telemetry` | *"Son 1 saatte Ala Carte restoranda hazırlama süresi 20 dakikayı aşan adisyonlar hangi mutfak istasyonunda takılıyor?"* |
| **T26** | `wms_get_recipe_theoretical_vs_actual_variance(item_group, period_days = 7)` | `WMS`, `KITCHEN`, `FIN` | `READ_ONLY` | `ai_ro_wms_cost_variance` | *"Son 7 günde dana bonfile ve somon kalemlerinde POS satış reçete düşümü (`Theoretical`) ile fiili depo farkı (`Actual`) yüzde kaç?"* |
| **T27** | `wms_get_three_way_match_exceptions(days_back = 7)` | `WMS`, `FIN` | `READ_ONLY` | `ai_ro_wms_three_way_exceptions` | *"Son 7 günde kör mal kabul (`Blind Receiving`) tartımı ile tedarikçi e-İrsaliye/e-Fatura miktarı uyuşmadığı için bekleyen 3'lü eşleşme fişlerini getir."* |

### 4.5 Deeded *Devremülk*, `TKHK` Cooling-Off & `634 KMK` HOA (`Tools T28–T33`)
| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T28** | `ts_get_unsold_inventory_matrix(season_band, unit_type, period_week?)` | `TS_SALES`, `EXEC` | `READ_ONLY` | `ai_ro_ts_unsold_inventory` | *"Kırmızı dönem 2+1 dairelerde yan yana iki hafta (`ardışık dönem`) boş olan tapulu devremülk hisselerini listele."* |
| **T29** | `ts_simulate_payment_plan_and_senet_schedule(list_price_try, down_pct, months)` | `TS_SALES`, `FIN` | `READ_ONLY` | Deterministic `Decimal.js` engine + `ai_ro_ts_pricing_rules` | *"1.450.000 TL liste fiyatlı kırmızı dönem hisse için %30 peşinat (14 gün cayma kilitli) ve 24 ay nama yazılı senet planını hesapla."* |
| **T30** | `ts_get_cooling_off_rescission_risk_list(days_since_signing_max = 14)` | `TS_SALES`, `FIN`, `EXEC` | `READ_ONLY` | `ai_ro_ts_cooling_off_tracker` | *"14 günlük `TKHK` yasal cayma süresi içinde olup henüz noter/WebTapu randevusu tamamlanmamış sözleşme kodlarını getir."* |
| **T31** | `ts_propose_owner_week_exchange_option(contract_code, target_week, target_unit_type)` | `TS_HOA` | `PROPOSAL` | Checks *Dönem Takvimi* & Maintenance Week $\rightarrow$ Stages `TS_EXCHANGE_OFFER` | *"CNT-44109 sözleşmeli malik 12. hafta dönemini bu yıl için 46. hafta ile değiştirmek istiyor; bakım haftası çakışması yoksa değişim teklifi taslağı oluştur."* |
| **T32** | `ts_get_tour_table_conversion_live_stats(tour_date, source_campaign?)` | `TS_SALES`, `EXEC` | `READ_ONLY` | `ai_ro_ts_tour_funnel_metrics` | *"Bugün kampüse gelen OPC tanıtım turlarının kaynak kanal ve Çark sırası bazında masa kapanış oranlarını karşılaştır."* |
| **T33** | `ts_check_arriving_owner_aidat_delinquency(arrival_date, min_overdue_try = 1000)` | `TS_HOA`, `FRONT_OFFICE`, `FIN` | `READ_ONLY` | `ai_ro_ts_arriving_delinquent_units` | *"Bu Cuma giriş yapacak malikler arasında vadesi geçmiş `KMK` aidat veya senet borcu bulunan rezervasyon kodlarını ve gecikme tazminatı tutarlarını listele."* |

### 4.6 Technical Services (`CMMS`), Legionella & Utilities (`Tools T34–T39`)
| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T34** | `tech_get_legionella_and_thermal_loop_anomalies(zone_code?, hours_back = 48)` | `CMMS`, `EXEC` | `READ_ONLY` | `ai_ro_tech_legionella_and_loops` | *"Son 48 saatte sıcak su dönüş hattı sıcaklığı 50 derecenin altına düşen veya serbest klor ölçümü eksik olan bina/hat var mı?"* |
| **T35** | `tech_propose_preventive_work_order(asset_code, maint_type, urgency, window)` | `CMMS` | `PROPOSAL` | Stages `CMMS_WORK_ORDER_DRAFT` in `ai_action_proposal` | *"HEX-B3-01 plakalı eşanjörün fark basıncı yükseldi; yarın 11:00-14:00 düşük tüketim saatine plakalı eşanjör yıkama iş emri taslağı aç."* |
| **T36** | `tech_get_ooo_oos_revenue_displacement(date_from, date_to)` | `CMMS`, `RMS`, `EXEC` | `READ_ONLY` | `ai_ro_tech_ooo_displacement` | *"Şu an `OOO` (Out-of-Order) durumunda olan dairelerin neden olduğu kilitli Lock-Off kapasite kaybını ve tahmini gelir etkisini listele."* |
| **T37** | `tech_propose_submeter_utility_rebill_batch(billing_month, building_block?)` | `CMMS`, `FIN` | `PROPOSAL` | Validates `EPDK` cost-reflection (`0% markup`) $\rightarrow$ Stages `SUBMETER_REBILL` | *"Ekim ayı daire ve ticari kiracı alt sayaç (`TS-09`) okumalarını `EPDK` birim maliyetiyle birebir eşleyerek yansıtma tahakkuk taslağı oluştur."* |
| **T38** | `tech_get_recurring_unit_fault_history(unit_code, lookback_days = 180)` | `CMMS`, `HK` | `READ_ONLY` | `ai_ro_tech_work_order_history` | *"B1-108 dairesinde son 6 ayda kaç kez sıcak su veya gider tıkanıklığı arızası açılmış ve hangi parçalar değiştirilmiş?"* |
| **T39** | `tech_propose_dof_capa_from_repeated_faults(unit_or_asset_code, category, hypothesis)` | `CMMS`, `EXEC` | `PROPOSAL` | Stages `QUALITY_DOF_DRAFT` in `ai_action_proposal` | *"C3 bloğu 3. kat dairelerinde 3 haftadır tekrarlayan duş gideri arızası için resmi DÖF (Kök Neden Analizi) kaydı taslağı oluştur."* |

### 4.7 Operational Finance, `Logo REST API` Outbox & Statutory Compliance (`Tools T40–T45`)
| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T40** | `fin_get_logo_and_gib_outbox_errors(error_code_filter?, hours_back = 48)` | `FIN`, `EXEC` | `READ_ONLY` | `ai_ro_fin_outbox_status` | *"Son 48 saatte `Logo REST API` veya Özel Entegratör `UBL-TR` kuyruğunda hata alıp bekleyen fiş/fatura kodlarını ve hata mesajlarını listele."* |
| **T41** | `fin_get_pos_bank_batch_reconciliation_diff(settlement_date, min_diff_try = 10)` | `FIN`, `EXEC` | `READ_ONLY` | `ai_ro_fin_pos_bank_recon` | *"Dünkü gün sonu kapanışında `GMP-3 YN ÖKC` toplamları ile banka EFT-POS günsonu (`Batch`) raporları arasında fark çıkan gelir merkezleri hangileri?"* |
| **T42** | `fin_get_cashier_void_and_discount_audit(date_from, date_to, min_pct = 3.0)` | `FIN`, `EXEC` | `READ_ONLY` | `ai_ro_fin_void_comp_audit` | *"Bu hafta vardiyasındaki toplam satışın %3'ünden fazlasını `POST_FIRE_VOID` veya ikram yapan kasiyer/garson kodlarını ve neden kodlarını getir."* |
| **T43** | `fin_propose_straddle_or_kur_farki_voucher_draft(window_code, settlement_id)` | `FIN` | `PROPOSAL` | Computes Gross-Bucket `KDV` (`KDVK 24/c`) $\rightarrow$ Stages `FIN_VOUCHER_DRAFT` | *"STL-90412 tahsilatı için `%1 / %10 / %20` brüt döviz kırılımına göre iç yüzde Kur Farkı e-Fatura ve `Logo` mahsup taslağını hazırla."* |
| **T44** | `fin_get_senet_maturity_cashflow_projection(horizon_days = 90)` | `FIN`, `TS_SALES`, `EXEC` | `READ_ONLY` | `ai_ro_fin_senet_cashflow_forecast` | *"Önümüzdeki 90 günde vadesi gelecek nama yazılı devremülk senetlerinin aylık brüt tutarını ve beklenen net nakit tahsilatını hesapla."* |
| **T45** | `fin_verify_night_audit_trial_balance_and_hash_chain(business_date)` | `FIN`, `INTERNAL_AUDIT`, `EXEC` | `READ_ONLY` | `ai_ro_fin_audit_hash_integrity` | *"Dünkü Gece Raporu (`Night Audit`) VKN bazlı Borç == Alacak dengesini ve 16-parçalı `audit_trail_events` SHA-256 zincir bütünlüğünü doğrula."* |

---

## 5. The Frontier Encoded Pipeline: 20 Hospitality Optimization Models (`ai_recommendation`)

During the nightly post-Night Audit sweep (`03:15 TRT`) and pre-wave Friday changeover sweep (`Cuma 06:00 TRT`), the **Frontier Encoded Pipeline** evaluates 20 mathematical optimization and predictive models over structural, PII-free, price-free vectors and writes ranked, human-reviewable cards into `ai_recommendation`:

| Model ID | Model Name & Hospitality Optimization Target | Algorithm & Mathematical Formulation | Quarantined Output Action & Expected Operational Gain |
| :--- | :--- | :--- | :--- |
| **`M01`** | **Cuma 450-Unit Turnover Bottleneck & Linen Pre-Staging Solver** | `LightGBM` ($\tau=0.90$ quantile completion time) + `OR-Tools CP-SAT` minimizing maximum block lateness past `15:45` subject to Effort-Credit caps (`OPS-01`) and pantry linen ratios. | Stages pre-wave `09:30` linen buffer cart transfers (`T11`) and cross-block attendant rebalancing (`T09`); cuts Friday `16:00` SLA breaches by **65%+**. |
| **`M02`** | ***Devremülk* `634 KMK` *Aidat* & *Nama Yazılı Senet* Delinquency Hazard** | Cox Proportional Hazards survival model over anonymized payment delay buckets, week utilization ratio, and RCI/exchange activity (`respecting TKHK Art. 19 two-consecutive-default rule`). | Stages proactive 45-day payment reminder schedules and lobby Member Relations intercept alerts (`TS-05 / TS-11`); improves on-time cash collection by **6.5–9.2%**. |
| **`M03`** | **Open-Buffet Gram-per-Cohort Production & `GN 1/2` Pan Switch Optimizer** | Hierarchical Bayesian regression predicting gram consumption per dish by in-house adult + completed-month child age cohorts (`0..215m`), minimizing asymmetric stock-out vs. waste loss. | Stages mid-service `KDS` batch firing (`T22`) and switches final 45-min (`20:15–21:00`) pans from `GN 1/1` to shallow `GN 1/2`; cuts buffet waste by **11–16%**. |
| **`M04`** | **Geothermal Plate Heat-Exchanger Scaling & Fouling Predictor** | Physics-informed Kalman Filter tracking fouling resistance $R_f(t) = U(t)^{-1} - U_0^{-1}$ from $\Delta P$ and $\Delta T$ ratios (`when optional SCADA source is configured`). | Stages preventive Clean-In-Place (`CIP`) descaling work orders (`OPS-05`) during low-demand Tuesday midday windows; prevents Friday peak hot-water drops. |
| **`M05`** | **OPC Tour Cohort-to-Closer Conversion Matchmaker (*Çark* Assist)** | Contextual Multi-Armed Bandit (`LinUCB`) + Bipartite Hungarian Matching pairing anonymized prospect family cohorts with sales closers (`TS-02`) while respecting fair *Çark* rotation rules. | Suggests optimal closer drop-in pairing on `TS-02`; lifts net post-cooling-off tour conversion by **8–12% relative**. |
| **`M06`** | **Waiter & POS Terminal Upsell Micro-Coaching Engine** | Market-Basket `FP-Growth` association rules + shift-normalized peer corridor benchmarking across `FNB-01` PLU families. | Generates 2-bullet pre-shift briefing cards for restaurant captains; lifts Ala Carte & Patisserie average check per cover by **6–9%**. |
| **`M07`** | **Bolu Winter Building Thermal-Mass Pre-Heat Lead-Time Optimizer** | Gray-box `RC` (Resistor-Capacitor) thermal model computing minimum pre-heat lead time $\Delta t_{\text{preheat}}$ from setback ($15^\circ\text{C}$) to comfort ($22.5^\circ\text{C}$) 30 mins before arrival ETA. | Stages `OPS-05` vacant-block setback & pre-heat checklists for Friday arrivals; reduces winter vacant-unit heating waste by **9–13%**. |
| **`M08`** | **14-Day Statutory Cooling-Off (*Cayma Hakkı*) Rescission Risk Scorer** | Calibrated `XGBoost` + `SHAP` over Days `1..14` post-signature signals (`Notary/WebTapu completion lag, welcome call status, on-property Spa usage`). | Stages proactive Aftersales welcome calls and *Aile Banyosu* onboarding visits on `TS-04`; reduces 14-day rescission by **15–22% relative**. |
| **`M09`** | **5D Thermal Spa & *Aile Banyoları* Gap-Tetris Yield Optimizer** | Interval scheduling + markdown elasticity solver identifying stranded 30–45 min gaps between 5D `GiST` bookings (`SPA-01 / SPA-05`). | Stages targeted `APP-05` mobile push bundle offers to in-house guests to fill stranded weekday/afternoon slots; lifts utilization by **7.5–11%**. |
| **`M10`** | **`WMS` Cold-Chain `FEFO` Expiry & Cycle-Menu Salvage Matcher** | Linear Programming matching near-expiry (`< 72h SKT`) `wms_depot_physical_lot` batches against compatible Banquet, Buffet, and Staff Cafeteria recipes (`WMS-05`). | Stages daily Chef's Special / Staff Meal recipe substitutions (`T24`); cuts perishable cold-room expiry write-offs by **25–35%**. |
| **`M11`** | **MIFARE Wristband Cashless Burn-Rate & Top-Up Nudge Engine** | Time-to-exhaustion hazard model predicting when an active wristband wallet (`credential_media_pass`) will hit `0 TRY` during peak leisure hours. | Stages 1-tap `APP-02 / KSK-01` top-up prompts before turnstile/POS rejection occurs; lifts ancillary campus spend by **5.4–8.0%**. |
| **`M12`** | **Block Pantry Linen Par-Level & 3-Par Laundry Buffer Sizer** | Multi-echelon Newsvendor model sizing King/Twin/Crib/Robe par levels per building block pantry based on upcoming arrival family composition (`0..215m`). | Updates recommended pre-wave pantry par sheets (`OPS-07`); cuts mid-shift emergency porter runs by **40%+**. |
| **`M13`** | **Night-Window Water & Geothermal Loop Micro-Leak Detector** | `CUSUM` + Isolation Forest analyzing `02:00–04:45 TRT` Minimum Night Flow (`MNF`) normalized by occupied units (`OPS-05-NRG / TS-09`). | Stages targeted night-leak inspection work orders (`OPS-05`) weeks before surface pipe bursts; saves **5–9%** in water/pumping loss. |
| **`M14`** | **Recipe `AvT` & Butchery Yield Shrinkage Forensics (`Lasso`)** | $\ell_1$-regularized sparse regression decomposing weekly `Actual vs. Theoretical` (`WMS-05`) variance across carcass sub-cut yield (`FNB-05`), portion scoops, and shift rosters. | Pinpoints specific SKU portioning or trim drift on `RPT-WMS-AVT`; recovers **1.8–3.2%** of gross F&B margin. |
| **`M15`** | **Pre-Arrival Unit Defect & Dead-End Hot-Water Flush Scorer** | `LambdaMART` ranking unassigned clean units by days-stagnant (`P-trap dry risk`), terminal branch position on hot-water loop, and prior `CMMS` tickets. | Flags stagnant units for a 5-minute pre-arrival water/drain flush before VIP/Owner check-in; cuts Day-1 room moves by **28%+**. |
| **`M16`** | **Lock-Off `DAG` & Unconfirmed Owner-Week `EMSr-b` Yield Allocator** | Stochastic Dynamic Programming (`EMSr-b`) coupled with the Lock-Off Bipartite Max-Flow solver (`Engine 3`) across transient OTA vs. Rental Pool inventory. | Recommends optimal `Parent Suite` vs. `Child A + Child B` split hurdles on `PMS-12`; captures **6–10% incremental RevPAR**. |
| **`M17`** | **Tourism 4–6 Month *Denkleştirme* & Shift Roster Balancer** | Mixed-Integer Linear Programming (`OR-Tools`) scheduling shifts across HK, F&B, Spa & FO against hourly arrival/cover curves and Law `4857` `4m/6m` *Denkleştirme* banks (`HR-01`). | Stages balanced weekly rosters on `HR-01`; reduces unplanned overtime premiums by **12–18%**. |
| **`M18`** | **Supplier Bid Anomaly & Forward-Purchase Timing Advisor** | `ARIMA-GARCH` price corridor + perishable `EOQ` comparing `WMS-01B` supplier quotes against historical corridors and cold-storage free volume. | Flags $>2\sigma$ overpriced supplier quotes on `WMS-01B`; saves **4.5–7.2%** on F&B/consumable purchasing. |
| **`M19`** | **Bell Desk Luggage Turnover & Electric Buggy Dispatch Optimizer** | Capacitated Vehicle Routing with Time Windows (`CVRPTW`) sequencing `OPS-03A` luggage deliveries across Narven's sloped forest villa zones. | Sequences Bell/Buggy dispatch batches during Friday `14:00–17:00` check-in wave; cuts luggage delivery latency by **32%**. |
| **`M20`** | **Preventive `DÖF` (`CAPA`) Root-Cause Cluster & Recurrence Predictor** | `HDBSCAN` density clustering over local Turkish ticket embeddings + Hawkes self-exciting process over `cmms_engineering_work_order` and `guest_concierge_request`. | Automatically proposes a systemic `DÖF` (`CAPA`) when isolated room tickets indicate a shared riser/loop fault; cuts repeat dispatches by **19–24%**. |

---

## 6. The Omniscient "God View" Executive Canvas (`EXEC-02`) & 1-Minute Flight Data Recorder

Screen **`EXEC-02` (`Live Campus Operations Wallboard & Omniscient God View`)** renders the entire resort across **18 synchronized real-time widgets** paired with a bottom **1-Minute Granularity Flight Data Recorder Time-Machine Slider (`GodViewTimeMachine`)**:

### 6.1 The 18 Synchronized "God View" Widgets on `EXEC-02`
1. **`W01` — Live Campus 2D/3D Building & Villa Block Map:** Color-codes every block (`A1..D8, Villas, Spa, Restaurants`) by `HK Room State`, `Lock-Off Coupling`, `Active CMMS OOO/OOS`, and `VIP/Owner Arrival Wave`.
2. **`W02` — Cuma/Pazar 450-Unit Turnover Velocity Gauge:** Dual-needle radial speedometer comparing actual units flipped per 15-min bucket against the required trajectory to hit 100% readiness before the `16:00` check-in SLA.
3. **`W03` — Geothermal Loop, Boiler & Legionella Safety Strip:** Live status of geothermal intake/return temps, plate heat-exchanger $\Delta P$, and statutory $\ge 50^\circ\text{C}$ return-loop / chlorine compliance (`OPS-05-LEG`).
4. **`W04` — 5D Thermal Spa, Pools & *Aile Banyoları* Turnaround Matrix:** Live bather load vs. hygiene capacity (`GX-04`), therapist fatigue heatbar, and the 24-slot *Aile Banyoları* drain-clean-refill timeline (`SPA-05`).
5. **`W05` — Multi-VKN Cash, Folio & Outlet POS Live Revenue Ticker:** Streaming intraday revenue vs. budget & `STLY` across Rooms, Ala Carte, Patisserie, Spa, and MIFARE Wristband top-ups/spends (`with isolated Kur Farkı`).
6. **`W06` — Dual `KBS` (`Jandarma / EGM`), `UBL-TR` E-Doc & `Logo REST API` Outbox Health:** Real-time statutory outbox monitor (`EXEC-06A`) showing `KBS` countdown timers (`>2h P1 alert`), `ETTN` locks, and `Logo` sync latency.
7. **`W07` — Open `DÖF` (`CAPA`) & Departmental SLA Breach Radar:** Concentric radar plotting active guest requests (`GX-01`) and engineering tickets (`OPS-05`) by minutes remaining to SLA breach.
8. **`W08` — Bolu Micro-Climate, Snowfall & Highway Arrival Wave Feed:** Ambient Bolu temperature, snow forecast, and Friday afternoon arrival wave ETA distribution (`triggering Winter Pre-Heat & Snow Playbooks`).
9. **`W09` — Main Kitchen Course-Paced KDS & Open-Buffet Replenishment Pulse:** Ala Carte KDS course aging histogram (`FNB-02`) + Main Buffet turnstile entry flow vs. `GN` pan replenishment latency (`FNB-04`).
10. **`W10` — *Devremülk* OPC Sales Tour Funnel & *Çark* Floor Matrix:** Live status of prospect families on campus (`Welcome -> Tour -> Table -> Closer -> Notary/WebTapu Pack`) + 14-day *Cayma* lock tracker (`TS-02 / TS-04`).
11. **`W11` — `634 KMK` *Aidat*, *Senet* Vault & Arriving Delinquency Intercept Pulse:** Monthly collection bar + real-time counter of arriving owners with overdue *Aidat* or protested *Senet* notes (`TS-05 / TS-11`).
12. **`W12` — Online Turnstile (`GX-04`), Queue-Room Auto-Activate & Main Gate ANPR Monitor:** Throughput (`taps/min`), rejection rate %, and early-arrival Queue-Room (`PMS-07`) auto-activation events.
13. **`W13` — `WMS` Cold-Chain `HACCP`, `72h` *Şahit Numune* & `FEFO` Expiry Strip:** Walk-in chiller/freezer status, `72h` witness sample compliance (`FNB-10`), and lots expiring within `< 48h` (`WMS-04`).
14. **`W14` — Housekeeping Block Pantry Linen Par & Laundry Chute Tracker:** Clean vs. soiled linen sets and thermal bathrobes across block pantries and central laundry (`OPS-07`).
15. **`W15` — In-Stay Pulse (`GX-10`), Call Center (`CRO`) & WhatsApp SLA Triage:** Live CTI call wait time, `3DS Pay-by-Link` conversions (`PMS-02-PBL`), and Day-1 guest pulse scores.
16. **`W16` — Energy (`kWh`), Water (`Liters`) & Geothermal Consumption per Occupied Room (`POR`):** Real-time utility intensity benchmarked against Bolu heating degree-days (`OPS-05-NRG / RPT-ENG-UTIL`).
17. **`W17` — `PDKS` Shift Attendance, `SGK` Gate & Tourism *Denkleştirme* Coverage:** Live clock-ins vs. scheduled roster (`HR-02`) overlaid against zone demand density and `4m/6m` *Denkleştirme* balances (`HR-01`).
18. **`W18` — Zero-Downtime Night Audit, `GMP-3 YN ÖKC` Z-Batch & Period Closure Readiness:** Pre-flight checklist (`PMS-10`) for `03:00` rollover, EFT-POS batch reconciliation, and Trial Balance `Debit == Credit` proof.

### 6.2 1-Minute Flight Data Recorder Time-Machine & 1-Click `@mention / Kanban / DÖF` Loop
* **Sub-50ms Historical Scrubbing:** ClickHouse stores a ZSTD-compressed 1-minute state ring (`fact_godview_state_1m`, `~48 KB/min`). Dragging the bottom timeline scrubber to **`Cuma 14:32`** simultaneously rewinds all 18 widgets to their exact state at `14:32`, allowing the GM to correlate a Block B3 turnover delay (`W01/W02`) directly with a Block B3 pantry linen stock-out (`W14`) and a service-road truck blockage (`W12`).
* **Universal 1-Click Action Drawer (`OperationalEntityRef`):** Clicking any anomalous unit, check, sensor, or queue on `EXEC-02` opens the contextual drawer with:
  1. **Live `@mention` Thread** (attaching the frozen Time-Machine snapshot card automatically),
  2. **1-Click Departmental Work Order / Task Creation (`OPS-05 / GX-01`)**, and
  3. **1-Click Formal `DÖF` (`CAPA` Root-Cause Investigation) Initiation**.

---

## 7. Canonical PostgreSQL 16+ DDL for Dual-Plane Intelligence & Versioned Metric Registry (`6 Tables`)

These 6 tables extend the canonical schema in [`STEP_4A_DATABASE_SCHEMA_AND_ERD.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/project_core/STEP_4A_DATABASE_SCHEMA_AND_ERD.md) (`bringing the total canonical PostgreSQL 16+ schema to 150 tables: 76 in Part 1 + 74 in Part 2`):

```sql
-- 1. Database-Backed Metric Registry (V-003: Single Source of Truth for Dashboards & EXEC-08 Reports)
CREATE TABLE metric_definition (
    metric_key              VARCHAR(64) PRIMARY KEY,            -- e.g., 'adr_net_try', 'revpar_net_try', 'turnover_corridor_mins'
    display_name_i18n_key   VARCHAR(128) NOT NULL,
    unit_code               VARCHAR(24) NOT NULL,               -- 'TRY', 'PCT', 'MINUTES', 'KWH_PER_POR', 'RATIO'
    grain_entity            VARCHAR(64) NOT NULL,               -- 'UnitNight', 'FolioLine', 'PosCheckLine', 'TurnoverTask'
    min_access_tier         VARCHAR(8) NOT NULL DEFAULT 'L1' CHECK (min_access_tier IN ('L1', 'L2', 'L3', 'L4')),
    active_version_no       INT NOT NULL DEFAULT 1,
    active_sql_definition   TEXT NOT NULL,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 2. Append-Only Metric Definition Version History (V-003: Immutable Author, Note & Timestamp Trail)
CREATE TABLE metric_definition_version (
    metric_version_id       UUID PRIMARY KEY DEFAULT uuidv7(),
    metric_key              VARCHAR(64) NOT NULL REFERENCES metric_definition(metric_key),
    version_no              INT NOT NULL,
    sql_definition          TEXT NOT NULL,
    author_user_id          UUID NOT NULL,
    author_display_name     VARCHAR(128) NOT NULL,
    change_note             TEXT NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (metric_key, version_no)
);

-- 3. AI Layer 1 & Layer 2 Human-in-the-Loop Action Proposal Staging Table (Zero Direct Domain Writes)
CREATE TABLE ai_action_proposal (
    proposal_id             UUID PRIMARY KEY DEFAULT uuidv7(),
    tenant_id               UUID NOT NULL DEFAULT current_setting('app.current_tenant_id', true)::uuid,
    source_layer            VARCHAR(16) NOT NULL CHECK (source_layer IN ('AI_LAYER_1_TOOL', 'AI_LAYER_2_SWEEP')),
    tool_or_job_name        VARCHAR(64) NOT NULL,               -- e.g., 'fd_propose_unit_swap', 'hk_propose_maid_zone_rebalance'
    target_department_code  VARCHAR(32) NOT NULL,
    target_entity_type      VARCHAR(32) NOT NULL,
    target_entity_code      VARCHAR(64) NOT NULL,               -- Non-PII code (e.g., 'RES-88412', 'BLK-B3')
    proposed_trpc_procedure VARCHAR(128) NOT NULL,              -- Standard audited domain procedure invoked upon human approval
    proposed_payload_jsonb  JSONB NOT NULL,
    rationale_summary       TEXT NOT NULL,
    requested_by_user_id    UUID,                               -- NULL for nightly Layer 2 sweep
    approval_status         VARCHAR(24) NOT NULL DEFAULT 'PENDING_HUMAN_APPROVAL'
                            CHECK (approval_status IN (
                                'PENDING_HUMAN_APPROVAL', 'APPROVED_AND_EXECUTED',
                                'REJECTED_BY_USER', 'EXPIRED_UNACTED'
                            )),
    reviewed_by_user_id     UUID,
    reviewed_at             TIMESTAMPTZ,
    executed_audit_event_id UUID,
    expires_at              TIMESTAMPTZ NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 4. Quarantined Frontier Encoded Model Recommendations (20 Optimization Models -> Human Review Inbox)
CREATE TABLE ai_recommendation (
    recommendation_id       UUID PRIMARY KEY DEFAULT uuidv7(),
    tenant_id               UUID NOT NULL DEFAULT current_setting('app.current_tenant_id', true)::uuid,
    model_id                VARCHAR(32) NOT NULL,               -- 'M01_CUMA_TURNOVER' .. 'M20_PREVENTIVE_DOF_CLUSTER'
    model_version           VARCHAR(32) NOT NULL,
    target_department_code  VARCHAR(32) NOT NULL,
    target_entity_type      VARCHAR(32) NOT NULL,
    target_entity_code      VARCHAR(64) NOT NULL,               -- Non-PII code or structural token
    severity_priority       VARCHAR(16) NOT NULL CHECK (severity_priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    confidence_score        NUMERIC(5,4) NOT NULL CHECK (confidence_score BETWEEN 0 AND 1),
    expected_gain_try       NUMERIC(18,4),
    expected_gain_metric    VARCHAR(64),
    delta_feature_summary   JSONB NOT NULL,                     -- PII-free, price-free structural delta explanation
    proposed_action_payload JSONB NOT NULL,
    quarantine_status       VARCHAR(32) NOT NULL DEFAULT 'QUARANTINED_PENDING_REVIEW'
                            CHECK (quarantine_status IN (
                                'QUARANTINED_PENDING_REVIEW', 'APPROVED_CONVERTED_TO_TASK',
                                'REJECTED_FALSE_POSITIVE', 'EXPIRED_UNACTED'
                            )),
    reviewed_by_user_id     UUID,
    reviewed_at             TIMESTAMPTZ,
    realized_gain_try       NUMERIC(18,4),
    valid_until             TIMESTAMPTZ NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 5. Structural Export Envelope & Line-by-Line Pre-Send Audit Log (W8-034 / T-563)
CREATE TABLE structural_export_audit_log (
    export_id               VARCHAR(64) PRIMARY KEY,            -- 'EXP-STRUCT-...'
    installation_id         VARCHAR(64) NOT NULL,               -- Header-only INSTALLATION_ID
    schema_version          VARCHAR(16) NOT NULL,
    total_records_count     INT NOT NULL CHECK (total_records_count >= 0),
    payload_line_count      INT NOT NULL CHECK (payload_line_count >= 0),
    has_unregistered_fields BOOLEAN NOT NULL DEFAULT FALSE CHECK (has_unregistered_fields = FALSE),
    prohibited_key_count    INT NOT NULL DEFAULT 0 CHECK (prohibited_key_count = 0),
    exact_inspected_json    JSONB NOT NULL,                     -- Full line-by-line inspectable payload
    inspected_by_user_id    UUID,
    transmission_status     VARCHAR(24) NOT NULL DEFAULT 'STAGED_FOR_INSPECTION'
                            CHECK (transmission_status IN ('STAGED_FOR_INSPECTION', 'APPROVED_TRANSMITTED', 'ABORTED')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 6. Config-Only Resumable External Ingest Source Registry (Acceptance 9 & 10)
CREATE TABLE external_ingest_source_config (
    source_key              VARCHAR(64) PRIMARY KEY,
    tenant_id               UUID NOT NULL DEFAULT current_setting('app.current_tenant_id', true)::uuid,
    display_name            VARCHAR(128) NOT NULL,
    endpoint_uri            TEXT NOT NULL,
    source_kind             VARCHAR(32) NOT NULL CHECK (source_kind IN ('ERP', 'WEATHER_METEO', 'HIGHWAY_FEED', 'OPTIONAL_SCADA', 'BENCHMARK')),
    poll_cadence            VARCHAR(24) NOT NULL DEFAULT 'HOURLY',
    field_mapping_jsonb     JSONB NOT NULL,
    high_water_mark_cursor  VARCHAR(128),                       -- Guarantees killed adapter resumes with 0 loss & 0 duplication
    is_enabled              BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
```
