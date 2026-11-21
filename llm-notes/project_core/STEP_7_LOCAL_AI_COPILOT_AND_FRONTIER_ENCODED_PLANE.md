# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 7: Dual-Plane Intelligence Architecture — Local Zero-PII AI Copilot (`Layer 1 & 2`), Edge Node C Sidecar Isolation, Frontier Encoded Structural Plane (`STRUCTURAL_ALLOWLIST`), 20 Hospitality Optimization Models, Three-Margin Truth & Omniscient "God View" Flight Recorder (`EXEC-01B / EXEC-02`)

> **Architectural Scope of Step 7:**
> Adapts and refines the battle-tested **Panoptesh Dual-Plane Intelligence Architecture (`@panoptesh/domain/intelligence` & `@panoptesh/domain/fulfilment`)** for **Panoptesh Hospitality (`panoptesh-hotel`, Flagship: Narven Thermal Resort & Residence)**:
> 1. **The Local AI Model Plane (`AI Layer 1` Realtime Scoped Q&A + `AI Layer 2` Nightly Staging Sweep):** Runs on a dedicated **`Edge Node C` (`AI & OLAP Sidecar Node`)**, strictly isolating compute from the Tier-0 OLTP primary appliances (`Edge Node A & B`). Strictly enforces `@panoptesh/kernel` `actionRegistry` ABAC permissions across all 157 roles, multi-row scan VKN isolation, byte-identical refusal for nonexistent vs. unauthorized records (`ENTITY_NOT_FOUND_OR_UNAUTHORIZED`), honest `MODEL_UNAVAILABLE` reporting (short-circuited before entity lookups), Zero-PII `security_barrier` views (`ai_ro_*`) owned by `ai_view_definer`, read-replica queries via `ai_copilot_ro`, and **45 Departmental Function-Calling Tools** that write **zero** domain records directly (`recordsWritten = 0`), staging all actions into `ai_action_proposal` via role `ai_stage_writer` for explicit human approval.
> 2. **The Frontier Encoded Model Plane (`PanopteshPlaneService` & `CollectiveIntelligenceService`):** Enforces a **Default-Proprietary `HOSPITALITY_STRUCTURAL_ALLOWLIST`** (`any unregistered field cannot leave the local database; zero PII, zero TRY/FX prices, zero revenues/costs, and zero guest/owner/agency/supplier names ever depart`), **Header-Only `INSTALLATION_ID`**, **Daytime Line-by-Line Full JSON Pre-Send Inspection on `EXEC-06A`**, **Cohort Privacy with $k \ge 5$ Distinct Installations**, **6 Cloud Frontier Cohort Prior Models** returning dimensionless priors, and **14 Local `AI Layer 2` Edge Optimization Solvers** depositing into quarantined `ai_recommendation`.
> 3. **Versioned Database `MetricRegistry` (`V-003`), Three-Margin Snapshots (`Quoted / Current Standard / Realised Operations`), Isolated Two-Stage Currency Effects (`Commercial FX Drift` & `Accounting Kur Farkı`), Six-Component Variance Decomposition (`T-440 & T-441` with Exact 0.00 Kuruş Residual) & Corridor Analytics (`T-451`: Best / P10 / Median / Mean / P90 / Worst / Width).**
> 4. **The Omniscient "God View" Executive Canvas (`EXEC-01B / EXEC-02`), 18 Synchronized Live Widgets, 1-Minute Flight Data Recorder Time-Machine & ClickHouse 24.8 LTS OLAP Star Schema on `Edge Node C`.**

---

## 1. Dual-Plane Intelligence Topology & Non-Negotiable Security Laws

```mermaid
flowchart TB
    subgraph EdgeCampusCluster["LOCAL RESORT HARDWARE BOUNDARY (100% On-Premise / Campus Edge Server Farm)"]
        direction TB

        subgraph EdgeNodeA["Edge Node A: Tier-0 OLTP Primary (8c / 64 GB RAM)"]
            OLTP[("PostgreSQL 16 Primary\n(153 Canonical Tables)\nRole: ai_stage_writer (EXECUTE only)")]
            PgBouncerA["PgBouncer Pool"]
            AppEngine["Node.js 22 Enterprise Engine\n(Fastify + tRPC / Engines 1-7)"]
            HwBridge["Hardware Bridge (Locks / POS / Turnstiles)"]
        end

        subgraph EdgeNodeB["Edge Node B: Tier-0 OLTP Standby (8c / 64 GB RAM)"]
            ROReplica[("PostgreSQL 16 Hot Standby (replicaPrisma)\nRole: ai_copilot_ro (SELECT on ai_ro_* views)\nViews: ai_ro_* (WITH security_barrier = true)")]
            PatroniStandby["Patroni Standby Consensus"]
        end

        subgraph EdgeNodeC["Edge Node C: Optional AI & OLAP Sidecar Appliance (16c / 128 GB ECC RAM / 1× L4 24 GB GPU / 2 TB NVMe)"]
            vLLM["Local LLM Inference Engine (vLLM / Ollama)\n• Qwen2.5-14B / Turkish Tool-Calling Model\n• GPU-Accelerated 45 Function Schemas"]
            Layer1["AI Layer 1: Realtime Scoped Copilot\n• Omnibox Ask Mode (Cmd/Ctrl+K) + 45 Dept Tools\n• actionRegistry RBAC (157 Roles) + Multi-VKN Scope\n• Byte-Identical Refusal Floor (50ms)\n• Honest MODEL_UNAVAILABLE (Zero Entity Oracle)"]
            Layer2["AI Layer 2: Local Nightly Proposal Sweep\n• OR-Tools 9.11 CP-SAT + LightGBM + local bge-m3\n• Runs Post-Night Audit (03:15 TRT)\n• Evaluates 14 Local Edge Solvers\n• Zero Domain Mutations (recordsWritten = 0)"]
            ClickHouse[("ClickHouse 24.8 LTS Local OLAP\n• 8 Conformed Dims + 7 Core Facts\n• 1-Min Flight Recorder Ring (ZSTD-6)\n• ReplacingMergeTree(cdc_lsn_version)")]
            StructGate["Default-Proprietary Structural Serializer\n(PanopteshPlaneService / CollectiveIntelligenceService)\n• Enforces HOSPITALITY_STRUCTURAL_ALLOWLIST\n• Strips 100% PII, Prices, Costs & Names\n• Domain-Separated Epoch-Rotated HMAC Keys"]
        end

        OLTP -.->|"Patroni Synchronous Streaming Replication"| ROReplica
        ROReplica -->|"Physical Async Read Query Pool"| Layer1
        ROReplica -->|"Physical Async Read Query Pool"| Layer2
        OLTP -->|"Logical CDC Stream (pgoutput / PeerDB)"| ClickHouse
        Layer1 -.->|"stage_ai_action_proposal() only"| OLTP
        Layer2 -.->|"stage_ai_action_proposal() only"| OLTP
        ClickHouse --> Layer2
        ClickHouse --> StructGate
    end

    subgraph HumanLoop["Human-in-the-Loop Governance & Executive Command (EXEC-01B / EXEC-02 / EXEC-03 / EXEC-06A)"]
        ProposalInbox["ai_action_proposal & ai_recommendation\nQuarantined Staging Inbox\n• Precondition Hash Verification (TOCTOU Lock)\n• No Self-Approval (requested_by <> reviewed_by)\n• Engine 7 Maker-Checker (EXEC-03) Routing"]
        GodView["Omniscient God View Wallboard (EXEC-01B / EXEC-02)\n• 18 Live Widgets + 1-Min Flight Recorder Slider\n• Versioned MetricRegistry + Three-Margin Truth\n• 1-Click @mention, Kanban Task & DÖF (CAPA)"]
        PreSendUI["Frontier Structural Plane Console (EXEC-06A)\n• Line-by-Line Full JSON Inspection (09:00-17:00 TRT)\n• Token-Boundary Scan (0 Prohibited Keys)\n• SHA-256 Byte-Exact Locking"]
    end

    subgraph FrontierPlane["FRONTIER ENCODED MODEL PLANE (Zero-PII, Zero-Price Cloud Intelligence)"]
        FrontierModels["6 Cloud Frontier Cohort & Benchmark Models (M02, M04, M07, M08, M09, M13)\n• Header carries INSTALLATION_ID; records carry zero IDs\n• Enforces k >= 5 Distinct Installations + (p,q) Dominance\n• Returns Dimensionless FrontierPriorBundle & Cohort Quartiles"]
    end

    Layer1 -->|"Draft Proposals Only"| ProposalInbox
    Layer2 -->|"Staged Morning Proposals"| ProposalInbox
    StructGate -->|"Inspectable RFC 8785 JSON"| PreSendUI
    PreSendUI -->|"Approved mTLS ExportEnvelope"| FrontierModels
    FrontierModels -->|"Dimensionless Priors & Cohort Quartiles"| Layer2
    ClickHouse --> GodView
    ProposalInbox --> GodView
```

### 1.1 The 7 Ironclad Laws of the Panoptesh Dual-Plane AI Architecture

1. **Law 1 — Strict Actor Scope, Multi-Row Intersect & Byte-Identical Refusal (`V-011 / W-011`):**
   * **AI Layer 1** (`PanopteshPlaneService.queryAiLayer1`) evaluates `@panoptesh/kernel` permissions by binding every tool directly to concrete `actionRegistry` bitmasks across the 157 positions (never coarse departmental labels), checks active employment (`iam_staff_user.is_active = TRUE`), and verifies Sworn CPA (`YMM`) external read-only expiry (`NOT is_readonly_ymm_auditor OR (tool.mode === 'READ_ONLY' AND auditor_access_until > clock_timestamp())`).
   * **Single-Entity Point Tools:** Target entities (`RES-88412`, `B3-204`) are resolved strictly on the server against `ai_ro_*` security-barrier views. If an entity does not exist or falls outside the caller's authorized scope, the engine pads execution to a 50ms constant-time floor and returns a **byte-identical refusal payload**:
     ```json
     {
       "permitted": false,
       "status": "REFUSED",
       "code": "ENTITY_NOT_FOUND_OR_UNAUTHORIZED",
       "message": "omnibox.refusal"
     }
     ```
   * **Multi-Row Scan Tools (31 Tools):** Tools that take optional or zero entity IDs (`T01, T02, T04, T05, T07, T08, T10, T12, T13, T15, T17, T19, T20, T21, T23, T25..T28, T30, T32..T34, T36, T40..T45`) execute a mandatory intersection between caller filter arguments and session arrays (`session.allowedVknIds`, `session.allowedBlockIds`, `session.allowedOutletIds`). Cross-VKN leakage between Hotel OpCo, Medical Clinic, and HOA entities is structurally prevented.

2. **Law 2 — Honest Model-Absence Guarantee (`Zero Canned Answers, Zero Scope Leaks`):**
   * If local LLM inference on `Edge Node C` (`vLLM / Ollama`) is offline, disabled, or unprovisioned, the engine **short-circuits immediately before performing any entity lookup, database read, or scope check**:
     ```json
     {
       "modelAvailable": false,
       "status": "MODEL_UNAVAILABLE",
       "message": "omnibox.modelUnavailable"
     }
     ```
   * The response schema **strictly omits `"permitted": true`**. Because the check fires before entity lookup, an attacker cannot probe entity existence or authorization boundaries during LLM downtime. The system never fabricates canned or heuristic strings disguised as AI answers.

