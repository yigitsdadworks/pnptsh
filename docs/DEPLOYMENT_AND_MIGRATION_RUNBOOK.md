# Panoptes Resort OS — Production Deployment, Neon Cloud Migration & Runtime Runbook

## 1. Neon Cloud PostgreSQL Forward-Only Migration Runbook (`O-P2-8`, `V-01`)

Before promoting a new release to Vercel or starting the long-running worker, verify schema parity against the target PostgreSQL database (currently **49 registered steps**, SQL `002..046`, including `public.folio_tender_gl_account` and all additive columns):

```bash
# 1. Pre-flight check (read-only; exits 0 iff all 49 steps, SHA-256 checksums, and critical tables/columns match)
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
