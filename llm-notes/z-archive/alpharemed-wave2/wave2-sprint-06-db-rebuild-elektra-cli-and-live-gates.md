# Wave-2 Sprint 06: Sync `rebuild-test-db.mjs`, Fix Elektra Cutover CLI Flags & Pass 100% Live Verification Gates

**Re-Audit Blockers Addressed:** P0-9 (`scripts/rebuild-test-db.mjs:537-553` skipping `packages/db/sql/002..022`), P2-1 (`tools/elektra-cutover-cli/src/index.ts:1428-1498` dropping `--verify-*` flags on `--pg-source`), and full live execution of `verify-zero-fallback-gates.mjs` (`72/72`), `verify-cutover-readiness-gate.mjs` (`8/8`), and live HTTP shift smoke across `:4100`–`:4103`.

---

## Step W2-6.1: Sync `scripts/rebuild-test-db.mjs` With All SQL Migrations `002..022`
- **Problem:** `scripts/rebuild-test-db.mjs:537-553` only pushes `schema.prisma` + `apply-constraints.ts` and skips `packages/db/sql/002..022`, causing fresh test DB rebuilds to miss columns required by repositories (`statutory_tax_rate_schedule.kdv_rate_pct`, `tax_category`, `channel_manager_connection.webhook_signing_secret`, `integration_transactional_outbox.generated_payload_text`, etc.).
- **Fix:**
  1. Update `scripts/rebuild-test-db.mjs` to execute the forward-only SQL migration plan (`packages/db/sql/002..022`, reusing or matching `scripts/migrate-prod-db.mjs`) right after schema push so any freshly rebuilt database is 100% schema-identical to production and passes every repository test.

## Step W2-6.2: Fix Elektra Cutover CLI `--pg-source` Verify Flag Propagation
- **Problem:** `tools/elektra-cutover-cli/src/index.ts:1428-1498` calls `executeParsedCutoverPayload(payload, 'POSTGRES_LIVE')` at `L1449` WITHOUT forwarding `--verify-otb`, `--verify-kale`, `--verify-gmp3`, `--verify-logo-kbs` onto `payload`, then returns `exitCode: baseResult.exitCode` (`L1498`), causing `--pg-source` cutover to exit `1` (`NO_GO_ABORT`) even when all 4 verify flags are explicitly supplied!
- **Fix:**
  1. Propagate the parsed CLI verification flags (`--verify-otb`, `--verify-kale`, `--verify-gmp3`, `--verify-logo-kbs`) onto `payload` BEFORE calling `executeParsedCutoverPayload(payload, 'POSTGRES_LIVE')` while still failing closed (`exitCode = 1`) whenever any required flag is omitted or false.
  2. Add a unit/integration test in `tools/elektra-cutover-cli/` proving `--pg-source` exits `1` when flags are omitted and exits `0` when all 4 verification flags + valid parity data are supplied.

## Step W2-6.3: Execute 100% Live Gate Suite & Full 4-App Live HTTP Shift Certification
- **Fix & Verify:**
  1. Run `DATABASE_URL="postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test" node scripts/verify-zero-fallback-gates.mjs` → MUST report **100% PASS (0 failures, including `P2.3` and `DB.1`)**.
  2. Run `DATABASE_URL="postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test" node scripts/verify-cutover-readiness-gate.mjs` → MUST report **8/8 PASSED**.
  3. Run `pnpm -r typecheck` (or verify 0 TypeScript errors in all core packages & Wave-2 touched files) and `pnpm -r build` → **18/18 packages PASS**.
  4. Verify live PostgreSQL 17.11 `pg_constraint`, `pg_trigger`, and `pg_policies` directly against `panoptesh_test` (sharer-safe GiST, unit-overlap GiST, Spa 25m buffer GiST, double-entry triggers, Forced RLS).
  5. Run the entire Wave-1 + Wave-2 PostgreSQL 17.11 Vitest suite across `packages/db`, `apps/edge-api-server`, `apps/web-enterprise`, `apps/pos-kds-terminal`, `apps/guest-owner-superapp`, and `tools/elektra-cutover-cli` → **100% PASS**.
  6. Run an end-to-end live Playwright (using central `$PLAYWRIGHT_BROWSERS_PATH`, never downloading browsers) + HTTP shift smoke test across `:4100`, `:4101`, `:4102`, `:4103` verifying zero 500s, working workbenches (`FIN-02`/`WMS-02`/`TS-05`), and zero RAM fallback regressions.

---

## Acceptance Criteria
- `verify-zero-fallback-gates.mjs`: **100% PASS (0 failed gates)**.
- `verify-cutover-readiness-gate.mjs`: **8/8 PASS**.
- Elektra Cutover CLI `--pg-source`: exits `1` without flags, exits `0` with all 4 verify flags + parity match.
- All Wave-1 + Wave-2 PostgreSQL 17.11 Vitest suites: **100% PASS**.
- `pnpm -r build`: **EXIT 0**.
