/**
 * @panoptesh/db — Sprint 19 (Wave 63): Complete 153-Table Prisma `@relation` Foreign-Key Graph Suite
 * (`packages/db/src/__tests__/prisma-153-relations-graph.test.ts`)
 *
 * Verifies:
 * 1. `packages/db/prisma/schema.prisma` contains all 153 canonical models with 0 Float fields.
 * 2. Forward `@relation` count (`fields: [...]`) is >= 135 and total `@relation(` count is >= 270.
 * 3. Every tenant-scoped model (152 models) declares an explicit `@relation` from `tenant_id` to
 *    `resort_tenant_campus.tenant_id` with a matching `<model_name>_list` inverse on `resort_tenant_campus`.
 * 4. Every forward `@relation("RelName", fields: [fk], references: [pk])` across all 153 models
 *    references an existing target model, existing `fk` and `pk` columns of identical scalar UUID type
 *    (`String @db.Uuid`), and has an exact matching inverse `@relation("RelName")` array field on the parent model.
 */

import fs from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  resolvePrismaSchemaPath,
  verifyPrismaAndCanonicalTableParity,
} from '../schema-ddl-manifest.js';

interface ScalarFieldInfo {
  name: string;
  baseType: string;
  isUuid: boolean;
  rawLine: string;
}

interface ForwardRelationInfo {
  sourceModel: string;
  fieldName: string;
  targetModel: string;
  isOptional: boolean;
  relationName: string;
  fkField: string;
  pkField: string;
  onDelete?: string;
  rawLine: string;
}

interface InverseRelationInfo {
  parentModel: string;
  fieldName: string;
  childModel: string;
  relationName: string;
  rawLine: string;
}

interface ParsedSchemaGraph {
  modelNames: string[];
  scalarsByModel: Map<string, Map<string, ScalarFieldInfo>>;
  forwardRelations: ForwardRelationInfo[];
  inverseRelations: InverseRelationInfo[];
  totalRelationAttrCount: number;
}

const SCALAR_TYPES = new Set([
  'String',
  'Int',
  'BigInt',
  'Boolean',
  'DateTime',
  'Decimal',
  'Json',
  'Bytes',
  'timeshare_legal_regime_enum',
]);

function parsePrismaSchemaGraph(schemaContent: string): ParsedSchemaGraph {
  const modelNames: string[] = [];
  const scalarsByModel = new Map<string, Map<string, ScalarFieldInfo>>();
  const forwardRelations: ForwardRelationInfo[] = [];
  const inverseRelations: InverseRelationInfo[] = [];

  const totalRelationAttrCount = (schemaContent.match(/@relation\s*\(/g) ?? []).length;

  const modelRegex = /model\s+([A-Za-z0-9_]+)\s*\{([^}]*)\}/g;
  let match: RegExpExecArray | null;

  while ((match = modelRegex.exec(schemaContent)) !== null) {
    const modelName = match[1] ?? '';
    const body = match[2] ?? '';
    modelNames.push(modelName);

    const scalarMap = new Map<string, ScalarFieldInfo>();
    scalarsByModel.set(modelName, scalarMap);

    const lines = body.split('\n');
    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('@@')) {
        continue;
      }

      const tokens = trimmed.split(/\s+/);
      if (tokens.length < 2) continue;

      const fieldName = tokens[0] ?? '';
      const rawType = tokens[1] ?? '';
      const baseType = rawType.replace(/\?$/, '').replace(/\[\]$/, '');

      if (SCALAR_TYPES.has(baseType)) {
        scalarMap.set(fieldName, {
          name: fieldName,
          baseType,
          isUuid: trimmed.includes('@db.Uuid'),
          rawLine: trimmed,
        });
        continue;
      }

      // Check forward @relation("RelName", fields: [fk], references: [pk], ...)
      const forwardMatch = trimmed.match(
        /^([A-Za-z0-9_]+)\s+([A-Za-z0-9_]+)(\?)?\s+@relation\(\s*"([^"]+)"\s*,\s*fields:\s*\[\s*([A-Za-z0-9_]+)\s*\]\s*,\s*references:\s*\[\s*([A-Za-z0-9_]+)\s*\](?:\s*,\s*onDelete:\s*([A-Za-z0-9_]+))?\s*\)/,
      );
      if (forwardMatch) {
        forwardRelations.push({
          sourceModel: modelName,
          fieldName: forwardMatch[1] ?? '',
          targetModel: forwardMatch[2] ?? '',
          isOptional: Boolean(forwardMatch[3]),
          relationName: forwardMatch[4] ?? '',
          fkField: forwardMatch[5] ?? '',
          pkField: forwardMatch[6] ?? '',
          onDelete: forwardMatch[7],
          rawLine: trimmed,
        });
        continue;
      }

      // Check inverse <child_model>_list <child_model>[] @relation("RelName")
      const inverseMatch = trimmed.match(
        /^([A-Za-z0-9_]+)\s+([A-Za-z0-9_]+)\[\]\s+@relation\(\s*"([^"]+)"\s*\)/,
      );
      if (inverseMatch) {
        inverseRelations.push({
          parentModel: modelName,
          fieldName: inverseMatch[1] ?? '',
          childModel: inverseMatch[2] ?? '',
          relationName: inverseMatch[3] ?? '',
          rawLine: trimmed,
        });
      }
    }
  }

  return {
    modelNames,
    scalarsByModel,
    forwardRelations,
    inverseRelations,
    totalRelationAttrCount,
  };
}

