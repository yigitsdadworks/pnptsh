# Architectural Red Team Report: Narven Termal Kasaba PMS & Operations Platform

**CONFIDENTIAL // ARCHITECTURAL CRITIQUE & BLUEPRINTS**

This document provides a rigorous stress-test of the proposed next-gen Hotel + Timeshare PMS platform for Narven Termal Kasaba. Building a unified engine that handles real-time property management, government integrations, facility operations, and multi-tenant timeshare accounting carries extreme systemic risk. Below is a detailed breakdown of architectural traps, false assumptions, and the required engineering blueprints to prevent catastrophic failure.

---

## 1. Dynamic Calculation Engine & L4 Constant Panel

**The Trap: The "Turing-Complete" Billing Disaster**
Allowing high-level admins (L4) to dynamically define formulas for taxes, interest rates, currency margins, and aidat (maintenance fees) introduces critical vulnerabilities.
*   **Injection & DoS:** If the UI accepts raw code snippets (e.g., JS/SQL) to be evaluated, you risk Remote Code Execution (RCE) or arbitrary CPU-locking loops (e.g., evaluating a recursive formula on 5 million rows).
*   **Cycle & Divide-by-Zero Bombs:** An L4 user might configure `Tax_A = Base * Tax_B` and `Tax_B = Tax_A * 0.1`. Or `Aidat = Total_Cost / Occupancy`, where Occupancy happens to be 0 for a specific bloc. This will crash the Night Audit batch processor.
*   **The Immutability Violation (Historical Drift):** If an L4 changes the VAT constant from 8% to 10%, or alters the Aidat formula, doing dynamic `SELECT price * vat` on past records will retroactively alter historical revenue. This destroys accounting coherence and triggers immediate GİB (Revenue Administration) penalties.

**Architectural Blueprints:**
*   **Restricted AST Engine:** Do NOT use `eval()`. Implement a strictly sandboxed, deterministic math parser (e.g., an Abstract Syntax Tree based on `Math.js` or a Pratt parser) that supports only safe operators (+, -, *, /) and a predefined dictionary of variables.
*   **DAG Cycle Detection & Validation:** Before a formula can be saved, it must be parsed into a Directed Acyclic Graph (DAG). If a cyclic dependency is detected, the transaction must rollback and reject the save. Enforce strict timeout limits (e.g., 5ms) per evaluation.
*   **Temporal Snapshotting (Mandatory):** Formulas calculate *proposals*, not facts. When a folio line is generated or a Night Audit executes, the engine must calculate the value and **hard-write the absolute integer value** (e.g., `calculated_tax_cents: 800`) to the `folio_lines` table. Historical data must *never* be recalculated on read.
*   **Effective Dates for Constants:** Constants (taxes, margins) must be temporal (`valid_from`, `valid_to`). An L4 cannot "edit" the 8% VAT record; they can only set its `valid_to` to yesterday and insert a new 10% VAT record starting today.

---

## 2. Universal Soft Delete & Reversion Engine

**The Trap: Relational Integrity Collapse**
Soft deletes (`deleted_at TIMESTAMP`) look easy in ORMs but destroy relational databases at scale if not handled structurally.
*   **Unique Constraint Collisions:** If `tc_kimlik: 12345` is soft-deleted, and that same user attempts to re-register or is re-entered by staff, the standard `UNIQUE(tc_kimlik)` constraint will fail.
*   **The Cascade Restore Nightmare:** A user soft-deletes a Reservation, cascading to 50 folio lines and 10 payments. Three days later, they hit "Restore." However, 5 of those folio lines were independently soft-deleted by a manager *before* the reservation itself was deleted. A naive cascade-restore will blindly resurrect those 5 lines, introducing fraudulent charges back to the folio.
*   **Foreign Key Blindness:** Standard PostgreSQL foreign keys ignore soft-deletes. An active payment can easily be attached to a soft-deleted folio if queries aren't perfectly written, leading to orphaned transactions.

**Architectural Blueprints:**
*   **Partial Unique Indexes:** Every unique constraint must be explicitly scoped. Example: `CREATE UNIQUE INDEX uniq_tc_kimlik ON users (tc_kimlik) WHERE deleted_at IS NULL;`
*   **Transaction ID Tagging for Cascades:** Introduce a `deleted_by_tx_id` UUID column. When a parent is soft-deleted, generate a UUID. Assign this UUID to the parent and all cascaded children. To restore, only restore children matching that exact `deleted_by_tx_id`. This prevents resurrecting previously, independently deleted children.
*   **Row-Level Security (RLS) Filtering:** Instead of relying on developers to remember `WHERE deleted_at IS NULL` on every query, use PostgreSQL RLS or a global ORM scope to make soft-deleted rows structurally invisible to the application role unless explicitly requested via an admin bypass role.
*   **Cold Storage Archiving:** Soft deletes cause index bloat. Implement an async chron job to move records soft-deleted for > 90 days into separate archive tables or cold storage.

