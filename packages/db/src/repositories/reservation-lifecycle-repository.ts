/**
 * @panoptesh/db — Canonical Guest Profile 360 & Reservation Lifecycle Repository
 *
 * 100% PostgreSQL-backed operational spine:
 *   - Guest Profile 360 (`public.golden_profile`)
 *   - Reservation Lifecycle (`public.reservation_master`):
 *       Create (with DB overlap check) -> Modify -> Check-In (KBS TCKN gate + OCCUPIED) ->
 *       Check-Out (VACANT + DIRTY) | Cancel | No-Show
 *   - Physical Unit Housekeeping & OOO blocking (`public.physical_unit`)
 */

import crypto from 'node:crypto';
import {
  KbsIncompleteIdentityError,
  KbsNotificationPayloadSchema,
  normalizeIsoCountryToIso3,
  normalizeKbsGender,
} from '@panoptesh/contracts';
import { Decimal, Money, toDecimal } from '@panoptesh/kernel';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';
import { quoteAndValidateStayPricing, type StayNightlyBreakdownItem } from './rms-rate-calendar-repository.js';

export interface GuestProfile360Row {
  readonly profile_id: string;
  readonly tenant_id: string;
  readonly identity_doc_type: string;
  readonly tckn_or_passport: string | null;
  readonly citizenship_country: string;
  readonly first_name: string;
  readonly last_name: string;
  readonly birth_date: string | null;
  readonly gender?: string | null;
  readonly mobile_phone_e164: string | null;
  readonly email_address: string | null;
  readonly vip_loyalty_tier: string;
  readonly blacklist_status: string;
  readonly stay_count: number;
}

export interface ReservationLifecycleRow {
  readonly reservation_id: string;
  readonly tenant_id: string;
  readonly pnr_code: string;
  readonly primary_profile_id: string;
  readonly guest_first_name: string;
  readonly guest_last_name: string;
  readonly guest_citizenship: string;
  readonly guest_tckn_or_passport: string | null;
  readonly guest_phone: string | null;
  readonly guest_email: string | null;
  readonly assigned_unit_id: string | null;
  readonly unit_number: string | null;
  readonly block_name: string | null;
  readonly booked_category_id: string | null;
  readonly category_code: string | null;
  readonly rate_plan_id: string | null;
  readonly rate_plan_code: string | null;
  readonly channel_source_code: string;
  readonly arrival_date: string;
  readonly departure_date: string;
  readonly reservation_status: string;
  readonly adult_count?: number;
  readonly child_count?: number;
  readonly board_basis_code?: string;
  readonly agreed_total_try?: string;
  readonly agreed_nightly_breakdown_jsonb?: readonly StayNightlyBreakdownItem[] | null;
  readonly payment_guarantee_method?: string;
  readonly special_requests?: string | null;
  readonly ota_booking_ref?: string | null;
  readonly cancellation_reason?: string | null;
  readonly created_at: string;
}

export interface UpsertGuestProfileInput {
  readonly firstName: string;
  readonly lastName: string;
  readonly citizenshipCountry?: string;
  readonly tcknOrPassport?: string | null;
  readonly fatherName?: string | null;
  readonly motherName?: string | null;
  readonly mobilePhoneE164?: string | null;
  readonly emailAddress?: string | null;
  readonly birthDate?: string | null;
  readonly gender?: string | null;
  readonly vipLoyaltyTier?: string;
}

export interface CreateLifecycleReservationInput {
  readonly pnrCode?: string;
  readonly guest: UpsertGuestProfileInput;
  readonly groupId?: string | null;
  readonly unitId?: string | null;
  readonly unitNumber?: string | null;
  readonly categoryId?: string | null;
  readonly ratePlanId?: string | null;
  readonly channelSourceCode?: string;
  readonly arrivalDate: string;
  readonly departureDate: string;
  readonly adultCount?: number;
  readonly childAgesMonths?: readonly number[];
  readonly boardBasisCode?: string;
  readonly agreedTotalTry?: number | string;
  readonly agreedNightlyBreakdown?: readonly { readonly stayDate: string; readonly rateTry: string }[];
  readonly paymentGuaranteeMethod?: string;
  readonly specialRequests?: string | null;
  readonly otaBookingRef?: string | null;
  readonly agencyCariId?: string | null;
  readonly overrideRestrictions?: boolean;
  readonly overrideReason?: string;
  readonly actorUserId?: string;
}

export interface MoveRoomAtomicOptions {
  readonly recalculateRate?: boolean | undefined;
  readonly upgradeFeeTry?: number | undefined;
  readonly reason?: string | undefined;
  readonly actorUserId?: string | undefined;
  readonly overrideDirtyTarget?: boolean | undefined;
  readonly arrivalDate?: string | undefined;
  readonly departureDate?: string | undefined;
}

export interface MoveRoomAtomicResult {
  readonly reservation: ReservationLifecycleRow;
  readonly previousUnitId: string | null;
  readonly targetUnitId: string;
  readonly hkTaskId: string | null;
  readonly rateAdjustmentTry: string;
  readonly auditEventId: string;
}

export interface NoShowBatchResult {
  readonly businessDate: string;
  readonly processedCount: number;
  readonly totalPenaltyTry: string;
  readonly processedReservationIds: readonly string[];
}

export interface GroupBlockWithMasterFolioRow {
  readonly group_id: string;
  readonly tenant_id: string;
  readonly group_code: string;
  readonly group_name: string;
  readonly organizer_cari_id: string;
  readonly arrival_date: string;
  readonly departure_date: string;
  readonly block_status: string;
  readonly routing_template_code: string;
  readonly master_pm_folio_win_id: string;
  readonly reservation_count: number;
}

export interface RoomingListGuestInput {
  readonly guest: UpsertGuestProfileInput;
  readonly unitId?: string | null;
  readonly unitNumber?: string | null;
  readonly categoryId?: string | null;
  readonly ratePlanId?: string | null;
  readonly arrivalDate?: string;
  readonly departureDate?: string;
  readonly agreedTotalTry?: number | string;
  readonly boardBasisCode?: string;
}

export interface RoomingListImportResult {
  readonly groupId: string;
  readonly masterFolioWindowId: string;
  readonly importedCount: number;
  readonly reservations: readonly ReservationLifecycleRow[];
  readonly routingRulesCreated: number;
}

function normalizeTenantUuid(tenantId: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

async function ensureTenantCampus(
  client: DatabaseQueryClient,
  tenantUuid: string,
  rawTenantId: string,
): Promise<void> {
  const campusCode = `CMP-${tenantUuid.replace(/-/g, '').slice(0, 16).toUpperCase()}`;
  const todayIso = new Date().toISOString().slice(0, 10);
  await client.query(
    `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
     VALUES ($1::uuid, $2, $3, $4::date)
     ON CONFLICT (tenant_id) DO NOTHING`,
    [tenantUuid, campusCode, `Panoptes Campus (${rawTenantId})`, todayIso],
  );
}

async function getTenantBusinessDateTx(client: DatabaseQueryClient, tenantUuid: string): Promise<string> {
  const res = await client.query<{ bdate: string }>(
    `SELECT TO_CHAR(COALESCE(current_business_date, CURRENT_DATE), 'YYYY-MM-DD') AS bdate
     FROM public.resort_tenant_campus
     WHERE tenant_id = $1::uuid
     LIMIT 1`,
    [tenantUuid],
  );
  return res.rows[0]?.bdate ?? new Date().toISOString().slice(0, 10);
}

async function ensureDefaultVknIdTx(client: DatabaseQueryClient, tenantUuid: string): Promise<string> {
  const vknRes = await client.query<{ vkn_id: string }>(
    `SELECT vkn_id FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid LIMIT 1`,
    [tenantUuid],
  );
  if (vknRes.rows[0]?.vkn_id) return vknRes.rows[0].vkn_id;
  const vknId = toDeterministicUuid('vkn', `${tenantUuid}:DEFAULT`);
  const taxNo = String((Math.abs(parseInt(tenantUuid.slice(0, 8), 16)) % 8999999999) + 1000000000).slice(0, 10);
  await client.query(
    `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
     VALUES ($1::uuid, $2::uuid, $3, 'Panoptes Hospitality A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)
     ON CONFLICT (vkn_id) DO NOTHING`,
    [vknId, tenantUuid, taxNo],
  );
  return vknId;
}

async function ensureReservationWindow1Tx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  reservationId: string,
  profileId: string,
): Promise<{ readonly folioWindowId: string; readonly sellerVknId: string }> {
  const fwRes = await client.query<{ folio_window_id: string; seller_vkn_id: string }>(
    `SELECT folio_window_id, seller_vkn_id
     FROM public.folio_window
     WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND window_number = 1
     LIMIT 1`,
    [tenantUuid, reservationId],
  );
  if (fwRes.rows[0]) {
    return {
      folioWindowId: fwRes.rows[0].folio_window_id,
      sellerVknId: fwRes.rows[0].seller_vkn_id,
    };
  }
  const sellerVknId = await ensureDefaultVknIdTx(client, tenantUuid);
  const folioWindowId = crypto.randomUUID();
  await client.query(
    `INSERT INTO public.folio_window
       (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
     VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'W1_ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')`,
    [folioWindowId, tenantUuid, reservationId, sellerVknId, profileId],
  );
  return { folioWindowId, sellerVknId };
}

async function postBalancedFolioChargeTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  opts: {
    readonly folioWindowId: string;
    readonly sellerVknId: string;
    readonly unitId?: string | null;
    readonly businessDate: string;
    readonly trxCode: string;
    readonly grossAmountTry: number;
    readonly applyAccommodationTax: boolean;
    readonly revenueGlCode?: string;
    readonly referenceNo?: string | null;
  },
): Promise<void> {
  const grossKurus = Math.round(Number(opts.grossAmountTry) * 100);
  if (!Number.isFinite(grossKurus) || grossKurus <= 0) return;

  const kdvRate = 10;
  const konaklamaRate = opts.applyAccommodationTax ? 2 : 0;
  const totalRateMultiplier = 100 + kdvRate + konaklamaRate;
  const netKurus = Math.round((grossKurus * 100) / totalRateMultiplier);
  const konaklamaKurus = opts.applyAccommodationTax ? Math.round((netKurus * konaklamaRate) / 100) : 0;
  const kdvKurus = grossKurus - netKurus - konaklamaKurus;

  const grossStr = (grossKurus / 100).toFixed(2);
  const netStr = (netKurus / 100).toFixed(2);
  const kdvStr = (kdvKurus / 100).toFixed(2);
  const kvStr = (konaklamaKurus / 100).toFixed(2);
  const revGl = opts.revenueGlCode ?? '600.01.001';
  const batchId = crypto.randomUUID();

  const insertSql = `INSERT INTO public.folio_ledger_entry (
     entry_id, tenant_id, folio_window_id, seller_vkn_id, business_date, entry_direction,
     trx_code, usali_schedule_code, logo_gl_account_code, is_non_fiscal_passthrough,
     net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
     gross_amount_try, fx_currency_code, fx_amount, tcmb_fx_rate, prior_okc_receipt_ref, unit_id,
     transaction_group, is_revenue, is_operating_expense, debit_amount_try, credit_amount_try, amount_net_try, journal_batch_id
   ) VALUES (
     $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::char(1),
     $7, 'ROOMS', $8, false,
     $9::numeric(18,2), $10::numeric(5,2), $11::numeric(18,2), $12::numeric(5,2), $13::numeric(18,2),
     $14::numeric(18,2), 'TRY', $14::numeric(18,2), 1.000000, $15, $16::uuid,
     'ROOM_REVENUE', $17::boolean, false, $18::numeric(18,2), $19::numeric(18,2), $9::numeric(18,2), $20::uuid
   )`;

  // Debit leg: 120.01.001 Guest Ledger AR
  await client.query(insertSql, [
    crypto.randomUUID(), tenantUuid, opts.folioWindowId, opts.sellerVknId, opts.businessDate, 'D',
    opts.trxCode, '120.01.001',
    netStr, kdvRate, kdvStr, konaklamaRate, kvStr,
    grossStr, opts.referenceNo ?? null, opts.unitId ?? null,
    false, grossStr, '0.00', batchId,
  ]);
  // Credit leg: 600.01.001 Revenue
  await client.query(insertSql, [
    crypto.randomUUID(), tenantUuid, opts.folioWindowId, opts.sellerVknId, opts.businessDate, 'C',
    opts.trxCode, revGl,
    netStr, kdvRate, kdvStr, konaklamaRate, kvStr,
    grossStr, opts.referenceNo ?? null, opts.unitId ?? null,
    true, '0.00', grossStr, batchId,
  ]);
}

