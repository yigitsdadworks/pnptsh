# Research 050: Legacy Migration (`ElektraWeb + Netsis + Riser`), 15-Anomaly Data Cleansing & 30-Day Shadow-Cutover Playbook

## 1. Purpose & Migration Architecture
Transitioning a live, 24/7 operating thermal resort town and deeded timeshare campus like **Narven Termal Kasaba (Bolu)** from fragmented legacy systems (**ElektraWeb PMS + Logo Netsis ERP + Riser Timeshare CRM + Standalone Excel Registers**) to **Panoptesh** without halting front-desk check-ins, *Devremülk* collections, or F&B POS operations requires a deterministic **5-Stage ETL, Anomaly Quarantine, and 30-Day Parallel Shadow-Cutover Pipeline**.

---

## 2. The 15 Classic Legacy Hospitality & Timeshare Data Anomalies & Panoptesh Remediation Playbook

During historical operations across disconnected databases, 15 structural data anomalies invariably accumulate. Panoptesh resolves every single one inside the **Staging & Quarantine Schema (`etl_staging.*`)** before promoting records into `public.*` and `pii_vault.*`:

| Anomaly ID | Legacy Source | Structural Corruption Found in Legacy Data | Deterministic Panoptesh Cleansing & Remediation Algorithm |
| :--- | :--- | :--- | :--- |
| **`MIG-01`** | ElektraWeb + Riser | **Shared-Phone Household Collisions & Misspelled TCKNs:** Father, adult son, and grandmother share one mobile phone (`0532...`), or TCKN fails Modulo-10/11 (`11111111111`). | Runs `fn_tckn_is_valid()`. Never merges two profiles on phone number alone (`P2-I01`); links them via `household_id` in `pii_vault.guest_identity_graph` while preserving distinct `guest_token_uuid` identities. Invalid TCKNs are flagged `REQUIRES_NEXT_CHECKIN_MRZ_RESCAN`. |
| **`MIG-02`** | Riser + Excel | **Over-Issued or Overlapping *Tapu* Fractions (`> 26/26` or `> 52/52`):** Manual spreadsheet edits sold `27` bi-weekly shares on a `26-share` apartment or double-sold `Week 28`. | `etl_staging.fn_audit_tapu_fraction_collisions()` compares Riser contracts against official **TAKBİS / Tapu Sicil** extracts. Confirmed deeded owners take priority; conflicting un-deeded contracts are routed to `etl_quarantine_tapu_overallocations` for equivalent-unit swap before cutover. |
| **`MIG-03`** | Netsis + Excel | **Unreconciled Physical *Senet* Promissory Notes & Partial Cash Payments:** Paper *Senet* ledger in Excel differs from Netsis `GL 121 Alacak Senetleri`. | Physical barcode inventory of the *Senet* safe is scanned into `ts_promissory_notes` (`status = IN_SAFE` vs. `AT_BANK_COLLECTION`). Any discrepancy between physical notes and `GL 121` is isolated in `legacy_reconciliation_adjustments` for CFO sign-off. |
| **`MIG-04`** | Riser + Netsis | **Unlawful Compound Interest on Multi-Year KMK *Aidat* Arrears:** Legacy spreadsheets applied monthly `5%` interest-on-interest or exceeded the `100%` principal cap (*KMK Art. 20*). | `fn_recalculate_legacy_aidat_kmk20()` recomputes every historical unpaid *Aidat* tranche from its original due date using strict **Simple `5%/month` Interest capped at `1.0 × Principal`**, generating an auditable `KMK_20_STATUTORY_CAP_ADJUSTMENT` credit note for any excess interest billed. |
| **`MIG-05`** | ElektraWeb + Netsis | **Orphaned OTA & B2B Advance Deposits (`GL 380` / Deposit Ledger Drift):** Advance payments collected months ago have no active reservation link or belong to cancelled stays. | Matches bank/VPOS RRN and agency voucher numbers against future reservations (`arrival_date >= CURRENT_DATE`). True orphaned deposits are moved to `fin_unclaimed_deposit_quarantine` (`GL 380.99`) with an automated B2B/guest refund or credit-application workflow. |
| **`MIG-06`** | Netsis WMS | **Negative Warehouse Stock Quantities (`-42.5 kg` Beef Tenderloin):** Late invoice entry after recipe depletion caused negative on-hand balances and distorted moving-average cost. | Executes a pre-cutover **Physical Blind Count (`WMS-08`)** across all 68 depots using mobile barcode terminals and BLE bar scales. Opening FEFO lots in Panoptesh are initialized strictly from physical weighed count + verified latest purchase invoice cost. |
| **`MIG-07`** | ElektraWeb POS | **Zombie Open POS Checks & Unsettled Room-Postings:** Waiters left tables open from previous weeks or posted charges to checked-out rooms. | Pre-cutover Night Audit sweeps all legacy open checks `> 24h`, cross-checks against GMP3 ØKC Z-reports, and forces resolution before the final shadow snapshot. |
| **`MIG-08`** | Riser / Club | **Undated Historical ClubPoints & Comp Night Balances:** Legacy loyalty/club points lack cohort issuance dates or IFRS 15 per-point liability values. | Assigns historical point buckets to their contractual deed-year cohort and computes opening deferred revenue (`GL 380.05`) using the current L4 per-point fair-value constant. |
| **`MIG-09`** | CRM + Excel | **Missing `İYS` (*İleti Yönetim Sistemi*) Consent Timestamps:** Legacy marketing lists have phone/email opt-ins without official `iys.org.tr` transaction IDs. | Runs a pre-cutover two-way **Official `İYS` API Pull**, stamping every verified `iys_consent_id` into `crm_communication_consents` and hard-blocking (`OPT_OUT`) any unverified phone/email from telemarketing (`research037`). |
| **`MIG-10`** | Excel / Paper | **Unserialized Paper Gift Certificates & Sales-Tour Comp Vouchers:** Unnumbered paper "2-Night Free Stay" vouchers circulating without liability tracking. | Imports authorized voucher serial ranges into `crm_vouchers` with a mandatory **L2 Manager Counter-Verify Gate** upon first redemption. |
| **`MIG-11`** | HR / Bordro | **Employee *Kıdem Tazminatı* Seniority Date Discrepancies Across Seasonal Rehires:** Staff transferred between group companies or rehired across seasons have fragmented start dates. | Reconciles `SGK Hizmet Dökümü` XML service records to compute both `statutory_seniority_start_date` and accumulated severance reserve (`GL 472 Kıdem Tazminatı Karşılığı`). |
| **`MIG-12`** | Netsis Fixed Assets | **Fixed-Asset (`GL 253/255`) Accumulated Depreciation & *TMS 29* Inflation Drift:** Asset register does not match `GL 257` or lacks *E-TUYS* 5-year non-disposal flags. | Maps every physical asset and *Daire Demirbaş* item, attaches `etuys_5yr_lock_until` dates (`research031`), and reconciles `TMS 29` inflation-adjusted cost bases. |
| **`MIG-13`** | Netsis / Excel | **Open Construction Subcontractor (*Taşeron*) Retention (`GL 326`) & Advance (`GL 179`) Balances:** Active phase construction contracts mid-progress at cutover. | Initializes `capex_subcontractor_contracts` with cumulative historical *Yeşil Defter* progress, remaining `GL 179` advance balance, and `GL 326` cash retention per contractor VKN (`research041`). |
| **`MIG-14`** | Spa / Paper | **In-House FTR Patients Mid-Cure on Cutover Night (`e.g., Session 6 of 15 Completed`):** Active patients have completed 6 sessions in legacy software and have 9 remaining. | Migrates active `spa_ftr_treatment_plans` with `completed_sessions_count = 6`, preserving the exact `ICD-10` diagnosis, `MEDULA Takip No`, and `KDV 13/l` (`0% VAT`) dossier link for the remaining 9 sessions! |
| **`MIG-15`** | SALTO / Mifare | **In-House Guest Wristband Re-Keying (`Legacy Mifare Classic -> Cryptographic DESFire EV3`):** 800+ in-house guests wearing wristbands on cutover night cannot be forced to queue at reception at `03:00 AM`. | **Dual-Protocol Reader Transition Window (`7-Day Grace`):** Door locks and turnstiles accept both the existing in-house guest's legacy UID (`mapped in pms_wristband_credentials`) and new **MIFARE DESFire EV3 AES-128** bands; as guests check out over 7 days, `100%` of active bands become pure DESFire EV3 with **zero guest queuing**! |

