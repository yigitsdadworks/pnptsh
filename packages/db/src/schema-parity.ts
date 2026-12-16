/**
 * @panoptesh/db — Lightweight Database Schema Parity Verification (`packages/db/src/schema-parity.ts`)
 *
 * Compares live PostgreSQL `public.panoptesh_schema_migrations` step count and critical
 * tables/columns (including `public.folio_tender_gl_account` and additive migration columns)
 * against the repository's `EXPECTED_MIGRATION_STEP`.
 *
 * Surfaces an actionable `SCHEMA_MIGRATION_REQUIRED` diagnostic when a deployment database
 * (e.g. Neon Cloud DB) lags behind the compiled application code.
 */

import type { DatabaseQueryClient } from './read-replica.js';

export const EXPECTED_MIGRATION_STEP = 64;

export interface CriticalSchemaCheck {
  readonly schema?: string;
  readonly table: string;
  readonly columns: readonly string[];
}

export const REQUIRED_CRITICAL_SCHEMA_CHECKS: readonly CriticalSchemaCheck[] = [
  {
    schema: 'public',
    table: 'folio_tender_gl_account',
    columns: ['tenant_id', 'tender_code', 'tender_kind', 'logo_gl_account_code', 'is_active'],
  },
  {
    schema: 'public',
    table: 'integration_transactional_outbox',
    columns: [
      'generated_payload_text',
      'provider_ack_ref',
      'transport_mode',
      'dispatched_at',
      'max_retries',
      'locked_by',
      'locked_at',
      'delivery_attempt_count',
    ],
  },
  {
    schema: 'public',
    table: 'reservation_master',
    columns: ['queue_priority_score', 'folio_routing_rules_jsonb', 'agreed_total_try'],
  },
  {
    schema: 'public',
    table: 'folio_window',
    columns: ['window_purpose', 'seller_vkn_id'],
  },
  {
    schema: 'public',
    table: 'pos_okc_ariza_register',
    columns: ['register_id', 'tenant_id', 'event_type', 'pos_check_id', 'supervisor_user_id', 'reason_code'],
  },
  {
    schema: 'public',
    table: 'pos_tender_authorization',
    columns: ['authorization_id', 'tenant_id', 'pos_check_id', 'bank_auth_code', 'host_ref', 'card_mask', 'source'],
  },
  {
    schema: 'public',
    table: 'ts_refund_payable',
    columns: ['within_statutory_window'],
  },
  {
    schema: 'public',
    table: 'timeshare_deed_contract',
    columns: ['termination_penalty_terms_jsonb'],
  },
  {
    schema: 'public',
    table: 'wms_three_way_match_voucher',
    columns: ['supplier_invoice_doc_type', 'supplier_invoice_doc_ref', 'invoice_source'],
  },
  {
    schema: 'public',
    table: 'iam_staff_user',
    columns: ['is_system_actor'],
  },
  {
    schema: 'public',
    table: 'legal_entity_vkn',
    columns: ['logo_auxil_code'],
  },
  {
    schema: 'public',
    table: 'folio_ledger_entry',
    columns: ['cashier_shift_session_id', 'seller_vkn_id', 'kdv_exemption_code'],
  },
  {
    schema: 'public',
    table: 'spa_appointment_booking',
    columns: ['effective_block_end_ts', 'turnaround_clean_range', 'is_code_325_exempt'],
  },
  {
    schema: 'public',
    table: 'e_document_invoice',
    columns: ['seller_vkn_id', 'logo_sync_status'],
  },
  {
    schema: 'public',
    table: 'fx_daily_exchange_rate',
    columns: ['currency_code', 'buy_rate_try', 'sell_rate_try'],
  },
  {
    schema: 'public',
    table: 'subject_token_revocation',
    columns: ['jti', 'tenant_id'],
  },
  {
    schema: 'public',
    table: 'payment_card_preauth',
    columns: ['gateway_provider', 'gateway_trx_ref'],
  },
  {
    schema: 'public',
    table: 'bridge_event_dedup',
    columns: ['tenant_id', 'event_id', 'source_app', 'received_at'],
  },
  {
    schema: 'public',
    table: 'maker_checker_approval_nonce',
    columns: ['tenant_id', 'approval_nonce', 'request_sha256', 'maker_actor_id', 'approver_actor_id', 'consumed_at'],
  },
  {
    schema: 'public',
    table: 'timeshare_deed_contract',
    columns: ['withdrawal_form_delivered_at', 'pre_contract_info_delivered_at', 'withdrawal_form_delivery_ref'],
  },
  {
    schema: 'public',
    table: 'ts_annual_usage_election',
    columns: ['election_type', 'rci_deposit_ref'],
  },
  {
    schema: 'public',
    table: 'kvkk_periodic_destruction_log',
    columns: [
      'log_id',
      'tenant_id',
      'executed_at',
      'subjects_evaluated',
      'subjects_shredded',
      'subjects_retained_vuk',
      'attachments_deleted',
    ],
  },
  {
    schema: 'public',
    table: 'night_audit_batch_checkpoint',
    columns: [
      'tenant_id',
      'business_date',
      'job_id',
      'total_stays',
      'processed_stays',
      'last_reservation_id',
      'status',
      'started_at',
      'updated_at',
    ],
  },
  {
    schema: 'public',
    table: 'hardware_device_registry',
    columns: [
      'device_id',
      'tenant_id',
      'device_code',
      'device_kind',
      'station_code',
      'transport_kind',
      'endpoint_host',
      'endpoint_port',
      'mtls_cert_fingerprint',
      'is_active',
      'health_status',
      'last_heartbeat_at',
      'last_error_detail',
    ],
  },
];

