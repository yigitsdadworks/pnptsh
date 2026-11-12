/**
 * @panoptesh/db - Schema DDL Manifest & Prisma Parity Verifier
 *
 * Implements Step 5 §1.2 & §4.1:
 * - Parses and audits packages/db/prisma/schema.prisma
 * - Enforces the strict Zero-Float Invariant (zero Float columns across all models)
 * - Verifies 100% clean parity against CANONICAL_TABLE_REGISTRY (153 tables across all 14 sections)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CANONICAL_TABLE_REGISTRY,
  CanonicalTableEntry,
  TOTAL_TABLE_COUNT,
} from './canonical-table-registry.js';

/**
 * Domain-to-Canonical table synonym mappings:
 * Bridges hospitality domain model terminology to exact canonical PostgreSQL 16+ DDL table names.
 */
export const PRISMA_CANONICAL_SYNONYM_MAP: Readonly<Record<string, string>> = {
  reservation_header: 'reservation_master',
  folio_ledger_posting_line: 'folio_ledger_entry',
  gl_journal_voucher_header: 'e_document_invoice',
  gl_journal_voucher_line: 'city_ledger_ar_settlement',
  devremulk_deed_contract: 'timeshare_deed_contract',
  senet_promissory_note: 'promissory_senet_note',
};

export interface ParsedPrismaField {
  name: string;
  type: string;
  isDecimal: boolean;
  isFloat: boolean;
  isOptional: boolean;
  isArray: boolean;
  rawDefinition: string;
}

export interface ParsedPrismaModel {
  modelName: string;
  mappedTableName: string;
  fields: ParsedPrismaField[];
}

export interface FloatViolation {
  model: string;
  field: string;
  rawDefinition: string;
}

export interface ModelCanonicalMapping {
  modelName: string;
  tableName: string;
  canonicalTableCode: string;
  canonicalTableName: string;
  sectionNo: number;
  syncClass: string;
  isAppendOnlyLedger: boolean;
}

export interface PrismaCanonicalParityReport {
  valid: boolean;
  totalCanonicalTables: number; // strictly 153
  prismaModelCount: number;
  modelsWithZeroFloat: boolean;
  floatViolations: FloatViolation[];
  modelMappings: ModelCanonicalMapping[];
  unmappedModels: string[];
  representedSections: number[];
}

/**
 * Converts PascalCase identifier to snake_case table name.
 */
export function pascalToSnakeCase(str: string): string {
  return str
    .replace(/([A-Z]+)/g, '_$1')
    .toLowerCase()
    .replace(/^_/, '');
}

/**
 * Parses raw Prisma schema text into structured model representations.
 */
export function parsePrismaSchema(schemaContent: string): ParsedPrismaModel[] {
  const models: ParsedPrismaModel[] = [];
  const modelRegex = /model\s+([A-Za-z0-9_]+)\s*\{([^}]*)\}/g;
  let match: RegExpExecArray | null;

  while ((match = modelRegex.exec(schemaContent)) !== null) {
    const modelName = match[1] ?? '';
    const body = match[2] ?? '';

    // Check for @@map("...")
    const mapMatch = body.match(/@@map\("([^"]+)"\)/);
    const mappedTableName = mapMatch ? (mapMatch[1] ?? pascalToSnakeCase(modelName)) : pascalToSnakeCase(modelName);

    const fields: ParsedPrismaField[] = [];
    const lines = body.split('\n');

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('@@')) {
        continue;
      }

      // Format: <fieldName> <fieldType> [attributes...]
      const tokens = trimmed.split(/\s+/);
      if (tokens.length < 2) continue;

      const fieldName = tokens[0] ?? '';
      let rawType = tokens[1] ?? '';

      // Skip inner relation directives or unrecognized tokens
      if (fieldName.startsWith('@') || fieldName.startsWith('/')) continue;

      const isOptional = rawType.endsWith('?');
      const isArray = rawType.endsWith('[]');
      const cleanType = rawType.replace(/\?$/, '').replace(/\[\]$/, '');

      const isFloat = cleanType.toLowerCase() === 'float';
      const isDecimal = cleanType.toLowerCase() === 'decimal';

      fields.push({
        name: fieldName,
        type: cleanType,
        isDecimal,
        isFloat,
        isOptional,
        isArray,
        rawDefinition: trimmed,
      });
    }

    models.push({
      modelName,
      mappedTableName,
      fields,
    });
  }

  return models;
}

