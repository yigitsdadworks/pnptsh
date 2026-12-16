# Panoptes Resort OS — Production Deployment, Neon Cloud Migration & Runtime Runbook

## 1. Neon Cloud PostgreSQL Forward-Only Migration Runbook (`O-P2-8`, `V-01`)

Before promoting a new release to Vercel or starting the long-running worker, verify schema parity against the target PostgreSQL database (currently **57 registered steps**: frozen static base `001–004` under `packages/db/sql/base/*.sql` + numbered forward-only SQL `002..054`, including `public.folio_tender_gl_account`, `public.hardware_device_registry`, immutable `public.night_audit_run_log`, strict D8 tender GL prefixes, and the least-privilege `hw_daemon` role). All future schema changes MUST be authored strictly as new numbered forward-only SQL migrations (`055+`); steps `001–004` are immutable static snapshots verified by `CUTOVER-09`.

The migration runner (`scripts/migrate-prod-db.mjs`) acquires a PostgreSQL session advisory lock (`pg_advisory_lock(hashtext('panoptesh_schema_migrations_lock'))`, released in `finally`) and sets `SET LOCAL lock_timeout = '15s'` and `SET LOCAL statement_timeout = '120s'` inside the migration transaction so concurrent CI/Vercel deploys serialize cleanly and fail fast on lock contention.

```bash
# 1. Pre-flight check (read-only; exits 0 iff all 53 steps, SHA-256 checksums, and critical tables/columns match)
DATABASE_URL="<neon-postgres-connection-string>" node scripts/migrate-prod-db.mjs --check-only

# 2. Apply pending forward-only migrations inside a single atomic transaction
#    (fails closed with MIGRATION_CHECKSUM_MISMATCH if any applied migration was modified)
DATABASE_URL="<neon-postgres-connection-string>" node scripts/migrate-prod-db.mjs --prod-only

# 3. Post-migration verification (must exit 0)
DATABASE_URL="<neon-postgres-connection-string>" node scripts/migrate-prod-db.mjs --check-only
```

If an application deployment connects to a lagging database (for example, Neon Cloud DB at step 34 missing `public.folio_tender_gl_account`), both:
- `GET /api/health` / `GET /api/healthz` return HTTP `503` with `status: "DEGRADED"` and `errorCode: "SCHEMA_MIGRATION_REQUIRED"`, and
- The Enterprise Web Portal displays a `SCHEMA_MIGRATION_REQUIRED (appliedStep=..., requiredStep=49 — run: node scripts/migrate-prod-db.mjs)` banner.

---

## 2. Production Runtime Architecture (`O-P1-12`)

Vercel serverless functions (`vercel.json`, `api/index.mjs`) enforce a 30-second execution cap (`maxDuration: 30`) and cannot hold long-lived background loops or unbounded Night Audit transactions. Production therefore uses a **two-tier topology**:

1. **Web SSR & Interactive API Plane (`vercel.json` / `api/index.mjs`)**:
   - Serves the unified Enterprise ERP (`/`), Touch POS & KDS (`/pos`, `/kds`), Staff Mobile PWA (`/hk`, `/valet`, `/maintenance`), and Guest/Owner SuperApp (`/guest`, `/owner-portal`).
   - Stateless; all session tokens, revocations, and operational state live in PostgreSQL.
2. **Dedicated Long-Running Background Worker (`scripts/run-background-worker.mjs`)**:
   - Deployed on an on-premise resort server (systemd / PM2) or container runtime (Fly.io / Railway / Kubernetes).
   - Executes statutory outbox dispatch (`LOGO_REST`, `GIB_EFATURA`, `KBS`) at `<= 60s` polling intervals (default `30000ms`, enforced max `60000ms`) using PostgreSQL row-level leases (`locked_by`, `locked_at`) with zero ephemeral in-memory state.
   - Executes service-ticket SLA escalations and Night Audit rollovers without Vercel's 30s timeout.

```bash
# Continuous worker daemon (default 30s poll interval)
DATABASE_URL="<postgres-url>" PANOPTESH_WORKER_POLL_INTERVAL_MS=30000 node scripts/run-background-worker.mjs

# Explicit Night Audit rollover for a tenant (unbounded execution time)
DATABASE_URL="<postgres-url>" node scripts/run-background-worker.mjs --once --run-night-audit --tenant-id="<tenant-uuid>"
```

---

## 3. Sister-App Public URL Configuration (`N-P2-4`)