---

## 3. 4-Tiered Admin & Department-Based Screen RBAC

**The Trap: Cosmetic Security and IDOR**
Screen-based RBAC often only hides UI elements. If the frontend hides the "View Folio" button for Housekeeping, but the API endpoint `GET /api/v1/folios/123` does not strictly enforce data ownership, you have a massive Insecure Direct Object Reference (IDOR) vulnerability.
*   **Cross-Department Leakage:** Thermal Spa receptionists scraping timeshare VIP notes, or housekeeping viewing corporate billing contracts (KVKK / GDPR disaster).
*   **Privilege Escalation:** An L2 (Department Chief) exploiting an API endpoint to elevate their own role to L3, or L3 circumventing approval chains.

**Architectural Blueprints:**
*   **Attribute-Based Access Control (ABAC):** Move beyond simple roles. Policies must evaluate context at the API layer. Example: `Allow ACTION:Read ON RESOURCE:Folio WHERE Context.User.Department == Folio.Department OR Context.User.Role == L4`.
*   **Mandatory API Gateway Policy Enforcement:** Security cannot be an afterthought in controller logic. Use strict middleware/decorators that block execution unless a specific permission claim is validated against the requested resource ID.
*   **Separation of Duties (Maker-Checker):** Critical operations (changing Timeshare Tapu owners, applying >15% discounts, overriding aidat) require Two-Phase Commits. An L2 initiates the transaction (State: `PENDING_APPROVAL`). An L3 must explicitly approve it. One person cannot execute both steps.
*   **WORM Audit Logging:** Every API request that alters state or accesses PII must be logged to a Write-Once-Read-Many (WORM) datastore (e.g., Elasticsearch, AWS QLDB) capturing: `[Timestamp, Actor_UUID, Action, Resource_UUID, Diff_Before, Diff_After, IP]`.

---

## 4. Total Operational & BI Platform Scope

**The Trap: The "God Monolith"**
Expanding a core PMS to handle ISO certifications, elevator green tags, and medical equipment calibrations in a single tightly-coupled relational schema is a recipe for system gridlock. A heavy BI query analyzing 5 years of pool chemical testing could lock a core table, bringing front-desk check-ins to a halt.

**Architectural Blueprints:**
*   **Modular Bounded Contexts:** Keep the code in a monorepo if desired, but strictly isolate database schemas. The `PMS` schema must not have direct foreign keys to the `FacilityManagement` schema. They must communicate via internal asynchronous events (e.g., `RoomCheckedOut` event triggers a `ScheduleDeepCleaning` action).
*   **CQRS & Read Replicas for BI:** The primary PostgreSQL cluster must be strictly for OLTP (writes and point-reads). ALL operational dashboards, cross-department BI tools, and historical aggregations MUST run against an asynchronous Read-Replica, or better, be materialized into a dedicated Data Warehouse (ClickHouse, BigQuery).
*   **Event Sourcing for Status Flows:** For critical state changes (e.g., Room Status: Dirty -> Cleaning -> Clean -> Inspected), emit immutable events. This provides a perfect historical trail for BI to calculate operational efficiency without querying the hot tables.

---

## 5. Turkish Legal & Operational Realities

**The Trap: Ignoring Local friction**
Western PMS architectural assumptions will fail spectacularly in Turkey's regulatory environment.
*   **GİB E-Fatura Immutability:** Retroactively editing a closed folio because a receptionist made a typo is illegal. GİB will audit and issue massive fines.
*   **KBS (Identity Reporting) Outages:** Government APIs for Police/Gendarmerie reporting go offline frequently. If check-in transactions require a synchronous success response from KBS, the lobby will experience hours-long queues on a Friday night.
*   **Devremülk (Timeshare) Laws:** Kat Mülkiyeti Kanunu (KMK) vs Consumer Law creates conflict. Consumers have a strict 14-day right of withdrawal. Aidat increases are legally capped by official TÜFE/ÜFE indexes.

**Architectural Blueprints:**
*   **Append-Only Ledger for Billing:** Once a folio achieves `STATUS_CLOSED`, the database row must be cryptographically locked in the application layer. Mistakes require an explicit "İade Faturası" (Return Invoice) workflow, which generates new, offsetting rows to correct the balance while preserving the original error for audit.
*   **Asynchronous KBS Queues:** Check-in is a local database transaction. KBS payload generation is pushed to an async queue (RabbitMQ/Kafka). If KBS is down, the queue implements exponential backoff. Build an "Exception Dashboard" that flags guests who checked in but haven't synced to KBS yet, allowing batch manual submission before the midnight legal deadline.
*   **Regulatory Guardrails Engine:** The L4 constant panel cannot be purely arbitrary. It must have hard-coded caps that automatically fetch monthly TÜFE/ÜFE from TCMB (Central Bank) APIs. If an L4 attempts to input an aidat increase percentage that exceeds the legal TÜFE cap, the system must hard-reject the input to protect the company from class-action lawsuits.