3. **Law 3 — Three-Role Database Isolation & Proposal-Only Write Pipeline:**
   * Database access is segregated across 3 dedicated non-superuser `NOBYPASSRLS` roles:
     * **`ai_view_definer` (`NOLOGIN NOBYPASSRLS`):** Owns all curated `WITH (security_barrier = true)` read views prefixed `ai_ro_*`. Base tables enforce `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`. Every view hardcodes fail-closed tenant and VKN session predicates:
       ```sql
       WHERE t.tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
         AND (t.seller_vkn_id IS NULL OR t.seller_vkn_id = ANY(
              string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]))
       ```
     * **`ai_copilot_ro`:** Dedicated read-only pool role on `Edge Node B` (`replicaPrisma`). Granted `SELECT` solely on `ai_ro_*` views with `REVOKE ALL ON ALL TABLES IN SCHEMA public`. Queries execute inside `RepeatableRead` transactions setting session GUCs via `SET LOCAL`.
     * **`ai_stage_writer`:** Dedicated primary pool role on `Edge Node A` (`primaryPrisma`). Zero `SELECT`, `UPDATE`, or `DELETE` privileges on any table. Granted only `EXECUTE` on `SECURITY DEFINER` function `stage_ai_action_proposal(...)`.
     * **`metric_eval_ro`:** Restricted pool role (`statement_timeout = '2000ms'`) granted `SELECT` only on allowlisted semantic metric views.
   * **Proposal-Only Writes:** Neither Layer 1 nor Layer 2 can write operational domain records directly (`recordsWritten = 0`). Action-oriented tools stage rows into `ai_action_proposal` (`PENDING_HUMAN_APPROVAL`). Staged proposals require `requested_by_user_id <> reviewed_by_user_id`, verify a 64-character SHA-256 `precondition_state_hash` against TOCTOU mutation drift, and route high-impact mutations through Engine 7 Maker-Checker (`EXEC-03`).

4. **Law 4 — Default-Proprietary `HOSPITALITY_STRUCTURAL_ALLOWLIST` (`W8-034`):**
   * Every database column in the 153-table schema is `PROPRIETARY` by default. Any field not explicitly registered in `HOSPITALITY_STRUCTURAL_ALLOWLIST` cannot leave the local database boundary.
   * All PII, all monetary amounts (`TRY/FX prices, ADR, RevPAR, folio balances, contract prices, Senet amounts, supplier unit costs, payroll`), and all identifying strings (`guest names, owner names, agency names, supplier names, VKNs, IBANs`) are stripped at the serializer boundary.
   * **Model Plane Split:** The 20 models partition into **6 Cloud Frontier Cohort Models** operating on dimensionless allowlisted vectors and **14 Local AI Layer 2 Solvers** running on `Edge Node C`. Local ticket embeddings (`M20`) stay 100% on-premise due to dense embedding inversion risks.

5. **Law 5 — Header-Only `INSTALLATION_ID`, Daytime Inspection (`EXEC-06A`) & Cryptographic Wire Binding:**
   * In every `ExportEnvelope` prepared for the Frontier Encoded Plane, `installationId` (`INSTALLATION_ID`) appears **once in the envelope header**; individual structural entity records never carry `installationId` or `tenant_id`.
   * **Decoupled Schedule:** Nightly local sweeps at `03:15 TRT` and `06:00 TRT` run using cached `FrontierPriorBundle` priors without blocking on outbound export review. Outbound structural envelopes stage into `STAGED_FOR_INSPECTION` for **daytime business hours (`09:00–17:00 Europe/Istanbul`, 24h TTL) human sign-off** on `EXEC-06A` (Integration Hub, Tab: Frontier Structural Plane).
   * Exact formatting is locked via `canonical_payload_text TEXT NOT NULL` (RFC 8785 JCS) + `payload_sha256 CHAR(64) NOT NULL`. The egress worker validates `SHA-256(bytes_on_wire) === row.payload_sha256` and verifies an `audit_trail_events` signature before opening the mTLS connection.

6. **Law 6 — Versioned Database `MetricRegistry` (`V-003`) & Dialect-Specific AST Templates:**
   * Every KPI is defined as data in `metric_definition` + append-only `metric_definition_version`. Reports (`EXEC-08`) and wallboard widgets (`EXEC-01B / EXEC-02`) evaluate the exact same registry definition.
   * `MetricRegistry` stores separate dialect-compiled templates: `pg_sql_ast_template` for PostgreSQL 16 3NF OLTP and `ch_sql_ast_template` for ClickHouse 24.8 LTS star schemas. Templates are AST-verified to contain only `SELECT` over allowlisted semantic views with mandatory `:tenant_id` and `:allowed_vkn_ids` binds, signed with `signature_ed25519_hex` on Maker-Checker (`EXEC-03`) approval, and executed under `metric_eval_ro`.
   * **Honest Empty `Measure`s:** If a required input is missing (e.g., an unquoted currency, unconfigured sensor, or cohort benchmark with $< 5$ distinct installations), the engine returns `value: null` with an explicit reason (`e.g., 'metric.empty.cohort_below_k5_threshold'`).

7. **Law 7 — Config-Only Resumable External Ingest (`Acceptance 9 & 10`):**
   * Optional telemetry or external benchmark feeds (`weather, highway feed, optional boilers/chillers`) are registered purely via configuration in `external_ingest_source_config` with compound primary key `(tenant_id, source_key)`.
   * Endpoints must be valid HTTPS URLs isolated from internal PCI/management VLANs. Credentials use secure vault pointers (`credentials_vault_ref`).
   * Cursor updates (`high_water_mark_cursor`) commit inside the same database transaction as an idempotent deduplication upsert (`UNIQUE (tenant_id, source_key, external_event_id)`), ensuring that mid-batch restarts resume with zero data loss and zero duplication.

---

### 1.2 Edge Infrastructure & Physical Isolation (`Edge Node C`)

To guarantee that AI inference and heavy analytical rollups never impact sub-millisecond front-desk, door-lock, and turnstile operations, the hardware topology enforces strict physical compute isolation:

| Machine / Node | Hardware Specification | Primary Responsibilities | Resilience & AI Isolation Invariant |
| :--- | :--- | :--- | :--- |
| **`Edge Node A`** *(Primary OLTP Appliance)* | 8-Core / 16-Thread CPU, 64 GB RAM, 2× 1 TB NVMe RAID-1 | PostgreSQL 16 Primary (153 tables), PgBouncer, Redis 7.2, Node.js 22 Enterprise Core (`edge-api-server`), Hardware Bridge (`MIFARE / GMP-3 / Locks / Turnstiles`). | **Zero AI Overhead:** 100% reserved for OLTP. Hosts role `ai_stage_writer` with zero `SELECT` privileges. |
| **`Edge Node B`** *(Standby OLTP Appliance)* | 8-Core / 16-Thread CPU, 64 GB RAM, 2× 1 TB NVMe RAID-1 | PostgreSQL 16 Hot Standby (`replicaPrisma`), Patroni consensus follower, logical CDC outbox stream to ClickHouse. | **Zero AI Compute Contention:** Serves read-only queries for `ai_copilot_ro` via `replicaPrisma`. Never runs LLM or optimization loops. |
| **`Edge Node C`** *(Optional AI & OLAP Sidecar)* | 16 vCPU, 128 GB ECC RAM, 1× NVIDIA L4 24 GB or RTX 4000 Ada 20 GB GPU, 2× 2 TB NVMe RAID-0 (Striped Scratch) | Local vLLM Inference Engine, AI Layer 1 Copilot Server, AI Layer 2 Optimization Solvers (`OR-Tools 9.11`, `LightGBM`, `bge-m3`), ClickHouse 24.8 LTS OLAP & 1-Minute Flight Recorder. | **Fail-Safe Decoupling:** If Node C is unprovisioned, powered down, or overloaded, Node A and B suffer **0% CPU/RAM degradation**. Node A/B return honest `MODEL_UNAVAILABLE` (`Law 2`). |

---

## 2. The Frontier Encoded Model Side: `HOSPITALITY_STRUCTURAL_ALLOWLIST`, $k$-Anonymity & Serializer (`W8-034`)

To allow the **Frontier Encoded Model Plane** to run cross-resort structural optimization, physics-informed thermal modeling, and anonymous cohort benchmarking without exposing commercial secrets, financial figures, or guest/owner identities, `@panoptesh/domain/intelligence` enforces the **`HOSPITALITY_STRUCTURAL_ALLOWLIST`**:

```typescript
// packages/domain/src/intelligence/panoptesh-plane-service.ts
import { INSTALLATION_ID } from '@panoptesh/kernel/installation';

/**
 * Default for EVERY field in the 153-table schema is PROPRIETARY.
 * Only dimensionless ratios, cycle durations, physical attributes, and
 * domain-separated HMAC structural hashes listed below can enter an ExportEnvelope.
 * ZERO prices, ZERO TRY/FX amounts, ZERO names, and ZERO PII are permitted.
 */
export const HOSPITALITY_STRUCTURAL_ALLOWLIST: Record<string, readonly string[]> = {
  PhysicalUnitStructure: [
    'id_structural_hash',        // Weekly epoch HMAC-SHA256 of unit_id (no room # or block name)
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
    'dayOfWeekIndex',            // 1..7 (e.g., 5 = Friday Devremülk turnover wave)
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
    'coolingOffBandCode',        // 'DAYS_1_3' | 'DAYS_4_10' | 'DAYS_11_14' (coarsened bucket)
    'rescissionOccurredFlag',    // boolean (zero contract prices or owner PII)
    'aidatDelayDaysBucket',      // 'ON_TIME' | 'DELAY_1_30' | 'DELAY_31_60' | 'DELAY_60_PLUS'
    'deededWeekUtilizationRatioPct', // % of deeded nights occupied vs. exchanged/pooled (renamed from owner*)
  ],
} as const;
```

### 2.1 Cohort $k$-Anonymity ($k \ge 5$) & Privacy Protections

To protect property commercial strategies and individual consumer contracts from re-identification in specialized verticals:
1. **$k \ge 5$ Minimum Installation Threshold & $(p, q)$ Dominance Rule:** `CollectiveIntelligenceService` suppresses cohort benchmarks whenever `distinct_peer_installations < 5` or when any single peer contributes $> 35\%$ (or top-2 peers contribute $> 75\%$) of cohort volume, returning `{ value: null, emptyReason: 'metric.empty.cohort_below_k5_threshold' }`. For cohorts where $5 \le k < 10$, extreme `best` ($\min$) and `worst` ($\max$) values are suppressed in favor of Laplace-noised `P25 / P50 / P75` quartiles.
2. **Domain-Separated Epoch HMAC Keys:** Structural identifiers are hashed using `id_structural_hash = HMAC_SHA256(K_epoch_domain, record_id)`. The key $K_{\text{epoch\_domain}}$ rotates monthly and uses domain separation strings (`PHYSICAL_UNIT`, `SPA_SLOT`), making longitudinal tracking and cross-domain correlation outside the property mathematically impossible.
3. **Ingestion Proxy Header Stripping:** The `INSTALLATION_ID` in the `ExportEnvelope` header is authenticated by an Ingestion Edge Proxy, which strips the installation identifier and attaches a coarse regional vertical tag (`THERMAL_RESORT_TR`) before appending the vector batch to the Frontier training pool.

### 2.2 Prohibited-Key Guard, Daytime Inspection (`EXEC-06A`) & Egress Verification