Configure sister-app launcher targets via environment variables (zero `127.0.0.1:410x` loopback URLs):

- `PANOPTESH_POS_PUBLIC_URL` — Public base URL for POS/KDS (default fallback: `/pos`, KDS: `/kds`)
- `PANOPTESH_STAFF_PWA_PUBLIC_URL` — Public base URL for Staff Mobile PWA (default fallback: `/hk`)
- `PANOPTESH_GUEST_APP_PUBLIC_URL` — Public base URL for Guest & Co-Owner SuperApp (default fallback: `/guest`)

When omitted behind a reverse proxy or Vercel unified routing, all links cleanly resolve to relative paths (`/pos`, `/kds`, `/hk`, `/guest`, `/owner-portal`).

---

## 4. ElektraWeb Cutover CLI Safety (`O-P1-10`)

`tools/elektra-cutover-cli` enforces fail-closed cutover invariants:
- `--tenant-id` and `--vkn-id` are **mandatory** (no hardcoded `'narven-resort'` or `'VKN-NARVEN-AS'` defaults).
- Non-TRY reservation rates require an explicit FX rate via `--fx-rates-json '{"EUR":"38.50","USD":"35.20"}'` (or JSON file path) or a live row in `public.fx_daily_exchange_rate`; missing FX rates abort with `ELEKTRA_MISSING_FX_RATE`.
- Trial-balance verification independently compares ElektraWeb closing balances against PostgreSQL migrated ledger `SUM(debit)` and `SUM(credit)` and aborts (`NO_GO_ABORT`, exit code `1`) on any discrepancy.
- Opening-balance cutover (`--opening-balances-file` + `--cutover-date`, strictly prior to first Night Audit) posts balanced double-entry opening journals (`trx_code = 'OPENING_BALANCE_FORWARD'`, keyed idempotently on `elektra_ob:${sourceRecordId}`) per `seller_vkn_id` and `folio_window`:
  - In-house guest folio balances: `DR 120.01.001` / `CR 399.99.001` (reversed for credit balances)
  - Advance deposits: `DR 399.99.001` / `CR 340.01.001`
  - City-ledger agency/corporate receivables: `DR 120.02.001` / `CR 399.99.001`
  - Devremülk promissory senet opening balances: `DR 121.01.001` / `CR 399.99.001`

```bash
# 1. Dry-run opening balances inside a rolled-back transaction (0.00 TRY variance gate per VKN)
DATABASE_URL="<postgres-url>" pnpm --filter @panoptesh/elektra-cutover-cli run cutover:ingest -- \
  --opening-balances-file=./elektra-opening-balances.json \
  --tenant-id="<tenant-uuid>" \
  --cutover-date="2026-06-01" \
  --dry-run

# 2. Commit idempotent opening balances (re-runnable without duplicating ledger entries)
DATABASE_URL="<postgres-url>" pnpm --filter @panoptesh/elektra-cutover-cli run cutover:ingest -- \
  --opening-balances-file=./elektra-opening-balances.json \
  --tenant-id="<tenant-uuid>" \
  --cutover-date="2026-06-01"
```

---

## 5. 7-Day Shadow Night Audit Verification Checklist (`O-P0-3`)

Before switching live property billing from ElektraWeb to Panoptes Resort OS, execute **7 consecutive days of parallel shadow Night Audits** and sign off every gate with **0.00 TRY unexplained variance**:

