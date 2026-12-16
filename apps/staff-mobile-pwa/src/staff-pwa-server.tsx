/**
 * @panoptesh/staff-mobile-pwa — Standalone HTTP/PWA Workstation Server
 *
 * Implements:
 * 1. GET / & GET /hk: Server-rendered MaidRoomTurnoverScreen with live turnovers,
 *    effort credits, minibar quick-tap logger, interactive RPC forms, and Service Worker.
 * 2. GET /valet & GET /pool-plant: Server-rendered ValetAndPoolPlantScreen with valet fleet,
 *    thermal pool sensors, backwash interlock alerts, and retrieval actions.
 * 3. GET /manifest.webmanifest: Standalone Web App Manifest for mobile staff PWA.
 * 4. GET /sw.js: Offline cache-first Service Worker with background sync hooks.
 * 5. GET /api/staff/live-state: Live state snapshot of getLiveStaffMobileStore().
 * 6. POST /api/staff/hk-room-status, /minibar-post, /pool-telemetry, /valet-dispatch.
 */

import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { URL } from 'node:url';
import {
  Decimal,
  verifySignedSessionToken,
  verifyActorSessionSignature,
  buildActorContextFromSessionPayload,
  getStaffDirectoryMember,
  PostgresStaffSessionStore,
  signBridgeEventPayload,
  buildCrossAppEventId,
  startCrossAppEventDelivery,
  assertBridgeSecretConfigured,
  isExplicitRamTestMode,
  can,
  toClientSafeError,
  type ActorContext,
} from '@panoptesh/kernel';
import {
  LivePostgresWriteThroughAdapter,
  getSharedPostgresPoolDriver,
  CoreHkAndCmmsRepository,
  CorePmsOperationsRepository,
  ServiceTicketRepository,
  depleteFefoBySkuAtomicTx,
  isHkSupervisorActor,
  HkAuthorizationError,
  HkInterlockError,
  toDeterministicUuid,
  type FefoSkuDepletionResult,
  type HkActorContext,
  type TicketStatus,
  resolveTenantWriteContextTx,
  resolveTenantContextErrorHttpStatus,
  loadStaffPwaCanonicalStateAsync,
  resolveActiveFolioWindowByRoomOrReservation,
  insertTaxedRevenuePostingTx,
  resolveStatutoryTaxRatesTx,
  FolioResolutionError,
  isPgConnectivityError,
  type DatabaseQueryClient,
  type PostgresPoolSqlDriver,
  type ResolvedTenantWriteContext,
} from '@panoptesh/db';
import {
  h,
  Fragment,
  renderToHtml,
  renderHospitalityAssetHeadLinks,
  renderHospitalityExternalScriptTag,
  tryServeStaticUiAsset,
  type VNode,
} from '@panoptesh/ui';
import {
  MaidRoomTurnoverScreen,
  ValetAndPoolPlantScreen,
  getLiveStaffMobileStore,
  type LiveRoomTurnover,
  type LiveMinibarPosting,
  type LivePoolReading,
  type LiveValetTicket,
  type LiveCmmsWorkOrder,
  type LivePreventiveMaintenanceLog,
  type StaffHkCondition,
  type StaffValetStatus,
  type StaffCmmsDefectCategory,
  type StaffCmmsSeverity,
  type StaffPreventiveMaintenanceTaskType,
} from './screens/StaffMobileScreens.js';
import {
  OfflinePwaMutationOutbox,
  CmmsAndLegionellaFieldController,
  type PwaActorRole,
  type PwaMutation,
  type PwaMutationType,
  type PwaMutationInput,
  type MutationSyncResult,
  type SyncReport,
} from './index.js';

void Fragment;

export type StaffMobilePwaServer = http.Server;

export interface CrossAppMutationPayload {
  readonly eventId: string;
  readonly sourceApp: 'pos-kds-terminal' | 'staff-mobile-pwa' | 'guest-owner-superapp';
  readonly eventType: string;
  readonly tenantId: string;
  readonly occurredAtIso: string;
  readonly payload: Record<string, unknown>;
}

export interface StaffPwaServerOptions {
  tenantId?: string;
  portalBridgeUrl?: string | undefined;
  requireAuth?: boolean | undefined;
  sessionHmacSecret?: string | undefined;
  bridgeHmacSecret?: string | undefined;
  pgDriver?: PostgresPoolSqlDriver | undefined;
  pgAdapter?: LivePostgresWriteThroughAdapter | undefined;
  enablePostgresWriteThrough?: boolean | undefined;
  onCrossAppMutation?: ((event: CrossAppMutationPayload) => void | Promise<void>) | undefined;
}

export async function resolveBusinessDateTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
): Promise<string> {
  const res = await client.query<{ bd: string | null }>(
    `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
     FROM public.resort_tenant_campus
     WHERE tenant_id = $1::uuid
     LIMIT 1`,
    [tenantUuid],
  );
  const bd = res.rows[0]?.bd;
  if (bd && /^\d{4}-\d{2}-\d{2}$/.test(bd)) {
    return bd;
  }
  throw new Error(
    `MISSING_PROPERTY_BUSINESS_DATE: Property '${tenantUuid}' has no configured current_business_date in public.resort_tenant_campus.`,
  );
}

class StaffUnitNotFoundError extends Error {
  public readonly statusCode = 404;
  public readonly code = 'UNIT_NOT_FOUND';

  constructor(message: string) {
    super(message);
    this.name = 'StaffUnitNotFoundError';
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function extractCanonicalUnitNumberCandidates(rawLabel?: string | null): string[] {
  const trimmed = String(rawLabel ?? '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'unassigned') return [];
  const candidates = new Set<string>();
  const add = (val: string): void => {
    const clean = val.trim();
    if (clean) candidates.add(clean.toUpperCase());
  };
  add(trimmed);
  if (trimmed.includes('·')) {
    const parts = trimmed.split('·').map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) add(parts[parts.length - 1]!);
  }
  const strippedRoomPrefix = trimmed.replace(/^(?:RM-|ROOM\s+|ODA\s+)/i, '').trim();
  if (strippedRoomPrefix && strippedRoomPrefix !== trimmed) {
    add(strippedRoomPrefix);
  }
  return Array.from(candidates);
}

function normalizeUnitNumberParam(rawLabel?: string | null): string | undefined {
  const trimmed = String(rawLabel ?? '').trim();
  if (!trimmed) return undefined;
  if (trimmed.includes('·')) {
    const parts = trimmed.split('·').map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1]!;
  }
  return trimmed;
}

async function resolveExistingPhysicalUnitTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  ref: { readonly unitId?: string | null; readonly roomLabel?: string | null },
  hkConditionToUpdate?: string | null,
): Promise<{ unitId: string; unitNumber: string; hkConditionStatus: string }> {
  const explicitUnitId =
    ref.unitId && UUID_PATTERN.test(ref.unitId.trim()) ? ref.unitId.trim() : null;
  const candidates = extractCanonicalUnitNumberCandidates(ref.roomLabel ?? ref.unitId);

  let found: { unit_id: string; unit_number: string; hk_condition_status: string } | undefined;
  if (explicitUnitId) {
    const res = await client.query<{
      unit_id: string;
      unit_number: string;
      hk_condition_status: string;
    }>(
      `SELECT unit_id::text, unit_number, hk_condition_status
         FROM public.physical_unit
        WHERE tenant_id = $1::uuid
          AND unit_id = $2::uuid
        LIMIT 1`,
      [tenantUuid, explicitUnitId],
    );
    found = res.rows[0];
  }
  if (!found && candidates.length > 0) {
    const res = await client.query<{
      unit_id: string;
      unit_number: string;
      hk_condition_status: string;
    }>(
      `SELECT unit_id::text, unit_number, hk_condition_status
         FROM public.physical_unit
        WHERE tenant_id = $1::uuid
          AND UPPER(TRIM(unit_number)) = ANY($2::text[])
        LIMIT 1`,
      [tenantUuid, candidates],
    );
    found = res.rows[0];
  }
  if (!found) {
    throw new StaffUnitNotFoundError(
      `UNIT_NOT_FOUND: Physical unit '${ref.roomLabel || ref.unitId || '(empty)'}' does not exist in tenant inventory.`,
    );
  }

  let nextHkStatus = found.hk_condition_status;
  if (hkConditionToUpdate && hkConditionToUpdate.trim()) {
    nextHkStatus = hkConditionToUpdate.trim().slice(0, 32);
    await client.query(
      `UPDATE public.physical_unit
          SET hk_condition_status = $3
        WHERE tenant_id = $1::uuid
          AND unit_id = $2::uuid`,
      [tenantUuid, found.unit_id, nextHkStatus],
    );
  }

  return {
    unitId: found.unit_id,
    unitNumber: found.unit_number,
    hkConditionStatus: nextHkStatus,
  };
}

async function queryLiveEarnedEffortCreditsTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  businessDate?: string,
): Promise<number> {
  const effectiveBusinessDate = businessDate ?? (await resolveBusinessDateTx(client, tenantUuid));
  const creditsRes = await client.query<{ total_credits: string }>(
    `SELECT COALESCE(
       SUM(effort_credits) FILTER (
         WHERE task_status IN ('CLEAN', 'CLEAN_DONE', 'CLEAN_UNINSPECTED', 'INSPECTED') AND business_date = $2::date
       ),
       0
     )::numeric(8,2)::text AS total_credits
     FROM public.hk_room_cleaning_task
     WHERE tenant_id = $1::uuid`,
    [tenantUuid, effectiveBusinessDate],
  );
  return Number(creditsRes.rows[0]?.total_credits ?? '0');
}

export async function persistHkTurnoverTx(
  client: DatabaseQueryClient,
  tenantCtx: ResolvedTenantWriteContext,
  room: LiveRoomTurnover,
  queueOrder = 1,
): Promise<string> {
  const resolvedUnit = await resolveExistingPhysicalUnitTx(
    client,
    tenantCtx.tenantUuid,
    {
      unitId: (room as LiveRoomTurnover & { unitId?: string }).unitId ?? null,
      roomLabel: room.roomNumber,
    },
    room.hkCondition,
  );
  const resolvedUnitId = resolvedUnit.unitId;
  const businessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
  // W3-4.1: Include businessDate in hkTaskUuid so consecutive days preserve full historical HK audit rows
  const hkTaskUuid = toDeterministicUuid('hk-task', `${tenantCtx.tenantUuid}:${resolvedUnit.unitNumber}:${businessDate}`);
  const isSuite = room.isLockOffVilla === true || /suite|villa|thermal|lock-off|deluxe/i.test(room.roomNumber);
  const effortCredits = typeof room.effortCredits === 'number' ? room.effortCredits : isSuite ? 2.5 : 1.0;
  const persistedTaskStatus =
    room.hkCondition === 'CLEAN' || room.hkCondition === 'CLEAN_UNINSPECTED'
      ? 'CLEAN_DONE'
      : room.hkCondition.slice(0, 24);
  const isCleanDone = persistedTaskStatus === 'CLEAN_DONE';
  const assignedAttendantUuid =
    room.assignedMaidId && UUID_PATTERN.test(room.assignedMaidId.trim())
      ? room.assignedMaidId.trim()
      : tenantCtx.actorStaffUserUuid;

  // Wave-15 Sprint 05 (N-P1-2): Resolve existing active hk_room_cleaning_task by (tenant_id, unit_id, business_date)
  // and update it in place rather than inserting an orphan CHECKOUT_TURNOVER row.
  const existingTaskRes = await client.query<{ hk_task_id: string }>(
    `SELECT hk_task_id::text
       FROM public.hk_room_cleaning_task
      WHERE tenant_id = $1::uuid
        AND unit_id = $2::uuid
        AND business_date = $3::date
        AND COALESCE(task_status, '') NOT IN ('CANCELLED', 'VOIDED')
      ORDER BY
        CASE WHEN task_status IN ('QUEUED', 'IN_PROGRESS', 'DIRTY', 'CLEAN_DONE', 'INSPECTED') THEN 0 ELSE 1 END,
        hk_task_id ASC
      LIMIT 1
      FOR UPDATE`,
    [tenantCtx.tenantUuid, resolvedUnitId, businessDate],
  );
  const existingHkTaskId = existingTaskRes.rows[0]?.hk_task_id ?? null;

  if (existingHkTaskId) {
    await client.query(
      `UPDATE public.hk_room_cleaning_task
          SET assigned_attendant_id = COALESCE($3::uuid, assigned_attendant_id),
              effort_credits = $4::numeric(5,2),
              task_status = $5,
              clean_started_at = COALESCE($6::timestamptz, clean_started_at),
              clean_done_at = COALESCE($7::timestamptz, clean_done_at),
              inspector_requested_at = COALESCE($8::timestamptz, inspector_requested_at),
              inspected_at = COALESCE($9::timestamptz, inspected_at)
        WHERE tenant_id = $1::uuid
          AND hk_task_id = $2::uuid`,
      [
        tenantCtx.tenantUuid,
        existingHkTaskId,
        assignedAttendantUuid,
        effortCredits.toFixed(2),
        persistedTaskStatus,
        room.cleanStartedAtIso ?? null,
        room.cleanDoneAtIso ?? null,
        isCleanDone ? room.cleanDoneAtIso ?? new Date().toISOString() : null,
        room.inspectedAtIso ?? null,
      ],
    );
    return existingHkTaskId;
  }

  await client.query(
    `INSERT INTO public.hk_room_cleaning_task (
       hk_task_id, tenant_id, seller_vkn_id, unit_id, business_date, assigned_attendant_id,
       task_type, effort_credits, queue_position_order, task_status,
       clean_started_at, clean_done_at, inspector_requested_at, inspected_at
     ) VALUES (
       $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::uuid,
       'CHECKOUT_TURNOVER', $7::numeric(5,2), $8, $9,
       $10::timestamptz, $11::timestamptz, $12::timestamptz, $13::timestamptz
     )
     ON CONFLICT (hk_task_id) DO UPDATE SET
       unit_id = EXCLUDED.unit_id,
       assigned_attendant_id = COALESCE(EXCLUDED.assigned_attendant_id, public.hk_room_cleaning_task.assigned_attendant_id),
       effort_credits = EXCLUDED.effort_credits,
       task_status = EXCLUDED.task_status,
       clean_started_at = COALESCE(EXCLUDED.clean_started_at, public.hk_room_cleaning_task.clean_started_at),
       clean_done_at = COALESCE(EXCLUDED.clean_done_at, public.hk_room_cleaning_task.clean_done_at),
       inspector_requested_at = COALESCE(EXCLUDED.inspector_requested_at, public.hk_room_cleaning_task.inspector_requested_at),
       inspected_at = COALESCE(EXCLUDED.inspected_at, public.hk_room_cleaning_task.inspected_at)`,
    [
      hkTaskUuid,
      tenantCtx.tenantUuid,
      tenantCtx.operatorVknUuid,
      resolvedUnitId,
      businessDate,
      assignedAttendantUuid,
      effortCredits.toFixed(2),
      Math.max(1, queueOrder),
      persistedTaskStatus,
      room.cleanStartedAtIso ?? null,
      room.cleanDoneAtIso ?? null,
      isCleanDone ? room.cleanDoneAtIso ?? new Date().toISOString() : null,
      room.inspectedAtIso ?? null,
    ],
  );
  return hkTaskUuid;
}

export interface HydratedStaffRoomTurnover extends LiveRoomTurnover {
  readonly unitId: string;
  readonly foStatus: string;
  readonly vipArrivalToday: boolean;
  readonly vipTier?: string | null;
  readonly assignedMaidName?: string | null;
  readonly hkTaskId?: string | null;
}

function resolveRequiredStaffTenantUuid(rawTenantId: string): string {
  const trimmed = rawTenantId.trim();
  if (!trimmed) {
    throw new Error('TENANT_ID_REQUIRED: explicit tenantId is required for Staff Mobile PWA persistence.');
  }
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)
    ? trimmed.toLowerCase()
    : toDeterministicUuid('tenant', trimmed);
}

export async function hydrateStaffRoomTurnoversFromPostgres(
  pgDriver: PostgresPoolSqlDriver,
  tenantId: string,
): Promise<HydratedStaffRoomTurnover[]> {
  const tenantUuid = resolveRequiredStaffTenantUuid(tenantId);
  return pgDriver.withTenantTransaction(tenantUuid, async (client) => {
    const businessDate = await resolveBusinessDateTx(client, tenantUuid);
    const res = await client.query<{
      unit_id: string;
      unit_number: string;
      block_name: string;
      fo_occupancy_status: string | null;
      hk_condition_status: string | null;
      is_composite_parent: boolean;
      category_code: string;
      category_name_tr: string;
      category_departure_credits: string;
      hk_task_id: string | null;
      assigned_attendant_id: string | null;
      assigned_attendant_name: string | null;
      task_effort_credits: string | null;
      sleep_skip_discrepancy: string | null;
      vip_arrival_today: boolean;
      vip_loyalty_tier: string | null;
      guest_eta: string | null;
    }>(
      `SELECT
         u.unit_id::text AS unit_id,
         u.unit_number,
         COALESCE(b.block_name, 'Main Wing') AS block_name,
         u.fo_occupancy_status,
         u.hk_condition_status,
         COALESCE(uc.is_composite_parent, false) AS is_composite_parent,
         COALESCE(uc.category_code, '') AS category_code,
         COALESCE(uc.category_name_tr, '') AS category_name_tr,
         COALESCE(uc.hk_departure_credits, 1.00)::numeric(5,2)::text AS category_departure_credits,
         t.hk_task_id::text AS hk_task_id,
         t.assigned_attendant_id::text AS assigned_attendant_id,
         s.full_name AS assigned_attendant_name,
         t.effort_credits::numeric(5,2)::text AS task_effort_credits,
         COALESCE(t.sleep_skip_discrepancy, 'NONE') AS sleep_skip_discrepancy,
         (vip_arr.vip_loyalty_tier IS NOT NULL) AS vip_arrival_today,
         vip_arr.vip_loyalty_tier AS vip_loyalty_tier,
         next_arr.guest_eta AS guest_eta
       FROM public.physical_unit u
       LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
       LEFT JOIN public.unit_category uc ON uc.category_id = u.category_id
       LEFT JOIN LATERAL (
         SELECT hk.hk_task_id, hk.assigned_attendant_id, hk.effort_credits, hk.sleep_skip_discrepancy
         FROM public.hk_room_cleaning_task hk
         WHERE hk.tenant_id = u.tenant_id
           AND hk.unit_id = u.unit_id
           AND hk.business_date = $2::date
         ORDER BY hk.queued_at DESC NULLS LAST, hk.hk_task_id DESC
         LIMIT 1
       ) t ON true
       LEFT JOIN public.iam_staff_user s ON s.user_id = t.assigned_attendant_id
       LEFT JOIN LATERAL (
         SELECT gp.vip_loyalty_tier
         FROM public.reservation_master rm
         INNER JOIN public.golden_profile gp ON gp.profile_id = rm.primary_profile_id
         WHERE rm.tenant_id = u.tenant_id
           AND rm.assigned_unit_id = u.unit_id
           AND rm.arrival_date = $2::date
           AND rm.reservation_status IN ('CONFIRMED', 'CHECKED_IN')
           AND UPPER(COALESCE(gp.vip_loyalty_tier, 'CLASSIC')) NOT IN ('', 'CLASSIC', 'STANDARD', 'NONE')
         ORDER BY rm.reservation_id DESC
         LIMIT 1
       ) vip_arr ON true
       LEFT JOIN LATERAL (
         SELECT TO_CHAR(rm.arrival_date, 'YYYY-MM-DD') AS guest_eta
         FROM public.reservation_master rm
         WHERE rm.tenant_id = u.tenant_id
           AND rm.assigned_unit_id = u.unit_id
           AND rm.reservation_status IN ('CONFIRMED', 'CHECKED_IN')
           AND rm.departure_date >= $2::date
         ORDER BY rm.arrival_date ASC
         LIMIT 1
       ) next_arr ON true
       WHERE u.tenant_id = $1::uuid
       ORDER BY COALESCE(b.block_name, ''), u.unit_number ASC`,
      [tenantUuid, businessDate],
    );

    return res.rows.map((u) => {
      const isLockOffVilla =
        u.is_composite_parent === true ||
        /lock[-_ ]?off|villa/i.test(`${u.category_code} ${u.category_name_tr}`);
      const parsedTaskCredits = u.task_effort_credits !== null ? Number(u.task_effort_credits) : NaN;
      const parsedCategoryCredits = Number(u.category_departure_credits);
      const effortCredits = Number.isFinite(parsedTaskCredits) && parsedTaskCredits > 0
        ? parsedTaskCredits
        : Number.isFinite(parsedCategoryCredits) && parsedCategoryCredits > 0
          ? parsedCategoryCredits
          : isLockOffVilla
            ? 2.5
            : 1.0;
      const rawDiscrepancy = (u.sleep_skip_discrepancy || 'NONE').toUpperCase();
      const sleepSkipDiscrepancy: 'NONE' | 'DND' | 'SLEEP_OUT' | 'SKIP' =
        rawDiscrepancy === 'DND' || rawDiscrepancy === 'SLEEP_OUT' || rawDiscrepancy === 'SKIP'
          ? rawDiscrepancy
          : 'NONE';
      return {
        unitId: u.unit_id,
        roomNumber: `${u.block_name} · ${u.unit_number}`,
        blockCode: u.block_name || 'Main Wing',
        unitType: u.category_name_tr || u.category_code || null,
        guestEta: u.guest_eta ?? null,
        foStatus: u.fo_occupancy_status || 'VACANT',
        hkCondition: (u.hk_condition_status || 'INSPECTED') as StaffHkCondition,
        assignedMaidId: u.assigned_attendant_id || 'UNASSIGNED',
        assignedMaidName: u.assigned_attendant_name ?? null,
        hkTaskId: u.hk_task_id ?? null,
        linenKitScanned: false,
        effortCredits,
        isLockOffVilla,
        vipArrivalToday: Boolean(u.vip_arrival_today),
        vipTier: u.vip_loyalty_tier ?? null,
        sleepSkipDiscrepancy,
      };
    });
  });
}