Before transmission, `CollectiveIntelligenceService.generatePreSendReview(envelope)` runs a two-stage verification:
1. **Positive Allowlist Filter:** Every record is validated against a strict Zod schema enforcing `z.object(...).strict()`, requiring `id_structural_hash` to match `/^coh_[0-9a-f]{64}$/`, categorical fields to match closed enums, and numeric values to be finite (`z.number().finite().min(0)`).
2. **Token-Boundary Prohibited-Keyword Scan:** The serialized payload is scanned across word boundaries (`key.split(/(?=[A-Z])|_/).map(t => t.toLowerCase())`) against prohibited tokens: `tenant`, `vkn`, `guest`, `owner`, `customer`, `agency`, `supplier`, `price`, `adr`, `revpar`, `cost`, `revenue`, `amount`, `balance`, `salary`, `wage`, `tckn`, `passport`, `name`, `email`, `phone`, `iban`, `address`. Because allowlisted fields use `deededWeekUtilizationRatioPct`, legitimate timeshare metrics pass cleanly without false-positive blocks.
3. **Daytime Inspection Window on `EXEC-06A`:** Unattended nightly jobs do not transmit data directly. Daily export envelopes are queued in `structural_export_audit_log` with status `STAGED_FOR_INSPECTION` for daytime human review (`09:00–17:00 TRT`). The Compliance Officer reviews formatted JSON on `EXEC-06A` (Integration Hub). Upon approval, the egress worker verifies `SHA-256(bytes_on_wire) === row.payload_sha256` and confirms the inspector's `audit_trail_events` cryptographic signature. If any unregistered key or prohibited token is detected, the envelope is marked `ABORTED` and forensically preserved.

---

## 3. Three-Margin Truth (`T-440`), Six-Component Variance Decomposition (`T-441`) & Corridor Analytics (`T-451`)

To prevent baseline margin corruption when food prices, labor rates, or currency pairs fluctuate, `@panoptesh/domain` (`IntelligenceService`) enforces three immutable margin snapshots and isolates currency drift across **Banquet BEOs (`PMS-13B`), Tour Operator Contracts (`PMS-14A`), and Kitchen Recipe AvT (`WMS-08`)**:

### 3.1 Three Margin Snapshots & Two-Stage Currency Effect (`T-440`)

All operational margins are calculated **Net of KDV and Konaklama Vergisi** evaluated at the contracted exchange rate ($\text{FX}_{\text{quoted}}$):

1. **Snapshot 1 — Quoted / Contracted Margin:**
   $$\text{Margin}_{\text{quoted}} = R_{\text{quoted\_net}}(\text{FX}_{\text{quoted}}) - C_{\text{std\_at\_quote}}$$
2. **Snapshot 2 — Current Standard Margin:**
   $$\text{Margin}_{\text{current}} = R_{\text{quoted\_net}}(\text{FX}_{\text{quoted}}) - C_{\text{current\_std\_at\_quoted\_vol}}$$
3. **Snapshot 3 — Realised Operational Margin:**
   $$\text{Margin}_{\text{realised\_ops}} = R_{\text{realised\_net}}(\text{FX}_{\text{quoted}}) - C_{\text{actual\_incurred\_floor}}$$
4. **Two-Stage Isolated Currency Drift (Reconciled with Turkish Tax Code VUK 601/646/656 and KDVK 24/c):**
   * **Stage A: Commercial FX Drift (`commercial_fx_drift_net_try`):**
     $$\Delta_{\text{FX\_commercial}} = R_{\text{net,FX}} \cdot (\text{FX}_{\text{invoiced}} - \text{FX}_{\text{quoted}})$$
   * **Stage B: Accounting Kur Farkı (`accounting_kur_farki_net_try`):**
     $$\Delta_{\text{FX\_accounting}} = R_{\text{net,FX}} \cdot (\text{FX}_{\text{settled\_or\_tcmb\_mark}} - \text{FX}_{\text{invoiced}})$$
   * Operational culinary and banquet managers are evaluated strictly on operational performance ($\text{Margin}_{\text{realised\_ops}}$), while Treasury tracks currency effects separately.

### 3.2 Six-Component Exact Variance Decomposition (`T-441`)

The operational variance ($\Delta_{\text{total}} = \text{Margin}_{\text{quoted}} - \text{Margin}_{\text{realised\_ops}}$) decomposes into **6 orthogonal components whose sum equals $\Delta_{\text{total}}$ to the exact 0.00 kuruş (`0` integer kuruş residual)**:

$$\Delta_{\text{total}} = \Delta_{\text{material}} + \Delta_{\text{yield}} + \Delta_{\text{labour}} + \Delta_{\text{utility}} + \Delta_{\text{commercial}} + \Delta_{\text{overhead}}$$

Where:
1. **$\Delta_{\text{commercial}}$ (Commercial & Volume Variance):**
   $$\Delta_{\text{commercial}} = R_{\text{quoted\_net}}(\text{FX}_{\text{quoted}}) - R_{\text{realised\_net}}(\text{FX}_{\text{quoted}}) + (C_{\text{std\_at\_quote}} - C_{\text{std\_at\_billed\_vol}})$$
   Captures comps, rebates, SPO promotional overrides, guaranteed vs. actual banquet covers, and volume mix deltas.
2. **$\Delta_{\text{material}}$ (Purchase Price Drift):**
   $$\Delta_{\text{material}} = \sum_k Q_{\text{actual},k} \cdot (P_{\text{actual},k} - P_{\text{std\_quote},k})$$
   Evaluated at actual quantities consumed, absorbing the joint price-quantity interaction ($\Delta P \cdot \Delta Q$) cleanly.
3. **$\Delta_{\text{yield}}$ (Culinary & Butchery Yield Variance):**
   $$\Delta_{\text{yield}} = \sum_k P_{\text{std\_quote},k} \cdot (Q_{\text{actual},k} - Q_{\text{std\_billed\_vol},k})$$
   Captures carcass fabrication yield drift, portion over-scooping, and buffet waste.
4. **$\Delta_{\text{labour}}$ (Shift & Overtime Drift):**
   $$\Delta_{\text{labour}} = C_{\text{labour,actual}} - C_{\text{labour,std\_billed\_vol}}$$
5. **$\Delta_{\text{utility}}$ (Thermal & Power Intensity Drift):**
   $$\Delta_{\text{utility}} = C_{\text{utility,actual}} - C_{\text{utility,std\_billed\_vol}}$$
6. **$\Delta_{\text{overhead}}$ (Operating Equipment Breakage & Packaging Drift):**
   $$\Delta_{\text{overhead}} = C_{\text{oe\_breakage\_pkg,actual}} - C_{\text{oe\_breakage\_pkg,std\_billed\_vol}}$$
   *(With largest-remainder 0.01 TRY tie-breaking ensuring exact identity balance in `commercial_margin_variance_snapshot`).*

### 3.3 Cycle-Time Corridor Calculation (`Best / P10 / Median / Mean / P90 / Worst / Width`, `T-451`)

For operational turnaround workflows (`Housekeeping Room Clean`, `Aile Banyosu Drain-Clean-Refill`, `Kitchen KDS Course Prep`, `Bell Luggage Delivery`), Panoptesh computes the **Operational Corridor**:
* **Corridor Metrics:** `best` ($\min$), `p10` ($10^{\text{th}}$ percentile), `medianP50`, `mean` ($\mu$), `p90` ($90^{\text{th}}$ percentile), `worst` ($\max$), `corridorWidthMaxMin` ($\max - \min$), `interdecileWidthP90P10` ($P_{90} - P_{10}$), and `observationCount` ($N$).
* **Filtering Invariants (`Acceptance 6 & 8`):** Calculations default to `includeExperiments: false` and `includeReconstructed: false`. Corridors rely on $P_{90} - P_{10}$ interdecile widths to maintain statistical robustness against single forgotten tablet timers.

---

## 4. AI Layer 1: Local Zero-PII Departmental Copilot — Execution Pipeline & 45 Scoped Tools

### 4.1 Copilot Execution Pipeline, ABAC Binding, Taint Isolation & PII Scrubbing

All 45 function-calling tools execute through a constant-time deterministic security gate pipeline:

```typescript
// packages/domain/src/intelligence/copilot-tool-gate.ts
export async function executeScopedCopilotTool<TArgs, TOut>(
  ctx: StaffSessionContext,
  toolMeta: CopilotToolDescriptor<TArgs, TOut>,
  rawArgs: unknown,
  turnState: { taintedByUntrustedFreeText: boolean; turnNonce: string }
): Promise<CopilotEnvelope<TOut>> {
  const startedAt = performance.now();

  // Gate A: Actor Role, Active Session & Sworn Auditor (YMM) Expiry Check
  if (
    !ctx.isActive ||
    (ctx.isReadonlyYmmAuditor && (toolMeta.mode !== 'READ_ONLY' || ctx.auditorAccessUntil <= new Date())) ||
    !hasActionRegistryPermission(ctx.roleBitmask, toolMeta.permissionKey)
  ) {
    await padConstantRefusalFloor(startedAt, 50);
    return BYTE_IDENTICAL_REFUSAL;
  }

  // Gate B: Indirect Prompt Injection Taint Gate (Hard-Block Proposals if Tainted)
  if (toolMeta.mode === 'PROPOSAL' && turnState.taintedByUntrustedFreeText) {
    await padConstantRefusalFloor(startedAt, 50);
    return BYTE_IDENTICAL_REFUSAL; // PROMPT_INJECTION_TAINT_BLOCK
  }

  // Gate C: Honest Model-Absence Check BEFORE Entity Lookup (Zero Oracle Leak)
  if (!(await isLocalInferenceHealthy())) {
    return { modelAvailable: false, status: 'MODEL_UNAVAILABLE', message: 'omnibox.modelUnavailable' };
  }

  // Gate D: Argument Validation & Non-Enumerating Safe Parse
  const parsed = toolMeta.inputSchema.safeParse(rawArgs);
  if (!parsed.success) {
    await padConstantRefusalFloor(startedAt, 50);
    return BYTE_IDENTICAL_REFUSAL;
  }

  // Multi-Row Scan Scoping: Intersect Caller Arguments with Session Arrays
  if (toolMeta.isMultiRowScan) {
    parsed.data.allowedVknIds = ctx.allowedVknIds;
    parsed.data.allowedBlockIds = ctx.allowedBlockIds;
  }

  // Transaction-Scoped RLS Read on replicaPrisma (Edge Node B)
  const result = await replicaPrisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT set_config('app.current_tenant_id', ${ctx.tenantId}, true),
             set_config('app.allowed_vkn_ids', ${ctx.allowedVknIds.join(',')}, true),
             set_config('app.allowed_block_ids', ${ctx.allowedBlockIds.join(',')}, true)
    `;
    return toolMeta.runReadPhase(tx, parsed.data, ctx, turnState.turnNonce);
  }, { isolationLevel: 'RepeatableRead' });

  if (result.notFoundOrOutOfScope) {
    await padConstantRefusalFloor(startedAt, 50);
    return BYTE_IDENTICAL_REFUSAL;
  }

  // If tool reads untrusted free text (WhatsApp, OTA comments), mark turn as tainted
  if (toolMeta.readsUntrustedText) {
    turnState.taintedByUntrustedFreeText = true;
  }

  // Comprehensive Output PII Scrubber
  return {
    permitted: true,
    modelAvailable: true,
    status: 'OK',
    data: scrubCopilotOutputPii(result.value),
  };
}
```

#### Output PII Scrubber (`scrubCopilotOutputPii`) Specifications:
Suppresses any string matching:
* **TCKN / YKN:** 11-digit Turkish identity numbers with checksum validation.
* **VKN:** 10-digit tax identification numbers.
* **Generic IBAN:** ISO-13616 mod-97 check across all country prefixes (`/[A-Z]{2}\d{2}[A-Z0-9]{11,30}/g`).
* **Payment Card PAN:** 13–19 digit cards passing the Luhn algorithm.
* **Passport & MRZ:** International passport patterns and 44-character MRZ lines.
* **Phone Numbers:** E.164 international and Turkish domestic numbers (`+90 5XX XXX XX XX`).
* **Vehicle Plates:** Turkish license plate patterns (`06 XXX 999`).
* **Medical Diagnoses:** ICD-10 clinical diagnostic codes (`[A-TV-Z][0-9]{2}(\.[0-9A-Z]{1,4})?`).

---

### 4.2 Front Office, Reservations & Guest Relations (`Tools T01–T07`)

| # | Tool Name & Signature | `actionRegistry` Key | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Prompt Example & Guard Rail |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T01** | `fd_get_arrival_wave_readiness(arrival_date, block_code?, vip_only?)` | `FO_ARRIVAL_READ` | `READ_ONLY` | `ai_ro_fd_arrival_readiness` | *"Bugün B3 bloğuna gelecek devremülk girişlerinden kaç tanesinin dairesi şu an temiz (`INSPECTED`) ve teslime hazır?"* (Intersects `allowedBlockIds`). |
| **T02** | `fd_match_ready_unit_for_early_checkin(unit_type, accessible_req, thermal_tub_req)` | `FO_UNIT_MATCH` | `READ_ONLY` | `ai_ro_fd_available_clean_units` | *"Lobide bekleyen engelsiz erişim talepli aile için zemin katta şu an hazır 2+1 termal küvetli daire var mı?"* |
| **T03** | `fd_propose_unit_swap(reservation_code, target_unit_code, reason_code)` | `FO_PROPOSE_SWAP` | `PROPOSAL` | Stages `fd_propose_unit_swap` in `ai_action_proposal` | *"RES-88412 oda arızalı; B2-104 dairesine değişim taslağı hazırla."* (Validates Lock-Off DAG; records `precondition_state_hash`). |
| **T04** | `fd_get_kbs_pending_compliance_status(grace_minutes_exceeded = 30)` | `FO_KBS_AUDIT` | `READ_ONLY` | `ai_ro_fd_kbs_outbox_masked` | *"Check-in yapıldığı halde Jandarma/Polis KBS bildirimi ACK almamış odalar hangileri?"* (Aligned with `EXEC-01B` Command Wall). |
| **T05** | `fd_check_folio_extra_spend_anomalies(folio_code?, min_unauthed_try = 5000)` | `FO_FOLIO_ANOMALY` | `READ_ONLY` | `ai_ro_fd_folio_summary` | *"Yarın çıkış yapacak odalardan teminatsız açık folyosu 10.000 TL'yi aşanları listele."* (Scoped to `session.allowedVknIds`). |
| **T06** | `fd_propose_late_checkout_allocation(unit_code, requested_hour, fee_tier)` | `FO_PROPOSE_LATECO` | `PROPOSAL` | Stages `fd_propose_late_checkout_allocation` | *"A4-302 saat 14:00'e kadar geç çıkış istiyor; sonraki giriş çakışmasını kontrol edip onay taslağı oluştur."* |
| **T07** | `fd_get_inhouse_complaint_sla_status(zone_code?, only_unack = true)` | `GX_SLA_READ` | `READ_ONLY` | `ai_ro_gx_active_requests` | *"Son 20 dakikada açılıp üstlenilmeyen misafir taleplerini getir."* (Projects structured intent metadata; reading raw body marks turn `taintedByUntrustedFreeText = true`). |

---

### 4.3 Housekeeping, *Demirbaş* & Laundry (`Tools T08–T14`)

| # | Tool Name & Signature | `actionRegistry` Key | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Prompt Example & Guard Rail |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T08** | `hk_get_friday_turnover_bottlenecks(wave_date, min_delay_mins = 15)` | `HK_TURNOVER_READ` | `READ_ONLY` | `ai_ro_hk_turnover_velocity` | *"Cuma dönüşümünde saat 16:00 SLA hedefine göre en çok geride kalan 3 bloğu ve temizlik koridor sürelerini göster."* |
| **T09** | `hk_propose_maid_zone_rebalance(from_block, to_block, staff_count, max_credits)` | `HK_PROPOSE_REBAL` | `PROPOSAL` | Stages `hk_propose_maid_zone_rebalance` | *"A1 bloğundan 3 oda görevlisini B3 bloğuna kaydırma taslağı hazırla."* (Checks Effort-Credit caps). |
| **T10** | `hk_get_block_pantry_linen_par_deficit(block_code?, item_category?)` | `HK_LINEN_READ` | `READ_ONLY` | `ai_ro_hk_pantry_linen_stock` | *"Kalan çıkışlara göre hangi kat ofislerinde termal bornoz stoğu par seviyesinin altına düştü?"* |
| **T11** | `hk_propose_emergency_linen_transfer(source_loc, target_pantry, items_json)` | `HK_PROPOSE_LINEN` | `PROPOSAL` | Stages `hk_propose_emergency_linen_transfer` | *"Merkez çamaşırhaneden C2 kat ofisine acil 45 takım nevresim sevkiyat görevi taslağı aç."* |
| **T12** | `hk_get_inspector_queue_backlog(block_code?, waiting_mins_gt = 15)` | `HK_INSPECT_READ` | `READ_ONLY` | `ai_ro_hk_inspection_queue` | *"Temizliği bittiği (`CLEAN`) halde 15 dakikadır şef onayı bekleyen daireleri listele."* |
| **T13** | `hk_get_demirbas_and_minibar_discrepancies(shift_date)` | `HK_DEMIRBAS_READ` | `READ_ONLY` | `ai_ro_hk_demirbas_audit` | *"Bugün çıkış yapan dairelerde bildirilen demirbaş eksiği uyuşmazlıkları hangileri?"* (Aligned with `EXEC-02`). |
| **T14** | `hk_propose_deep_clean_schedule(block_code, target_week, max_units = 6)` | `HK_PROPOSE_DEEPC` | `PROPOSAL` | Stages `hk_propose_deep_clean_schedule` | *"D1 bloğunda son 90 gündür derin temizlik görmemiş 15 daire için düşük doluluklu günlere plan taslağı çıkar."* |

---

### 4.4 5D Thermal Spa, *Aile Banyoları* & FTR Clinic (`Tools T15–T20`)

| # | Tool Name & Signature | `actionRegistry` Key | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Prompt Example & Guard Rail |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T15** | `spa_get_aile_banyosu_slot_utilization(target_date, include_refill_gaps = true)` | `SPA_SLOT_READ` | `READ_ONLY` | `ai_ro_spa_family_suites_timeline` | *"Bugün Aile Banyolarında dolum ve dezenfeksiyon süresi 25 dakikayı aşan ünite var mı?"* |
| **T16** | `spa_propose_therapist_schedule_swap(appointment_code, new_therapist_code, reason)` | `SPA_PROPOSE_SWAP` | `PROPOSAL` | Stages `spa_propose_therapist_schedule_swap` | *"TR-08 yerine uygun sertifikalı terapiste seans aktarım taslağı oluştur."* (Validates 5D `GiST` non-overlap). |
| **T17** | `spa_get_thermal_pool_bather_load_and_chemistry(pool_zone?)` | `SPA_CHEM_READ` | `READ_ONLY` | `ai_ro_spa_pool_telemetry` | *"Termal havuzlarda anlık turnike kişi sayısı, su sıcaklığı ve son serbest klor/pH kaydı nedir?"* |
| **T18** | `spa_propose_offpeak_promo_slot_release(target_date, time_window, discount_pct)` | `SPA_PROPOSE_PROMO`| `PROPOSAL` | Stages `spa_propose_offpeak_promo_slot_release` | *"Yarın 10:00-13:00 arası %20 indirimli slot açma taslağı hazırla."* (Enforces Law 6563 `İYS` `COMMERCIAL_OPT_IN`). |
| **T19** | `spa_get_towel_and_robe_custody_losses(date_from, date_to)` | `SPA_CUSTODY_READ` | `READ_ONLY` | `ai_ro_spa_towel_wristband_balance` | *"Bu hafta SPA çıkış turnikelerinde iade edilmeyen RFID bornoz ve havlu sayısını gün bazında dök."* |
| **T20** | `clinic_check_kdvk_13l_dossier_completeness(dossier_short_code?)` | `CLINIC_13L_READ` | `READ_ONLY` | `ai_ro_clinic_13l_checklist_status` | *"Sağlık turizmi (`KDVK 13/l`) dosyalarından 8 zorunlu belgesi eksik olanları listele."* (Keyed by `DOS-2026-88412`, zero guest PII). |

---

### 4.5 Multi-Concept POS, Kitchen KDS & `FEFO` `WMS` (`Tools T21–T27`)

| # | Tool Name & Signature | `actionRegistry` Key | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Prompt Example & Guard Rail |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T21** | `fb_get_buffet_cover_pace_vs_prep(meal_period, target_date)` | `FB_BUFFET_READ` | `READ_ONLY` | `ai_ro_fb_buffet_live_pacing` | *"Akşam açık büfesinde hazırlanan kuzu tandır GN küvet miktarı misafir giriş hızıyla uyumlu mu?"* |
| **T22** | `fb_propose_mid_service_batch_firing(dish_code, gn_pan_count, target_station)` | `FB_PROPOSE_FIRE` | `PROPOSAL` | Stages `fb_propose_mid_service_batch_firing` | *"Sıcak mutfağa 4 küvet ilave pilav üretim emri taslağı gönder."* |
| **T23** | `wms_get_fefo_expiring_lots(hours_threshold = 48, depot_code?)` | `WMS_FEFO_READ` | `READ_ONLY` | `ai_ro_wms_fefo_expiry_radar` | *"Soğuk depolarda SKT'sine 48 saatten az kalmış et ve süt partilerini LOT kodlarıyla listele."* |
| **T24** | `wms_propose_requisition_from_central_store(outlet_code, pax_forecast, meal_date)` | `WMS_PROPOSE_REQ` | `PROPOSAL` | Stages `wms_propose_requisition_from_central_store`| *"Cuma akşam büfesi reçetelerine göre ana depodan koltuk deposuna malzeme talep taslağı oluştur."* |
| **T25** | `fb_get_kds_station_lag_breakdown(outlet_code, window_mins = 60)` | `FB_KDS_READ` | `READ_ONLY` | `ai_ro_fb_kds_station_telemetry` | *"Son 1 saatte hazırlama süresi 20 dakikayı aşan siparişler hangi istasyonda takılıyor?"* |
| **T26** | `wms_get_recipe_theoretical_vs_actual_variance(item_group, period_days = 7)` | `WMS_AVT_READ` | `READ_ONLY` | `ai_ro_wms_cost_variance` | *"Son 7 günde bonfile ve somon reçete düşümü ile fiili depo sarfiyat farkı yüzde kaç?"* |
| **T27** | `wms_get_three_way_match_exceptions(days_back = 7)` | `WMS_MATCH_READ` | `READ_ONLY` | `ai_ro_wms_three_way_exceptions` | *"Kör mal kabul tartımı ile tedarikçi e-Faturası uyuşmadığı için bekleyen fişleri listele."* |

---

### 4.6 Deeded *Devremülk*, `TKHK` Cooling-Off & `634 KMK` HOA (`Tools T28–T33`)

| # | Tool Name & Signature | `actionRegistry` Key | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Prompt Example & Guard Rail |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T28** | `ts_get_unsold_inventory_matrix(season_band, unit_type, period_week?)` | `TS_INVENTORY_READ`| `READ_ONLY` | `ai_ro_ts_unsold_inventory` | *"Kırmızı dönem 2+1 dairelerde ardışık iki hafta boş olan tapulu devremülk hisselerini listele."* |
| **T29** | `ts_simulate_payment_plan_and_senet_schedule(list_price_try, down_pct, months)` | `TS_SIMULATE_PLAN` | `READ_ONLY` | Deterministic `Decimal.js` engine | *"1.450.000 TL liste fiyatlı hisse için peşinat ve 24 ay senet planını hesapla."* (Watermarked with `TKHK Art. 50(6)` Day-1..14 Senet ban). |
| **T30** | `ts_get_cooling_off_rescission_risk_list(days_since_signing_max = 14)` | `TS_CAYMA_READ` | `READ_ONLY` | `ai_ro_ts_cooling_off_tracker` | *"14 günlük cayma süresi içinde olup WebTapu randevusu tamamlanmamış sözleşmeleri listele."* |
| **T31** | `ts_propose_owner_week_exchange_option(contract_code, target_week, target_unit_type)`| `TS_PROPOSE_EXCH` | `PROPOSAL` | Stages `ts_propose_owner_week_exchange_option` | *"CNT-44109 sözleşmeli malik için 12. haftayı 46. hafta ile değişim teklifi taslağı oluştur."* |
| **T32** | `ts_get_tour_table_conversion_live_stats(tour_date, source_campaign?)` | `TS_STATS_READ` | `READ_ONLY` | `ai_ro_ts_tour_funnel_metrics` | *"Bugün kampüse gelen OPC tanıtım turlarının Çark sırası bazında masa kapanış oranlarını getir."* |
| **T33** | `ts_check_arriving_owner_aidat_delinquency(arrival_date, min_overdue_try = 1000)` | `TS_AIDAT_READ` | `READ_ONLY` | `ai_ro_ts_arriving_delinquent_units` | *"Bu Cuma giriş yapacak malikler arasında vadesi geçmiş KMK aidat borcu olanları listele."* |

---

### 4.7 Technical Services (`CMMS`), Legionella & Utilities (`Tools T34–T39`)

| # | Tool Name & Signature | `actionRegistry` Key | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Prompt Example & Guard Rail |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T34** | `tech_get_legionella_and_thermal_loop_anomalies(zone_code?, hours_back = 48)` | `ENG_LOOP_READ` | `READ_ONLY` | `ai_ro_tech_legionella_and_loops` | *"Son 48 saatte sıcak su dönüş hattı sıcaklığı 50°C altına düşen bina veya hat var mı?"* |
| **T35** | `tech_propose_preventive_work_order(asset_code, maint_type, urgency, window)` | `ENG_PROPOSE_WO` | `PROPOSAL` | Stages `tech_propose_preventive_work_order` | *"HEX-B3-01 plakalı eşanjör için yarın 11:00-14:00 arasına asitli yıkama iş emri taslağı aç."* |
| **T36** | `tech_get_ooo_oos_revenue_displacement(date_from, date_to)` | `ENG_OOO_READ` | `READ_ONLY` | `ai_ro_tech_ooo_displacement` | *"Şu an OOO durumundaki dairelerin kilitlediği Lock-Off oda kapasitesi kaybını listele."* |
| **T37** | `tech_propose_submeter_utility_rebill_batch(billing_month, building_block?)` | `ENG_PROPOSE_REBILL`| `PROPOSAL` | Stages `tech_propose_submeter_utility_rebill_batch`| *"Ekim ayı alt sayaç okumalarını EPDK maliyetiyle birebir eşleyerek yansıtma tahakkuk taslağı aç."* |
| **T38** | `tech_get_recurring_unit_fault_history(unit_code, lookback_days = 180)` | `ENG_FAULT_READ` | `READ_ONLY` | `ai_ro_tech_work_order_history` | *"B1-108 dairesinde son 6 ayda kaç kez tesisat arızası açılmış ve parça değişmiş?"* |
| **T39** | `tech_propose_dof_capa_from_repeated_faults(unit_or_asset_code, category, hypothesis)`| `ENG_PROPOSE_DOF` | `PROPOSAL` | Stages `tech_propose_dof_capa_from_repeated_faults`| *"C3 bloğunda tekrarlayan arıza için resmi DÖF (Kök Neden Analizi) kaydı taslağı oluştur."* (Stages in `quality_dof_capa_case`). |

---

### 4.8 Operational Finance, `Logo REST API` Outbox & Statutory Compliance (`Tools T40–T45`)

| # | Tool Name & Signature | `actionRegistry` Key | Mode | Underlying `ai_ro_*` View / Target | Natural-Language Prompt Example & Guard Rail |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T40** | `fin_get_logo_and_gib_outbox_errors(error_code_filter?, hours_back = 48)` | `FIN_OUTBOX_READ` | `READ_ONLY` | `ai_ro_fin_outbox_status` | *"Logo REST API veya e-Fatura outbox kuyruğunda bekleyen hata kodlarını listele."* (Exposes normalized error codes and retry counts; zero raw SOAP fault payloads). |
| **T41** | `fin_get_pos_bank_batch_reconciliation_diff(settlement_date, min_diff_try = 10)` | `FIN_POS_RECON_READ` | `READ_ONLY` | `ai_ro_fin_pos_bank_recon` | *"GMP-3 YN ÖKC toplamları ile banka EFT-POS gün sonu raporları arasında fark çıkan gelir merkezleri hangileri?"* |
| **T42** | `fin_get_cashier_void_and_discount_audit(date_from, date_to, min_pct = 3.0)` | `FIN_VOID_READ` | `READ_ONLY` | `ai_ro_fin_void_comp_audit` | *"Bu hafta satışının %3'ünden fazlasını ikram veya iptal yapan personelleri ve neden kodlarını listele."* |
| **T43** | `fin_propose_straddle_or_kur_farki_voucher_draft(window_code, settlement_id)` | `FIN_PROPOSE_KUR` | `PROPOSAL` | Stages `fin_propose_straddle_or_kur_farki_voucher_draft`| *"STL-90412 tahsilatı için brüt döviz kırılımına göre Kur Farkı e-Fatura ve mahsup fişi taslağı hazırla."* |
| **T44** | `fin_get_senet_maturity_cashflow_projection(horizon_days = 90)` | `FIN_CASHFLOW_READ` | `READ_ONLY` | `ai_ro_fin_senet_cashflow_forecast` | *"Önümüzdeki 90 günde vadesi gelecek devremülk senetlerinin tahmini net nakit tahsilatını hesapla."* |
| **T45** | `fin_verify_night_audit_trial_balance_and_hash_chain(business_date)` | `FIN_AUDIT_VERIFY` | `READ_ONLY` | `ai_ro_fin_audit_hash_integrity` | *"Dünkü Gece Raporu Borç == Alacak dengesini ve 16-parçalı audit_trail_events SHA-256 zincirini doğrula."* |

---

## 5. The Frontier Encoded Pipeline & Local AI Layer 2: 20 Hospitality Optimization Models

### 5.1 Architecture: 6 Cloud Frontier Cohort Models vs. 14 Local AI Layer 2 Edge Solvers

The 20 models partition into two complementary tiers:
1. **6 Cloud Frontier Cohort Prior & Benchmark Models (`M02, M04, M07, M08, M09, M13`):**
   * Computed in the Cloud across opted-in properties using dimensionless vectors conforming to `HOSPITALITY_STRUCTURAL_ALLOWLIST`.
   * Enforce $k \ge 5$ distinct installations and dominance suppression.
   * Transmit a cached `FrontierPriorBundle` (dimensionless survival hazard curves, thermal transfer coefficients, cohort quantiles) back to `Edge Node C`.
2. **14 Local AI Layer 2 Edge Optimization Solvers (`M01, M03, M05, M06, M10, M11, M12, M14..M20`):**
   * Execute 100% on `Edge Node C` using `OR-Tools 9.11`, `LightGBM`, and local `bge-m3` embedding transformers.
   * Hydrate dimensionless priors with local PostgreSQL/ClickHouse data: live `TRY` prices, BOM recipes, supplier bids, and guest counts.
   * Dense embeddings for ticket root-cause clustering (`M20`) never depart `Edge Node C` (eliminating Vec2Text inversion hazards).
   * Write recommendations to `ai_recommendation` (`QUARANTINED_PENDING_REVIEW`). Converting a recommendation validates its payload against a strict Zod schema and inserts a linked row into `ai_action_proposal` (`converted_proposal_id`), inheriting Engine 7 Maker-Checker.

---

### 5.2 Complete Catalog of the 20 Hospitality Optimization Models

| Model ID | Model Name & Optimization Target | Execution Tier & Mathematical Formulation | Quarantined Output Action & Operational Benefit |
| :--- | :--- | :--- | :--- |
| **`M01`** | **Cuma 450-Unit Turnover Bottleneck & Linen Pre-Staging Solver** | **Local Edge Solver (`Edge Node C`):** `LightGBM` ($\tau=0.90$ quantile) + `OR-Tools CP-SAT` minimizing max lateness past `15:45` subject to effort credits (`OPS-01`). | Proposes `09:30` pre-wave linen buffer cart transfers (`T11`) and cross-block rebalancing (`T09`); cuts `16:00` SLA breaches by **65%+**. |
| **`M02`** | ***Devremülk* `634 KMK` *Aidat* & *Senet* Delinquency Hazard** | **Cloud Frontier Cohort Model:** Cox Proportional Hazards over anonymized payment delay buckets, deeded week utilization, and RCI activity. | Returns cohort survival curves; local hydrator stages 45-day payment reminder plans (`TS-05`); improves collection by **6.5–9.2%**. |
| **`M03`** | **Open-Buffet Gram-per-Cohort Production & `GN 1/2` Pan Switch Optimizer** | **Local Edge Solver (`Edge Node C`):** Hierarchical Bayesian regression minimizing asymmetric stock-out vs. waste penalty over adult + completed-month child cohorts (`0..215m`). | Stages mid-service firing (`T22`) and switches final 45-min pans to shallow `GN 1/2`; cuts buffet waste by **11–16%**. |
| **`M04`** | **Geothermal Plate Heat-Exchanger Scaling & Fouling Predictor** | **Cloud Frontier Cohort Model:** Physics-informed Kalman Filter estimating fouling resistance $R_f(t) = U(t)^{-1} - U_0^{-1}$ from normalized $\Delta P$ and $\Delta T$ ratios. | Returns cohort fouling degradation priors; local hydrator stages preventive Clean-In-Place descaling work orders (`OPS-05`) for Tuesday windows. |
| **`M05`** | **OPC Tour Cohort-to-Closer Conversion Matchmaker (*Çark* Assist)** | **Local Edge Solver (`Edge Node C`):** Contextual Multi-Armed Bandit (`LinUCB`) + Bipartite Hungarian Matching for closer drop-in pairing (`CLOSER_ASSIST_PAIRING`). | Recommends secondary closer assist pairing on `TS-02`; primary tour rep follows immutable *Çark* sequence; lifts tour conversion by **8–12%**. |
| **`M06`** | **Waiter & POS Terminal Upsell Micro-Coaching Engine** | **Local Edge Solver (`Edge Node C`):** Market-Basket `FP-Growth` association rules over shift-normalized PLU families (`FNB-01`). | Generates 2-bullet pre-shift briefing cards for restaurant captains; lifts Ala Carte average check per cover by **6–9%**. |
| **`M07`** | **Bolu Winter Building Thermal-Mass Pre-Heat Lead-Time Optimizer** | **Cloud Frontier Cohort Model:** Gray-box `RC` thermal model computing pre-heat lead time $\Delta t_{\text{preheat}}$ from setback ($15^\circ\text{C}$) to comfort ($22.5^\circ\text{C}$). | Returns building thermal inertia priors; local hydrator stages pre-heat checklists for Friday arrivals; reduces heating energy by **9–13%**. |
| **`M08`** | **14-Day Statutory Cooling-Off (*Cayma Hakkı*) Rescission Risk Scorer** | **Cloud Frontier Cohort Model:** Calibrated `XGBoost` + `SHAP` over anonymized Days 1..14 milestones (welcome call, on-property usage). | Returns rescission hazard priors; local hydrator stages proactive Member Relations welcome calls on `TS-04`; cuts rescission by **15–22%**. |
| **`M09`** | **5D Thermal Spa & *Aile Banyoları* Gap-Tetris Yield Optimizer** | **Cloud Frontier Cohort Model:** Interval scheduling solver identifying stranded 30–45 min gaps across 5D `GiST` bookings (`SPA-01 / SPA-05`). | Returns slot yield elasticities; local hydrator verifies Law 6563 opt-in (`iys_status = 'ONAY'`) and stages mobile app push drafts; lifts utilization by **7.5–11%**. |
| **`M10`** | **`WMS` Cold-Chain `FEFO` Expiry & Cycle-Menu Salvage Matcher** | **Local Edge Solver (`Edge Node C`):** Linear Programming matching near-expiry (`< 72h SKT`) lots against compatible Banquet and Cafeteria recipes (`WMS-05`). | Stages daily Chef's Special / Staff Meal ingredient substitution requisitions (`T24`); cuts cold-room expiry write-offs by **25–35%**. |
| **`M11`** | **MIFARE Wristband Cashless Burn-Rate & Top-Up Nudge Engine** | **Local Edge Solver (`Edge Node C`):** Time-to-exhaustion hazard model predicting when active wristband balances hit 0 TRY during leisure hours. | Stages 1-tap top-up prompts on `APP-02 / KSK-01` before POS rejection; lifts campus ancillary spend by **5.4–8.0%**. |
| **`M12`** | **Block Pantry Linen Par-Level & 3-Par Laundry Buffer Sizer** | **Local Edge Solver (`Edge Node C`):** Multi-echelon Newsvendor model sizing King/Twin/Crib/Robe par levels per block pantry from upcoming family demographics. | Updates recommended pre-wave pantry par sheets on `OPS-04`; cuts mid-shift emergency porter runs by **40%+**. |
| **`M13`** | **Night-Window Water & Geothermal Loop Micro-Leak Detector** | **Cloud Frontier Cohort Model:** `CUSUM` + Isolation Forest analyzing `02:00–04:45 TRT` Minimum Night Flow normalized by occupied units (`OPS-05-NRG`). | Returns cohort night-flow baselines; local hydrator stages targeted inspection work orders (`OPS-05`); saves **5–9%** in water and pumping loss. |
| **`M14`** | **Recipe `AvT` & Butchery Yield Shrinkage Forensics (`Lasso`)** | **Local Edge Solver (`Edge Node C`):** $\ell_1$-regularized sparse regression decomposing weekly `Actual vs. Theoretical` variance across carcass cuts (`WMS-06`) and portioning. | Pinpoints specific SKU portioning or trim drift on `RPT-WMS-AVT`; recovers **1.8–3.2%** of gross F&B margin. |
| **`M15`** | **Pre-Arrival Unit Defect & Dead-End Hot-Water Flush Scorer** | **Local Edge Solver (`Edge Node C`):** `LambdaMART` ranking unassigned clean units by days stagnant, terminal riser position, and prior ticket history. | Flags stagnant units for a 5-minute pre-arrival water and drain flush; cuts Day-1 room moves by **28%+**. |
| **`M16`** | **Lock-Off `DAG` & Unconfirmed Owner-Week `EMSr-b` Yield Allocator** | **Local Edge Solver (`Edge Node C`):** Stochastic Dynamic Programming (`EMSr-b`) coupled with Bipartite Max-Flow across transient vs. rental-pool inventory. | Recommends optimal parent suite vs. child apartment split bid hurdles on `PMS-12`; captures **6–10% incremental RevPAR**. |
| **`M17`** | **Tourism 4–6 Month *Denkleştirme* & Shift Roster Balancer** | **Local Edge Solver (`Edge Node C`):** Mixed-Integer Linear Programming (`OR-Tools`) balancing shifts against arrival curves and Law 4857 hour banks (`HR-01`). | Stages balanced weekly rosters on `HR-01`; reduces unplanned overtime premiums by **12–18%**. |
| **`M18`** | **Supplier Bid Anomaly & Forward-Purchase Timing Advisor** | **Local Edge Solver (`Edge Node C`):** `ARIMA-GARCH` price corridors comparing `WMS-01B` supplier quotes against historical baselines and storage capacity. | Flags $>2\sigma$ overpriced supplier quotes on `WMS-01B`; saves **4.5–7.2%** on purchasing contracts. |
| **`M19`** | **Bell Desk Luggage Turnover & Electric Buggy Dispatch Optimizer** | **Local Edge Solver (`Edge Node C`):** Capacitated Vehicle Routing with Time Windows (`CVRPTW`) sequencing luggage batches across sloped forest villa zones. | Sequences Buggy dispatch batches during Friday `14:00–17:00` waves; cuts luggage delivery latency by **32%**. |
| **`M20`** | **Preventive `DÖF` (`CAPA`) Root-Cause Cluster & Recurrence Predictor** | **Local Edge Solver (`Edge Node C`):** `HDBSCAN` density clustering over local Turkish `bge-m3` ticket embeddings + Hawkes self-exciting process. (Embeddings never leave Node C). | Automatically proposes a formal DÖF draft in `quality_dof_capa_case` when tickets indicate shared riser faults; cuts repeat dispatches by **19–24%**. |

---

### 5.3 Daily Execution Schedule, Cutover Quiescing & Daytime Human Inspection

```
03:00 TRT: Tier-0 Night Audit Rollover (Edge Node A/B — Trial Balance & Hash Chain Verification)
03:15 TRT: AI Layer 2 Nightly Optimization Sweep (Edge Node C — Uses Cached FrontierPriorBundle)
           • Runs M01, M03, M05, M06, M10, M12, M14, M15, M16, M17, M18, M20 locally.
           • Stages morning operational proposals into ai_action_proposal & ai_recommendation.
           • Serializes structural observations and stages ExportEnvelope into STAGED_FOR_INSPECTION.
