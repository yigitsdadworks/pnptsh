# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 4C: Edge-to-Cloud Mastership Matrix, Internal Event Bus, Real-Time WebSocket Topology, Failure-Recovery Sagas, Fast Terminal Auth & Cryptographic Key Hierarchy

> **Architectural Scope of Step 4C:**
> Completes the internal distributed-systems architecture connecting the **153 Canonical PostgreSQL Tables (`STEP_4A` Part 1 & 2 + `STEP_7`)** and the **External Wire Contracts (`STEP_4B`)**:
> 1. **Table-by-Table Edge vs. Cloud Write Mastership & Split-Horizon Mobile Routing**
> 2. **Internal Domain Event Bus Catalog & Real-Time WebSocket Pub/Sub Channels**
> 3. **4 Multi-System Failure-Recovery Sagas (`GMP-3 YN ÖKC`, `GİB + Logo`, `Kale Kilit`, `CAYMA_AFTER_UNLOCK`)**
> 4. **Shared Terminal Fast Badge/PIN Switching (`<200ms`), Scoped RBAC/ABAC (`157 Roles`), AI Security Boundaries & 3-Tier Cryptographic Key Management (`PCI Vault + KVKK Crypto-Shredding + MIFARE Sector Diversification`)**

---

## 1. Table-by-Table Edge vs. Cloud Mastership & Split-Horizon Routing

### 1.1 Write-Authority Classification Across All 153 Tables
To prevent distributed write conflicts between the on-site **Local Facility Edge Server (`10.10.0.10`)** and the **Cloud Plane**, every table in `STEP_4A` & `STEP_7` belongs to one of three strict replication classes:

| Replication Class | Authoritative Write Master | Covered Table Groups (`153 Tables`) | WAN Outage & Reconnection Behavior |
| :--- | :--- | :--- | :--- |
| **`CLASS 1: EDGE-AUTHORITATIVE` (`112 Tables`)** | **Local Facility Edge Server (`Active/Passive HA Pair`)** | All physical room states (`physical_unit`), check-ins/stays (`reservation_stay_occupant`), `Kale Kilit` & MIFARE passes (`credential_media_pass`), `N`-Window Folios & ledger entries (`folio_window`, `folio_routing_rule`, `folio_ledger_entry`, `package_allowance_ledger`), Cashier shifts (`cashier_shift_session`), Night Audit (`night_audit_run_log`), all POS, Table Res & KDS tables (`pos_*`, `restaurant_table_reservation`, `buffet_*`, `bar_*`, `stewarding_*`), all `WMS` physical lots & receiving (`wms_*`), **all 5D Spa bookings, therapist/equipment/geothermal GiST locks & turnstile states (`spa_appointment_booking`, `spa_booking_*`, `geothermal_refill_slot_token`, `spa_cabin_resource`, `gender_zone_transition_log`)**, all HK, `CMMS`, Gate, Safe Box, Security, Infirmary, `PDKS` punch tables, and **Step 7 Local AI proposals, structural exports, resumable ingest configs, three-margin variance snapshots, quality CAPA cases & collaboration mentions (`ai_action_proposal`, `ai_recommendation`, `structural_export_audit_log`, `external_ingest_source_config`, `commercial_margin_variance_snapshot`, `quality_dof_capa_case`, `entity_collaboration_mention`)**. | Writes execute locally at `< 2 ms` with **zero internet dependency**. External `APP-05` spa appointment requests arriving on Cloud during a WAN drop queue as `PROVISIONAL_HOLD_REQUEST` until WAN restores. Changes stream asynchronously to the Cloud Replica via PostgreSQL Logical Replication (`WAL`) for executive BI (`EXEC-01A/02`) and off-site backup. |
| **`CLASS 2: CLOUD-AUTHORITATIVE` (`24 Tables`)** | **Cloud CRS & Governance Plane** | Channel Manager connections & mappings (`channel_manager_connection`, `channel_sku_mapping`), B2B Tour Operator tariffs, `EB` tiers, `SPO`s & allotments (`b2b_*`), `PMS-14-INB` inbound voucher queue, `MKT-01` campaign & `İYS` logs (`outbound_iys_message_dispatch_log`), **Step 7 versioned `MetricRegistry` (`metric_definition`, `metric_definition_version`)**, and multi-property templates (`EXEC-12`). *(Note: `metric_definition_version` intentionally omits a local `iam_staff_user` FK on `author_user_id` so Cloud HQ authoring never halts Class 2 Edge replication).* | Replicated down to the Facility Edge Server as read-only local caches every `5 seconds`. During a WAN drop, Edge reads the last cached B2B contract/rate & metric definitions locally. |
| **`CLASS 3: LEASE-PARTITIONED / SPLIT-MASTER` (`17 Tables`)** | **Disjoint Connected Lock-Off Tree Leases (`Edge 20% Lease vs. Cloud 80% Lease`)** | `reservation_master` (`pnr_code` namespaced `E-...` vs `C-...`), `unit_inventory_day_lock` (`partitioned by connected Lock-Off DAG root-tree owner physical_unit.wan_partition_lease_owner ∈ {'EDGE', 'CLOUD'}`), `rms_daily_rate_restriction_grid`, `pay_by_link_intent`, `golden_profile`, `ts_annual_usage_election`, `audit_trail_events` (`partitioned by origin_node + 16 shards`), `e_document_invoice` (`partitioned by 3-char series prefix: EFO/EPS on Edge vs. WEB on Cloud`). | During normal WAN connectivity, Cloud mutations proxy through the Edge primary lock table (`< 25 ms`). If WAN drops (`> 6s`), Edge allocates strictly from connected Lock-Off unit trees where `wan_partition_lease_owner = 'EDGE'` (`20%`) and Cloud allocates strictly from `'CLOUD'` trees (`80%`), guaranteeing **zero colliding composite parent/child room locks or invoice numbers**. |

