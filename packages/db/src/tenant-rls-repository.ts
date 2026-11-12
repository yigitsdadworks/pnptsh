/**
 * @panoptesh/db - Wave 17A: Phase 1 Database Persistence & Tenant RLS Transaction Layer
 *
 * Implements:
 * 1. TenantRlsTransactionContext & withTenantRlsTransaction
 *    - Opens READ COMMITTED transaction as app_user
 *    - Enforces tenant, actor, and seller VKN session variables via SET LOCAL GUCs
 *    - Enforces strict append-only ledger immutability guard
 * 2. InMemorySqlBackedDatabaseClient
 *    - In-memory DatabaseQueryClient recording all executed queries
 *    - Multi-tenant partitioned table storage with deterministic RLS enforcement
 *    - GiST non-overlapping exclusion constraint checks (Unit day locks & 5D Spa slots)
 * 3. PanopteshOperationalRepository
 *    - Typed persistence across 5 core operational hospitality domains
 *    - Durable 4-saga state persistence & transactional outbox
 */

import type { DatabaseQueryClient } from './read-replica.js';
import { CANONICAL_TABLE_REGISTRY } from './canonical-table-registry.js';

// ============================================================================
// Types & Context Contracts
// ============================================================================

export interface TenantRlsTransactionContext {
  readonly tenantId: string; // UUID
  readonly actorId: string;
  readonly roleCode: string;
  readonly allowedVknIds: readonly string[];
  readonly allowedBlockIds?: readonly string[] | undefined;
  readonly allowedOutletIds?: readonly string[] | undefined;
  readonly stationId?: string | undefined;
}

export type OutboxChannel = 'LOGO_REST' | 'DUAL_KBS' | 'GIB_UBL_TR' | 'OTA_ARI';
export type OutboxStatus = 'PENDING' | 'TRANSMITTED_ACK' | 'QUARANTINED';

export type SagaType =
  | 'GMP3_FISCAL_SAGA'
  | 'GIB_LOGO_ETTN_SAGA'
  | 'KALE_KILIT_QUEUE_SAGA'
  | 'CAYMA_AFTER_UNLOCK_SAGA';

export type SagaStatus =
  | 'RUNNING'
  | 'COMPLETED'
  | 'COMPENSATING'
  | 'COMPENSATED_ROLLED_BACK';

export type WmsMovementType =
  | 'INBOUND_RECEIPT'
  | 'FEFO_PICK'
  | 'BUTCHERY_YIELD'
  | 'AVT_VARIANCE';

export interface UpsertReservationInput {
  readonly reservationId: string;
  readonly physicalUnitId: string;
  readonly stayDates: readonly string[];
  readonly guestProfileId: string;
  readonly sellerVknId: string;
  readonly status: string;
  readonly netRateTry: string;
}

export interface StayRecordInput {
  readonly stayId: string;
  readonly reservationId: string;
  readonly physicalUnitId: string;
  readonly occupancyStatus: string;
  readonly kbsStatus: string;
}

export interface FolioLedgerEntryInput {
  readonly entryId: string;
  readonly folioWindowId: string;
  readonly reservationId: string;
  readonly sellerVknId: string;
  readonly businessDate: string;
  readonly entryDirection: 'D' | 'C';
  readonly trxCode: string;
  readonly netAmountTry: string;
  readonly kdvAmountTry: string;
  readonly kvAmountTry: string;
  readonly grossAmountTry: string;
}

export interface NightAuditRunInput {
  readonly auditRunId: string;
  readonly businessDate: string;
  readonly sellerVknId: string;
  readonly trialBalanceDiffKurus: string;
  readonly status: string;
}

export interface PosCheckAndKdsTicketInput {
  readonly checkId: string;
  readonly ticketId: string;
  readonly outletId: string;
  readonly sellerVknId: string;
  readonly tableNumber: string;
  readonly tenderType: string;
  readonly grossAmountTry: string;
  readonly kdsStatus: string;
}

export interface WmsStockLedgerEntryInput {
  readonly ledgerEntryId: string;
  readonly warehouseId: string;
  readonly skuCode: string;
  readonly lotNumber: string;
  readonly movementType: WmsMovementType;
  readonly quantityDelta: string;
  readonly unitCostTry: string;
}

export interface SpaAppointmentSlotInput {
  readonly appointmentId: string;
  readonly roomId: string;
  readonly therapistId: string;
  readonly equipmentId?: string | undefined;
  readonly familyBathUnitId?: string | undefined;
  readonly startAtIso: string;
  readonly endAtIso: string;
  readonly guestId: string;
}

export interface DevremulkContractAndSenetInput {
  readonly contractId: string;
  readonly deedUnitId: string;
  readonly periodNo: number;
  readonly buyerProfileId: string;
  readonly signedAtIso: string;
  readonly coolingOffLockedUntilIso: string;
  readonly status: string;
  readonly senetCount: number;
}

export interface OutboxEventInput {
  readonly eventId: string;
  readonly channel: OutboxChannel;
  readonly idempotencyKey: string;
  readonly payloadJson: string;
  readonly status: OutboxStatus;
}

export interface DurableSagaStateInput {
  readonly sagaId: string;
  readonly sagaType: SagaType;
  readonly correlationKey: string;
  readonly currentStep: string;
  readonly status: SagaStatus;
  readonly statePayloadJson: string;
  readonly compensationLog?: readonly string[] | undefined;
}

// ============================================================================
// Errors
// ============================================================================

export class AppendOnlyLedgerMutationForbiddenError extends Error {
  readonly tableName?: string | undefined;
  readonly operation?: string | undefined;

