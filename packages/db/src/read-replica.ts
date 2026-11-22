/**
 * @panoptesh/db - Read-Replica & Primary Isolation Contracts (Step 7)
 *
 * Implements:
 * 1. withAiCopilotReadReplicaTransaction:
 *    - Opens REPEATABLE READ READ ONLY transaction as ai_copilot_ro
 *    - Enforces tenant and VKN isolation via SET LOCAL session GUCs
 *    - Rejects any non-SELECT statements or direct base-table queries outside ai_ro_* views
 *
 * 2. withPrimaryProposalWriter:
 *    - Validates 64-char SHA-256 preconditionStateHash
 *    - Enforces requestedByUserId !== reviewedByUserId anti-self-approval invariant
 *    - Executes stage_ai_action_proposal() as ai_stage_writer
 */

import { AI_RO_VIEW_NAMES } from './apply-constraints.js';

export interface DatabaseQueryClient {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount?: number | undefined }>;
}

export interface AiCopilotTransactionContext {
  tenantId: string;
  allowedVknIds: string[];
}

export class ReadReplicaMutationForbiddenError extends Error {
  constructor(operation: string) {
    super(`Operation '${operation}' is strictly forbidden on ai_copilot_ro read replica. Transactions are READ ONLY.`);
    this.name = 'ReadReplicaMutationForbiddenError';
  }
}

export class BaseTableAccessForbiddenError extends Error {
  constructor(tableName: string) {
    super(
      `Direct access to base table '${tableName}' is forbidden for ai_copilot_ro. All Layer 1 AI read queries must target ai_ro_* security_barrier views.`
    );
    this.name = 'BaseTableAccessForbiddenError';
  }
}

export class PreconditionStateHashInvalidError extends Error {
  constructor(message = 'preconditionStateHash must be a 64-character SHA-256 hexadecimal string.') {
    super(message);
    this.name = 'PreconditionStateHashInvalidError';
  }
}

export class SelfApprovalForbiddenError extends Error {
  constructor(message = 'Self-approval forbidden: requestedByUserId cannot match reviewedByUserId.') {
    super(message);
    this.name = 'SelfApprovalForbiddenError';
  }
}

const ALLOWED_VIEW_SET = new Set<string>([
  ...AI_RO_VIEW_NAMES,
  'ai_ro_reservations',
  'ai_ro_folios',
  'ai_ro_units',
  'ai_ro_guests_masked',
]);

/**
 * Validates that an SQL query executed on the AI Copilot Read Replica:
 * 1. Is strictly read-only (SELECT / WITH).
 * 2. Only targets allowed ai_ro_* security_barrier views, declared CTE aliases, or safe system catalogs.
 */