---

### 1.2 Split-Horizon DNS Routing & `ACME DNS-01` Public TLS for the Guest & Owner SuperApp (`APP-01..08`)
A critical hospitality failure occurs when an in-house guest sitting by the thermal pool connected to **Resort Campus Wi-Fi** tries to view their folio (`APP-03`), freeze a lost child wristband (`APP-03`), or order Cabana food (`APP-06`) during an external ISP fiber cut.
* **Split-Horizon DNS Resolution & Automated `ACME DNS-01` Public TLS (`api.panoptesh.narven.com`):**
  1. **Public-CA TLS Certificate via `ACME DNS-01` (`Zero Self-Signed Cert Rejections`):** Because iOS Safari and Android Chrome PWAs strictly block Service Workers and API calls over self-signed certificates, Panoptesh automates Let's Encrypt **`ACME DNS-01` wildcard/host certificate renewal** and replicates the valid public-CA certificate/key pair for `api.panoptesh.narven.com` onto both Edge Node A and Edge Node B (`10.10.0.10:443`).
  2. **On Resort Campus Wi-Fi (`VLAN 30`):** Campus DNS (`and DHCP option pushed on Wi-Fi association`) resolves `api.panoptesh.narven.com` directly to the **Local Facility Edge Server DMZ Ingress (`10.10.0.10:443`)**. Even if external internet is completely severed, in-house guests on Resort Wi-Fi can check their live folio, freeze wristbands, summon their valet car (`OPS-03B`), and place QR orders (`APP-06`) at `< 5 ms` LAN speed.
  3. **On External Cellular `4G / 5G` or Home Broadband (`Short 30-Second Public DNS TTL`):** Public DNS resolves `api.panoptesh.narven.com` with `TTL = 30s` (preventing stale cellular IP caching when a guest switches onto Campus Wi-Fi) to the **Panoptesh Cloud Gateway**, which serves cached owner/guest views and routes live mutations over the persistent mTLS WireGuard tunnel to the Facility Edge Server.

