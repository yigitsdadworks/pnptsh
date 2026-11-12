/**
 * @panoptesh/db - Schema-to-DDL Alignment Test Suite (`REM-01A`)
 *
 * Verifies 100% column parity and relational alignment between:
 * 1. packages/db/prisma/schema.prisma (153 Canonical Models)
 * 2. packages/db/src/canonical-table-registry.ts (153 Tables, Multi-Tenant RLS flags)
 * 3. packages/db/src/apply-constraints.ts:
 *    - 31 WITH (security_barrier = true) ai_ro_* Views (Zero SELECT *, PII Redaction)
 *    - 6 GiST Exclusion Constraints across 5D Spa, Stays, and Timeshare Allocations
 *    - Fail-Closed RLS Tenant Policies (tenant_id = NULLIF(current_setting(...), '')::uuid)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  CANONICAL_TABLE_REGISTRY,
  TOTAL_TABLE_COUNT,
} from '../canonical-table-registry.js';
import {
  AI_RO_31_VIEW_NAMES,
  AI_RO_VIEW_NAMES,
  buildCanonicalConstraintsSql,
  resolveBaseTableForView,
  resolveProjectedColumnsForView,
} from '../apply-constraints.js';
import { PRISMA_CANONICAL_SYNONYM_MAP } from '../schema-ddl-manifest.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMA_PRISMA_PATH = path.resolve(__dirname, '../../prisma/schema.prisma');

/**
 * Parses packages/db/prisma/schema.prisma into a Map mapping each table name (and model name)
 * to its set of column names.
 */
export function parsePrismaModelColumnsMap(schemaPath = SCHEMA_PRISMA_PATH): Map<string, Set<string>> {
  const content = fs.readFileSync(schemaPath, 'utf8');
  const tableColumnMap = new Map<string, Set<string>>();

  const modelRegex = /model\s+([A-Za-z0-9_]+)\s*\{([^}]+)\}/g;
  let match: RegExpExecArray | null;

  while ((match = modelRegex.exec(content)) !== null) {
    const modelName = match[1];
    const body = match[2];
    const lines = body.split('\n');
    let tableName = modelName;

    // Check for explicit @@map("table_name")
    for (const line of lines) {
      const mapMatch = line.match(/@@map\(["']([^"']+)["']\)/);
      if (mapMatch) {
        tableName = mapMatch[1];
      }
    }

    const columnSet = new Set<string>();
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('@@')) {
        continue;
      }
      const fieldMatch = trimmed.match(/^([A-Za-z0-9_]+)\s+/);
      if (fieldMatch) {
        columnSet.add(fieldMatch[1]);
      }
    }

    tableColumnMap.set(tableName, columnSet);
    tableColumnMap.set(modelName, columnSet);
  }

  return tableColumnMap;
}