| Day | Checkpoint | Verification Command / Evidence | Pass Criterion |
| --- | --- | --- | --- |
| **Day 0** | Opening-Balance Cutover & Freeze | `--opening-balances-file ... --cutover-date ... --dry-run` then live commit | `reconciliationPassed = true`, `totalVarianceTry = "0.00"` across every `seller_vkn_id` (`120.01.001`, `340.01.001`, `120.02.001`, `121.01.001` vs `399.99.001`) |
| **Day 1** | Shadow Night Audit #1 — Room, Tax & Folio Rollover | Replay Elektra Day 1 charges, payments & Night Audit via `--pg-source` | `0.00 TRY` variance on Room Revenue, Child Pricing, KDV (10%/20%), Konaklama Vergisi (2%), and GL Debit/Credit |
| **Day 2** | Shadow Night Audit #2 — Multi-VKN & Window Routing (W1–W8) | Compare Hotel Operator vs Thermal Clinic vs HOA VKN trial balances | Zero cross-VKN folio leakage; every window routed to matching `seller_vkn_id` |
| **Day 3** | Shadow Night Audit #3 — POS, Minibar & Spa Charge-to-Room | Reconcile POS/Minibar/Spa postings & VAT breakdown against Elektra Z-report | `0.00 TRY` variance; idempotency keys prevent duplicate room charges |
| **Day 4** | Shadow Night Audit #4 — City Ledger, Advance Deposits & Refunds | Reconcile `120.02.001` agency AR, `340.01.001` deposits, and void/refund reversals | `0.00 TRY` variance; all reversals preserve immutable append-only ledger |
| **Day 5** | Shadow Night Audit #5 — Devremülk Senet & HOA Aidat | Reconcile `121.01.001` senet balances, 14-day TKHK Art. 50 cooling-off locks, and Aidat receivables | `0.00 TRY` variance; zero premature senet postings inside cooling-off window |
| **Day 6** | Shadow Night Audit #6 — Statutory Outbox (GİB e-Fatura, Logo REST, KBS) | Verify outbox dispatch payloads, e-Defter period locks, and KBS guest manifest count | 100% payload parity; zero dead-lettered statutory outbox items |
| **Day 7** | Shadow Night Audit #7 — Final Go/No-Go Sign-Off & Cutover Readiness | Run `node scripts/verify-cutover-readiness-gate.mjs` (9/9) + `--pg-source --verify-otb --verify-kale --verify-gmp3 --verify-logo-kbs` | `decision = "GO"`, `isBetaCutoverUnlocked = true`, Income Auditor & GM sign-off recorded |

---

## 6. Hardware Daemon Database Topology & 3-Role Least-Privilege Model (`O-P2-14`, `O-P1-6`)

Production PostgreSQL enforces a **3-role least-privilege model**:

| Role | Purpose | Privileges | Forbidden Operations |
| --- | --- | --- | --- |
| **`migrator`** (DDL owner) | CI/CD & release execution of `scripts/migrate-prod-db.mjs` | Schema DDL ownership (`CREATE`/`ALTER`/`GRANT`) | Never configured in web portal, worker, or hardware daemon runtime env |
| **`app_user`** (runtime DML) | Enterprise Web Portal (`api/index.mjs`) & Background Worker (`scripts/run-background-worker.mjs`) | Tenant-scoped DML under **Force-RLS** | `UPDATE`/`DELETE` revoked on `public.folio_ledger_entry`, `public.audit_trail_events`, and `public.night_audit_run_log`; zero DDL |
| **`hw_daemon`** (hardware registry only) | On-prem `panoptesh-edge-lan.service` & `panoptesh-station-usb.service` / Windows services | `SELECT, INSERT, UPDATE` ONLY on `public.hardware_device_registry` (+ `SELECT` on `public.resort_tenant_campus`, `INSERT` on `public.tenant_revision_event`) under Force-RLS | **ZERO grants** on `public.folio_ledger_entry`, `public.golden_profile`, `public.iam_staff_user`, `public.audit_trail_events`, or any financial/PII table |

Provision dedicated login users inheriting `hw_daemon` before deploying on-premise hardware daemons:

```sql
CREATE USER edge_lan_svc WITH LOGIN PASSWORD '<strong-random-password>' IN ROLE hw_daemon;
CREATE USER station_usb_svc WITH LOGIN PASSWORD '<strong-random-password>' IN ROLE hw_daemon;
```

Both on-premise hardware daemons (`deploy/hardware-daemons/panoptesh-edge-lan.service` for ESC/POS, GMP-3 OKC, Modbus Turnstile, ANPR and `deploy/hardware-daemons/panoptesh-station-usb.service` for Front-Desk USB NFC/MRZ bridges, plus Windows deployments via `deploy/hardware-daemons/install-windows-services.ps1`) MUST configure an explicit `DATABASE_URL` authenticating as a `hw_daemon` login user (never `app_user` or `migrator`) and pointing directly to the property's **shared primary PostgreSQL / Neon Cloud instance** with TLS enforced (`sslmode=require`):

```env
DATABASE_URL=postgres://edge_lan_svc:<password>@<primary-or-neon-host>:5432/<db_name>?sslmode=require
```

Never point hardware daemons at a local loopback PostgreSQL instance (`127.0.0.1` / `localhost`) when the Enterprise Web Portal runs against Neon or a shared primary PostgreSQL cluster — doing so causes `public.hardware_device_registry` heartbeats, TCP probe status transitions, and God-View hardware alarms to split-brain between local and cloud databases.