  constructor(tableNameOrMessage: string, operation?: string | undefined) {
    const message = operation
      ? `Operation '${operation}' on append-only table '${tableNameOrMessage}' is strictly forbidden.`
      : `Mutation on append-only table is strictly forbidden: ${tableNameOrMessage}`;
    super(message);
    this.name = 'AppendOnlyLedgerMutationForbiddenError';
    this.tableName = tableNameOrMessage;
    this.operation = operation;
  }
}

export class GistExclusionConflictError extends Error {
  readonly tableName?: string | undefined;
  readonly conflictDetails?: Record<string, unknown> | undefined;

  constructor(
    message: string,
    tableName?: string | undefined,
    conflictDetails?: Record<string, unknown> | undefined
  ) {
    super(message);
    this.name = 'GistExclusionConflictError';
    this.tableName = tableName;
    this.conflictDetails = conflictDetails;
  }
}

// ============================================================================
// Append-Only Tables & Statement Validator
// ============================================================================

const REGISTRY_APPEND_ONLY_TABLES = CANONICAL_TABLE_REGISTRY
  .filter((t) => t.isAppendOnlyLedger)
  .map((t) => t.tableName.toLowerCase());

export const APPEND_ONLY_TABLES: ReadonlySet<string> = new Set([
  ...REGISTRY_APPEND_ONLY_TABLES,
  'folio_ledger_entry',
  'vuk_journal_entry_line',
  'usali_departmental_voucher',
  'wms_stock_ledger_entry',
  'wms_stock_movement_ledger',
  'kbs_transmission_log',
  'system_audit_merkle_log',
  'pos_fiscal_receipt_log',
]);

/**
 * Validates statements executed under app_user transaction context.
 * Blocks any UPDATE or DELETE operations targeting append-only ledger tables.
 */