describe('Sprint 19 (Wave 63): Complete 153-Table Prisma @relation Foreign-Key Graph', () => {
  const schemaPath = resolvePrismaSchemaPath();
  const schemaContent = fs.readFileSync(schemaPath, 'utf8');
  const graph = parsePrismaSchemaGraph(schemaContent);

  it('preserves all 153 canonical models and zero Float fields', () => {
    expect(graph.modelNames).toHaveLength(153);

    const parity = verifyPrismaAndCanonicalTableParity(schemaPath);
    expect(parity.valid).toBe(true);
    expect(parity.prismaModelCount).toBe(153);
    expect(parity.totalCanonicalTables).toBe(153);
    expect(parity.modelsWithZeroFloat).toBe(true);
  });

  it('enforces >= 135 forward @relation declarations and >= 270 total @relation attributes', () => {
    expect(graph.forwardRelations.length).toBeGreaterThanOrEqual(135);
    expect(graph.inverseRelations.length).toBeGreaterThanOrEqual(135);
    expect(graph.totalRelationAttrCount).toBeGreaterThanOrEqual(270);
    expect(graph.forwardRelations.length).toBe(graph.inverseRelations.length);
  });

  it('wires all 152 tenant-scoped models to resort_tenant_campus via tenant_id', () => {
    const tenantRelations = graph.forwardRelations.filter(
      (r) => r.targetModel === 'resort_tenant_campus' && r.fkField === 'tenant_id' && r.pkField === 'tenant_id',
    );
    expect(tenantRelations).toHaveLength(152);

    const tenantInverseSet = new Set(
      graph.inverseRelations
        .filter((inv) => inv.parentModel === 'resort_tenant_campus')
        .map((inv) => inv.relationName),
    );

    for (const rel of tenantRelations) {
      expect(tenantInverseSet.has(rel.relationName)).toBe(true);
    }
  });

  it('verifies every forward @relation points to a valid target model, valid UUID fk/pk fields, and has an exact matching inverse @relation on the parent model', () => {
    const inverseByRelName = new Map<string, InverseRelationInfo>();
    for (const inv of graph.inverseRelations) {
      expect(
        inverseByRelName.has(inv.relationName),
        `Duplicate inverse @relation("${inv.relationName}") on ${inv.parentModel}`,
      ).toBe(false);
      inverseByRelName.set(inv.relationName, inv);
    }

    const violations: string[] = [];

    for (const fwd of graph.forwardRelations) {
      const sourceScalars = graph.scalarsByModel.get(fwd.sourceModel);
      const targetScalars = graph.scalarsByModel.get(fwd.targetModel);

      if (!sourceScalars) {
        violations.push(`Missing source model ${fwd.sourceModel}`);
        continue;
      }
      if (!targetScalars) {
        violations.push(`Forward relation ${fwd.sourceModel}.${fwd.fieldName} targets non-existent model ${fwd.targetModel}`);
        continue;
      }

      const fkScalar = sourceScalars.get(fwd.fkField);
      if (!fkScalar) {
        violations.push(`Forward relation ${fwd.sourceModel}.${fwd.fieldName} references missing fk field ${fwd.fkField}`);
        continue;
      }

      const pkScalar = targetScalars.get(fwd.pkField);
      if (!pkScalar) {
        violations.push(`Forward relation ${fwd.sourceModel}.${fwd.fieldName} references missing pk field ${fwd.targetModel}.${fwd.pkField}`);
        continue;
      }

      if (fkScalar.baseType !== 'String' || !fkScalar.isUuid) {
        violations.push(`FK ${fwd.sourceModel}.${fwd.fkField} is not String @db.Uuid: ${fkScalar.rawLine}`);
      }
      if (pkScalar.baseType !== 'String' || !pkScalar.isUuid) {
        violations.push(`PK ${fwd.targetModel}.${fwd.pkField} is not String @db.Uuid: ${pkScalar.rawLine}`);
      }

      const matchingInverse = inverseByRelName.get(fwd.relationName);
      if (!matchingInverse) {
        violations.push(
          `Forward relation ${fwd.sourceModel}.${fwd.fieldName} (@relation("${fwd.relationName}")) is missing inverse on ${fwd.targetModel}`,
        );
        continue;
      }

      if (matchingInverse.parentModel !== fwd.targetModel) {
        violations.push(
          `Inverse @relation("${fwd.relationName}") is on ${matchingInverse.parentModel}, expected ${fwd.targetModel}`,
        );
      }
      if (matchingInverse.childModel !== fwd.sourceModel) {
        violations.push(
          `Inverse @relation("${fwd.relationName}") has child type ${matchingInverse.childModel}[], expected ${fwd.sourceModel}[]`,
        );
      }
      if (
        matchingInverse.fieldName !== `${fwd.sourceModel}_list` &&
        !matchingInverse.fieldName.startsWith(`${fwd.sourceModel}_`) &&
        !(fwd.sourceModel === 'lock_off_dag_edge' && matchingInverse.fieldName === 'lock_off_child_edges') &&
        !(fwd.sourceModel === 'household_guardian_link' && matchingInverse.fieldName === 'household_guardian_profile_links')
      ) {
        violations.push(
          `Inverse field name on ${fwd.targetModel} is ${matchingInverse.fieldName}, expected ${fwd.sourceModel}_list`,
        );
      }
    }

    expect(violations).toEqual([]);
  });

  it('verifies key hospitality domain parent-child relation edges across Sections 2-14', () => {
    const hasEdge = (sourceModel: string, targetModel: string, fkField: string, pkField: string) =>
      graph.forwardRelations.some(
        (r) =>
          r.sourceModel === sourceModel &&
          r.targetModel === targetModel &&
          r.fkField === fkField &&
          r.pkField === pkField,
      );

    // Section 2/3: Inventory, Rates & Profiles
    expect(hasEdge('lock_off_dag_edge', 'physical_unit', 'parent_unit_id', 'unit_id')).toBe(true);
    expect(hasEdge('unit_inventory_day_lock', 'physical_unit', 'unit_id', 'unit_id')).toBe(true);
    expect(hasEdge('rms_daily_rate_restriction_grid', 'rms_rate_plan', 'rate_plan_id', 'rate_plan_id')).toBe(true);
    expect(hasEdge('rate_plan_child_age_bracket', 'rms_rate_plan', 'rate_plan_id', 'rate_plan_id')).toBe(true);
    expect(hasEdge('b2b_tour_operator_contract', 'rms_rate_plan', 'rate_plan_id', 'rate_plan_id')).toBe(true);

    // Section 4/5: Front Office & Folios
    expect(hasEdge('reservation_master', 'golden_profile', 'primary_profile_id', 'profile_id')).toBe(true);
    expect(hasEdge('folio_routing_rule', 'folio_window', 'target_folio_window_id', 'folio_window_id')).toBe(true);
    expect(hasEdge('folio_ledger_entry', 'folio_window', 'folio_window_id', 'folio_window_id')).toBe(true);
    expect(hasEdge('bank_pos_valor_settlement', 'folio_ledger_entry', 'folio_entry_id', 'entry_id')).toBe(true);

    // Section 7/8/11/12: Timeshare, Spa, Medical & Recreation
    expect(hasEdge('spa_appointment_booking', 'spa_service_menu_item', 'service_id', 'service_id')).toBe(true);
    expect(hasEdge('ftr_clinical_cure_session', 'golden_profile', 'patient_profile_id', 'profile_id')).toBe(true);
    expect(hasEdge('kids_club_custody_session', 'golden_profile', 'child_profile_id', 'profile_id')).toBe(true);

    // Section 9/10: F&B, POS & WMS
    expect(hasEdge('wms_stock_movement_ledger', 'wms_sku_master', 'sku_id', 'sku_id')).toBe(true);
    expect(hasEdge('wms_stock_movement_ledger', 'wms_depot_physical_lot', 'lot_id', 'lot_id')).toBe(true);
    expect(hasEdge('butchery_carcass_breakdown', 'wms_depot_physical_lot', 'source_carcass_lot_id', 'lot_id')).toBe(true);

    // Section 13/14: Housekeeping, CMMS, HR & Security
    expect(hasEdge('cmms_engineering_work_order', 'physical_unit', 'unit_id', 'unit_id')).toBe(true);
    expect(hasEdge('cmms_engineering_work_order', 'iam_staff_user', 'assigned_tech_user_id', 'user_id')).toBe(true);
    expect(hasEdge('iam_staff_user', 'hr_employee_operational_card', 'employee_id', 'employee_id')).toBe(true);
  });
});