async function postCityLedgerTransferTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  opts: {
    readonly folioWindowId: string;
    readonly sellerVknId: string;
    readonly unitId?: string | null;
    readonly businessDate: string;
    readonly amountTry: number;
    readonly targetCariId: string;
  },
): Promise<void> {
  const amtKurus = Math.round(Number(opts.amountTry) * 100);
  if (!Number.isFinite(amtKurus) || amtKurus <= 0) return;
  const amtStr = (amtKurus / 100).toFixed(2);
  const batchId = crypto.randomUUID();

  const insertSql = `INSERT INTO public.folio_ledger_entry (
     entry_id, tenant_id, folio_window_id, seller_vkn_id, business_date, entry_direction,
     trx_code, usali_schedule_code, logo_gl_account_code, is_non_fiscal_passthrough,
     net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
     gross_amount_try, fx_currency_code, fx_amount, tcmb_fx_rate, prior_okc_receipt_ref, unit_id,
     transaction_group, is_revenue, is_operating_expense, debit_amount_try, credit_amount_try, amount_net_try, journal_batch_id
   ) VALUES (
     $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::char(1),
     'CITY_LEDGER_XFER', 'AR_CITY_LEDGER', $7, true,
     $8::numeric(18,2), 0, 0.00, 0, 0.00,
     $8::numeric(18,2), 'TRY', $8::numeric(18,2), 1.000000, $9, $10::uuid,
     'PAYMENT', false, false, $11::numeric(18,2), $12::numeric(18,2), $8::numeric(18,2), $13::uuid
   )`;

  // Debit 120.02.001 City Ledger AR
  await client.query(insertSql, [
    crypto.randomUUID(), tenantUuid, opts.folioWindowId, opts.sellerVknId, opts.businessDate, 'D',
    '120.02.001', amtStr, `CARI:${opts.targetCariId}`, opts.unitId ?? null, amtStr, '0.00', batchId,
  ]);
  // Credit 120.01.001 Guest Ledger AR (clears guest folio balance to 0.00)
  await client.query(insertSql, [
    crypto.randomUUID(), tenantUuid, opts.folioWindowId, opts.sellerVknId, opts.businessDate, 'C',
    '120.01.001', amtStr, `CARI:${opts.targetCariId}`, opts.unitId ?? null, '0.00', amtStr, batchId,
  ]);
}

async function spawnHkTaskTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  unitId: string,
  businessDate: string,
  taskType: string,
  notes: string,
): Promise<string> {
  const hkTaskId = crypto.randomUUID();
  const sellerVknId = await ensureDefaultVknIdTx(client, tenantUuid);
  await client.query(
    `INSERT INTO public.hk_room_cleaning_task (
       hk_task_id, tenant_id, seller_vkn_id, unit_id, business_date,
       task_type, effort_credits, queue_position_order, task_status, notes
     ) VALUES (
       $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
       $6, 1.50, 1, 'QUEUED', $7
     )`,
    [hkTaskId, tenantUuid, sellerVknId, unitId, businessDate, taskType, notes],
  );
  return hkTaskId;
}

async function recordLifecycleAuditEventTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  opts: {
    readonly actorUserId?: string | undefined;
    readonly actionType: string;
    readonly aggregateId: string;
    readonly reasonCode?: string | null | undefined;
    readonly diffPayload: Record<string, unknown>;
  },
): Promise<string> {
  const businessDate = await getTenantBusinessDateTx(client, tenantUuid);
  const sellerVknId = await ensureDefaultVknIdTx(client, tenantUuid);
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  let actorUuid: string | null = null;
  if (opts.actorUserId && uuidRe.test(opts.actorUserId)) {
    const check = await client.query<{ user_id: string }>(
      `SELECT user_id FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND user_id = $2::uuid LIMIT 1`,
      [tenantUuid, opts.actorUserId],
    );
    actorUuid = check.rows[0]?.user_id ?? null;
  }
  if (!actorUuid) {
    const anyUser = await client.query<{ user_id: string }>(
      `SELECT user_id FROM public.iam_staff_user WHERE tenant_id = $1::uuid LIMIT 1`,
      [tenantUuid],
    );
    actorUuid = anyUser.rows[0]?.user_id ?? null;
  }
  if (!actorUuid) {
    actorUuid = toDeterministicUuid('system-fo-actor', tenantUuid);
    await client.query(
      `INSERT INTO public.iam_staff_user (
         user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier
       ) VALUES ($1::uuid, $2::uuid, 'system.fo', 'Front Office System', 'FRONT_DESK_AGENT', 1, 20)
       ON CONFLICT (tenant_id, username) DO NOTHING`,
      [actorUuid, tenantUuid],
    );
    const recheck = await client.query<{ user_id: string }>(
      `SELECT user_id FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND username = 'system.fo' LIMIT 1`,
      [tenantUuid],
    );
    actorUuid = recheck.rows[0]?.user_id ?? actorUuid;
  }

  const prevRes = await client.query<{ event_sha256: string; max_seq: string }>(
    `SELECT event_sha256, COALESCE(shard_seq_no, 0)::text AS max_seq
     FROM public.audit_trail_events
     WHERE tenant_id = $1::uuid AND shard_id = 0
     ORDER BY shard_seq_no DESC LIMIT 1`,
    [tenantUuid],
  );
  const prevHash = prevRes.rows[0]?.event_sha256 ?? '0'.repeat(64);
  const nextSeq = Number(prevRes.rows[0]?.max_seq ?? '0') + 1;
  const eventUuid = crypto.randomUUID();
  const payloadJson = JSON.stringify(opts.diffPayload);
  const eventSha = crypto
    .createHash('sha256')
    .update(`${prevHash}:${eventUuid}:${opts.actionType}:${opts.aggregateId}:${payloadJson}`)
    .digest('hex');

  await client.query(
    `INSERT INTO public.audit_trail_events (
       event_uuid, tenant_id, seller_vkn_id, origin_node, shard_id, shard_seq_no,
       business_date, actor_user_id, department_code, screen_code,
       action_type, aggregate_type, aggregate_id, public_diff_jsonb,
       reason_code, prev_event_sha256, event_sha256
     ) VALUES (
       $1::uuid, $2::uuid, $3::uuid, 'CORE_PMS', 0, $4::bigint,
       $5::date, $6::uuid, 'FO', 'PMS-02',
       $7, 'RESERVATION', $8::uuid, $9::jsonb,
       $10, $11, $12
     )`,
    [
      eventUuid, tenantUuid, sellerVknId, nextSeq,
      businessDate, actorUuid,
      opts.actionType.slice(0, 32), opts.aggregateId, payloadJson,
      opts.reasonCode ? opts.reasonCode.slice(0, 32) : null, prevHash, eventSha,
    ],
  );
  return eventUuid;
}

async function computeGridTotalForRangeTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  ratePlanId: string | null,
  categoryId: string | null,
  startDate: string,
  endDate: string,
  adultCount: number,
): Promise<number | null> {
  if (!categoryId) return null;
  const params: unknown[] = [tenantUuid, categoryId, startDate, endDate];
  let rpClause = '';
  if (ratePlanId) {
    params.push(ratePlanId);
    rpClause = `AND rate_plan_id = $5::uuid`;
  }
  const gridRes = await client.query<{
    single_rate: string;
    double_rate: string;
    extra_adult_rate: string;
  }>(
    `SELECT single_rate::text, double_rate::text, extra_adult_rate::text
     FROM public.rms_daily_rate_restriction_grid
     WHERE tenant_id = $1::uuid
       AND category_id = $2::uuid
       AND stay_date >= $3::date
       AND stay_date < $4::date
       ${rpClause}
     ORDER BY stay_date ASC`,
    params,
  );
  if (gridRes.rows.length === 0) return null;
  let total = 0;
  for (const row of gridRes.rows) {
    const single = Number(row.single_rate) || 0;
    const dbl = Number(row.double_rate) || 0;
    const extra = Number(row.extra_adult_rate) || 0;
    if (adultCount <= 1) total += single > 0 ? single : dbl;
    else if (adultCount === 2) total += dbl > 0 ? dbl : single;
    else total += (dbl > 0 ? dbl : single) + (adultCount - 2) * extra;
  }
  return Number(total.toFixed(2));
}