export function validateAppUserStatement(sql: string): void {
  const cleanSql = sql
    .replace(/--.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim();

  if (!cleanSql) {
    return;
  }

  // Check for UPDATE statements
  const updateRegex = /\bUPDATE\s+(?:ONLY\s+)?([a-zA-Z0-9_".]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = updateRegex.exec(cleanSql)) !== null) {
    let rawTable = match[1]!.replace(/"/g, '').toLowerCase();
    if (rawTable.startsWith('public.')) {
      rawTable = rawTable.slice(7);
    }
    if (APPEND_ONLY_TABLES.has(rawTable)) {
      throw new AppendOnlyLedgerMutationForbiddenError(rawTable, 'UPDATE');
    }
  }

  // Check for DELETE statements
  const deleteRegex = /\bDELETE\s+(?:FROM\s+)?(?:ONLY\s+)?([a-zA-Z0-9_".]+)/gi;
  while ((match = deleteRegex.exec(cleanSql)) !== null) {
    let rawTable = match[1]!.replace(/"/g, '').toLowerCase();
    if (rawTable.startsWith('public.')) {
      rawTable = rawTable.slice(7);
    }
    if (APPEND_ONLY_TABLES.has(rawTable)) {
      throw new AppendOnlyLedgerMutationForbiddenError(rawTable, 'DELETE');
    }
  }

  // Check for TRUNCATE statements
  const truncateRegex = /\bTRUNCATE\s+(?:TABLE\s+)?([a-zA-Z0-9_".]+)/gi;
  while ((match = truncateRegex.exec(cleanSql)) !== null) {
    let rawTable = match[1]!.replace(/"/g, '').toLowerCase();
    if (rawTable.startsWith('public.')) {
      rawTable = rawTable.slice(7);
    }
    if (APPEND_ONLY_TABLES.has(rawTable)) {
      throw new AppendOnlyLedgerMutationForbiddenError(rawTable, 'TRUNCATE');
    }
  }
}

// ============================================================================
// withTenantRlsTransaction
// ============================================================================

/**
 * Executes a scoped callback within a READ COMMITTED PostgreSQL transaction
 * as role app_user with session-scoped GUCs for tenant, actor, and allowed VKNs.
 * Enforces an append-only ledger guard preventing UPDATE/DELETE on ledger tables.
 */
export async function withTenantRlsTransaction<T>(
  client: DatabaseQueryClient,
  context: TenantRlsTransactionContext,
  callback: (scopedClient: DatabaseQueryClient) => Promise<T>
): Promise<T> {
  if (!context.tenantId || typeof context.tenantId !== 'string' || context.tenantId.trim() === '') {
    throw new Error('TenantRlsTransactionContext requires a non-empty tenantId');
  }

  if (!context.actorId || typeof context.actorId !== 'string' || context.actorId.trim() === '') {
    throw new Error('TenantRlsTransactionContext requires a non-empty actorId');
  }

  await client.query('BEGIN TRANSACTION ISOLATION LEVEL READ COMMITTED;');

  try {
    await client.query('SET LOCAL ROLE app_user;');
    await client.query(`SET LOCAL app.current_tenant_id = '${context.tenantId}';`);
    await client.query(`SET LOCAL app.current_actor_id = '${context.actorId}';`);
    await client.query(`SET LOCAL app.allowed_vkn_ids = '${context.allowedVknIds.join(',')}';`);

    const scopedClient: DatabaseQueryClient = {
      query: async <R = unknown>(sql: string, params?: unknown[]): Promise<{ rows: R[] }> => {
        validateAppUserStatement(sql);
        return client.query<R>(sql, params);
      },
    };

    const result = await callback(scopedClient);
    await client.query('COMMIT;');
    return result;
  } catch (error) {
    await client.query('ROLLBACK;').catch(() => {});
    throw error;
  }
}

// ============================================================================
// Helper Utilities for In-Memory SQL Execution
// ============================================================================

function normalizeTableName(raw: string): string {
  let name = raw.replace(/"/g, '').trim().toLowerCase();
  if (name.startsWith('public.')) {
    name = name.slice(7);
  }
  return name;
}

function snakeToCamel(s: string): string {
  return s.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

function splitSqlValues(str: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuote = false;
  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    if (char === "'" && str[i - 1] !== '\\') {
      inQuote = !inQuote;
      current += char;
    } else if (char === ',' && !inQuote) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) {
    result.push(current.trim());
  }
  return result;
}

function evaluateWhereClause(
  row: Record<string, unknown>,
  whereClause: string,
  params?: unknown[]
): boolean {
  // Normalize whitespace
  const cleanWhere = whereClause.trim();
  if (!cleanWhere) return true;

  const conditions = cleanWhere.split(/\s+AND\s+/i);
  for (const cond of conditions) {
    const trimmed = cond.trim();
    if (!trimmed) continue;

    // Pattern 1: col = ANY($N::...[]) or col = ANY($N)
    const anyMatch = trimmed.match(/^([a-zA-Z0-9_]+)\s*=\s*ANY\s*\(\s*\$(\d+)(?:::[\w\[\]]+)?\s*\)$/i);
    if (anyMatch) {
      const col = anyMatch[1]!;
      const paramIdx = parseInt(anyMatch[2]!, 10) - 1;
      const paramVal = params ? params[paramIdx] : undefined;
      const rowVal = row[col] ?? row[snakeToCamel(col)];
      if (Array.isArray(paramVal)) {
        if (!paramVal.map(String).includes(String(rowVal))) {
          return false;
        }
      } else if (paramVal !== undefined) {
        if (String(rowVal) !== String(paramVal)) {
          return false;
        }
      }
      continue;
    }

    // Pattern 2: col = $N
    const paramMatch = trimmed.match(/^([a-zA-Z0-9_]+)\s*=\s*\$(\d+)$/);
    if (paramMatch) {
      const col = paramMatch[1]!;
      const paramIdx = parseInt(paramMatch[2]!, 10) - 1;
      const paramVal = params ? params[paramIdx] : undefined;
      const rowVal = row[col] ?? row[snakeToCamel(col)];
      if (String(rowVal) !== String(paramVal)) {
        return false;
      }
      continue;
    }

    // Pattern 3: col = 'literal' or col = literal
    const literalMatch = trimmed.match(/^([a-zA-Z0-9_]+)\s*=\s*['"]?([^'"]+)['"]?$/);
    if (literalMatch) {
      const col = literalMatch[1]!;
      const literalVal = literalMatch[2]!;
      const rowVal = row[col] ?? row[snakeToCamel(col)];
      if (String(rowVal) !== String(literalVal)) {
        return false;
      }
      continue;
    }
  }

  return true;
}

// ============================================================================
// InMemorySqlBackedDatabaseClient
// ============================================================================

/**
 * In-memory DatabaseQueryClient implementation.
 * - Records all executed SQL statements & parameters.
 * - Maintains tenant-partitioned table row maps.
 * - Enforces FORCE ROW LEVEL SECURITY (cross-tenant invisible reads, cross-tenant mutation blocks).
 * - Enforces PostgreSQL 16+ GiST exclusion constraint checks:
 *   a) unit_inventory_day_lock: (tenant_id, physical_unit_id, stay_date)
 *   b) spa_appointment_slot: 5D resource collision across overlapping [startAt, endAt) intervals
 */
export class InMemorySqlBackedDatabaseClient implements DatabaseQueryClient {
  public executedQueries: Array<{ sql: string; params?: unknown[] | undefined }> = [];
  public tables: Map<string, Map<string, Record<string, unknown>>> = new Map();

  public currentRole: string | null = null;
  public currentTenantId: string | null = null;
  public currentActorId: string | null = null;
  public allowedVknIds: string[] = [];

  constructor() {}

  public getTable(tableName: string): Map<string, Record<string, unknown>> {
    const normalized = normalizeTableName(tableName);
    let map = this.tables.get(normalized);
    if (!map) {
      map = new Map();
      this.tables.set(normalized, map);
    }
    return map;
  }

  public reset(): void {
    this.executedQueries = [];
    this.tables.clear();
    this.currentRole = null;
    this.currentTenantId = null;
    this.currentActorId = null;
    this.allowedVknIds = [];
  }

  public async query<T = unknown>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> {
    this.executedQueries.push(params !== undefined ? { sql, params } : { sql });

    const cleanSql = sql
      .replace(/--.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .trim();

    if (!cleanSql) {
      return { rows: [] };
    }

    // 1. Session & Transaction Control Statements
    if (/^BEGIN/i.test(cleanSql)) {
      return { rows: [] };
    }
    if (/^COMMIT/i.test(cleanSql)) {
      return { rows: [] };
    }
    if (/^ROLLBACK/i.test(cleanSql)) {
      return { rows: [] };
    }

    // 2. SET LOCAL Session Variables
    const setRoleMatch = cleanSql.match(/SET\s+LOCAL\s+ROLE\s+([a-zA-Z0-9_]+)/i);
    if (setRoleMatch) {
      this.currentRole = setRoleMatch[1]!;
      return { rows: [] };
    }

    const setTenantMatch = cleanSql.match(/SET\s+LOCAL\s+app\.current_tenant_id\s*=\s*'([^']*)'/i);
    if (setTenantMatch) {
      this.currentTenantId = setTenantMatch[1]!;
      return { rows: [] };
    }

    const setActorMatch = cleanSql.match(/SET\s+LOCAL\s+app\.current_actor_id\s*=\s*'([^']*)'/i);
    if (setActorMatch) {
      this.currentActorId = setActorMatch[1]!;
      return { rows: [] };
    }

    const setVknMatch = cleanSql.match(/SET\s+LOCAL\s+app\.allowed_vkn_ids\s*=\s*'([^']*)'/i);
    if (setVknMatch) {
      this.allowedVknIds = setVknMatch[1]!.split(',').filter(Boolean);
      return { rows: [] };
    }

    // 3. INSERT INTO
    const insertMatch = cleanSql.match(/INSERT\s+INTO\s+([a-zA-Z0-9_".]+)\s*\(([\s\S]*?)\)\s*VALUES\s*\(([\s\S]*?)\)(?:[\s\S]*)/i);
    if (insertMatch) {
      const tableName = normalizeTableName(insertMatch[1]!);
      const colTokens = insertMatch[2]!.split(',').map((c) => c.replace(/"/g, '').trim());
      const valTokens = splitSqlValues(insertMatch[3]!);

      const row: Record<string, unknown> = {};
      for (let i = 0; i < colTokens.length; i++) {
        const col = colTokens[i]!;
        const valToken = valTokens[i]?.trim() ?? '';

        if (/^\$(\d+)$/.test(valToken)) {
          const pIdx = parseInt(valToken.slice(1), 10) - 1;
          row[col] = params ? params[pIdx] : undefined;
        } else if (valToken.startsWith("'") && valToken.endsWith("'")) {
          row[col] = valToken.slice(1, -1).replace(/''/g, "'");
        } else if (valToken.toUpperCase() === 'NULL') {
          row[col] = null;
        } else if (valToken.toUpperCase() === 'TRUE') {
          row[col] = true;
        } else if (valToken.toUpperCase() === 'FALSE') {
          row[col] = false;
        } else {
          row[col] = valToken;
        }
      }

      // Enforce FORCE ROW LEVEL SECURITY on INSERT
      if (this.currentTenantId) {
        const rowTenant = row.tenant_id ?? row.tenantId;
        if (rowTenant !== undefined && rowTenant !== null && String(rowTenant) !== String(this.currentTenantId)) {
          throw new Error(
            `Row-level security violation: cannot insert row for tenant '${String(rowTenant)}' when app.current_tenant_id is '${this.currentTenantId}'`
          );
        }
        if (row.tenant_id === undefined) {
          row.tenant_id = this.currentTenantId;
        }
      }

      // Enforce GiST Non-Overlapping Exclusion Constraints
      this.enforceGistExclusions(tableName, row);

      // Store in memory table map with table-specific primary key resolution
      const tableMap = this.getTable(tableName);
      let rowKey: string;
      if (row.id) {
        rowKey = String(row.id);
      } else if (tableName === 'folio_ledger_entry' && row.entry_id) {
        rowKey = String(row.entry_id);
      } else if (tableName === 'promissory_senet_note' && row.senet_id) {
        rowKey = String(row.senet_id);
      } else if (tableName === 'timeshare_deed_contract' && row.contract_id) {
        rowKey = String(row.contract_id);
      } else if (tableName === 'reservation_master' && row.reservation_id) {
        rowKey = String(row.reservation_id);
      } else if (tableName === 'unit_inventory_day_lock') {
        rowKey = String(row.lock_id ?? `${String(row.physical_unit_id)}_${String(row.stay_date)}`);
      } else if (tableName === 'reservation_stay_occupant' && row.stay_id) {
        rowKey = String(row.stay_id);
      } else if (tableName === 'night_audit_run_log' && row.audit_run_id) {
        rowKey = String(row.audit_run_id);
      } else if (tableName === 'pos_check_header' && row.check_id) {
        rowKey = String(row.check_id);
      } else if (tableName === 'pos_kds_ticket_state' && row.ticket_id) {
        rowKey = String(row.ticket_id);
      } else if (tableName === 'wms_stock_ledger_entry' && row.ledger_entry_id) {
        rowKey = String(row.ledger_entry_id);
      } else if (tableName === 'spa_appointment_slot' && row.appointment_id) {
        rowKey = String(row.appointment_id);
      } else if (tableName === 'integration_transactional_outbox' && row.event_id) {
        rowKey = String(row.event_id);
      } else if (tableName === 'durable_saga_state' && row.saga_id) {
        rowKey = String(row.saga_id);
      } else {
        rowKey = String(
          row.entry_id ??
            row.senet_id ??
            row.lock_id ??
            row.stay_id ??
            row.ticket_id ??
            row.check_id ??
            row.ledger_entry_id ??
            row.appointment_id ??
            row.event_id ??
            row.saga_id ??
            row.audit_run_id ??
            row.contract_id ??
            row.reservation_id ??
            Math.random().toString()
        );
      }

      const existing = tableMap.get(rowKey);
      const merged = existing ? { ...existing, ...row } : row;
      tableMap.set(rowKey, merged);

      return { rows: [merged as T] };
    }

    // 4. SELECT
    const selectMatch = cleanSql.match(
      /SELECT\s+[\s\S]*?\s+FROM\s+([a-zA-Z0-9_".]+)(?:\s+WHERE\s+([\s\S]*?))?(?:\s+ORDER\s+BY|\s+LIMIT|;|$)/i
    );
    if (selectMatch) {
      const tableName = normalizeTableName(selectMatch[1]!);
      const whereClause = selectMatch[2];
      const tableMap = this.getTable(tableName);

      const matchedRows: T[] = [];
      for (const row of tableMap.values()) {
        // Enforce FORCE ROW LEVEL SECURITY on SELECT:
        // Rows belonging to other tenants are invisible!
        if (this.currentTenantId) {
          const rowTenant = row.tenant_id ?? row.tenantId;
          if (rowTenant !== undefined && rowTenant !== null && String(rowTenant) !== String(this.currentTenantId)) {
            continue;
          }
        }

        // Apply WHERE clause filters
        if (whereClause && !evaluateWhereClause(row, whereClause, params)) {
          continue;
        }

        matchedRows.push({ ...row } as T);
      }

      return { rows: matchedRows };
    }

    // 5. UPDATE
    const updateMatch = cleanSql.match(
      /UPDATE\s+([a-zA-Z0-9_".]+)\s+SET\s+([\s\S]*?)(?:\s+WHERE\s+([\s\S]*?))?(?:;|$)/i
    );
    if (updateMatch) {
      const tableName = normalizeTableName(updateMatch[1]!);
      if (APPEND_ONLY_TABLES.has(tableName)) {
        throw new AppendOnlyLedgerMutationForbiddenError(tableName, 'UPDATE');
      }

      const setClause = updateMatch[2]!;
      const whereClause = updateMatch[3];
      const tableMap = this.getTable(tableName);

      // Parse SET assignments
      const setAssignments = setClause.split(',').map((s) => s.trim());
      const updates: Record<string, unknown> = {};
      for (const assign of setAssignments) {
        const parts = assign.split('=').map((p) => p.trim());
        if (parts.length === 2) {
          const col = parts[0]!.replace(/"/g, '');
          const valToken = parts[1]!;
          if (/^\$(\d+)$/.test(valToken)) {
            const pIdx = parseInt(valToken.slice(1), 10) - 1;
            updates[col] = params ? params[pIdx] : undefined;
          } else if (valToken.startsWith("'") && valToken.endsWith("'")) {
            updates[col] = valToken.slice(1, -1).replace(/''/g, "'");
          } else {
            updates[col] = valToken;
          }
        }
      }

      const updatedRows: T[] = [];
      for (const [key, row] of tableMap.entries()) {
        // Enforce RLS: Cannot update rows from other tenants
        if (this.currentTenantId) {
          const rowTenant = row.tenant_id ?? row.tenantId;
          if (rowTenant !== undefined && rowTenant !== null && String(rowTenant) !== String(this.currentTenantId)) {
            continue;
          }
        }

        if (whereClause && !evaluateWhereClause(row, whereClause, params)) {
          continue;
        }

        const newRow = { ...row, ...updates };
        this.enforceGistExclusions(tableName, newRow, key);
        tableMap.set(key, newRow);
        updatedRows.push(newRow as T);
      }

      return { rows: updatedRows };
    }

    // 6. DELETE
    const deleteMatch = cleanSql.match(
      /DELETE\s+(?:FROM\s+)?([a-zA-Z0-9_".]+)(?:\s+WHERE\s+([\s\S]*?))?(?:;|$)/i
    );
    if (deleteMatch) {
      const tableName = normalizeTableName(deleteMatch[1]!);
      if (APPEND_ONLY_TABLES.has(tableName)) {
        throw new AppendOnlyLedgerMutationForbiddenError(tableName, 'DELETE');
      }

      const whereClause = deleteMatch[2];
      const tableMap = this.getTable(tableName);

      for (const [key, row] of [...tableMap.entries()]) {
        if (this.currentTenantId) {
          const rowTenant = row.tenant_id ?? row.tenantId;
          if (rowTenant !== undefined && rowTenant !== null && String(rowTenant) !== String(this.currentTenantId)) {
            continue;
          }
        }

        if (whereClause && !evaluateWhereClause(row, whereClause, params)) {
          continue;
        }

        tableMap.delete(key);
      }

      return { rows: [] };
    }

    return { rows: [] };
  }

  /**
   * Enforces PostgreSQL GiST exclusion checks in memory:
   * 1. unit_inventory_day_lock: EXCLUDE USING gist (tenant_id =, physical_unit_id =, stay_date =)
   * 2. spa_appointment_slot: 5D resource collision across overlapping [startAt, endAt)
   */
  private enforceGistExclusions(
    tableName: string,
    newRow: Record<string, unknown>,
    currentKey?: string
  ): void {
    // Check 1: unit_inventory_day_lock
    if (tableName === 'unit_inventory_day_lock') {
      const lockMap = this.getTable('unit_inventory_day_lock');
      const tenantId = String(newRow.tenant_id ?? newRow.tenantId ?? this.currentTenantId ?? '');
      const unitId = String(newRow.physical_unit_id ?? newRow.physicalUnitId ?? '');
      const stayDate = String(newRow.stay_date ?? newRow.stayDate ?? '');

      for (const [key, existing] of lockMap.entries()) {
        if (currentKey && key === currentKey) continue;

        const existTenant = String(existing.tenant_id ?? existing.tenantId ?? '');
        const existUnit = String(existing.physical_unit_id ?? existing.physicalUnitId ?? '');
        const existDate = String(existing.stay_date ?? existing.stayDate ?? '');

        if (existTenant === tenantId && existUnit === unitId && existDate === stayDate) {
          throw new GistExclusionConflictError(
            `GiST exclusion conflict on unit_inventory_day_lock: physical unit '${unitId}' is already locked for stay date '${stayDate}' (tenant '${tenantId}'). Double-booking prohibited.`,
            'unit_inventory_day_lock',
            { tenantId, physicalUnitId: unitId, stayDate }
          );
        }
      }
    }

    // Check 2: spa_appointment_slot & spa_appointment_booking
    if (tableName === 'spa_appointment_slot' || tableName === 'spa_appointment_booking') {
      const spaMap = this.getTable(tableName);
      const tenantId = String(newRow.tenant_id ?? newRow.tenantId ?? this.currentTenantId ?? '');
      const appointmentId = String(newRow.appointment_id ?? newRow.appointmentId ?? '');

      const startRaw = String(newRow.start_at_iso ?? newRow.startAtIso ?? newRow.start_at ?? newRow.appointment_start_ts ?? '');
      const endRaw = String(newRow.end_at_iso ?? newRow.endAtIso ?? newRow.end_at ?? newRow.appointment_end_ts ?? '');
      const newStart = Date.parse(startRaw);
      const newEnd = Date.parse(endRaw);

      if (Number.isNaN(newStart) || Number.isNaN(newEnd)) {
        return;
      }

      const newRoom = (newRow.room_id ?? newRow.roomId ?? newRow.cabin_id ?? '') as string;
      const newTherapist = (newRow.therapist_id ?? newRow.therapistId ?? newRow.therapist_user_id ?? '') as string;
      const newEquipment = (newRow.equipment_id ?? newRow.equipmentId ?? newRow.equipment_asset_id ?? '') as string;
      const newFamilyBath = (newRow.family_bath_unit_id ?? newRow.familyBathUnitId ?? '') as string;

      for (const [key, existing] of spaMap.entries()) {
        if (currentKey && key === currentKey) continue;
        const existApptId = String(existing.appointment_id ?? existing.appointmentId ?? '');
        if (appointmentId && existApptId && appointmentId === existApptId) continue;

        const existTenant = String(existing.tenant_id ?? existing.tenantId ?? '');
        if (existTenant !== tenantId) continue;

        const existStartRaw = String(
          existing.start_at_iso ?? existing.startAtIso ?? existing.start_at ?? existing.appointment_start_ts ?? ''
        );
        const existEndRaw = String(
          existing.end_at_iso ?? existing.endAtIso ?? existing.end_at ?? existing.appointment_end_ts ?? ''
        );
        const existStart = Date.parse(existStartRaw);
        const existEnd = Date.parse(existEndRaw);

        if (Number.isNaN(existStart) || Number.isNaN(existEnd)) continue;

        // Interval overlap: [startA, endA) and [startB, endB) overlap if startA < endB && startB < endA
        const intervalsOverlap = newStart < existEnd && existStart < newEnd;
        if (!intervalsOverlap) continue;

        const existRoom = (existing.room_id ?? existing.roomId ?? existing.cabin_id ?? '') as string;
        const existTherapist = (existing.therapist_id ?? existing.therapistId ?? existing.therapist_user_id ?? '') as string;
        const existEquipment = (existing.equipment_id ?? existing.equipmentId ?? existing.equipment_asset_id ?? '') as string;
        const existFamilyBath = (existing.family_bath_unit_id ?? existing.familyBathUnitId ?? '') as string;

        let conflictReason: string | null = null;
        if (newTherapist && existTherapist && newTherapist === existTherapist) {
          conflictReason = `therapist '${newTherapist}'`;
        } else if (newRoom && existRoom && newRoom === existRoom) {
          conflictReason = `room '${newRoom}'`;
        } else if (newEquipment && existEquipment && newEquipment === existEquipment) {
          conflictReason = `equipment '${newEquipment}'`;
        } else if (newFamilyBath && existFamilyBath && newFamilyBath === existFamilyBath) {
          conflictReason = `family bath unit '${newFamilyBath}'`;
        }

        if (conflictReason) {
          throw new GistExclusionConflictError(
            `GiST exclusion conflict on ${tableName}: 5D resource collision on ${conflictReason} across overlapping interval [${startRaw}, ${endRaw}) vs existing [${existStartRaw}, ${existEndRaw}).`,
            tableName,
            {
              tenantId,
              conflictReason,
              overlappingInterval: [startRaw, endRaw],
              conflictingInterval: [existStartRaw, existEndRaw],
            }
          );
        }
      }
    }
  }
}

// ============================================================================
// PanopteshOperationalRepository
// ============================================================================

/**
 * Repository providing typed, tenant-scoped persistence operations across
 * the 5 canonical hospitality domains:
 * 1. Reservations, Lock-Off DAG Inventory Locks & Stays
 * 2. Triple-Ledger N-Window Folios, Cashier & Night Audit
 * 3. POS Checks, Course KDS Tickets & WMS FEFO Stock Ledger
 * 4. 5D Thermal Spa Bookings, FTR Clinical Dossiers & Devremülk Contracts/Senet Vault
 * 5. Transactional Outbox & Durable 4-Saga State Persistence
 */
export class PanopteshOperationalRepository {
  constructor(private readonly client: DatabaseQueryClient) {}

  // --------------------------------------------------------------------------
  // Domain 1: Reservations, Lock-Off DAG Inventory Locks & Stays
  // --------------------------------------------------------------------------

  public async upsertReservationAndLockInventory(
    ctx: TenantRlsTransactionContext,
    input: UpsertReservationInput
  ): Promise<{ reservationId: string; lockedDatesCount: number }> {
    await this.client.query(
      `INSERT INTO reservation_master (
        tenant_id, reservation_id, physical_unit_id, guest_profile_id, seller_vkn_id, status, net_rate_try
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (reservation_id) DO UPDATE SET
        physical_unit_id = EXCLUDED.physical_unit_id,
        status = EXCLUDED.status,
        net_rate_try = EXCLUDED.net_rate_try;`,
      [
        ctx.tenantId,
        input.reservationId,
        input.physicalUnitId,
        input.guestProfileId,
        input.sellerVknId,
        input.status,
        input.netRateTry,
      ]
    );

    for (const stayDate of input.stayDates) {
      const lockId = `${input.reservationId}_${stayDate}`;
      await this.client.query(
        `INSERT INTO unit_inventory_day_lock (
          tenant_id, lock_id, physical_unit_id, stay_date, reservation_id
        ) VALUES ($1, $2, $3, $4, $5);`,
        [ctx.tenantId, lockId, input.physicalUnitId, stayDate, input.reservationId]
      );
    }

    return {
      reservationId: input.reservationId,
      lockedDatesCount: input.stayDates.length,
    };
  }

  public async listUnitInventoryLocks(
    ctx: TenantRlsTransactionContext,
    stayDates?: readonly string[]
  ): Promise<Array<Record<string, unknown>>> {
    if (stayDates && stayDates.length > 0) {
      const result = await this.client.query<Record<string, unknown>>(
        `SELECT * FROM unit_inventory_day_lock WHERE tenant_id = $1 AND stay_date = ANY($2::text[]);`,
        [ctx.tenantId, [...stayDates]]
      );
      return result.rows;
    }

    const result = await this.client.query<Record<string, unknown>>(
      `SELECT * FROM unit_inventory_day_lock WHERE tenant_id = $1;`,
      [ctx.tenantId]
    );
    return result.rows;
  }

  public async createOrUpdateStayRecord(
    ctx: TenantRlsTransactionContext,
    input: StayRecordInput
  ): Promise<{ stayId: string; status: string }> {
    await this.client.query(
      `INSERT INTO reservation_stay_occupant (
        tenant_id, stay_id, reservation_id, physical_unit_id, occupancy_status, kbs_status
      ) VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (stay_id) DO UPDATE SET
        occupancy_status = EXCLUDED.occupancy_status,
        kbs_status = EXCLUDED.kbs_status;`,
      [
        ctx.tenantId,
        input.stayId,
        input.reservationId,
        input.physicalUnitId,
        input.occupancyStatus,
        input.kbsStatus,
      ]
    );

    return {
      stayId: input.stayId,
      status: input.occupancyStatus,
    };
  }

  // --------------------------------------------------------------------------
  // Domain 2: Triple-Ledger N-Window Folios, Cashier & Night Audit
  // --------------------------------------------------------------------------

  public async appendFolioLedgerEntry(
    ctx: TenantRlsTransactionContext,
    input: FolioLedgerEntryInput
  ): Promise<{ entryId: string; folioWindowId: string }> {
    await this.client.query(
      `INSERT INTO folio_ledger_entry (
        tenant_id, entry_id, folio_window_id, reservation_id, seller_vkn_id, business_date, entry_direction, trx_code, net_amount_try, kdv_amount_try, kv_amount_try, gross_amount_try
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12);`,
      [
        ctx.tenantId,
        input.entryId,
        input.folioWindowId,
        input.reservationId,
        input.sellerVknId,
        input.businessDate,
        input.entryDirection,
        input.trxCode,
        input.netAmountTry,
        input.kdvAmountTry,
        input.kvAmountTry,
        input.grossAmountTry,
      ]
    );

    return {
      entryId: input.entryId,
      folioWindowId: input.folioWindowId,
    };
  }

  public async listFolioLedgerEntries(
    ctx: TenantRlsTransactionContext,
    folioWindowId: string
  ): Promise<Array<Record<string, unknown>>> {
    const result = await this.client.query<Record<string, unknown>>(
      `SELECT * FROM folio_ledger_entry WHERE tenant_id = $1 AND folio_window_id = $2;`,
      [ctx.tenantId, folioWindowId]
    );
    return result.rows;
  }

  public async recordNightAuditRun(
    ctx: TenantRlsTransactionContext,
    input: NightAuditRunInput
  ): Promise<{ auditRunId: string; status: string }> {
    await this.client.query(
      `INSERT INTO night_audit_run_log (
        tenant_id, audit_run_id, business_date, seller_vkn_id, trial_balance_diff_kurus, status
      ) VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (audit_run_id) DO UPDATE SET
        status = EXCLUDED.status,
        trial_balance_diff_kurus = EXCLUDED.trial_balance_diff_kurus;`,
      [
        ctx.tenantId,
        input.auditRunId,
        input.businessDate,
        input.sellerVknId,
        input.trialBalanceDiffKurus,
        input.status,
      ]
    );

    return {
      auditRunId: input.auditRunId,
      status: input.status,
    };
  }

  // --------------------------------------------------------------------------
  // Domain 3: POS Checks, Course KDS Tickets & WMS FEFO Stock Ledger
  // --------------------------------------------------------------------------

  public async savePosCheckAndKdsTicket(
    ctx: TenantRlsTransactionContext,
    input: PosCheckAndKdsTicketInput
  ): Promise<{ checkId: string; ticketId: string }> {
    await this.client.query(
      `INSERT INTO pos_check_header (
        tenant_id, check_id, outlet_id, seller_vkn_id, table_number, tender_type, gross_amount_try
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (check_id) DO UPDATE SET
        tender_type = EXCLUDED.tender_type,
        gross_amount_try = EXCLUDED.gross_amount_try;`,
      [
        ctx.tenantId,
        input.checkId,
        input.outletId,
        input.sellerVknId,
        input.tableNumber,
        input.tenderType,
        input.grossAmountTry,
      ]
    );

    await this.client.query(
      `INSERT INTO pos_kds_ticket_state (
        tenant_id, ticket_id, check_id, outlet_id, kds_status
      ) VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (ticket_id) DO UPDATE SET
        kds_status = EXCLUDED.kds_status;`,
      [ctx.tenantId, input.ticketId, input.checkId, input.outletId, input.kdsStatus]
    );

    return {
      checkId: input.checkId,
      ticketId: input.ticketId,
    };
  }

  public async appendWmsStockLedgerEntry(
    ctx: TenantRlsTransactionContext,
    input: WmsStockLedgerEntryInput
  ): Promise<{ ledgerEntryId: string }> {
    await this.client.query(
      `INSERT INTO wms_stock_ledger_entry (
        tenant_id, ledger_entry_id, warehouse_id, sku_code, lot_number, movement_type, quantity_delta, unit_cost_try
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
      [
        ctx.tenantId,
        input.ledgerEntryId,
        input.warehouseId,
        input.skuCode,
        input.lotNumber,
        input.movementType,
        input.quantityDelta,
        input.unitCostTry,
      ]
    );

    return {
      ledgerEntryId: input.ledgerEntryId,
    };
  }

  // --------------------------------------------------------------------------
  // Domain 4: 5D Thermal Spa Bookings, FTR Clinical Dossiers & Devremülk Contracts/Senet Vault
  // --------------------------------------------------------------------------

  public async bookSpaAppointmentSlot(
    ctx: TenantRlsTransactionContext,
    input: SpaAppointmentSlotInput
  ): Promise<{ appointmentId: string }> {
    await this.client.query(
      `INSERT INTO spa_appointment_slot (
        tenant_id, appointment_id, room_id, therapist_id, equipment_id, family_bath_unit_id, start_at_iso, end_at_iso, guest_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9);`,
      [
        ctx.tenantId,
        input.appointmentId,
        input.roomId,
        input.therapistId,
        input.equipmentId ?? null,
        input.familyBathUnitId ?? null,
        input.startAtIso,
        input.endAtIso,
        input.guestId,
      ]
    );

    return {
      appointmentId: input.appointmentId,
    };
  }

  public async upsertDevremulkContractAndSenet(
    ctx: TenantRlsTransactionContext,
    input: DevremulkContractAndSenetInput
  ): Promise<{ contractId: string; senetGenerated: number }> {
    await this.client.query(
      `INSERT INTO timeshare_deed_contract (
        tenant_id, contract_id, deed_unit_id, period_no, buyer_profile_id, signed_at_iso, cooling_off_locked_until_iso, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (contract_id) DO UPDATE SET
        status = EXCLUDED.status,
        cooling_off_locked_until_iso = EXCLUDED.cooling_off_locked_until_iso;`,
      [
        ctx.tenantId,
        input.contractId,
        input.deedUnitId,
        input.periodNo,
        input.buyerProfileId,
        input.signedAtIso,
        input.coolingOffLockedUntilIso,
        input.status,
      ]
    );

    for (let i = 1; i <= input.senetCount; i++) {
      const senetId = `${input.contractId}_senet_${i}`;
      await this.client.query(
        `INSERT INTO promissory_senet_note (
          tenant_id, senet_id, contract_id, period_no, installment_number, status
        ) VALUES ($1, $2, $3, $4, $5, $6);`,
        [ctx.tenantId, senetId, input.contractId, input.periodNo, String(i), 'ACTIVE']
      );
    }

    return {
      contractId: input.contractId,
      senetGenerated: input.senetCount,
    };
  }

  // --------------------------------------------------------------------------
  // Domain 5: Transactional Outbox & Durable 4-Saga State Persistence
  // --------------------------------------------------------------------------

  public async enqueueOutboxEvent(
    ctx: TenantRlsTransactionContext,
    input: OutboxEventInput
  ): Promise<{ eventId: string; status: string }> {
    await this.client.query(
      `INSERT INTO integration_transactional_outbox (
        tenant_id, event_id, channel, idempotency_key, payload_json, status
      ) VALUES ($1, $2, $3, $4, $5, $6);`,
      [
        ctx.tenantId,
        input.eventId,
        input.channel,
        input.idempotencyKey,
        input.payloadJson,
        input.status,
      ]
    );

    return {
      eventId: input.eventId,
      status: input.status,
    };
  }

  public async listPendingOutboxEvents(
    ctx: TenantRlsTransactionContext,
    channel?: string
  ): Promise<Array<Record<string, unknown>>> {
    if (channel) {
      const result = await this.client.query<Record<string, unknown>>(
        `SELECT * FROM integration_transactional_outbox WHERE tenant_id = $1 AND status = 'PENDING' AND channel = $2;`,
        [ctx.tenantId, channel]
      );
      return result.rows;
    }

    const result = await this.client.query<Record<string, unknown>>(
      `SELECT * FROM integration_transactional_outbox WHERE tenant_id = $1 AND status = 'PENDING';`,
      [ctx.tenantId]
    );
    return result.rows;
  }

  public async upsertDurableSagaState(
    ctx: TenantRlsTransactionContext,
    input: DurableSagaStateInput
  ): Promise<{ sagaId: string; status: string; currentStep: string }> {
    const compensationJson = JSON.stringify(input.compensationLog ?? []);

    await this.client.query(
      `INSERT INTO durable_saga_state (
        tenant_id, saga_id, saga_type, correlation_key, current_step, status, state_payload_json, compensation_log_json
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (saga_id) DO UPDATE SET
        current_step = EXCLUDED.current_step,
        status = EXCLUDED.status,
        state_payload_json = EXCLUDED.state_payload_json,
        compensation_log_json = EXCLUDED.compensation_log_json;`,
      [
        ctx.tenantId,
        input.sagaId,
        input.sagaType,
        input.correlationKey,
        input.currentStep,
        input.status,
        input.statePayloadJson,
        compensationJson,
      ]
    );

    return {
      sagaId: input.sagaId,
      status: input.status,
      currentStep: input.currentStep,
    };
  }

  public async getDurableSagaState(
    ctx: TenantRlsTransactionContext,
    sagaId: string
  ): Promise<Record<string, unknown> | null> {
    const result = await this.client.query<Record<string, unknown>>(
      `SELECT * FROM durable_saga_state WHERE tenant_id = $1 AND saga_id = $2;`,
      [ctx.tenantId, sagaId]
    );

    return result.rows[0] ?? null;
  }
}