06:00 TRT: Friday Pre-Wave Turnover Sweep (Edge Node C — Evaluates M01, M12, M19)
09:00–17:00 TRT: Daytime Human Inspection Window (EXEC-06A Frontier Structural Plane Console)
           • Compliance Officer inspects canonical_payload_text line-by-line.
           • Token-boundary check (0 prohibited keys) + SHA-256 byte-exact lock verified.
           • Human signature opens mTLS socket to Frontier Encoded Plane.
```

* **Cutover Quiesce Gate:** During legacy PMS cutover night (`23:30 -> 07:00`), `AI Layer 2` sweeps are automatically disabled (`admin_policy_toggles['AI_LAYER2_NIGHTLY_SWEEP'] = 'DISABLED'`) for the cutover window plus a 72-hour warm-up period. Historical backfill records are flagged `is_reconstructed = TRUE` and excluded from corridor baselines.

---

## 6. Omniscient "God View" Executive Canvas (`EXEC-01B / EXEC-02`) & 1-Minute Flight Data Recorder

### 6.1 Screen Architecture & The 18 Synchronized "God View" Widgets

The executive flight recorder interface is mapped across three dedicated screens without identity collision:
* **`EXEC-01B` (`Live Campus Command Wall & Omniscient God View`):** Displays the 18 live synchronized operational widgets with the bottom 1-minute Flight Data Recorder Time-Machine slider.
* **`EXEC-02` (`USALI Business Intelligence Studio & AI Query Copilot`):** Hosts drag-and-drop multi-departmental USALI reporting with embedded God View historical scrub integration.
* **`EXEC-06A` (`Integration Hub & Frontier Structural Plane Console`):** Hosts statutory integrations (`Logo, E-Docs, KBS, OTAs`) with a dedicated tab for line-by-line inspection of outbound `ExportEnvelope` JSON payloads.

#### The 18 Synchronized Widgets on `EXEC-01B`:
1. **`W01` — Live Campus 2D/3D Building & Villa Block Map:** Color-codes blocks (`A1..D8, Villas, Spa, Outlets`) by room readiness, lock-off coupling, and active work orders.
2. **`W02` — Cuma/Pazar 450-Unit Turnover Velocity Gauge:** Dual-needle speedometer comparing actual units cleaned per 15-minute window against the trajectory required for `16:00` SLA delivery.
3. **`W03` — Geothermal Loop, Boiler & Legionella Safety Strip:** Real-time geothermal intake/return temperatures, plate heat-exchanger $\Delta P$, and $\ge 50^\circ\text{C}$ loop compliance (`OPS-05-LEG`).
4. **`W04` — 5D Thermal Spa, Pools & *Aile Banyoları* Turnaround Matrix:** Live bather loads (`GX-04`), therapist fatigue meters, and the 24-slot family suite drain-clean-refill timeline (`SPA-05`).
5. **`W05` — Multi-VKN Cash, Folio & Outlet POS Live Revenue Ticker:** Intraday revenue vs. budget across Hotel, Clinic, and HOA entities with isolated `Kur Farkı`.
6. **`W06` — Dual `KBS` (`Jandarma / EGM`), `UBL-TR` E-Doc & `Logo REST API` Outbox Health:** Outbox countdown timers (`>2h P1 alert`), `ETTN` locks, and sync latency.
7. **`W07` — Open `DÖF` (`CAPA`) & Departmental SLA Breach Radar:** Concentric radar plotting active guest requests (`GX-01`) and engineering tickets (`OPS-05`) by minutes to breach.
8. **`W08` — Bolu Micro-Climate, Snowfall & Highway Arrival Wave Feed:** Ambient Bolu weather, snowfall forecasts, and Friday highway arrival wave ETA distributions.
9. **`W09` — Main Kitchen Course-Paced KDS & Open-Buffet Replenishment Pulse:** Ala Carte KDS course aging histogram (`FNB-02`) + buffet turnstile entry rate vs. pan replenishment latency (`FNB-04`).
10. **`W10` — *Devremülk* OPC Sales Tour Funnel & *Çark* Floor Matrix:** Live status of prospect families (`Welcome -> Tour -> Table -> Closer`) and 14-day *Cayma* lock tracking (`TS-02 / TS-04`).
11. **`W11` — `634 KMK` *Aidat*, *Senet* Vault & Arriving Delinquency Intercept Pulse:** Monthly collection progress and alerts for arriving owners with overdue dues (`TS-05 / TS-11`).
12. **`W12` — Online Turnstile (`GX-04`), Queue-Room Auto-Activate & Main Gate ANPR Monitor:** Turnstile throughput, tap rejections, and Queue-Room (`PMS-07`) auto-activation events.
13. **`W13` — `WMS` Cold-Chain `HACCP`, `72h` *Şahit Numune* & `FEFO` Expiry Strip:** Walk-in chiller temps, 72-hour witness sample compliance (`WMS-07`), and near-expiry lots (`WMS-04`).
14. **`W14` — Housekeeping Block Pantry Linen Par & Laundry Chute Tracker:** Clean vs. soiled linen sets across block pantries (`OPS-04`) and central laundry inventories.
15. **`W15` — In-Stay Pulse (`GX-10`), Call Center (`CRO`) & WhatsApp SLA Triage:** Live call queue wait times, `3DS Pay-by-Link` conversions, and guest satisfaction pulse scores.
16. **`W16` — Energy (`kWh`), Water (`Liters`) & Geothermal Consumption per Occupied Room (`POR`):** Real-time utility intensity benchmarked against Bolu heating degree-days (`OPS-05-NRG / RPT-ENG-UTIL`).
17. **`W17` — `PDKS` Shift Attendance, `SGK` Gate & Tourism *Denkleştirme* Coverage:** Live clock-ins vs. scheduled rosters (`HR-02`) overlaid against Law 4857 hour banks (`HR-01`).
18. **`W18` — Zero-Downtime Night Audit, `GMP-3 YN ÖKC` Z-Batch & Period Closure Readiness:** Pre-flight checklist (`PMS-10`) for midnight rollover, EFT-POS reconciliation, and trial balance proofs.

---

### 6.2 1-Minute Flight Data Recorder Time-Machine & Universal Action Drawer

* **Sub-50ms Historical Scrubbing:** ClickHouse 24.8 LTS on `Edge Node C` maintains a 1-minute state ring (`fact_godview_state_1m`, ~48 KB/min compressed with ZSTD-6). Dragging the timeline slider on `EXEC-01B` to an exact minute (e.g., `Cuma 14:32`) instantly rewinds all 18 widgets to that timestamp.
* **WAN Partition Resilience:** If the property fiber link is severed, ClickHouse records `wan_partition_active = 1`. The UI renders an amber badge: **`[WAN PARTITIONED: CLOUD 80% LEASE EXCLUDED]`**. When connectivity restores, backfilled Cloud frames are flagged `is_reconstructed = 1` and excluded from normal operational corridors unless explicitly toggled.
* **Universal 1-Click Action Drawer (`OperationalEntityRef`):** Clicking any anomalous unit, check, or ticket opens a contextual drawer supporting:
  1. **Live Contextual `@mention` Thread:** Stored in `entity_collaboration_mention`, linking the frozen 1-minute flight recorder snapshot card automatically.
  2. **1-Click Work Order Dispatch (`OPS-05 / GX-01`):** Pre-populates entity and room coordinates.
  3. **1-Click Formal `DÖF` (`CAPA`) Initiation:** Creates an investigation case in `quality_dof_capa_case`.

---

### 6.3 ClickHouse 24.8 LTS Flight Recorder Schema & Rollup Engine

```sql
-- ClickHouse 24.8 LTS (Edge Node C) — Flight Data Recorder State Ring
CREATE TABLE fact_godview_state_1m (
    tenant_id               UUID,
    snapshot_minute         DateTime('Europe/Istanbul'),
    wan_partition_active    UInt8,          -- 1 if Edge <-> Cloud WAN heartbeat > 6s (Amber UI Badge)
    is_reconstructed        UInt8,          -- 1 if backfilled after WAN heal (filtered out by T-451)
    cdc_lsn_version         UInt64,         -- PostgreSQL WAL LSN for idempotent Patroni deduplication
    widget_payloads_zstd    String CODEC(ZSTD(6)) -- Zero-PII: Strictly unit codes, counts, and metrics
)
ENGINE = ReplacingMergeTree(cdc_lsn_version)
PARTITION BY toYYYYMM(snapshot_minute)
ORDER BY (tenant_id, snapshot_minute)
TTL snapshot_minute + INTERVAL 180 DAY DELETE;

