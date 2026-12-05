# Panoptes Resort OS — Alpha-to-Production Real-World Remediation Roadmap (`alpharemed`)

**Source Audit:** [real-world-competitor-readiness-audit.md](../real-world-competitor-readiness-audit.md) (Baseline Day-1 Readiness: **24%** across 8 operational pillars)  
**Target:** Bring every core operational pillar from prototype/CRUD level to **Day-1 Shift-Ready parity** against Opera Cloud, ElektraWeb, Mews, Micros Simphony, HotSOS/Knowcross, and SpaSoft — with **zero mocks, zero `FOL-DEFAULT-W1` shortcuts, zero client-trusted financials, and live PostgreSQL 17.11 verification** after every sprint.

---

## Execution Protocol (For Orchestrator & Subagents)
1. **Sequential Domain Execution**: Run **one sprint at a time** (do not parallelize sprints that touch shared accounting/reservation/schema files).
2. **Tightly Scoped Executor Briefs**: Hand the executor ONLY the target sprint markdown file from `llm-notes/alpharemed/` so it stays laser-focused on that domain without drifting.
3. **Zero Hardcodes / Zero Fallbacks**: Never substitute fake IDs, `FOL-DEFAULT-W1`, `baseline.*`, hardcoded tax rates, or synthetic fixtures.
4. **Live PostgreSQL 17.11 Verification Gate**: Every sprint includes concrete SQL/API/Vitest verification assertions against `panoptesh_test` (`app_user` Forced RLS enabled) that MUST pass before committing.
5. **Commit Per Sprint**: Always `git add` and `git commit` with detailed notes after each sprint passes its live verification gate.

---

## 10-Sprint Domain Plan

| Sprint | Domain | Audit Priority | Target Readiness Lift | File |
|---:|---|---|---|---|
| **01** | **Folio Accounting, Night Audit & Turkish Statutory GL** | P0 Blocker | Pillar 2: `18% → 85%` | [sprint-01-folio-accounting-and-night-audit.md](./sprint-01-folio-accounting-and-night-audit.md) |
| **02** | **Real Folio / Profile / Contract Binding Across All 4 Apps** | P0 Blocker | Cross-App Financial Integrity | [sprint-02-real-folio-binding-across-4-apps.md](./sprint-02-real-folio-binding-across-4-apps.md) |
| **03** | **Front Office PMS Lifecycle, Sharers, Room Moves & KBS 1774** | P0 / P1 | Pillar 1: `28% → 85%` | [sprint-03-front-office-pms-lifecycle-and-sharers.md](./sprint-03-front-office-pms-lifecycle-and-sharers.md) |
| **04** | **RMS Rate Restrictions, Child Pricing, B2B & Two-Way OTA** | P0 / P1 | Pillar 3: `15% → 85%` | [sprint-04-rms-rates-b2b-and-ota-distribution.md](./sprint-04-rms-rates-b2b-and-ota-distribution.md) |
| **05** | **F&B Touch POS, KDS & WMS BOM/FEFO Stock Depletion** | P0 / P1 | Pillar 4: `24% → 85%` | [sprint-05-pos-kds-and-bom-fefo-inventory.md](./sprint-05-pos-kds-and-bom-fefo-inventory.md) |
| **06** | **Housekeeping Supervisor Gate, Minibar & Discrepancy Ops** | P0 / P1 | Pillar 5: `42% → 90%` | [sprint-06-housekeeping-cmms-and-discrepancy.md](./sprint-06-housekeeping-cmms-and-discrepancy.md) |
| **07** | **Thermal Spa 5D Scheduling, 25m Buffer & Medical Code 325** | P1 | Pillar 6: `20% → 85%` | [sprint-07-thermal-spa-and-medical-code325.md](./sprint-07-thermal-spa-and-medical-code325.md) |
| **08** | **Deeded Timeshare / Devremülk, Aidat & KMK 634 Governance** | P1 | Pillar 7: `22% → 85%` | [sprint-08-devremulk-timeshare-and-hoa.md](./sprint-08-devremulk-timeshare-and-hoa.md) |
| **09** | **Guest & Owner SuperApp Real Journey (`:4103`)** | P0 / P1 | Pillar 8: `19% → 90%` | [sprint-09-guest-superapp-checkout-and-digital-key.md](./sprint-09-guest-superapp-checkout-and-digital-key.md) |
| **10** | **Statutory Outbox Workers, W1–W8 Routing UI & Cutover CLI** | P1 / P2 | Full Cutover Readiness (`≥ 90%`) | [sprint-10-statutory-connectors-and-cutover-gates.md](./sprint-10-statutory-connectors-and-cutover-gates.md) |