async function persistMinibarPostTx(
  client: DatabaseQueryClient,
  tenantCtx: ResolvedTenantWriteContext,
  posting: LiveMinibarPosting,
  quantity = 1,
): Promise<{
  readonly folioWindowId: string;
  readonly reservationId: string;
  readonly grossAmountTry: string;
  readonly fefoDepletion: FefoSkuDepletionResult | null;
}> {
  const resolvedFolio = await resolveActiveFolioWindowByRoomOrReservation(client, tenantCtx.tenantUuid, {
    unitNumber: posting.roomNumber,
    departmentCode: 'MINIBAR',
    trxCode: 'MINIBAR_AR',
    sellerVknId: tenantCtx.operatorVknUuid,
  });

  const businessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
  const safeQty = Math.max(1, Math.abs(quantity));
  const lookupKey = String(posting.itemCode ?? '').trim();
  if (!lookupKey) {
    throw new FolioResolutionError(422, 'MINIBAR_SKU_NOT_FOUND', 'Minibar itemCode / SKU is required.');
  }

  // Server-side catalog pricing ONLY (never trust client-submitted amountTry)
  const pluRes = await client.query<{
    plu_code: string;
    sale_price_try: string;
    tax_type_code: string;
    is_alcoholic_beverage: boolean;
  }>(
    `SELECT plu_code, sale_price_try::text, tax_type_code, is_alcoholic_beverage
       FROM public.pos_menu_plu_item
      WHERE tenant_id = $1::uuid
        AND (UPPER(plu_code) = UPPER($2) OR LOWER(item_name_tr) = LOWER($2))
      ORDER BY is_minibar_sku DESC
      LIMIT 1`,
    [tenantCtx.tenantUuid, lookupKey],
  );

  // Fail closed (D6): price and tax class come ONLY from the configured PLU row.
  const pluRow = pluRes.rows[0];
  if (!pluRow) {
    throw new FolioResolutionError(
      422,
      'MINIBAR_PRICE_NOT_CONFIGURED',
      `Minibar SKU '${lookupKey}' has no pos_menu_plu_item row; a configured sale price is required.`,
    );
  }
  const unitPriceDec = new Decimal(pluRow.sale_price_try);
  if (!unitPriceDec.isFinite() || unitPriceDec.lte(0)) {
    throw new FolioResolutionError(
      422,
      'MINIBAR_PRICE_NOT_CONFIGURED',
      `Minibar SKU '${lookupKey}' has no positive configured sale price.`,
    );
  }
  const taxTypeCode = String(pluRow.tax_type_code ?? '').trim();
  if (!taxTypeCode) {
    throw new FolioResolutionError(
      422,
      'MINIBAR_TAX_CLASS_NOT_CONFIGURED',
      `Minibar SKU '${lookupKey}' has no tax_type_code configured on its PLU row.`,
    );
  }
  const canonicalSkuCode = pluRow.plu_code.slice(0, 32);

  const cleanGrossDec = unitPriceDec.times(safeQty).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
  let kdvRatePct: 0 | 1 | 10 | 20;
  try {
    kdvRatePct = (await resolveStatutoryTaxRatesTx(client, tenantCtx.tenantUuid, businessDate, false, taxTypeCode))
      .kdvPct;
  } catch (taxErr: unknown) {
    const msg = taxErr instanceof Error ? taxErr.message : String(taxErr);
    if (msg.startsWith('TAX_CATEGORY_RATE_NOT_CONFIGURED') || msg.startsWith('UNSUPPORTED_STATUTORY_KDV_RATE')) {
      throw new FolioResolutionError(
        422,
        'STATUTORY_TAX_RATE_NOT_CONFIGURED',
        `No statutory KDV rate configured for '${taxTypeCode}' on ${businessDate}.`,
      );
    }
    throw taxErr;
  }
  const kdvDivisor = new Decimal(1).plus(new Decimal(kdvRatePct).div(100));
  const netDec = Decimal.max(new Decimal(0), cleanGrossDec.div(kdvDivisor).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN));
  const kdvDec = Decimal.max(new Decimal(0), cleanGrossDec.minus(netDec).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN));

  await insertTaxedRevenuePostingTx(client, tenantCtx, {
    folioWindowId: resolvedFolio.folioWindowId,
    sellerVknId: resolvedFolio.sellerVknId,
    stayId: resolvedFolio.stayId,
    unitId: resolvedFolio.unitId,
    businessDate,
    netAmountTry: netDec.toFixed(2),
    kdvRatePct,
    kdvAmountTry: kdvDec.toFixed(2),
    grossAmountTry: cleanGrossDec.toFixed(2),
    referenceNo: posting.postingId,
    sourceApp: 'PWA_MINIBAR',
    sourceRef: posting.postingId,
    debitLeg: {
      trxCode: 'MINIBAR_AR',
      usaliScheduleCode: 'SCH-AR-GUEST',
      logoGlAccountCode: '120.01.001',
      transactionGroup: 'RECEIVABLE',
      isRevenue: false,
    },
    revenueLeg: {
      trxCode: 'MINIBAR',
      usaliScheduleCode: 'SCH-02-MINIBAR',
      logoGlAccountCode: '600.02.002',
      transactionGroup: 'FNB_REVENUE',
      isRevenue: true,
    },
  });

  // Real FEFO Minibar Depot/Cart Stock Depletion (strictly filtered by WHERE sku_id = $2)
  const skuLookupRes = await client.query<{ sku_id: string }>(
    `SELECT sku_id::text
       FROM public.wms_sku_master
      WHERE tenant_id = $1::uuid
        AND (
          UPPER(sku_code) = UPPER($2)
          OR UPPER(sku_code) = UPPER($3)
          OR LOWER(sku_name_tr) = LOWER($3)
          OR sku_id::text = $3
        )
      LIMIT 1`,
    [tenantCtx.tenantUuid, canonicalSkuCode, lookupKey],
  );
  const matchedSkuId = skuLookupRes.rows[0]?.sku_id ?? null;
  let fefoDepletion: FefoSkuDepletionResult | null = null;
  if (matchedSkuId) {
    const minibarDepotRes = await client.query<{ depot_id: string }>(
      `SELECT d.depot_id::text
         FROM public.wms_depot_location d
         LEFT JOIN public.wms_depot_physical_lot l
           ON l.depot_id = d.depot_id
          AND l.tenant_id = d.tenant_id
          AND l.sku_id = $2::uuid
          AND l.qty_on_hand_stock_uom > 0
          AND l.expiry_date_skt >= $3::date
        WHERE d.tenant_id = $1::uuid
        ORDER BY
          CASE WHEN UPPER(d.depot_code) LIKE '%MINIBAR%' OR UPPER(d.depot_code) LIKE '%HK%' THEN 0 ELSE 1 END,
          CASE WHEN l.lot_id IS NOT NULL THEN 0 ELSE 1 END,
          d.depot_code ASC
        LIMIT 1`,
      [tenantCtx.tenantUuid, matchedSkuId, businessDate],
    );
    const minibarDepotId = minibarDepotRes.rows[0]?.depot_id;
    if (minibarDepotId) {
      fefoDepletion = await depleteFefoBySkuAtomicTx(
        client,
        tenantCtx.tenantUuid,
        matchedSkuId,
        safeQty.toFixed(4),
        {
          depotId: minibarDepotId,
          movementType: 'MINIBAR_ISSUE',
          businessDate,
          sellerVknId: resolvedFolio.sellerVknId,
          requireFullStock: false,
        },
      );
    }
  }

  return {
    folioWindowId: resolvedFolio.folioWindowId,
    reservationId: resolvedFolio.reservationId,
    grossAmountTry: cleanGrossDec.toFixed(2),
    fefoDepletion,
  };
}

async function persistCmmsWorkOrderTx(
  client: DatabaseQueryClient,
  tenantCtx: ResolvedTenantWriteContext,
  wo: LiveCmmsWorkOrder,
  options?: { readonly allowNullUnit?: boolean; readonly workOrderType?: string },
): Promise<void> {
  let resolvedUnit: { unitId: string; unitNumber: string; hkConditionStatus: string } | null = null;
  try {
    resolvedUnit = await resolveExistingPhysicalUnitTx(client, tenantCtx.tenantUuid, {
      unitId: wo.unitId,
      roomLabel: wo.roomNumber || wo.unitId,
    });
  } catch (err: unknown) {
    if (options?.allowNullUnit && err instanceof StaffUnitNotFoundError) {
      resolvedUnit = null;
    } else {
      throw err;
    }
  }

  const woUuid = toDeterministicUuid(`cmms_wo:${tenantCtx.tenantUuid}`, wo.workOrderId);
  const woTypeUpper = String(options?.workOrderType ?? '').trim().toUpperCase();
  const isOoo = wo.severity === 'OOO_BLOCKING' || woTypeUpper === 'OOO';
  const isOos = woTypeUpper === 'OOS' || String(wo.severity).toUpperCase() === 'OOS';
  const priority = isOoo || wo.severity === 'URGENT' ? 'P1' : 'P3';
  const holdClass = isOoo ? 'OOO' : isOos ? 'OOS' : 'NONE';
  const statusStr = wo.status.slice(0, 24);

  await client.query(
    `INSERT INTO public.cmms_engineering_work_order (
       wo_id, order_id, tenant_id, seller_vkn_id, unit_id, asset_qr_code,
       wo_priority, hold_classification, assigned_tech_user_id, wo_status, order_status,
       issue_description, previous_hk_condition_status
     ) VALUES ($1::uuid, $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6, $7, $8::uuid, $9, $9, $10, $11)
     ON CONFLICT (wo_id) DO UPDATE SET
       wo_status = EXCLUDED.wo_status,
       order_status = EXCLUDED.order_status,
       wo_priority = EXCLUDED.wo_priority,
       hold_classification = EXCLUDED.hold_classification`,
    [
      woUuid,
      tenantCtx.tenantUuid,
      tenantCtx.operatorVknUuid,
      resolvedUnit?.unitId ?? null,
      wo.workOrderId.slice(0, 32),
      priority,
      holdClass,
      tenantCtx.actorStaffUserUuid,
      statusStr,
      wo.description || null,
      resolvedUnit?.hkConditionStatus ?? null,
    ],
  );

  // W2-4.3: Atomically mark physical_unit OUT_OF_ORDER (or OUT_OF_SERVICE) on blocking CMMS work orders
  if (resolvedUnit && isOoo) {
    await client.query(
      `UPDATE public.physical_unit
          SET hk_condition_status = 'OUT_OF_ORDER'
        WHERE tenant_id = $1::uuid
          AND unit_id = $2::uuid`,
      [tenantCtx.tenantUuid, resolvedUnit.unitId],
    );
  } else if (resolvedUnit && isOos) {
    await client.query(
      `UPDATE public.physical_unit
          SET hk_condition_status = 'OUT_OF_SERVICE'
        WHERE tenant_id = $1::uuid
          AND unit_id = $2::uuid
          AND hk_condition_status <> 'OUT_OF_ORDER'`,
      [tenantCtx.tenantUuid, resolvedUnit.unitId],
    );
  }
}

async function persistPoolTelemetryTx(
  client: DatabaseQueryClient,
  tenantCtx: ResolvedTenantWriteContext,
  reading: LivePoolReading,
  legionellaChecked: boolean,
  legionellaWorkOrder?: LiveCmmsWorkOrder,
): Promise<void> {
  const tempNum = Number(String(reading.tempCelsius).replace(/[^0-9.-]/g, '').trim() || '0.0');
  const phNum = Number(String(reading.phLevel).replace(/[^0-9.-]/g, '').trim() || '0.0');
  const clNum = Number(String(reading.freeChlorinePpm).replace(/[^0-9.-]/g, '').trim() || '0.0');
  const combinedClNum = Number(String((reading as unknown as Record<string, unknown>)['combinedChlorinePpm'] ?? '0.0').replace(/[^0-9.-]/g, '').trim() || '0.0');
  const orpMv = Math.round(Number(String((reading as unknown as Record<string, unknown>)['orpMv'] ?? '720').replace(/[^0-9.-]/g, '').trim() || '720'));

  await client.query(
    `INSERT INTO public.pool_thermal_water_quality_log (
       water_log_id, tenant_id, seller_vkn_id, basin_code, basin_regime_type,
       water_temp_celsius, ph_value, free_chlorine_ppm, combined_chlorine_ppm, orp_mv, tested_by_user_id
     ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6::numeric(5,2), $7::numeric(4,2), $8::numeric(5,2), $9::numeric(5,2), $10::integer, $11::uuid)`,
    [
      randomUUID(),
      tenantCtx.tenantUuid,
      tenantCtx.operatorVknUuid,
      reading.poolId.slice(0, 24),
      legionellaChecked ? 'HOT_WATER_LOOP' : 'THERMAL_POOL',
      tempNum.toFixed(2),
      phNum.toFixed(2),
      clNum.toFixed(2),
      combinedClNum.toFixed(2),
      orpMv,
      tenantCtx.actorStaffUserUuid,
    ],
  );

  if (legionellaWorkOrder) {
    await persistCmmsWorkOrderTx(client, tenantCtx, legionellaWorkOrder, { allowNullUnit: true });
  }
}

async function persistValetDispatchTx(
  client: DatabaseQueryClient,
  tenantCtx: ResolvedTenantWriteContext,
  ticket: LiveValetTicket,
  reservationRef?: { readonly reservationId?: string | undefined; readonly roomNumber?: string | undefined },
): Promise<void> {
  const valetUuid = toDeterministicUuid(`valet:${tenantCtx.tenantUuid}`, ticket.ticketId);
  let resolvedReservationId: string | null = null;
  const rawResRef = reservationRef?.reservationId?.trim();
  if (rawResRef) {
    const resCheck = await client.query<{ reservation_id: string }>(
      `SELECT reservation_id::text
         FROM public.reservation_master
        WHERE tenant_id = $1::uuid
          AND (reservation_id::text = $2 OR pnr_code = $2)
        LIMIT 1`,
      [tenantCtx.tenantUuid, rawResRef],
    );
    resolvedReservationId = resCheck.rows[0]?.reservation_id ?? null;
  } else if (reservationRef?.roomNumber?.trim()) {
    const roomResCheck = await client.query<{ reservation_id: string }>(
      `SELECT rm.reservation_id::text
         FROM public.reservation_master rm
         JOIN public.physical_unit pu
           ON pu.unit_id = rm.assigned_unit_id AND pu.tenant_id = rm.tenant_id
        WHERE rm.tenant_id = $1::uuid
          AND pu.unit_number = $2
          AND rm.reservation_status IN ('CHECKED_IN', 'CONFIRMED')
        ORDER BY rm.arrival_date DESC
        LIMIT 1`,
      [tenantCtx.tenantUuid, reservationRef.roomNumber.trim()],
    );
    resolvedReservationId = roomResCheck.rows[0]?.reservation_id ?? null;
  }
  if (!resolvedReservationId) {
    throw new Error('RESERVATION_NOT_FOUND: a valid reservationId or occupied roomNumber is required for valet custody.');
  }
  await client.query(
    `INSERT INTO public.valet_vehicle_custody (
       valet_ticket_id, tenant_id, reservation_id, license_plate,
       parking_bay_code, key_safe_hook_no, valet_status
     ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'BAY-A01', 1, $5)
     ON CONFLICT (valet_ticket_id) DO UPDATE SET
       license_plate = EXCLUDED.license_plate,
       valet_status = EXCLUDED.valet_status`,
    [
      valetUuid,
      tenantCtx.tenantUuid,
      resolvedReservationId,
      ticket.plateNumber.slice(0, 20) || '',
      ticket.status.slice(0, 24),
    ],
  );
}

class CmmsAssetNotFoundError extends Error {
  public readonly statusCode = 404;
  public readonly code = 'CMMS_ASSET_NOT_FOUND';
  constructor(assetCode: string) {
    super(`CMMS_ASSET_NOT_FOUND: Equipment asset '${assetCode}' was not found for this tenant.`);
    this.name = 'CmmsAssetNotFoundError';
  }
}

class InsufficientSparePartStockError extends Error {
  public readonly statusCode = 409;
  public readonly code = 'INSUFFICIENT_SPARE_PART_STOCK';
  constructor(message: string) {
    super(message);
    this.name = 'InsufficientSparePartStockError';
  }
}

async function persistPreventiveMaintenanceTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  pmLog: LivePreventiveMaintenanceLog,
): Promise<{
  readonly verifiedAssetId: string;
  readonly verifiedAssetCode: string;
  readonly depletedCostTry: string;
}> {
  const cleanAssetCode = pmLog.assetId.trim();
  if (!cleanAssetCode) {
    throw new CmmsAssetNotFoundError('');
  }
  const assetRes = await client.query<{ asset_id: string; asset_code: string; unit_id: string | null }>(
    `SELECT asset_id::text, asset_code, unit_id::text
       FROM public.cmms_equipment_asset
      WHERE tenant_id = $1::uuid
        AND is_active = true
        AND (
          UPPER(asset_code) = UPPER($2)
          OR UPPER(COALESCE(asset_qr_code, '')) = UPPER($2)
          OR asset_id::text = $2
        )
      LIMIT 1`,
    [tenantUuid, cleanAssetCode],
  );
  const verifiedAsset = assetRes.rows[0];
  if (!verifiedAsset) {
    throw new CmmsAssetNotFoundError(cleanAssetCode);
  }

  const vknRes = await client.query<{ vkn_id: string }>(
    `SELECT vkn_id::text FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid LIMIT 1`,
    [tenantUuid],
  );
  const vknUuid = vknRes.rows[0]?.vkn_id ?? null;

  // P1-07: Route preventive maintenance into public.cmms_engineering_work_order (never engineering_legionella_and_energy_log)
  const pmWoUuid = toDeterministicUuid(`cmms_pm_wo:${tenantUuid}`, pmLog.logId);
  await client.query(
    `INSERT INTO public.cmms_engineering_work_order (
       wo_id, tenant_id, seller_vkn_id, unit_id, asset_qr_code,
       wo_priority, hold_classification, wo_status,
       issue_description, resolution_notes, completed_at, verified_at
     ) VALUES (
       $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5,
       'ROUTINE', 'NONE', 'VERIFIED_CLOSED',
       $6, $7, NOW(), NOW()
     )
     ON CONFLICT (wo_id) DO UPDATE SET
       resolution_notes = EXCLUDED.resolution_notes,
       completed_at = NOW(),
       verified_at = NOW()`,
    [
      pmWoUuid,
      tenantUuid,
      vknUuid,
      verifiedAsset.unit_id,
      verifiedAsset.asset_code.slice(0, 32),
      `Preventive Maintenance (${pmLog.taskType}): ${verifiedAsset.asset_code}`,
      (pmLog.notes || `PM task ${pmLog.taskType} completed on ${verifiedAsset.asset_code}`).slice(0, 500),
    ],
  );

  await client.query(
    `UPDATE public.cmms_equipment_asset
        SET last_pm_at = NOW(),
            updated_at = NOW()
      WHERE tenant_id = $1::uuid AND asset_id = $2::uuid`,
    [tenantUuid, verifiedAsset.asset_id],
  );

  const skuCode = pmLog.sparePartSku.trim().slice(0, 32);
  let depletedCostDec = new Decimal('0');
  if (skuCode) {
    const skuRes = await client.query<{ sku_id: string }>(
      `SELECT sku_id::text
         FROM public.wms_sku_master
        WHERE tenant_id = $1::uuid
          AND (UPPER(sku_code) = UPPER($2) OR sku_id::text = $2)
        LIMIT 1`,
      [tenantUuid, skuCode],
    );
    const matchedSkuId = skuRes.rows[0]?.sku_id;
    if (!matchedSkuId) {
      throw new InsufficientSparePartStockError(
        `INSUFFICIENT_SPARE_PART_STOCK: Spare part SKU '${skuCode}' is not configured in wms_sku_master or has zero physical lots.`,
      );
    }
    const qtyUsed = Math.max(1, Math.abs(pmLog.sparePartQtyUsed || 1));
    const engDepotRes = await client.query<{ depot_id: string }>(
      `SELECT d.depot_id::text
         FROM public.wms_depot_location d
         LEFT JOIN public.wms_depot_physical_lot l
           ON l.depot_id = d.depot_id
          AND l.tenant_id = d.tenant_id
          AND l.sku_id = $2::uuid
          AND l.qty_on_hand_stock_uom > 0
          AND l.expiry_date_skt >= $3::date
        WHERE d.tenant_id = $1::uuid
        ORDER BY
          CASE WHEN UPPER(d.depot_code) LIKE '%ENG%' OR UPPER(d.depot_code) LIKE '%CMMS%' OR UPPER(d.depot_code) LIKE '%TECH%' THEN 0 ELSE 1 END,
          CASE WHEN l.lot_id IS NOT NULL THEN 0 ELSE 1 END,
          d.depot_code ASC
        LIMIT 1`,
      [tenantUuid, matchedSkuId, businessDate],
    );
    const engDepotId = engDepotRes.rows[0]?.depot_id;
    if (!engDepotId) {
      throw new InsufficientSparePartStockError(
        `INSUFFICIENT_SPARE_PART_STOCK: No depot configured for spare part SKU '${skuCode}'.`,
      );
    }
    try {
      const depletion = await depleteFefoBySkuAtomicTx(
        client,
        tenantUuid,
        matchedSkuId,
        qtyUsed.toFixed(4),
        {
          depotId: engDepotId,
          movementType: 'PM_SPARE_PART_ISSUE',
          businessDate,
          sellerVknId: vknUuid,
          requireFullStock: true,
        },
      );
      for (const lot of depletion.depletedLots) {
        depletedCostDec = depletedCostDec.plus(
          new Decimal(lot.unitCostTry).times(new Decimal(lot.depletedQty)),
        );
      }
    } catch (depErr: unknown) {
      const errCode = (depErr as { code?: string })?.code;
      if (
        errCode === 'INSUFFICIENT_FEFO_LOT_STOCK' ||
        (depErr instanceof Error && depErr.message.includes('INSUFFICIENT_FEFO_LOT_STOCK'))
      ) {
        throw new InsufficientSparePartStockError(
          `INSUFFICIENT_SPARE_PART_STOCK: Insufficient on-hand wms_depot_physical_lot stock for spare part SKU '${skuCode}' (requested ${qtyUsed}).`,
        );
      }
      throw depErr;
    }
  }

  return {
    verifiedAssetId: verifiedAsset.asset_id,
    verifiedAssetCode: verifiedAsset.asset_code,
    depletedCostTry: depletedCostDec.toFixed(2),
  };
}