---

## 2. Internal Domain Event Bus & Real-Time WebSocket Topology

### 2.1 Transactional Outbox $\rightarrow$ Internal Event Bus Catalog
All cross-departmental side effects are driven by a PostgreSQL `LISTEN/NOTIFY` + durable `internal_domain_events` table committed in the **exact same database transaction** as the triggering state change:

| Domain Event (`Committed in DB Tx`) | Producer Screen | Subscribed Idempotent Consumers (`Executed Within < 250 ms`) |
| :--- | :--- | :--- |
| **`StayCheckedInEvent`** | `PMS-03`, `APP-02`, `KSK-01` | 1. **`PMS-04`:** Encodes `Kale Kilit` card / MIFARE wristband (`ACTIVE` or `HELD_UNTIL_ROOM_READY`).<br>2. **`EXEC-06A (KBS)`:** Queues per-occupant `GIRIS_BILDIRIMI` XML.<br>3. **`EXEC-06A (5651)`:** Activates guest room Wi-Fi hotspot credentials.<br>4. **`TS-09`:** Records check-in utility sub-meter baseline index (`for Devremülk/Residence`).<br>5. **`GX-10`:** Schedules `T + 4h` Day-1 In-Stay Comfort Pulse. |
| **`UnitMarkedInspectedEvent`** | `OPS-02`, `OPS-01` | 1. **`PMS-01`:** Updates `hk_condition_status = INSPECTED`.<br>2. **`PMS-07` (`If Queue Room Waiting`):** Flips `credential_media_pass.scope_1_door_status = ACTIVE`, arms online turnstiles/wall-updaters with `kale_sector_write_back`, dispatches Bellboy (`OPS-03A` `AUTO_DISPATCHED_ROOM_READY`), and sends `"Your Room #204 is Ready!"` (`STRICT_TRANSACTIONAL`). |
| **`SharerOrStayCheckedOutEvent`** | `PMS-03-OUT`, `APP-08` | 1. **`PMS-04`:** Immediately revokes departing `stay_id`'s `Scope 1 (Door)` and `Scope 2 (POS)` permissions (`leaving any remaining sharers active`).<br>2. **`OPS-01` (`If Last Occupant`):** Transitions `fo_occupancy_status = VACANT`, `hk_condition_status = DIRTY` and spawns turnover cleaning task.<br>3. **`EXEC-06A (KBS)`:** Queues `CIKIS_BILDIRIMI` XML.<br>4. **`KSK-01` & `5651`:** Wipes in-room Smart TV session and revokes Wi-Fi login. |
| **`CMMSWorkOrderCompletedEvent`** | `OPS-05` | 1. **Occupancy-Preserving Interlock:** Checks `physical_unit.fo_occupancy_status`:<br>   • If `OCCUPIED` $\rightarrow$ sets `OCCUPIED + DIRTY` and spawns `15m POST_CMMS_TOUCHUP` task in `OPS-01`.<br>   • If `VACANT` $\rightarrow$ sets `VACANT + DIRTY` and spawns full turnover cleaning task in `OPS-01`. |
| **`LogoBankWireSyncedEvent`** | `FIN-01` (`2-Way Pull`) | 1. **`TS-04` (`If Contract in Days 1..14`):** Fires Mandatory Immediate Return Wire Alert.<br>2. **`TS-05` (`If Senet at Bank`):** Transitions note to `EARLY_WIRE_BANK_RECALL_URGENT` and alerts Finance.<br>3. **`FIN-05` (`If FX Agency Invoice`):** Computes pro-rata `10% / 20% / 0%` *Kur Farkı* `e-Fatura`.<br>4. **`PMS-02-DEP` / `TS-08B`:** Clears reservation deposit or HOA *Aidat* installment. |
| **`EmployeeExitedEvent`** | `HR-08` | 1. **`EXEC-07` & `FNB-01`:** Revokes web session & POS quick-PIN.<br>2. **`SEC-04`:** Revokes MIFARE badge on all online turnstiles and prompts Security to encode a `Kale Kilit` Floor Sequence-Bump Cancellation Card if the staff member held an offline master card. |