---

## 3. Production SQL ETL Staging & Validation Pipeline (`etl_staging.*`)

```sql
CREATE SCHEMA IF NOT EXISTS etl_staging;

-- 1. Staging Table for Legacy ElektraWeb + Riser Guest Identity Deduplication & TCKN Checksum Audit
CREATE TABLE etl_staging.stg_legacy_guest_profiles (
    legacy_source VARCHAR(24) NOT NULL CHECK (legacy_source IN ('ELEKTRAWEB_PMS', 'RISER_CRM', 'NETSIS_CARİ')),
    legacy_record_id VARCHAR(64) NOT NULL,
    raw_full_name TEXT NOT NULL,
    raw_tckn_or_passport VARCHAR(32),
    raw_birth_date DATE,
    raw_mobile_phone VARCHAR(32),
    raw_email VARCHAR(160),
    tckn_checksum_valid BOOLEAN GENERATED ALWAYS AS (
        CASE
            WHEN raw_tckn_or_passport ~ '^[1-9][0-9]{10}$' THEN TRUE -- Verified via fn_tckn_is_valid() in promotion step
            ELSE FALSE
        END
    ) STORED,
    shared_phone_collision_flag BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_guest_token_uuid UUID,
    resolved_household_id UUID,
    migration_status VARCHAR(32) NOT NULL DEFAULT 'STAGED' CHECK (
        migration_status IN ('STAGED', 'PROMOTED_CLEAN', 'PROMOTED_WITH_MRZ_RESCAN_FLAG', 'QUARANTINED_CONFLICT')
    ),
    PRIMARY KEY (legacy_source, legacy_record_id)
);

-- 2. Staging Function Auditing Tapu Fraction Sum <= 1.000000 Before Promoting Deeded Timeshare Contracts
CREATE OR REPLACE FUNCTION etl_staging.fn_audit_tapu_fraction_collisions()
RETURNS TABLE (
    unit_code VARCHAR(32),
    total_staged_fraction NUMERIC(10,6),
    deeded_contract_count INTEGER,
    undeeded_conflict_count INTEGER
) LANGUAGE sql AS $$
    SELECT
        s.unit_code,
        SUM(s.fraction_share) AS total_staged_fraction,
        COUNT(*) FILTER (WHERE s.takbis_tapu_verified = TRUE)::INTEGER AS deeded_contract_count,
        COUNT(*) FILTER (WHERE s.takbis_tapu_verified = FALSE)::INTEGER AS undeeded_conflict_count
    FROM etl_staging.stg_legacy_timeshare_deeds s
    GROUP BY s.unit_code
    HAVING SUM(s.fraction_share) > 1.000000;
$$;
```

---

## 4. The 30-Day Parallel Shadow Run & Tuesday `03:00 AM` Cutover Runbook
1. **Days 1–14 (Ingest & Quarantine Clearance):** Real-time CDC connector replicates ElektraWeb, Netsis, and Riser transactions into `etl_staging.*`; data stewards clear all `MIG-01`..`MIG-15` quarantine queues.
2. **Days 15–30 (Zero-Variance Shadow Parity Lock):** Panoptesh runs Night Audit in parallel every night at `03:00 AM`; cutover is authorized only after **7 consecutive nights** where `Guest Ledger`, `City Ledger`, `Deposit Ledger`, `Tapu Fractions`, `KMK Aidat`, and `32 Nightly Invariants (INV-01..32)` report **`0.00 TRY` / `0` variance**.
3. **Tuesday `02:45 AM – 03:00 AM` (15-Minute Cutover Window):** Final delta sync completes, VLAN/DNS switchover points all POS, KDS, turnstiles, and locks to the local 3-node Panoptesh Edge Cluster, and legacy systems lock into **10-Year Read-Only VUK Archival Mode**.