const SW_SCRIPT = `
const CACHE_NAME = 'panoptesh-staff-mobile-v2';
const PRECACHE_URLS = [
  '/hk',
  '/valet',
  '/pool-plant',
  '/manifest.webmanifest',
  '/api/staff/live-state'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'GET' && url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cached) =>
        cached ||
        fetch(event.request).then((networkRes) => {
          if (networkRes.status === 200) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkRes;
        })
      )
    );
    return;
  }
  if (event.request.method === 'GET' && (url.pathname === '/hk' || url.pathname === '/valet' || url.pathname === '/pool-plant' || url.pathname === '/thermal' || url.pathname === '/maintenance' || url.pathname.startsWith('/api/staff/live-state'))) {
    event.respondWith(
      fetch(event.request)
        .then((networkRes) => {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return networkRes;
        })
        .catch(() => caches.match(event.request).then((res) => res || Promise.reject('offline')))
    );
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'staff-outbox-sync') {
    event.waitUntil(
      fetch('/api/staff/offline-outbox-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trigger: 'service-worker-background-sync' })
      }).catch(() => {})
    );
  }
});
`.trim();

const WEB_MANIFEST = {
  name: 'Panoptesh Staff Mobile PWA',
  short_name: 'Staff Mobile',
  display: 'standalone',
  start_url: '/hk',
  background_color: '#0f172a',
  theme_color: '#0d9488',
  icons: [
    {
      src: '/icons/staff-192.png',
      sizes: '192x192',
      type: 'image/png',
    },
  ],
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function parseRequestBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  if (chunks.length === 0) return {};
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};

  const contentType = (req.headers['content-type'] ?? '').toLowerCase();
  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(raw);
    } catch {
      return { raw };
    }
  }
  if (contentType.includes('application/x-www-form-urlencoded')) {
    const params = new URLSearchParams(raw);
    const result: Record<string, unknown> = {};
    for (const [key, val] of params.entries()) {
      result[key] = val;
    }
    return result;
  }
  try {
    return JSON.parse(raw);
  } catch {
    const params = new URLSearchParams(raw);
    const result: Record<string, unknown> = {};
    for (const [key, val] of params.entries()) {
      result[key] = val;
    }
    return Object.keys(result).length > 0 ? result : { raw };
  }
}

function renderStaffDocumentHtml(
  title: string,
  screenVNode: VNode,
  activeRoute: 'hk' | 'valet' | 'pool-plant' | 'maintenance',
  formsHtml: string,
): string {
  void formsHtml;
  const renderedContent = renderToHtml(screenVNode);
  const assetHeadLinks = renderHospitalityAssetHeadLinks();
  const clientScriptTag = renderHospitalityExternalScriptTag('staff-mobile');

  return `<!DOCTYPE html>
<html lang="en" data-theme="travertine">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#F7F5F0" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <script>(function(){try{var t=localStorage.getItem('panoptes_theme');if(t==='travertine'||t==='dusk'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();</script>
  <title>${escapeHtml(title)}</title>
  <link rel="manifest" href="/manifest.webmanifest" />
  ${assetHeadLinks}
  <style>
    body {
      background: var(--bg-canvas);
      color: var(--text-primary);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      padding-bottom: 68px;
    }
    .top-nav {
      background: var(--surface-1);
      border-bottom: 1px solid var(--border-hairline);
      height: 52px;
      padding: 0 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      position: sticky;
      top: 0;
      z-index: 60;
    }
    .top-nav .brand {
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 14.5px;
      color: var(--text-primary);
      display: flex;
      align-items: center;
      gap: 8px;
      white-space: nowrap;
    }
    .top-nav .nav-links {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .top-nav .nav-link {
      color: var(--text-secondary);
      text-decoration: none;
      padding: 6px 12px;
      border-radius: var(--radius-sm);
      font-weight: 500;
      font-size: 13px;
      border: 1px solid transparent;
      background: transparent;
      transition: all 0.14s ease;
    }
    .top-nav .nav-link:hover {
      background: var(--surface-2);
      color: var(--text-primary);
    }
    .top-nav .nav-link.active {
      color: var(--text-inverse);
      background: var(--accent-primary);
      font-weight: 600;
    }
    main {
      flex: 1;
      padding: 20px 24px 96px;
      max-width: 1360px;
      margin: 0 auto;
      width: 100%;
    }
    .turnover-grid {
      display: grid !important;
      grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)) !important;
      gap: 12px !important;
    }
    .pool-plant-grid,
    .valet-grid {
      display: grid !important;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)) !important;
      gap: 12px !important;
    }
    .minibar-grid,
    .minibar-items-grid {
      display: grid !important;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)) !important;
      gap: 10px !important;
    }
    .turnover-card {
      background: var(--surface-1);
      border: 1px solid var(--border-hairline);
      border-radius: var(--radius-md);
      padding: 14px 16px;
      box-shadow: var(--shadow-card);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .pwa-header {
      background: var(--surface-1);
      border: 1px solid var(--border-hairline);
      border-radius: var(--radius-md);
      padding: 14px 16px;
      box-shadow: var(--shadow-card);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .pwa-title-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .stage-action-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .stage-action-grid button {
      min-height: 44px;
    }
    @media (max-width: 900px) {
      .top-nav .nav-links {
        display: none !important;
      }
      main {
        padding: 12px;
      }
      .turnover-grid {
        grid-template-columns: 1fr !important;
      }
    }
  </style>
</head>
<body>
  <header class="top-nav">
    <div class="brand">
      <span class="neon-brand-dot"></span>
      <span class="editorial-serif" style="font-size:18px;">Panoptes Staff</span>
      <span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:500;color:var(--status-ready-text);background:var(--status-ready-bg);padding:2px 9px;border-radius:999px;margin-left:4px;">
        <span class="neon-sync-dot"></span>
        <span>Synced</span>
      </span>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
      <nav class="nav-links" aria-label="Staff Navigation">
        <a href="/hk" class="nav-link ${activeRoute === 'hk' ? 'active' : ''}">Rooms</a>
        <a href="/pool-plant" class="nav-link ${activeRoute === 'pool-plant' ? 'active' : ''}">Thermal Pool</a>
        <a href="/maintenance" class="nav-link ${activeRoute === 'maintenance' ? 'active' : ''}">Maintenance</a>
        <a href="/valet" class="nav-link ${activeRoute === 'valet' ? 'active' : ''}">Valet</a>
      </nav>
      <button type="button" class="theme-toggle-btn" data-action="toggle-theme" data-testid="theme-toggle-btn" aria-label="Toggle light and dark theme" title="Switch Light / Dark Theme"><span class="theme-toggle-icon" aria-hidden="true">☾</span><span class="theme-toggle-label">Dark</span></button>
    </div>
  </header>
  <main>
    ${renderedContent}
    <section
      data-testid="staff-dept-tickets-section"
      data-staff-dept-tickets="true"
      style="margin-top: 16px; background: var(--surface-1); border: 1px solid var(--border-hairline); border-radius: var(--radius-md); padding: 14px 16px;"
    >
      <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; border-bottom: 1px solid var(--border-hairline); padding-bottom: 8px;">
        <div>
          <h3 style="font-size: 14.5px; font-weight: 600; color: var(--text-primary); margin: 0;">Department Requests</h3>
          <div style="font-size: 12px; color: var(--text-muted);">Active tasks assigned to your department</div>
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <span data-staff-tickets-scope="true" style="font-size: 12px; color: var(--text-secondary);">Active Queue</span>
          <button
            type="button"
            data-staff-tickets-refresh="true"
            class="neon-btn-secondary"
            style="padding: 5px 10px; font-size: 12px;"
          >
            Refresh
          </button>
        </div>
      </div>
      <div
        data-staff-tickets-banner="true"
        role="alert"
        style="display: none; margin-bottom: 10px; padding: 8px 12px; border-radius: var(--radius-sm); font-size: 12.5px; font-weight: 500;"
      ></div>
      <div data-staff-tickets-list="true" style="display: flex; flex-direction: column; gap: 8px;">
        <div style="font-size: 13px; color: var(--text-muted); text-align: center; padding: 10px 0;">
          Loading active requests...
        </div>
      </div>
    </section>
  </main>
  <nav class="neon-bottom-nav" aria-label="Mobile Staff Navigation">
    <a href="/hk" class="${activeRoute === 'hk' ? 'active' : ''}"><span>Rooms</span></a>
    <a href="/pool-plant" class="${activeRoute === 'pool-plant' ? 'active' : ''}"><span>Thermal Pool</span></a>
    <a href="/maintenance" class="${activeRoute === 'maintenance' ? 'active' : ''}"><span>Maintenance</span></a>
    <a href="/valet" class="${activeRoute === 'valet' ? 'active' : ''}"><span>Valet</span></a>
  </nav>
  <script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('Staff SW registration failed:', err));
      });
    }
    (function() {
      document.addEventListener('click', function(ev) {
        var target = ev.target;
        if (!target || typeof target.closest !== 'function') return;
        var cmmsBtn = target.closest('[data-testid="cmms-defect-submit-btn"], [data-action="staff-create-cmms-ticket"]');
        if (cmmsBtn) {
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          var form = cmmsBtn.closest('form') || document.querySelector('[data-testid="staff-cmms-defect-form"]');
          var unitInput = form && form.querySelector('input[name="unitId"]');
          var catSelect = form && form.querySelector('select[name="defectCategory"]');
          var sevSelect = form && form.querySelector('select[name="severity"]');
          var holdSelect = form && form.querySelector('select[name="holdClassification"]');
          var oooStartInput = form && form.querySelector('input[name="oooStartDate"]');
          var oooEndInput = form && form.querySelector('input[name="oooEndDate"]');
          var descInput = form && form.querySelector('input[name="description"]');

          var unitIdVal = (unitInput && unitInput.value) || cmmsBtn.getAttribute('data-unit-id') || 'Unassigned';
          var catVal = (catSelect && catSelect.value) || 'GENERAL_MAINTENANCE';
          var sevVal = (sevSelect && sevSelect.value) || 'ROUTINE';
          var holdVal = (holdSelect && holdSelect.value) || '';
          var oooStartVal = (oooStartInput && oooStartInput.value) || '';
          var oooEndVal = (oooEndInput && oooEndInput.value) || '';
          var descVal = (descInput && descInput.value) || '';

          fetch('/api/staff/create-cmms-ticket', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              unitId: unitIdVal,
              roomNumber: unitIdVal,
              defectCategory: catVal,
              severity: sevVal,
              holdClassification: holdVal || undefined,
              oooStartDate: oooStartVal || undefined,
              oooEndDate: oooEndVal || undefined,
              description: descVal
            })
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && data.workOrderId) {
              var listEl = document.querySelector('[data-testid="staff-live-cmms-list"]');
              if (listEl) {
                var row = document.createElement('div');
                row.setAttribute('data-testid', 'live-cmms-ticket-' + data.workOrderId);
                row.className = 'flex flex-wrap items-center justify-between gap-2 p-2.5 rounded border text-xs';
                row.style.background = 'var(--surface-2)';
                row.style.borderColor = 'var(--border-hairline)';
                row.innerHTML =
                  '<span class="font-mono font-semibold" style="color:var(--text-primary);">' + data.workOrderId + '</span>' +
                  '<span style="color:var(--text-secondary);">' + data.unitId + '</span>' +
                  '<span class="atelier-pill atelier-pill--neutral">' + data.defectCategory + '</span>' +
                  '<span class="atelier-pill atelier-pill--warm">' + data.severity + '</span>' +
                  '<span class="atelier-pill atelier-pill--ready">' + data.status + '</span>';
                listEl.appendChild(row);
              }
              if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                window.PanopteshUI.toast(
                  'CMMS Maintenance Ticket Dispatched',
                  data.workOrderId + ' (' + data.defectCategory + ' · ' + data.severity + ') created for ' + data.unitId + '.',
                  'success'
                );
              }
            }
          })
          .catch(function() {});
          return;
        }

        var pmBtn = target.closest('[data-testid="staff-log-pm-btn"], [data-action="staff-log-preventive-maintenance"]');
        if (pmBtn) {
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          var pmForm = pmBtn.closest('form') || document.querySelector('[data-testid="staff-preventive-maintenance-form"]');
          var assetInput = pmForm && pmForm.querySelector('input[name="assetId"]');
          var unitZoneInput = pmForm && pmForm.querySelector('input[name="unitOrZoneId"]');
          var taskSelect = pmForm && pmForm.querySelector('select[name="taskType"]');
          var skuInput = pmForm && pmForm.querySelector('input[name="sparePartSku"]');

          var assetVal = (assetInput && assetInput.value) || pmBtn.getAttribute('data-asset-id') || '';
          var unitZoneVal = (unitZoneInput && unitZoneInput.value) || pmBtn.getAttribute('data-unit-or-zone-id') || 'Unassigned';
          var taskVal = (taskSelect && taskSelect.value) || pmBtn.getAttribute('data-task-type') || 'DEMIRBAS_INVENTORY_AUDIT';
          var skuVal = (skuInput && skuInput.value) || pmBtn.getAttribute('data-spare-part-sku') || '';
          var qtyVal = parseInt(String(pmBtn.getAttribute('data-spare-part-qty') || '1'), 10) || 1;

          fetch('/api/staff/log-preventive-maintenance', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              assetId: assetVal,
              unitOrZoneId: unitZoneVal,
              taskType: taskVal,
              sparePartSku: skuVal,
              sparePartQtyUsed: qtyVal
            })
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && data.logId) {
              var pmListEl = document.querySelector('[data-testid="staff-live-pm-logs-list"]');
              if (pmListEl) {
                var pmRow = document.createElement('div');
                pmRow.setAttribute('data-testid', 'live-pm-log-' + data.logId);
                pmRow.className = 'flex flex-wrap items-center justify-between gap-2 p-2 rounded border text-xs';
                pmRow.style.background = 'var(--surface-2)';
                pmRow.style.borderColor = 'var(--border-hairline)';
                pmRow.innerHTML =
                  '<span class="font-mono font-semibold" style="color:var(--text-primary);">' + data.logId + '</span>' +
                  '<span style="color:var(--text-secondary);">' + data.assetId + '</span>' +
                  '<span class="atelier-pill atelier-pill--neutral">' + data.taskType + '</span>' +
                  '<span class="atelier-pill atelier-pill--warm">' + data.sparePartSku + ' (-' + data.sparePartQtyUsed + ')</span>' +
                  '<span class="atelier-pill atelier-pill--ready">Verified</span>';
                pmListEl.appendChild(pmRow);
              }
              if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                window.PanopteshUI.toast(
                  'Preventive Maintenance & Demirbaş Verified',
                  data.logId + ' (' + data.taskType + ') logged for ' + data.assetId + ' (' + data.sparePartSku + ' -' + data.sparePartQtyUsed + ').',
                  'success'
                );
              }
            }
          })
          .catch(function() {});
        }
      }, true);

      // Hydrate & control Dept Tickets panel (GET /api/staff/tickets + POST /api/staff/tickets/:id/transition)
      (function initStaffDeptTickets() {
        var section = document.querySelector('[data-staff-dept-tickets="true"]');
        if (!section) return;
        var listEl = section.querySelector('[data-staff-tickets-list="true"]');
        var scopeEl = section.querySelector('[data-staff-tickets-scope="true"]');
        var bannerEl = section.querySelector('[data-staff-tickets-banner="true"]');
        var refreshBtn = section.querySelector('[data-staff-tickets-refresh="true"]');

        function escHtml(s) {
          return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }

        function showBanner(msg, isError) {
          if (!bannerEl) return;
          bannerEl.style.display = 'block';
          if (isError) {
            bannerEl.style.background = 'var(--status-alert-bg)';
            bannerEl.style.border = '1px solid rgba(158,51,43,0.35)';
            bannerEl.style.color = 'var(--status-alert-text)';
          } else {
            bannerEl.style.background = 'var(--status-ready-bg)';
            bannerEl.style.border = '1px solid rgba(27,94,67,0.35)';
            bannerEl.style.color = 'var(--status-ready-text)';
          }
          bannerEl.textContent = msg;
        }

        function clearBanner() {
          if (!bannerEl) return;
          bannerEl.style.display = 'none';
          bannerEl.textContent = '';
        }

        async function loadDeptTickets() {
          if (!listEl) return;
          try {
            var resp = await fetch('/api/staff/tickets');
            var data = await resp.json().catch(function() { return {}; });
            if (!resp.ok || !data.ok) {
              var errMsg = 'Failed to load dept tickets (' + resp.status + '): ' + ((data && (data.message || data.error)) || resp.statusText);
              showBanner(errMsg, true);
              listEl.innerHTML = '<div style="font-size: 0.78rem; color: #fda4af; text-align: center; padding: 0.5rem;">' + escHtml(errMsg) + '</div>';
              return;
            }
            if (scopeEl && data.actor) {
              scopeEl.textContent = 'Dept ' + data.actor.departmentNo + ' · Tier ' + data.actor.privilegeTier;
            }
            var tickets = Array.isArray(data.tickets) ? data.tickets : [];
            if (tickets.length === 0) {
              listEl.innerHTML = '<div style="font-size: 0.8rem; color: var(--text-muted); text-align: center; padding: 0.75rem 0;">No active tickets assigned to your department scope.</div>';
              return;
            }
            listEl.innerHTML = tickets.map(function(t) {
              var tid = escHtml(t.ticket_id);
              var st = String(t.ticket_status || 'NEW');
              var prioColor = t.priority_code === 'CRITICAL_VIP' ? '#9E332B' : t.priority_code === 'HIGH' ? '#9A6B3B' : '#1E4D45';
              return '<div data-testid="staff-ticket-card-' + escHtml(t.ticket_no) + '" style="background: var(--surface-2); border: 1px solid var(--border-hairline); border-left: 4px solid ' + prioColor + '; border-radius: 6px; padding: 0.75rem;">' +
                '<div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.35rem; margin-bottom: 0.35rem;">' +
                  '<span class="font-mono" style="font-weight: 700; font-size: 0.8rem; color: var(--text-primary);">' + escHtml(t.ticket_no) + ' · ' + escHtml(t.priority_code) + '</span>' +
                  '<span class="atelier-pill atelier-pill--warm" style="font-size: 0.7rem;">' + escHtml(st) + '</span>' +
                '</div>' +
                '<div style="font-size: 0.85rem; font-weight: 600; color: var(--text-primary); margin-bottom: 0.25rem;">' + escHtml(t.subject) + '</div>' +
                (t.description_text ? '<div style="font-size: 0.78rem; color: var(--text-secondary); margin-bottom: 0.5rem;">' + escHtml(t.description_text) + '</div>' : '') +
                '<div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.45rem;">' +
                  '<span style="font-size: 0.72rem; color: var(--text-muted);">Dept ' + escHtml(t.target_department_no) + (t.caller_name ? ' · ' + escHtml(t.caller_name) : '') + '</span>' +
                  '<div style="display: flex; gap: 0.35rem;">' +
                    '<button type="button" data-staff-tkt-act="ACKNOWLEDGED" data-staff-tkt-id="' + tid + '" class="btn btn-sm btn-secondary">Ack</button>' +
                    '<button type="button" data-staff-tkt-act="IN_PROGRESS" data-staff-tkt-id="' + tid + '" class="btn btn-sm btn-secondary">Start</button>' +
                    '<button type="button" data-staff-tkt-act="RESOLVED" data-staff-tkt-id="' + tid + '" class="btn btn-sm btn-primary" style="background: #1E4D45; color: #FFFFFF; border-color: #1E4D45;">Resolve</button>' +
                  '</div>' +
                '</div>' +
              '</div>';
            }).join('');
          } catch (err) {
            var netMsg = 'Network error loading dept tickets: ' + String(err);
            showBanner(netMsg, true);
            listEl.innerHTML = '<div style="font-size: 0.78rem; color: #fda4af; text-align: center; padding: 0.5rem;">' + escHtml(netMsg) + '</div>';
          }
        }

        section.addEventListener('click', async function(ev) {
          var target = ev.target;
          if (!target || typeof target.closest !== 'function') return;
          var actBtn = target.closest('button[data-staff-tkt-act]');
          if (!actBtn) return;
          var targetStatus = actBtn.getAttribute('data-staff-tkt-act');
          var ticketId = actBtn.getAttribute('data-staff-tkt-id');
          if (!targetStatus || !ticketId) return;
          actBtn.disabled = true;
          clearBanner();
          try {
            var payload = { targetStatus: targetStatus };
            if (targetStatus === 'RESOLVED') {
              payload.resolutionSummary = 'Resolved via Staff Mobile PWA';
            }
            var resp = await fetch('/api/staff/tickets/' + encodeURIComponent(ticketId) + '/transition', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            var data = await resp.json().catch(function() { return {}; });
            if (!resp.ok || !data.ok) {
              showBanner('Transition failed (' + resp.status + '): ' + ((data && (data.message || data.error)) || resp.statusText), true);
              actBtn.disabled = false;
              return;
            }
            var tNo = (data.ticket && data.ticket.ticket_no) || ticketId.slice(0, 8);
            showBanner('Ticket ' + tNo + ' updated to ' + targetStatus + '.', false);
            await loadDeptTickets();
          } catch (err) {
            showBanner('Transition network error: ' + String(err), true);
            actBtn.disabled = false;
          }
        });

        if (refreshBtn) {
          refreshBtn.addEventListener('click', function() {
            clearBanner();
            loadDeptTickets();
          });
        }

        loadDeptTickets();
      })();
    })();
  </script>
  ${clientScriptTag}
</body>
</html>`;
}

const STAFF_BRIDGE_IT_ADMIN_ROLES = new Set([
  'SUPERADMIN',
  'SUPER_ADMIN',
  'SYSTEM_ADMIN',
  'IT_ADMIN',
  'PROPERTY_IT_MANAGER',
  'GENERAL_MANAGER',
  'D01_GENERAL_MANAGER',
  'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
  'D20_PROPERTY_IT_MANAGER',
]);

function isMetadataOrPrivateBridgeHost(hostnameRaw: string): { isMetadata: boolean; isPrivateOrLocal: boolean } {
  const host = hostnameRaw.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === '169.254.169.254' ||
    host.startsWith('169.254.') ||
    host === 'metadata.google.internal' ||
    host === 'metadata' ||
    host.endsWith('.metadata.internal')
  ) {
    return { isMetadata: true, isPrivateOrLocal: true };
  }
  const isLoopbackOrPrivate =
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    !host.includes('.');
  return { isMetadata: false, isPrivateOrLocal: isLoopbackOrPrivate };
}

