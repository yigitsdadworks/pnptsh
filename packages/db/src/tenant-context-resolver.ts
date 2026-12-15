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
 * Deterministic primary HOTEL_OPERATOR VKN ID resolver (Wave-15 Sprint 02: O-P0-2 / N-P0-1).
 * Replaces all non-deterministic `SELECT vkn_id ... LIMIT 1` queries.
 * Fails closed when `entity_role = 'HOTEL_OPERATOR'` is missing or ambiguous.
 */
export async function resolveHotelOperatorVknIdTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
): Promise<string> {
  const { operatorVknUuid } = await resolveOperatorVknTx(client, tenantUuid);
  return operatorVknUuid;
}

/**
 * Deterministic HOA legal entity VKN resolver (Wave-15 Sprint 02: O-P0-2).
 * Requires a dedicated `legal_entity_vkn` row with `entity_role IN ('HOA', 'TIMESHARE_HOA')`.
 * Fails closed with `HOA_LEGAL_ENTITY_VKN_MISSING` if not provisioned.
 */
export async function resolveHoaEntityVknTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  explicitHoaVknId?: string | null,
): Promise<{
  readonly vknId: string;
  readonly entityRole: string;
  readonly hoaFiscalMode: string | null;
  readonly logoCompanyNr: number;
  readonly logoPeriodNr: number;
}> {
  const cleanTenantUuid = typeof tenantUuid === 'string' ? tenantUuid.trim() : '';
  if (!UUID_REGEX.test(cleanTenantUuid)) {
    throw new Error('TENANT_NOT_PROVISIONED: invalid tenant UUID');
  }
  await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [cleanTenantUuid]);

  if (explicitHoaVknId && UUID_REGEX.test(explicitHoaVknId.trim())) {
    const res = await client.query<{
      vkn_id: string;
      entity_role: string;
      hoa_fiscal_mode: string | null;
      logo_company_nr: number;
      logo_period_nr: number;
    }>(
      `SELECT vkn_id::text, entity_role, hoa_fiscal_mode, logo_company_nr, logo_period_nr
         FROM public.legal_entity_vkn
        WHERE tenant_id = $1::uuid
          AND vkn_id = $2::uuid
          AND entity_role IN ('HOA', 'TIMESHARE_HOA')
        LIMIT 1`,
      [cleanTenantUuid, explicitHoaVknId.trim()],
    );
    const row = res.rows[0];
    if (!row) {
      throw new Error(
        `HOA_LEGAL_ENTITY_VKN_MISSING: Explicit HOA VKN ${explicitHoaVknId} not found with entity_role IN ('HOA', 'TIMESHARE_HOA') for tenant ${cleanTenantUuid}.`,
      );
    }
    return {
      vknId: row.vkn_id,
      entityRole: row.entity_role,
      hoaFiscalMode: row.hoa_fiscal_mode,
      logoCompanyNr: Number(row.logo_company_nr),
      logoPeriodNr: Number(row.logo_period_nr),
    };
  }

  const res = await client.query<{
    vkn_id: string;
    entity_role: string;
    hoa_fiscal_mode: string | null;
    logo_company_nr: number;
    logo_period_nr: number;
  }>(
    `SELECT vkn_id::text, entity_role, hoa_fiscal_mode, logo_company_nr, logo_period_nr
       FROM public.legal_entity_vkn
      WHERE tenant_id = $1::uuid
        AND entity_role IN ('HOA', 'TIMESHARE_HOA')
      ORDER BY created_at ASC`,
    [cleanTenantUuid],
  );
  if (res.rows.length === 0) {
    throw new Error(
      `HOA_LEGAL_ENTITY_VKN_MISSING: Dedicated HOA legal_entity_vkn (entity_role IN ('HOA', 'TIMESHARE_HOA')) is not provisioned for tenant ${cleanTenantUuid}.`,
    );
  }
  if (res.rows.length > 1) {
    throw new Error(
      `HOA_LEGAL_ENTITY_VKN_AMBIGUOUS: Multiple HOA legal_entity_vkn rows found for tenant ${cleanTenantUuid}; pass explicit hoaVknId.`,
    );
  }
  const row = res.rows[0]!;
  return {
    vknId: row.vkn_id,
    entityRole: row.entity_role,
    hoaFiscalMode: row.hoa_fiscal_mode,
    logoCompanyNr: Number(row.logo_company_nr),
    logoPeriodNr: Number(row.logo_period_nr),
  };
}