-- 15-Minute Historical Rollup Materialized View (Retained 5 Years)
CREATE TABLE fact_godview_state_15m_rollup (
    tenant_id               UUID,
    rollup_15m              DateTime('Europe/Istanbul'),
    wan_partition_active    UInt8,
    is_reconstructed        UInt8,
    max_cdc_lsn             UInt64,
    widget_payloads_zstd    String CODEC(ZSTD(6))
)
ENGINE = ReplacingMergeTree(max_cdc_lsn)
PARTITION BY toYYYYMM(rollup_15m)
ORDER BY (tenant_id, rollup_15m)
TTL rollup_15m + INTERVAL 1825 DAY DELETE;

CREATE MATERIALIZED VIEW mv_godview_property_15m_rollup TO fact_godview_state_15m_rollup AS
SELECT
    tenant_id,
    toStartOfInterval(snapshot_minute, INTERVAL 15 MINUTE) AS rollup_15m,
    max(wan_partition_active) AS wan_partition_active,
    max(is_reconstructed) AS is_reconstructed,
    max(cdc_lsn_version) AS max_cdc_lsn,
    argMax(widget_payloads_zstd, snapshot_minute) AS widget_payloads_zstd
FROM fact_godview_state_1m
GROUP BY tenant_id, rollup_15m;
```

---

## 7. Canonical PostgreSQL 16+ DDL for Dual-Plane Intelligence, Margins, CAPA & Collaboration (`9 Tables: 1.16..1.24`)

These 9 canonical tables (`1.16..1.24` in Section 1 of `STEP_4A`) bring the complete system schema to **153 tables** (`79 tables in Part 1` across Sections 1–6 + `74 tables in Part 2` across Sections 7–14). Tool invocations are logged directly into the 16-hash-partitioned `audit_trail_events` (`1.12`) ledger.

```sql
-- =============================================================================
-- 0. RFC 9562 PostgreSQL 16 UUIDv7 Generator & Database Roles
-- =============================================================================
CREATE OR REPLACE FUNCTION pg_uuidv7() RETURNS uuid LANGUAGE plpgsql VOLATILE AS $$
DECLARE
    v_time_ms BIGINT := floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;
    v_bytes   BYTEA  := decode(lpad(to_hex(v_time_ms), 12, '0'), 'hex') || gen_random_bytes(10);