---

### 2.2 Real-Time WebSocket Channels & Reconnect Catch-Up Protocol
Every live operational screen subscribes to a scoped WebSocket room (`wss://edge-local.panoptesh.internal:9443/ws`) carrying a monotonic per-channel `ws_seq_id`:
* `ws:campus:{id}:tape-chart` (`PMS-01`, `PMS-07`): Pushes room occupancy/HK pill diffs and Lock-Off exclusions in `< 50 ms`.
* `ws:outlet:{id}:kds:{station}` (`FNB-02`, `FNB-05`, `SLS-02`): Pushes Course-Paced firing tickets, flashing crimson `ALLERGY_CLEAN_STATION` alerts, `86` portion countdowns, and `BEO` Redline diffs.
* `ws:spa:aile-banyolari` (`SPA-05`): Pushes 6-state suite countdowns, `T-10m` warnings, and 5D Geothermal Refill queue slots.
* `ws:security:emergency-muster` (`SEC-05`, `GX-02`): Synchronizes real-time `[SAFE / ACCOUNTED FOR]` taps across all assembly-point tablets.
* **Tablet Sleep/Wake Catch-Up:** When a tablet wakes from Wi-Fi sleep, it sends `{ "last_seen_ws_seq_id": 48190 }`; the Edge server replays all missed delta frames from its 10,000-event ring buffer (or triggers a clean state snapshot fetch if gap $> 10,000$).

---

## 3. Distributed Hardware & External API Failure-Recovery Sagas

### 3.1 Saga 1: `GMP-3 YN ÖKC / EFT-POS` Split-Brain Settlement Recovery (`PMS-06 / FNB-01`)
**Failure Scenario:** A guest taps their credit card on the physical `YN ÖKC / EFT-POS` terminal for `12,500 TRY`. The bank approves the charge, **and then the receipt paper jams or the LAN cable drops before Panoptesh receives the TCP/IP `GMP-3` completion packet**.
```mermaid
sequenceDiagram
    participant C as Cashier Screen (PMS-06 / FNB-01)
    participant E as Edge Hardware Agent (GMP-3)
    participant T as Physical YN ÖKC / EFT-POS Terminal
    C->>E: 1. Initiate Card Settlement (trx_attempt_uuid = "a81f...", 12,500 TRY)
    E->>T: 2. GMP-3 Sale Command (ExternalRef = "a81f...")
    Note over T: Guest taps card -> Bank Approves -> Paper Jam / LAN Drop!
    E--xC: 3. Socket Timeout after 45s -> Folio Lock set to "PENDING_TERMINAL_RECON"
    Note over C,E: [Charge Card] button is HARD-LOCKED so cashier cannot double-swipe!
    E->>T: 4. Automatic GMP-3 QueryLastTransaction(ExternalRef = "a81f...")
    alt Terminal Confirms Bank Approved (RRN + Fiscal Receipt # Returned)
        T-->>E: 5a. Status = APPROVED (RRN: 918273, OKC_No: 0042)
        E->>C: 6a. Commit Folio Credit + Print Duplicate Slip -> Unlock Folio (CLOSED)
    else Terminal Confirms Aborted / Never Reached Bank
        T-->>E: 5b. Status = NOT_FOUND / DECLINED
        E->>C: 6b. Mark Attempt Failed -> Safely Re-Enable [Retry Payment] Button
    end
```

---

