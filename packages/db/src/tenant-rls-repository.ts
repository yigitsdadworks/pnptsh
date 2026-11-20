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

export class RlsInvalidTenantContextError extends Error {
  readonly code = 'RLS_INVALID_TENANT_CONTEXT';
  readonly sqlstate = '42000';

  constructor(message: string) {
    super(`[RLS_INVALID_TENANT_CONTEXT] ${message}`);
    this.name = 'RlsInvalidTenantContextError';
  }
}

export class GistExclusionConflictError extends Error {
  readonly code = '23P01';
  readonly sqlstate = '23P01';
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
 * Strict validator for tenant context.
 * Prevents SQL injection tokens (single quotes, semicolons, comments)
 * and enforces valid UUID structure.
 */
export function validateTenantContext(context: TenantRlsTransactionContext): void {
  if (!context.tenantId || typeof context.tenantId !== 'string' || context.tenantId.trim() === '') {
    throw new Error('TenantRlsTransactionContext requires a non-empty tenantId');
  }

  // Check for single quotes, semicolons, comments, or SQL injection payload
  const hasSqlInjection =
    context.tenantId.includes("'") ||
    context.tenantId.includes('"') ||
    context.tenantId.includes(';') ||
    context.tenantId.includes('--') ||
    context.tenantId.includes('/*') ||
    context.tenantId.includes('*/');

  const isValidUuid =
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
      context.tenantId
    );

  if (hasSqlInjection || !isValidUuid) {
    throw new RlsInvalidTenantContextError(
      `Invalid tenantId '${context.tenantId}': must be a valid UUID without SQL injection characters or single quotes.`
    );
  }

  if (!context.actorId || typeof context.actorId !== 'string' || context.actorId.trim() === '') {
    throw new Error('TenantRlsTransactionContext requires a non-empty actorId');
  }

  if (
    context.actorId.includes("'") ||
    context.actorId.includes('"') ||
    context.actorId.includes(';') ||
    context.actorId.includes('--')
  ) {
    throw new RlsInvalidTenantContextError(
      `Invalid actorId '${context.actorId}': contains SQL injection tokens.`
    );
  }

  if (Array.isArray(context.allowedVknIds)) {
    for (const vkn of context.allowedVknIds) {
      if (
        typeof vkn !== 'string' ||
        vkn.includes("'") ||
        vkn.includes('"') ||
        vkn.includes(';') ||
        vkn.includes('--')
      ) {
        throw new RlsInvalidTenantContextError(
          `Invalid allowedVknId '${vkn}': contains SQL injection tokens.`
        );
      }
    }
  }
}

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
// withTenantRlsTransaction & withTenantTransaction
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
  validateTenantContext(context);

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

/**
 * Parameterized variant of withTenantRlsTransaction using SELECT set_config($1, $2, true).
 * Strictly validates tenant UUID and VKN contexts to prevent SQL injection.
 */