function validateAllowedBridgeUrl(
  rawUrl: string,
  initialBridgeUrl?: string,
): { valid: true; normalizedUrl: string } | { valid: false; reason: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: 'EMPTY_BRIDGE_URL' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'MALFORMED_BRIDGE_URL' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, reason: 'UNSUPPORTED_BRIDGE_PROTOCOL' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'CREDENTIALS_NOT_ALLOWED_IN_BRIDGE_URL' };
  }
  const hostCheck = isMetadataOrPrivateBridgeHost(parsed.hostname);
  if (hostCheck.isMetadata) {
    return { valid: false, reason: 'SSRF_METADATA_IP_BLOCKED' };
  }

  const allowlistedOrigins = new Set<string>();
  const explicitlyLocalTrustedOrigins = new Set<string>();
  const addAllowedCandidate = (candidate: string | undefined, allowLocal: boolean): void => {
    if (!candidate || !candidate.trim()) return;
    const withScheme = /^https?:\/\//i.test(candidate.trim())
      ? candidate.trim()
      : `https://${candidate.trim()}`;
    try {
      const u = new URL(withScheme);
      allowlistedOrigins.add(u.origin);
      if (allowLocal) explicitlyLocalTrustedOrigins.add(u.origin);
    } catch {
      // Ignore malformed env origin entry
    }
  };
  for (const entry of (process.env['PANOPTESH_BRIDGE_ALLOWLIST'] ?? '').split(',')) {
    addAllowedCandidate(entry, true);
  }
  addAllowedCandidate(initialBridgeUrl, true);
  addAllowedCandidate(process.env['PUBLIC_APP_URL'], false);
  addAllowedCandidate(process.env['VERCEL_PROJECT_PRODUCTION_URL'], false);

  if (hostCheck.isPrivateOrLocal && !explicitlyLocalTrustedOrigins.has(parsed.origin)) {
    return { valid: false, reason: 'SSRF_PRIVATE_OR_LOCAL_IP_BLOCKED' };
  }
  if (!allowlistedOrigins.has(parsed.origin)) {
    return { valid: false, reason: 'BRIDGE_URL_NOT_ALLOWLISTED' };
  }
  if (parsed.protocol !== 'https:' && !explicitlyLocalTrustedOrigins.has(parsed.origin)) {
    return { valid: false, reason: 'BRIDGE_URL_REQUIRES_HTTPS' };
  }
  return { valid: true, normalizedUrl: parsed.toString().replace(/\/+$/, '') };
}