export function validateAiCopilotQuery(sql: string): void {
  // Strip comments, string literals, and normalize whitespace
  const cleanSql = sql
    .replace(/--.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/'(?:''|[^'])*'/g, "''")
    .trim();

  if (!cleanSql) {
    throw new ReadReplicaMutationForbiddenError('EMPTY_QUERY');
  }

  // Check mutation keywords
  const firstWordMatch = cleanSql.match(/^(\w+)/);
  const firstWord = firstWordMatch ? firstWordMatch[1]!.toUpperCase() : '';

  if (firstWord !== 'SELECT' && firstWord !== 'WITH' && firstWord !== 'EXPLAIN') {
    throw new ReadReplicaMutationForbiddenError(firstWord || 'UNKNOWN');
  }

  // Check forbidden mutation patterns anywhere in the statement
  const forbiddenPatterns = [
    /\bINSERT\s+INTO\b/i,
    /\bUPDATE\s+[a-zA-Z0-9_.]+\s+SET\b/i,
    /\bDELETE\s+FROM\b/i,
    /\bDROP\s+(TABLE|VIEW|INDEX|TRIGGER|FUNCTION|DATABASE|ROLE)\b/i,
    /\bALTER\s+(TABLE|VIEW|INDEX|TRIGGER|FUNCTION|DATABASE|ROLE)\b/i,
    /\bTRUNCATE\s+(TABLE)?\b/i,
    /\bCREATE\s+(TABLE|VIEW|INDEX|TRIGGER|FUNCTION|DATABASE|ROLE)\b/i,
    /\bGRANT\s+\w+\b/i,
    /\bREVOKE\s+\w+\b/i,
    /\bEXECUTE\s+\w+\b/i,
    /\bCALL\s+\w+\b/i,
  ];

  for (const pattern of forbiddenPatterns) {
    if (pattern.test(cleanSql)) {
      throw new ReadReplicaMutationForbiddenError(pattern.source);
    }
  }

  // 1. Collect all CTE aliases declared in WITH [RECURSIVE] cte_name AS (...)
  const cteAliases = new Set<string>();
  const cteRegex = /\b(?:WITH(?:\s+RECURSIVE)?|,)\s*([a-zA-Z_][a-zA-Z0-9_"]*)\s+AS\s*\(/gi;
  let cteMatch: RegExpExecArray | null;
  while ((cteMatch = cteRegex.exec(cleanSql)) !== null) {
    cteAliases.add(cteMatch[1]!.replace(/"/g, '').toLowerCase());
  }

  // 2. Tokenize all FROM <table_list> and JOIN <table_ref> clauses (supporting comma-joins)
  const fromOrJoinClauseRegex =
    /(?<!\bEXTRACT\s*\([^)]*)\b(FROM|JOIN)\s+([\s\S]+?)(?=\b(?:WHERE|GROUP\s+BY|ORDER\s+BY|LIMIT|OFFSET|HAVING|UNION|INTERSECT|EXCEPT|WINDOW|ON|USING|LEFT\s+JOIN|RIGHT\s+JOIN|INNER\s+JOIN|FULL\s+JOIN|CROSS\s+JOIN|JOIN)\b|[;)]|$)/gi;

  let clauseMatch: RegExpExecArray | null;
  while ((clauseMatch = fromOrJoinClauseRegex.exec(cleanSql)) !== null) {
    const kw = clauseMatch[1]!.toUpperCase();
    const rawSegment = clauseMatch[2]!.trim();
    const items = kw === 'FROM' ? rawSegment.split(',') : [rawSegment];

    for (const item of items) {
      const trimmed = item.trim();
      if (!trimmed || trimmed.startsWith('(')) continue;
      const firstToken = trimmed.split(/[\s,()]+/)[0] ?? '';
      let rawTable = firstToken.replace(/"/g, '').toLowerCase();
      if (!rawTable) continue;

      if (rawTable.startsWith('public.')) {
        rawTable = rawTable.slice(7);
      }

      if (
        rawTable === 'select' ||
        rawTable === 'lateral' ||
        rawTable.startsWith('unnest') ||
        rawTable.startsWith('jsonb_') ||
        rawTable.startsWith('pg_') ||
        rawTable.startsWith('information_schema.') ||
        cteAliases.has(rawTable)
      ) {
        continue;
      }

      if (!ALLOWED_VIEW_SET.has(rawTable)) {
        throw new BaseTableAccessForbiddenError(rawTable);
      }
    }
  }
}

export const assertReadOnlyReplicaQuery = validateAiCopilotQuery;

/**
 * Executes a scoped callback within an isolated, read-only PostgreSQL transaction
 * on the read replica with strict tenant and VKN session scoping.
 */
export async function withAiCopilotReadReplicaTransaction<T>(
  client: DatabaseQueryClient,
  context: AiCopilotTransactionContext,
  callback: (scopedClient: DatabaseQueryClient) => Promise<T>
): Promise<T> {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(context.tenantId)) {
    throw new Error(`Invalid tenantId format: '${context.tenantId}'. Must be a valid UUID.`);
  }

  for (const vknId of context.allowedVknIds) {
    if (!uuidRegex.test(vknId)) {
      throw new Error(`Invalid sellerVknId format: '${vknId}'. Must be a valid UUID.`);
    }
  }

  // 1. Begin Repeatable Read Read-Only Transaction
  await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;');

  try {
    // 2. Set Local Role & Session GUCs
    await client.query('SET LOCAL ROLE ai_copilot_ro;');
    await client.query(`SET LOCAL app.current_tenant_id = '${context.tenantId}';`);
    await client.query(`SET LOCAL app.allowed_vkn_ids = '${context.allowedVknIds.join(',')}';`);

    // 3. Wrap client with strict query validator
    const scopedClient: DatabaseQueryClient = {
      query: async <R = unknown>(sql: string, params?: unknown[]): Promise<{ rows: R[] }> => {
        validateAiCopilotQuery(sql);
        return client.query<R>(sql, params);
      },
    };

    // 4. Execute consumer callback
    const result = await callback(scopedClient);

    // 5. Commit read-only transaction
    await client.query('COMMIT;');
    return result;
  } catch (error) {
    await client.query('ROLLBACK;').catch(() => {});
    throw error;
  }
}

export interface StageProposalInput {
  tenantId: string;
  sellerVknId?: string;
  blockId?: string;
  sourceLayer: 'AI_LAYER_1_TOOL' | 'AI_LAYER_2_SWEEP' | 'FRONTIER_RECOMMENDATION';
  toolOrJobName: string;
  targetDepartmentCode: string;
  targetEntityType: string;
  targetEntityCode: string;
  preconditionStateHash: string;
  proposedPayload: Record<string, unknown>;
  financialImpactTry?: number | string;
  rationaleSummary: string;
  requestedByUserId: string;
  reviewedByUserId?: string;
  expiresAt: Date | string;
}

/**
 * Validates proposal parameters and invokes the SECURITY DEFINER stage_ai_action_proposal()
 * stored function on the primary database pool as role ai_stage_writer.
 */
export async function withPrimaryProposalWriter(
  executor: DatabaseQueryClient,
  input: StageProposalInput
): Promise<{ proposalId: string; status: 'STAGED' }> {
  // 1. Validate 64-char SHA-256 preconditionStateHash
  const sha256Regex = /^[a-fA-F0-9]{64}$/;
  if (!input.preconditionStateHash || !sha256Regex.test(input.preconditionStateHash)) {
    throw new PreconditionStateHashInvalidError(
      `preconditionStateHash must be a 64-character hexadecimal SHA-256 string, got: '${input.preconditionStateHash}'`
    );
  }

  // 2. Anti-Self-Approval Invariant: requestedByUserId !== reviewedByUserId
  if (input.reviewedByUserId && input.requestedByUserId === input.reviewedByUserId) {
    throw new SelfApprovalForbiddenError(
      `Self-approval forbidden: requestedByUserId ('${input.requestedByUserId}') cannot match reviewedByUserId ('${input.reviewedByUserId}').`
    );
  }

  // 3. Set Role to ai_stage_writer on Primary Transaction
  await executor.query('SET LOCAL ROLE ai_stage_writer;');

  // 4. Format and invoke stage_ai_action_proposal()
  const sql = `SELECT stage_ai_action_proposal(
    $1::uuid,
    $2::uuid,
    $3::uuid,
    $4::varchar,
    $5::varchar,
    $6::varchar,
    $7::varchar,
    $8::varchar,
    $9::char(64),
    $10::jsonb,
    $11::numeric(18, 2),
    $12::text,
    $13::uuid,
    $14::timestamptz
  ) AS proposal_id;`;

  const expiresAtIso =
    typeof input.expiresAt === 'string' ? input.expiresAt : input.expiresAt.toISOString();

  const financialImpact =
    input.financialImpactTry !== undefined ? String(input.financialImpactTry) : '0.00';

  const params: unknown[] = [
    input.tenantId,
    input.sellerVknId || null,
    input.blockId || null,
    input.sourceLayer,
    input.toolOrJobName,
    input.targetDepartmentCode,
    input.targetEntityType,
    input.targetEntityCode,
    input.preconditionStateHash,
    JSON.stringify(input.proposedPayload),
    financialImpact,
    input.rationaleSummary,
    input.requestedByUserId,
    expiresAtIso,
  ];

  const result = await executor.query<{ proposal_id: string }>(sql, params);
  const row = result.rows[0];
  const proposalId = row?.proposal_id;

  if (!proposalId) {
    throw new Error('stage_ai_action_proposal() did not return a valid proposal_id.');
  }

  return {
    proposalId,
    status: 'STAGED',
  };
}