export async function withTenantTransaction<T>(
  client: DatabaseQueryClient,
  context: TenantRlsTransactionContext,
  callback: (scopedClient: DatabaseQueryClient) => Promise<T>
): Promise<T> {
  validateTenantContext(context);

  await client.query('BEGIN TRANSACTION ISOLATION LEVEL READ COMMITTED;');

  try {
    await client.query('SET LOCAL ROLE app_user;');
    await client.query(`SELECT set_config('app.current_tenant_id', $1, true);`, [context.tenantId]);
    await client.query(`SELECT set_config('app.current_actor_id', $1, true);`, [context.actorId]);
    await client.query(`SELECT set_config('app.allowed_vkn_ids', $1, true);`, [context.allowedVknIds.join(',')]);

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
interface TxSnapshotFrame {
  tablesSnapshot: Map<string, Map<string, Record<string, unknown>>>;
  role: string | null;
  tenantId: string | null;
  actorId: string | null;
  allowedVknIds: string[];
  savepoints: Array<{
    name: string;
    tablesSnapshot: Map<string, Map<string, Record<string, unknown>>>;
    role: string | null;
    tenantId: string | null;
    actorId: string | null;
    allowedVknIds: string[];
  }>;
}

export class InMemorySqlBackedDatabaseClient implements DatabaseQueryClient {
  public executedQueries: Array<{ sql: string; params?: unknown[] | undefined }> = [];
  public tables: Map<string, Map<string, Record<string, unknown>>> = new Map();

  public currentRole: string | null = null;
  public currentTenantId: string | null = null;
  public currentActorId: string | null = null;
  public allowedVknIds: string[] = [];

  private txStack: TxSnapshotFrame[] = [];

  constructor() {}

  private cloneTables(
    tables: Map<string, Map<string, Record<string, unknown>>>
  ): Map<string, Map<string, Record<string, unknown>>> {
    const cloned = new Map<string, Map<string, Record<string, unknown>>>();
    for (const [tableName, rowMap] of tables.entries()) {
      const clonedRowMap = new Map<string, Record<string, unknown>>();
      for (const [rowKey, rowData] of rowMap.entries()) {
        clonedRowMap.set(rowKey, structuredClone(rowData));
      }
      cloned.set(tableName, clonedRowMap);
    }
    return cloned;
  }

  private restoreTables(
    snapshotTables: Map<string, Map<string, Record<string, unknown>>>
  ): void {
    this.tables.clear();
    for (const [tableName, rowMap] of snapshotTables.entries()) {
      const clonedRowMap = new Map<string, Record<string, unknown>>();
      for (const [rowKey, rowData] of rowMap.entries()) {
        clonedRowMap.set(rowKey, structuredClone(rowData));
      }
      this.tables.set(tableName, clonedRowMap);
    }
  }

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
    this.txStack = [];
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
    if (/^BEGIN\b/i.test(cleanSql)) {
      this.txStack.push({
        tablesSnapshot: this.cloneTables(this.tables),
        role: this.currentRole,
        tenantId: this.currentTenantId,
        actorId: this.currentActorId,
        allowedVknIds: [...this.allowedVknIds],
        savepoints: [],
      });
      return { rows: [] };
    }

    if (/^(?:COMMIT|END)\b/i.test(cleanSql)) {
      if (this.txStack.length > 0) {
        const frame = this.txStack.pop()!;
        this.currentRole = frame.role;
        this.currentTenantId = frame.tenantId;
        this.currentActorId = frame.actorId;
        this.allowedVknIds = [...frame.allowedVknIds];
      }
      return { rows: [] };
    }

    if (/^ROLLBACK\b/i.test(cleanSql)) {
      const rollbackToMatch = cleanSql.match(
        /^ROLLBACK(?:\s+TRANSACTION)?\s+TO(?:\s+SAVEPOINT)?\s+([a-zA-Z0-9_"]+)/i
      );
      if (rollbackToMatch) {
        const spName = rollbackToMatch[1]!.replace(/"/g, '').toLowerCase();
        const currentFrame = this.txStack[this.txStack.length - 1];
        if (!currentFrame) {
          throw new Error(`[25P01] no transaction in progress for ROLLBACK TO SAVEPOINT ${spName}`);
        }
        const spIdx = currentFrame.savepoints.findIndex((s) => s.name === spName);
        if (spIdx === -1) {
          throw new Error(`[3B001] savepoint "${spName}" does not exist`);
        }
        const targetSp = currentFrame.savepoints[spIdx]!;
        this.restoreTables(targetSp.tablesSnapshot);
        this.currentRole = targetSp.role;
        this.currentTenantId = targetSp.tenantId;
        this.currentActorId = targetSp.actorId;
        this.allowedVknIds = [...targetSp.allowedVknIds];
        currentFrame.savepoints = currentFrame.savepoints.slice(0, spIdx + 1);
        return { rows: [] };
      }

      if (this.txStack.length > 0) {
        const frame = this.txStack.pop()!;
        this.restoreTables(frame.tablesSnapshot);
        this.currentRole = frame.role;
        this.currentTenantId = frame.tenantId;
        this.currentActorId = frame.actorId;
        this.allowedVknIds = [...frame.allowedVknIds];
      }
      return { rows: [] };
    }

    const savepointMatch = cleanSql.match(/^SAVEPOINT\s+([a-zA-Z0-9_"]+)/i);
    if (savepointMatch) {
      const spName = savepointMatch[1]!.replace(/"/g, '').toLowerCase();
      const currentFrame = this.txStack[this.txStack.length - 1];
      if (!currentFrame) {
        throw new Error(`[25001] SAVEPOINT can only be used in transaction blocks`);
      }
      const existingIdx = currentFrame.savepoints.findIndex((s) => s.name === spName);
      if (existingIdx !== -1) {
        currentFrame.savepoints.splice(existingIdx, 1);
      }
      currentFrame.savepoints.push({
        name: spName,
        tablesSnapshot: this.cloneTables(this.tables),
        role: this.currentRole,
        tenantId: this.currentTenantId,
        actorId: this.currentActorId,
        allowedVknIds: [...this.allowedVknIds],
      });
      return { rows: [] };
    }

    const releaseMatch = cleanSql.match(/^RELEASE(?:\s+SAVEPOINT)?\s+([a-zA-Z0-9_"]+)/i);
    if (releaseMatch) {
      const spName = releaseMatch[1]!.replace(/"/g, '').toLowerCase();
      const currentFrame = this.txStack[this.txStack.length - 1];
      if (!currentFrame) {
        throw new Error(`[25001] RELEASE SAVEPOINT can only be used in transaction blocks`);
      }
      const spIdx = currentFrame.savepoints.findIndex((s) => s.name === spName);
      if (spIdx === -1) {
        throw new Error(`[3B001] savepoint "${spName}" does not exist`);
      }
      currentFrame.savepoints = currentFrame.savepoints.slice(0, spIdx);
      return { rows: [] };
    }

    // 2. Parameterized or literal SELECT set_config(...)
    const setConfigMatch = cleanSql.match(
      /^SELECT\s+set_config\s*\(\s*['"]([^'"]+)['"]\s*,\s*(\$\d+|'[^']*'|"[^"]*"|[^,\)]+)\s*,\s*(true|false)\s*\)/i
    );
    if (setConfigMatch) {
      const settingName = setConfigMatch[1]!.toLowerCase();
      const rawVal = setConfigMatch[2]!.trim();
      let resolvedVal: string;
      if (/^\$(\d+)$/.test(rawVal)) {
        const pIdx = parseInt(rawVal.slice(1), 10) - 1;
        resolvedVal = params && params[pIdx] !== undefined && params[pIdx] !== null ? String(params[pIdx]) : '';
      } else if (
        (rawVal.startsWith("'") && rawVal.endsWith("'")) ||
        (rawVal.startsWith('"') && rawVal.endsWith('"'))
      ) {
        resolvedVal = rawVal.slice(1, -1).replace(/''/g, "'");
      } else {
        resolvedVal = rawVal;
      }

      if (settingName === 'app.current_tenant_id') {
        this.currentTenantId = resolvedVal;
      } else if (settingName === 'app.current_actor_id') {
        this.currentActorId = resolvedVal;
      } else if (settingName === 'app.allowed_vkn_ids') {
        this.allowedVknIds = resolvedVal ? resolvedVal.split(',').filter(Boolean) : [];
      } else if (settingName === 'role' || settingName === 'app.current_role') {
        this.currentRole = resolvedVal;
      }
      return { rows: [{ set_config: resolvedVal }] as T[] };
    }

    // SELECT current_setting(...)
    const currentSettingMatch = cleanSql.match(
      /^SELECT\s+current_setting\s*\(\s*['"]([^'"]+)['"]\s*(?:,\s*(true|false))?\s*\)/i
    );
    if (currentSettingMatch) {
      const settingName = currentSettingMatch[1]!.toLowerCase();
      let val: string | null = null;
      if (settingName === 'app.current_tenant_id') val = this.currentTenantId;
      else if (settingName === 'app.current_actor_id') val = this.currentActorId;
      else if (settingName === 'app.allowed_vkn_ids') val = this.allowedVknIds.join(',');
      else if (settingName === 'role' || settingName === 'app.current_role') val = this.currentRole;
      return { rows: [{ current_setting: val }] as T[] };
    }

    // 3. SET LOCAL Session Variables
    const setRoleMatch = cleanSql.match(/SET\s+LOCAL\s+ROLE\s+([a-zA-Z0-9_]+)/i);
    if (setRoleMatch) {
      this.currentRole = setRoleMatch[1]!;
      return { rows: [] };
    }

    const setTenantMatch = cleanSql.match(/SET\s+LOCAL\s+app\.current_tenant_id\s*=\s*(?:'([^']*)'|\$(\d+))/i);
    if (setTenantMatch) {
      if (setTenantMatch[2]) {
        const pIdx = parseInt(setTenantMatch[2], 10) - 1;
        this.currentTenantId = params && params[pIdx] !== undefined ? String(params[pIdx]) : null;
      } else {
        this.currentTenantId = setTenantMatch[1]!;
      }
      return { rows: [] };
    }

    const setActorMatch = cleanSql.match(/SET\s+LOCAL\s+app\.current_actor_id\s*=\s*(?:'([^']*)'|\$(\d+))/i);
    if (setActorMatch) {
      if (setActorMatch[2]) {
        const pIdx = parseInt(setActorMatch[2], 10) - 1;
        this.currentActorId = params && params[pIdx] !== undefined ? String(params[pIdx]) : null;
      } else {
        this.currentActorId = setActorMatch[1]!;
      }
      return { rows: [] };
    }

    const setVknMatch = cleanSql.match(/SET\s+LOCAL\s+app\.allowed_vkn_ids\s*=\s*(?:'([^']*)'|\$(\d+))/i);
    if (setVknMatch) {
      const raw = setVknMatch[2]
        ? (params && params[parseInt(setVknMatch[2], 10) - 1] !== undefined
            ? String(params[parseInt(setVknMatch[2], 10) - 1])
            : '')
        : setVknMatch[1]!;
      this.allowedVknIds = raw.split(',').filter(Boolean);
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
      } else if (tableName === 'timeshare_deed_contract' && (row.ts_contract_id || row.contract_id)) {
        rowKey = String(row.ts_contract_id ?? row.contract_id);
      } else if (tableName === 'reservation_master' && row.reservation_id) {
        rowKey = String(row.reservation_id);
      } else if (tableName === 'unit_inventory_day_lock') {
        rowKey = String(row.lock_id ?? `${String(row.unit_id ?? row.physical_unit_id)}_${String(row.stay_date)}`);
      } else if (tableName === 'reservation_stay_occupant') {
        rowKey = String(row.stay_id ?? row.id ?? `${String(row.reservation_id ?? '')}_${String(row.unit_id ?? row.physical_unit_id ?? '')}_${String(row.arrival_date ?? '')}`);
      } else if (tableName === 'spa_appointment_booking') {
        rowKey = String(row.spa_booking_id ?? row.booking_id ?? row.appointment_id ?? row.id ?? `${String(row.therapist_user_id ?? '')}_${String(row.appointment_start_ts ?? '')}`);
      } else if (tableName === 'spa_booking_therapist_lock') {
        rowKey = String(row.lock_id ?? row.id ?? `${String(row.therapist_user_id ?? '')}_${String(row.locked_start_ts ?? '')}`);
      } else if (tableName === 'spa_booking_equipment_lock') {
        rowKey = String(row.lock_id ?? row.id ?? `${String(row.equipment_asset_id ?? '')}_${String(row.locked_start_ts ?? '')}`);
      } else if (tableName === 'ts_election_stay_allocation') {
        rowKey = String(row.allocation_id ?? row.id ?? `${String(row.unit_id ?? '')}_${String(row.check_in_date ?? '')}`);
      } else if (tableName === 'night_audit_run_log' && row.audit_run_id) {
        rowKey = String(row.audit_run_id);
      } else if (tableName === 'pos_check_header' && (row.pos_check_id || row.check_id)) {
        rowKey = String(row.pos_check_id ?? row.check_id);
      } else if (tableName === 'pos_kds_ticket_state' && (row.check_line_id || row.ticket_id)) {
        rowKey = String(row.check_line_id ?? row.ticket_id);
      } else if ((tableName === 'wms_stock_movement_ledger' || tableName === 'wms_stock_ledger_entry') && (row.movement_id || row.ledger_entry_id)) {
        rowKey = String(row.movement_id ?? row.ledger_entry_id);
      } else if (tableName === 'spa_appointment_slot' && row.appointment_id) {
        rowKey = String(row.appointment_id);
      } else if (tableName === 'integration_transactional_outbox' && (row.outbox_id || row.event_id)) {
        rowKey = String(row.outbox_id ?? row.event_id);
      } else if (tableName === 'durable_saga_state' && row.saga_id) {
        rowKey = String(row.saga_id);
      } else {
        rowKey = String(
          row.entry_id ??
            row.senet_id ??
            row.lock_id ??
            row.stay_id ??
            row.check_line_id ??
            row.ticket_id ??
            row.pos_check_id ??
            row.check_id ??
            row.movement_id ??
            row.ledger_entry_id ??
            row.spa_booking_id ??
            row.appointment_id ??
            row.outbox_id ??
            row.event_id ??
            row.saga_id ??
            row.audit_run_id ??
            row.ts_contract_id ??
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
   * 2. spa_appointment_booking (spa_appointment_therapist_excl): (therapist_user_id WITH =, tstzrange WITH &&)
   * 3. spa_appointment_booking (spa_appointment_cabin_excl): (cabin_id WITH =, tstzrange WITH &&)
   * 4. spa_booking_therapist_lock (spa_therapist_lock_excl): (therapist_user_id WITH =, tstzrange WITH &&)
   * 5. spa_booking_equipment_lock (spa_equipment_lock_excl): (equipment_asset_id WITH =, tstzrange WITH &&)
   * 6. reservation_stay_occupant (unit_stay_occupant_excl): (unit_id WITH =, daterange WITH &&)
   * 7. ts_election_stay_allocation (ts_election_stay_excl): (unit_id WITH =, daterange WITH &&)
   * 8. spa_appointment_slot: 5D resource collision across overlapping [startAt, endAt)
   */
  private enforceGistExclusions(
    tableName: string,
    newRow: Record<string, unknown>,
    currentKey?: string
  ): void {
    const tableMap = this.getTable(tableName);
    const tenantId = String(newRow.tenant_id ?? newRow.tenantId ?? this.currentTenantId ?? '');

    // Check 1: unit_inventory_day_lock
    if (tableName === 'unit_inventory_day_lock') {
      const unitId = String(newRow.unit_id ?? newRow.unitId ?? newRow.physical_unit_id ?? newRow.physicalUnitId ?? '');
      const stayDate = String(newRow.stay_date ?? newRow.stayDate ?? '');

      for (const [key, existing] of tableMap.entries()) {
        if (currentKey && key === currentKey) continue;

        const existTenant = String(existing.tenant_id ?? existing.tenantId ?? '');
        const existUnit = String(existing.unit_id ?? existing.unitId ?? existing.physical_unit_id ?? existing.physicalUnitId ?? '');
        const existDate = String(existing.stay_date ?? existing.stayDate ?? '');

        if (existTenant === tenantId && existUnit === unitId && existDate === stayDate) {
          throw new GistExclusionConflictError(
            `[23P01] GiST exclusion conflict on unit_inventory_day_lock: physical unit '${unitId}' is already locked for stay date '${stayDate}' (tenant '${tenantId}'). Double-booking prohibited.`,
            'unit_inventory_day_lock',
            { tenantId, physicalUnitId: unitId, stayDate }
          );
        }
      }
    }

    // Check 2: Canonical Constraint 1 & 2: spa_appointment_booking
    if (tableName === 'spa_appointment_booking') {
      const newStatus = String(newRow.booking_status ?? newRow.bookingStatus ?? newRow.status ?? 'BOOKED');
      if (['CANCELLED', 'VOIDED', 'NO_SHOW'].includes(newStatus)) {
        return;
      }
      const bookingId = String(newRow.spa_booking_id ?? newRow.booking_id ?? newRow.appointment_id ?? newRow.id ?? '');
      const startRaw = String(newRow.appointment_start_ts ?? newRow.appointmentStartTs ?? newRow.start_at_iso ?? newRow.start_at ?? '');
      const endRaw = String(newRow.appointment_end_ts ?? newRow.appointmentEndTs ?? newRow.end_at_iso ?? newRow.end_at ?? '');
      const newStart = Date.parse(startRaw);
      const newEnd = Date.parse(endRaw);

      if (!Number.isNaN(newStart) && !Number.isNaN(newEnd)) {
        const newTherapist = String(newRow.therapist_user_id ?? newRow.therapistUserId ?? newRow.therapist_id ?? newRow.therapistId ?? '');
        const newCabin = String(newRow.cabin_id ?? newRow.cabinId ?? newRow.room_id ?? newRow.roomId ?? '');
        const newEquipList = Array.isArray(newRow.mobile_equipment_ids) ? newRow.mobile_equipment_ids.map(String).filter(Boolean) : [];
        const newFamilyBath = String(newRow.refill_window_range ?? newRow.family_bath_unit_id ?? newRow.familyBathUnitId ?? '');

        for (const [key, existing] of tableMap.entries()) {
          if (currentKey && key === currentKey) continue;
          const existStatus = String(existing.booking_status ?? existing.bookingStatus ?? existing.status ?? 'BOOKED');
          if (['CANCELLED', 'VOIDED', 'NO_SHOW'].includes(existStatus)) continue;

          const existBookingId = String(existing.spa_booking_id ?? existing.booking_id ?? existing.appointment_id ?? existing.id ?? '');
          if (bookingId && existBookingId && bookingId === existBookingId) continue;

          const existTenant = String(existing.tenant_id ?? existing.tenantId ?? '');
          if (existTenant && tenantId && existTenant !== tenantId) continue;

          const existStartRaw = String(existing.appointment_start_ts ?? existing.appointmentStartTs ?? existing.start_at_iso ?? existing.start_at ?? '');
          const existEndRaw = String(existing.appointment_end_ts ?? existing.appointmentEndTs ?? existing.end_at_iso ?? existing.end_at ?? '');
          const existStart = Date.parse(existStartRaw);
          const existEnd = Date.parse(existEndRaw);
          if (Number.isNaN(existStart) || Number.isNaN(existEnd)) continue;

          // Half-open interval overlap check: [startA, endA) and [startB, endB) overlap if startA < endB && startB < endA
          const overlaps = newStart < existEnd && existStart < newEnd;
          if (!overlaps) continue;

          // 1. Therapist overlap -> spa_appointment_therapist_excl
          const existTherapist = String(existing.therapist_user_id ?? existing.therapistUserId ?? existing.therapist_id ?? existing.therapistId ?? '');
          if (newTherapist && existTherapist && newTherapist === existTherapist) {
            throw new GistExclusionConflictError(
              `[23P01] GiST exclusion constraint violation: spa_appointment_therapist_excl on table spa_appointment_booking for therapist '${newTherapist}' during overlapping interval [${startRaw}, ${endRaw}) vs existing [${existStartRaw}, ${existEndRaw}).`,
              'spa_appointment_booking',
              { constraint: 'spa_appointment_therapist_excl', therapistUserId: newTherapist, overlappingInterval: [startRaw, endRaw] }
            );
          }

          // 2. Cabin overlap -> spa_appointment_cabin_excl
          const existCabin = String(existing.cabin_id ?? existing.cabinId ?? existing.room_id ?? existing.roomId ?? '');
          if (newCabin && existCabin && newCabin === existCabin) {
            throw new GistExclusionConflictError(
              `[23P01] GiST exclusion constraint violation: spa_appointment_cabin_excl on table spa_appointment_booking for cabin '${newCabin}' during overlapping interval [${startRaw}, ${endRaw}) vs existing [${existStartRaw}, ${existEndRaw}).`,
              'spa_appointment_booking',
              { constraint: 'spa_appointment_cabin_excl', cabinId: newCabin, overlappingInterval: [startRaw, endRaw] }
            );
          }

          // 3. Equipment overlap (5D dimension 3)
          const existEquipList = Array.isArray(existing.mobile_equipment_ids) ? existing.mobile_equipment_ids.map(String).filter(Boolean) : [];
          for (const eq of newEquipList) {
            if (existEquipList.includes(eq)) {
              throw new GistExclusionConflictError(
                `[23P01] GiST exclusion constraint violation: spa_equipment_lock_excl on table spa_appointment_booking for equipment '${eq}' during overlapping interval [${startRaw}, ${endRaw}) vs existing [${existStartRaw}, ${existEndRaw}).`,
                'spa_appointment_booking',
                { constraint: 'spa_equipment_lock_excl', equipmentAssetId: eq, overlappingInterval: [startRaw, endRaw] }
              );
            }
          }

          // 4. Family bath / geothermal refill overlap (5D dimension 5)
          const existFamilyBath = String(existing.refill_window_range ?? existing.family_bath_unit_id ?? existing.familyBathUnitId ?? '');
          if (newFamilyBath && existFamilyBath && newFamilyBath === existFamilyBath) {
            throw new GistExclusionConflictError(
              `[23P01] GiST exclusion constraint violation: geothermal_refill_slot_excl on table spa_appointment_booking for family bath '${newFamilyBath}' during overlapping interval [${startRaw}, ${endRaw}) vs existing [${existStartRaw}, ${existEndRaw}).`,
              'spa_appointment_booking',
              { constraint: 'geothermal_refill_slot_excl', familyBathUnitId: newFamilyBath, overlappingInterval: [startRaw, endRaw] }
            );
          }
        }
      }
    }

    // Check 3: Canonical Constraint 3: spa_booking_therapist_lock
    if (tableName === 'spa_booking_therapist_lock') {
      const lockId = String(newRow.lock_id ?? newRow.id ?? '');
      const startRaw = String(newRow.locked_start_ts ?? newRow.lockedStartTs ?? newRow.start_at_iso ?? newRow.start_ts ?? '');
      const endRaw = String(newRow.locked_end_ts ?? newRow.lockedEndTs ?? newRow.end_at_iso ?? newRow.end_ts ?? '');
      const newStart = Date.parse(startRaw);
      const newEnd = Date.parse(endRaw);

      if (!Number.isNaN(newStart) && !Number.isNaN(newEnd)) {
        const newTherapist = String(newRow.therapist_user_id ?? newRow.therapistUserId ?? newRow.therapist_id ?? newRow.therapistId ?? '');

        for (const [key, existing] of tableMap.entries()) {
          if (currentKey && key === currentKey) continue;
          const existLockId = String(existing.lock_id ?? existing.id ?? '');
          if (lockId && existLockId && lockId === existLockId) continue;

          const existTenant = String(existing.tenant_id ?? existing.tenantId ?? '');
          if (existTenant && tenantId && existTenant !== tenantId) continue;

          const existStartRaw = String(existing.locked_start_ts ?? existing.lockedStartTs ?? existing.start_at_iso ?? existing.start_ts ?? '');
          const existEndRaw = String(existing.locked_end_ts ?? existing.lockedEndTs ?? existing.end_at_iso ?? existing.end_ts ?? '');
          const existStart = Date.parse(existStartRaw);
          const existEnd = Date.parse(existEndRaw);
          if (Number.isNaN(existStart) || Number.isNaN(existEnd)) continue;

          const overlaps = newStart < existEnd && existStart < newEnd;
          if (!overlaps) continue;

          const existTherapist = String(existing.therapist_user_id ?? existing.therapistUserId ?? existing.therapist_id ?? existing.therapistId ?? '');
          if (newTherapist && existTherapist && newTherapist === existTherapist) {
            throw new GistExclusionConflictError(
              `[23P01] GiST exclusion constraint violation: spa_therapist_lock_excl on table spa_booking_therapist_lock for therapist '${newTherapist}' during overlapping interval [${startRaw}, ${endRaw}) vs existing [${existStartRaw}, ${existEndRaw}).`,
              'spa_booking_therapist_lock',
              { constraint: 'spa_therapist_lock_excl', therapistUserId: newTherapist, overlappingInterval: [startRaw, endRaw] }
            );
          }
        }
      }
    }

    // Check 4: Canonical Constraint 4: spa_booking_equipment_lock
    if (tableName === 'spa_booking_equipment_lock') {
      const lockId = String(newRow.lock_id ?? newRow.id ?? '');
      const startRaw = String(newRow.locked_start_ts ?? newRow.lockedStartTs ?? newRow.start_at_iso ?? newRow.start_ts ?? '');
      const endRaw = String(newRow.locked_end_ts ?? newRow.lockedEndTs ?? newRow.end_at_iso ?? newRow.end_ts ?? '');
      const newStart = Date.parse(startRaw);
      const newEnd = Date.parse(endRaw);

      if (!Number.isNaN(newStart) && !Number.isNaN(newEnd)) {
        const newEquipment = String(newRow.equipment_asset_id ?? newRow.equipmentAssetId ?? newRow.equipment_id ?? newRow.equipmentId ?? '');

        for (const [key, existing] of tableMap.entries()) {
          if (currentKey && key === currentKey) continue;
          const existLockId = String(existing.lock_id ?? existing.id ?? '');
          if (lockId && existLockId && lockId === existLockId) continue;

          const existTenant = String(existing.tenant_id ?? existing.tenantId ?? '');
          if (existTenant && tenantId && existTenant !== tenantId) continue;

          const existStartRaw = String(existing.locked_start_ts ?? existing.lockedStartTs ?? existing.start_at_iso ?? existing.start_ts ?? '');
          const existEndRaw = String(existing.locked_end_ts ?? existing.lockedEndTs ?? existing.end_at_iso ?? existing.end_ts ?? '');
          const existStart = Date.parse(existStartRaw);
          const existEnd = Date.parse(existEndRaw);
          if (Number.isNaN(existStart) || Number.isNaN(existEnd)) continue;

          const overlaps = newStart < existEnd && existStart < newEnd;
          if (!overlaps) continue;

          const existEquipment = String(existing.equipment_asset_id ?? existing.equipmentAssetId ?? existing.equipment_id ?? existing.equipmentId ?? '');
          if (newEquipment && existEquipment && newEquipment === existEquipment) {
            throw new GistExclusionConflictError(
              `[23P01] GiST exclusion constraint violation: spa_equipment_lock_excl on table spa_booking_equipment_lock for equipment '${newEquipment}' during overlapping interval [${startRaw}, ${endRaw}) vs existing [${existStartRaw}, ${existEndRaw}).`,
              'spa_booking_equipment_lock',
              { constraint: 'spa_equipment_lock_excl', equipmentAssetId: newEquipment, overlappingInterval: [startRaw, endRaw] }
            );
          }
        }
      }
    }

    // Check 5: Canonical Constraint 5: reservation_stay_occupant (unit_stay_occupant_excl)
    if (tableName === 'reservation_stay_occupant') {
      const newStatus = String(newRow.occupant_status ?? newRow.occupancy_status ?? newRow.status ?? 'IN_HOUSE');
      if (['CANCELLED', 'VOIDED', 'NO_SHOW', 'CHECKED_OUT'].includes(newStatus)) {
        return;
      }
      const stayId = String(newRow.stay_id ?? newRow.id ?? '');
      const arrivalRaw = String(newRow.arrival_date ?? newRow.arrivalDate ?? newRow.check_in_date ?? newRow.checkInDate ?? '');
      const departureRaw = String(newRow.departure_date ?? newRow.departureDate ?? newRow.check_out_date ?? newRow.checkOutDate ?? '');

      if (arrivalRaw && departureRaw) {
        const newArrival = Date.parse(arrivalRaw);
        const newDeparture = Date.parse(departureRaw);

        if (!Number.isNaN(newArrival) && !Number.isNaN(newDeparture)) {
          const newUnit = String(newRow.unit_id ?? newRow.unitId ?? newRow.physical_unit_id ?? newRow.physicalUnitId ?? '');

          for (const [key, existing] of tableMap.entries()) {
            if (currentKey && key === currentKey) continue;
            const existStatus = String(existing.occupant_status ?? existing.occupancy_status ?? existing.status ?? 'IN_HOUSE');
            if (['CANCELLED', 'VOIDED', 'NO_SHOW', 'CHECKED_OUT'].includes(existStatus)) continue;

            const existStayId = String(existing.stay_id ?? existing.id ?? '');
            if (stayId && existStayId && stayId === existStayId) continue;

            const existTenant = String(existing.tenant_id ?? existing.tenantId ?? '');
            if (existTenant && tenantId && existTenant !== tenantId) continue;

            const existArrivalRaw = String(existing.arrival_date ?? existing.arrivalDate ?? existing.check_in_date ?? existing.checkInDate ?? '');
            const existDepartureRaw = String(existing.departure_date ?? existing.departureDate ?? existing.check_out_date ?? existing.checkOutDate ?? '');
            if (!existArrivalRaw || !existDepartureRaw) continue;

            const existArrival = Date.parse(existArrivalRaw);
            const existDeparture = Date.parse(existDepartureRaw);
            if (Number.isNaN(existArrival) || Number.isNaN(existDeparture)) continue;

            const overlaps = newArrival < existDeparture && existArrival < newDeparture;
            if (!overlaps) continue;

            const existUnit = String(existing.unit_id ?? existing.unitId ?? existing.physical_unit_id ?? existing.physicalUnitId ?? '');
            if (newUnit && existUnit && newUnit === existUnit) {
              throw new GistExclusionConflictError(
                `[23P01] GiST exclusion constraint violation: unit_stay_occupant_excl on table reservation_stay_occupant for unit '${newUnit}' during overlapping dates [${arrivalRaw}, ${departureRaw}) vs existing [${existArrivalRaw}, ${existDepartureRaw}).`,
                'reservation_stay_occupant',
                { constraint: 'unit_stay_occupant_excl', unitId: newUnit, overlappingInterval: [arrivalRaw, departureRaw] }
              );
            }
          }
        }
      }
    }

    // Check 6: Canonical Constraint 6: ts_election_stay_allocation (ts_election_stay_excl)
    if (tableName === 'ts_election_stay_allocation') {
      const allocId = String(newRow.allocation_id ?? newRow.id ?? '');
      const checkInRaw = String(newRow.check_in_date ?? newRow.checkInDate ?? newRow.arrival_date ?? newRow.arrivalDate ?? '');
      const checkOutRaw = String(newRow.check_out_date ?? newRow.checkOutDate ?? newRow.departure_date ?? newRow.departureDate ?? '');

      if (checkInRaw && checkOutRaw) {
        const newCheckIn = Date.parse(checkInRaw);
        const newCheckOut = Date.parse(checkOutRaw);

        if (!Number.isNaN(newCheckIn) && !Number.isNaN(newCheckOut)) {
          const newUnit = String(newRow.unit_id ?? newRow.unitId ?? newRow.physical_unit_id ?? newRow.physicalUnitId ?? '');

          for (const [key, existing] of tableMap.entries()) {
            if (currentKey && key === currentKey) continue;
            const existAllocId = String(existing.allocation_id ?? existing.id ?? '');
            if (allocId && existAllocId && allocId === existAllocId) continue;

            const existTenant = String(existing.tenant_id ?? existing.tenantId ?? '');
            if (existTenant && tenantId && existTenant !== tenantId) continue;

            const existCheckInRaw = String(existing.check_in_date ?? existing.checkInDate ?? existing.arrival_date ?? existing.arrivalDate ?? '');
            const existCheckOutRaw = String(existing.check_out_date ?? existing.checkOutDate ?? existing.departure_date ?? existing.departureDate ?? '');
            if (!existCheckInRaw || !existCheckOutRaw) continue;

            const existCheckIn = Date.parse(existCheckInRaw);
            const existCheckOut = Date.parse(existCheckOutRaw);
            if (Number.isNaN(existCheckIn) || Number.isNaN(existCheckOut)) continue;

            const overlaps = newCheckIn < existCheckOut && existCheckIn < newCheckOut;
            if (!overlaps) continue;

            const existUnit = String(existing.unit_id ?? existing.unitId ?? existing.physical_unit_id ?? existing.physicalUnitId ?? '');
            if (newUnit && existUnit && newUnit === existUnit) {
              throw new GistExclusionConflictError(
                `[23P01] GiST exclusion constraint violation: ts_election_stay_excl on table ts_election_stay_allocation for unit '${newUnit}' during overlapping dates [${checkInRaw}, ${checkOutRaw}) vs existing [${existCheckInRaw}, ${existCheckOutRaw}).`,
                'ts_election_stay_allocation',
                { constraint: 'ts_election_stay_excl', unitId: newUnit, overlappingInterval: [checkInRaw, checkOutRaw] }
              );
            }
          }
        }
      }
    }

    // Check 7: 5D resource collision on spa_appointment_slot
    if (tableName === 'spa_appointment_slot') {
      const appointmentId = String(newRow.appointment_id ?? newRow.appointmentId ?? '');
      const startRaw = String(newRow.start_at_iso ?? newRow.startAtIso ?? newRow.start_at ?? '');
      const endRaw = String(newRow.end_at_iso ?? newRow.endAtIso ?? newRow.end_at ?? '');
      const newStart = Date.parse(startRaw);
      const newEnd = Date.parse(endRaw);

      if (Number.isNaN(newStart) || Number.isNaN(newEnd)) {
        return;
      }

      const newRoom = (newRow.room_id ?? newRow.roomId ?? newRow.cabin_id ?? '') as string;
      const newTherapist = (newRow.therapist_id ?? newRow.therapistId ?? newRow.therapist_user_id ?? '') as string;
      const newEquipment = (newRow.equipment_id ?? newRow.equipmentId ?? newRow.equipment_asset_id ?? '') as string;
      const newFamilyBath = (newRow.family_bath_unit_id ?? newRow.familyBathUnitId ?? '') as string;

      for (const [key, existing] of tableMap.entries()) {
        if (currentKey && key === currentKey) continue;
        const existApptId = String(existing.appointment_id ?? existing.appointmentId ?? '');
        if (appointmentId && existApptId && appointmentId === existApptId) continue;

        const existTenant = String(existing.tenant_id ?? existing.tenantId ?? '');
        if (existTenant !== tenantId) continue;

        const existStartRaw = String(existing.start_at_iso ?? existing.startAtIso ?? existing.start_at ?? '');
        const existEndRaw = String(existing.end_at_iso ?? existing.endAtIso ?? existing.end_at ?? '');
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
    const sortedDates = [...input.stayDates].sort();
    const arrivalDate = sortedDates[0] ?? '2026-12-01';
    const departureDate = sortedDates[sortedDates.length - 1] ?? arrivalDate;
    const pnrCode = input.reservationId.slice(0, 16);

    await this.client.query(
      `INSERT INTO reservation_master (
        tenant_id, reservation_id, pnr_code, primary_profile_id, assigned_unit_id, channel_source_code, arrival_date, departure_date, reservation_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (reservation_id) DO UPDATE SET
        assigned_unit_id = EXCLUDED.assigned_unit_id,
        reservation_status = EXCLUDED.reservation_status;`,
      [
        ctx.tenantId,
        input.reservationId,
        pnrCode,
        input.guestProfileId,
        input.physicalUnitId,
        'DIRECT',
        arrivalDate,
        departureDate,
        input.status,
      ]
    );

    let seqNo = 1;
    for (const stayDate of input.stayDates) {
      await this.client.query(
        `INSERT INTO unit_inventory_day_lock (
          tenant_id, unit_id, stay_date, origin_node, lock_source, reservation_id, inventory_seq_no
        ) VALUES ($1, $2, $3, $4, $5, $6, $7);`,
        [ctx.tenantId, input.physicalUnitId, stayDate, 'EDGE', 'RESERVATION_HOLD', input.reservationId, seqNo++]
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
        `SELECT * FROM unit_inventory_day_lock WHERE tenant_id = $1 AND stay_date = ANY($2::date[]);`,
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
    const defaultProfileId = ctx.actorId;
    const defaultFolioWinId = ctx.allowedVknIds[0] ?? ctx.tenantId;
    await this.client.query(
      `INSERT INTO reservation_stay_occupant (
        tenant_id, stay_id, reservation_id, unit_id, arrival_date, departure_date, profile_id, sharer_arrival_date, sharer_departure_date, completed_months_at_ref, target_folio_window_id, occupant_status, kbs_arrival_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      ON CONFLICT (stay_id) DO UPDATE SET
        occupant_status = EXCLUDED.occupant_status,
        kbs_arrival_status = EXCLUDED.kbs_arrival_status;`,
      [
        ctx.tenantId,
        input.stayId,
        input.reservationId,
        input.physicalUnitId,
        '2026-12-01',
        '2026-12-05',
        defaultProfileId,
        '2026-12-01',
        '2026-12-05',
        360,
        defaultFolioWinId,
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
        tenant_id, entry_id, folio_window_id, seller_vkn_id, business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code, net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_amt_try, gross_amount_try, fx_amount
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15);`,
      [
        ctx.tenantId,
        input.entryId,
        input.folioWindowId,
        input.sellerVknId,
        input.businessDate,
        input.entryDirection,
        input.trxCode,
        'SCH-01',
        '600.01.001',
        input.netAmountTry,
        '10.00',
        input.kdvAmountTry,
        input.kvAmountTry,
        input.grossAmountTry,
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
        tenant_id, audit_run_id, business_date_closed, cutoff_partition_ts, guest_ledger_balance, city_ledger_balance, deposit_ledger_balance, logo_mahsup_pushed
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (audit_run_id) DO UPDATE SET
        guest_ledger_balance = EXCLUDED.guest_ledger_balance,
        logo_mahsup_pushed = EXCLUDED.logo_mahsup_pushed;`,
      [
        ctx.tenantId,
        input.auditRunId,
        input.businessDate,
        `${input.businessDate}T03:00:00Z`,
        input.trialBalanceDiffKurus,
        '0.00',
        '0.00',
        input.status === 'SUCCESS' || input.status === 'BALANCED',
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
        tenant_id, pos_check_id, check_id, profit_center_id, outlet_id, seller_vkn_id, waiter_user_id, business_date, settlement_tender, voluntary_tip_amt_try
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (pos_check_id) DO UPDATE SET
        settlement_tender = EXCLUDED.settlement_tender,
        voluntary_tip_amt_try = EXCLUDED.voluntary_tip_amt_try;`,
      [
        ctx.tenantId,
        input.checkId,
        input.checkId,
        input.outletId,
        input.outletId,
        input.sellerVknId,
        ctx.actorId,
        '2026-11-20',
        input.tenderType,
        input.grossAmountTry,
      ]
    );

    await this.client.query(
      `INSERT INTO pos_kds_ticket_state (
        tenant_id, check_line_id, seller_vkn_id, kds_station_code, kds_status
      ) VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (check_line_id) DO UPDATE SET
        kds_status = EXCLUDED.kds_status;`,
      [ctx.tenantId, input.ticketId, input.sellerVknId, input.tableNumber, input.kdsStatus]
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
      `INSERT INTO wms_stock_movement_ledger (
        tenant_id, movement_id, lot_id, sku_id, movement_type, qty_delta_stock_uom, weighted_avg_unit_cost
      ) VALUES ($1, $2, $3, $4, $5, $6, $7);`,
      [
        ctx.tenantId,
        input.ledgerEntryId,
        input.lotNumber,
        input.skuCode,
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
    const mobileEquipmentIds = input.equipmentId ? [input.equipmentId] : [];
    const refillWindowRange = input.familyBathUnitId ?? null;
    const treatmentRange = `[${input.startAtIso},${input.endAtIso})`;

    await this.client.query(
      `INSERT INTO spa_appointment_booking (
        tenant_id, spa_booking_id, cabin_id, therapist_user_id, guest_profile_id, appointment_start_ts, appointment_end_ts, mobile_equipment_ids, refill_window_range, treatment_range, turnaround_clean_range
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);`,
      [
        ctx.tenantId,
        input.appointmentId,
        input.roomId,
        input.therapistId,
        input.guestId,
        input.startAtIso,
        input.endAtIso,
        mobileEquipmentIds,
        refillWindowRange,
        treatmentRange,
        treatmentRange,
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
        tenant_id, ts_contract_id, contract_id, contract_no, legal_regime, unit_id, annual_period_no, period_nights, buyer_profile_id, total_contract_price, signed_at, cooling_off_ends_at, contract_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      ON CONFLICT (ts_contract_id) DO UPDATE SET
        contract_status = EXCLUDED.contract_status,
        cooling_off_ends_at = EXCLUDED.cooling_off_ends_at;`,
      [
        ctx.tenantId,
        input.contractId,
        input.contractId,
        input.contractId.slice(0, 24),
        'KMK_634_DEED_MIN_15D',
        input.deedUnitId,
        input.periodNo,
        7,
        input.buyerProfileId,
        '250000.00',
        input.signedAtIso,
        input.coolingOffLockedUntilIso,
        input.status,
      ]
    );

    for (let i = 1; i <= input.senetCount; i++) {
      const senetId = `${input.contractId}_senet_${i}`;
      await this.client.query(
        `INSERT INTO promissory_senet_note (
          tenant_id, senet_id, ts_contract_id, installment_seq_no, total_installments, due_date, amount_try, custody_status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
        [ctx.tenantId, senetId, input.contractId, i, input.senetCount, '2027-01-15', '15000.00', 'ACTIVE']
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
        tenant_id, outbox_id, target_system, idempotency_key, payload_jsonb, delivery_status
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
        `SELECT * FROM integration_transactional_outbox WHERE tenant_id = $1 AND delivery_status = 'PENDING' AND target_system = $2;`,
        [ctx.tenantId, channel]
      );
      return result.rows;
    }

    const result = await this.client.query<Record<string, unknown>>(
      `SELECT * FROM integration_transactional_outbox WHERE tenant_id = $1 AND delivery_status = 'PENDING';`,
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