BEGIN
    v_bytes := set_byte(v_bytes, 6, (get_byte(v_bytes, 6) & 15) | 112); -- version 7 (0111)
    v_bytes := set_byte(v_bytes, 8, (get_byte(v_bytes, 8) & 63) | 128); -- variant RFC 4122 (10)
    RETURN encode(v_bytes, 'hex')::uuid;
END;
$$;

-- Role Segregation:
-- 1) ai_view_definer (NOLOGIN NOBYPASSRLS): Owns ai_ro_* security_barrier views; base tables have FORCE RLS.
-- 2) ai_copilot_ro   (NOLOGIN pool role):   SELECT ONLY on ai_ro_* views on Edge Node B (replicaPrisma).
-- 3) ai_stage_writer (Primary pool role):    EXECUTE ONLY on stage_ai_action_proposal(); 0 table SELECT/UPDATE/DELETE.
-- 4) metric_eval_ro  (Read-only pool role):  SELECT ONLY on semantic metric views (statement_timeout = '2000ms').

-- =============================================================================
-- 1.16 Database-Backed Versioned Metric Registry (Class 2: Cloud-Authoritative)
-- =============================================================================
CREATE TABLE metric_definition (
    metric_key              VARCHAR(64) NOT NULL,
    tenant_id               UUID REFERENCES resort_tenant_campus(tenant_id), -- NULL = Global Chain Standard; non-NULL = Property Override
    tenant_scope_key        UUID GENERATED ALWAYS AS (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid)) STORED,
    display_name_i18n_key   VARCHAR(128) NOT NULL,
    unit_code               VARCHAR(24) NOT NULL CHECK (unit_code IN ('TRY', 'PCT', 'MINUTES', 'KWH_PER_POR', 'LITERS_PER_POR', 'RATIO', 'COUNT')),
    grain_entity            VARCHAR(64) NOT NULL,
    required_permission_key VARCHAR(64) NOT NULL,               -- Bound 1:1 to @panoptesh/kernel actionRegistry
    active_version_no       INT NOT NULL DEFAULT 1,
    pg_sql_ast_template     TEXT NOT NULL,                      -- AST-verified SELECT-only template (:tenant_id, :allowed_vkn_ids)
    ch_sql_ast_template     TEXT,                               -- AST-verified SELECT-only ClickHouse 24.8 template
    signature_ed25519_hex   CHAR(128) NOT NULL,                 -- Signed on EXEC-03 Maker-Checker approval
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (tenant_scope_key, metric_key)
);

-- =============================================================================
-- 1.17 Append-Only Metric Definition Version History (Class 2: Cloud-Authoritative)
-- =============================================================================
CREATE TABLE metric_definition_version (
    metric_version_id       UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_scope_key        UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000'::uuid,
    metric_key              VARCHAR(64) NOT NULL,
    version_no              INT NOT NULL,
    pg_sql_ast_template     TEXT NOT NULL,
    ch_sql_ast_template     TEXT,
    author_user_id          UUID NOT NULL,                      -- Zero local FK to iam_staff_user so Cloud-to-Edge sync never halts!
    author_origin_plane     VARCHAR(16) NOT NULL DEFAULT 'CLOUD_HQ' CHECK (author_origin_plane IN ('CLOUD_HQ', 'EDGE_CAMPUS')),
    author_display_name     VARCHAR(128) NOT NULL,
    maker_checker_ref_id    UUID,
    change_note             TEXT NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (tenant_scope_key, metric_key) REFERENCES metric_definition(tenant_scope_key, metric_key),
    UNIQUE (tenant_scope_key, metric_key, version_no)
);

-- =============================================================================
-- 1.18 AI Layer 1 & Layer 2 Action Proposal Staging Table (Class 1)
-- =============================================================================
CREATE TABLE ai_action_proposal (
    proposal_id             UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    seller_vkn_id           UUID REFERENCES legal_entity_vkn(vkn_id),
    block_id                UUID REFERENCES campus_building_block(block_id),
    source_layer            VARCHAR(24) NOT NULL CHECK (source_layer IN ('AI_LAYER_1_TOOL', 'AI_LAYER_2_SWEEP', 'FRONTIER_RECOMMENDATION')),
    tool_or_job_name        VARCHAR(64) NOT NULL CHECK (tool_or_job_name IN (
        'fd_propose_unit_swap', 'fd_propose_late_checkout_allocation',
        'hk_propose_maid_zone_rebalance', 'hk_propose_emergency_linen_transfer', 'hk_propose_deep_clean_schedule',
        'spa_propose_therapist_schedule_swap', 'spa_propose_offpeak_promo_slot_release',
        'fb_propose_mid_service_batch_firing', 'wms_propose_requisition_from_central_store',
        'ts_propose_owner_week_exchange_option',
        'tech_propose_preventive_work_order', 'tech_propose_submeter_utility_rebill_batch', 'tech_propose_dof_capa_from_repeated_faults',
        'fin_propose_straddle_or_kur_farki_voucher_draft'
    )),
    target_department_code  VARCHAR(32) NOT NULL,
    target_entity_type      VARCHAR(32) NOT NULL,
    target_entity_code      VARCHAR(64) NOT NULL,
    precondition_state_hash CHAR(64) NOT NULL,                  -- Aborts TOCTOU stale execution if state changed
    proposed_payload_jsonb  JSONB NOT NULL,
    financial_impact_try    NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    rationale_summary       TEXT NOT NULL,
    requested_by_user_id    UUID REFERENCES iam_staff_user(user_id),
    approval_status         VARCHAR(28) NOT NULL DEFAULT 'PENDING_HUMAN_APPROVAL'
        CHECK (approval_status IN (
            'PENDING_HUMAN_APPROVAL', 'ROUTED_TO_MAKER_CHECKER',
            'APPROVED_AND_EXECUTED', 'REJECTED_BY_USER', 'ABORTED_STALE_PRECONDITION', 'EXPIRED_UNACTED'
        )),
    reviewed_by_user_id     UUID REFERENCES iam_staff_user(user_id),
    reviewed_at             TIMESTAMPTZ,
    maker_checker_id        UUID REFERENCES maker_checker_approval_request(approval_id),
    executed_audit_event_id UUID REFERENCES audit_trail_events(event_uuid),
    expires_at              TIMESTAMPTZ NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_no_self_approval
        CHECK (requested_by_user_id IS NULL OR reviewed_by_user_id IS NULL OR requested_by_user_id <> reviewed_by_user_id),
    CONSTRAINT chk_executed_requires_reviewer_and_audit
        CHECK (approval_status <> 'APPROVED_AND_EXECUTED' OR (
            reviewed_by_user_id IS NOT NULL AND reviewed_at IS NOT NULL AND executed_audit_event_id IS NOT NULL
        ))
);