export interface MissingSchemaColumn {
  readonly table: string;
  readonly column: string;
}

export interface DatabaseSchemaParityResult {
  readonly ok: boolean;
  readonly status: 'OK' | 'SCHEMA_MIGRATION_REQUIRED' | 'DB_UNAVAILABLE';
  readonly appliedStep: number;
  readonly requiredStep: number;
  readonly missingTables: readonly string[];
  readonly missingColumns: readonly MissingSchemaColumn[];
  readonly diagnosticMessage: string | null;
  readonly checkedAtIso: string;
}

export interface SchemaParityCheckOptions {
  readonly requiredStep?: number;
  readonly requiredSchemaChecks?: readonly CriticalSchemaCheck[];
}

export async function checkDatabaseSchemaParityAsync(
  driver: Pick<DatabaseQueryClient, 'query'>,
  options: SchemaParityCheckOptions = {},
): Promise<DatabaseSchemaParityResult> {
  const requiredStep = options.requiredStep ?? EXPECTED_MIGRATION_STEP;
  const checks = options.requiredSchemaChecks ?? REQUIRED_CRITICAL_SCHEMA_CHECKS;
  const checkedAtIso = new Date().toISOString();

  try {
    let appliedStep = 0;
    try {
      const migRes = await driver.query<{ cnt: number }>(
        'SELECT COUNT(*)::int AS cnt FROM public.panoptesh_schema_migrations',
      );
      appliedStep = Number(migRes.rows[0]?.cnt ?? 0);
    } catch (migErr) {
      const code = (migErr as { code?: string })?.code;
      if (code === '42P01') {
        appliedStep = 0;
      } else {
        throw migErr;
      }
    }

    const tableNames = Array.from(new Set(checks.map((c) => c.table)));
    const schemas = Array.from(new Set(checks.map((c) => c.schema ?? 'public')));

    const tablesRes = await driver.query<{ table_schema: string; table_name: string }>(
      `SELECT table_schema, table_name
         FROM information_schema.tables
        WHERE table_schema = ANY($1::text[])
          AND table_name = ANY($2::text[])`,
      [schemas, tableNames],
    );
    const existingTables = new Set(
      tablesRes.rows.map((r) => `${r.table_schema}.${r.table_name}`),
    );

    const colsRes = await driver.query<{
      table_schema: string;
      table_name: string;
      column_name: string;
    }>(
      `SELECT table_schema, table_name, column_name
         FROM information_schema.columns
        WHERE table_schema = ANY($1::text[])
          AND table_name = ANY($2::text[])`,
      [schemas, tableNames],
    );
    const existingColumns = new Set(
      colsRes.rows.map((r) => `${r.table_schema}.${r.table_name}.${r.column_name}`),
    );

    const missingTables: string[] = [];
    const missingColumns: MissingSchemaColumn[] = [];

    for (const check of checks) {
      const schema = check.schema ?? 'public';
      const qualifiedTable = `${schema}.${check.table}`;
      if (!existingTables.has(qualifiedTable)) {
        missingTables.push(qualifiedTable);
        continue;
      }
      for (const col of check.columns) {
        if (!existingColumns.has(`${qualifiedTable}.${col}`)) {
          missingColumns.push({ table: qualifiedTable, column: col });
        }
      }
    }

    const isLagging =
      appliedStep < requiredStep || missingTables.length > 0 || missingColumns.length > 0;

    if (isLagging) {
      const detailParts: string[] = [];
      if (missingTables.length > 0) {
        detailParts.push(`missingTables=[${missingTables.join(', ')}]`);
      }
      if (missingColumns.length > 0) {
        detailParts.push(
          `missingColumns=[${missingColumns.map((m) => `${m.table}.${m.column}`).join(', ')}]`,
        );
      }
      const extraDetail = detailParts.length > 0 ? `, ${detailParts.join(', ')}` : '';
      return {
        ok: false,
        status: 'SCHEMA_MIGRATION_REQUIRED',
        appliedStep,
        requiredStep,
        missingTables,
        missingColumns,
        diagnosticMessage: `SCHEMA_MIGRATION_REQUIRED (appliedStep=${appliedStep}, requiredStep=${requiredStep}${extraDetail} — run: node scripts/migrate-prod-db.mjs)`,
        checkedAtIso,
      };
    }

    return {
      ok: true,
      status: 'OK',
      appliedStep,
      requiredStep,
      missingTables: [],
      missingColumns: [],
      diagnosticMessage: null,
      checkedAtIso,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      status: 'DB_UNAVAILABLE',
      appliedStep: 0,
      requiredStep,
      missingTables: [],
      missingColumns: [],
      diagnosticMessage: `DB_UNAVAILABLE: ${message}`,
      checkedAtIso,
    };
  }
}