export class ReservationLifecycleRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listProfiles(tenantId: string, search?: string, limit = 100): Promise<GuestProfile360Row[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const params: unknown[] = [tenantUuid];
      let whereSearch = '';
      if (search && search.trim()) {
        params.push(`%${search.trim()}%`);
        whereSearch = `AND (
          p.first_name ILIKE $2 OR p.last_name ILIKE $2 OR
          COALESCE(p.tckn_or_passport, '') ILIKE $2 OR
          COALESCE(p.email_address, '') ILIKE $2 OR
          COALESCE(p.mobile_phone_e164, '') ILIKE $2
        )`;
      }
      params.push(Math.min(Math.max(1, limit), 300));
      const res = await client.query<GuestProfile360Row>(
        `SELECT p.profile_id,
                p.tenant_id,
                p.identity_doc_type,
                p.tckn_or_passport,
                TRIM(p.citizenship_country) AS citizenship_country,
                p.first_name,
                p.last_name,
                TO_CHAR(p.birth_date, 'YYYY-MM-DD') AS birth_date,
                p.gender,
                p.mobile_phone_e164,
                p.email_address,
                p.vip_loyalty_tier,
                p.blacklist_status,
                COUNT(r.reservation_id)::int AS stay_count
         FROM public.golden_profile p
         LEFT JOIN public.reservation_master r
           ON r.primary_profile_id = p.profile_id AND r.tenant_id = p.tenant_id
         WHERE p.tenant_id = $1::uuid ${whereSearch}
         GROUP BY p.profile_id
         ORDER BY p.first_name ASC, p.last_name ASC
         LIMIT $${params.length}`,
        params,
      );
      return res.rows;
    });
  }

  public async upsertProfile(
    tenantId: string,
    input: UpsertGuestProfileInput,
  ): Promise<GuestProfile360Row> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    if (!firstName || !lastName) {
      throw new Error('GUEST_FIRST_AND_LAST_NAME_REQUIRED');
    }
    const country = (input.citizenshipCountry || 'TR').trim().toUpperCase().slice(0, 2);
    const docType = country === 'TR' ? 'TCKK' : 'PASSPORT';
    const tckn = input.tcknOrPassport?.trim() || null;
    const fatherName = input.fatherName?.trim().slice(0, 100) || null;
    const motherName = input.motherName?.trim().slice(0, 100) || null;
    const phone = input.mobilePhoneE164?.trim().slice(0, 20) || null;
    const email = input.emailAddress?.trim() || null;
    const dob = input.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(input.birthDate.trim()) ? input.birthDate.trim() : null;
    const gender = normalizeKbsGender(input.gender) ?? null;
    const vip = (input.vipLoyaltyTier || 'CLASSIC').trim().toUpperCase().slice(0, 24);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await ensureTenantCampus(client, tenantUuid, tenantId);

      // Deduplicate by TCKN/Passport if provided
      let existingId: string | null = null;
      if (tckn) {
        const found = await client.query<{ profile_id: string }>(
          `SELECT profile_id FROM public.golden_profile
           WHERE tenant_id = $1::uuid AND tckn_or_passport = $2 LIMIT 1`,
          [tenantUuid, tckn],
        );
        existingId = found.rows[0]?.profile_id ?? null;
      }

      if (existingId) {
        const upd = await client.query<GuestProfile360Row>(
          `UPDATE public.golden_profile
           SET first_name = $3,
               last_name = $4,
               citizenship_country = $5,
               identity_doc_type = $6,
               mobile_phone_e164 = COALESCE($7, mobile_phone_e164),
               email_address = COALESCE($8, email_address),
               birth_date = COALESCE($9::date, birth_date),
               vip_loyalty_tier = $10,
               father_name = COALESCE($11, father_name),
               mother_name = COALESCE($12, mother_name),
               gender = COALESCE($13, gender)
           WHERE tenant_id = $1::uuid AND profile_id = $2::uuid
           RETURNING profile_id, tenant_id, identity_doc_type, tckn_or_passport,
                     TRIM(citizenship_country) AS citizenship_country,
                     first_name, last_name, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
                     gender, mobile_phone_e164, email_address, vip_loyalty_tier, blacklist_status,
                     0::int AS stay_count`,
          [tenantUuid, existingId, firstName, lastName, country, docType, phone, email, dob, vip, fatherName, motherName, gender],
        );
        return upd.rows[0]!;
      }

      const ins = await client.query<GuestProfile360Row>(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport,
           citizenship_country, first_name, last_name, father_name, mother_name, birth_date,
           gender, mobile_phone_e164, email_address, vip_loyalty_tier
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10::date, $11, $12, $13, $14
         )
         RETURNING profile_id, tenant_id, identity_doc_type, tckn_or_passport,
                   TRIM(citizenship_country) AS citizenship_country,
                   first_name, last_name, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
                   gender, mobile_phone_e164, email_address, vip_loyalty_tier, blacklist_status,
                   0::int AS stay_count`,
        [crypto.randomUUID(), tenantUuid, docType, tckn, country, firstName, lastName, fatherName, motherName, dob, gender, phone, email, vip],
      );
      return ins.rows[0]!;
    });
  }

  public async listReservations(tenantId: string, limit = 150): Promise<ReservationLifecycleRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<ReservationLifecycleRow>(
        `SELECT r.reservation_id,
                r.tenant_id,
                r.pnr_code,
                r.primary_profile_id,
                p.first_name AS guest_first_name,
                p.last_name AS guest_last_name,
                TRIM(p.citizenship_country) AS guest_citizenship,
                p.tckn_or_passport AS guest_tckn_or_passport,
                p.mobile_phone_e164 AS guest_phone,
                p.email_address AS guest_email,
                r.assigned_unit_id,
                u.unit_number,
                b.block_name,
                r.booked_category_id,
                c.category_code,
                r.rate_plan_id,
                rp.rate_plan_code,
                r.channel_source_code,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                r.reservation_status,
                r.adult_count,
                r.child_count,
                r.board_basis_code,
                r.agreed_total_try::text,
                r.payment_guarantee_method,
                r.special_requests,
                r.ota_booking_ref,
                r.cancellation_reason,
                r.created_at::text
         FROM public.reservation_master r
         INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
         LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
         LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
         LEFT JOIN public.unit_category c ON c.category_id = r.booked_category_id
         LEFT JOIN public.rms_rate_plan rp ON rp.rate_plan_id = r.rate_plan_id
         WHERE r.tenant_id = $1::uuid
         ORDER BY r.created_at DESC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 300)],
      );
      return res.rows;
    });
  }

  public async createReservation(
    tenantId: string,
    input: CreateLifecycleReservationInput,
  ): Promise<ReservationLifecycleRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    if (!input.arrivalDate || !input.departureDate || input.departureDate <= input.arrivalDate) {
      throw new Error('DEPARTURE_MUST_BE_AFTER_ARRIVAL');
    }
    const profile = await this.upsertProfile(tenantId, input.guest);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      // Resolve unitId from unitId or unitNumber
      let resolvedUnitId = input.unitId ?? null;
      let resolvedCategoryId = input.categoryId ?? null;
      if (!resolvedUnitId && input.unitNumber) {
        const uRes = await client.query<{ unit_id: string; category_id: string; hk_condition_status: string }>(
          `SELECT unit_id, category_id, hk_condition_status
           FROM public.physical_unit
           WHERE tenant_id = $1::uuid AND unit_number = $2
           LIMIT 1`,
          [tenantUuid, input.unitNumber.trim()],
        );
        if (uRes.rows[0]) {
          if (uRes.rows[0].hk_condition_status === 'OUT_OF_ORDER') {
            throw new Error(`UNIT_OUT_OF_ORDER: ${input.unitNumber}`);
          }
          resolvedUnitId = uRes.rows[0].unit_id;
          resolvedCategoryId = resolvedCategoryId ?? uRes.rows[0].category_id;
        }
      } else if (resolvedUnitId && !resolvedCategoryId) {
        const uRes = await client.query<{ category_id: string }>(
          `SELECT category_id FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid LIMIT 1`,
          [tenantUuid, resolvedUnitId],
        );
        resolvedCategoryId = uRes.rows[0]?.category_id ?? null;
      }

      const resId = crypto.randomUUID();
      const pnrCode = (input.pnrCode?.trim() || `PNR-${Date.now().toString(36).slice(-6).toUpperCase()}-${resId.slice(0, 3).toUpperCase()}`).slice(0, 16);

      // Check real PostgreSQL overlap on assigned_unit_id (excluding same PNR)
      if (resolvedUnitId) {
        const overlap = await client.query<{ pnr_code: string }>(
          `SELECT pnr_code FROM public.reservation_master
           WHERE tenant_id = $1::uuid
             AND assigned_unit_id = $2::uuid
             AND pnr_code <> $5
             AND reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'OPTION')
             AND departure_date > $3::date
             AND arrival_date < $4::date
           LIMIT 1`,
          [tenantUuid, resolvedUnitId, input.arrivalDate, input.departureDate, pnrCode],
        );
        if (overlap.rows[0]) {
          throw new Error(`UNIT_OVERLAP_CONFLICT: Overlaps with ${overlap.rows[0].pnr_code}`);
        }
      }

      const channel = (input.channelSourceCode || 'DIRECT_PMS').trim().toUpperCase().slice(0, 24);

      const adultCount = Math.max(1, Math.trunc(Number(input.adultCount ?? 2)));
      const childAges = Array.isArray(input.childAgesMonths) ? input.childAgesMonths.map((n) => Math.max(0, Math.trunc(Number(n) || 0))) : [];
      const boardBasis = (input.boardBasisCode || 'BB').trim().toUpperCase().slice(0, 8);

      // Sprint 04: Live CTA / CTD / MinLOS / MaxLOS / Stop-Sale, Derived Rate Plan & Child-Age Bracket Pricing
      let quotedTotalTry: string | null = null;
      let quotedBreakdown: readonly StayNightlyBreakdownItem[] | null = null;
      let overriddenViolations: readonly string[] = [];

      if (resolvedCategoryId && input.ratePlanId) {
        const hasExplicitTotal =
          input.agreedTotalTry !== undefined &&
          Number.isFinite(Number(input.agreedTotalTry)) &&
          Number(input.agreedTotalTry) > 0;
        const quote = await quoteAndValidateStayPricing(client, tenantUuid, {
          categoryId: resolvedCategoryId,
          ratePlanId: input.ratePlanId,
          arrivalDate: input.arrivalDate,
          departureDate: input.departureDate,
          adultCount,
          childAgesMonths: childAges,
          boardBasisCode: boardBasis,
          overrideRestrictions: Boolean(input.overrideRestrictions),
          allowUnconfiguredDates: hasExplicitTotal,
        });
        overriddenViolations = quote.overriddenViolations;
        if (quote.ok) {
          quotedTotalTry = quote.agreedTotalTry;
          quotedBreakdown = quote.agreedNightlyBreakdownJsonb;
        }
      }

      const explicitTotalNum = Number(input.agreedTotalTry);
      const agreedTotal =
        input.agreedTotalTry !== undefined && Number.isFinite(explicitTotalNum) && explicitTotalNum > 0
          ? explicitTotalNum.toFixed(2)
          : (quotedTotalTry ?? (Number.isFinite(explicitTotalNum) ? explicitTotalNum.toFixed(2) : '0.00'));
      const payMethod = (input.paymentGuaranteeMethod || 'PAY_AT_HOTEL').trim().toUpperCase().slice(0, 32);
      const specReq = input.specialRequests?.trim() || null;
      const otaRef = input.otaBookingRef?.trim().slice(0, 64) || null;
      const effectiveBreakdown =
        input.agreedNightlyBreakdown && input.agreedNightlyBreakdown.length > 0
          ? input.agreedNightlyBreakdown
          : quotedBreakdown;
      const nightlyJson = effectiveBreakdown ? JSON.stringify(effectiveBreakdown) : null;

      const insRes = await client.query<{ reservation_id: string }>(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, group_id,
           booked_category_id, assigned_unit_id, rate_plan_id,
           channel_source_code, agency_cari_id, arrival_date, departure_date, reservation_status,
           adult_count, child_count, child_ages_months, board_basis_code,
           agreed_total_try, agreed_nightly_breakdown_jsonb, payment_guarantee_method,
           special_requests, ota_booking_ref
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $20::uuid,
           $5::uuid, $6::uuid, $7::uuid,
           $8, $21::uuid, $9::date, $10::date, 'CONFIRMED',
           $11, $12, $13::smallint[], $14,
           $15, $16::jsonb, $17, $18, $19
         )
         ON CONFLICT (tenant_id, pnr_code) DO UPDATE SET
           primary_profile_id = EXCLUDED.primary_profile_id,
           group_id = COALESCE(EXCLUDED.group_id, public.reservation_master.group_id),
           booked_category_id = EXCLUDED.booked_category_id,
           assigned_unit_id = EXCLUDED.assigned_unit_id,
           rate_plan_id = EXCLUDED.rate_plan_id,
           agency_cari_id = COALESCE(EXCLUDED.agency_cari_id, public.reservation_master.agency_cari_id),
           arrival_date = EXCLUDED.arrival_date,
           departure_date = EXCLUDED.departure_date,
           adult_count = EXCLUDED.adult_count,
           child_count = EXCLUDED.child_count,
           child_ages_months = EXCLUDED.child_ages_months,
           board_basis_code = EXCLUDED.board_basis_code,
           agreed_total_try = EXCLUDED.agreed_total_try,
           agreed_nightly_breakdown_jsonb = EXCLUDED.agreed_nightly_breakdown_jsonb,
           payment_guarantee_method = EXCLUDED.payment_guarantee_method,
           special_requests = EXCLUDED.special_requests,
           ota_booking_ref = COALESCE(EXCLUDED.ota_booking_ref, public.reservation_master.ota_booking_ref)
         RETURNING reservation_id`,
        [
          resId,
          tenantUuid,
          pnrCode,
          profile.profile_id,
          resolvedCategoryId,
          resolvedUnitId,
          input.ratePlanId ?? null,
          channel,
          input.arrivalDate,
          input.departureDate,
          adultCount,
          childAges.length,
          childAges,
          boardBasis,
          agreedTotal,
          nightlyJson,
          payMethod,
          specReq,
          otaRef,
          input.groupId ?? null,
          input.agencyCariId ?? null,
        ],
      );
      const effectiveResId = insRes.rows[0]?.reservation_id ?? resId;

      if (input.overrideRestrictions && overriddenViolations.length > 0) {
        await recordLifecycleAuditEventTx(client, tenantUuid, {
          actorUserId: input.actorUserId,
          actionType: 'RESTRICTION_OVERRIDE',
          aggregateId: effectiveResId,
          reasonCode: input.overrideReason ?? 'SUPERVISOR_OVERRIDE',
          diffPayload: {
            pnrCode,
            ratePlanId: input.ratePlanId,
            categoryId: resolvedCategoryId,
            arrivalDate: input.arrivalDate,
            departureDate: input.departureDate,
            overriddenViolations,
          },
        });
      }

      if (resolvedUnitId) {
        await client.query(
          `UPDATE public.physical_unit
           SET fo_occupancy_status = 'RESERVED'
           WHERE tenant_id = $1::uuid AND unit_id = $2::uuid AND fo_occupancy_status = 'VACANT'`,
          [tenantUuid, resolvedUnitId],
        );
      }

      const full = await client.query<ReservationLifecycleRow>(
        `SELECT r.reservation_id, r.tenant_id, r.pnr_code, r.primary_profile_id,
                p.first_name AS guest_first_name, p.last_name AS guest_last_name,
                TRIM(p.citizenship_country) AS guest_citizenship,
                p.tckn_or_passport AS guest_tckn_or_passport,
                p.mobile_phone_e164 AS guest_phone, p.email_address AS guest_email,
                r.assigned_unit_id, u.unit_number, b.block_name,
                r.booked_category_id, c.category_code,
                r.rate_plan_id, rp.rate_plan_code,
                r.channel_source_code,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                r.reservation_status,
                r.adult_count,
                r.child_count,
                r.board_basis_code,
                r.agreed_total_try::text,
                r.agreed_nightly_breakdown_jsonb,
                r.payment_guarantee_method,
                r.special_requests,
                r.ota_booking_ref,
                r.cancellation_reason,
                r.created_at::text
         FROM public.reservation_master r
         INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
         LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
         LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
         LEFT JOIN public.unit_category c ON c.category_id = r.booked_category_id
         LEFT JOIN public.rms_rate_plan rp ON rp.rate_plan_id = r.rate_plan_id
         WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid`,
        [tenantUuid, effectiveResId],
      );
      return full.rows[0]!;
    });
  }

  public async modifyReservation(
    tenantId: string,
    reservationId: string,
    patch: {
      readonly arrivalDate?: string | undefined;
      readonly departureDate?: string | undefined;
      readonly assignedUnitId?: string | undefined;
      readonly recalculateRate?: boolean | undefined;
      readonly reason?: string | undefined;
    },
  ): Promise<ReservationLifecycleRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const curRes = await client.query<{
        arrival_date: string;
        departure_date: string;
        assigned_unit_id: string | null;
        booked_category_id: string | null;
        rate_plan_id: string | null;
        reservation_status: string;
        adult_count: number;
        agreed_total_try: string;
      }>(
        `SELECT TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                assigned_unit_id,
                booked_category_id,
                rate_plan_id,
                reservation_status,
                adult_count,
                COALESCE(agreed_total_try, 0)::numeric(18,2)::text AS agreed_total_try
         FROM public.reservation_master
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
         FOR UPDATE`,
        [tenantUuid, reservationId],
      );
      const cur = curRes.rows[0];
      if (!cur) throw new Error(`RESERVATION_NOT_FOUND: ${reservationId}`);

      if (['CHECKED_OUT', 'CANCELLED', 'NO_SHOW'].includes(cur.reservation_status)) {
        throw new Error(`RESERVATION_NOT_MODIFIABLE: Cannot modify reservation in status ${cur.reservation_status}`);
      }

      const nextArr = patch.arrivalDate?.trim() || cur.arrival_date;
      const nextDep = patch.departureDate?.trim() || cur.departure_date;
      const nextUnit = patch.assignedUnitId?.trim() || cur.assigned_unit_id;
      if (nextDep <= nextArr) throw new Error('DEPARTURE_MUST_BE_AFTER_ARRIVAL');

      let nextCategoryId = cur.booked_category_id;
      const unitChanged = Boolean(nextUnit && nextUnit !== cur.assigned_unit_id);

      if (unitChanged && nextUnit) {
        const uRes = await client.query<{
          unit_id: string;
          category_id: string;
          fo_occupancy_status: string;
          hk_condition_status: string;
        }>(
          `SELECT unit_id, category_id, fo_occupancy_status, hk_condition_status
           FROM public.physical_unit
           WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
           FOR UPDATE`,
          [tenantUuid, nextUnit],
        );
        const targetUnit = uRes.rows[0];
        if (!targetUnit) throw new Error(`UNIT_NOT_FOUND: ${nextUnit}`);
        if (targetUnit.hk_condition_status === 'OUT_OF_ORDER') {
          throw new Error(`UNIT_OUT_OF_ORDER: Target unit ${nextUnit} is OUT_OF_ORDER`);
        }
        nextCategoryId = targetUnit.category_id;
      }

      if (nextUnit) {
        const overlap = await client.query<{ pnr_code: string }>(
          `SELECT pnr_code FROM public.reservation_master
           WHERE tenant_id = $1::uuid
             AND assigned_unit_id = $2::uuid
             AND reservation_id <> $3::uuid
             AND reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'OPTION')
             AND departure_date > $4::date
             AND arrival_date < $5::date
           LIMIT 1`,
          [tenantUuid, nextUnit, reservationId, nextArr, nextDep],
        );
        if (overlap.rows[0]) {
          throw new Error(`UNIT_OVERLAP_CONFLICT: Overlaps with ${overlap.rows[0].pnr_code}`);
        }
      }

      // Recalculate agreed_total_try when dates or unit category change
      const datesChanged = nextArr !== cur.arrival_date || nextDep !== cur.departure_date;
      const categoryChanged = nextCategoryId !== cur.booked_category_id;
      let nextAgreedTotal = Number(cur.agreed_total_try) || 0;

      if (datesChanged || categoryChanged || patch.recalculateRate) {
        const gridTotal = await computeGridTotalForRangeTx(
          client,
          tenantUuid,
          cur.rate_plan_id,
          nextCategoryId,
          nextArr,
          nextDep,
          cur.adult_count || 2,
        );
        if (gridTotal !== null && gridTotal > 0) {
          nextAgreedTotal = gridTotal;
        } else if (datesChanged && nextAgreedTotal > 0) {
          const prevNights = Math.max(
            1,
            Math.round((Date.parse(cur.departure_date) - Date.parse(cur.arrival_date)) / 86400000),
          );
          const nextNights = Math.max(
            1,
            Math.round((Date.parse(nextDep) - Date.parse(nextArr)) / 86400000),
          );
          nextAgreedTotal = Number(((nextAgreedTotal / prevNights) * nextNights).toFixed(2));
        }
      }

      await client.query(
        `UPDATE public.reservation_master
         SET arrival_date = $3::date,
             departure_date = $4::date,
             assigned_unit_id = $5::uuid,
             booked_category_id = $6::uuid,
             agreed_total_try = $7::numeric(18,2)
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantUuid, reservationId, nextArr, nextDep, nextUnit, nextCategoryId, nextAgreedTotal.toFixed(2)],
      );

      // Properly transition vacated and target physical_unit states on room move
      if (unitChanged && nextUnit) {
        const businessDate = await getTenantBusinessDateTx(client, tenantUuid);
        if (cur.reservation_status === 'CHECKED_IN') {
          if (cur.assigned_unit_id) {
            await client.query(
              `UPDATE public.physical_unit
               SET fo_occupancy_status = 'VACANT', hk_condition_status = 'DIRTY'
               WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
              [tenantUuid, cur.assigned_unit_id],
            );
            await spawnHkTaskTx(
              client,
              tenantUuid,
              cur.assigned_unit_id,
              businessDate,
              'ROOM_MOVE_CLEAN',
              patch.reason || `Room move vacated by reservation ${reservationId}`,
            );
          }
          await client.query(
            `UPDATE public.physical_unit
             SET fo_occupancy_status = 'OCCUPIED'
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
            [tenantUuid, nextUnit],
          );
        } else {
          if (cur.assigned_unit_id) {
            await client.query(
              `UPDATE public.physical_unit
               SET fo_occupancy_status = 'VACANT'
               WHERE tenant_id = $1::uuid AND unit_id = $2::uuid AND fo_occupancy_status = 'RESERVED'`,
              [tenantUuid, cur.assigned_unit_id],
            );
          }
          await client.query(
            `UPDATE public.physical_unit
             SET fo_occupancy_status = 'RESERVED'
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid AND fo_occupancy_status = 'VACANT'`,
            [tenantUuid, nextUnit],
          );
        }
        await client.query(
          `UPDATE public.reservation_stay_occupant
           SET unit_id = $3::uuid, arrival_date = $4::date, departure_date = $5::date
           WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
             AND occupant_status NOT IN ('CHECKED_OUT', 'CANCELLED', 'VOIDED', 'NO_SHOW')`,
          [tenantUuid, reservationId, nextUnit, nextArr, nextDep],
        );
      } else if (datesChanged) {
        await client.query(
          `UPDATE public.reservation_stay_occupant
           SET arrival_date = $3::date, departure_date = $4::date
           WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
             AND occupant_status NOT IN ('CHECKED_OUT', 'CANCELLED', 'VOIDED', 'NO_SHOW')`,
          [tenantUuid, reservationId, nextArr, nextDep],
        );
      }

      const full = await client.query<ReservationLifecycleRow>(
        `SELECT r.reservation_id, r.tenant_id, r.pnr_code, r.primary_profile_id,
                p.first_name AS guest_first_name, p.last_name AS guest_last_name,
                TRIM(p.citizenship_country) AS guest_citizenship,
                p.tckn_or_passport AS guest_tckn_or_passport,
                p.mobile_phone_e164 AS guest_phone, p.email_address AS guest_email,
                r.assigned_unit_id, u.unit_number, b.block_name,
                r.booked_category_id, c.category_code,
                r.rate_plan_id, rp.rate_plan_code,
                r.channel_source_code,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                r.reservation_status,
                r.adult_count,
                r.child_count,
                r.board_basis_code,
                r.agreed_total_try::text,
                r.payment_guarantee_method,
                r.special_requests,
                r.ota_booking_ref,
                r.cancellation_reason,
                r.created_at::text
         FROM public.reservation_master r
         INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
         LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
         LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
         LEFT JOIN public.unit_category c ON c.category_id = r.booked_category_id
         LEFT JOIN public.rms_rate_plan rp ON rp.rate_plan_id = r.rate_plan_id
         WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      return full.rows[0]!;
    });
  }

  public async moveRoomAtomic(
    tenantId: string,
    reservationId: string,
    targetUnitId: string,
    opts?: MoveRoomAtomicOptions,
  ): Promise<MoveRoomAtomicResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const curRes = await client.query<{
        reservation_id: string;
        pnr_code: string;
        primary_profile_id: string;
        assigned_unit_id: string | null;
        booked_category_id: string | null;
        rate_plan_id: string | null;
        reservation_status: string;
        arrival_date: string;
        departure_date: string;
        adult_count: number;
        agreed_total_try: string;
      }>(
        `SELECT reservation_id, pnr_code, primary_profile_id, assigned_unit_id,
                booked_category_id, rate_plan_id, reservation_status,
                TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                adult_count,
                COALESCE(agreed_total_try, 0)::numeric(18,2)::text AS agreed_total_try
         FROM public.reservation_master
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
         FOR UPDATE`,
        [tenantUuid, reservationId],
      );
      const cur = curRes.rows[0];
      if (!cur) throw new Error(`RESERVATION_NOT_FOUND: ${reservationId}`);
      if (['CHECKED_OUT', 'CANCELLED', 'NO_SHOW'].includes(cur.reservation_status)) {
        throw new Error(`RESERVATION_NOT_MOVABLE: Cannot move room for reservation in status ${cur.reservation_status}`);
      }
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const targetRes = await client.query<{
        unit_id: string;
        unit_number: string;
        category_id: string;
        fo_occupancy_status: string;
        hk_condition_status: string;
      }>(
        uuidRe.test(targetUnitId)
          ? `SELECT unit_id, unit_number, category_id, fo_occupancy_status, hk_condition_status
             FROM public.physical_unit
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
             FOR UPDATE`
          : `SELECT unit_id, unit_number, category_id, fo_occupancy_status, hk_condition_status
             FROM public.physical_unit
             WHERE tenant_id = $1::uuid AND UPPER(unit_number) = UPPER($2)
             FOR UPDATE`,
        [tenantUuid, targetUnitId.trim()],
      );
      const targetUnit = targetRes.rows[0];
      if (!targetUnit) throw new Error(`TARGET_UNIT_NOT_FOUND: ${targetUnitId}`);
      const resolvedTargetUnitId = targetUnit.unit_id;
      if (cur.assigned_unit_id === resolvedTargetUnitId) {
        throw new Error(`SAME_UNIT_MOVE_NOT_ALLOWED: Reservation is already assigned to unit ${resolvedTargetUnitId}`);
      }
      if (targetUnit.hk_condition_status === 'OUT_OF_ORDER') {
        throw new Error(`UNIT_OUT_OF_ORDER: Target unit ${targetUnit.unit_number} is OUT_OF_ORDER`);
      }
      if (targetUnit.fo_occupancy_status !== 'VACANT') {
        throw new Error(
          `TARGET_UNIT_NOT_VACANT: Target unit ${targetUnit.unit_number} is ${targetUnit.fo_occupancy_status}`,
        );
      }
      if (targetUnit.hk_condition_status !== 'INSPECTED' && !opts?.overrideDirtyTarget) {
        throw new Error(
          `TARGET_UNIT_NOT_INSPECTED: Target unit ${targetUnit.unit_number} is ${targetUnit.hk_condition_status} (must be INSPECTED)`,
        );
      }

      const nextArrivalDate = opts?.arrivalDate?.trim() || cur.arrival_date;
      const nextDepartureDate = opts?.departureDate?.trim() || cur.departure_date;
      if (nextDepartureDate <= nextArrivalDate) {
        throw new Error('DEPARTURE_MUST_BE_AFTER_ARRIVAL');
      }

      const overlapCheck = await client.query<{ pnr_code: string }>(
        `SELECT pnr_code FROM public.reservation_master
         WHERE tenant_id = $1::uuid
           AND assigned_unit_id = $2::uuid
           AND reservation_id <> $3::uuid
           AND reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'OPTION')
           AND departure_date > $4::date
           AND arrival_date < $5::date
         LIMIT 1`,
        [tenantUuid, resolvedTargetUnitId, reservationId, nextArrivalDate, nextDepartureDate],
      );
      if (overlapCheck.rows[0]) {
        throw new Error(`UNIT_OVERLAP_CONFLICT: Overlaps with ${overlapCheck.rows[0].pnr_code}`);
      }

      const businessDate = await getTenantBusinessDateTx(client, tenantUuid);
      const splitDate = businessDate > nextArrivalDate && businessDate < nextDepartureDate
        ? businessDate
        : nextArrivalDate;

      // Release old unit -> VACANT + DIRTY (if occupied) + spawn ROOM_MOVE_CLEAN HK task
      let hkTaskId: string | null = null;
      if (cur.assigned_unit_id) {
        if (cur.reservation_status === 'CHECKED_IN') {
          await client.query(
            `UPDATE public.physical_unit
             SET fo_occupancy_status = 'VACANT', hk_condition_status = 'DIRTY'
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
            [tenantUuid, cur.assigned_unit_id],
          );
          hkTaskId = await spawnHkTaskTx(
            client,
            tenantUuid,
            cur.assigned_unit_id,
            businessDate,
            'ROOM_MOVE_CLEAN',
            opts?.reason || `Mid-stay room move from unit ${cur.assigned_unit_id} to ${targetUnit.unit_number} (${cur.pnr_code})`,
          );
        } else {
          await client.query(
            `UPDATE public.physical_unit
             SET fo_occupancy_status = 'VACANT'
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid AND fo_occupancy_status = 'RESERVED'`,
            [tenantUuid, cur.assigned_unit_id],
          );
        }
      }

      // Occupy/Reserve new unit
      const nextUnitFoStatus = cur.reservation_status === 'CHECKED_IN' ? 'OCCUPIED' : 'RESERVED';
      await client.query(
        `UPDATE public.physical_unit
         SET fo_occupancy_status = $3
         WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantUuid, resolvedTargetUnitId, nextUnitFoStatus],
      );

      // Compute upgrade / rate recalculation adjustment using @panoptesh/kernel Decimal/Money
      const diffNights = (startIso: string, endIso: string): number => {
        const ms = Date.parse(`${endIso}T00:00:00Z`) - Date.parse(`${startIso}T00:00:00Z`);
        return Math.max(1, Math.round(ms / 86_400_000));
      };
      const totalStayNights = diffNights(cur.arrival_date, cur.departure_date);
      const nextTotalNights = diffNights(nextArrivalDate, nextDepartureDate);
      const remainingNights = diffNights(splitDate, nextDepartureDate);
      const curAgreedMoney = Money.from(toDecimal(cur.agreed_total_try || '0'), 'TRY');
      const baseNightlyRateMoney = Money.from(
        Decimal.max(new Decimal(0), curAgreedMoney.amount.dividedBy(totalStayNights)),
        'TRY',
      );
      const datesChanged = nextArrivalDate !== cur.arrival_date || nextDepartureDate !== cur.departure_date;

      let adjustmentMoney = Money.zero('TRY');
      let remainingNewTotalDec: Decimal | null = null;
      if (opts?.upgradeFeeTry !== undefined && opts.upgradeFeeTry !== null && String(opts.upgradeFeeTry).trim() !== '') {
        const explicitDec = toDecimal(opts.upgradeFeeTry);
        if (explicitDec.gt(0)) {
          adjustmentMoney = Money.from(explicitDec, 'TRY');
        }
      } else if (opts?.recalculateRate && (targetUnit.category_id !== cur.booked_category_id || datesChanged)) {
        const remainingNewTotal = await computeGridTotalForRangeTx(
          client,
          tenantUuid,
          cur.rate_plan_id,
          targetUnit.category_id,
          splitDate,
          nextDepartureDate,
          cur.adult_count || 2,
        );
        const remainingOldTotal = await computeGridTotalForRangeTx(
          client,
          tenantUuid,
          cur.rate_plan_id,
          cur.booked_category_id,
          splitDate,
          cur.departure_date,
          cur.adult_count || 2,
        );
        if (remainingNewTotal !== null) {
          remainingNewTotalDec = toDecimal(remainingNewTotal);
        }
        if (remainingNewTotal !== null && remainingOldTotal !== null) {
          adjustmentMoney = Money.from(toDecimal(remainingNewTotal).minus(toDecimal(remainingOldTotal)), 'TRY');
        } else if (datesChanged && nextTotalNights !== totalStayNights) {
          const deltaNights = nextTotalNights - totalStayNights;
          adjustmentMoney = Money.from(baseNightlyRateMoney.amount.mul(deltaNights), 'TRY');
        }
      }

      const nextAgreedTotalMoney = Money.from(
        Decimal.max(new Decimal(0), curAgreedMoney.amount.plus(adjustmentMoney.amount)),
        'TRY',
      );
      const newNightlyRateMoney = remainingNewTotalDec !== null
        ? Money.from(Decimal.max(new Decimal(0), remainingNewTotalDec.dividedBy(remainingNights)), 'TRY')
        : Money.from(
            Decimal.max(
              new Decimal(0),
              baseNightlyRateMoney.amount.plus(adjustmentMoney.amount.dividedBy(remainingNights)),
            ),
            'TRY',
          );

      // Update reservation_master (DB GiST + Lock-Off trigger enforce non-overlap atomically)
      await client.query(
        `UPDATE public.reservation_master
         SET assigned_unit_id = $3::uuid,
             booked_category_id = $4::uuid,
             arrival_date = $5::date,
             departure_date = $6::date,
             agreed_total_try = $7::numeric(18,2)
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [
          tenantUuid,
          reservationId,
          resolvedTargetUnitId,
          targetUnit.category_id,
          nextArrivalDate,
          nextDepartureDate,
          nextAgreedTotalMoney.amount.toFixed(2),
        ],
      );

      // Update active stay occupants to new unit
      await client.query(
        `UPDATE public.reservation_stay_occupant
         SET unit_id = $3::uuid
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
           AND occupant_status NOT IN ('CHECKED_OUT', 'CANCELLED', 'VOIDED', 'NO_SHOW')`,
        [tenantUuid, reservationId, resolvedTargetUnitId],
      );

      // Record split-night stay segments with actual Decimal nightly_rate_try
      if (cur.assigned_unit_id && splitDate > nextArrivalDate) {
        await client.query(
          `INSERT INTO public.reservation_stay_segment (
             tenant_id, reservation_id, unit_id, category_id, segment_start, segment_end, nightly_rate_try, move_reason
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date, $7::numeric(18,2), $8)`,
          [
            tenantUuid, reservationId, cur.assigned_unit_id, cur.booked_category_id,
            nextArrivalDate, splitDate, baseNightlyRateMoney.amount.toFixed(2),
            opts?.reason || 'ROOM_MOVE_PRE_SEGMENT',
          ],
        );
      }
      await client.query(
        `INSERT INTO public.reservation_stay_segment (
           tenant_id, reservation_id, unit_id, category_id, segment_start, segment_end, nightly_rate_try, move_reason
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date, $7::numeric(18,2), $8)`,
        [
          tenantUuid, reservationId, resolvedTargetUnitId, targetUnit.category_id,
          splitDate, nextDepartureDate, newNightlyRateMoney.amount.toFixed(2),
          opts?.reason || 'ROOM_MOVE_TARGET_SEGMENT',
        ],
      );

      // Post upgrade / rate adjustment to W1 folio if positive
      if (adjustmentMoney.toKurus() > 0n) {
        const w1 = await ensureReservationWindow1Tx(client, tenantUuid, reservationId, cur.primary_profile_id);
        await postBalancedFolioChargeTx(client, tenantUuid, {
          folioWindowId: w1.folioWindowId,
          sellerVknId: w1.sellerVknId,
          unitId: resolvedTargetUnitId,
          businessDate,
          trxCode: 'ROOM_MOVE_UPGRADE',
          grossAmountTry: Number(adjustmentMoney.amount.toFixed(2)),
          applyAccommodationTax: true,
          referenceNo: cur.pnr_code,
        });
      }

      // Log ROOM_MOVE audit event
      const auditEventId = await recordLifecycleAuditEventTx(client, tenantUuid, {
        actorUserId: opts?.actorUserId,
        actionType: 'ROOM_MOVE',
        aggregateId: reservationId,
        reasonCode: opts?.reason ? opts.reason.slice(0, 32) : 'ROOM_MOVE',
        diffPayload: {
          pnrCode: cur.pnr_code,
          previousUnitId: cur.assigned_unit_id,
          targetUnitId: resolvedTargetUnitId,
          targetUnitNumber: targetUnit.unit_number,
          hkTaskId,
          rateAdjustmentTry: adjustmentMoney.amount.toFixed(2),
          newNightlyRateTry: newNightlyRateMoney.amount.toFixed(2),
        },
      });

      const full = await client.query<ReservationLifecycleRow>(
        `SELECT r.reservation_id, r.tenant_id, r.pnr_code, r.primary_profile_id,
                p.first_name AS guest_first_name, p.last_name AS guest_last_name,
                TRIM(p.citizenship_country) AS guest_citizenship,
                p.tckn_or_passport AS guest_tckn_or_passport,
                p.mobile_phone_e164 AS guest_phone, p.email_address AS guest_email,
                r.assigned_unit_id, u.unit_number, b.block_name,
                r.booked_category_id, c.category_code,
                r.rate_plan_id, rp.rate_plan_code,
                r.channel_source_code,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                r.reservation_status,
                r.adult_count,
                r.child_count,
                r.board_basis_code,
                r.agreed_total_try::text,
                r.payment_guarantee_method,
                r.special_requests,
                r.ota_booking_ref,
                r.cancellation_reason,
                r.created_at::text
         FROM public.reservation_master r
         INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
         LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
         LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
         LEFT JOIN public.unit_category c ON c.category_id = r.booked_category_id
         LEFT JOIN public.rms_rate_plan rp ON rp.rate_plan_id = r.rate_plan_id
         WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );

      return {
        reservation: full.rows[0]!,
        previousUnitId: cur.assigned_unit_id,
        targetUnitId: resolvedTargetUnitId,
        hkTaskId,
        rateAdjustmentTry: adjustmentMoney.amount.toFixed(2),
        auditEventId,
      };
    });
  }

  public async transitionReservationStatus(
    tenantId: string,
    reservationId: string,
    nextStatus: 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED' | 'NO_SHOW' | 'CONFIRMED',
    opts?: {
      readonly tcknOrPassport?: string | undefined;
      readonly citizenshipCountry?: string | undefined;
      readonly birthDate?: string | undefined;
      readonly gender?: string | undefined;
      readonly fatherName?: string | undefined;
      readonly motherName?: string | undefined;
      readonly overrideDirtyCheckIn?: boolean | undefined;
      readonly actorUserId?: string | undefined;
      readonly kbsJurisdiction?: 'EGM_POLIS' | 'JANDARMA' | undefined;
      readonly earlyCheckInFeeTry?: number | undefined;
      readonly lateCheckOutFeeTry?: number | undefined;
      readonly allowOpenBalance?: boolean | undefined;
      readonly allowCityLedgerTransfer?: boolean | undefined;
      readonly targetCariId?: string | undefined;
      readonly cancellationReason?: string | undefined;
      readonly cancellationPenaltyTry?: number | undefined;
    },
  ): Promise<ReservationLifecycleRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const curRes = await client.query<{
        pnr_code: string;
        primary_profile_id: string;
        assigned_unit_id: string | null;
        reservation_status: string;
        arrival_date: string;
        departure_date: string;
        first_name: string;
        last_name: string;
        citizenship_country: string;
        tckn_or_passport: string | null;
        birth_date: string | null;
        gender: string | null;
        identity_doc_type: string;
        father_name: string | null;
        mother_name: string | null;
      }>(
        `SELECT r.pnr_code,
                r.primary_profile_id,
                r.assigned_unit_id,
                r.reservation_status,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                p.first_name,
                p.last_name,
                TRIM(p.citizenship_country) AS citizenship_country,
                p.tckn_or_passport,
                TO_CHAR(p.birth_date, 'YYYY-MM-DD') AS birth_date,
                p.gender,
                p.identity_doc_type,
                p.father_name,
                p.mother_name
         FROM public.reservation_master r
         INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
         WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid
         FOR UPDATE OF r`,
        [tenantUuid, reservationId],
      );
      const cur = curRes.rows[0];
      if (!cur) throw new Error(`RESERVATION_NOT_FOUND: ${reservationId}`);

      const businessDate = await getTenantBusinessDateTx(client, tenantUuid);
      const sellerVknId = await ensureDefaultVknIdTx(client, tenantUuid);

      const campusRes = await client.query<{ campus_code: string }>(
        `SELECT campus_code FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid LIMIT 1`,
        [tenantUuid],
      );
      const campusFacilityFallback = campusRes.rows[0]?.campus_code?.trim() || '';

      if (nextStatus === 'CHECKED_IN') {
        if (!cur.assigned_unit_id) {
          throw new Error('UNIT_ASSIGNMENT_REQUIRED_FOR_CHECKIN: Reservation must have an assigned physical unit.');
        }

        // 1. Verify assigned physical_unit HK readiness & OOO gate
        const unitRes = await client.query<{
          unit_number: string;
          fo_occupancy_status: string;
          hk_condition_status: string;
          kbs_tesis_kodu: string | null;
          kbs_authority_type: string | null;
        }>(
          `SELECT u.unit_number, u.fo_occupancy_status, u.hk_condition_status,
                  b.kbs_tesis_kodu, b.kbs_authority_type
           FROM public.physical_unit u
           LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
           WHERE u.tenant_id = $1::uuid AND u.unit_id = $2::uuid
           FOR UPDATE OF u`,
          [tenantUuid, cur.assigned_unit_id],
        );
        const unit = unitRes.rows[0];
        if (!unit) throw new Error(`UNIT_NOT_FOUND: ${cur.assigned_unit_id}`);
        if (unit.hk_condition_status === 'OUT_OF_ORDER') {
          throw new Error(`UNIT_OUT_OF_ORDER: Unit ${unit.unit_number} is OUT_OF_ORDER and cannot be checked in.`);
        }
        if (unit.hk_condition_status !== 'INSPECTED' && !opts?.overrideDirtyCheckIn) {
          throw new Error(
            `ROOM_NOT_INSPECTED_FOR_CHECKIN: Unit ${unit.unit_number} is ${unit.hk_condition_status} (must be INSPECTED or supervisor overrideDirtyCheckIn=true).`,
          );
        }

        // 2. Update profile with any supplied KBS 1774 fields & validate completeness via KbsNotificationPayloadSchema
        const effectiveId = opts?.tcknOrPassport?.trim() || cur.tckn_or_passport?.trim() || '';
        const effectiveCountry = (opts?.citizenshipCountry?.trim().toUpperCase().slice(0, 2) || cur.citizenship_country || '').trim();
        const effectiveBirthDate =
          (opts?.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.birthDate.trim()) ? opts.birthDate.trim() : null) ||
          cur.birth_date;
        const effectiveGender = normalizeKbsGender(opts?.gender) ?? normalizeKbsGender(cur.gender);
        const effectiveFather = opts?.fatherName?.trim() || cur.father_name || null;
        const effectiveMother = opts?.motherName?.trim() || cur.mother_name || null;

        if (opts?.tcknOrPassport || opts?.citizenshipCountry || opts?.birthDate || opts?.fatherName || opts?.motherName || opts?.gender) {
          await client.query(
            `UPDATE public.golden_profile
             SET tckn_or_passport = COALESCE($3, tckn_or_passport),
                 citizenship_country = COALESCE($4, citizenship_country),
                 birth_date = COALESCE($5::date, birth_date),
                 father_name = COALESCE($6, father_name),
                 mother_name = COALESCE($7, mother_name),
                 gender = COALESCE($8, gender)
             WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
            [
              tenantUuid,
              cur.primary_profile_id,
              opts?.tcknOrPassport?.trim() || null,
              opts?.citizenshipCountry?.trim().toUpperCase().slice(0, 2) || null,
              effectiveBirthDate,
              effectiveFather,
              effectiveMother,
              effectiveGender,
            ],
          );
        }

        const effectiveNationalityIso3 = normalizeIsoCountryToIso3(effectiveCountry);
        const effectiveFacilityCode = unit.kbs_tesis_kodu?.trim() || campusFacilityFallback;
        const effectiveDocType =
          effectiveNationalityIso3 === 'TUR' && /^[1-9]\d{10}$/.test(effectiveId)
            ? 'TC_KIMLIK_KARTI'
            : 'YABANCI_PASAPORT';
        const inferredJurisdiction =
          opts?.kbsJurisdiction ??
          (String(unit.kbs_authority_type ?? '').toUpperCase().includes('JANDARMA') ? 'JANDARMA' : 'EGM_POLIS');

        const missingKbsFields: string[] = [];
        if (!cur.first_name?.trim()) missingKbsFields.push('first_name');
        if (!cur.last_name?.trim()) missingKbsFields.push('last_name');
        if (!effectiveNationalityIso3) missingKbsFields.push('citizenship_country');
        if (!effectiveId) missingKbsFields.push('tckn_or_passport');
        if (!effectiveBirthDate) missingKbsFields.push('birth_date');
        if (!effectiveGender) missingKbsFields.push('gender');
        if (!effectiveFacilityCode) missingKbsFields.push('facility_code');
        if (missingKbsFields.length > 0) {
          throw new KbsIncompleteIdentityError([
            `KBS_1774_REQUIRED_FIELDS_MISSING: Missing mandatory KBS 1774 fields: ${missingKbsFields.join(', ')}`,
          ]);
        }

        const kbsGirisCheck = KbsNotificationPayloadSchema.safeParse({
          eventType: 'GIRIS',
          identityNumber: effectiveId,
          documentType: effectiveDocType,
          firstName: cur.first_name.trim(),
          lastName: cur.last_name.trim(),
          birthDate: effectiveBirthDate,
          nationalityIso3: effectiveNationalityIso3,
          gender: effectiveGender,
          roomNumber: unit.unit_number,
          eventTimestampIso: new Date().toISOString(),
          facilityCode: effectiveFacilityCode,
          jurisdiction: inferredJurisdiction,
          reservationId,
          pnrCode: cur.pnr_code,
          ...(effectiveFather ? { fatherName: effectiveFather } : {}),
          ...(effectiveMother ? { motherName: effectiveMother } : {}),
          arrivalDate: cur.arrival_date,
          departureDate: cur.departure_date,
          businessDate,
        });
        if (!kbsGirisCheck.success) {
          throw new KbsIncompleteIdentityError([
            'KBS_1774_REQUIRED_FIELDS_MISSING',
            ...kbsGirisCheck.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
          ]);
        }

        // 3. Ensure W1 folio & primary occupant row exist
        const w1 = await ensureReservationWindow1Tx(client, tenantUuid, reservationId, cur.primary_profile_id);
        await client.query(
          `INSERT INTO public.reservation_stay_occupant (
             stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
             reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
             completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status, business_date
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date,
             $7::uuid, $8::uuid, $5::date, $6::date,
             360, $9::uuid, 'QUEUED', 'IN_HOUSE', $10::date
           )
           ON CONFLICT (tenant_id, reservation_id, profile_id) DO UPDATE SET
             unit_id = EXCLUDED.unit_id,
             occupant_status = 'IN_HOUSE',
             kbs_arrival_status = 'QUEUED'`,
          [
            crypto.randomUUID(), tenantUuid, sellerVknId, cur.assigned_unit_id,
            cur.arrival_date, cur.departure_date,
            reservationId, cur.primary_profile_id, w1.folioWindowId, businessDate,
          ],
        );

        // 4. Enqueue canonical KbsNotificationPayloadSchema row in public.integration_transactional_outbox
        const kbsTarget = inferredJurisdiction === 'JANDARMA' ? 'KBS_JANDARMA' : 'KBS_EGM';
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::jsonb, 'PENDING'
           )
           ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
          [
            crypto.randomUUID(),
            tenantUuid,
            sellerVknId,
            kbsTarget,
            `KBS-GIRIS-${reservationId}`,
            JSON.stringify({
              ...kbsGirisCheck.data,
              unitId: cur.assigned_unit_id,
              unitNumber: unit.unit_number,
              occupant: {
                profileId: cur.primary_profile_id,
                firstName: cur.first_name,
                lastName: cur.last_name,
                citizenshipCountry: effectiveCountry,
                tcknOrPassport: effectiveId,
                birthDate: effectiveBirthDate,
                gender: effectiveGender,
                fatherName: effectiveFather,
                motherName: effectiveMother,
              },
            }),
          ],
        );

        // 5. Audit dirty override if used
        if (unit.hk_condition_status !== 'INSPECTED' && opts?.overrideDirtyCheckIn) {
          await recordLifecycleAuditEventTx(client, tenantUuid, {
            actorUserId: opts.actorUserId,
            actionType: 'DIRTY_CHECKIN_OVERRIDE',
            aggregateId: reservationId,
            reasonCode: 'SUPERVISOR_DIRTY_OVERRIDE',
            diffPayload: {
              pnrCode: cur.pnr_code,
              unitId: cur.assigned_unit_id,
              unitNumber: unit.unit_number,
              hkConditionAtCheckIn: unit.hk_condition_status,
            },
          });
        }

        // 6. Optional early check-in fee posting
        if (opts?.earlyCheckInFeeTry && Number(opts.earlyCheckInFeeTry) > 0) {
          await postBalancedFolioChargeTx(client, tenantUuid, {
            folioWindowId: w1.folioWindowId,
            sellerVknId: w1.sellerVknId,
            unitId: cur.assigned_unit_id,
            businessDate,
            trxCode: 'EARLY_CHECKIN_FEE',
            grossAmountTry: Number(opts.earlyCheckInFeeTry),
            applyAccommodationTax: true,
            referenceNo: cur.pnr_code,
          });
        }
      }

      if (nextStatus === 'CHECKED_OUT') {
        // Optional late checkout fee posted prior to balance gate
        if (opts?.lateCheckOutFeeTry && Number(opts.lateCheckOutFeeTry) > 0) {
          const w1 = await ensureReservationWindow1Tx(client, tenantUuid, reservationId, cur.primary_profile_id);
          await postBalancedFolioChargeTx(client, tenantUuid, {
            folioWindowId: w1.folioWindowId,
            sellerVknId: w1.sellerVknId,
            unitId: cur.assigned_unit_id,
            businessDate,
            trxCode: 'LATE_CHECKOUT_FEE',
            grossAmountTry: Number(opts.lateCheckOutFeeTry),
            applyAccommodationTax: true,
            referenceNo: cur.pnr_code,
          });
        }

        const balRes = await client.query<{ balance_try: string }>(
          `SELECT COALESCE(SUM(
                    CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                         THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                         ELSE 0 END
                  ), 0)::numeric(18,2)::text AS balance_try
           FROM public.folio_window fw
           LEFT JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
           WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid`,
          [tenantUuid, reservationId],
        );
        const openBal = Number(balRes.rows[0]?.balance_try ?? '0');

        if (openBal > 0.005) {
          if (opts?.allowCityLedgerTransfer && opts?.targetCariId) {
            const w1 = await ensureReservationWindow1Tx(client, tenantUuid, reservationId, cur.primary_profile_id);
            await postCityLedgerTransferTx(client, tenantUuid, {
              folioWindowId: w1.folioWindowId,
              sellerVknId: w1.sellerVknId,
              unitId: cur.assigned_unit_id,
              businessDate,
              amountTry: openBal,
              targetCariId: opts.targetCariId,
            });
          } else if (!opts?.allowOpenBalance) {
            throw new Error(`FOLIO_BALANCE_OPEN: Unsettled balance of ${openBal.toFixed(2)} TRY must be paid before checkout.`);
          }
        }
      }

      if (nextStatus === 'CANCELLED' || nextStatus === 'NO_SHOW') {
        const reason = opts?.cancellationReason?.trim() || null;
        const penalty = Number.isFinite(Number(opts?.cancellationPenaltyTry)) ? Number(opts?.cancellationPenaltyTry).toFixed(2) : '0.00';
        await client.query(
          `UPDATE public.reservation_master
           SET reservation_status = $3,
               cancellation_reason = COALESCE($4, cancellation_reason),
               cancellation_penalty_try = $5,
               cancelled_at = NOW()
           WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
          [tenantUuid, reservationId, nextStatus, reason, penalty],
        );
      } else if (nextStatus === 'CONFIRMED') {
        // Reinstatement from CANCELLED / NO_SHOW (DB GiST + Lock-Off trigger verify availability)
        await client.query(
          `UPDATE public.reservation_master
           SET reservation_status = 'CONFIRMED',
               cancelled_at = NULL,
               cancellation_reason = NULL
           WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
          [tenantUuid, reservationId],
        );
      } else {
        await client.query(
          `UPDATE public.reservation_master
           SET reservation_status = $3
           WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
          [tenantUuid, reservationId, nextStatus],
        );
      }

      if (cur.assigned_unit_id) {
        if (nextStatus === 'CHECKED_IN') {
          await client.query(
            `UPDATE public.physical_unit SET fo_occupancy_status = 'OCCUPIED'
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
            [tenantUuid, cur.assigned_unit_id],
          );
        } else if (nextStatus === 'CHECKED_OUT') {
          await client.query(
            `UPDATE public.physical_unit
             SET fo_occupancy_status = 'VACANT', hk_condition_status = 'DIRTY'
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
            [tenantUuid, cur.assigned_unit_id],
          );
          await spawnHkTaskTx(
            client,
            tenantUuid,
            cur.assigned_unit_id,
            businessDate,
            'DEPARTURE_CLEAN',
            `Departure clean after checkout of ${cur.pnr_code}`,
          );
        } else if (nextStatus === 'CANCELLED' || nextStatus === 'NO_SHOW') {
          await client.query(
            `UPDATE public.physical_unit SET fo_occupancy_status = 'VACANT'
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid AND fo_occupancy_status IN ('RESERVED', 'OCCUPIED')`,
            [tenantUuid, cur.assigned_unit_id],
          );
        } else if (nextStatus === 'CONFIRMED') {
          await client.query(
            `UPDATE public.physical_unit SET fo_occupancy_status = 'RESERVED'
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid AND fo_occupancy_status = 'VACANT'`,
            [tenantUuid, cur.assigned_unit_id],
          );
        }
      }

      if (nextStatus === 'CHECKED_OUT') {
        // Mark stay occupants CHECKED_OUT, revoke all active credential_media_pass keys, enqueue KBS_CIKIS
        await client.query(
          `UPDATE public.reservation_stay_occupant
           SET occupant_status = 'CHECKED_OUT',
               kbs_departure_status = 'QUEUED'
           WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
             AND occupant_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW')`,
          [tenantUuid, reservationId],
        );

        await client.query(
          `UPDATE public.credential_media_pass
           SET scope_1_door_status = 'REVOKED',
               revoked_at = NOW()
           WHERE tenant_id = $1::uuid
             AND stay_id IN (
               SELECT stay_id FROM public.reservation_stay_occupant
               WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
             )
             AND scope_1_door_status = 'ACTIVE'`,
          [tenantUuid, reservationId],
        );

        const coUnitRes = cur.assigned_unit_id
          ? await client.query<{
              unit_number: string;
              kbs_tesis_kodu: string | null;
              kbs_authority_type: string | null;
            }>(
              `SELECT u.unit_number, b.kbs_tesis_kodu, b.kbs_authority_type
               FROM public.physical_unit u
               LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
               WHERE u.tenant_id = $1::uuid AND u.unit_id = $2::uuid
               LIMIT 1`,
              [tenantUuid, cur.assigned_unit_id],
            )
          : { rows: [] };
        const coUnit = coUnitRes.rows[0];
        const coFacilityCode = coUnit?.kbs_tesis_kodu?.trim() || campusFacilityFallback;
        const coIdentity = (opts?.tcknOrPassport?.trim() || cur.tckn_or_passport?.trim() || '').trim();
        const coCountry = (opts?.citizenshipCountry?.trim() || cur.citizenship_country || '').trim();
        const coNatIso3 = normalizeIsoCountryToIso3(coCountry);
        const coGender = normalizeKbsGender(opts?.gender) ?? normalizeKbsGender(cur.gender);
        const coBirthDate =
          (opts?.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.birthDate.trim()) ? opts.birthDate.trim() : null) ||
          cur.birth_date;
        const coDocType =
          coNatIso3 === 'TUR' && /^[1-9]\d{10}$/.test(coIdentity)
            ? 'TC_KIMLIK_KARTI'
            : 'YABANCI_PASAPORT';
        const coJurisdiction =
          opts?.kbsJurisdiction ??
          (String(coUnit?.kbs_authority_type ?? '').toUpperCase().includes('JANDARMA')
            ? 'JANDARMA'
            : 'EGM_POLIS');

        const kbsCikisCheck = KbsNotificationPayloadSchema.safeParse({
          eventType: 'CIKIS',
          identityNumber: coIdentity,
          documentType: coDocType,
          firstName: cur.first_name.trim(),
          lastName: cur.last_name.trim(),
          birthDate: coBirthDate ?? '',
          nationalityIso3: coNatIso3 ?? '',
          gender: coGender ?? '',
          roomNumber: coUnit?.unit_number?.trim() || '',
          eventTimestampIso: new Date().toISOString(),
          facilityCode: coFacilityCode,
          jurisdiction: coJurisdiction,
          reservationId,
          pnrCode: cur.pnr_code,
          arrivalDate: cur.arrival_date,
          departureDate: cur.departure_date,
          businessDate,
        });
        if (!kbsCikisCheck.success) {
          throw new KbsIncompleteIdentityError([
            'KBS_1774_REQUIRED_FIELDS_MISSING',
            ...kbsCikisCheck.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
          ]);
        }

        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, 'KBS_CIKIS', $4, $5::jsonb, 'PENDING'
           )
           ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
          [
            crypto.randomUUID(),
            tenantUuid,
            sellerVknId,
            `KBS-CIKIS-${reservationId}`,
            JSON.stringify({
              ...kbsCikisCheck.data,
              unitId: cur.assigned_unit_id,
              unitNumber: kbsCikisCheck.data.roomNumber,
              checkedOutAt: kbsCikisCheck.data.eventTimestampIso,
            }),
          ],
        );
      }

      const full = await client.query<ReservationLifecycleRow>(
        `SELECT r.reservation_id, r.tenant_id, r.pnr_code, r.primary_profile_id,
                p.first_name AS guest_first_name, p.last_name AS guest_last_name,
                TRIM(p.citizenship_country) AS guest_citizenship,
                p.tckn_or_passport AS guest_tckn_or_passport,
                p.mobile_phone_e164 AS guest_phone, p.email_address AS guest_email,
                r.assigned_unit_id, u.unit_number, b.block_name,
                r.booked_category_id, c.category_code,
                r.rate_plan_id, rp.rate_plan_code,
                r.channel_source_code,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                r.reservation_status,
                r.adult_count,
                r.child_count,
                r.board_basis_code,
                r.agreed_total_try::text,
                r.payment_guarantee_method,
                r.special_requests,
                r.ota_booking_ref,
                r.cancellation_reason,
                r.created_at::text
         FROM public.reservation_master r
         INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
         LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
         LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
         LEFT JOIN public.unit_category c ON c.category_id = r.booked_category_id
         LEFT JOIN public.rms_rate_plan rp ON rp.rate_plan_id = r.rate_plan_id
         WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      return full.rows[0]!;
    });
  }

  public async revokeAndReissueKeycard(
    tenantId: string,
    reservationId: string,
    opts?: {
      readonly mediaType?: string | undefined;
      readonly mifareUidHex?: string | undefined;
      readonly actorUserId?: string | undefined;
    },
  ): Promise<{
    readonly revokedCount: number;
    readonly newCredentialId: string;
    readonly kaleKeySeqCounter: number;
    readonly mifareUidHex: string;
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const resRow = await client.query<{
        primary_profile_id: string;
        board_basis_code: string;
        reservation_status: string;
        pnr_code: string;
      }>(
        `SELECT primary_profile_id, board_basis_code, reservation_status, pnr_code
         FROM public.reservation_master
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      const r = resRow.rows[0];
      if (!r) throw new Error(`RESERVATION_NOT_FOUND: ${reservationId}`);
      if (r.reservation_status !== 'CHECKED_IN') {
        throw new Error(`KEYCARD_REISSUE_REQUIRES_CHECKED_IN: Reservation is ${r.reservation_status}`);
      }

      const occRes = await client.query<{ stay_id: string; target_folio_window_id: string }>(
        `SELECT stay_id, target_folio_window_id
         FROM public.reservation_stay_occupant
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
         ORDER BY created_at ASC LIMIT 1`,
        [tenantUuid, reservationId],
      );
      const occ = occRes.rows[0];
      if (!occ) throw new Error(`OCCUPANT_STAY_NOT_FOUND: ${reservationId}`);

      const seqRes = await client.query<{ max_seq: number }>(
        `SELECT COALESCE(MAX(kale_key_seq_counter), 0)::int AS max_seq
         FROM public.credential_media_pass
         WHERE tenant_id = $1::uuid AND stay_id = $2::uuid`,
        [tenantUuid, occ.stay_id],
      );
      const nextSeq = (seqRes.rows[0]?.max_seq ?? 0) + 1;

      const revRes = await client.query<{ credential_id: string }>(
        `UPDATE public.credential_media_pass
         SET scope_1_door_status = 'REVOKED', revoked_at = NOW()
         WHERE tenant_id = $1::uuid AND stay_id = $2::uuid AND scope_1_door_status = 'ACTIVE'
         RETURNING credential_id`,
        [tenantUuid, occ.stay_id],
      );

      const newCredentialId = crypto.randomUUID();
      const uidHex = (opts?.mifareUidHex?.trim() || `04${crypto.randomBytes(6).toString('hex').toUpperCase()}`).slice(0, 32);
      const mediaType = (opts?.mediaType?.trim() || 'MIFARE_DESFIRE_EV3').slice(0, 24);

      await client.query(
        `INSERT INTO public.credential_media_pass (
           credential_id, tenant_id, stay_id, holder_profile_id, target_folio_window_id,
           media_type, mifare_uid_hex, kale_key_seq_counter, scope_1_door_status,
           scope_2_wallet_mode, scope_4_board_code
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6, $7, $8, 'ACTIVE', 'POST_TO_FOLIO', $9
         )`,
        [
          newCredentialId, tenantUuid, occ.stay_id, r.primary_profile_id, occ.target_folio_window_id,
          mediaType, uidHex, nextSeq, (r.board_basis_code || 'BB').slice(0, 16),
        ],
      );

      await recordLifecycleAuditEventTx(client, tenantUuid, {
        actorUserId: opts?.actorUserId,
        actionType: 'KEYCARD_REISSUE',
        aggregateId: reservationId,
        reasonCode: 'LOST_KEY_REVOKED',
        diffPayload: {
          pnrCode: r.pnr_code,
          revokedCount: revRes.rows.length,
          newCredentialId,
          kaleKeySeqCounter: nextSeq,
          mifareUidHex: uidHex,
        },
      });

      return {
        revokedCount: revRes.rows.length,
        newCredentialId,
        kaleKeySeqCounter: nextSeq,
        mifareUidHex: uidHex,
      };
    });
  }

  public async processNoShowBatch(
    tenantId: string,
    businessDateOverride?: string,
  ): Promise<NoShowBatchResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = businessDateOverride?.trim() || (await getTenantBusinessDateTx(client, tenantUuid));

      const dueRes = await client.query<{
        reservation_id: string;
        pnr_code: string;
        primary_profile_id: string;
        assigned_unit_id: string | null;
        arrival_date: string;
        departure_date: string;
        agreed_total_try: string;
        late_cancel_penalty_type: string | null;
        late_cancel_penalty_val: string | null;
      }>(
        `SELECT r.reservation_id, r.pnr_code, r.primary_profile_id, r.assigned_unit_id,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                COALESCE(r.agreed_total_try, 0)::numeric(18,2)::text AS agreed_total_try,
                pol.late_cancel_penalty_type,
                pol.late_cancel_penalty_val::text AS late_cancel_penalty_val
         FROM public.reservation_master r
         LEFT JOIN public.rms_rate_plan rp
           ON rp.rate_plan_id = r.rate_plan_id AND rp.tenant_id = r.tenant_id
         LEFT JOIN public.cancellation_deposit_policy pol
           ON pol.policy_id = rp.cancel_policy_id AND pol.tenant_id = r.tenant_id
         WHERE r.tenant_id = $1::uuid
           AND r.reservation_status = 'CONFIRMED'
           AND r.arrival_date <= $2::date
         FOR UPDATE OF r`,
        [tenantUuid, businessDate],
      );

      let totalPenalty = 0;
      const processedIds: string[] = [];

      for (const row of dueRes.rows) {
        let penalty = 0;
        if (row.late_cancel_penalty_type) {
          const agreedTotal = Number(row.agreed_total_try) || 0;
          const nights = Math.max(
            1,
            Math.round((Date.parse(row.departure_date) - Date.parse(row.arrival_date)) / 86400000),
          );
          const pType = row.late_cancel_penalty_type.toUpperCase();
          const pVal = Number(row.late_cancel_penalty_val) || 0;
          if (pType.includes('PERCENT')) {
            penalty = (agreedTotal * pVal) / 100;
          } else if (pType.includes('NIGHT')) {
            penalty = (agreedTotal / nights) * Math.max(1, pVal);
          } else {
            penalty = pVal;
          }
          penalty = Number(Math.max(0, penalty).toFixed(2));
        }

        await client.query(
          `UPDATE public.reservation_master
           SET reservation_status = 'NO_SHOW',
               cancellation_reason = 'NO_SHOW_BATCH',
               cancellation_penalty_try = $3::numeric(18,2),
               cancelled_at = NOW()
           WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
          [tenantUuid, row.reservation_id, penalty.toFixed(2)],
        );

        if (row.assigned_unit_id) {
          await client.query(
            `UPDATE public.physical_unit
             SET fo_occupancy_status = 'VACANT'
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid AND fo_occupancy_status = 'RESERVED'`,
            [tenantUuid, row.assigned_unit_id],
          );
        }

        if (penalty > 0) {
          const w1 = await ensureReservationWindow1Tx(client, tenantUuid, row.reservation_id, row.primary_profile_id);
          await postBalancedFolioChargeTx(client, tenantUuid, {
            folioWindowId: w1.folioWindowId,
            sellerVknId: w1.sellerVknId,
            unitId: row.assigned_unit_id,
            businessDate,
            trxCode: 'NO_SHOW_PENALTY',
            grossAmountTry: penalty,
            applyAccommodationTax: false,
            referenceNo: row.pnr_code,
          });
          totalPenalty += penalty;
        }

        processedIds.push(row.reservation_id);
      }

      return {
        businessDate,
        processedCount: processedIds.length,
        totalPenaltyTry: totalPenalty.toFixed(2),
        processedReservationIds: processedIds,
      };
    });
  }

  public async listGroupBlocks(tenantId: string, limit = 100): Promise<GroupBlockWithMasterFolioRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<GroupBlockWithMasterFolioRow>(
        `SELECT g.group_id,
                g.tenant_id,
                g.group_code,
                g.group_name,
                g.organizer_cari_id,
                TO_CHAR(g.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(g.departure_date, 'YYYY-MM-DD') AS departure_date,
                g.block_status,
                g.routing_template_code,
                g.master_pm_folio_win_id,
                COUNT(r.reservation_id)::int AS reservation_count
         FROM public.group_block_master g
         LEFT JOIN public.reservation_master r
           ON r.group_id = g.group_id AND r.tenant_id = g.tenant_id
         WHERE g.tenant_id = $1::uuid
         GROUP BY g.group_id
         ORDER BY g.arrival_date DESC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 200)],
      );
      return res.rows;
    });
  }

  public async createGroupBlockWithMasterFolio(
    tenantId: string,
    input: {
      readonly groupCode: string;
      readonly groupName: string;
      readonly organizerCariId: string;
      readonly arrivalDate: string;
      readonly departureDate: string;
      readonly routingTemplateCode?: string | undefined;
    },
  ): Promise<GroupBlockWithMasterFolioRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    if (!input.groupCode?.trim() || !input.groupName?.trim()) {
      throw new Error('GROUP_CODE_AND_NAME_REQUIRED');
    }
    if (!input.arrivalDate || !input.departureDate || input.departureDate <= input.arrivalDate) {
      throw new Error('DEPARTURE_MUST_BE_AFTER_ARRIVAL');
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await ensureTenantCampus(client, tenantUuid, tenantId);
      const sellerVknId = await ensureDefaultVknIdTx(client, tenantUuid);

      // Create Group Master PM Folio Window (Window 1 bound to organizer_cari_id)
      const masterFolioWindowId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
           seller_vkn_id, payer_cari_id, window_status
         ) VALUES (
           $1::uuid, $2::uuid, NULL, 1, 'W1_GROUP_MASTER', $3::uuid, $4::uuid, 'OPEN'
         )`,
        [masterFolioWindowId, tenantUuid, sellerVknId, input.organizerCariId],
      );

      const groupId = crypto.randomUUID();
      const routingTpl = (input.routingTemplateCode || 'ROOM_TAX_TO_GROUP_MASTER').trim().slice(0, 32);
      const ins = await client.query<GroupBlockWithMasterFolioRow>(
        `INSERT INTO public.group_block_master (
           group_id, tenant_id, group_code, group_name, organizer_cari_id,
           arrival_date, departure_date, block_status, routing_template_code, master_pm_folio_win_id
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5::uuid,
           $6::date, $7::date, 'DEFINITE', $8, $9::uuid
         )
         RETURNING group_id, tenant_id, group_code, group_name, organizer_cari_id,
                   TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                   TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                   block_status, routing_template_code, master_pm_folio_win_id,
                   0::int AS reservation_count`,
        [
          groupId,
          tenantUuid,
          input.groupCode.trim().toUpperCase().slice(0, 24),
          input.groupName.trim(),
          input.organizerCariId,
          input.arrivalDate,
          input.departureDate,
          routingTpl,
          masterFolioWindowId,
        ],
      );
      return ins.rows[0]!;
    });
  }

  public async importGroupRoomingList(
    tenantId: string,
    groupId: string,
    entries: readonly RoomingListGuestInput[],
  ): Promise<RoomingListImportResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    if (!Array.isArray(entries) || entries.length === 0) {
      throw new Error('ROOMING_LIST_EMPTY');
    }

    // Fetch group header first
    const groupHeader = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        group_id: string;
        group_code: string;
        arrival_date: string;
        departure_date: string;
        master_pm_folio_win_id: string | null;
        organizer_cari_id: string;
      }>(
        `SELECT group_id, group_code,
                TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                master_pm_folio_win_id, organizer_cari_id
         FROM public.group_block_master
         WHERE tenant_id = $1::uuid AND group_id = $2::uuid`,
        [tenantUuid, groupId],
      );
      return res.rows[0] ?? null;
    });

    if (!groupHeader) throw new Error(`GROUP_BLOCK_NOT_FOUND: ${groupId}`);
    if (!groupHeader.master_pm_folio_win_id) {
      throw new Error(`GROUP_MASTER_FOLIO_MISSING: Group ${groupId} has no master_pm_folio_win_id`);
    }

    const reservations: ReservationLifecycleRow[] = [];
    let routingRulesCreated = 0;

    for (let idx = 0; idx < entries.length; idx++) {
      const entry = entries[idx]!;
      const arrivalDate = entry.arrivalDate?.trim() || groupHeader.arrival_date;
      const departureDate = entry.departureDate?.trim() || groupHeader.departure_date;
      const pnrSuffix = `${idx + 1}`.padStart(2, '0');
      const pnrCode = `${groupHeader.group_code.slice(0, 9)}-${pnrSuffix}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`.slice(0, 16);

      const createdRes = await this.createReservation(tenantId, {
        pnrCode,
        guest: entry.guest,
        groupId: groupHeader.group_id,
        unitId: entry.unitId ?? null,
        unitNumber: entry.unitNumber ?? null,
        categoryId: entry.categoryId ?? null,
        ratePlanId: entry.ratePlanId ?? null,
        channelSourceCode: 'GROUP_BLOCK',
        arrivalDate,
        departureDate,
        boardBasisCode: entry.boardBasisCode ?? 'BB',
        agreedTotalTry: entry.agreedTotalTry ?? 0,
      });

      // Create guest incidentals W1 folio + routing rules (Room & Tax -> Group Master Window)
      await this.driver.withTenantTransaction(tenantUuid, async (client) => {
        const w1 = await ensureReservationWindow1Tx(
          client,
          tenantUuid,
          createdRes.reservation_id,
          createdRes.primary_profile_id,
        );
        for (const pattern of ['ROOM_CHARGE', 'ACCOMMODATION']) {
          await client.query(
            `INSERT INTO public.folio_routing_rule (
               tenant_id, reservation_id, group_id, trx_code_pattern,
               target_folio_window_id, target_seller_vkn_id, split_percentage
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4,
               $5::uuid, $6::uuid, 100.00
             )`,
            [
              tenantUuid,
              createdRes.reservation_id,
              groupHeader.group_id,
              pattern,
              groupHeader.master_pm_folio_win_id,
              w1.sellerVknId,
            ],
          );
          routingRulesCreated += 1;
        }
      });

      reservations.push(createdRes);
    }

    return {
      groupId: groupHeader.group_id,
      masterFolioWindowId: groupHeader.master_pm_folio_win_id,
      importedCount: reservations.length,
      reservations,
      routingRulesCreated,
    };
  }

  public async updateUnitHousekeepingStatus(
    tenantId: string,
    unitId: string,
    hkConditionStatus: 'INSPECTED' | 'CLEAN' | 'DIRTY' | 'OUT_OF_ORDER',
  ): Promise<{ readonly unit_id: string; readonly unit_number: string; readonly hk_condition_status: string; readonly fo_occupancy_status: string }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        unit_id: string;
        unit_number: string;
        hk_condition_status: string;
        fo_occupancy_status: string;
      }>(
        `UPDATE public.physical_unit
         SET hk_condition_status = $3
         WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
         RETURNING unit_id, unit_number, hk_condition_status, fo_occupancy_status`,
        [tenantUuid, unitId, hkConditionStatus],
      );
      if (!res.rows[0]) throw new Error(`UNIT_NOT_FOUND: ${unitId}`);
      return res.rows[0];
    });
  }

  public async listStayOccupants(
    tenantId: string,
    reservationId?: string,
    limit = 100,
  ): Promise<
    {
      readonly stay_id: string;
      readonly reservation_id: string;
      readonly pnr_code: string;
      readonly unit_number: string;
      readonly guest_name: string;
      readonly citizenship_country: string;
      readonly tckn_or_passport: string | null;
      readonly kbs_arrival_status: string;
      readonly occupant_status: string;
    }[]
  > {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const params: unknown[] = [tenantUuid];
      let whereRes = '';
      if (reservationId) {
        params.push(reservationId);
        whereRes = `AND o.reservation_id = $2::uuid`;
      }
      params.push(Math.min(Math.max(1, limit), 200));
      const res = await client.query<{
        stay_id: string;
        reservation_id: string;
        pnr_code: string;
        unit_number: string;
        guest_name: string;
        citizenship_country: string;
        tckn_or_passport: string | null;
        kbs_arrival_status: string;
        occupant_status: string;
      }>(
        `SELECT o.stay_id,
                o.reservation_id,
                r.pnr_code,
                u.unit_number,
                (p.first_name || ' ' || p.last_name) AS guest_name,
                TRIM(p.citizenship_country) AS citizenship_country,
                p.tckn_or_passport,
                o.kbs_arrival_status,
                o.occupant_status
         FROM public.reservation_stay_occupant o
         INNER JOIN public.reservation_master r ON r.reservation_id = o.reservation_id
         INNER JOIN public.golden_profile p ON p.profile_id = o.profile_id
         INNER JOIN public.physical_unit u ON u.unit_id = o.unit_id
         WHERE o.tenant_id = $1::uuid ${whereRes}
         ORDER BY o.created_at DESC
         LIMIT $${params.length}`,
        params,
      );
      return res.rows;
    });
  }

  public async addStayOccupant(
    tenantId: string,
    reservationId: string,
    guest: UpsertGuestProfileInput,
  ): Promise<{ readonly stay_id: string; readonly reservation_id: string; readonly guest_name: string }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const profile = await this.upsertProfile(tenantId, guest);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const rRes = await client.query<{
        assigned_unit_id: string | null;
        arrival_date: string;
        departure_date: string;
      }>(
        `SELECT assigned_unit_id,
                TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date
         FROM public.reservation_master
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      const r = rRes.rows[0];
      if (!r || !r.assigned_unit_id) throw new Error('RESERVATION_MUST_HAVE_ASSIGNED_UNIT_FOR_OCCUPANT');

      let fwRes = await client.query<{ folio_window_id: string }>(
        `SELECT folio_window_id FROM public.folio_window
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid ORDER BY window_number ASC LIMIT 1`,
        [tenantUuid, reservationId],
      );
      let folioWindowId = fwRes.rows[0]?.folio_window_id;
      if (!folioWindowId) {
        const vknRes = await client.query<{ vkn_id: string }>(
          `SELECT vkn_id FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid LIMIT 1`,
          [tenantUuid],
        );
        let vknId = vknRes.rows[0]?.vkn_id;
        if (!vknId) {
          vknId = toDeterministicUuid('vkn', `${tenantUuid}:DEFAULT`);
          const taxNo = String((Math.abs(parseInt(tenantUuid.slice(0, 8), 16)) % 8999999999) + 1000000000).slice(0, 10);
          await client.query(
            `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
             VALUES ($1::uuid, $2::uuid, $3, 'Panoptes Hospitality A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)
             ON CONFLICT (vkn_id) DO NOTHING`,
            [vknId, tenantUuid, taxNo],
          );
        }
        folioWindowId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.folio_window (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')`,
          [folioWindowId, tenantUuid, reservationId, vknId, profile.profile_id],
        );
      }

      const stayId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, unit_id, arrival_date, departure_date,
           reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
           completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::date, $5::date,
           $6::uuid, $7::uuid, $4::date, $5::date,
           360, $8::uuid, 'PENDING', 'IN_HOUSE'
         )`,
        [stayId, tenantUuid, r.assigned_unit_id, r.arrival_date, r.departure_date, reservationId, profile.profile_id, folioWindowId],
      );
      return { stay_id: stayId, reservation_id: reservationId, guest_name: `${profile.first_name} ${profile.last_name}` };
    });
  }
}