export function createStaffMobilePwaServer(options?: StaffPwaServerOptions): StaffMobilePwaServer {
  const tenantId = options?.tenantId ?? 'default';
  const initialPortalBridgeUrl: string | undefined = options?.portalBridgeUrl;
  let currentPortalBridgeUrl: string | undefined = initialPortalBridgeUrl;
  assertBridgeSecretConfigured(
    initialPortalBridgeUrl,
    options?.bridgeHmacSecret ?? process.env['PANOPTESH_BRIDGE_HMAC_SECRET'],
  );
  const bridgeEventsEmitted: CrossAppMutationPayload[] = [];
  const pwaOutbox = new OfflinePwaMutationOutbox(true);
  const cmmsController = new CmmsAndLegionellaFieldController();
  const pgPersistenceEnabled = options?.enablePostgresWriteThrough !== false;
  const pgDriver: PostgresPoolSqlDriver | undefined = pgPersistenceEnabled
    ? (options?.pgDriver ?? getSharedPostgresPoolDriver())
    : undefined;
  const _pgWriteThrough =
    options?.pgAdapter ??
    (pgPersistenceEnabled && !options?.pgDriver ? new LivePostgresWriteThroughAdapter() : undefined);
  void _pgWriteThrough;

  let pgHydratePromise: Promise<void> | null = null;

  function mapPgValetStatus(raw: string | null | undefined): StaffValetStatus | null {
    switch (raw) {
      case 'PARKED':
        return 'PARKED';
      case 'RETRIEVAL_REQUESTED':
        return 'REQUESTED';
      case 'RETRIEVING':
        return 'RETRIEVING';
      case 'DELIVERED':
        return 'DELIVERED';
      default:
        return null;
    }
  }

  function isStaffCmmsDefectCategory(v: unknown): v is StaffCmmsDefectCategory {
    return (
      v === 'HVAC_GEOTHERMAL' ||
      v === 'PLUMBING_THERMAL' ||
      v === 'KALE_LOCK_BATTERY' ||
      v === 'FURNITURE_DEMIRBAS'
    );
  }

  function isStaffCmmsSeverity(v: unknown): v is StaffCmmsSeverity {
    return v === 'ROUTINE' || v === 'URGENT' || v === 'OOO_BLOCKING';
  }

  function isLiveCmmsWorkOrderStatus(v: unknown): v is LiveCmmsWorkOrder['status'] {
    return v === 'DISPATCHED_TO_CMMS' || v === 'IN_PROGRESS' || v === 'VERIFIED_CLOSED';
  }

  async function ensureStaffHydratedFromPostgres(): Promise<void> {
    if (!pgDriver) return;
    if (!pgHydratePromise) {
      pgHydratePromise = (async () => {
        const store = getLiveStaffMobileStore(tenantId);
        const [canonical, hydratedTurnovers, workOrders, staffSnap] = await Promise.all([
          loadStaffPwaCanonicalStateAsync(pgDriver, tenantId).catch(() => ({ units: [], completedEffortCredits: 0 })),
          hydrateStaffRoomTurnoversFromPostgres(pgDriver, tenantId).catch(() => []),
          new CoreHkAndCmmsRepository(pgDriver).listWorkOrders(tenantId, 100).catch(() => []),
          new CorePmsOperationsRepository(pgDriver).getStaffPwaLiveSnapshot(tenantId).catch(() => null),
        ]);
        if (staffSnap) {
          (store as unknown as Record<string, unknown>)['livePgStaffSnapshot'] = staffSnap;
          if (staffSnap.valetVehicles.length > 0) {
            const mappedValetTickets: LiveValetTicket[] = [];
            let unmappedValetCount = 0;
            for (const v of staffSnap.valetVehicles) {
              const mappedStatus = mapPgValetStatus(v.valet_status);
              if (!mappedStatus) {
                unmappedValetCount += 1;
                continue;
              }
              mappedValetTickets.push({
                ticketId: v.valet_ticket_id,
                plateNumber: v.license_plate,
                guestName: `Bay ${v.parking_bay_code} · Hook #${v.key_safe_hook_no}`,
                parkingZone: v.parking_bay_code,
                status: mappedStatus,
                evChargingKwh: v.ev_kwh_delivered,
              });
            }
            if (unmappedValetCount > 0) {
              console.warn('STAFF_VALET_STATUS_UNMAPPED', {
                tenantId,
                skippedCount: unmappedValetCount,
              });
            }
            store.valetTickets = mappedValetTickets;
          }
        }
        if (hydratedTurnovers.length > 0) {
          store.roomTurnovers = hydratedTurnovers;
        } else {
          for (const u of canonical.units) {
            const match = store.roomTurnovers.find(
              (r) =>
                extractCanonicalUnitNumberCandidates(r.roomNumber).includes(u.unitNumber.toUpperCase()) ||
                r.roomNumber === u.unitNumber ||
                r.roomNumber.startsWith(u.unitNumber) ||
                r.roomNumber.includes(u.unitNumber),
            );
            if (match) {
              match.hkCondition = u.hkConditionStatus as StaffHkCondition;
            }
          }
        }
        if (workOrders.length > 0) {
          const mappedWorkOrders: LiveCmmsWorkOrder[] = [];
          let unmappedCmmsCount = 0;
          for (const w of workOrders) {
            const candidateCategory = w.asset_qr_code;
            const candidateSeverity = w.hold_classification === 'OOO' ? 'OOO_BLOCKING' : w.wo_priority;
            const candidateStatus = w.wo_status;
            if (
              !isStaffCmmsDefectCategory(candidateCategory) ||
              !isStaffCmmsSeverity(candidateSeverity) ||
              !isLiveCmmsWorkOrderStatus(candidateStatus)
            ) {
              unmappedCmmsCount += 1;
              continue;
            }
            mappedWorkOrders.push({
              workOrderId: w.wo_id,
              unitId: w.unit_id || '',
              roomNumber: w.unit_number ? `${w.block_name || ''} · ${w.unit_number}`.trim() : 'CAMPUS',
              defectCategory: candidateCategory,
              severity: candidateSeverity,
              description: w.issue_description || w.asset_qr_code || 'Work order',
              reportedByStaffId: 'POSTGRES_CMMS',
              status: candidateStatus,
              createdAtIso: w.completed_at || new Date().toISOString(),
            });
          }
          if (unmappedCmmsCount > 0) {
            console.warn('STAFF_CMMS_CATEGORY_UNMAPPED', {
              tenantId,
              skippedCount: unmappedCmmsCount,
            });
          }
          store.cmmsWorkOrders = mappedWorkOrders;
        }
        store.completedEffortCredits = canonical.completedEffortCredits;
      })().finally(() => {
        pgHydratePromise = null;
      });
    }
    await pgHydratePromise;
  }

  function evaluateAndRecordPoolOrLoopTelemetry(
    body: Record<string, unknown>,
    store: ReturnType<typeof getLiveStaffMobileStore>,
    actorStaffId = 'UNASSIGNED',
  ): {
    reading: LivePoolReading;
    poolName: string;
    freeChlorineMgL: string;
    compliant: boolean;
    backwashInterlockTriggered: boolean;
    legionellaChecked: boolean;
    legionellaCompliant: boolean;
    legionellaWorkOrder?: LiveCmmsWorkOrder;
  } {
    const readingId = String(
      body['readingId'] || `POOL-READ-${Date.now().toString(36).toUpperCase()}`,
    );
    const poolId = String(body['poolId'] || body['loopId'] || '');
    const poolName = String(
      body['poolName'] ||
        body['location'] ||
        (poolId === 'POOL-THERMAL-MAIN' ? 'Main Thermal Mineral Pool' : poolId),
    );
    const freeChlorinePpm = String(
      body['freeChlorinePpm'] ?? body['freeChlorineMgL'] ?? body['chlorine'] ?? '1.50',
    );
    const freeChlorineMgL = String(body['freeChlorineMgL'] ?? freeChlorinePpm);
    const phLevel = String(body['phLevel'] ?? body['ph'] ?? '7.40');
    const tempCelsius = String(body['tempCelsius'] ?? body['temp'] ?? '0.0');
    const hotWaterTempCandidate =
      body['hotWaterReturnTempCelsius'] ??
      body['geothermalTempCelsius'] ??
      body['returnTempCelsius'] ??
      body['hotWaterTempCelsius'];

    // Ministry of Health compliance check: pH 6.5..7.8, Free Cl 1.0..3.0
    const phDec = new Decimal(String(phLevel).replace(/[^0-9.-]/g, '').trim() || '0.00');
    const clDec = new Decimal(String(freeChlorinePpm).replace(/[^0-9.-]/g, '').trim() || '0.00');
    const tempDec = new Decimal(String(tempCelsius).replace(/[^0-9.-]/g, '').trim() || '0.0');

    const mohChemistryCompliant =
      phDec.greaterThanOrEqualTo(new Decimal('6.5')) &&
      phDec.lessThanOrEqualTo(new Decimal('7.8')) &&
      clDec.greaterThanOrEqualTo(new Decimal('1.0')) &&
      clDec.lessThanOrEqualTo(new Decimal('3.0'));

    // Legionella thermal-shock interlock evaluates geothermal / hot-water recirculation loops (< 50.0°C)
    const isHotWaterLoop = Boolean(
      hotWaterTempCandidate !== undefined ||
        body['loopId'] ||
        body['legionellaCheck'] === true ||
        body['loopType'] === 'HOT_WATER_RETURN' ||
        /LOOP|DHW|HOT|BOILER|GEOTHERMAL|MANIFOLD|RISER|RETURN/i.test(poolId) ||
        (tempDec.greaterThan('42.0') && tempDec.lessThan('65.0')),
    );

    let legionellaCompliant = true;
    let legionellaWorkOrder: LiveCmmsWorkOrder | undefined;
    if (isHotWaterLoop) {
      const legionellaTempDec =
        hotWaterTempCandidate !== undefined
          ? new Decimal(String(hotWaterTempCandidate).replace(/[^0-9.-]/g, '').trim() || tempDec.toFixed(1))
          : tempDec;
      const loopLog = cmmsController.logWaterTemperature({
        loopId: String(body['loopId'] || poolId),
        location: poolName,
        temperatureCelsius: legionellaTempDec,
        loggedByStaffId: actorStaffId,
      });
      legionellaCompliant = loopLog.reading.isSafeLegionellaThreshold;
      if (loopLog.triggeredEmergencyWorkOrder) {
        const triggered = loopLog.triggeredEmergencyWorkOrder;
        if (!Array.isArray(store.cmmsWorkOrders)) {
          store.cmmsWorkOrders = [];
        }
        legionellaWorkOrder = {
          workOrderId: triggered.workOrderId,
          unitId: triggered.loopId,
          roomNumber: `${triggered.loopId} (${triggered.location})`,
          defectCategory: 'PLUMBING_THERMAL',
          severity: 'URGENT',
          description: `P1 LEGIONELLA_THERMAL_SHOCK_70C (${triggered.type}): ${triggered.alertReason}`,
          reportedByStaffId: actorStaffId,
          status: 'DISPATCHED_TO_CMMS',
          createdAtIso: triggered.createdAt,
        };
        store.cmmsWorkOrders.push(legionellaWorkOrder);
      }
    }

    const compliant = mohChemistryCompliant && legionellaCompliant;
    const backwashInterlockTriggered =
      body['backwashInterlockTriggered'] !== undefined
        ? Boolean(body['backwashInterlockTriggered'])
        : !compliant;

    const reading: LivePoolReading = {
      readingId,
      poolId,
      freeChlorinePpm,
      phLevel,
      tempCelsius,
      compliant,
    };

    const existingIdx = store.poolReadings.findIndex((p) => p.poolId === poolId);
    if (existingIdx >= 0) {
      store.poolReadings[existingIdx] = reading;
    } else {
      store.poolReadings.push(reading);
    }

    return {
      reading,
      poolName,
      freeChlorineMgL,
      compliant,
      backwashInterlockTriggered,
      legionellaChecked: isHotWaterLoop,
      legionellaCompliant,
      ...(legionellaWorkOrder ? { legionellaWorkOrder } : {}),
    };
  }

  async function emitCrossAppBridgeEvent(
    eventType: string,
    payload: Record<string, unknown>,
    activeTenantId: string = tenantId,
  ): Promise<void> {
    const event: CrossAppMutationPayload = {
      eventId: buildCrossAppEventId('staff-mobile-pwa', eventType, payload),
      sourceApp: 'staff-mobile-pwa',
      eventType,
      tenantId: activeTenantId,
      occurredAtIso: new Date().toISOString(),
      payload,
    };
    bridgeEventsEmitted.push(event);

    if (options?.onCrossAppMutation) {
      await options.onCrossAppMutation(event);
    }

    if (currentPortalBridgeUrl) {
      const bridgeSecret = options?.bridgeHmacSecret ?? process.env['PANOPTESH_BRIDGE_HMAC_SECRET'];
      try {
        const delivery = startCrossAppEventDelivery(event, {
          bridgeUrl: currentPortalBridgeUrl,
          secret: bridgeSecret,
        });
        await delivery.first;
        void delivery.done.catch(() => {});
      } catch (cfgErr: unknown) {
        console.error(
          JSON.stringify({
            event: 'BRIDGE_SECRET_REQUIRED',
            eventId: event.eventId,
            message: cfgErr instanceof Error ? cfgErr.message : String(cfgErr),
          }),
        );
      }
    }
  }

  const pgSessionStore = new PostgresStaffSessionStore(pgDriver ?? getSharedPostgresPoolDriver());
  const resolveAllowedCorsOrigin = (req: IncomingMessage): string | null => {
    const origin = req.headers.origin;
    if (!origin || typeof origin !== 'string') return null;
    const configured = process.env['PANOPTESH_ALLOWED_ORIGINS']
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const allowed = new Set<string>(
      configured && configured.length > 0
        ? configured
        : [
            'http://127.0.0.1:4100',
            'http://127.0.0.1:4101',
            'http://127.0.0.1:4102',
            'http://127.0.0.1:4103',
            'http://localhost:4100',
            'http://localhost:4101',
            'http://localhost:4102',
            'http://localhost:4103',
          ],
    );
    if (req.headers.host) {
      allowed.add(`http://${req.headers.host}`);
      allowed.add(`https://${req.headers.host}`);
    }
    return allowed.has(origin) ? origin : null;
  };

  const evaluateStaffRouteAbac = (
    actor: ActorContext,
    pathname: string,
  ): { allowed: boolean; reason: string; actionKey: string } => {
    if (pathname === '/api/bridge/configure') {
      if (actor.isActive && STAFF_BRIDGE_IT_ADMIN_ROLES.has(actor.roleCode)) {
        return { allowed: true, reason: 'ALLOWED', actionKey: 'EXEC_TOGGLE_MUTATE' };
      }
      const res = can(actor, 'EXEC_TOGGLE_MUTATE');
      return { allowed: res.allowed, reason: res.reason, actionKey: 'EXEC_TOGGLE_MUTATE' };
    }
    if (pathname === '/api/staff/tickets' || pathname.startsWith('/api/staff/tickets/')) {
      const actionKey = pathname.includes('/transition') ? 'SERVICE_TICKET_CLAIM_AND_WORK' : 'SERVICE_TICKET_READ';
      const res = can(actor, actionKey);
      return { allowed: res.allowed, reason: res.reason, actionKey };
    }
    if (
      pathname === '/api/staff/hk-room-status' ||
      pathname === '/api/staff/hk/stage' ||
      pathname === '/api/staff/hk/fail-inspection' ||
      pathname === '/api/staff/hk/flag-discrepancy'
    ) {
      const res = can(actor, 'HK_STATUS_SET');
      return { allowed: res.allowed, reason: res.reason, actionKey: 'HK_STATUS_SET' };
    }
    if (pathname === '/api/staff/minibar-post') {
      const res = can(actor, 'HK_DEMIRBAS_READ');
      return { allowed: res.allowed, reason: res.reason, actionKey: 'HK_DEMIRBAS_READ' };
    }
    if (pathname === '/api/staff/pool-telemetry') {
      const res = can(actor, 'SPA_CHEM_READ');
      return { allowed: res.allowed, reason: res.reason, actionKey: 'SPA_CHEM_READ' };
    }
    if (pathname === '/api/staff/valet-dispatch') {
      const res = can(actor, 'FO_RESERVATION_READ');
      return { allowed: res.allowed, reason: res.reason, actionKey: 'FO_RESERVATION_READ' };
    }
    if (pathname === '/api/staff/create-cmms-ticket') {
      const res = can(actor, 'ENG_PROPOSE_WO');
      return { allowed: res.allowed, reason: res.reason, actionKey: 'ENG_PROPOSE_WO' };
    }
    if (pathname === '/api/staff/log-preventive-maintenance') {
      const res = can(actor, 'ENG_WO_CLOSE');
      return { allowed: res.allowed, reason: res.reason, actionKey: 'ENG_WO_CLOSE' };
    }
    const candidates = [
      'HK_TURNOVER_READ',
      'HK_STATUS_SET',
      'SPA_CHEM_READ',
      'FO_RESERVATION_READ',
      'ENG_PROPOSE_WO',
      'ENG_WO_CLOSE',
    ];
    for (const actionKey of candidates) {
      const res = can(actor, actionKey);
      if (res.allowed) {
        return { allowed: true, reason: res.reason, actionKey };
      }
    }
    const fallbackRes = can(actor, 'HK_TURNOVER_READ');
    return { allowed: false, reason: fallbackRes.reason, actionKey: 'HK_TURNOVER_READ' };
  };

  const evaluateOfflineMutationAbac = (
    actor: ActorContext,
    mutationType: string,
  ): { allowed: boolean; reason: string; actionKey: string } => {
    const mType = mutationType.trim().toUpperCase();
    let requiredAction = 'HK_STATUS_SET';
    if (mType === 'WATER_TEMPERATURE_LOG' || mType === 'POOL_TELEMETRY') {
      requiredAction = 'SPA_CHEM_READ';
    } else if (
      mType === 'CMMS_WORK_ORDER_STATUS' ||
      mType === 'CMMS_DEFECT' ||
      mType === 'DEMIRBAS_DISCREPANCY'
    ) {
      requiredAction = 'ENG_PROPOSE_WO';
    } else if (mType === 'BELL_LUGGAGE_STAGE' || mType === 'BUGGY_DISPATCH') {
      requiredAction = 'FO_RESERVATION_READ';
    } else if (mType === 'MINIBAR_CONSUMPTION' || mType === 'MINIBAR_CHARGE') {
      requiredAction = 'HK_DEMIRBAS_READ';
    } else if (mType === 'MUSTER_CHECK_IN') {
      requiredAction = 'HK_TURNOVER_READ';
    }
    const res = can(actor, requiredAction);
    return { allowed: res.allowed, reason: res.reason, actionKey: requiredAction };
  };

  const server = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const corsOrigin = resolveAllowedCorsOrigin(req);
      if (corsOrigin) {
        res.setHeader('Access-Control-Allow-Origin', corsOrigin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Vary', 'Origin');
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Session-Token, X-Actor-Context, X-Actor-Signature',
      );
      if ((req.method ?? 'GET').toUpperCase() === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const parsedUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      const pathname = parsedUrl.pathname;
      const method = (req.method ?? 'GET').toUpperCase();

      if (tryServeStaticUiAsset(req, res, pathname, 'staff-mobile')) {
        return;
      }
      let authenticatedActor: ActorContext | null = null;

      if (pathname.startsWith('/api/')) {
        const sessionSecret =
          options?.sessionHmacSecret ?? process.env['PANOPTESH_SESSION_HMAC_SECRET'];
        let authFailReason = 'MISSING_OR_INVALID_SESSION_TOKEN';

        const actorCtxHdr = req.headers['x-actor-context'] as string | undefined;
        const actorSigHdr = req.headers['x-actor-signature'] as string | undefined;
        if (actorCtxHdr) {
          if (actorSigHdr && sessionSecret && verifyActorSessionSignature(actorCtxHdr, actorSigHdr, sessionSecret)) {
            try {
              const parsed = JSON.parse(actorCtxHdr) as ActorContext;
              if (parsed && typeof parsed.id === 'string') {
                authenticatedActor = parsed;
              }
            } catch {
              authFailReason = 'INVALID_ACTOR_HEADER';
            }
          } else {
            authFailReason = 'INVALID_ACTOR_SIGNATURE';
          }
        } else {
          const rawCookie = String(req.headers['cookie'] ?? '');
          const cookieMatch = rawCookie.match(/panoptesh_session=([^;\s]+)/);
          const sessionCandidate =
            (typeof req.headers['x-session-token'] === 'string' && req.headers['x-session-token']) ||
            (typeof req.headers['authorization'] === 'string'
              ? req.headers['authorization'].replace(/^Bearer\s+/i, '').trim()
              : '') ||
            (cookieMatch ? `panoptesh_session=${cookieMatch[1]}` : '');
          const authRes = verifySignedSessionToken(sessionCandidate, sessionSecret);
          if (authRes.valid && authRes.payload) {
            const revoked = await pgSessionStore.isSessionRevokedAsync(sessionCandidate);
            if (revoked) {
              authFailReason = 'SESSION_REVOKED';
            } else {
              const actorId = String(authRes.payload['actorId'] ?? '');
              const member = actorId ? getStaffDirectoryMember(actorId) : undefined;
              authenticatedActor = buildActorContextFromSessionPayload(authRes.payload, member);
            }
          } else if (authRes.reason) {
            authFailReason = authRes.reason;
          }
        }

        if (!authenticatedActor) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'UNAUTHORIZED',
              reason: authFailReason,
            }),
          );
          return;
        }

        const abac = evaluateStaffRouteAbac(authenticatedActor, pathname);
        if (!abac.allowed) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: abac.reason,
              requiredAction: abac.actionKey,
            }),
          );
          return;
        }
      }

      // 0a. Runtime Bridge Configuration API (P0-09: Admin RBAC + SSRF Allowlist Guard)
      if (pathname === '/api/bridge/configure' && method === 'POST') {
        const body = await parseRequestBody(req);
        if (typeof body['portalBridgeUrl'] === 'string') {
          const urlValidation = validateAllowedBridgeUrl(body['portalBridgeUrl'], initialPortalBridgeUrl);
          if (!urlValidation.valid) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                configured: false,
                error: urlValidation.reason,
                message: 'portalBridgeUrl rejected by SSRF/allowlist validation.',
              }),
            );
            return;
          }
          if (!(options?.bridgeHmacSecret ?? process.env['PANOPTESH_BRIDGE_HMAC_SECRET'])?.trim()) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                configured: false,
                error: 'BRIDGE_SECRET_REQUIRED',
                message: 'PANOPTESH_BRIDGE_HMAC_SECRET is required before a portal bridge URL can be configured.',
              }),
            );
            return;
          }
          currentPortalBridgeUrl = urlValidation.normalizedUrl;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            configured: true,
            portalBridgeUrl: currentPortalBridgeUrl ?? null,
          }),
        );
        return;
      }

      // 0b. Emitted Bridge Events Telemetry API
      if (pathname === '/api/bridge/events' && method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            sourceApp: 'staff-mobile-pwa',
            portalBridgeUrl: currentPortalBridgeUrl ?? null,
            emittedCount: bridgeEventsEmitted.length,
            events: bridgeEventsEmitted,
          }),
        );
        return;
      }

      // 1. Static Web App Manifest
      if (pathname === '/manifest.webmanifest') {
        res.writeHead(200, {
          'Content-Type': 'application/manifest+json; charset=utf-8',
          'Cache-Control': 'no-cache',
        });
        res.end(JSON.stringify(WEB_MANIFEST, null, 2));
        return;
      }

      // 2. JavaScript Service Worker
      if (pathname === '/sw.js') {
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Service-Worker-Allowed': '/',
          'Cache-Control': 'no-cache',
        });
        res.end(SW_SCRIPT);
        return;
      }

      if (pgDriver && pathname !== '/api/bridge/configure' && pathname !== '/api/bridge/events') {
        await ensureStaffHydratedFromPostgres();
      }

      // 3. Live State JSON Telemetry API
      if (pathname === '/api/staff/live-state' && method === 'GET') {
        const store = getLiveStaffMobileStore(tenantId);
        if (pgDriver) {
          const tenantUuid = resolveRequiredStaffTenantUuid(tenantId);
          store.completedEffortCredits = await pgDriver.withTenantTransaction(
            tenantUuid,
            async (client) => queryLiveEarnedEffortCreditsTx(client, tenantUuid),
          );
        }
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-cache',
        });
        res.end(JSON.stringify(store));
        return;
      }

      // 3a. RBAC+RLS-Scoped Staff Department Ticket Queue (/api/staff/tickets)
      if (pathname === '/api/staff/tickets' || pathname.startsWith('/api/staff/tickets/')) {
        const driver = pgDriver ?? getSharedPostgresPoolDriver();
        const ticketRepo = new ServiceTicketRepository(driver);
        const tenantUuid = resolveRequiredStaffTenantUuid(tenantId);
        if (!authenticatedActor) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'UNAUTHORIZED' }));
          return;
        }
        const actorId = authenticatedActor.id;
        const actorRole = authenticatedActor.roleCode;
        const staffRes = await driver.withTenantTransaction(tenantUuid, async (client) => {
          const found = await client.query<{
            user_id: string;
            department_no: number;
            privilege_tier: number;
            supervised_dept_nos: number[] | null;
          }>(
            `SELECT user_id, department_no, privilege_tier, supervised_dept_nos
             FROM public.iam_staff_user
             WHERE tenant_id = $1::uuid AND is_active = true
               AND (LOWER(username) = LOWER($2) OR user_id::text = $2)
             LIMIT 1`,
            [tenantUuid, actorId],
          );
          return found.rows[0] ?? null;
        });
        if (!staffRes) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'UNKNOWN_STAFF_ACCOUNT' }));
          return;
        }
        const tier = (staffRes.privilege_tier === 40 || staffRes.privilege_tier === 30 || staffRes.privilege_tier === 20 ? staffRes.privilege_tier : 10) as 10 | 20 | 30 | 40;
        const tActor = {
          tenantId,
          actorUserUuid: staffRes.user_id,
          actorRoleCode: actorRole,
          actorKind: 'STAFF' as const,
          departmentNo: staffRes.department_no || 7,
          privilegeTier: tier,
          supervisedDeptNos: Array.isArray(staffRes.supervised_dept_nos)
            ? staffRes.supervised_dept_nos
            : authenticatedActor.supervisedDeptNos,
          isYmmAuditor: Boolean(authenticatedActor.isReadonlyYmmAuditor),
        };
        const tParts = pathname.slice('/api/staff/tickets'.length).split('/').filter(Boolean);
        if (method === 'GET' && tParts.length === 0) {
          const tickets = await ticketRepo.listTickets(tActor, { status: 'ACTIVE', limit: 100 });
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, actor: { departmentNo: tActor.departmentNo, privilegeTier: tActor.privilegeTier }, tickets }));
          return;
        }
        if (method === 'POST' && tParts[0] && tParts[1] === 'transition') {
          const body = (await parseRequestBody(req)) as Record<string, unknown>;
          const targetStatus = String(body['targetStatus'] || 'ACKNOWLEDGED') as TicketStatus;
          if (targetStatus === 'RESOLVED') {
            const resolveAbac = can(authenticatedActor, 'SERVICE_TICKET_RESOLVE');
            if (!resolveAbac.allowed) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: resolveAbac.reason,
                  requiredAction: 'SERVICE_TICKET_RESOLVE',
                }),
              );
              return;
            }
          }
          const updated = await ticketRepo.transitionStatus(tActor, decodeURIComponent(tParts[0]), {
            targetStatus,
            resolutionSummary: typeof body['resolutionSummary'] === 'string' ? body['resolutionSummary'] : undefined,
            claimSelf: true,
          });
          if (!updated) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'TICKET_NOT_FOUND_OR_FORBIDDEN' }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, ticket: updated }));
          return;
        }
      }

      // Helper: resolve authoritative HK actor context (including DB privilege_tier & user_id)
      const resolveActorHkContext = async (): Promise<HkActorContext> => {
        const actorRole = authenticatedActor?.roleCode ?? null;
        const actorPriv = (authenticatedActor as unknown as { privilegeTier?: number } | null)?.privilegeTier;
        const actorDept = (authenticatedActor as unknown as { departmentNo?: number } | null)?.departmentNo;
        const fallbackCtx: HkActorContext = {
          userId: authenticatedActor?.id ?? null,
          roleCode: actorRole,
          privilegeTier: typeof actorPriv === 'number' ? actorPriv : null,
          departmentNo: typeof actorDept === 'number' ? actorDept : 7,
          supervisedDeptNos: authenticatedActor?.supervisedDeptNos,
        };
        if (!pgDriver || !authenticatedActor) return fallbackCtx;
        const trimmedTenantId = tenantId.trim();
        if (!trimmedTenantId) {
          throw new Error('TENANT_ID_REQUIRED');
        }
        const tenantUuid = toDeterministicUuid('tenant', trimmedTenantId);
        try {
          const staffRow = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const found = await client.query<{
              user_id: string;
              role_code: string;
              department_no: number;
              privilege_tier: number;
              supervised_dept_nos: number[] | null;
            }>(
              `SELECT user_id::text, role_code, department_no, privilege_tier, supervised_dept_nos
                 FROM public.iam_staff_user
                WHERE tenant_id = $1::uuid AND is_active = true
                  AND (LOWER(username) = LOWER($2) OR user_id::text = $2)
                LIMIT 1`,
              [tenantUuid, authenticatedActor.id],
            );
            return found.rows[0] ?? null;
          });
          if (staffRow) {
            return {
              userId: staffRow.user_id,
              roleCode: staffRow.role_code || actorRole,
              privilegeTier: staffRow.privilege_tier,
              departmentNo: staffRow.department_no || 7,
              supervisedDeptNos: Array.isArray(staffRow.supervised_dept_nos)
                ? staffRow.supervised_dept_nos
                : authenticatedActor.supervisedDeptNos,
            };
          }
        } catch {
          // Fall back to verified session actor context
        }
        return fallbackCtx;
      };

      // 3b. Offline Outbox Replay & Sync API (P0-13: Post-commit drain + fresh DB HK privileges + MUSTER_CHECK_IN persistence)
      if (pathname === '/api/staff/offline-outbox-sync' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLiveStaffMobileStore(tenantId);

        if (typeof body['isOnline'] === 'boolean') {
          pwaOutbox.setOnline(body['isOnline']);
        }

        const rawMutations: unknown[] = Array.isArray(body['mutations'])
          ? (body['mutations'] as unknown[])
          : body['mutation'] && typeof body['mutation'] === 'object'
            ? [body['mutation']]
            : [];

        if (!authenticatedActor) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'UNAUTHORIZED' }));
          return;
        }
        const freshHkActorCtx = await resolveActorHkContext();
        for (const item of rawMutations) {
          if (!item || typeof item !== 'object') continue;
          const mObj = item as Record<string, unknown>;
          const mType = String(mObj['mutationType'] || 'HK_STAGE_TRANSITION').toUpperCase();
          const mutAbac = evaluateOfflineMutationAbac(authenticatedActor, mType);
          if (!mutAbac.allowed) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: mutAbac.reason,
                requiredAction: mutAbac.actionKey,
                mutationType: mType,
              }),
            );
            return;
          }
        }

        const wasOfflineForBuffering = body['isOffline'] === true || body['reconstructOffline'] === true;
        if (wasOfflineForBuffering) {
          pwaOutbox.setOnline(false);
        }

        const mapActorRoleToPwaRole = (roleCode: string): PwaActorRole => {
          const upper = roleCode.toUpperCase();
          if (upper.includes('INSPECTOR') || upper.includes('SUPERVISOR')) return 'INSPECTOR';
          if (upper.includes('BELL') || upper.includes('VALET')) return 'BELLBOY';
          if (upper.includes('ENG') || upper.includes('CMMS') || upper.includes('TECH') || upper.includes('POOL')) return 'CMMS_TECH';
          if (upper.includes('SEC')) return 'SECURITY_GUARD';
          if (upper.includes('NURSE') || upper.includes('MED')) return 'NURSE';
          if (upper.includes('MANAGER') || upper.includes('GM') || upper.includes('DIRECTOR') || upper.includes('ADMIN')) return 'DUTY_MANAGER';
          return 'MAID';
        };
        const verifiedActorId = authenticatedActor.id;
        const verifiedActorRole = mapActorRoleToPwaRole(authenticatedActor.roleCode);

        for (const item of rawMutations) {
          if (!item || typeof item !== 'object') continue;
          const mObj = item as Record<string, unknown>;
          const payloadObj =
            mObj['payload'] && typeof mObj['payload'] === 'object'
              ? (mObj['payload'] as Record<string, unknown>)
              : {};
          const mutationTypeStr = (String(
            mObj['mutationType'] || 'HK_STAGE_TRANSITION',
          ).toUpperCase()) as PwaMutationType;
          const deterministicIdemHash = createHash('sha256')
            .update(`${tenantId}:${mutationTypeStr}:${verifiedActorId}:${JSON.stringify(payloadObj)}`)
            .digest('hex')
            .slice(0, 24);
          const mutInput: PwaMutationInput = {
            id: String(mObj['id'] || `MUT-${deterministicIdemHash.slice(0, 12).toUpperCase()}`),
            idempotencyKey: String(
              mObj['idempotencyKey'] || mObj['id'] || `IDEM-${deterministicIdemHash}`,
            ),
            actorId: verifiedActorId,
            actorRole: verifiedActorRole,
            mutationType: mutationTypeStr,
            payload: payloadObj,
            clientTimestamp: String(mObj['clientTimestamp'] || new Date().toISOString()),
          };
          pwaOutbox.bufferMutation(mutInput);
        }

        if (body['drainOutbox'] !== false) {
          pwaOutbox.setOnline(true);
        }

        const queuedBridgeEvents: Array<{ eventType: string; payload: Record<string, unknown> }> = [];
        const queuedPgOps: Array<
          (client: DatabaseQueryClient, tenantCtx: ResolvedTenantWriteContext) => Promise<void>
        > = [];
        const preSyncSnapshot = structuredClone({
          roomTurnovers: store.roomTurnovers,
          minibarPostings: store.minibarPostings,
          poolReadings: store.poolReadings,
          valetTickets: store.valetTickets,
          cmmsWorkOrders: store.cmmsWorkOrders,
          completedEffortCredits: store.completedEffortCredits,
          offlineQueueCount: store.offlineQueueCount,
          revision: store.revision,
        });

        const applyOutboxMutationToStore = (
          mutation: PwaMutation,
        ): { success: boolean; message?: string } => {
          const p = mutation.payload ?? {};
          const mType = String(mutation.mutationType || '').toUpperCase();
          const nowIso = new Date().toISOString();

          if (mType === 'HK_STAGE_TRANSITION' || mType === 'HK_ROOM_STATUS') {
            const roomNumber = String(
              p['roomNumber'] || p['unitId'] || p['room'] || 'Unassigned',
            );
            const rawCond = String(
              p['newCondition'] || p['hkCondition'] || p['stage'] || 'CLEAN_UNINSPECTED',
            ).toUpperCase();
            const mappedCond: StaffHkCondition =
              rawCond === 'INSPECTED_PASSED' || rawCond === 'INSPECTED'
                ? 'INSPECTED'
                : rawCond === 'CLEAN_DONE' || rawCond === 'CLEAN' || rawCond === 'CLEAN_UNINSPECTED' || rawCond === 'INSPECTOR_REQUESTED'
                  ? 'CLEAN_UNINSPECTED'
                  : rawCond === 'STRIP_DONE' ||
                      rawCond === 'CLEAN_STARTED' ||
                      rawCond === 'CLEANING_IN_PROGRESS'
                    ? 'CLEANING_IN_PROGRESS'
                    : 'DIRTY';

            if (
              mappedCond === 'INSPECTED' &&
              !isHkSupervisorActor(freshHkActorCtx)
            ) {
              return {
                success: false,
                message: 'SUPERVISOR_INSPECTION_REQUIRED: Room attendants cannot self-inspect rooms to INSPECTED.',
              };
            }

            if (mappedCond === 'INSPECTED' && Array.isArray(store.cmmsWorkOrders)) {
              const blockingWo = store.cmmsWorkOrders.find(
                (wo) =>
                  wo.status !== 'VERIFIED_CLOSED' &&
                  (wo.severity === 'OOO_BLOCKING' || wo.severity === 'URGENT') &&
                  (wo.roomNumber === roomNumber || wo.unitId === roomNumber),
              );
              if (blockingWo && p['forceInspectorOverride'] !== true) {
                return {
                  success: false,
                  message: `CMMS_HK_RECLEAN_INTERLOCK_ACTIVE: ${blockingWo.workOrderId}`,
                };
              }
            }

            const existingRoomIdx = store.roomTurnovers.findIndex((r) => r.roomNumber === roomNumber);
            const updatedRoom: LiveRoomTurnover =
              existingRoomIdx >= 0
                ? {
                    ...store.roomTurnovers[existingRoomIdx]!,
                    hkCondition: mappedCond,
                    assignedMaidId: mutation.actorId,
                  }
                : {
                    roomNumber,
                    blockCode: String(p['blockCode'] || ''),
                    hkCondition: mappedCond,
                    assignedMaidId: mutation.actorId,
                    linenKitScanned: p['linenKitScanned'] !== false,
                  };
            if (existingRoomIdx >= 0) {
              store.roomTurnovers[existingRoomIdx] = updatedRoom;
            } else {
              store.roomTurnovers.push(updatedRoom);
            }
            const queueOrder = Math.max(1, existingRoomIdx >= 0 ? existingRoomIdx + 1 : store.roomTurnovers.length);
            queuedPgOps.push(async (client, baseline) => {
              await persistHkTurnoverTx(client, baseline, updatedRoom, queueOrder);
            });
            queuedBridgeEvents.push({
              eventType: 'STAFF_HK_ROOM_STATUS_CHANGED',
              payload: {
                roomNumber,
                newCondition: mappedCond,
                reconstructed: mutation.isReconstructed,
                mutationId: mutation.id,
              },
            });
            return { success: true };
          }

          if (
            !pgDriver &&
            !isExplicitRamTestMode() &&
            (mType === 'MINIBAR_CONSUMPTION' ||
              mType === 'MINIBAR_CHARGE' ||
              mType === 'CMMS_WORK_ORDER_STATUS' ||
              mType === 'CMMS_DEFECT' ||
              mType === 'DEMIRBAS_DISCREPANCY')
          ) {
            return { success: false, message: 'PERSISTENCE_REQUIRED' };
          }

          if (mType === 'MINIBAR_CONSUMPTION' || mType === 'MINIBAR_CHARGE') {
            const rawAmt = String(
              p['amountTryFormatted'] || p['totalTryFormatted'] || p['amountTry'] || '0.00',
            );
            const posting: LiveMinibarPosting = {
              postingId: String(p['postingId'] || `MB-SYNC-${mutation.id}`),
              roomNumber: String(p['roomNumber'] || p['room'] || 'Unassigned'),
              itemCode: String(p['itemCode'] || p['sku'] || ''),
              amountTryFormatted: rawAmt.toUpperCase().includes('TRY') ? rawAmt : `${rawAmt} TRY`,
            };
            store.minibarPostings.push(posting);
            const mbQty = typeof p['quantity'] === 'number' ? p['quantity'] : 1;
            queuedPgOps.push(async (client, baseline) => {
              await persistMinibarPostTx(client, baseline, posting, mbQty);
            });
            queuedBridgeEvents.push({
              eventType: 'STAFF_MINIBAR_POSTED',
              payload: { ...posting, reconstructed: mutation.isReconstructed },
            });
            return { success: true };
          }

          if (mType === 'WATER_TEMPERATURE_LOG' || mType === 'POOL_TELEMETRY') {
            const evalRes = evaluateAndRecordPoolOrLoopTelemetry(
              p,
              store,
              mutation.actorId,
            );
            queuedPgOps.push((client, baseline) =>
              persistPoolTelemetryTx(
                client,
                baseline,
                evalRes.reading,
                evalRes.legionellaChecked,
                evalRes.legionellaWorkOrder,
              ),
            );
            queuedBridgeEvents.push({
              eventType: 'STAFF_POOL_TELEMETRY_RECORDED',
              payload: {
                poolId: evalRes.reading.poolId,
                poolName: evalRes.poolName,
                freeChlorineMgL: evalRes.freeChlorineMgL,
                phLevel: evalRes.reading.phLevel,
                tempCelsius: evalRes.reading.tempCelsius,
                backwashInterlockTriggered: evalRes.backwashInterlockTriggered,
                legionellaCompliant: evalRes.legionellaCompliant,
                ...(evalRes.legionellaWorkOrder
                  ? { legionellaWorkOrderId: evalRes.legionellaWorkOrder.workOrderId }
                  : {}),
              },
            });
            if (evalRes.legionellaWorkOrder) {
              queuedBridgeEvents.push({
                eventType: 'STAFF_CMMS_WORK_ORDER_CREATED',
                payload: { ...evalRes.legionellaWorkOrder },
              });
            }
            return { success: true };
          }

          if (
            mType === 'CMMS_WORK_ORDER_STATUS' ||
            mType === 'CMMS_DEFECT' ||
            mType === 'DEMIRBAS_DISCREPANCY'
          ) {
            if (!Array.isArray(store.cmmsWorkOrders)) {
              store.cmmsWorkOrders = [];
            }
            const woId = String(p['workOrderId'] || `WO-SYNC-${mutation.id}`);
            const existingWoIdx = store.cmmsWorkOrders.findIndex((w) => w.workOrderId === woId);
            const rawSev = String(p['severity'] || 'URGENT').toUpperCase();
            const sev: StaffCmmsSeverity =
              rawSev === 'ROUTINE' || rawSev === 'OOO_BLOCKING' ? rawSev : 'URGENT';
            const rawCat = String(p['defectCategory'] || 'HVAC_GEOTHERMAL').toUpperCase();
            const cat: StaffCmmsDefectCategory =
              rawCat === 'PLUMBING_THERMAL' ||
              rawCat === 'KALE_LOCK_BATTERY' ||
              rawCat === 'FURNITURE_DEMIRBAS'
                ? rawCat
                : 'HVAC_GEOTHERMAL';
            const wo: LiveCmmsWorkOrder = {
              workOrderId: woId,
              unitId: String(p['unitId'] || p['roomNumber'] || ''),
              roomNumber: String(p['roomNumber'] || p['unitId'] || 'Unassigned'),
              defectCategory: cat,
              severity: sev,
              description: String(p['description'] || `${mType} synced from staff PWA`),
              reportedByStaffId: mutation.actorId,
              status:
                p['status'] === 'IN_PROGRESS' || p['status'] === 'VERIFIED_CLOSED'
                  ? (p['status'] as LiveCmmsWorkOrder['status'])
                  : 'DISPATCHED_TO_CMMS',
              createdAtIso: nowIso,
            };
            if (existingWoIdx >= 0) {
              store.cmmsWorkOrders[existingWoIdx] = wo;
            } else {
              store.cmmsWorkOrders.push(wo);
            }
            queuedPgOps.push((client, baseline) => persistCmmsWorkOrderTx(client, baseline, wo));
            queuedBridgeEvents.push({
              eventType: 'STAFF_CMMS_WORK_ORDER_CREATED',
              payload: { ...wo },
            });
            return { success: true };
          }

          if (mType === 'BELL_LUGGAGE_STAGE' || mType === 'BUGGY_DISPATCH') {
            const tId = String(p['ticketId'] || `VALET-${mutation.id}`);
            const rawValet = String(p['status'] || 'RETRIEVING').toUpperCase();
            const vStatus: StaffValetStatus =
              rawValet === 'PARKED' || rawValet === 'REQUESTED' || rawValet === 'DELIVERED'
                ? rawValet
                : 'RETRIEVING';
            const ticket: LiveValetTicket = {
              ticketId: tId,
              plateNumber: String(p['plateNumber'] || ''),
              status: vStatus,
            };
            const existingTIdx = store.valetTickets.findIndex((t) => t.ticketId === tId);
            if (existingTIdx >= 0) {
              store.valetTickets[existingTIdx] = ticket;
            } else {
              store.valetTickets.push(ticket);
            }
            queuedPgOps.push((client, tenantCtx) =>
              persistValetDispatchTx(client, tenantCtx, ticket, {
                reservationId: typeof p['reservationId'] === 'string' ? p['reservationId'] : undefined,
                roomNumber: typeof p['roomNumber'] === 'string' ? p['roomNumber'] : undefined,
              }),
            );
            queuedBridgeEvents.push({
              eventType: 'STAFF_VALET_DISPATCHED',
              payload: { ...ticket },
            });
            return { success: true };
          }

          if (mType === 'MUSTER_CHECK_IN') {
            const musterPoint = String(p['musterPoint'] ?? p['zone'] ?? '').trim();
            if (!musterPoint) {
              return {
                success: false,
                message: 'MUSTER_POINT_REQUIRED',
              };
            }
            queuedPgOps.push(async (client, tenantCtx) => {
              const medMusterId = toDeterministicUuid(
                `muster:${tenantCtx.tenantUuid}`,
                mutation.idempotencyKey || mutation.id,
              );
              const rawProfileId = typeof p['profileId'] === 'string' && UUID_PATTERN.test(p['profileId'].trim())
                ? p['profileId'].trim()
                : null;
              const rawStaffId = typeof p['staffUserId'] === 'string' && UUID_PATTERN.test(p['staffUserId'].trim())
                ? p['staffUserId'].trim()
                : tenantCtx.staffUserId;
              await client.query(
                `INSERT INTO public.infirmary_and_muster_log (
                   med_muster_id, tenant_id, record_category, profile_id, staff_user_id,
                   vitals_bp_hr_spo2_jsonb, is_sgk_workplace_accident, acute_gi_or_legionella,
                   muster_safe_verified_at, recorded_at
                 ) VALUES (
                   $1::uuid, $2::uuid, 'MUSTER_CHECK_IN', $3::uuid, $4::uuid,
                   $5::jsonb, false, false,
                   NOW(), NOW()
                 )
                 ON CONFLICT (med_muster_id) DO NOTHING`,
                [
                  medMusterId,
                  tenantCtx.tenantUuid,
                  rawProfileId,
                  rawStaffId,
                  JSON.stringify({
                    eventType: 'MUSTER_CHECK_IN',
                    musterPoint,
                    actorId: mutation.actorId,
                    clientTimestamp: mutation.clientTimestamp,
                    payload: p,
                  }),
                ],
              );
            });
            queuedBridgeEvents.push({
              eventType: 'STAFF_EMERGENCY_MUSTER_CHECK_IN',
              payload: { ...p, musterPoint, actorId: mutation.actorId },
            });
            return { success: true };
          }

          return {
            success: false,
            message: `UNSUPPORTED_OFFLINE_MUTATION_TYPE: ${mType}`,
          };
        };

        // P0-13: Stage pending mutations WITHOUT draining pwaOutbox before PG commits!
        const stagedResults: MutationSyncResult[] = [];
        const stageNowIso = new Date().toISOString();
        if (pwaOutbox.getIsOnline()) {
          const pendingMutations = pwaOutbox.getPendingMutations();
          for (const item of pendingMutations) {
            if (pwaOutbox.isDuplicateIdempotencyKey(item.idempotencyKey)) {
              stagedResults.push({
                mutationId: item.id,
                idempotencyKey: item.idempotencyKey,
                status: 'DUPLICATE',
                isReconstructed: item.isReconstructed,
                serverTimestamp: stageNowIso,
                message: 'Mutation already applied via idempotency key deduplication cache',
              });
              continue;
            }
            const isReplayed = item.isReconstructed;
            const reconstructedTimestamp = isReplayed ? (item.reconstructedAt ?? stageNowIso) : undefined;
            let handlerRes: { success: boolean; message?: string };
            try {
              handlerRes = applyOutboxMutationToStore(item);
            } catch (err: unknown) {
              handlerRes = {
                success: false,
                message: toClientSafeError(err, 'OFFLINE_MUTATION_FAILED').message,
              };
            }
            if (handlerRes.success) {
              stagedResults.push({
                mutationId: item.id,
                idempotencyKey: item.idempotencyKey,
                status: 'SUCCESS',
                isReconstructed: isReplayed,
                serverTimestamp: reconstructedTimestamp ?? stageNowIso,
              });
            } else {
              stagedResults.push({
                mutationId: item.id,
                idempotencyKey: item.idempotencyKey,
                status: 'FAILED',
                isReconstructed: isReplayed,
                serverTimestamp: stageNowIso,
                message: handlerRes.message,
              });
            }
          }
        }

        if (pgDriver && queuedPgOps.length > 0) {
          try {
            const trimmedTenantId = tenantId.trim();
            if (!trimmedTenantId) {
              throw new Error('TENANT_ID_REQUIRED');
            }
            const tenantUuid = toDeterministicUuid('tenant', trimmedTenantId);
            await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
                staffUserUuid: authenticatedActor?.staffUserUuid,
              });
              for (const op of queuedPgOps) {
                await op(client, tenantCtx);
              }
              store.completedEffortCredits = await queryLiveEarnedEffortCreditsTx(
                client,
                tenantCtx.tenantUuid,
              );
            });
          } catch (pgErr: unknown) {
            // Roll back RAM snapshot; pwaOutbox was NEVER drained so all queued items remain PENDING!
            store.roomTurnovers = preSyncSnapshot.roomTurnovers;
            store.minibarPostings = preSyncSnapshot.minibarPostings;
            store.poolReadings = preSyncSnapshot.poolReadings;
            store.valetTickets = preSyncSnapshot.valetTickets;
            store.cmmsWorkOrders = preSyncSnapshot.cmmsWorkOrders;
            if (preSyncSnapshot.completedEffortCredits !== undefined) {
              store.completedEffortCredits = preSyncSnapshot.completedEffortCredits;
            } else {
              delete store.completedEffortCredits;
            }
            store.offlineQueueCount = pwaOutbox.getPendingMutations().length;
            store.revision = preSyncSnapshot.revision;
            throw pgErr;
          }
        }

        // P0-13: Drain ONLY acknowledged mutations AFTER PostgreSQL transaction commits!
        const syncReport: SyncReport = pwaOutbox.getIsOnline()
          ? pwaOutbox.commitSyncResults(stagedResults)
          : {
              totalProcessed: 0,
              syncedCount: 0,
              duplicateCount: 0,
              failedCount: 0,
              results: [],
            };
        store.offlineQueueCount = pwaOutbox.getPendingMutations().length;
        store.revision += 1;

        for (const ev of queuedBridgeEvents) {
          await emitCrossAppBridgeEvent(ev.eventType, ev.payload);
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            syncReport,
            ackedIds: syncReport.results
              .filter((r) => r.status === 'SUCCESS' || r.status === 'DUPLICATE')
              .map((r) => r.mutationId),
            offlineQueueCount: store.offlineQueueCount,
            revision: store.revision,
          }),
        );
        return;
      }

      // 4. HK Room Status Update API (supports both /api/staff/hk-room-status and /api/staff/hk/stage)
      if (
        (pathname === '/api/staff/hk-room-status' || pathname === '/api/staff/hk/stage') &&
        method === 'POST'
      ) {
        const body = await parseRequestBody(req);
        const store = getLiveStaffMobileStore(tenantId);
        const roomNumber = String(
          body['roomNumber'] ||
            body['unitNumber'] ||
            body['unitId'] ||
            body['room'] ||
            '',
        ).trim();
        if (!roomNumber) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'ROOM_NUMBER_REQUIRED',
              message: 'roomNumber or unitId is required for housekeeping status updates.',
            }),
          );
          return;
        }
        const unitId = String(body['unitId'] || body['unitNumber'] || roomNumber);
        const rawCondition = String(
          body['nextCondition'] ||
            body['newCondition'] ||
            body['hkCondition'] ||
            body['condition'] ||
            body['status'] ||
            'CLEAN_UNINSPECTED',
        )
          .trim()
          .toUpperCase();

        const hkCondition: StaffHkCondition =
          rawCondition === 'INSPECTED_PASSED' || rawCondition === 'INSPECTED'
            ? 'INSPECTED'
            : rawCondition === 'FAILED_RECLEAN' || rawCondition === 'DIRTY'
              ? 'DIRTY'
              : rawCondition === 'CLEAN' ||
                  rawCondition === 'CLEAN_DONE' ||
                  rawCondition === 'CLEAN_UNINSPECTED' ||
                  rawCondition === 'INSPECTOR_REQUESTED'
                ? 'CLEAN_UNINSPECTED'
                : rawCondition === 'STRIP_DONE' ||
                    rawCondition === 'CLEAN_STARTED' ||
                    rawCondition === 'IN_PROGRESS' ||
                    rawCondition === 'CLEANING_IN_PROGRESS'
                  ? 'CLEANING_IN_PROGRESS'
                  : (rawCondition as StaffHkCondition);
        const newCondition = hkCondition;

        // Supervisor Inspection Gate: ROOM_ATTENDANT cannot self-promote to INSPECTED or FAILED_RECLEAN
        const isInspecting = hkCondition === 'INSPECTED' || rawCondition === 'INSPECTED_PASSED';
        const isFailingReclean = rawCondition === 'FAILED_RECLEAN';
        const actorHkCtx = await resolveActorHkContext();
        if ((isInspecting || isFailingReclean) && !isHkSupervisorActor(actorHkCtx)) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'SUPERVISOR_INSPECTION_REQUIRED',
              message:
                'Only Housekeeping Supervisors or Managers (privilegeTier >= 30) may approve INSPECTED or fail inspection.',
              actorRole: actorHkCtx.roleCode,
              actorPrivilegeTier: actorHkCtx.privilegeTier,
            }),
          );
          return;
        }

        // CMMS <-> HK Reclean Interlock: Block transition to INSPECTED if an open OOO_BLOCKING or URGENT work order exists on this room
        const forceInspectorOverride =
          body['forceInspectorOverride'] === true || body['forceInspectorOverride'] === 'true';
        if (isInspecting && !forceInspectorOverride) {
          if (Array.isArray(store.cmmsWorkOrders)) {
            const blockingWo = store.cmmsWorkOrders.find((wo) => {
              const isOpen = wo.status !== 'VERIFIED_CLOSED';
              const isBlockingSev = wo.severity === 'OOO_BLOCKING' || wo.severity === 'URGENT';
              const matchesRoom =
                wo.roomNumber === roomNumber ||
                wo.unitId === unitId ||
                wo.unitId === roomNumber ||
                wo.roomNumber === unitId;
              return isOpen && isBlockingSev && matchesRoom;
            });
            if (blockingWo) {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'CMMS_HK_RECLEAN_INTERLOCK_ACTIVE',
                  roomNumber,
                  unitId,
                  blockingWorkOrderId: blockingWo.workOrderId,
                  severity: blockingWo.severity,
                }),
              );
              return;
            }
          }
          if (pgDriver) {
            const tenantUuid = resolveRequiredStaffTenantUuid(tenantId);
            const roomCandidates = extractCanonicalUnitNumberCandidates(roomNumber);
            const pgBlockingWo = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              const resWo = await client.query<{ wo_id: string; hold_classification: string }>(
                `SELECT w.wo_id::text, w.hold_classification
                   FROM public.cmms_engineering_work_order w
                   INNER JOIN public.physical_unit u ON u.unit_id = w.unit_id
                  WHERE w.tenant_id = $1::uuid
                    AND (u.unit_id::text = $2 OR UPPER(TRIM(u.unit_number)) = ANY($3::text[]))
                    AND w.hold_classification IN ('OOO', 'OOO_BLOCK')
                    AND w.wo_status NOT IN ('COMPLETED', 'RESOLVED', 'VERIFIED', 'VERIFIED_CLOSED', 'CLOSED')
                  LIMIT 1`,
                [tenantUuid, unitId, roomCandidates],
              );
              return resWo.rows[0] ?? null;
            });
            if (pgBlockingWo) {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'CMMS_HK_RECLEAN_INTERLOCK_ACTIVE',
                  roomNumber,
                  unitId,
                  blockingWorkOrderId: pgBlockingWo.wo_id,
                  severity: pgBlockingWo.hold_classification,
                }),
              );
              return;
            }
          }
        }

        const canAssignOtherStaff =
          authenticatedActor !== null &&
          /(MANAGER|SUPERVISOR|INSPECTOR|DIRECTOR|GM|ADMIN)/i.test(authenticatedActor.roleCode);
        const assignedMaidId =
          canAssignOtherStaff && body['assignedMaidId']
            ? String(body['assignedMaidId'])
            : canAssignOtherStaff && body['attendantName']
              ? String(body['attendantName'])
              : authenticatedActor?.id;
        const linenKitScanned =
          body['linenKitScanned'] !== undefined ? Boolean(body['linenKitScanned']) : undefined;
        const isLockOffOrSuite =
          body['isLockOffVilla'] === true ||
          /suite|villa|thermal|lock-off|deluxe/i.test(roomNumber);
        const defaultCreditWeight = isLockOffOrSuite ? 2.5 : 1.0;
        const effortCredits =
          typeof body['effortCredits'] === 'number'
            ? body['effortCredits']
            : body['effortCredits'] !== undefined
              ? parseFloat(String(body['effortCredits'])) || defaultCreditWeight
              : defaultCreditWeight;

        const nowIso = new Date().toISOString();
        // W4-4.1: Normalize room lookup by canonical unit number so bare room calls (e.g. '101')
        // update existing 'Block · 101' cards in-place instead of spawning duplicate RAM rows.
        const roomLookupCandidates = new Set(extractCanonicalUnitNumberCandidates(roomNumber));
        const requestedUnitId = body['unitId'] ? String(body['unitId']).trim() : '';
        const existingIdx = store.roomTurnovers.findIndex((r) => {
          const rUnitId = (r as LiveRoomTurnover & { unitId?: string }).unitId;
          if (requestedUnitId && rUnitId && rUnitId === requestedUnitId) return true;
          if (r.roomNumber === roomNumber) return true;
          const existingCandidates = extractCanonicalUnitNumberCandidates(r.roomNumber);
          return existingCandidates.some((c) => roomLookupCandidates.has(c));
        });
        let room: LiveRoomTurnover;
        if (existingIdx >= 0) {
          const prev = store.roomTurnovers[existingIdx]!;
          room = {
            ...prev,
            hkCondition,
            assignedMaidId: assignedMaidId ?? prev.assignedMaidId,
            linenKitScanned: linenKitScanned ?? prev.linenKitScanned,
            effortCredits: body['effortCredits'] !== undefined ? effortCredits : (prev.effortCredits ?? effortCredits),
            isLockOffVilla:
              body['isLockOffVilla'] !== undefined ? isLockOffOrSuite : (prev.isLockOffVilla ?? isLockOffOrSuite),
            ...(rawCondition === 'STRIP_DONE' || hkCondition === 'CLEANING_IN_PROGRESS'
              ? {
                  stripDoneAtIso: prev.stripDoneAtIso ?? nowIso,
                  cleanStartedAtIso: prev.cleanStartedAtIso ?? nowIso,
                }
              : {}),
            ...(rawCondition === 'CLEAN_DONE' ||
            hkCondition === 'CLEAN' ||
            hkCondition === 'CLEAN_UNINSPECTED'
              ? {
                  cleanStartedAtIso: prev.cleanStartedAtIso ?? nowIso,
                  cleanDoneAtIso: nowIso,
                }
              : {}),
            ...(isInspecting
              ? {
                  cleanStartedAtIso: prev.cleanStartedAtIso ?? nowIso,
                  cleanDoneAtIso: prev.cleanDoneAtIso ?? nowIso,
                  inspectedAtIso: nowIso,
                }
              : {}),
          };
        } else {
          room = {
            roomNumber,
            blockCode: String(body['blockCode'] || ''),
            hkCondition,
            assignedMaidId: assignedMaidId ?? authenticatedActor?.id ?? 'UNASSIGNED',
            linenKitScanned: linenKitScanned ?? true,
            effortCredits,
            isLockOffVilla: isLockOffOrSuite,
            stripDoneAtIso: nowIso,
            cleanStartedAtIso: nowIso,
            ...(hkCondition === 'CLEAN' || hkCondition === 'CLEAN_UNINSPECTED' || isInspecting
              ? { cleanDoneAtIso: nowIso }
              : {}),
            ...(isInspecting ? { inspectedAtIso: nowIso } : {}),
          };
        }

        const nextRevision = store.revision + 1;
        const queueOrder = Math.max(1, existingIdx >= 0 ? existingIdx + 1 : store.roomTurnovers.length + 1);
        const applyHkMemoryState = (earnedCredits: number): void => {
          if (existingIdx >= 0) {
            store.roomTurnovers[existingIdx] = room;
          } else {
            store.roomTurnovers.push(room);
          }
          store.completedEffortCredits = earnedCredits;
          store.revision = nextRevision;
        };

        if (pgDriver) {
          const tenantUuid = resolveRequiredStaffTenantUuid(tenantId);
          try {
            await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
                staffUserUuid: authenticatedActor?.staffUserUuid,
              });
              await persistHkTurnoverTx(client, tenantCtx, room, queueOrder);
              const businessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
              const earnedFromSql = await queryLiveEarnedEffortCreditsTx(
                client,
                tenantCtx.tenantUuid,
                businessDate,
              );
              applyHkMemoryState(earnedFromSql);
            });
          } catch (hkErr: unknown) {
            if (hkErr instanceof StaffUnitNotFoundError) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'UNIT_NOT_FOUND',
                  message: hkErr.message,
                }),
              );
              return;
            }
            throw hkErr;
          }
        } else {
          const nextRooms =
            existingIdx >= 0
              ? store.roomTurnovers.map((r, i) => (i === existingIdx ? room : r))
              : [...store.roomTurnovers, room];
          let cumulativeCredits = 0;
          for (const rt of nextRooms) {
            const rtIsSuite =
              rt.isLockOffVilla === true ||
              /suite|villa|thermal|lock-off|deluxe/i.test(rt.roomNumber);
            const rtWeight = typeof rt.effortCredits === 'number' ? rt.effortCredits : rtIsSuite ? 2.5 : 1.0;
            if (
              rt.hkCondition === 'INSPECTED' ||
              rt.hkCondition === 'CLEAN' ||
              rt.hkCondition === 'CLEAN_UNINSPECTED'
            ) {
              cumulativeCredits += rtWeight;
            }
          }
          applyHkMemoryState(cumulativeCredits);
        }

        const attendantName = String(
          authenticatedActor?.id || room.assignedMaidId || 'UNASSIGNED',
        );

        await emitCrossAppBridgeEvent('STAFF_HK_ROOM_STATUS_CHANGED', {
          unitId,
          roomNumber: room.roomNumber,
          newCondition,
          attendantName,
          effortCredits,
          completedEffortCredits: store.completedEffortCredits,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            room,
            completedEffortCredits: store.completedEffortCredits,
            revision: store.revision,
          }),
        );
        return;
      }

      // 4b. Supervisor Fail Inspection -> Re-Clean Loop (POST /api/staff/hk/fail-inspection)
      if (pathname === '/api/staff/hk/fail-inspection' && method === 'POST') {
        const body = await parseRequestBody(req);
        const actorHkCtx = await resolveActorHkContext();
        if (!isHkSupervisorActor(actorHkCtx)) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'SUPERVISOR_INSPECTION_REQUIRED',
              message: 'Only Housekeeping Supervisors or Managers (privilegeTier >= 30) may fail a room inspection.',
            }),
          );
          return;
        }
        const failedReason = String(body['failedReason'] || body['reason'] || '').trim();
        if (!failedReason) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INSPECTION_FAILED_REASON_REQUIRED',
              message: 'A non-empty failedReason is required when failing a room inspection.',
            }),
          );
          return;
        }
        const driver = pgDriver ?? getSharedPostgresPoolDriver();
        const hkRepo = new CoreHkAndCmmsRepository(driver);
        try {
          const task = await hkRepo.failInspection(
            tenantId,
            {
              hkTaskId: body['hkTaskId'] || body['taskId'] ? String(body['hkTaskId'] || body['taskId']) : undefined,
              unitId: body['unitId'] ? String(body['unitId']) : undefined,
              unitNumber:
                body['roomNumber'] || body['unitNumber']
                  ? normalizeUnitNumberParam(String(body['roomNumber'] || body['unitNumber']))
                  : undefined,
            },
            failedReason,
            actorHkCtx,
          );
          const store = getLiveStaffMobileStore(tenantId);
          const idx = store.roomTurnovers.findIndex(
            (r) =>
              extractCanonicalUnitNumberCandidates(r.roomNumber).includes(task.unit_number.toUpperCase()) ||
              r.roomNumber === task.unit_number,
          );
          if (idx >= 0) {
            store.roomTurnovers[idx] = {
              ...store.roomTurnovers[idx]!,
              hkCondition: 'DIRTY',
              inspectionFailedReason: failedReason,
            };
          }
          store.revision += 1;
          await emitCrossAppBridgeEvent('STAFF_HK_INSPECTION_FAILED', {
            hkTaskId: task.hk_task_id,
            unitId: task.unit_id,
            roomNumber: task.unit_number,
            failedReason,
            supervisorId: actorHkCtx.userId,
          });
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, task, revision: store.revision }));
          return;
        } catch (err: unknown) {
          if (err instanceof HkAuthorizationError || err instanceof HkInterlockError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          const safe = toClientSafeError(err, 'FAIL_INSPECTION_ERROR');
          if (safe.internal) console.error('[/api/staff/hk/fail-inspection]', err);
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'FAIL_INSPECTION_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      // 4c. Real DND & FO-vs-HK Discrepancy (SLEEP_OUT / SKIP) Reporting (POST /api/staff/hk/flag-discrepancy)
      if (pathname === '/api/staff/hk/flag-discrepancy' && method === 'POST') {
        const body = await parseRequestBody(req);
        const actorHkCtx = await resolveActorHkContext();
        const driver = pgDriver ?? getSharedPostgresPoolDriver();
        const hkRepo = new CoreHkAndCmmsRepository(driver);
        try {
          const result = await hkRepo.flagRoomDiscrepancy(
            tenantId,
            {
              unitId: body['unitId'] ? String(body['unitId']) : undefined,
              unitNumber:
                body['unitNumber'] || body['roomNumber']
                  ? normalizeUnitNumberParam(String(body['unitNumber'] || body['roomNumber']))
                  : undefined,
              hkTaskId: body['hkTaskId'] || body['taskId'] ? String(body['hkTaskId'] || body['taskId']) : undefined,
              discrepancyType: body['discrepancyType']
                ? (String(body['discrepancyType']).trim().toUpperCase() as 'NONE' | 'DND' | 'SLEEP_OUT' | 'SLEEP' | 'SKIP')
                : undefined,
              maidPhysicalOccupancy: body['maidPhysicalOccupancy']
                ? (String(body['maidPhysicalOccupancy']).trim().toUpperCase() as 'OCCUPIED' | 'VACANT' | 'DND')
                : undefined,
              notes: body['notes'] ? String(body['notes']) : null,
              dndDoorPhotoUri: body['dndDoorPhotoUri'] ? String(body['dndDoorPhotoUri']) : null,
            },
            actorHkCtx,
          );
          const store = getLiveStaffMobileStore(tenantId);
          const idx = store.roomTurnovers.findIndex(
            (r) =>
              extractCanonicalUnitNumberCandidates(r.roomNumber).includes(result.unitNumber.toUpperCase()) ||
              r.roomNumber === result.unitNumber,
          );
          if (idx >= 0) {
            store.roomTurnovers[idx] = {
              ...store.roomTurnovers[idx]!,
              sleepSkipDiscrepancy: result.discrepancyType,
            };
          }
          store.revision += 1;
          await emitCrossAppBridgeEvent('STAFF_HK_DISCREPANCY_FLAGGED', {
            unitId: result.unitId,
            roomNumber: result.unitNumber,
            discrepancyType: result.discrepancyType,
            alertTicketId: result.alertTicketId,
          });
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, ...result, revision: store.revision }));
          return;
        } catch (err: unknown) {
          const safe = toClientSafeError(err, 'DISCREPANCY_FLAG_ERROR');
          if (safe.internal) console.error('[/api/staff/hk/flag-discrepancy]', err);
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'DISCREPANCY_FLAG_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      // 5. Minibar Consumption Posting API
      if (pathname === '/api/staff/minibar-post' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLiveStaffMobileStore(tenantId);
        const postingId = String(
          body['postingId'] || `MB-POST-${Date.now().toString(36).toUpperCase()}`,
        );
        const roomNumber = String(body['roomNumber'] || body['room'] || '').trim();
        if (!roomNumber || roomNumber.toLowerCase() === 'unassigned') {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'MINIBAR_ROOM_REQUIRED',
              message: 'Explicit roomNumber is required to post a minibar charge.',
            }),
          );
          return;
        }
        const itemCode = String(
          body['itemCode'] || body['sku'] || body['itemName'] || body['item'] || '',
        );
        const itemName = String(body['itemName'] || body['item'] || itemCode);
        const quantity =
          typeof body['quantity'] === 'number'
            ? body['quantity']
            : parseInt(String(body['quantity'] ?? body['qty'] ?? '1'), 10) || 1;
        const rawAmount = String(
          body['amountTryFormatted'] ||
            body['totalTryFormatted'] ||
            body['amountTry'] ||
            body['amount'] ||
            '0.00 TRY',
        );
        const amountTryFormatted = rawAmount.toUpperCase().includes('TRY')
          ? rawAmount
          : `${rawAmount} TRY`;
        const folioId = String(body['folioId'] || '');

        const posting: LiveMinibarPosting = {
          postingId,
          roomNumber,
          itemCode,
          amountTryFormatted,
        };
        const nextRevision = store.revision + 1;

        let resolvedMinibarFolioWindowId: string | null = null;
        let resolvedMinibarReservationId: string | null = null;
        let resolvedFefoDepletion: FefoSkuDepletionResult | null = null;
        if (pgDriver) {
          const tenantUuid = resolveRequiredStaffTenantUuid(tenantId);
          try {
            await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
                staffUserUuid: authenticatedActor?.staffUserUuid,
              });
              const posted = await persistMinibarPostTx(client, tenantCtx, posting, quantity);
              resolvedMinibarFolioWindowId = posted.folioWindowId;
              resolvedMinibarReservationId = posted.reservationId;
              resolvedFefoDepletion = posted.fefoDepletion;
              const authoritativePosting: LiveMinibarPosting = {
                ...posting,
                amountTryFormatted: `${posted.grossAmountTry} TRY`,
              };
              store.minibarPostings.push(authoritativePosting);
              store.revision = nextRevision;
            });
          } catch (txErr: unknown) {
            if (txErr instanceof FolioResolutionError) {
              res.writeHead(txErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: txErr.code,
                  message: txErr.message,
                }),
              );
              return;
            }
            const pgDupErr = txErr as { code?: unknown; constraint?: unknown };
            if (
              pgDupErr?.code === '23505' &&
              (pgDupErr.constraint === 'uq_folio_ledger_entry_pos_minibar_ref' ||
                pgDupErr.constraint === 'uq_folio_ledger_entry_source_debit')
            ) {
              // Replay of an already-posted postingId: the original receivable leg exists (the unique
              // index fired), so this is an idempotent no-op, never a second charge and never a 500.
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: true, deduplicated: true, postingId }));
              return;
            }
            throw txErr;
          }
        } else {
          if (!isExplicitRamTestMode()) {
            res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'PERSISTENCE_REQUIRED',
                message: 'Minibar ledger postings require PostgreSQL persistence; RAM-only success is disabled.',
              }),
            );
            return;
          }
          store.minibarPostings.push(posting);
          store.revision = nextRevision;
        }

        const finalPosting = store.minibarPostings[store.minibarPostings.length - 1] ?? posting;
        await emitCrossAppBridgeEvent('STAFF_MINIBAR_POSTED', {
          postingId: finalPosting.postingId,
          roomNumber: finalPosting.roomNumber,
          itemCode: finalPosting.itemCode,
          itemName,
          quantity,
          amountTryFormatted: finalPosting.amountTryFormatted,
          totalTryFormatted: finalPosting.amountTryFormatted,
          folioId: resolvedMinibarFolioWindowId ?? folioId,
          folioWindowNumber: 1,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            posting: finalPosting,
            ...(resolvedMinibarFolioWindowId ? { folioWindowId: resolvedMinibarFolioWindowId } : {}),
            ...(resolvedMinibarReservationId ? { reservationId: resolvedMinibarReservationId } : {}),
            ...(resolvedFefoDepletion ? { fefoDepletion: resolvedFefoDepletion } : {}),
            revision: store.revision,
          }),
        );
        return;
      }

      // 6. Pool Plant Telemetry Logging API (Ministry of Health + Legionella < 50.0°C Interlock)
      if (pathname === '/api/staff/pool-telemetry' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLiveStaffMobileStore(tenantId);
        const prePoolSnapshot = structuredClone({
          poolReadings: store.poolReadings,
          cmmsWorkOrders: store.cmmsWorkOrders,
          revision: store.revision,
        });
        const evalRes = evaluateAndRecordPoolOrLoopTelemetry(
          body,
          store,
          authenticatedActor?.id ?? 'UNASSIGNED',
        );

        store.revision += 1;

        if (pgDriver) {
          try {
            const tenantUuid = resolveRequiredStaffTenantUuid(tenantId);
            await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
                staffUserUuid: authenticatedActor?.staffUserUuid,
              });
              await persistPoolTelemetryTx(
                client,
                tenantCtx,
                evalRes.reading,
                evalRes.legionellaChecked,
                evalRes.legionellaWorkOrder,
              );
            });
          } catch (pgErr: unknown) {
            store.poolReadings = prePoolSnapshot.poolReadings;
            store.cmmsWorkOrders = prePoolSnapshot.cmmsWorkOrders;
            store.revision = prePoolSnapshot.revision;
            throw pgErr;
          }
        }

        await emitCrossAppBridgeEvent('STAFF_POOL_TELEMETRY_RECORDED', {
          poolId: evalRes.reading.poolId,
          poolName: evalRes.poolName,
          freeChlorineMgL: evalRes.freeChlorineMgL,
          phLevel: evalRes.reading.phLevel,
          tempCelsius: evalRes.reading.tempCelsius,
          backwashInterlockTriggered: evalRes.backwashInterlockTriggered,
          legionellaChecked: evalRes.legionellaChecked,
          legionellaCompliant: evalRes.legionellaCompliant,
          ...(evalRes.legionellaWorkOrder
            ? { legionellaWorkOrderId: evalRes.legionellaWorkOrder.workOrderId }
            : {}),
        });

        if (evalRes.legionellaWorkOrder) {
          await emitCrossAppBridgeEvent('STAFF_CMMS_WORK_ORDER_CREATED', {
            ...evalRes.legionellaWorkOrder,
            priority: 'P1',
            triggerType: 'LEGIONELLA_THERMAL_SHOCK_70C',
          });
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            reading: evalRes.reading,
            compliant: evalRes.compliant,
            legionellaChecked: evalRes.legionellaChecked,
            legionellaCompliant: evalRes.legionellaCompliant,
            ...(evalRes.legionellaWorkOrder
              ? {
                  legionellaWorkOrder: evalRes.legionellaWorkOrder,
                  cmmsWorkOrder: evalRes.legionellaWorkOrder,
                }
              : {}),
            revision: store.revision,
          }),
        );
        return;
      }

      // 7. Valet Dispatch API
      if (pathname === '/api/staff/valet-dispatch' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLiveStaffMobileStore(tenantId);
        const ticketId = String(
          body['ticketId'] ||
            body['ticketCode'] ||
            store.valetTickets[0]?.ticketId ||
            'VALET-101',
        );
        const plateNumber = body['plateNumber']
          ? String(body['plateNumber'])
          : body['plate']
            ? String(body['plate'])
            : undefined;
        const status = String(
          body['newStatus'] || body['status'] || 'DELIVERED',
        ).toUpperCase() as StaffValetStatus;
        const newStatus = String(body['newStatus'] || status);
        const guestName = String(body['guestName'] || 'UNSPECIFIED_GUEST');
        const roomNumber = String(body['roomNumber'] || '');

        const existingIdx = store.valetTickets.findIndex((v) => v.ticketId === ticketId);
        const ticket: LiveValetTicket =
          existingIdx >= 0
            ? {
                ...store.valetTickets[existingIdx]!,
                status,
                plateNumber: plateNumber ?? store.valetTickets[existingIdx]!.plateNumber,
              }
            : {
                ticketId,
                plateNumber: plateNumber ?? 'UNSPECIFIED_PLATE',
                status,
              };

        const nextRevision = store.revision + 1;
        if (pgDriver) {
          const tenantUuid = resolveRequiredStaffTenantUuid(tenantId);
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            await persistValetDispatchTx(client, tenantCtx, ticket, {
              reservationId: typeof body['reservationId'] === 'string' ? body['reservationId'] : undefined,
              roomNumber: roomNumber || undefined,
            });
            if (existingIdx >= 0) {
              store.valetTickets[existingIdx] = ticket;
            } else {
              store.valetTickets.push(ticket);
            }
            store.revision = nextRevision;
          });
        } else {
          if (existingIdx >= 0) {
            store.valetTickets[existingIdx] = ticket;
          } else {
            store.valetTickets.push(ticket);
          }
          store.revision = nextRevision;
        }

        await emitCrossAppBridgeEvent('STAFF_VALET_DISPATCHED', {
          ticketId: ticket.ticketId,
          plateNumber: ticket.plateNumber,
          guestName,
          roomNumber,
          newStatus,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ticket, revision: store.revision }));
        return;
      }

      // 7b. CMMS Room Defect / Maintenance Work-Order API
      if (pathname === '/api/staff/create-cmms-ticket' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLiveStaffMobileStore(tenantId);
        const workOrderId = String(
          body['workOrderId'] || `WO-CMMS-${Date.now().toString(36).toUpperCase()}`,
        );
        const unitId = String(
          body['unitId'] ||
            body['roomNumber'] ||
            body['unitNumber'] ||
            store.roomTurnovers[0]?.roomNumber ||
            'Unassigned',
        );
        const roomNumber = String(body['roomNumber'] || body['unitNumber'] || unitId);
        const rawCat = String(body['defectCategory'] || 'HVAC_GEOTHERMAL').toUpperCase();
        const defectCategory: StaffCmmsDefectCategory =
          rawCat === 'PLUMBING_THERMAL' ||
          rawCat === 'KALE_LOCK_BATTERY' ||
          rawCat === 'FURNITURE_DEMIRBAS'
            ? rawCat
            : 'HVAC_GEOTHERMAL';
        const rawHoldClass = String(body['holdClassification'] || '').trim().toUpperCase();
        const rawWorkOrderType = String(body['workOrderType'] || rawHoldClass || '').trim().toUpperCase();
        const normalizedHold: 'NONE' | 'OOS' | 'OOO' =
          rawWorkOrderType === 'OOO' || rawWorkOrderType === 'OUT_OF_ORDER' || rawWorkOrderType === 'OOO_BLOCKING'
            ? 'OOO'
            : rawWorkOrderType === 'OOS' || rawWorkOrderType === 'OUT_OF_SERVICE'
              ? 'OOS'
              : 'NONE';
        const rawSev = String(body['severity'] || (normalizedHold === 'OOO' ? 'OOO_BLOCKING' : 'URGENT')).toUpperCase();
        const severity: StaffCmmsSeverity =
          rawSev === 'ROUTINE' || rawSev === 'OOO_BLOCKING'
            ? rawSev
            : normalizedHold === 'OOO'
              ? 'OOO_BLOCKING'
              : 'URGENT';
        const description = String(body['description'] || '').trim();
        const reportedByStaffId = authenticatedActor?.id ?? 'UNASSIGNED';

        const workOrder: LiveCmmsWorkOrder = {
          workOrderId,
          unitId,
          roomNumber,
          defectCategory,
          severity,
          description,
          reportedByStaffId,
          status: 'DISPATCHED_TO_CMMS',
          createdAtIso: new Date().toISOString(),
        };

        const isOooBlocking =
          normalizedHold === 'OOO' || (rawHoldClass !== 'NONE' && severity === 'OOO_BLOCKING');
        const isOos = !isOooBlocking && (normalizedHold === 'OOS' || rawSev === 'OOS');
        const nextRevision = store.revision + 1;
        let resolvedPgUnitId: string | null = null;
        let resolvedPgUnitNumber: string | null = null;
        let persistedWoId = workOrder.workOrderId;

        if (pgDriver) {
          const tenantUuid = resolveRequiredStaffTenantUuid(tenantId);
          try {
            const resolvedUnit = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
              await resolveTenantWriteContextTx(client, tenantUuid, {
                staffUserUuid: authenticatedActor?.staffUserUuid,
              });
              return resolveExistingPhysicalUnitTx(client, tenantUuid, {
                unitId: body['unitId'] ? String(body['unitId']) : null,
                roomLabel: roomNumber,
              });
            });
            resolvedPgUnitId = resolvedUnit.unitId;
            resolvedPgUnitNumber = resolvedUnit.unitNumber;

            // W2-4.3 & W3-4.2: Delegate to CoreHkAndCmmsRepository.createWorkOrder (with occupied-room OOO guard)
            const hkRepo = new CoreHkAndCmmsRepository(pgDriver);
            const createdWo = await hkRepo.createWorkOrder(tenantId, {
              unitId: resolvedUnit.unitId,
              assetQrCode: workOrder.workOrderId.slice(0, 32),
              woPriority: isOooBlocking || severity === 'URGENT' ? 'P1' : 'P3',
              holdClassification: isOooBlocking ? 'OOO' : isOos ? 'OOS' : 'NONE',
              ...(rawWorkOrderType ? { workOrderType: rawWorkOrderType } : {}),
              severity,
              issueDescription: description || defectCategory,
              forceOccupiedOverride:
                body['forceOccupiedOverride'] === true || body['forceOccupiedOverride'] === 'true',
              overrideReason: body['overrideReason'] ? String(body['overrideReason']) : null,
              actorUserId: authenticatedActor?.id ?? null,
              oooStartDate: body['oooStartDate'] ? String(body['oooStartDate']) : body['ooo_start_date'] ? String(body['ooo_start_date']) : null,
              oooEndDate: body['oooEndDate'] ? String(body['oooEndDate']) : body['ooo_end_date'] ? String(body['ooo_end_date']) : null,
            });
            persistedWoId = createdWo.wo_id;

            if (!Array.isArray(store.cmmsWorkOrders)) {
              store.cmmsWorkOrders = [];
            }
            store.cmmsWorkOrders.push({
              ...workOrder,
              unitId: resolvedUnit.unitId,
              roomNumber: resolvedUnit.unitNumber,
            });
            if (isOooBlocking || isOos) {
              const targetHk: StaffHkCondition = isOooBlocking ? 'OUT_OF_ORDER' : 'OUT_OF_SERVICE';
              for (const rt of store.roomTurnovers) {
                const rtUnitId = (rt as LiveRoomTurnover & { unitId?: string }).unitId;
                if (
                  rtUnitId === resolvedUnit.unitId ||
                  extractCanonicalUnitNumberCandidates(rt.roomNumber).includes(resolvedUnit.unitNumber.toUpperCase())
                ) {
                  rt.hkCondition = targetHk;
                }
              }
            }
            store.revision = nextRevision;
          } catch (cmmsErr: unknown) {
            if (cmmsErr instanceof StaffUnitNotFoundError) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'UNIT_NOT_FOUND',
                  message: cmmsErr.message,
                }),
              );
              return;
            }
            if (cmmsErr instanceof HkInterlockError) {
              res.writeHead(cmmsErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: cmmsErr.code,
                  message: cmmsErr.message,
                }),
              );
              return;
            }
            throw cmmsErr;
          }
        } else {
          if (!isExplicitRamTestMode()) {
            res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'PERSISTENCE_REQUIRED',
                message: 'CMMS work orders require PostgreSQL persistence; RAM-only success is disabled.',
              }),
            );
            return;
          }
          if (!Array.isArray(store.cmmsWorkOrders)) {
            store.cmmsWorkOrders = [];
          }
          store.cmmsWorkOrders.push(workOrder);
          store.revision = nextRevision;
        }

        const effectiveUnitId = resolvedPgUnitId ?? workOrder.unitId;
        const effectiveRoomNumber = resolvedPgUnitNumber ?? workOrder.roomNumber;

        await emitCrossAppBridgeEvent('STAFF_CMMS_WORK_ORDER_CREATED', {
          workOrderId: persistedWoId,
          unitId: effectiveUnitId,
          roomNumber: effectiveRoomNumber,
          defectCategory: workOrder.defectCategory,
          severity: workOrder.severity,
          description: workOrder.description,
          reportedByStaffId: workOrder.reportedByStaffId,
          status: workOrder.status,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            workOrderId: persistedWoId,
            unitId: effectiveUnitId,
            roomNumber: effectiveRoomNumber,
            defectCategory: workOrder.defectCategory,
            severity: workOrder.severity,
            description: workOrder.description,
            reportedByStaffId: workOrder.reportedByStaffId,
            status: 'DISPATCHED_TO_CMMS',
            workOrder: {
              ...workOrder,
              workOrderId: persistedWoId,
              unitId: effectiveUnitId,
              roomNumber: effectiveRoomNumber,
            },
            revision: store.revision,
          }),
        );
        return;
      }

      // 7c. Preventive Maintenance, Spare-Parts Deduction & Demirbaş Room Asset Verification API
      if (pathname === '/api/staff/log-preventive-maintenance' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLiveStaffMobileStore(tenantId);
        const logId = String(
          body['logId'] || `PM-LOG-${Date.now().toString(36).toUpperCase()}`,
        );
        const assetId = String(body['assetId'] || '');
        const unitOrZoneId = String(
          body['unitOrZoneId'] ||
            body['unitId'] ||
            store.roomTurnovers[0]?.roomNumber ||
            'Unassigned',
        );
        const rawTaskType = String(
          body['taskType'] || 'DEMIRBAS_INVENTORY_AUDIT',
        ).toUpperCase();
        const taskType: StaffPreventiveMaintenanceTaskType =
          rawTaskType === 'HEAT_EXCHANGER_DESCALE' ||
          rawTaskType === 'KALE_LOCK_BATTERY_SWAP' ||
          rawTaskType === 'FAN_COIL_FILTER_REPLACE'
            ? rawTaskType
            : 'DEMIRBAS_INVENTORY_AUDIT';
        const sparePartSku = String(
          body['sparePartSku'] || '',
        );
        const sparePartQtyUsed =
          typeof body['sparePartQtyUsed'] === 'number'
            ? body['sparePartQtyUsed']
            : parseInt(String(body['sparePartQtyUsed'] ?? '1'), 10) || 1;
        const technicianId = authenticatedActor?.id ?? 'UNASSIGNED';

        const pmLog: LivePreventiveMaintenanceLog = {
          logId,
          assetId,
          unitOrZoneId,
          taskType,
          sparePartSku,
          sparePartQtyUsed,
          technicianId,
          demirbasVerified: false,
          loggedAtIso: new Date().toISOString(),
        };

        const activePgDriver = pgDriver ?? getSharedPostgresPoolDriver();
        const tenantUuid = resolveRequiredStaffTenantUuid(tenantId);
        let pmPersistenceResult: {
          readonly verifiedAssetId: string;
          readonly verifiedAssetCode: string;
          readonly depletedCostTry: string;
        };
        try {
          pmPersistenceResult = await activePgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const persisted = await persistPreventiveMaintenanceTx(client, tenantUuid, pmLog);
            const verifiedLog: LivePreventiveMaintenanceLog = {
              ...pmLog,
              assetId: persisted.verifiedAssetCode,
              demirbasVerified: true,
            };
            if (!Array.isArray(store.preventiveMaintenanceLogs)) {
              store.preventiveMaintenanceLogs = [];
            }
            store.preventiveMaintenanceLogs.push(verifiedLog);
            store.revision += 1;
            return persisted;
          });
        } catch (pmErr: unknown) {
          if (pmErr instanceof CmmsAssetNotFoundError || pmErr instanceof InsufficientSparePartStockError) {
            res.writeHead(pmErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: pmErr.code,
                assetVerified: false,
                demirbasVerified: false,
                message: pmErr.message,
              }),
            );
            return;
          }
          throw pmErr;
        }

        const finalizedPmLog: LivePreventiveMaintenanceLog = {
          ...pmLog,
          assetId: pmPersistenceResult.verifiedAssetCode,
          demirbasVerified: true,
        };

        await emitCrossAppBridgeEvent('STAFF_PREVENTIVE_MAINTENANCE_LOGGED', {
          logId: finalizedPmLog.logId,
          assetId: finalizedPmLog.assetId,
          verifiedAssetId: pmPersistenceResult.verifiedAssetId,
          unitOrZoneId: finalizedPmLog.unitOrZoneId,
          taskType: finalizedPmLog.taskType,
          sparePartSku: finalizedPmLog.sparePartSku,
          sparePartQtyUsed: finalizedPmLog.sparePartQtyUsed,
          depletedCostTry: pmPersistenceResult.depletedCostTry,
          technicianId: finalizedPmLog.technicianId,
          assetVerified: true,
          demirbasVerified: true,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            logId: finalizedPmLog.logId,
            assetId: finalizedPmLog.assetId,
            verifiedAssetId: pmPersistenceResult.verifiedAssetId,
            unitOrZoneId: finalizedPmLog.unitOrZoneId,
            taskType: finalizedPmLog.taskType,
            sparePartSku: finalizedPmLog.sparePartSku,
            sparePartQtyUsed: finalizedPmLog.sparePartQtyUsed,
            depletedCostTry: pmPersistenceResult.depletedCostTry,
            technicianId: finalizedPmLog.technicianId,
            assetVerified: true,
            demirbasVerified: true,
            log: finalizedPmLog,
            revision: store.revision,
          }),
        );
        return;
      }

      // Helper: verify staff session for SSR HTML pages (fail closed -> 302 to portal /login)
      let ssrActorDisplayName = 'Floor Attendant';
      let ssrIsSupervisor = false;
      const requireStaffSsrAuth = async (): Promise<boolean> => {
        const sessionSecret =
          options?.sessionHmacSecret ?? process.env['PANOPTESH_SESSION_HMAC_SECRET'];
        const actorCtxHdr = req.headers['x-actor-context'] as string | undefined;
        const actorSigHdr = req.headers['x-actor-signature'] as string | undefined;
        if (actorCtxHdr && actorSigHdr && sessionSecret && verifyActorSessionSignature(actorCtxHdr, actorSigHdr, sessionSecret)) {
          try {
            const parsed = JSON.parse(actorCtxHdr) as ActorContext & {
              fullName?: string;
              name?: string;
              privilegeTier?: number;
            };
            ssrActorDisplayName = parsed.fullName || parsed.name || parsed.id || ssrActorDisplayName;
            ssrIsSupervisor = isHkSupervisorActor({
              roleCode: parsed.roleCode,
              privilegeTier: typeof parsed.privilegeTier === 'number' ? parsed.privilegeTier : null,
            });
          } catch {}
          return true;
        }
        const rawCookie = String(req.headers['cookie'] ?? '');
        const cookieMatch = rawCookie.match(/panoptesh_session=([^;\s]+)/);
        const sessionCandidate =
          (typeof req.headers['x-session-token'] === 'string' && req.headers['x-session-token']) ||
          (typeof req.headers['authorization'] === 'string'
            ? req.headers['authorization'].replace(/^Bearer\s+/i, '').trim()
            : '') ||
          (cookieMatch ? `panoptesh_session=${cookieMatch[1]}` : '');
        const authRes = verifySignedSessionToken(sessionCandidate, sessionSecret);
        if (authRes.valid && authRes.payload) {
          const revoked = await pgSessionStore.isSessionRevokedAsync(sessionCandidate);
          if (!revoked) {
            const actorId = String(authRes.payload['actorId'] ?? '');
            const member = actorId ? getStaffDirectoryMember(actorId) : undefined;
            ssrActorDisplayName =
              member?.displayName ||
              (typeof authRes.payload['fullName'] === 'string' ? authRes.payload['fullName'] : '') ||
              actorId ||
              ssrActorDisplayName;
            const roleFromSession =
              member?.roleCode ||
              (typeof authRes.payload['roleCode'] === 'string' ? authRes.payload['roleCode'] : null);
            const tierFromSession =
              typeof authRes.payload['privilegeTier'] === 'number' ? authRes.payload['privilegeTier'] : null;
            ssrIsSupervisor = isHkSupervisorActor({
              roleCode: roleFromSession,
              privilegeTier: tierFromSession,
            });
            return true;
          }
        }
        const portalBase = (
          process.env['PANOPTESH_PORTAL_URL'] ??
          (process.env['VERCEL'] ? '' : 'http://127.0.0.1:4100')
        ).replace(/\/$/, '');
        res.writeHead(302, {
          Location: `${portalBase}/login?returnTo=${encodeURIComponent(req.url ?? '/')}`,
          'Cache-Control': 'no-store',
        });
        res.end();
        return false;
      };

      // 8. GET /valet, GET /pool-plant, and GET /thermal — Separated Valet vs Thermal Pool Plant views
      if ((pathname === '/valet' || pathname === '/pool-plant' || pathname === '/thermal') && method === 'GET') {
        if (!(await requireStaffSsrAuth())) return;
        const isPoolPlantView = pathname === '/pool-plant' || pathname === '/thermal';
        const store = getLiveStaffMobileStore(tenantId);
        const pgStaffSnap = (store as unknown as Record<string, unknown>)['livePgStaffSnapshot'] as
          | {
              valetVehicles?: readonly {
                valet_ticket_id: string;
                license_plate: string;
                parking_bay_code: string;
                key_safe_hook_no: number;
                ev_kwh_delivered: string;
                valet_status: string;
              }[];
              poolLogs?: readonly {
                basin_code: string;
                basin_regime_type: string;
                water_temp_celsius: string;
                ph_value: string;
                free_chlorine_ppm: string | null;
                combined_chlorine_ppm: string;
                orp_mv: number;
              }[];
            }
          | undefined;
        const liveValetVehicles = (pgStaffSnap?.valetVehicles ?? []).map((v) => ({
          ticketId: v.valet_ticket_id,
          ticketCode: v.valet_ticket_id.slice(0, 12).toUpperCase(),
          licensePlate: v.license_plate,
          guestName: `Bay ${v.parking_bay_code} · Hook #${v.key_safe_hook_no}`,
          vehicleModel: v.valet_status,
          parkingBay: v.parking_bay_code,
          status: (v.valet_status === 'RETRIEVAL_REQUESTED' || v.valet_status === 'DELIVERED' ? v.valet_status : 'PARKED') as 'PARKED' | 'RETRIEVAL_REQUESTED' | 'DELIVERED',
          evChargingKwh: v.ev_kwh_delivered,
        }));
        const firstPool = pgStaffSnap?.poolLogs?.[0];
        const livePoolSensors = firstPool
          ? {
              freeChlorinePpm: Number(firstPool.free_chlorine_ppm ?? 0).toFixed(2),
              combinedChlorinePpm: Number(firstPool.combined_chlorine_ppm ?? 0).toFixed(2),
              phValue: Number(firstPool.ph_value ?? 0).toFixed(2),
              orpMv: String(firstPool.orp_mv ?? 0),
              tempCelsius: Number(firstPool.water_temp_celsius ?? 0).toFixed(1),
              backwashInterlockActive:
                Number(firstPool.free_chlorine_ppm ?? 0) < 1.0 ||
                Number(firstPool.free_chlorine_ppm ?? 0) > 3.0 ||
                Number(firstPool.ph_value ?? 7.4) < 7.2 ||
                Number(firstPool.ph_value ?? 7.4) > 7.6,
            }
          : undefined;
        const livePoolCircuits = (pgStaffSnap?.poolLogs ?? []).map((p) => {
          const cl = Number(p.free_chlorine_ppm ?? 0);
          const ph = Number(p.ph_value ?? 0);
          return {
            poolId: p.basin_code,
            poolName: `${p.basin_code} (${p.basin_regime_type})`,
            loopCode: p.basin_regime_type,
            freeChlorinePpm: cl.toFixed(2),
            phLevel: ph.toFixed(2),
            tempCelsius: Number(p.water_temp_celsius ?? 0).toFixed(1),
            orpMv: String(p.orp_mv ?? 0),
            statutoryBandCl: '1.0–3.0 ppm',
            statutoryBandPh: '7.2–7.6',
            compliant: cl >= 1.0 && cl <= 3.0 && ph >= 7.2 && ph <= 7.6,
          };
        });
        const valetVNode = h(ValetAndPoolPlantScreen, {
          tenantId,
          liveState: store,
          valetVehicles: liveValetVehicles,
          ...(livePoolSensors ? { poolSensors: livePoolSensors } : {}),
          poolCircuits: livePoolCircuits,
          activeView: isPoolPlantView ? 'pool-plant' : 'valet',
        });

        const valetFormCard = `
          <div class="rpc-form-card" data-testid="staff-valet-dispatch-card">
            <h4>Valet Vehicle Dispatch</h4>
            <form action="/api/staff/valet-dispatch" method="POST" data-rpc-form="true" data-screen-code="OPS-02">
              <div class="form-group">
                <label for="valetTicketId">Valet Ticket ID</label>
                <select id="valetTicketId" name="ticketId">
                  ${store.valetTickets
                    .map(
                      (v) =>
                        `<option value="${escapeHtml(v.ticketId)}">${escapeHtml(
                          v.ticketId,
                        )} (${escapeHtml(v.plateNumber)} - ${escapeHtml(v.status)})</option>`,
                    )
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="valetStatus">Dispatch Status</label>
                <select id="valetStatus" name="status">
                  <option value="REQUESTED">REQUESTED (Guest at Curb)</option>
                  <option value="DELIVERED">DELIVERED (Keys Handed to Guest)</option>
                  <option value="PARKED">PARKED (In Bay)</option>
                </select>
              </div>
              <button type="submit" class="btn-submit">Dispatch Valet Vehicle</button>
            </form>
          </div>
        `;

        const poolFormCard = `
          <div class="rpc-form-card" data-testid="staff-pool-telemetry-card">
            <h4>Thermal Pool Water Telemetry</h4>
            <form action="/api/staff/pool-telemetry" method="POST" data-rpc-form="true" data-screen-code="OPS-02">
              <div class="form-group">
                <label for="poolId">Pool ID</label>
                <input id="poolId" name="poolId" value="" placeholder="Pool ID" />
              </div>
              <div class="form-group">
                <label for="freeChlorinePpm">Free Chlorine (PPM, Safe: 1.0–3.0)</label>
                <input id="freeChlorinePpm" name="freeChlorinePpm" value="" placeholder="Free Cl ppm" />
              </div>
              <div class="form-group">
                <label for="phLevel">pH Level (Safe: 6.5–7.8)</label>
                <input id="phLevel" name="phLevel" value="" placeholder="pH" />
              </div>
              <div class="form-group">
                <label for="tempCelsius">Temperature (°C)</label>
                <input id="tempCelsius" name="tempCelsius" value="" placeholder="Temp °C" />
              </div>
              <button type="submit" class="btn-submit">Log Sensor Reading</button>
            </form>
          </div>
        `;

        const viewBannerHtml = isPoolPlantView
          ? `<div class="rpc-form-card" data-testid="active-pool-plant-view-banner" style="border-left: 4px solid #38bdf8;"><strong>Active Mode: Geothermal Pool &amp; Water Plant Telemetry</strong> — Chlorine, pH &amp; Legionella Thermal Shock Monitoring</div>`
          : `<div class="rpc-form-card" data-testid="active-valet-view-banner" style="border-left: 4px solid #34d399;"><strong>Active Mode: Valet &amp; Bellboy Vehicle Custody</strong> — Curbside Retrieval, Bay Allocation &amp; Key Safe Hooks</div>`;

        const valetFormsHtml = isPoolPlantView
          ? `${viewBannerHtml}${poolFormCard}${valetFormCard}`
          : `${viewBannerHtml}${valetFormCard}${poolFormCard}`;

        const html = renderStaffDocumentHtml(
          isPoolPlantView
            ? 'Panoptesh Geothermal Pool & Water Plant Telemetry'
            : 'Panoptesh Valet & Bellboy Vehicle Dispatch',
          valetVNode,
          isPoolPlantView ? 'pool-plant' : 'valet',
          valetFormsHtml,
        );
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }

      // 8b. GET /maintenance — Dedicated CMMS & Preventive Maintenance Workstation
      if (pathname === '/maintenance' && method === 'GET') {
        if (!(await requireStaffSsrAuth())) return;
        const store = getLiveStaffMobileStore(tenantId);
        const maintVNode = h(MaidRoomTurnoverScreen, {
          roomNumber: store.roomTurnovers[0]?.roomNumber ?? 'Unassigned',
          maidName: ssrActorDisplayName,
          status: 'CLEAN_STARTED',
          activeView: 'maintenance',
          tenantId,
          liveState: store,
        });
        const maintFormsHtml = `
          <div class="rpc-form-card" data-testid="staff-maintenance-workstation">
            <h4>CMMS Maintenance Work Order</h4>
            <form action="/api/staff/create-cmms-ticket" method="POST" data-rpc-form="true" data-screen-code="OPS-02">
              <div class="form-group">
                <label for="maintRoom">Room / Asset</label>
                <input id="maintRoom" name="roomNumber" value="" placeholder="Room / Asset" required />
              </div>
              <div class="form-group">
                <label for="maintHold">Hold Classification</label>
                <select id="maintHold" name="holdClassification">
                  <option value="NONE">NONE (No Inventory Hold)</option>
                  <option value="OUT_OF_SERVICE">OUT_OF_SERVICE (Minor Hold)</option>
                  <option value="OUT_OF_ORDER">OUT_OF_ORDER (Block Inventory)</option>
                </select>
              </div>
              <div class="form-group">
                <label for="maintOooStart">OOO Start Date</label>
                <input id="maintOooStart" type="date" name="oooStartDate" value="" />
              </div>
              <div class="form-group">
                <label for="maintOooEnd">OOO End Date</label>
                <input id="maintOooEnd" type="date" name="oooEndDate" value="" />
              </div>
              <div class="form-group">
                <label for="maintIssue">Issue Description</label>
                <input id="maintIssue" name="description" value="" placeholder="Issue Description" required />
              </div>
              <button type="submit" class="btn-submit">Dispatch CMMS Maintenance Work Order</button>
            </form>
          </div>
          <div class="rpc-form-card">
            <h4>Preventive Maintenance &amp; Spare Part</h4>
            <form action="/api/staff/log-preventive-maintenance" method="POST" data-rpc-form="true" data-screen-code="OPS-02">
              <div class="form-group">
                <label for="pmAsset">Asset Code</label>
                <input id="pmAsset" name="assetId" value="" placeholder="Asset Code" required />
              </div>
              <div class="form-group">
                <label for="pmPart">Spare Part SKU</label>
                <input id="pmPart" name="sparePartSku" value="" placeholder="Spare Part SKU" required />
              </div>
              <button type="submit" class="btn-submit">Log Preventive Maintenance &amp; Deduct Spare Part</button>
            </form>
          </div>
        `;
        const html = renderStaffDocumentHtml(
          'Panoptesh CMMS & Preventive Maintenance',
          maintVNode,
          'maintenance',
          maintFormsHtml,
        );
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }

      // 9. GET / and GET /hk — Housekeeping Maid Room Turnover (Default route)
      if ((pathname === '/' || pathname === '/hk') && method === 'GET') {
        if (!(await requireStaffSsrAuth())) return;
        const store = getLiveStaffMobileStore(tenantId);
        const pgStaffSnap = (store as unknown as Record<string, unknown>)['livePgStaffSnapshot'] as
          | {
              minibarSkus?: readonly {
                plu_code: string;
                item_name_tr: string;
                sale_price_try: string;
                tax_type_code: string;
              }[];
            }
          | undefined;
        const liveTurnoverRooms = store.roomTurnovers.map((r) => {
          const hkCond = (r.hkCondition || 'DIRTY') as StaffHkCondition;
          const nextCond: StaffHkCondition =
            hkCond === 'DIRTY'
              ? 'CLEANING_IN_PROGRESS'
              : hkCond === 'CLEANING_IN_PROGRESS'
                ? 'CLEAN_UNINSPECTED'
                : ssrIsSupervisor
                  ? 'INSPECTED'
                  : 'CLEAN_UNINSPECTED';
          const parts = r.roomNumber.split('·').map((s) => s.trim());
          // W4-4.1: Map PG fo_occupancy_status === 'OCCUPIED' (and 'OCCUPIED_STAYOVER') to 'OCCUPIED_STAYOVER' (NEVER 'VACANT')
          const rawFoStatus = String(r.foStatus || 'VACANT').trim().toUpperCase();
          const mappedFoStatus: 'DUE_IN' | 'VACANT' | 'CHECKED_OUT' | 'OCCUPIED_STAYOVER' =
            rawFoStatus === 'OCCUPIED' || rawFoStatus === 'OCCUPIED_STAYOVER'
              ? 'OCCUPIED_STAYOVER'
              : rawFoStatus === 'DUE_IN'
                ? 'DUE_IN'
                : rawFoStatus === 'CHECKED_OUT' || rawFoStatus === 'DUE_OUT'
                  ? 'CHECKED_OUT'
                  : 'VACANT';
          return {
            unitCode: parts[parts.length - 1] || r.roomNumber,
            roomNumber: r.roomNumber,
            unitType: r.unitType ?? null,
            blockCode: r.blockCode || (parts.length > 1 ? parts[0]! : 'Main Wing'),
            hkCondition: hkCond,
            foStatus: mappedFoStatus,
            guestEta: r.guestEta ?? null,
            effortCredits: String(r.effortCredits ?? 1.0),
            isLockOffVilla: Boolean(r.isLockOffVilla),
            nextCondition: nextCond,
            nextStageLabel: `Mark ${nextCond}`,
          };
        });
        const liveMinibarItems = (pgStaffSnap?.minibarSkus ?? []).map((m) => {
          const postedCount = store.minibarPostings.filter(
            (p) => p.itemCode === m.plu_code,
          ).length;
          return {
            itemCode: m.plu_code,
            sku: m.plu_code,
            name: m.item_name_tr,
            count: postedCount,
            itemPriceTry: Number(m.sale_price_try || 0).toFixed(2),
            priceTry: Number(m.sale_price_try || 0).toFixed(2),
            category: 'MINIBAR',
          };
        });
        const hkVNode = h(MaidRoomTurnoverScreen, {
          roomNumber: store.roomTurnovers[0]?.roomNumber ?? 'Unassigned',
          maidName: ssrActorDisplayName,
          status: 'CLEAN_STARTED',
          activeView: 'hk',
          isSupervisor: ssrIsSupervisor,
          turnoverRooms: liveTurnoverRooms,
          minibarItems: liveMinibarItems,
          tenantId,
          liveState: store,
        });

        const hkFormsHtml = `
          <div class="rpc-form-card">
            <h4>Update Room HK Turnover</h4>
            <form action="/api/staff/hk/stage" method="POST" data-rpc-form="true" data-screen-code="OPS-02">
              <div class="form-group">
                <label for="hkRoomNumber">Room</label>
                <select id="hkRoomNumber" name="roomNumber">
                  ${store.roomTurnovers
                    .map(
                      (r) =>
                        `<option value="${escapeHtml(r.roomNumber)}">${escapeHtml(
                          r.roomNumber,
                        )} (${escapeHtml(r.hkCondition)})</option>`,
                    )
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="hkCondition">Condition</label>
                <select id="hkCondition" name="hkCondition">
                  <option value="DIRTY">DIRTY</option>
                  <option value="CLEANING_IN_PROGRESS">CLEANING_IN_PROGRESS</option>
                  <option value="CLEAN_UNINSPECTED">CLEAN_UNINSPECTED (Request Inspection)</option>
                  ${ssrIsSupervisor ? '<option value="INSPECTED">INSPECTED (Supervisor Approved)</option>' : ''}
                </select>
              </div>
              <button type="submit" class="btn-submit">✓ Update Room Condition</button>
            </form>
          </div>

          <div class="rpc-form-card">
            <h4>Post Minibar Consumption</h4>
            <form action="/api/staff/minibar-post" method="POST" data-rpc-form="true" data-screen-code="OPS-02">
              <div class="form-group">
                <label for="mbRoomNumber">Room</label>
                <input id="mbRoomNumber" name="roomNumber" value="" placeholder="Room Number" />
              </div>
              <div class="form-group">
                <label for="itemCode">Minibar Item</label>
                <select id="itemCode" name="itemCode">
                  ${
                    liveMinibarItems.length > 0
                      ? liveMinibarItems
                          .map(
                            (m) =>
                              `<option value="${escapeHtml(m.itemCode)}">${escapeHtml(m.name)} (${escapeHtml(m.itemPriceTry)} TRY)</option>`,
                          )
                          .join('')
                      : '<option value="">No Minibar SKUs in PostgreSQL (flag is_minibar_sku=true in PMS-01-CFG)</option>'
                  }
                </select>
              </div>
              <div class="form-group">
                <label for="amountTryFormatted">Amount (TRY)</label>
                <input id="amountTryFormatted" name="amountTryFormatted" value="" placeholder="Amount TRY" />
              </div>
              <button type="submit" class="btn-submit">+ Post Minibar Charge</button>
            </form>
          </div>
        `;

        const html = renderStaffDocumentHtml(
          'Panoptesh Maid Room Turnover Workstation',
          hkVNode,
          'hk',
          hkFormsHtml,
        );
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }

      // Fallback 404
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Not Found', pathname }));
    } catch (err: unknown) {
      const ctxStatus = resolveTenantContextErrorHttpStatus(err);
      if (ctxStatus !== null) {
        const safe = toClientSafeError(err, 'TENANT_CONTEXT_ERROR');
        res.writeHead(ctxStatus, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      if (isPgConnectivityError(err)) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: false,
            error: 'POSTGRES_PERSISTENCE_UNAVAILABLE',
            message,
          }),
        );
        return;
      }
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Internal Server Error', message }));
    }
  });

  return server;
}