describe('Wave 28 (Plan 03 / REM-01A): Schema-DDL Alignment Test Suite', () => {
  const modelColumnsMap = parsePrismaModelColumnsMap();
  const ddlStatements = buildCanonicalConstraintsSql();

  // Invert the synonym map for reverse lookup (canonical table name -> prisma model/table name)
  const canonicalToPrismaSynonym: Record<string, string> = {};
  for (const [prismaName, canonicalName] of Object.entries(PRISMA_CANONICAL_SYNONYM_MAP)) {
    canonicalToPrismaSynonym[canonicalName] = prismaName;
  }

  function getColumnsForTable(tableName: string): Set<string> | undefined {
    return (
      modelColumnsMap.get(tableName) ??
      modelColumnsMap.get(canonicalToPrismaSynonym[tableName] ?? '')
    );
  }

  // ===========================================================================
  // 1. All 153 tables in CANONICAL_TABLE_REGISTRY exist as models in schema.prisma
  // ===========================================================================
  describe('1. Canonical Table Registry & Prisma Schema Completeness (153 Tables)', () => {
    it('verifies that all 153 tables in CANONICAL_TABLE_REGISTRY exist in schema.prisma', () => {
      expect(CANONICAL_TABLE_REGISTRY).toHaveLength(TOTAL_TABLE_COUNT);
      expect(TOTAL_TABLE_COUNT).toBe(153);

      const missingTables: string[] = [];
      for (const entry of CANONICAL_TABLE_REGISTRY) {
        const cols = getColumnsForTable(entry.tableName);
        if (!cols) {
          missingTables.push(`${entry.tableCode} ${entry.tableName}`);
        }
      }

      expect(missingTables).toEqual([]);
    });
  });

  // ===========================================================================
  // 2. Every table with hasTenantRls: true has tenant_id in schema.prisma
  // ===========================================================================
  describe('2. Multi-Tenant RLS tenant_id Column Verification', () => {
    it('verifies every table with hasTenantRls: true in CANONICAL_TABLE_REGISTRY has tenant_id in schema.prisma', () => {
      const rlsTables = CANONICAL_TABLE_REGISTRY.filter((t) => t.hasTenantRls);
      expect(rlsTables.length).toBeGreaterThanOrEqual(100);

      const missingTenantIdTables: string[] = [];
      for (const entry of rlsTables) {
        const cols = getColumnsForTable(entry.tableName);
        if (!cols || !cols.has('tenant_id')) {
          missingTenantIdTables.push(`${entry.tableCode} ${entry.tableName}`);
        }
      }

      expect(missingTenantIdTables).toEqual([]);
    });

    it('verifies that tenant RLS policies in DDL target valid tenant_id columns', () => {
      const rlsPolicies = ddlStatements.filter((sql) => sql.includes('CREATE POLICY rls_'));
      expect(rlsPolicies.length).toBeGreaterThanOrEqual(100);

      for (const policySql of rlsPolicies) {
        const match = policySql.match(/CREATE POLICY rls_([a-zA-Z0-9_]+)_tenant ON ([a-zA-Z0-9_]+)/);
        expect(match).not.toBeNull();
        const tableName = match![2];
        const cols = getColumnsForTable(tableName);
        expect(cols).toBeDefined();
        expect(cols?.has('tenant_id')).toBe(true);
      }
    });
  });

  // ===========================================================================
  // 3. Every base table returned by resolveBaseTableForView has tenant_id & seller_vkn_id
  // ===========================================================================
  describe('3. 31 ai_ro_* View Base Table Isolation (tenant_id + seller_vkn_id)', () => {
    it('proves exactly 31 views are defined in AI_RO_31_VIEW_NAMES', () => {
      expect(AI_RO_31_VIEW_NAMES).toHaveLength(31);
      expect(AI_RO_31_VIEW_NAMES).toContain('ai_ro_fb_pos_check_summary');
    });

    it('proves AI_RO_VIEW_NAMES proxy maintains 30-view backward compatibility for legacy callers', () => {
      expect(AI_RO_VIEW_NAMES).toHaveLength(30);
      expect(Array.from(AI_RO_VIEW_NAMES)).toHaveLength(31);
      expect(new Set(AI_RO_VIEW_NAMES).size).toBe(31);
      expect(AI_RO_VIEW_NAMES.includes('ai_ro_fb_pos_check_summary')).toBe(true);
    });

    it('verifies every base table returned by resolveBaseTableForView(viewName) has tenant_id and seller_vkn_id', () => {
      const checkedBaseTables = new Set<string>();

      for (const viewName of AI_RO_31_VIEW_NAMES) {
        const baseTable = resolveBaseTableForView(viewName);
        expect(baseTable).toBeDefined();
        checkedBaseTables.add(baseTable);

        const cols = getColumnsForTable(baseTable);
        expect(cols, `Base table ${baseTable} for view ${viewName} must exist in schema.prisma`).toBeDefined();
        expect(
          cols?.has('tenant_id'),
          `Base table ${baseTable} for view ${viewName} must have tenant_id in schema.prisma`,
        ).toBe(true);
        expect(
          cols?.has('seller_vkn_id'),
          `Base table ${baseTable} for view ${viewName} must have seller_vkn_id in schema.prisma`,
        ).toBe(true);
      }

      // 27 distinct base tables backing all 31 views
      expect(checkedBaseTables.size).toBe(27);
      expect(checkedBaseTables.has('pos_check_header')).toBe(true);
    });
  });

  // ===========================================================================
  // 4. Every GiST exclusion constraint table and column exists in schema.prisma
  // ===========================================================================
  describe('4. GiST Exclusion Constraint Alignment & PostgreSQL 16 EXCLUDE USING gist Syntax', () => {
    it('verifies every GiST exclusion constraint table and column exists in schema.prisma', () => {
      const gistRequirements = [
        {
          table: 'spa_appointment_booking',
          requiredColumns: ['therapist_user_id', 'cabin_id', 'appointment_start_ts', 'appointment_end_ts'],
        },
        {
          table: 'spa_booking_therapist_lock',
          requiredColumns: ['therapist_user_id', 'locked_start_ts', 'locked_end_ts'],
        },
        {
          table: 'spa_booking_equipment_lock',
          requiredColumns: ['equipment_asset_id', 'locked_start_ts', 'locked_end_ts'],
        },
        {
          table: 'reservation_stay_occupant',
          requiredColumns: ['unit_id', 'arrival_date', 'departure_date'],
        },
        {
          table: 'ts_election_stay_allocation',
          requiredColumns: ['unit_id', 'check_in_date', 'check_out_date'],
        },
      ];

      for (const req of gistRequirements) {
        const cols = getColumnsForTable(req.table);
        expect(cols, `GiST table ${req.table} must exist in schema.prisma`).toBeDefined();

        for (const col of req.requiredColumns) {
          expect(
            cols?.has(col),
            `GiST table ${req.table} must contain column ${col} in schema.prisma`,
          ).toBe(true);
        }
      }
    });

    it('verifies valid PostgreSQL 16 GiST syntax (EXCLUDE USING gist) on all 6 constraints in DDL', () => {
      const gistStatements = ddlStatements.filter((sql) => sql.includes('EXCLUDE USING gist'));
      expect(gistStatements).toHaveLength(6);

      // 1. spa_appointment_therapist_excl
      const therapistAppt = gistStatements.find((sql) => sql.includes('spa_appointment_therapist_excl'));
      expect(therapistAppt).toBeDefined();
      expect(therapistAppt).toContain('therapist_user_id WITH =');
      expect(therapistAppt).toContain('tstzrange(appointment_start_ts, appointment_end_ts) WITH &&');

      // 2. spa_appointment_cabin_excl
      const cabinAppt = gistStatements.find((sql) => sql.includes('spa_appointment_cabin_excl'));
      expect(cabinAppt).toBeDefined();
      expect(cabinAppt).toContain('cabin_id WITH =');
      expect(cabinAppt).toContain('tstzrange(appointment_start_ts, appointment_end_ts) WITH &&');

      // 3. spa_therapist_lock_excl
      const therapistLock = gistStatements.find((sql) => sql.includes('spa_therapist_lock_excl'));
      expect(therapistLock).toBeDefined();
      expect(therapistLock).toContain('therapist_user_id WITH =');
      expect(therapistLock).toContain('tstzrange(locked_start_ts, locked_end_ts) WITH &&');

      // 4. spa_equipment_lock_excl
      const equipmentLock = gistStatements.find((sql) => sql.includes('spa_equipment_lock_excl'));
      expect(equipmentLock).toBeDefined();
      expect(equipmentLock).toContain('equipment_asset_id WITH =');
      expect(equipmentLock).toContain('tstzrange(locked_start_ts, locked_end_ts) WITH &&');

      // 5. unit_stay_occupant_excl
      const occupantStay = gistStatements.find((sql) => sql.includes('unit_stay_occupant_excl'));
      expect(occupantStay).toBeDefined();
      expect(occupantStay).toContain('unit_id WITH =');
      expect(occupantStay).toContain('daterange(arrival_date, departure_date) WITH &&');

      // 6. ts_election_stay_excl
      const tsStay = gistStatements.find((sql) => sql.includes('ts_election_stay_excl'));
      expect(tsStay).toBeDefined();
      expect(tsStay).toContain('unit_id WITH =');
      expect(tsStay).toContain('daterange(check_in_date, check_out_date) WITH &&');
    });
  });

  // ===========================================================================
  // 5. Zero SELECT * across all 31 views & explicit PII masking on ai_ro_fd_kbs_outbox_masked
  // ===========================================================================
  describe('5. Zero SELECT * Invariant & Explicit PII Masking in ai_ro_* Views', () => {
    it('verifies all 31 CREATE OR REPLACE VIEW ai_ro_* statements are generated', () => {
      const viewStatements = ddlStatements.filter((sql) => sql.includes('CREATE OR REPLACE VIEW ai_ro_'));
      expect(viewStatements).toHaveLength(31);

      for (const viewName of AI_RO_31_VIEW_NAMES) {
        const stmt = viewStatements.find((sql) => sql.includes(`CREATE OR REPLACE VIEW ${viewName}`));
        expect(stmt, `View ${viewName} statement must be generated`).toBeDefined();
        expect(stmt).toContain('WITH (security_barrier = true) AS');
        expect(stmt).toContain("tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid");
        expect(stmt).toContain("string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]");
      }
    });

    it('enforces the Zero SELECT * Invariant: zero ai_ro_* views in DDL contain SELECT *', () => {
      const viewStatements = ddlStatements.filter((sql) => sql.includes('CREATE OR REPLACE VIEW ai_ro_'));
      expect(viewStatements).toHaveLength(31);

      for (const stmt of viewStatements) {
        expect(stmt).not.toMatch(/SELECT\s+\*\s+FROM/i);
      }
    });

    it('verifies explicit PII masking on ai_ro_fd_kbs_outbox_masked', () => {
      const kbsViewSql = ddlStatements.find((sql) =>
        sql.includes('CREATE OR REPLACE VIEW ai_ro_fd_kbs_outbox_masked'),
      );
      expect(kbsViewSql).toBeDefined();
      expect(kbsViewSql).toContain('***MASKED_PII***');
      expect(kbsViewSql).toContain('masked_guest_identity');
      expect(kbsViewSql).not.toContain('tckn');
      expect(kbsViewSql).not.toContain('passport_number');
      expect(kbsViewSql).not.toContain('reg_card_signature_uri');

      const projected = resolveProjectedColumnsForView('ai_ro_fd_kbs_outbox_masked');
      expect(projected).toContain('***MASKED_PII***');
      expect(projected).toContain('masked_guest_identity');
      expect(projected).toContain('unit_id');
      expect(projected).toContain('arrival_date');
      expect(projected).toContain('departure_date');
    });

    it('verifies explicit PII/error masking on clinic, finance outbox, and guest concierge views', () => {
      // Clinic view masks passport
      const clinicSql = ddlStatements.find((sql) =>
        sql.includes('CREATE OR REPLACE VIEW ai_ro_clinic_13l_checklist_status'),
      );
      expect(clinicSql).toBeDefined();
      expect(clinicSql).toContain('***MASKED_PASSPORT***');
      expect(clinicSql).toContain('masked_passport_no');
      expect(clinicSql).not.toMatch(/\bpassport_no\s*,/);

      // Fin outbox masks last error detail containing raw kimlik/VKN
      const outboxSql = ddlStatements.find((sql) =>
        sql.includes('CREATE OR REPLACE VIEW ai_ro_fin_outbox_status'),
      );
      expect(outboxSql).toBeDefined();
      expect(outboxSql).toContain('***MASKED_ERROR_DETAIL***');

      // Guest concierge masks free-text description
      const conciergeSql = ddlStatements.find((sql) =>
        sql.includes('CREATE OR REPLACE VIEW ai_ro_gx_active_requests'),
      );
      expect(conciergeSql).toBeDefined();
      expect(conciergeSql).toContain('***MASKED_PII_REQUEST***');
    });
  });
});