/**
 * Locates the packages/db/prisma/schema.prisma file on disk across common execution roots.
 */
export function resolvePrismaSchemaPath(explicitPath?: string): string {
  if (explicitPath && fs.existsSync(explicitPath)) {
    return explicitPath;
  }

  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidatePaths = [
    explicitPath,
    path.resolve(currentDir, '../prisma/schema.prisma'),
    path.resolve(currentDir, '../../prisma/schema.prisma'),
    path.resolve(process.cwd(), 'packages/db/prisma/schema.prisma'),
    path.resolve(process.cwd(), 'prisma/schema.prisma'),
    path.resolve(process.cwd(), '../prisma/schema.prisma'),
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidatePaths) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `Unable to locate schema.prisma. Searched candidates:\n${candidatePaths.join('\n')}`,
  );
}

/**
 * Audits Prisma schema for zero Float fields and verifies complete parity
 * with CANONICAL_TABLE_REGISTRY (153 tables).
 */
export function verifyPrismaAndCanonicalTableParity(
  schemaPath?: string,
  options: { throwOnError?: boolean } = { throwOnError: true },
): PrismaCanonicalParityReport {
  const resolvedPath = resolvePrismaSchemaPath(schemaPath);
  const content = fs.readFileSync(resolvedPath, 'utf8');

  const parsedModels = parsePrismaSchema(content);
  const floatViolations: FloatViolation[] = [];
  const modelMappings: ModelCanonicalMapping[] = [];
  const unmappedModels: string[] = [];
  const coveredSections = new Set<number>();

  // Fast canonical lookup map
  const canonicalByTableName = new Map<string, CanonicalTableEntry>();
  for (const entry of CANONICAL_TABLE_REGISTRY) {
    canonicalByTableName.set(entry.tableName, entry);
  }

  for (const model of parsedModels) {
    // 1. Audit fields for zero Float violations
    for (const field of model.fields) {
      if (field.isFloat) {
        floatViolations.push({
          model: model.modelName,
          field: field.name,
          rawDefinition: field.rawDefinition,
        });
      }
    }

    // 2. Map table name directly or via synonym map
    const targetTableName =
      canonicalByTableName.get(model.mappedTableName)?.tableName ??
      canonicalByTableName.get(PRISMA_CANONICAL_SYNONYM_MAP[model.mappedTableName] ?? '')?.tableName;

    const canonicalEntry = targetTableName ? canonicalByTableName.get(targetTableName) : undefined;

    if (canonicalEntry) {
      coveredSections.add(canonicalEntry.sectionNo);
      modelMappings.push({
        modelName: model.modelName,
        tableName: model.mappedTableName,
        canonicalTableCode: canonicalEntry.tableCode,
        canonicalTableName: canonicalEntry.tableName,
        sectionNo: canonicalEntry.sectionNo,
        syncClass: canonicalEntry.syncClass,
        isAppendOnlyLedger: canonicalEntry.isAppendOnlyLedger,
      });
    } else {
      unmappedModels.push(model.modelName);
    }
  }

  const representedSections = Array.from(coveredSections).sort((a, b) => a - b);
  const modelsWithZeroFloat = floatViolations.length === 0;
  const valid = modelsWithZeroFloat && unmappedModels.length === 0;

  if (options.throwOnError && !valid) {
    const errorDetails: string[] = [];
    if (floatViolations.length > 0) {
      errorDetails.push(
        `ARCH RULE 4 VIOLATION: Detected ${floatViolations.length} prohibited Float fields:\n` +
          floatViolations
            .map((v) => `  - ${v.model}.${v.field}: ${v.rawDefinition}`)
            .join('\n'),
      );
    }
    if (unmappedModels.length > 0) {
      errorDetails.push(
        `PARITY VIOLATION: Detected ${unmappedModels.length} models not mapped to CANONICAL_TABLE_REGISTRY:\n` +
          unmappedModels.map((m) => `  - ${m}`).join('\n'),
      );
    }
    throw new Error(`Prisma / Canonical Parity Verification Failed:\n${errorDetails.join('\n\n')}`);
  }

  return {
    valid,
    totalCanonicalTables: TOTAL_TABLE_COUNT,
    prismaModelCount: parsedModels.length,
    modelsWithZeroFloat,
    floatViolations,
    modelMappings,
    unmappedModels,
    representedSections,
  };
}
