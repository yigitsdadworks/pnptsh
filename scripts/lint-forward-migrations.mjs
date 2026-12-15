import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FROZEN_BASE_SQL_FILES = [
  '001_extensions.sql',
  '002_canonical_base_tables.sql',
  '003_prisma_indexes.sql',
  '004_canonical_constraints_rls.sql',
];

const PROTECTED_LEDGER_AUDIT_TABLE_RE =
  /(?:folio_ledger_entry|ledger|audit|night_audit|gl_journal|e_document_outbox|integration_transactional_outbox)/i;

const DYNAMIC_BASE_GENERATOR_PATTERNS = [
  /\bbuildEnumsDdlFromPrismaSchema\b/,
  /\bbuildBaseTablesDdlFromPrismaSchema\b/,
  /\bbuildIndexesAndForeignKeysDdlFromPrismaSchema\b/,
  /\bbuildCanonicalConstraintsSql\b/,
  /rebuild-test-db\.mjs/,
];

export function stripSqlComments(rawSql) {
  return rawSql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\r\n]*/g, ' ');
}

export function lintForwardMigrationSql(fileName, rawSql) {
  const violations = [];
  const stripped = stripSqlComments(rawSql);
  const statements = stripped
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const stmt of statements) {
    // Rule 1: Unbounded destructive DELETE FROM on ledger/audit/night-audit tables
    const deleteMatch = stmt.match(
      /\bDELETE\s+FROM\s+(?:ONLY\s+)?(?:public\.)?"?([a-z0-9_]+)"?/i,
    );
    if (deleteMatch) {
      const tableName = deleteMatch[1];
      if (PROTECTED_LEDGER_AUDIT_TABLE_RE.test(tableName)) {
        const afterDelete = stmt.slice(deleteMatch.index + deleteMatch[0].length);
        const hasWhere = /\bWHERE\b/i.test(afterDelete);
        const hasTautologyWhere =
          /\bWHERE\s+(?:TRUE|1\s*=\s*1|'1'\s*=\s*'1')\s*$/i.test(afterDelete.trim());
        if (!hasWhere || hasTautologyWhere) {
          violations.push(
            `${fileName}: Unbounded destructive DELETE FROM '${tableName}' is forbidden on ledger/audit/night-audit tables.`,
          );
        }
      }
    }

    // Rule 2: Arbitrary SELECT ... FROM public.legal_entity_vkn ... LIMIT 1 without entity_role & ORDER BY
    const vknSelectMatches = stmt.matchAll(
      /\bSELECT\b[\s\S]*?\bFROM\s+(?:public\.)?"?legal_entity_vkn"?\b[\s\S]*?\bLIMIT\s+1\b/gi,
    );
    for (const match of vknSelectMatches) {
      const clause = match[0];
      const hasEntityRole = /\bentity_role\b/i.test(clause);
      const hasOrderBy = /\bORDER\s+BY\b/i.test(clause);
      if (!hasEntityRole || !hasOrderBy) {
        violations.push(
          `${fileName}: Arbitrary SELECT FROM public.legal_entity_vkn ... LIMIT 1 must specify both entity_role filter and deterministic ORDER BY.`,
        );
      }
    }

    // Rule 3 (CUTOVER-09 / O-P2-7): Reject silent UPDATE reservation_master SET assigned_unit_id = NULL
    // in migrations >= 052 unless accompanied by an explicit audit_trail_events INSERT.
    const migrationNumMatch = fileName.match(/^(\d{3})_/);
    const migrationNum = migrationNumMatch ? Number(migrationNumMatch[1]) : null;
    if (migrationNum === null || migrationNum >= 52) {
      const silentUnassignMatch = stmt.match(
        /\bUPDATE\s+(?:ONLY\s+)?(?:public\.)?"?reservation_master"?\b[\s\S]*?\bSET\b[\s\S]*?\bassigned_unit_id\s*=\s*NULL\b/i,
      );
      if (silentUnassignMatch) {
        const hasAuditInsert = /\bINSERT\s+INTO\s+(?:public\.)?"?audit_trail_events"?\b/i.test(
          stripped,
        );
        if (!hasAuditInsert) {
          violations.push(
            `${fileName}: Silent UPDATE public.reservation_master SET assigned_unit_id = NULL in migrations >= 052 is forbidden without an explicit INSERT INTO public.audit_trail_events audit record.`,
          );
        }
      }
    }
  }

  return violations;
}

export function lintFrozenBaseMigrations(repoRoot, options = {}) {
  const violations = [];
  const baseDir = path.join(repoRoot, 'packages/db/sql/base');

  for (const baseFile of FROZEN_BASE_SQL_FILES) {
    const fullPath = path.join(baseDir, baseFile);
    if (!fs.existsSync(fullPath)) {
      violations.push(`Missing frozen static base migration snapshot: packages/db/sql/base/${baseFile}`);
      continue;
    }
    const content = fs.readFileSync(fullPath, 'utf8').trim();
    if (content.length === 0) {
      violations.push(`Frozen static base migration snapshot is empty: packages/db/sql/base/${baseFile}`);
    }
  }

  const migrateScriptContent =
    options.migrateScriptContent ??
    fs.readFileSync(path.join(repoRoot, 'scripts/migrate-prod-db.mjs'), 'utf8');

  for (const pattern of DYNAMIC_BASE_GENERATOR_PATTERNS) {
    if (pattern.test(migrateScriptContent)) {
      violations.push(
        `scripts/migrate-prod-db.mjs contains forbidden dynamic Prisma/JS generator reference (${pattern}) inside steps 001-004.`,
      );
    }
  }

  for (const baseFile of FROZEN_BASE_SQL_FILES) {
    if (!migrateScriptContent.includes(`packages/db/sql/base/${baseFile}`)) {
      violations.push(
        `scripts/migrate-prod-db.mjs does not reference frozen base SQL file packages/db/sql/base/${baseFile}.`,
      );
    }
  }

  return violations;
}

export function runForwardMigrationLintGate(repoRoot, options = {}) {
  const minMigrationNumber = options.minMigrationNumber ?? 47;
  const sqlDir = path.join(repoRoot, 'packages/db/sql');
  const allFiles = fs
    .readdirSync(sqlDir)
    .filter((f) => /^\d{3}_.*\.sql$/.test(f))
    .sort();

  const scannedFiles = [];
  const violations = [];

  for (const fileName of allFiles) {
    const num = Number(fileName.slice(0, 3));
    if (num < minMigrationNumber) continue;
    scannedFiles.push(fileName);
    const rawSql = fs.readFileSync(path.join(sqlDir, fileName), 'utf8');
    violations.push(...lintForwardMigrationSql(fileName, rawSql));
  }

  violations.push(...lintFrozenBaseMigrations(repoRoot, options));

  return {
    passed: violations.length === 0,
    scannedFiles,
    violations,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const result = runForwardMigrationLintGate(repoRoot);
  if (!result.passed) {
    for (const violation of result.violations) {
      console.error(`[CUTOVER-09 FAIL] ${violation}`);
    }
    process.exitCode = 1;
  } else {
    console.log(
      `[CUTOVER-09 PASS] Forward migration lint passed (${result.scannedFiles.length} SQL files + frozen base 001-004).`,
    );
  }
}
