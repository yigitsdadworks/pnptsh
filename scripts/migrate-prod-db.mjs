#!/usr/bin/env node

/**
 * Non-Destructive Forward-Only PostgreSQL Migration Pipeline (`scripts/migrate-prod-db.mjs`)
 *
 * Applies idempotent PostgreSQL DDL migrations via `PostgresPoolSqlDriver` (`pg.Pool`) inside
 * a single atomic transaction per migration run, tracking applied SHA-256 checksums inside
 * `public.panoptesh_schema_migrations`.
 *
 * Safety Guarantees:
 * - Never invokes CLI `psql` (`execFileSync` forbidden).
 * - Never executes `DROP TABLE` or `DROP SCHEMA`.
 * - Rejects `panoptesh_test` when `--prod-only` flag is supplied to prevent accidental test-DB targeting.
 * - Idempotent across staging, production, and test databases.
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let dbModule;
try {
  dbModule = await import('@panoptesh/db');
} catch {
  dbModule = await import('../packages/db/dist/index.js');
}
const {
  PostgresPoolSqlDriver,
  checkDatabaseSchemaParityAsync,
  EXPECTED_MIGRATION_STEP,
} = dbModule;

export const REQUIRED_MIGRATION_STEP = EXPECTED_MIGRATION_STEP ?? 64;
export const MIGRATION_ADVISORY_LOCK_KEY = 'panoptesh_schema_migrations_lock';
export const DEFAULT_MIGRATION_LOCK_TIMEOUT = '15s';
export const DEFAULT_MIGRATION_STATEMENT_TIMEOUT = '120s';

function validatePgTimeoutLiteral(value, label) {
  const str = String(value ?? '').trim();
  if (!/^\d+(?:ms|s|min)$/.test(str)) {
    throw new Error(
      `INVALID_MIGRATION_TIMEOUT: ${label} must match /^\\d+(?:ms|s|min)$/ (received '${str}').`,
    );
  }
  return str;
}

export function buildForwardOnlyMigrationPlan() {
  const migrations = [
    {
      migrationId: '001_canonical_enums_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/base/001_extensions.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '002_canonical_base_tables_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/base/002_canonical_base_tables.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '003_canonical_indexes_and_foreign_keys_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/base/003_prisma_indexes.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '004_canonical_constraints_rls_and_runtime_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/base/004_canonical_constraints_rls.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '005_dynamic_alpha_extensions_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/002_dynamic_alpha_extensions.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '006_core_pms_db_completeness_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/003_core_pms_db_completeness.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '007_internal_pms_operations_completeness_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/004_internal_pms_operations_completeness.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '008_guest_docs_and_external_adapter_base_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/005_guest_docs_and_external_adapter_base.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '009_child_brackets_and_spa_slots_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/006_child_brackets_and_spa_slots.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '010_sister_app_completeness_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/007_sister_app_completeness.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '011_pass6_db_completeness_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/008_pass6_db_completeness.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '012_108_screens_schema_completeness_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/009_108_screens_schema_completeness.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '013_batch1_4_integrity_hardening_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/010_batch1_4_integrity_hardening.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '014_unified_service_tickets_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/011_unified_service_tickets.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '015_security_rls_and_grants_hardening_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/012_security_rls_and_grants_hardening.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '016_sprint01_accounting_and_night_audit_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/013_sprint01_accounting_and_night_audit.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '017_sprint02_cross_app_folio_integrity_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/014_sprint02_cross_app_folio_integrity.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '018_sprint03_sharer_gist_unit_overlap_and_groups_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/015_sprint03_sharer_gist_unit_overlap_and_groups.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '019_sprint04_rms_rates_b2b_and_ota_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/016_sprint04_rms_rates_b2b_and_ota.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '020_sprint05_pos_kds_and_bom_fefo_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/017_sprint05_pos_kds_and_bom_fefo.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '021_sprint06_hk_cmms_and_discrepancy_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/018_sprint06_hk_cmms_and_discrepancy.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '022_sprint07_thermal_spa_25m_buffer_and_code325_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/019_sprint07_thermal_spa_25m_buffer_and_code325.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '023_sprint08_devremulk_timeshare_and_hoa_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/020_sprint08_devremulk_timeshare_and_hoa.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '024_sprint09_guest_superapp_payments_and_checkout_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/021_sprint09_guest_superapp_payments_and_checkout.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '025_sprint10_statutory_outbox_and_folio_routing_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/022_sprint10_statutory_outbox_and_folio_routing.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '026_wave2_sprint02_batch_invoice_window_tracking_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/023_wave2_sprint02_batch_invoice_window_tracking.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '027_wave2_sprint03_superapp_payments_and_timeshare_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/024_wave2_sprint03_superapp_payments_and_timeshare.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '028_wave3_sprint04_bank_pos_reconciliation_status_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/025_wave3_sprint04_bank_pos_reconciliation_status.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '029_wave4_sprint01_aidat_payment_intents_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/026_wave4_sprint01_aidat_payment_intents.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '030_wave5_sprint01_superapp_rate_limits_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/027_wave5_sprint01_superapp_rate_limits.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '031_wave5_sprint04_pos_discounts_and_item_split_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/028_wave5_sprint04_pos_discounts_and_item_split.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '032_wave6_sprint03_pos_discount_bounds_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/029_wave6_sprint03_pos_discount_bounds.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '033_wave6_sprint05_consent_pii_and_pci_vault_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/030_wave6_sprint05_consent_pii_and_pci_vault.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '034_wave6_sprint06_tenant_revision_and_realtime_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/031_wave6_sprint06_tenant_revision_and_realtime.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '035_wave7_sprint01_actor_header_jti_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/032_wave7_sprint01_actor_header_jti.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '036_wave7_sprint02_logo_document_pipeline_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/033_wave7_sprint02_logo_document_pipeline.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '037_wave7_sprint06_outbox_lease_and_revision_log_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/034_wave7_sprint06_outbox_lease_and_revision_log.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '038_wave7_sprint07_pii_blind_index_and_cayma_guards_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/035_wave7_sprint07_pii_blind_index_and_cayma_guards.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '039_wave7_sprint08_drop_card_vault_storage_ddl',
      allowExplicitTableDrop: true,
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/036_wave7_sprint08_drop_card_vault_storage.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '040_wave7_sprint09_rms_pace_and_bar_threshold_rule_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/037_wave7_sprint09_rms_pace_and_bar_threshold_rule.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '041_wave7_sprint10_cashier_shift_attribution_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/038_wave7_sprint10_cashier_shift_attribution.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '042_wave8_sprint04_cayma_trigger_hardening_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/039_wave8_sprint04_cayma_trigger_hardening.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '043_wave13_sprint02_reservation_status_canonical_check_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/040_wave13_sprint02_reservation_status_canonical_check.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '044_wave14_sprint01_cayma_and_night_audit_guards_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/041_wave14_sprint01_cayma_and_night_audit_guards.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '045_wave15_sprint01_outbox_owner_cred_and_token_revocation_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/042_wave15_sprint01_outbox_owner_cred_and_token_revocation.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '046_wave15_sprint02_multi_vkn_and_window_purpose_guards_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/043_wave15_sprint02_multi_vkn_and_window_purpose_guards.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '047_wave15_sprint03_drop_card_preauth_masked_pan_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/044_wave15_sprint03_drop_card_preauth_masked_pan.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '048_wave15_sprint04_package_tax_edefter_and_kvkk_art9_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/045_wave15_sprint04_package_tax_edefter_and_kvkk_art9.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '049_wave15_sprint05_spa_turnaround_buffer_trigger_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/046_wave15_sprint05_spa_turnaround_buffer_trigger.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '050_wave16_sprint01_fiscal_handoff_and_gl_guards_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/047_wave16_sprint01_fiscal_handoff_and_gl_guards.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '051_wave16_sprint02_audit_immutability_and_bridge_dedup_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/048_wave16_sprint02_audit_immutability_and_bridge_dedup.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '052_wave16_sprint03_cayma_form_delivery_and_kvkk_sweep_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/049_wave16_sprint03_cayma_form_delivery_and_kvkk_sweep.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '053_wave16_sprint04_gist_statuses_night_audit_checkpoint_and_tz_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/050_wave16_sprint04_gist_statuses_night_audit_checkpoint_and_tz.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '054_wave16_sprint06_hardware_device_registry_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/051_wave16_sprint06_hardware_device_registry.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '055_wave17_sprint02_night_audit_idempotency_index_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/052_wave17_sprint02_night_audit_idempotency_index.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '056_wave17_sprint03_cayma_1yr_triggers_hoa_vkn_kbs_seq_and_lockoff_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/053_wave17_sprint03_cayma_1yr_triggers_hoa_vkn_kbs_seq_and_lockoff.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '057_wave18_sprint02_na_log_immutable_d8_strict_and_hw_daemon_role_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/054_wave18_sprint02_na_log_immutable_d8_strict_and_hw_daemon_role.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '058_wave18_sprint03_tkhk_stable_fn_late_delivery_and_rci_election_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/055_wave18_sprint03_tkhk_stable_fn_late_delivery_and_rci_election.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '059_wave18_sprint04_na_unique_index_component_safe_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/056_wave18_sprint04_na_unique_index_component_safe.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '060_wave18_sprint05_segment_and_board_basis_gist_exclusions_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/057_wave18_sprint05_segment_and_board_basis_gist_exclusions.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '061_wave19_sprint01_folio_source_dedup_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/058_wave19_sprint01_folio_source_dedup.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '062_wave19_sprint02_okc_tkhk_wms_and_system_actors_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/059_wave19_sprint02_okc_tkhk_wms_and_system_actors.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '063_wave19_sprint03_rls_security_definer_and_na_context_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/060_wave19_sprint03_rls_security_definer_and_na_context.sql'),
          'utf8',
        ),
      ],
    },
    {
      migrationId: '064_wave19_sprint04_kvkk_destruction_approval_guard_ddl',
      statements: [
        readFileSync(
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/db/sql/061_wave19_sprint04_kvkk_destruction_approval_guard.sql'),
          'utf8',
        ),
      ],
    },
  ];

  return migrations.map((step) => {
    const joined = step.statements.join('\n\n');
    const hasForbiddenDrop = step.allowExplicitTableDrop
      ? /\bDROP\s+SCHEMA\b/i.test(joined)
      : /\bDROP\s+(?:TABLE|SCHEMA)\b/i.test(joined);
    if (hasForbiddenDrop) {
      throw new Error(
        `SAFETY VIOLATION: Migration step '${step.migrationId}' contains forbidden DROP TABLE/SCHEMA statement.`,
      );
    }
    const sha256 = createHash('sha256').update(joined, 'utf8').digest('hex');
    return {
      migrationId: step.migrationId,
      statements: step.statements,
      sha256,
    };
  });
}

export async function runProdMigration(options = {}) {
  const prodOnly = Boolean(options.prodOnly);
  const dryRun = Boolean(options.dryRun);
  const checkOnly = Boolean(options.checkOnly);
  const connectionString = options.connectionString ?? process.env['DATABASE_URL'] ?? undefined;
  const externalDriver = options.driver;
  const driver =
    externalDriver ??
    new PostgresPoolSqlDriver(connectionString ? { connectionString } : {});
  const shouldCloseDriver = !externalDriver;

  try {
    const plan = options.plan ?? buildForwardOnlyMigrationPlan();
    const requiredStep = options.requiredStep ?? Math.max(REQUIRED_MIGRATION_STEP, plan.length);

    if (dryRun) {
      const dbHint = connectionString ? new URL(connectionString).pathname.replace(/^\//, '') : process.env['PGDATABASE'] ?? 'unknown';
      if (prodOnly && dbHint === 'panoptesh_test') {
        throw new Error(
          `SAFETY VIOLATION: --prod-only refuses to target test database 'panoptesh_test'.`,
        );
      }
      return {
        targetDb: dbHint,
        dryRun: true,
        appliedMigrations: [],
        skippedMigrations: [],
        plannedMigrations: plan.map((p) => ({
          migrationId: p.migrationId,
          sha256: p.sha256,
          statementCount: p.statements.length,
        })),
      };
    }

    if (checkOnly) {
      const dbRes = await driver.query('SELECT current_database() AS db_name');
      const targetDb = String(dbRes.rows?.[0]?.db_name ?? '');
      if (!targetDb) {
        throw new Error('Failed to verify target current_database() in PostgreSQL connection.');
      }
      if (prodOnly && targetDb === 'panoptesh_test') {
        throw new Error(
          `SAFETY VIOLATION: --prod-only refuses to execute against test database 'panoptesh_test'.`,
        );
      }

      const appliedById = new Map();
      try {
        const existingRows = await driver.query(
          'SELECT migration_id, sha256 FROM public.panoptesh_schema_migrations',
        );
        for (const row of existingRows.rows ?? []) {
          appliedById.set(String(row.migration_id), String(row.sha256));
        }
      } catch (err) {
        if (err?.code !== '42P01') {
          throw err;
        }
      }

      const missingMigrations = [];
      const checksumMismatches = [];
      for (const step of plan) {
        const storedHash = appliedById.get(step.migrationId);
        if (!storedHash) {
          missingMigrations.push(step.migrationId);
        } else if (storedHash !== step.sha256) {
          checksumMismatches.push({
            migrationId: step.migrationId,
            appliedSha256: storedHash,
            expectedSha256: step.sha256,
          });
        }
      }

      const schemaParity =
        typeof checkDatabaseSchemaParityAsync === 'function'
          ? await checkDatabaseSchemaParityAsync(driver, { requiredStep })
          : {
              ok: appliedById.size >= requiredStep,
              status: appliedById.size >= requiredStep ? 'OK' : 'SCHEMA_MIGRATION_REQUIRED',
              appliedStep: appliedById.size,
              requiredStep,
              missingTables: [],
              missingColumns: [],
              diagnosticMessage: null,
            };

      const ok =
        missingMigrations.length === 0 &&
        checksumMismatches.length === 0 &&
        schemaParity.ok;

      let diagnosticMessage = schemaParity.diagnosticMessage;
      if (!ok) {
        if (checksumMismatches.length > 0) {
          const first = checksumMismatches[0];
          diagnosticMessage =
            `MIGRATION_CHECKSUM_MISMATCH: '${first.migrationId}' applied=${first.appliedSha256} expected=${first.expectedSha256} ` +
            `(totalMismatches=${checksumMismatches.length}).`;
        } else if (!diagnosticMessage) {
          diagnosticMessage =
            `SCHEMA_MIGRATION_REQUIRED (appliedStep=${appliedById.size}, requiredStep=${requiredStep}, ` +
            `missingMigrations=[${missingMigrations.join(', ')}] — run: node scripts/migrate-prod-db.mjs)`;
        }
      }

      return {
        targetDb,
        checkOnly: true,
        ok,
        appliedStep: appliedById.size,
        requiredStep,
        missingMigrations,
        checksumMismatches,
        missingTables: schemaParity.missingTables,
        missingColumns: schemaParity.missingColumns,
        diagnosticMessage,
      };
    }

    const lockTimeout = validatePgTimeoutLiteral(
      options.lockTimeout ?? DEFAULT_MIGRATION_LOCK_TIMEOUT,
      'lockTimeout',
    );
    const statementTimeout = validatePgTimeoutLiteral(
      options.statementTimeout ?? DEFAULT_MIGRATION_STATEMENT_TIMEOUT,
      'statementTimeout',
    );

    const executeInTx = async (txClient) => {
      await txClient.query(
        lockTimeout === '15s'
          ? `SET LOCAL lock_timeout = '15s'`
          : `SET LOCAL lock_timeout = '${lockTimeout}'`,
      );
      await txClient.query(
        statementTimeout === '120s'
          ? `SET LOCAL statement_timeout = '120s'`
          : `SET LOCAL statement_timeout = '${statementTimeout}'`,
      );

      const dbRes = await txClient.query('SELECT current_database() AS db_name');
      const targetDb = String(dbRes.rows?.[0]?.db_name ?? '');
      if (!targetDb) {
        throw new Error('Failed to verify target current_database() in PostgreSQL connection.');
      }
      if (prodOnly && targetDb === 'panoptesh_test') {
        throw new Error(
          `SAFETY VIOLATION: --prod-only refuses to execute against test database 'panoptesh_test'.`,
        );
      }

      await txClient.query(`
        CREATE TABLE IF NOT EXISTS public.panoptesh_schema_migrations (
          migration_id TEXT PRIMARY KEY,
          sha256       TEXT NOT NULL,
          applied_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      const appliedMigrations = [];
      const skippedMigrations = [];

      for (const step of plan) {
        const existingRes = await txClient.query(
          'SELECT sha256 FROM public.panoptesh_schema_migrations WHERE migration_id = $1',
          [step.migrationId],
        );
        const existingHash = existingRes.rows?.[0]?.sha256;
        if (existingHash) {
          if (existingHash === step.sha256) {
            skippedMigrations.push(step.migrationId);
            continue;
          }
          throw new Error(
            `MIGRATION_CHECKSUM_MISMATCH: Migration '${step.migrationId}' was already applied with SHA-256 '${existingHash}', ` +
              `but current plan SHA-256 is '${step.sha256}'. Refusing to silently re-run a modified migration; create a new forward-only migration instead.`,
          );
        }

        const CHUNK_SIZE = 50;
        for (let i = 0; i < step.statements.length; i += CHUNK_SIZE) {
          const batchSql = step.statements
            .slice(i, i + CHUNK_SIZE)
            .map((s) => s.trim())
            .filter(Boolean)
            .map((s) => (s.endsWith(';') ? s : `${s};`))
            .join('\n');
          if (batchSql.length > 0) {
            await txClient.query(batchSql);
          }
        }

        await txClient.query(
          `INSERT INTO public.panoptesh_schema_migrations (migration_id, sha256, applied_at)
           VALUES ($1, $2, NOW())`,
          [step.migrationId, step.sha256],
        );
        appliedMigrations.push({
          migrationId: step.migrationId,
          sha256: step.sha256,
          statementCount: step.statements.length,
        });
      }

      return {
        targetDb,
        dryRun: false,
        appliedMigrations,
        skippedMigrations,
        plannedMigrations: plan.map((p) => ({
          migrationId: p.migrationId,
          sha256: p.sha256,
          statementCount: p.statements.length,
        })),
      };
    };

    const runLockedMigration = async (sessionClient) => {
      await sessionClient.query(
        `SELECT pg_advisory_lock(hashtext('panoptesh_schema_migrations_lock'))`,
      );
      try {
        await sessionClient.query('BEGIN');
        try {
          const outcome = await executeInTx(sessionClient);
          await sessionClient.query('COMMIT');
          return outcome;
        } catch (err) {
          await sessionClient.query('ROLLBACK').catch(() => undefined);
          throw err;
        }
      } finally {
        await sessionClient
          .query(`SELECT pg_advisory_unlock(hashtext('panoptesh_schema_migrations_lock'))`)
          .catch(() => undefined);
      }
    };

    if (typeof driver.withSession === 'function') {
      return await driver.withSession(runLockedMigration);
    }

    return await runLockedMigration(driver);
  } finally {
    if (shouldCloseDriver && typeof driver.close === 'function') {
      await driver.close();
    }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const prodOnly = process.argv.includes('--prod-only');
  const dryRun = process.argv.includes('--dry-run');
  const checkOnly = process.argv.includes('--check-only');
  const result = await runProdMigration({ prodOnly, dryRun, checkOnly });
  if (checkOnly) {
    console.log(
      `[migrate-prod-db] Target='${result.targetDb}' checkOnly=true ok=${String(result.ok)} ` +
        `appliedStep=${result.appliedStep} requiredStep=${result.requiredStep} ` +
        `missingMigrations=${result.missingMigrations.length} checksumMismatches=${result.checksumMismatches.length} ` +
        `missingTables=${result.missingTables.length} missingColumns=${result.missingColumns.length}` +
        (result.diagnosticMessage ? ` :: ${result.diagnosticMessage}` : ''),
    );
    if (!result.ok) {
      process.exitCode = 1;
    }
  } else {
    console.log(
      `[migrate-prod-db] Target='${result.targetDb}' dryRun=${String(result.dryRun)} ` +
        `applied=${result.appliedMigrations.length} skipped=${result.skippedMigrations.length}`,
    );
  }
}