export const FOLIO_WINDOW_PURPOSE_VALUES = [
  'ACCOMMODATION',
  'INCIDENTALS',
  'SPA_CLINIC',
  'CORPORATE',
  'AGENCY',
  'HOA',
] as const;

export type CanonicalFolioWindowPurpose = (typeof FOLIO_WINDOW_PURPOSE_VALUES)[number];

export function defaultCanonicalWindowPurposeForNumber(windowNumber: number): CanonicalFolioWindowPurpose {
  switch (windowNumber) {
    case 1:
      return 'ACCOMMODATION';
    case 2:
      return 'INCIDENTALS';
    case 3:
      return 'SPA_CLINIC';
    case 4:
      return 'HOA';
    case 5:
      return 'INCIDENTALS';
    case 6:
    case 7:
      return 'CORPORATE';
    case 8:
      return 'AGENCY';
    default:
      return 'INCIDENTALS';
  }
}

export function normalizeCanonicalWindowPurpose(
  raw: string | null | undefined,
  windowNumber = 1,
): CanonicalFolioWindowPurpose {
  const clean = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if ((FOLIO_WINDOW_PURPOSE_VALUES as readonly string[]).includes(clean)) {
    return clean as CanonicalFolioWindowPurpose;
  }
  if (!clean) {
    return defaultCanonicalWindowPurposeForNumber(windowNumber);
  }
  if (/(SPA|CLINIC|MEDICAL|FTR|13L|THERMAL|WELLNESS)/.test(clean)) return 'SPA_CLINIC';
  if (/(HOA|AIDAT|TIMESHARE|OWNER)/.test(clean)) return 'HOA';
  if (/(AGENCY|OTA|TOUR)/.test(clean)) return 'AGENCY';
  if (/(CORP|COMPANY|CITY_LEDGER|GROUP|PM_EVENT)/.test(clean)) return 'CORPORATE';
  if (/(INCIDENTAL|EXTRA|POS|FNB|PERSONAL|OUTLET|WALK_IN|LATE_CHARGE|CUSTOM_SPLIT)/.test(clean)) {
    return 'INCIDENTALS';
  }
  return 'ACCOMMODATION';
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
 * Deterministic system audit actor resolver (Wave-17 Sprint 03: O-P1-4).
 * Replaces non-deterministic `SELECT user_id FROM public.iam_staff_user ... LIMIT 1`
 * fallbacks so system/background actions are NEVER falsely attributed to a human staff row.
 * Resolves strictly `LOWER(username) = 'system.audit'` for the tenant, or fails closed
 * with `SYSTEM_AUDIT_ACTOR_NOT_PROVISIONED`.
 */
export async function resolveSystemAuditActorTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
): Promise<string> {
  const cleanTenantUuid = typeof tenantUuid === 'string' ? tenantUuid.trim() : '';
  if (!UUID_REGEX.test(cleanTenantUuid)) {
    throw new Error('TENANT_NOT_PROVISIONED: invalid tenant UUID');
  }

  const res = await client.query<{ user_id: string }>(
    `SELECT user_id::text
       FROM public.iam_staff_user
      WHERE tenant_id = $1::uuid
        AND LOWER(username) = 'system.audit'
      LIMIT 1`,
    [cleanTenantUuid],
  );

  const actorId = res.rows[0]?.user_id;
  if (!actorId) {
    throw new Error(
      `SYSTEM_AUDIT_ACTOR_NOT_PROVISIONED: Dedicated system audit actor (username = 'system.audit') is not provisioned for tenant ${cleanTenantUuid}.`,
    );
  }
  return actorId;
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