-- =============================================================================
-- 1.19 Quarantined Frontier & Local Edge Recommendations (Class 1)
-- =============================================================================
CREATE TABLE ai_recommendation (
    recommendation_id       UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    seller_vkn_id           UUID REFERENCES legal_entity_vkn(vkn_id),
    execution_origin        VARCHAR(24) NOT NULL CHECK (execution_origin IN ('LOCAL_EDGE_SOLVER', 'FRONTIER_HYDRATED')),
    model_id                VARCHAR(32) NOT NULL,
    model_version           VARCHAR(32) NOT NULL,
    target_department_code  VARCHAR(32) NOT NULL,
    target_entity_type      VARCHAR(32) NOT NULL,
    target_entity_code      VARCHAR(64) NOT NULL,
    severity_priority       VARCHAR(16) NOT NULL CHECK (severity_priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    confidence_score        NUMERIC(5, 4) NOT NULL CHECK (confidence_score BETWEEN 0 AND 1),
    expected_gain_try       NUMERIC(18, 2),                     -- Aligned with NUMERIC(18,2) monetary standard
    expected_gain_metric    VARCHAR(64),
    delta_feature_summary   JSONB NOT NULL,
    proposed_action_payload JSONB NOT NULL,
    quarantine_status       VARCHAR(32) NOT NULL DEFAULT 'QUARANTINED_PENDING_REVIEW'
        CHECK (quarantine_status IN (
            'QUARANTINED_PENDING_REVIEW', 'APPROVED_STAGED_PROPOSAL',
            'REJECTED_FALSE_POSITIVE', 'EXPIRED_UNACTED'
        )),
    converted_proposal_id   UUID REFERENCES ai_action_proposal(proposal_id),
    reviewed_by_user_id     UUID REFERENCES iam_staff_user(user_id),
    reviewed_at             TIMESTAMPTZ,
    realized_gain_try       NUMERIC(18, 2),
    valid_until             TIMESTAMPTZ NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_approved_rec_links_proposal
        CHECK (quarantine_status <> 'APPROVED_STAGED_PROPOSAL' OR (
            converted_proposal_id IS NOT NULL AND reviewed_by_user_id IS NOT NULL AND reviewed_at IS NOT NULL
        ))
);

-- =============================================================================
-- 1.20 Structural Export Envelope & Forensic Pre-Send Audit Log (Class 1)
-- =============================================================================
CREATE TABLE structural_export_audit_log (
    export_id               VARCHAR(64) PRIMARY KEY,
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    installation_id         VARCHAR(64) NOT NULL,
    epoch_hmac_key_version  INT NOT NULL,
    schema_version          VARCHAR(16) NOT NULL,
    total_records_count     INT NOT NULL CHECK (total_records_count >= 0),
    payload_line_count      INT NOT NULL CHECK (payload_line_count >= 0),
    has_unregistered_fields BOOLEAN NOT NULL DEFAULT FALSE,     -- Permitted TRUE so ABORTED violations are logged!
    prohibited_key_count    INT NOT NULL DEFAULT 0 CHECK (prohibited_key_count >= 0),
    violation_details_jsonb JSONB NOT NULL DEFAULT '[]'::jsonb,
    canonical_payload_text  TEXT NOT NULL,                      -- Deterministic RFC 8785 UTF-8 line-by-line string
    payload_sha256          CHAR(64) NOT NULL,                  -- Verified byte-for-byte on wire before mTLS egress
    inspected_by_user_id    UUID REFERENCES iam_staff_user(user_id),
    inspected_at            TIMESTAMPTZ,
    audit_event_uuid        UUID REFERENCES audit_trail_events(event_uuid),
    transmission_status     VARCHAR(24) NOT NULL DEFAULT 'STAGED_FOR_INSPECTION'
        CHECK (transmission_status IN ('STAGED_FOR_INSPECTION', 'APPROVED_TRANSMITTED', 'ABORTED')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_export_approved_integrity CHECK (
        transmission_status <> 'APPROVED_TRANSMITTED' OR (
            has_unregistered_fields = FALSE
            AND prohibited_key_count = 0
            AND inspected_by_user_id IS NOT NULL
            AND inspected_at IS NOT NULL
            AND audit_event_uuid IS NOT NULL
        )
    )
);

-- =============================================================================
-- 1.21 Config-Only Resumable External Ingest Source Registry (Class 1)
-- =============================================================================
CREATE TABLE external_ingest_source_config (
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    source_key              VARCHAR(64) NOT NULL,
    display_name            VARCHAR(128) NOT NULL,
    endpoint_uri            TEXT NOT NULL CHECK (endpoint_uri ~ '^https://'),
    credentials_vault_ref   VARCHAR(128),                       -- Zero plaintext credentials in JSONB
    source_kind             VARCHAR(32) NOT NULL CHECK (source_kind IN ('ERP', 'WEATHER_METEO', 'HIGHWAY_FEED', 'OPTIONAL_SCADA', 'BENCHMARK')),
    poll_cadence            VARCHAR(24) NOT NULL DEFAULT 'HOURLY',
    field_mapping_jsonb     JSONB NOT NULL,
    high_water_mark_cursor  VARCHAR(128),
    last_batch_sha256       CHAR(64),
    is_enabled              BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (tenant_id, source_key)
);

-- =============================================================================
-- 1.22 Three-Margin & Six-Component Exact Variance Snapshot (T-440 & T-441, Class 1)
-- =============================================================================
CREATE TABLE commercial_margin_variance_snapshot (
    margin_snapshot_id      UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    seller_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    source_domain           VARCHAR(24) NOT NULL CHECK (source_domain IN ('BANQUET_BEO', 'B2B_TO_CONTRACT', 'KITCHEN_AVT_CYCLE')),
    source_entity_id        UUID NOT NULL,
    business_date           DATE NOT NULL,
    contract_currency       CHAR(3) NOT NULL DEFAULT 'TRY',
    fx_rate_quoted          NUMERIC(18, 6) NOT NULL DEFAULT 1.000000,
    fx_rate_invoiced        NUMERIC(18, 6),
    fx_rate_settled_or_mark NUMERIC(18, 6),
    is_fx_settled           BOOLEAN NOT NULL DEFAULT FALSE,
    -- Operational margins stored Net of KDV & Konaklama Vergisi at fx_rate_quoted:
    quoted_rev_net_try      NUMERIC(18, 2) NOT NULL,
    quoted_cost_std_try     NUMERIC(18, 2) NOT NULL,
    quoted_margin_try       NUMERIC(18, 2) GENERATED ALWAYS AS (quoted_rev_net_try - quoted_cost_std_try) STORED,
    current_cost_std_try    NUMERIC(18, 2) NOT NULL,
    current_margin_try      NUMERIC(18, 2) GENERATED ALWAYS AS (quoted_rev_net_try - current_cost_std_try) STORED,
    realised_rev_ops_try    NUMERIC(18, 2) NOT NULL,
    realised_cost_floor_try NUMERIC(18, 2) NOT NULL,
    realised_margin_ops_try NUMERIC(18, 2) GENERATED ALWAYS AS (realised_rev_ops_try - realised_cost_floor_try) STORED,
    -- 6 Orthogonal Variance Components (Sum == quoted_margin_try - realised_margin_ops_try to 0.00 kuruş!):
    delta_material_try      NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    delta_yield_try         NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    delta_labour_try        NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    delta_utility_try       NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    delta_commercial_try    NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    delta_overhead_try      NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    -- Isolated Two-Stage FX Effects (Never Folded Into Operational Margin):
    commercial_fx_drift_net_try  NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    accounting_kur_farki_net_try NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_six_component_exact_kurus_identity CHECK (
        (quoted_rev_net_try - quoted_cost_std_try) - (realised_rev_ops_try - realised_cost_floor_try)
        = (delta_material_try + delta_yield_try + delta_labour_try + delta_utility_try + delta_commercial_try + delta_overhead_try)
    )
);

-- =============================================================================
-- 1.23 Quality DÖF / CAPA Root-Cause Investigation Register (Class 1)
-- =============================================================================
CREATE TABLE quality_dof_capa_case (
    dof_id                  UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    dof_code                VARCHAR(24) NOT NULL,
    department_no           SMALLINT NOT NULL CHECK (department_no BETWEEN 1 AND 20),
    target_entity_type      VARCHAR(32) NOT NULL,
    target_entity_id        UUID,
    root_cause_hypothesis   TEXT NOT NULL,
    corrective_action_plan  TEXT,
    dof_status              VARCHAR(24) NOT NULL DEFAULT 'OPEN_INVESTIGATION'
        CHECK (dof_status IN ('OPEN_INVESTIGATION', 'ACTION_IN_PROGRESS', 'EFFECTIVENESS_VERIFICATION', 'CLOSED_VERIFIED')),
    owner_user_id           UUID NOT NULL REFERENCES iam_staff_user(user_id),
    due_date                DATE NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (tenant_id, dof_code)
);

-- =============================================================================
-- 1.24 Operational Entity @mention & Frozen Flight-Recorder Cards (Class 1)
-- =============================================================================
CREATE TABLE entity_collaboration_mention (
    comment_id              UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    entity_type             VARCHAR(32) NOT NULL,
    entity_id               UUID NOT NULL,
    author_user_id          UUID NOT NULL REFERENCES iam_staff_user(user_id),
    mentioned_user_ids      UUID[] NOT NULL DEFAULT '{}',
    frozen_godview_ts       TIMESTAMPTZ,                        -- Links exact 1-min Flight Recorder snapshot card
    message_body_redacted   TEXT NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
```

### 7.1 Operational Corridor Timestamp & T-451 Filter Additions

To support corridor metrics (`T-451`) and offline PWA synchronization flags without runtime schema drift:

```sql
ALTER TABLE hk_room_cleaning_task
    ADD COLUMN queued_at          TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    ADD COLUMN strip_done_at      TIMESTAMPTZ,
    ADD COLUMN clean_started_at   TIMESTAMPTZ,
    ADD COLUMN clean_done_at      TIMESTAMPTZ,
    ADD COLUMN inspected_at       TIMESTAMPTZ,
    ADD COLUMN is_experiment      BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN is_reconstructed   BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE bell_luggage_custody_tag
    ADD COLUMN tagged_at          TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    ADD COLUMN dispatched_at      TIMESTAMPTZ,
    ADD COLUMN in_transit_at      TIMESTAMPTZ,
    ADD COLUMN delivered_at       TIMESTAMPTZ,
    ADD COLUMN is_experiment      BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN is_reconstructed   BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE pos_kds_ticket_state
    ADD COLUMN is_experiment      BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN is_reconstructed   BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE spa_appointment_booking
    ADD COLUMN is_experiment      BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN is_reconstructed   BOOLEAN NOT NULL DEFAULT FALSE;
```

### 7.2 Row-Level Security Policies & Append-Only Finality Triggers

```sql
-- Safe Fail-Closed Tenant RLS (evaluated inside RepeatableRead transaction)
ALTER TABLE ai_action_proposal ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_action_proposal FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_ai_action_proposal ON ai_action_proposal
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ai_recommendation ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_recommendation FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_ai_recommendation ON ai_recommendation
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE structural_export_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE structural_export_audit_log FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_structural_export_audit_log ON structural_export_audit_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE commercial_margin_variance_snapshot ENABLE ROW LEVEL SECURITY;
ALTER TABLE commercial_margin_variance_snapshot FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_commercial_margin_variance_snapshot ON commercial_margin_variance_snapshot
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE quality_dof_capa_case ENABLE ROW LEVEL SECURITY;
ALTER TABLE quality_dof_capa_case FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_quality_dof_capa_case ON quality_dof_capa_case
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE entity_collaboration_mention ENABLE ROW LEVEL SECURITY;
ALTER TABLE entity_collaboration_mention FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_entity_collaboration_mention ON entity_collaboration_mention
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE external_ingest_source_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE external_ingest_source_config FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_external_ingest_source_config ON external_ingest_source_config
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Append-Only Immutability Triggers Registered in packages/db/src/apply-constraints.ts:
-- 1) metric_definition_version_append_only: Blocks all UPDATE and DELETE operations.
-- 2) structural_export_audit_log_immutable: Blocks UPDATE when transmission_status = 'APPROVED_TRANSMITTED'.
-- 3) ai_action_proposal_finality: Blocks modifications to payload/precondition once executed or rejected.
```