### 3.2 Saga 2: `e-Fatura` Formalized at GİB (`ETTN` Locked), Rejected by `Logo REST API` (`FIN-01 / FIN-02`)
**Failure Scenario:** At checkout (`PMS-06`) or batch agency billing (`FIN-05`), the Special Integrator formalizes `EFO2026000001482` with GİB (`ETTN` locked), and then `Logo REST API` returns HTTP 400 (`"GL Account 600.01.099 is blocked or Cari Tax Office name invalid"`).
* **Compensating Recovery Rules:**
  1. **Zero GİB Rollback:** Because the invoice is already legally registered with GİB, Panoptesh **never** voids or re-issues the GİB invoice.
  2. **`DEAD_LETTER_REPAIR_QUEUE` (`EXEC-06A / FIN-01`):** The voucher enters `logo_sync_status = RETRY_QUEUED`.
  3. **1-Click Accounting Mapping Fix & Idempotent Replay:** The Chief Accountant opens `EXEC-06A`, corrects the GL account mapping or updates the `Cari` card via `POST /api/v1/Arps`, and clicks **`[Replay Voucher to Logo with Locked ETTN]`** (`sending the exact same panoptesh_ext_ref_uid and ALREADY_SENT_TO_GIB = true`).

---

### 3.3 Saga 3: `PMS-03` Family Check-In + Mid-Batch `Kale Kilit` Encoder Failure (`PMS-04`)
**Failure Scenario:** Reception checks in a family of 4 (`Room B-204`). Cards 1 and 2 encode cleanly on the USB `Kale Kilit` encoder; Card 3 fails (`defective MIFARE chip`).
* **Compensating Recovery Rules:**
  1. The database check-in (`IN_HOUSE`) and `KBS` arrival outbox **are NOT rolled back** (Cards 1 and 2 are already in the father's and mother's hands).
  2. `PMS-04` marks only Occupant 3's defective credential `REVOKED_DEFECTIVE_CHIP`, preserves the room's `kale_key_seq_counter` (`using Kale's "Duplicate/Join Guest Card" command rather than "New Guest Override" so Cards 1 and 2 are not invalidated at the door lock!`), and encodes a fresh card for Occupant 3 in 1 click.

---

### 3.4 Saga 4: `TS-04 / TS-05` Day-14 Postmarked *Cayma* Notice Arriving on Day 16 (`CAYMA_AFTER_UNLOCK`)
**Failure Scenario:** A *Devremülk* contract matures at `00:00:01` on Day 15 (`ACTIVE_MATURED`), the buyer pays the down payment and signs 24 *Nama Yazılı Senet* notes on Day 15, and on Day 16 a Notary Withdrawal Notice (*Noter Cayma İhtarnamesi*) arrives postmarked on **Day 14**.
* **Automated 5-Step Reversal Saga in `TS-04`:**
  1. **Verify Timely Dispatch:** Compliance Officer uploads the notary scan and enters `notary_dispatch_date <= cooling_off_ends_at`.
  2. **Transition Contract:** Sets `timeshare_deed_contract.contract_status = CAYMA_AFTER_UNLOCK_REVERSED`.
  3. **Void & Recall All *Senet* Notes (`TS-05`):** Transitions all 24 notes in `promissory_senet_note` to `RETURNED_TO_BUYER` (and fires an immediate Bank Recall if any note was already placed in `DEPOSITED_FOR_COLLECTION`).
  4. **Claw Back Sales Commissions (`TS-14`):** Reverses any matured commission lines in `ts_qa_and_commission_ledger` (`CLAWED_BACK_ON_CAYMA`).
  5. **Statutory 14-Day Refund & Inventory Restore:** Queues a priority refund voucher (`FIN-12 / Logo REST API`) for the Day-15 down payment and releases the `Unit × Period × Share` cell in `TS-01` back to `AVAILABLE`.

---

## 4. Shared Terminal Fast-Switching, Scoped RBAC & Cryptographic Key Hierarchy

