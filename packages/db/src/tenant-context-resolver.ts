import type { DatabaseQueryClient } from './read-replica.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ResolvedTenantWriteContext {
  readonly tenantUuid: string;
  readonly operatorVknUuid: string;
  readonly actorStaffUserUuid: string;
}

/**
 * Read-only resolver for a tenant's HOTEL_OPERATOR VKN (SELECT only, never INSERT).
 * Used directly by guest/owner-facing routes (no staff actor) and by resolveTenantWriteContextTx.
 */
export async function resolveOperatorVknTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
): Promise<{ readonly tenantUuid: string; readonly operatorVknUuid: string }> {
  const cleanTenantUuid = typeof tenantUuid === 'string' ? tenantUuid.trim() : '';
  if (!UUID_REGEX.test(cleanTenantUuid)) {
    throw new Error('TENANT_NOT_PROVISIONED: invalid tenant UUID');
  }

  await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [cleanTenantUuid]);

  const vknRes = await client.query<{ vkn_id: string }>(
    `SELECT vkn_id::text
       FROM public.legal_entity_vkn
      WHERE tenant_id = $1::uuid
        AND entity_role = 'HOTEL_OPERATOR'`,
    [cleanTenantUuid],
  );

  if (vknRes.rows.length === 0) {
    throw new Error('TENANT_NOT_PROVISIONED: legal_entity_vkn HOTEL_OPERATOR missing');
  }
  if (vknRes.rows.length > 1) {
    throw new Error('TENANT_OPERATOR_VKN_AMBIGUOUS: multiple HOTEL_OPERATOR legal_entity_vkn rows found');
  }

  return {
    tenantUuid: cleanTenantUuid,
    operatorVknUuid: vknRes.rows[0]!.vkn_id,
  };
}

/**
 * Read-only resolver for tenant write context (SELECT only, never INSERT).
 * Fails closed with explicit error codes when tenant master data or session actor is missing.
 */
export async function resolveTenantWriteContextTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  actor: { readonly staffUserUuid?: string | undefined },
): Promise<ResolvedTenantWriteContext> {
  const { tenantUuid: cleanTenantUuid, operatorVknUuid } = await resolveOperatorVknTx(client, tenantUuid);

  const cleanActorUuid = typeof actor.staffUserUuid === 'string' ? actor.staffUserUuid.trim() : '';
  if (!UUID_REGEX.test(cleanActorUuid)) {
    throw new Error('ACTOR_STAFF_USER_UNRESOLVED: actor staffUserUuid is missing or invalid');
  }

  const staffRes = await client.query<{ user_id: string }>(
    `SELECT user_id::text
       FROM public.iam_staff_user
      WHERE tenant_id = $1::uuid
        AND user_id = $2::uuid
      LIMIT 1`,
    [cleanTenantUuid, cleanActorUuid],
  );

  if (staffRes.rows.length === 0) {
    throw new Error('ACTOR_STAFF_USER_UNRESOLVED: actor staff user not found for tenant');
  }

  return {
    tenantUuid: cleanTenantUuid,
    operatorVknUuid,
    actorStaffUserUuid: staffRes.rows[0]!.user_id,
  };
}

/**
 * Read-only resolver for a profit center and its seller VKN (SELECT only, never INSERT).
 */
export async function resolveProfitCenterVknTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  profitCenterUuid: string,
): Promise<{ readonly profitCenterUuid: string; readonly vknUuid: string }> {
  const cleanTenantUuid = typeof tenantUuid === 'string' ? tenantUuid.trim() : '';
  const cleanPcUuid = typeof profitCenterUuid === 'string' ? profitCenterUuid.trim() : '';
  if (!UUID_REGEX.test(cleanTenantUuid)) {
    throw new Error('TENANT_NOT_PROVISIONED: invalid tenant UUID');
  }
  if (!UUID_REGEX.test(cleanPcUuid)) {
    throw new Error('PROFIT_CENTER_NOT_FOUND: invalid profit center UUID');
  }

  const pcRes = await client.query<{ profit_center_id: string; seller_vkn_id: string }>(
    `SELECT profit_center_id::text, seller_vkn_id::text
       FROM public.profit_center_facility
      WHERE tenant_id = $1::uuid
        AND profit_center_id = $2::uuid
      LIMIT 1`,
    [cleanTenantUuid, cleanPcUuid],
  );

  const row = pcRes.rows[0];
  if (!row || !row.seller_vkn_id) {
    throw new Error('PROFIT_CENTER_NOT_FOUND: profit center not found for tenant');
  }

  return {
    profitCenterUuid: row.profit_center_id,
    vknUuid: row.seller_vkn_id,
  };
}

/**
 * Maps tenant-context resolver error codes to HTTP status codes per W7-04.2:
 * - TENANT_NOT_PROVISIONED -> 409
 * - ACTOR_STAFF_USER_UNRESOLVED -> 401
 * - TENANT_OPERATOR_VKN_AMBIGUOUS / PROFIT_CENTER_NOT_FOUND / PROFIT_CENTER_REQUIRED / POS_PLU_NOT_FOUND -> 422
 * - RESERVATION_NOT_FOUND / FOLIO_WINDOW_NOT_FOUND -> 404
 */
export function resolveTenantContextErrorHttpStatus(err: unknown): number | null {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (msg.includes('TENANT_NOT_PROVISIONED')) return 409;
  if (msg.includes('ACTOR_STAFF_USER_UNRESOLVED')) return 401;
  if (msg.includes('RESERVATION_NOT_FOUND') || msg.includes('FOLIO_WINDOW_NOT_FOUND')) return 404;
  if (
    msg.includes('TENANT_OPERATOR_VKN_AMBIGUOUS') ||
    msg.includes('PROFIT_CENTER_NOT_FOUND') ||
    msg.includes('PROFIT_CENTER_REQUIRED') ||
    msg.includes('POS_PLU_NOT_FOUND')
  ) {
    return 422;
  }
  return null;
}