### 4.1 `< 200ms` Shared Shift-Terminal Context Switching vs. Supervisor PIN Elevation
1. **Device-Bound Terminal Session + Fast Staff Switch (`PMS-03, FNB-01, SPA-01`):**
   * Shared touch terminals authenticate to the Facility Edge Server using a **Hardware Device mTLS Certificate (`device_id = POS_POOL_BAR_01`)**, keeping the WebSocket and `GMP-3 YN ÖKC` connection permanently warm.
   * When Waiter A finishes ringing an order and Waiter B taps their **Staff MIFARE `DESFire` Badge** (or enters their 4-digit quick PIN), the UI swaps the active `actor_user_id` JWT context in `< 200 ms` without reloading the web page or dropping the WebSocket.
2. **Single-Action Supervisor Elevation (`Engine 7 — SUPERVISOR_PIN_OVERRIDE`):**
   * When a receptionist or waiter hits a policy-toggled gate (`e.g., Post-Fire Void in FNB-01 or Complimentary Room Upgrade in PMS-01`), the modal prompts for a **Supervisor Badge Tap / Override PIN + Mandatory Reason Code**.
   * The Edge Server verifies that the supervisor's `supervisor_override_cap >= financial_impact_try`, signs **only that single atomic database mutation** with `supervisor_authorizer = supervisor_user_id` in `audit_trail_events`, and immediately returns the screen to the frontline staff member's session.

---

### 4.2 Three-Tier Cryptographic Key Hierarchy (`Zero Plaintext Secrets on Disk`)
To protect cardholder data, `KVKK` personal data, and MIFARE cashless wallets on the Local Facility Edge Server:
1. **Tier 1 — Self-Hosted Isolated PCI-DSS Vault Keys (`panoptesh-pci-vault`):**
   * Runs in an isolated network namespace accessible only via internal mTLS from `PMS-11` (OTA `VCC` ingest) and `PMS-06` (card settlement).
   * Encrypts `VCC` PANs using envelope encryption (`Master KEK held in Cloud KMS / local TPM 2.0 + per-card DEK`). Core Panoptesh PostgreSQL tables store **only** `tok_vcc_...` tokens.
2. **Tier 2 — Per-Subject `KVKK` Crypto-Shredding Keys (`subject_encryption_keys`):**
   * Every `golden_profile` receives a unique 256-bit `DEK` encrypted under the Tenant Master Key.
   * All PII snapshots inside `audit_trail_events.encrypted_pii_payload` are encrypted with that subject's `DEK`. Deleting `encrypted_dek` upon a `KVKK Art. 7` erasure request renders historical audit PII permanently unreadable across all backups while preserving `event_sha256` hash-chain verification.
3. **Tier 3 — Diversified MIFARE `DESFire EV3` & `Kale Kilit` Sector Keys (`edge-hardware-agent`):**
   * Rather than writing a single static master key onto guest wristbands (`which would allow cloning one wristband to forge cashless balances`), `edge-hardware-agent` uses **NXP AN10922 AES-128 Key Diversification**:
     $$K_{\text{card}} = \text{AES-CMAC}(K_{\text{master}}, \ \text{UID}_{\text{7-byte}} \parallel \text{ApplicationID} \parallel \text{CampusCode})$$
   * The master key $K_{\text{master}}$ resides strictly inside the reader's Secure Access Module (`SAM AV3`) / Edge TPM 2.0, and all Pre-Paid Wristband Wallet balances are authorized atomically against the Edge PostgreSQL database (`credential_media_pass.prepaid_wallet_bal_try`).

---

### 4.3 AI Copilot, Local Layer 2 & Frontier Plane Security Architecture
To guarantee zero PII leakage, deterministic authorization scoping, and tamper-proof proposal lifecycles across the Dual-Plane Intelligence architecture:

1. **Three-Role Database Security Split (`Zero Superuser / Zero app_user Sharing`):**
   * **`ai_view_definer` (`NOLOGIN`, `NOBYPASSRLS`):** Dedicated non-superuser view owner role that creates and owns all 31 `ai_ro_*` views with `WITH (security_barrier = true)`. Every view embeds fail-closed session predicates (`WHERE t.tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid AND (t.seller_vkn_id IS NULL OR t.seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]))`), while base operational tables enforce `ALTER TABLE ... FORCE ROW LEVEL SECURITY`.
   * **`ai_copilot_ro` (`NOLOGIN` / Pool-Bound Read-Only Role on `pg-ro-copilot` Read-Replica):** Granted `SELECT` strictly on `ai_ro_*` security-barrier views. Holds `REVOKE ALL ON ALL TABLES IN SCHEMA public`, with `statement_timeout = '3000ms'`, `lock_timeout = '500ms'`, and `idle_in_transaction_session_timeout = '5000ms'`. Zero access to underlying operational, ledger, or PII tables.
   * **`ai_stage_writer` (Narrow Role on Primary PostgreSQL 16):** Granted execution permission solely on the `SECURITY DEFINER` stored procedure `stage_ai_action_proposal(...)` (`INSERT` into `ai_action_proposal` only after strict schema validation and parameter allowlist checks). Holds zero `SELECT`, `UPDATE`, or `DELETE` permissions on all 152 other tables. All pre-proposal read validations run on `replicaPrisma` (`ai_copilot_ro`), and final execution is confirmed via human approval through standard domain tRPC transactions.

2. **Cryptographic Spotlighting & Prompt Injection Taint Gate (`Taint-Isolated Proposals`):**
   * **Per-Turn Cryptographic Nonce Wrapping:** Database free-text columns (`guest_concierge_request.description_text`, OTA guest remarks, inbound WhatsApp/PBX logs) are HTML/XML-escaped and wrapped in per-invocation random tags: `<inert_data_${turnNonce}>...</inert_data_${turnNonce}>`.
   * **Prompt Injection Taint Gate:** If an AI Copilot turn inspects any external or untrusted free-text column, the runtime sets `taintedByUntrustedFreeText = true`. For the remainder of that interaction turn, all 14 `PROPOSAL` tools (`fd_propose_unit_swap`, `hk_propose_maid_zone_rebalance`, `spa_propose_offpeak_promo_slot_release`, `ts_propose_owner_week_exchange_option`, etc.) are hard-disabled (`read-then-propose taint isolation`). Action proposals can only be staged from untainted structured queries or explicit direct staff commands.

3. **Local AI Layer 2 Embedding Isolation & Frontier Cohort Anonymity:**
   * **Strict On-Premise NLP (`Vec2Text Inversion Defense`):** Model `M20` (Turkish work order and guest ticket clustering via HDBSCAN embeddings) executes 100% locally on `Edge Node C`. Dense vector embeddings never cross the campus boundary, preventing Vec2Text inversion attacks from reconstructing guest PII or maintenance remarks.
   * **Cohort Benchmark $k$-Anonymity ($k \ge 5$) & $(p, q)$ Dominance Rule:** Frontier benchmark statistics suppress cohort comparisons whenever fewer than 5 distinct peer installations exist in the cohort ($k < 5$) or when any single peer contributes $> 35\%$ of total cohort observations, returning `{ value: null, emptyReason: 'metric.empty.cohort_below_k5_threshold' }`.
   * **Domain-Separated, Epoch-Rotated HMAC Keys:** Exported structural entity identifiers use $\text{HMAC-SHA256}(K_{\text{tenant\_epoch}} \parallel \text{entityType}, \text{record\_id})$ with per-entityType domain separation and weekly/monthly epoch key rotation, preventing cross-domain linking and longitudinal tracking outside the property.

4. **Class 2 Replication Integrity:**
   * Table `1.17` (`metric_definition_version`) intentionally omits a local foreign key reference on `author_user_id` to `iam_staff_user`, ensuring that global chain metric updates authored by Cloud HQ administrators replicate seamlessly down to local Edge campus databases without foreign key constraint violations (`SQLSTATE 23503`).
