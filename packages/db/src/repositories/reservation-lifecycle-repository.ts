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
  ACTIVE_PRE_ARRIVAL_STATUSES,
  INVENTORY_HOLDING_STATUSES,
  KbsIncompleteIdentityError,
  KbsNotificationPayloadSchema,
  normalizeIsoCountryToIso3,
  normalizeKbsGender,
  type KbsGuestInfo,
} from '@panoptesh/contracts';
import { Decimal, Money, computeGrossInclusiveTaxBreakdown, toDecimal } from '@panoptesh/kernel';
import {
  normalizeStatutoryKdvPct,
  resolveOutputKdvGlAccount,
  resolveStatutoryTaxRatesTx,
} from './statutory-tax-rates.js';
import { aggregateWindowTaxBreakdownTx } from './core-folio-night-audit-repository.js';
import {
  computeIdentityDocBlindIndex,
  decryptProfileIdentityFieldTx,
  encryptProfileIdentityFieldsTx,
  normalizeIdentityDocument,
} from '../pii-blind-index.js';
import {
  defaultCanonicalWindowPurposeForNumber,
  resolveHotelOperatorVknIdTx,
  resolveSystemAuditActorTx,
} from '../tenant-context-resolver.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ReservationConflictCode =
  | 'CATEGORY_INVENTORY_EXHAUSTED'
  | 'DUPLICATE_PNR_CONFLICT'
  | 'UNIT_OVERLAP_CONFLICT'
  | 'INVALID_RESERVATION_STATUS_TRANSITION';

export class ReservationConflictError extends Error {
  public readonly statusCode = 409;
  public readonly code: ReservationConflictCode;

  public constructor(
    code: ReservationConflictCode,
    message: string,
  ) {
    super(message);
    this.name = 'ReservationConflictError';
    this.code = code;
  }
}

export const ALLOWED_RESERVATION_STATUS_TRANSITIONS: Readonly<Record<string, readonly string[]>> = {
  INQUIRY: ['TENTATIVE_OPTION', 'CONFIRMED', 'CANCELLED', 'NO_SHOW'],
  TENTATIVE_OPTION: ['CONFIRMED', 'QUEUE_ROOM_HELD', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  OPTION: ['CONFIRMED', 'QUEUE_ROOM_HELD', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  RESERVED: ['CONFIRMED', 'QUEUE_ROOM_HELD', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  GUARANTEED: ['CONFIRMED', 'QUEUE_ROOM_HELD', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  ASSIGNED: ['CONFIRMED', 'QUEUE_ROOM_HELD', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CONFIRMED: ['CONFIRMED', 'QUEUE_ROOM_HELD', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  QUEUE_ROOM_HELD: ['CONFIRMED', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['CHECKED_OUT', 'CANCELLED'],
  CHECKED_OUT: ['CHECKED_IN'],
  CANCELLED: ['CONFIRMED'],
  NO_SHOW: ['CONFIRMED', 'CANCELLED'],
};

const REINSTATE_CHECKOUT_SUPERVISOR_ROLES = new Set<string>([
  'D01_GENERAL_MANAGER',
  'D05_FRONT_OFFICE_MANAGER',
  'D05_ASSISTANT_FOM_DUTY_MANAGER',
  'D05_NIGHT_MANAGER',
  'D16_FINANCIAL_CONTROLLER',
  'D16_CFO',
  'D16_CHIEF_FINANCIAL_OFFICER',
  'D01_SYSTEM_ADMIN',
]);

export function assertValidReservationStatusTransition(
  currentStatus: string,
  nextStatus: string,
): void {
  const from = String(currentStatus ?? '').trim().toUpperCase();
  const to = String(nextStatus ?? '').trim().toUpperCase();
  const allowed = ALLOWED_RESERVATION_STATUS_TRANSITIONS[from];
  if (!allowed || !allowed.includes(to)) {
    throw new ReservationConflictError(
      'INVALID_RESERVATION_STATUS_TRANSITION',
      `INVALID_RESERVATION_STATUS_TRANSITION: Transition from ${from || 'UNKNOWN'} to ${to || 'UNKNOWN'} is forbidden.`,
    );
  }
}

function computeCompletedMonthsFromIso(
  birthDateIso: string | null | undefined,
  referenceDateIso: string,
): number | null {
  if (!birthDateIso || !/^\d{4}-\d{2}-\d{2}$/.test(birthDateIso.trim())) {
    return null;
  }
  if (!referenceDateIso || !/^\d{4}-\d{2}-\d{2}$/.test(referenceDateIso.trim())) {
    return null;
  }
  const [by, bm, bd] = birthDateIso.trim().split('-').map(Number);
  const [ry, rm, rd] = referenceDateIso.trim().split('-').map(Number);
  if (!by || !bm || !bd || !ry || !rm || !rd) return null;
  let months = (ry - by) * 12 + (rm - bm);
  if (rd < bd) months -= 1;
  return Math.max(0, months);
}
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
  readonly identityDocType?: string | null;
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
  readonly pnrCode?: string | undefined;
  readonly guest: UpsertGuestProfileInput;
  readonly groupId?: string | null | undefined;
  readonly unitId?: string | null | undefined;
  readonly unitNumber?: string | null | undefined;
  readonly categoryId?: string | null | undefined;
  readonly ratePlanId?: string | null | undefined;
  readonly ratePlanCode?: string | null | undefined;
  readonly channelSourceCode?: string | undefined;
  readonly arrivalDate: string;
  readonly departureDate: string;
  readonly adultCount?: number | undefined;
  readonly childAgesMonths?: readonly number[] | undefined;
  readonly boardBasisCode?: string | undefined;
  readonly agreedTotalTry?: number | string | undefined;
  readonly agreedNightlyBreakdown?: readonly { readonly stayDate: string; readonly rateTry: string }[] | undefined;
  readonly paymentGuaranteeMethod?: string | undefined;
  readonly specialRequests?: string | null | undefined;
  readonly otaBookingRef?: string | null | undefined;
  readonly agencyCariId?: string | null | undefined;
  readonly overrideRestrictions?: boolean | undefined;
  readonly overrideReason?: string | undefined;
  readonly actorUserId?: string | undefined;
}

export interface WalkInAtomicInput extends CreateLifecycleReservationInput {
  readonly overrideDirtyCheckIn?: boolean | undefined;
  readonly earlyCheckInFeeTry?: number | undefined;
  readonly kbsJurisdiction?: 'EGM_POLIS' | 'JANDARMA' | undefined;
}

export interface TransitionReservationStatusOptions {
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
  readonly earlyDeparturePenaltyTry?: number | undefined;
  readonly applyEarlyDeparturePolicy?: boolean | undefined;
  readonly waiveEarlyDeparturePenalty?: boolean | undefined;
  readonly reinstateCheckOut?: boolean | undefined;
  readonly reinstateReason?: string | undefined;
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
  readonly category_id?: string | null;
  readonly allocated_rooms?: number;
  readonly reservation_count: number;
}

export interface B2bAllotmentBlockSummaryRow {
  readonly to_contract_id: string;
  readonly contract_code: string;
  readonly agency_code: string;
  readonly agency_name: string;
  readonly category_id: string;
  readonly category_code: string;
  readonly stay_date: string;
  readonly allotment_type: string;
  readonly allocated_rooms: number;
  readonly sold_rooms: number;
  readonly active_reservations_count: number;
  readonly remaining_allotment: number;
  readonly release_days_before: number;
  readonly days_until_stay: number;
  readonly is_cutoff_expired: boolean;
  readonly stop_sell: boolean;
}

export interface ReleaseExpiredAllotmentsResult {
  readonly businessDate: string;
  readonly releasedBlocksCount: number;
  readonly releasedRoomsCount: number;
  readonly minStayDate: string | null;
  readonly maxStayDate: string | null;
  readonly releasedBlocks: readonly {
    readonly toContractId: string;
    readonly contractCode: string;
    readonly categoryId: string;
    readonly stayDate: string;
    readonly previousAllocatedRooms: number;
    readonly soldRooms: number;
    readonly releasedRooms: number;
  }[];
}

export interface RoomingListGuestInput {
  readonly guest: UpsertGuestProfileInput;
  readonly unitId?: string | null;
  readonly unitNumber?: string | null;
  readonly categoryId?: string | null;
  readonly categoryCode?: string | null;
  readonly ratePlanId?: string | null;
  readonly ratePlanCode?: string | null;
  readonly arrivalDate?: string;
  readonly departureDate?: string;
  readonly adultCount?: number;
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

const PNR_UNAMBIGUOUS_BASE32 = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function generateHighEntropyPnr(): string {
  const bytes = crypto.randomBytes(10);
  let p1 = '';
  let p2 = '';
  for (let i = 0; i < 5; i += 1) {
    p1 += PNR_UNAMBIGUOUS_BASE32[bytes[i]! & 31]!;
    p2 += PNR_UNAMBIGUOUS_BASE32[bytes[i + 5]! & 31]!;
  }
  return `PNR-${p1}-${p2}`;
}

async function ensureTenantCampus(
  client: DatabaseQueryClient,
  tenantUuid: string,
  _rawTenantId: string,
): Promise<void> {
  const existing = await client.query<{ tenant_id: string }>(
    `SELECT tenant_id FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid LIMIT 1`,
    [tenantUuid],
  );
  if (!existing.rows[0]?.tenant_id) {
    throw new Error(
      `TENANT_NOT_PROVISIONED: Resort tenant campus is not provisioned for tenant ${tenantUuid}.`,
    );
  }
}

async function getTenantBusinessDateTx(client: DatabaseQueryClient, tenantUuid: string): Promise<string> {
  const res = await client.query<{ bdate: string | null }>(
    `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bdate
     FROM public.resort_tenant_campus
     WHERE tenant_id = $1::uuid
     LIMIT 1`,
    [tenantUuid],
  );
  const bd = res.rows[0]?.bdate?.trim();
  if (!bd) {
    throw new Error(
      `MISSING_PROPERTY_BUSINESS_DATE: Property current_business_date is not configured for tenant ${tenantUuid}.`,
    );
  }
  return bd;
}

async function ensureDefaultVknIdTx(client: DatabaseQueryClient, tenantUuid: string): Promise<string> {
  return resolveHotelOperatorVknIdTx(client, tenantUuid);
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
     VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')`,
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
    readonly grossAmountTry: number | string;
    readonly applyAccommodationTax: boolean;
    readonly overrideKdvPct?: 0 | 1 | 10 | 20;
    readonly revenueGlCode?: string;
    readonly referenceNo?: string | null;
  },
): Promise<void> {
  const grossDec = toDecimal(opts.grossAmountTry).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const grossKurus = Number.parseInt(grossDec.times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0), 10);
  if (!Number.isFinite(grossKurus) || grossKurus <= 0) return;

  let kdvPct: 0 | 1 | 10 | 20;
  let konaklamaPct: 0 | 1 | 2;
  if (opts.overrideKdvPct !== undefined && !opts.applyAccommodationTax) {
    kdvPct = normalizeStatutoryKdvPct(opts.overrideKdvPct);
    konaklamaPct = 0;
  } else {
    const resolved = await resolveStatutoryTaxRatesTx(
      client,
      tenantUuid,
      opts.businessDate,
      opts.applyAccommodationTax,
    );
    kdvPct =
      opts.overrideKdvPct !== undefined
        ? normalizeStatutoryKdvPct(opts.overrideKdvPct)
        : resolved.kdvPct;
    konaklamaPct = resolved.konaklamaPct;
  }
  const kdvRate = new Decimal(kdvPct);
  const konaklamaRate = new Decimal(konaklamaPct);
  const breakdown = computeGrossInclusiveTaxBreakdown(
    Money.from(grossDec, 'TRY'),
    kdvPct,
    konaklamaPct,
  );
  const netDec = breakdown.netMoney.amount;
  const konakDec = breakdown.konaklamaMoney.amount;
  const kdvDec = breakdown.kdvMoney.amount;

  const grossStr = breakdown.grossMoney.amount.toFixed(2);
  const netStr = netDec.toFixed(2);
  const kdvStr = kdvDec.toFixed(2);
  const kvStr = konakDec.toFixed(2);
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
     $7, $8, $9, false,
     $10::numeric(18,2), $11::numeric(5,2), $12::numeric(18,2), $13::numeric(5,2), $14::numeric(18,2),
     $15::numeric(18,2), 'TRY', $15::numeric(18,2), 1.000000, $16, $17::uuid,
     $18, $19::boolean, false, $20::numeric(18,2), $21::numeric(18,2), $10::numeric(18,2), $22::uuid
   )`;

  // Debit leg: 120.01.001 Guest Ledger AR (gross)
  await client.query(insertSql, [
    crypto.randomUUID(), tenantUuid, opts.folioWindowId, opts.sellerVknId, opts.businessDate, 'D',
    opts.trxCode.slice(0, 24), 'ROOMS', '120.01.001',
    netStr, kdvRate.toFixed(2), kdvStr, konaklamaRate.toFixed(2), kvStr,
    grossStr, opts.referenceNo ?? null, opts.unitId ?? null,
    'RECEIVABLE', false, grossStr, '0.00', batchId,
  ]);
  // Credit leg 1: 600.01.001 Room Revenue (net)
  await client.query(insertSql, [
    crypto.randomUUID(), tenantUuid, opts.folioWindowId, opts.sellerVknId, opts.businessDate, 'C',
    opts.trxCode.slice(0, 24), 'ROOMS', revGl,
    netStr, kdvRate.toFixed(2), '0.00', konaklamaRate.toFixed(2), '0.00',
    netStr, opts.referenceNo ?? null, opts.unitId ?? null,
    'ROOM_REVENUE', true, '0.00', netStr, batchId,
  ]);
  // Credit leg 2: 391.01.xxx VAT/KDV Liability
  if (kdvDec.gt(0)) {
    const kdvGlAccount = resolveOutputKdvGlAccount(kdvPct);
    await client.query(insertSql, [
      crypto.randomUUID(), tenantUuid, opts.folioWindowId, opts.sellerVknId, opts.businessDate, 'C',
      `${opts.trxCode.slice(0, 20)}_KDV`, 'SCH-TAX-KDV', kdvGlAccount,
      '0.00', kdvRate.toFixed(2), kdvStr, '0.00', '0.00',
      kdvStr, opts.referenceNo ?? null, opts.unitId ?? null,
      'TAX_LIABILITY', false, '0.00', kdvStr, batchId,
    ]);
  }
  // Credit leg 3: 360.02.001 Accommodation Tax Liability (2%)
  if (konakDec.gt(0)) {
    await client.query(insertSql, [
      crypto.randomUUID(), tenantUuid, opts.folioWindowId, opts.sellerVknId, opts.businessDate, 'C',
      `${opts.trxCode.slice(0, 18)}_KONAK`, 'SCH-TAX-KONAK', '360.02.001',
      '0.00', '0.00', '0.00', konaklamaRate.toFixed(2), kvStr,
      kvStr, opts.referenceNo ?? null, opts.unitId ?? null,
      'TAX_LIABILITY', false, '0.00', kvStr, batchId,
    ]);
  }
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
  const amtMoney = Money.from(opts.amountTry, 'TRY');
  if (amtMoney.toKurus() <= 0n) return;
  const amtStr = amtMoney.amount.toFixed(2);
  const aggTax = await aggregateWindowTaxBreakdownTx(
    client,
    tenantUuid,
    opts.folioWindowId,
    amtMoney,
    opts.businessDate,
  );
  const netStr = aggTax.netMoney.amount.toFixed(2);
  const kdvStr = aggTax.kdvMoney.amount.toFixed(2);
  const konakStr = aggTax.konaklamaMoney.amount.toFixed(2);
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
     $8::numeric(18,2), $9::numeric(5,2), $10::numeric(18,2), $11::numeric(5,2), $12::numeric(18,2),
     $13::numeric(18,2), 'TRY', $13::numeric(18,2), 1.000000, $14, $15::uuid,
     'CITY_LEDGER', false, false, $16::numeric(18,2), $17::numeric(18,2), $8::numeric(18,2), $18::uuid
   )`;

  // Debit 120.02.001 City Ledger AR (preserving aggregated underlying window tax totals)
  await client.query(insertSql, [
    crypto.randomUUID(), tenantUuid, opts.folioWindowId, opts.sellerVknId, opts.businessDate, 'D',
    '120.02.001', netStr, aggTax.dominantKdvPct, kdvStr, aggTax.dominantKonaklamaPct, konakStr,
    amtStr, `CARI:${opts.targetCariId}`, opts.unitId ?? null, amtStr, '0.00', batchId,
  ]);
  // Credit 120.01.001 Guest Ledger AR (clears guest folio balance to 0.00)
  await client.query(insertSql, [
    crypto.randomUUID(), tenantUuid, opts.folioWindowId, opts.sellerVknId, opts.businessDate, 'C',
    '120.01.001', netStr, aggTax.dominantKdvPct, kdvStr, aggTax.dominantKonaklamaPct, konakStr,
    amtStr, `CARI:${opts.targetCariId}`, opts.unitId ?? null, '0.00', amtStr, batchId,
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
    actorUuid = await resolveSystemAuditActorTx(client, tenantUuid);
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

/**
 * Wave-19 Sprint 02 (P1-7 / L-24): the KBS facility (tesis) code is a statutory identifier that must come from the
 * guest's own block (`campus_building_block.kbs_tesis_kodu`). There is NO campus_code / first-block fallback.
 * When it is not configured the guest is still checked in (people must get a room) and the KBS outbox row is written
 * as DEAD_LETTER `KBS_TESIS_KODU_NOT_CONFIGURED:<block>` so FO / IT see it immediately.
 */
function kbsSchemaForFacility(facilityCode: string) {
  return facilityCode ? KbsNotificationPayloadSchema : KbsNotificationPayloadSchema.omit({ facilityCode: true });
}
function kbsMissingFacilityDetail(facilityCode: string, blockCode: string | null | undefined): string | null {
  return facilityCode ? null : `KBS_TESIS_KODU_NOT_CONFIGURED:${blockCode?.trim() || 'UNKNOWN_BLOCK'}`;
}

export class ReservationLifecycleRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  private async hydrateReservationIdentityTx(
    client: DatabaseQueryClient,
    tenantUuid: string,
    rows: readonly (Omit<ReservationLifecycleRow, 'guest_tckn_or_passport'> & {
      readonly tckn_encrypted?: string | null;
      readonly passport_encrypted?: string | null;
      readonly key_version?: number | null;
    })[],
  ): Promise<ReservationLifecycleRow[]> {
    const out: ReservationLifecycleRow[] = [];
    for (const row of rows) {
      const decrypted = await decryptProfileIdentityFieldTx(this.driver, client, {
        profileId: row.primary_profile_id,
        tenantId: tenantUuid,
        tcknEncrypted: row.tckn_encrypted,
        passportEncrypted: row.passport_encrypted,
      });
      const { tckn_encrypted: _te, passport_encrypted: _pe, key_version: _kv, ...rest } = row;
      out.push({
        ...rest,
        guest_tckn_or_passport: decrypted,
      });
    }
    return out;
  }

  public async listProfiles(tenantId: string, search?: string, limit = 100): Promise<GuestProfile360Row[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const params: unknown[] = [tenantUuid];
      let whereSearch = '';
      if (search && search.trim()) {
        const trimmed = search.trim();
        params.push(`%${trimmed}%`);
        let blindClause = '';
        try {
          const normalized = normalizeIdentityDocument(trimmed);
          if (/^[A-Z0-9]{5,20}$/.test(normalized)) {
            const blindIdx = computeIdentityDocBlindIndex(trimmed);
            params.push(blindIdx);
            blindClause = `p.identity_doc_blind_index = $${params.length} OR`;
          }
        } catch {
          // Non-identity search term; skip blind-index branch
        }
        whereSearch = `AND (
          p.first_name ILIKE $2 OR p.last_name ILIKE $2 OR
          ${blindClause}
          COALESCE(p.email_address, '') ILIKE $2 OR
          COALESCE(p.mobile_phone_e164, '') ILIKE $2
        )`;
      }
      params.push(Math.min(Math.max(1, limit), 300));
      const res = await client.query<
        Omit<GuestProfile360Row, 'tckn_or_passport'> & {
          readonly tckn_encrypted: string | null;
          readonly passport_encrypted: string | null;
          readonly key_version: number | null;
        }
      >(
        `SELECT p.profile_id,
                p.tenant_id,
                p.identity_doc_type,
                p.tckn_encrypted,
                p.passport_encrypted,
                p.key_version,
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
      const hydrated: GuestProfile360Row[] = [];
      for (const row of res.rows) {
        const decrypted = await decryptProfileIdentityFieldTx(this.driver, client, {
          profileId: row.profile_id,
          tenantId: tenantUuid,
          tcknEncrypted: row.tckn_encrypted,
          passportEncrypted: row.passport_encrypted,
        });
        const { tckn_encrypted: _te, passport_encrypted: _pe, key_version: _kv, ...rest } = row;
        hydrated.push({
          ...rest,
          tckn_or_passport: decrypted,
        });
      }
      return hydrated;
    });
  }

  public async upsertProfile(
    tenantId: string,
    input: UpsertGuestProfileInput,
  ): Promise<GuestProfile360Row> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) =>
      this.upsertProfileTx(client, tenantUuid, tenantId, input),
    );
  }

  private async upsertProfileTx(
    client: DatabaseQueryClient,
    tenantUuid: string,
    rawTenantId: string,
    input: UpsertGuestProfileInput,
  ): Promise<GuestProfile360Row> {
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    if (!firstName || !lastName) {
      throw new Error('GUEST_FIRST_AND_LAST_NAME_REQUIRED');
    }
    const rawCountry = input.citizenshipCountry?.trim().toUpperCase() ?? '';
    if (!rawCountry || !/^[A-Z]{2,3}$/.test(rawCountry)) {
      throw new Error('GUEST_CITIZENSHIP_COUNTRY_REQUIRED');
    }
    const country = rawCountry.slice(0, 2);
    const rawDocType = input.identityDocType?.trim().toUpperCase() ?? '';
    const docType: 'TCKK' | 'PASSPORT' =
      rawDocType === 'TCKK' || rawDocType === 'PASSPORT'
        ? rawDocType
        : country === 'TR'
          ? 'TCKK'
          : 'PASSPORT';
    const tckn = input.tcknOrPassport?.trim() || null;
    const fatherName = input.fatherName?.trim().slice(0, 100) || null;
    const motherName = input.motherName?.trim().slice(0, 100) || null;
    const phone = input.mobilePhoneE164?.trim().slice(0, 20) || null;
    const email = input.emailAddress?.trim() || null;
    const dob = input.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(input.birthDate.trim()) ? input.birthDate.trim() : null;
    const gender = normalizeKbsGender(input.gender) ?? null;
    const vip = (input.vipLoyaltyTier || 'CLASSIC').trim().toUpperCase().slice(0, 24);

    await ensureTenantCampus(client, tenantUuid, rawTenantId);

    // Deduplicate by blind index if identity document provided
    let existingId: string | null = null;
    if (tckn) {
      const blindIndex = computeIdentityDocBlindIndex(tckn);
      const found = await client.query<{ profile_id: string }>(
        `SELECT profile_id FROM public.golden_profile
         WHERE tenant_id = $1::uuid AND identity_doc_blind_index = $2 LIMIT 1`,
        [tenantUuid, blindIndex],
      );
      existingId = found.rows[0]?.profile_id ?? null;
    }

    if (existingId) {
      const encrypted = tckn
        ? await encryptProfileIdentityFieldsTx(this.driver, client, {
            profileId: existingId,
            tenantId: tenantUuid,
            rawDocument: tckn,
            identityDocType: docType,
          })
        : null;
      const upd = await client.query<
        Omit<GuestProfile360Row, 'tckn_or_passport'> & {
          readonly tckn_encrypted: string | null;
          readonly passport_encrypted: string | null;
        }
      >(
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
             gender = COALESCE($13, gender),
             tckn_or_passport = NULL,
             tckn_encrypted = COALESCE($14, tckn_encrypted),
             passport_encrypted = COALESCE($15, passport_encrypted),
             identity_doc_blind_index = COALESCE($16, identity_doc_blind_index),
             key_version = COALESCE($17, key_version)
         WHERE tenant_id = $1::uuid AND profile_id = $2::uuid
         RETURNING profile_id, tenant_id, identity_doc_type, tckn_encrypted, passport_encrypted,
                   TRIM(citizenship_country) AS citizenship_country,
                   first_name, last_name, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
                   gender, mobile_phone_e164, email_address, vip_loyalty_tier, blacklist_status,
                   0::int AS stay_count`,
        [
          tenantUuid,
          existingId,
          firstName,
          lastName,
          country,
          docType,
          phone,
          email,
          dob,
          vip,
          fatherName,
          motherName,
          gender,
          encrypted?.tcknEncrypted ?? null,
          encrypted?.passportEncrypted ?? null,
          encrypted?.identityDocBlindIndex ?? null,
          encrypted?.keyVersion ?? null,
        ],
      );
      const row = upd.rows[0]!;
      const resolvedDoc =
        tckn ??
        (await decryptProfileIdentityFieldTx(this.driver, client, {
          profileId: row.profile_id,
          tenantId: tenantUuid,
          tcknEncrypted: row.tckn_encrypted,
          passportEncrypted: row.passport_encrypted,
        }));
      const { tckn_encrypted: _te, passport_encrypted: _pe, ...rest } = row;
      return { ...rest, tckn_or_passport: resolvedDoc };
    }

    const newProfileId = crypto.randomUUID();
    const ins = await client.query<Omit<GuestProfile360Row, 'tckn_or_passport'>>(
      `INSERT INTO public.golden_profile (
         profile_id, tenant_id, identity_doc_type, tckn_or_passport,
         citizenship_country, first_name, last_name, father_name, mother_name, birth_date,
         gender, mobile_phone_e164, email_address, vip_loyalty_tier
       ) VALUES (
         $1::uuid, $2::uuid, $3, NULL, $4, $5, $6, $7, $8, $9::date, $10, $11, $12, $13
       )
       RETURNING profile_id, tenant_id, identity_doc_type,
                 TRIM(citizenship_country) AS citizenship_country,
                 first_name, last_name, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
                 gender, mobile_phone_e164, email_address, vip_loyalty_tier, blacklist_status,
                 0::int AS stay_count`,
      [newProfileId, tenantUuid, docType, country, firstName, lastName, fatherName, motherName, dob, gender, phone, email, vip],
    );
    if (tckn) {
      const encrypted = await encryptProfileIdentityFieldsTx(this.driver, client, {
        profileId: newProfileId,
        tenantId: tenantUuid,
        rawDocument: tckn,
        identityDocType: docType,
      });
      await client.query(
        `UPDATE public.golden_profile
            SET tckn_or_passport = NULL,
                tckn_encrypted = $3,
                passport_encrypted = $4,
                identity_doc_blind_index = $5,
                key_version = $6
          WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [
          tenantUuid,
          newProfileId,
          encrypted.tcknEncrypted,
          encrypted.passportEncrypted,
          encrypted.identityDocBlindIndex,
          encrypted.keyVersion,
        ],
      );
    }
    return { ...ins.rows[0]!, tckn_or_passport: tckn };
  }

  public async listReservations(
    tenantId: string,
    limitOrOptions: number | {
      readonly startDate?: string | undefined;
      readonly endDate?: string | undefined;
      readonly page?: number | undefined;
      readonly pageSize?: number | undefined;
      readonly limit?: number | undefined;
    } = 150,
  ): Promise<ReservationLifecycleRow[]> {
    const opts = typeof limitOrOptions === 'number' ? { limit: limitOrOptions } : limitOrOptions;
    const paged = await this.listReservationsPaginated(tenantId, opts);
    return paged.rows;
  }

  public async listReservationsPaginated(
    tenantId: string,
    options?: {
      readonly startDate?: string | undefined;
      readonly endDate?: string | undefined;
      readonly page?: number | undefined;
      readonly pageSize?: number | undefined;
      readonly limit?: number | undefined;
    },
  ): Promise<{
    readonly rows: ReservationLifecycleRow[];
    readonly totalCount: number;
    readonly page: number;
    readonly pageSize: number;
    readonly totalPages: number;
    readonly hasMore: boolean;
    readonly startDate: string | null;
    readonly endDate: string | null;
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const isoRe = /^\d{4}-\d{2}-\d{2}$/;
    const startDate =
      options?.startDate && isoRe.test(options.startDate.trim()) ? options.startDate.trim() : null;
    const endDate =
      options?.endDate && isoRe.test(options.endDate.trim()) ? options.endDate.trim() : null;
    const page = Math.max(1, Math.trunc(options?.page ?? 1));
    const pageSize = Math.min(
      Math.max(1, Math.trunc(options?.pageSize ?? options?.limit ?? 150)),
      1000,
    );
    const offset = (page - 1) * pageSize;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const params: unknown[] = [tenantUuid];
      const whereParts: string[] = ['r.tenant_id = $1::uuid'];
      if (startDate) {
        params.push(startDate);
        whereParts.push(`r.departure_date > $${params.length}::date`);
      }
      if (endDate) {
        params.push(endDate);
        whereParts.push(`r.arrival_date <= $${params.length}::date`);
      }
      const whereSql = whereParts.join(' AND ');
      const countRes = await client.query<{ total_count: number }>(
        `SELECT COUNT(*)::int AS total_count
           FROM public.reservation_master r
          WHERE ${whereSql}`,
        params,
      );
      const totalCount = Number(countRes.rows[0]?.total_count ?? 0);

      const queryParams = [...params, pageSize, offset];
      const limitParam = `$${params.length + 1}`;
      const offsetParam = `$${params.length + 2}`;
      const orderSql =
        startDate || endDate
          ? 'r.arrival_date ASC, r.created_at DESC, r.reservation_id ASC'
          : 'r.created_at DESC, r.reservation_id ASC';

      const res = await client.query<
        Omit<ReservationLifecycleRow, 'guest_tckn_or_passport'> & {
          readonly tckn_encrypted: string | null;
          readonly passport_encrypted: string | null;
          readonly key_version: number | null;
        }
      >(
        `SELECT r.reservation_id,
                r.tenant_id,
                r.pnr_code,
                r.primary_profile_id,
                p.first_name AS guest_first_name,
                p.last_name AS guest_last_name,
                TRIM(p.citizenship_country) AS guest_citizenship,
                p.tckn_encrypted,
                p.passport_encrypted,
                p.key_version,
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
         WHERE ${whereSql}
         ORDER BY ${orderSql}
         LIMIT ${limitParam} OFFSET ${offsetParam}`,
        queryParams,
      );

      const hydratedRows = await this.hydrateReservationIdentityTx(client, tenantUuid, res.rows);
      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      return {
        rows: hydratedRows,
        totalCount,
        page,
        pageSize,
        totalPages,
        hasMore: page * pageSize < totalCount,
        startDate,
        endDate,
      };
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
    return this.driver.withTenantTransaction(tenantUuid, async (client) =>
      this.createReservationTx(client, tenantUuid, tenantId, input),
    );
  }

  public async createAndCheckInWalkInAtomic(
    tenantId: string,
    input: WalkInAtomicInput,
  ): Promise<ReservationLifecycleRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    if (!input.arrivalDate || !input.departureDate || input.departureDate <= input.arrivalDate) {
      throw new Error('DEPARTURE_MUST_BE_AFTER_ARRIVAL');
    }
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const created = await this.createReservationTx(client, tenantUuid, tenantId, {
        ...input,
        channelSourceCode: input.channelSourceCode || 'WALK_IN',
      });
      return this.transitionReservationStatusTx(client, tenantUuid, created.reservation_id, 'CHECKED_IN', {
        actorUserId: input.actorUserId,
        overrideDirtyCheckIn: input.overrideDirtyCheckIn,
        earlyCheckInFeeTry: input.earlyCheckInFeeTry,
        kbsJurisdiction: input.kbsJurisdiction,
        tcknOrPassport: input.guest.tcknOrPassport ?? undefined,
        citizenshipCountry: input.guest.citizenshipCountry,
        birthDate: input.guest.birthDate ?? undefined,
        gender: input.guest.gender ?? undefined,
        fatherName: input.guest.fatherName ?? undefined,
        motherName: input.guest.motherName ?? undefined,
      });
    });
  }

  public async createReservationTx(
    client: DatabaseQueryClient,
    tenantUuid: string,
    rawTenantId: string,
    input: CreateLifecycleReservationInput,
  ): Promise<ReservationLifecycleRow> {
    // Profile upsert executes inside the same transaction so any downstream failure rolls back profile + reservation atomically
    const profile = await this.upsertProfileTx(client, tenantUuid, rawTenantId, input.guest);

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

    if (resolvedUnitId) {
      const unitOooRes = await client.query<{
        hk_condition_status: string;
        unit_number: string;
        has_dated_wo: boolean;
        overlapping_dated_wo: boolean;
      }>(
        `SELECT pu.hk_condition_status,
                pu.unit_number,
                EXISTS (
                  SELECT 1 FROM public.cmms_engineering_work_order w
                  WHERE w.tenant_id = pu.tenant_id
                    AND w.unit_id = pu.unit_id
                    AND w.hold_classification = 'OOO'
                    AND w.wo_status NOT IN ('RESOLVED', 'COMPLETED', 'VERIFIED', 'CANCELLED')
                    AND w.ooo_start_date IS NOT NULL
                ) AS has_dated_wo,
                EXISTS (
                  SELECT 1 FROM public.cmms_engineering_work_order w
                  WHERE w.tenant_id = pu.tenant_id
                    AND w.unit_id = pu.unit_id
                    AND w.hold_classification = 'OOO'
                    AND w.wo_status NOT IN ('RESOLVED', 'COMPLETED', 'VERIFIED', 'CANCELLED')
                    AND w.ooo_start_date IS NOT NULL
                    AND w.ooo_start_date < $4::date
                    AND COALESCE(w.ooo_end_date, (w.ooo_start_date + INTERVAL '1 day')::date) > $3::date
                ) AS overlapping_dated_wo
         FROM public.physical_unit pu
         WHERE pu.tenant_id = $1::uuid AND pu.unit_id = $2::uuid
         LIMIT 1`,
        [tenantUuid, resolvedUnitId, input.arrivalDate, input.departureDate],
      );
      const uOoo = unitOooRes.rows[0];
      if (uOoo && (uOoo.overlapping_dated_wo || (uOoo.hk_condition_status === 'OUT_OF_ORDER' && !uOoo.has_dated_wo))) {
        throw new Error(`UNIT_OUT_OF_ORDER: ${uOoo.unit_number}`);
      }
    }

    const resId = crypto.randomUUID();
    const pnrCode = (input.pnrCode?.trim() || generateHighEntropyPnr()).slice(0, 16);

    // Strict PNR uniqueness pre-check (never silently overwrite an existing PNR)
    const dupPnrRes = await client.query<{ reservation_id: string }>(
      `SELECT reservation_id::text
       FROM public.reservation_master
       WHERE tenant_id = $1::uuid AND pnr_code = $2
       LIMIT 1`,
      [tenantUuid, pnrCode],
    );
    if (dupPnrRes.rows[0]) {
      throw new ReservationConflictError(
        'DUPLICATE_PNR_CONFLICT',
        `DUPLICATE_PNR_CONFLICT: Reservation PNR '${pnrCode}' already exists for this property.`,
      );
    }

    // Check real PostgreSQL overlap on assigned_unit_id after locking the physical_unit row FOR UPDATE (O-P1-3)
    if (resolvedUnitId) {
      await client.query(
        `SELECT unit_id FROM public.physical_unit
         WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
         FOR UPDATE`,
        [tenantUuid, resolvedUnitId],
      );
      const overlap = await client.query<{ pnr_code: string }>(
        `SELECT pnr_code FROM public.reservation_master
         WHERE tenant_id = $1::uuid
           AND assigned_unit_id = $2::uuid
           AND reservation_status = ANY($5::text[])
           AND departure_date > $3::date
           AND arrival_date < $4::date
         LIMIT 1`,
        [tenantUuid, resolvedUnitId, input.arrivalDate, input.departureDate, [...INVENTORY_HOLDING_STATUSES]],
      );
      if (overlap.rows[0]) {
        throw new ReservationConflictError(
          'UNIT_OVERLAP_CONFLICT',
          `UNIT_OVERLAP_CONFLICT: Overlaps with ${overlap.rows[0].pnr_code}`,
        );
      }
    }

    // Category-level concurrency serialization & physical capacity check (includes unassigned reservations, OPTION holds, group blocks, B2B allotments, OOO date ranges)
    if (resolvedCategoryId) {
      await client.query(
        `SELECT pg_advisory_xact_lock(hashtext($1::text), hashtext($2::text))`,
        [tenantUuid, resolvedCategoryId],
      );

      const capRes = await client.query<{
        stay_date: string;
        sellable_units: number;
        overbooking_ceiling: number;
        committed_units: number;
      }>(
        `WITH cat_meta AS (
           SELECT
             uc.category_id,
             GREATEST(COALESCE(uc.category_overbooking_limit, 0), COALESCE(uc.overbooking_buffer_qty, 0))::int AS overbooking_ceiling,
             (SELECT COUNT(*)::int FROM public.physical_unit pu
              WHERE pu.tenant_id = $1::uuid AND pu.category_id = uc.category_id) AS total_physical_units
           FROM public.unit_category uc
           WHERE uc.tenant_id = $1::uuid AND uc.category_id = $2::uuid
         ),
         stay_days AS (
           SELECT gs::date AS stay_date
           FROM generate_series($3::date, ($4::date - INTERVAL '1 day')::date, INTERVAL '1 day') AS gs
         )
         SELECT
           TO_CHAR(d.stay_date, 'YYYY-MM-DD') AS stay_date,
           GREATEST(0, cm.total_physical_units - (
             SELECT COUNT(DISTINCT pu.unit_id)::int
             FROM public.physical_unit pu
             WHERE pu.tenant_id = $1::uuid
               AND pu.category_id = $2::uuid
               AND (
                 EXISTS (
                   SELECT 1 FROM public.cmms_engineering_work_order w
                   WHERE w.tenant_id = pu.tenant_id
                     AND w.unit_id = pu.unit_id
                     AND w.hold_classification = 'OOO'
                     AND w.wo_status NOT IN ('RESOLVED', 'COMPLETED', 'VERIFIED', 'CANCELLED')
                     AND (
                       (w.ooo_start_date IS NULL AND pu.hk_condition_status = 'OUT_OF_ORDER')
                       OR (w.ooo_start_date IS NOT NULL
                           AND d.stay_date >= w.ooo_start_date
                           AND d.stay_date < COALESCE(w.ooo_end_date, (w.ooo_start_date + INTERVAL '1 day')::date))
                     )
                 )
                 OR (
                   pu.hk_condition_status = 'OUT_OF_ORDER'
                   AND NOT EXISTS (
                     SELECT 1 FROM public.cmms_engineering_work_order w2
                     WHERE w2.tenant_id = pu.tenant_id
                       AND w2.unit_id = pu.unit_id
                       AND w2.hold_classification = 'OOO'
                       AND w2.wo_status NOT IN ('RESOLVED', 'COMPLETED', 'VERIFIED', 'CANCELLED')
                       AND w2.ooo_start_date IS NOT NULL
                   )
                 )
               )
           ))::int AS sellable_units,
           cm.overbooking_ceiling,
           (
             (SELECT COUNT(*)::int
              FROM public.reservation_master r
              LEFT JOIN public.physical_unit pu ON pu.unit_id = r.assigned_unit_id AND pu.tenant_id = r.tenant_id
              WHERE r.tenant_id = $1::uuid
                AND COALESCE(r.booked_category_id, pu.category_id) = $2::uuid
                AND r.reservation_status = ANY($7::text[])
                AND r.arrival_date <= d.stay_date
                AND r.departure_date > d.stay_date)
             +
             COALESCE((
               SELECT SUM(
                 CASE
                   WHEN $5::uuid IS NOT NULL AND g.group_id = $5::uuid
                     THEN GREATEST(0,
                       g.allocated_rooms - (
                         SELECT COUNT(*)::int FROM public.reservation_master rg
                         WHERE rg.tenant_id = $1::uuid
                           AND rg.group_id = g.group_id
                           AND rg.reservation_status = ANY($7::text[])
                           AND rg.arrival_date <= d.stay_date
                           AND rg.departure_date > d.stay_date
                       ) - 1
                     )
                   ELSE GREATEST(0,
                     g.allocated_rooms - (
                       SELECT COUNT(*)::int FROM public.reservation_master rg
                       WHERE rg.tenant_id = $1::uuid
                         AND rg.group_id = g.group_id
                         AND rg.reservation_status = ANY($7::text[])
                         AND rg.arrival_date <= d.stay_date
                         AND rg.departure_date > d.stay_date
                     )
                   )
                 END
               )::int
               FROM public.group_block_master g
               WHERE g.tenant_id = $1::uuid
                 AND g.category_id = $2::uuid
                 AND g.allocated_rooms > 0
                 AND UPPER(g.block_status) NOT IN ('CANCELLED', 'RELEASED')
                 AND g.arrival_date <= d.stay_date
                 AND g.departure_date > d.stay_date
             ), 0)
             +
             COALESCE((
               SELECT SUM(
                 CASE
                   WHEN $6::uuid IS NOT NULL AND c.cari_id = $6::uuid
                     THEN 0
                   ELSE GREATEST(0,
                     b.allocated_rooms - GREATEST(
                       COALESCE(b.sold_rooms, 0),
                       (SELECT COUNT(*)::int FROM public.reservation_master rb
                        WHERE rb.tenant_id = $1::uuid
                          AND rb.agency_cari_id = c.cari_id
                          AND rb.booked_category_id = b.category_id
                          AND rb.reservation_status = ANY($7::text[])
                          AND rb.arrival_date <= d.stay_date
                          AND rb.departure_date > d.stay_date)
                     )
                   )
                 END
               )::int
               FROM public.b2b_allotment_daily_block b
               INNER JOIN public.b2b_tour_operator_contract c
                 ON c.to_contract_id = b.to_contract_id AND c.tenant_id = b.tenant_id
               WHERE b.tenant_id = $1::uuid
                 AND b.category_id = $2::uuid
                 AND b.stay_date = d.stay_date
                 AND COALESCE(b.stop_sell, false) = false
                 AND UPPER(c.contract_status) IN ('ACTIVE', 'APPROVED', 'SIGNED')
             ), 0)
           )::int AS committed_units
         FROM stay_days d
         CROSS JOIN cat_meta cm
         ORDER BY d.stay_date ASC`,
        [
          tenantUuid,
          resolvedCategoryId,
          input.arrivalDate,
          input.departureDate,
          input.groupId ?? null,
          input.agencyCariId ?? null,
          [...INVENTORY_HOLDING_STATUSES],
        ],
      );

      for (const dayCap of capRes.rows) {
        const maxSellableWithOverbook = dayCap.sellable_units + dayCap.overbooking_ceiling;
        if (dayCap.committed_units + 1 > maxSellableWithOverbook) {
          throw new ReservationConflictError(
            'CATEGORY_INVENTORY_EXHAUSTED',
            `CATEGORY_INVENTORY_EXHAUSTED: No available inventory on ${dayCap.stay_date} (committed=${dayCap.committed_units}, sellable=${dayCap.sellable_units}, overbookingCeiling=${dayCap.overbooking_ceiling}).`,
          );
        }
      }
    }

    const channel = (input.channelSourceCode || 'DIRECT_PMS').trim().toUpperCase().slice(0, 24);
    const adultCount = Math.max(1, Math.trunc(Number(input.adultCount ?? 2)));
    const childAges = Array.isArray(input.childAgesMonths) ? input.childAgesMonths.map((n) => Math.max(0, Math.trunc(Number(n) || 0))) : [];
    const boardBasis = (input.boardBasisCode || 'BB').trim().toUpperCase().slice(0, 8);

    // Resolve explicit ratePlanId, ratePlanCode, or category's default active BAR rate plan so RMS restrictions ALWAYS execute
    let resolvedRatePlanId = input.ratePlanId ?? null;
    const explicitRatePlanProvided = Boolean(input.ratePlanId || input.ratePlanCode);
    if (!resolvedRatePlanId && input.ratePlanCode) {
      const rpCodeRes = await client.query<{ rate_plan_id: string }>(
        `SELECT rate_plan_id::text FROM public.rms_rate_plan
         WHERE tenant_id = $1::uuid AND UPPER(rate_plan_code) = UPPER($2) LIMIT 1`,
        [tenantUuid, input.ratePlanCode.trim()],
      );
      resolvedRatePlanId = rpCodeRes.rows[0]?.rate_plan_id ?? null;
    }
    if (!resolvedRatePlanId && resolvedCategoryId) {
      const barRes = await client.query<{ rate_plan_id: string }>(
        `SELECT rp.rate_plan_id::text
         FROM public.rms_rate_plan rp
         WHERE rp.tenant_id = $1::uuid
         ORDER BY
           CASE WHEN EXISTS (
             SELECT 1 FROM public.rms_daily_rate_restriction_grid g
             WHERE g.tenant_id = rp.tenant_id
               AND g.rate_plan_id = rp.rate_plan_id
               AND g.category_id = $2::uuid
               AND g.stay_date >= $3::date
               AND g.stay_date < $4::date
           ) THEN 0 ELSE 1 END ASC,
           CASE WHEN UPPER(rp.rate_plan_code) = 'BAR' THEN 0
                WHEN UPPER(rp.rate_plan_code) LIKE 'BAR%' THEN 1
                ELSE 2 END ASC,
           CASE WHEN rp.parent_rate_plan_id IS NULL THEN 0 ELSE 1 END ASC
         LIMIT 1`,
        [tenantUuid, resolvedCategoryId, input.arrivalDate, input.departureDate],
      );
      resolvedRatePlanId = barRes.rows[0]?.rate_plan_id ?? null;
    }

    // Live CTA / CTD / MinLOS / MaxLOS / Stop-Sale, Derived Rate Plan & Child-Age Bracket Pricing
    let quotedTotalTry: string | null = null;
    let quotedBreakdown: readonly StayNightlyBreakdownItem[] | null = null;
    let overriddenViolations: readonly string[] = [];

    if (resolvedCategoryId && resolvedRatePlanId) {
      const hasExplicitTotal =
        input.agreedTotalTry !== undefined &&
        Number.isFinite(Number(input.agreedTotalTry)) &&
        Number(input.agreedTotalTry) > 0;
      const quote = await quoteAndValidateStayPricing(client, tenantUuid, {
        categoryId: resolvedCategoryId,
        ratePlanId: resolvedRatePlanId,
        arrivalDate: input.arrivalDate,
        departureDate: input.departureDate,
        adultCount,
        childAgesMonths: childAges,
        boardBasisCode: boardBasis,
        overrideRestrictions: Boolean(input.overrideRestrictions),
        allowUnconfiguredDates: !explicitRatePlanProvided || hasExplicitTotal,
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

    let insRes: { rows: { reservation_id: string }[] };
    try {
      insRes = await client.query<{ reservation_id: string }>(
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
         RETURNING reservation_id`,
        [
          resId,
          tenantUuid,
          pnrCode,
          profile.profile_id,
          resolvedCategoryId,
          resolvedUnitId,
          resolvedRatePlanId,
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
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        throw new ReservationConflictError(
          'DUPLICATE_PNR_CONFLICT',
          `DUPLICATE_PNR_CONFLICT: Reservation PNR '${pnrCode}' already exists for this property.`,
        );
      }
      throw err;
    }
    const effectiveResId = insRes.rows[0]?.reservation_id ?? resId;

    if (input.overrideRestrictions && overriddenViolations.length > 0) {
      await recordLifecycleAuditEventTx(client, tenantUuid, {
        actorUserId: input.actorUserId,
        actionType: 'RESTRICTION_OVERRIDE',
        aggregateId: effectiveResId,
        reasonCode: input.overrideReason ?? 'SUPERVISOR_OVERRIDE',
        diffPayload: {
          pnrCode,
          ratePlanId: resolvedRatePlanId,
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

    const full = await client.query<
      Omit<ReservationLifecycleRow, 'guest_tckn_or_passport'> & {
        readonly tckn_encrypted: string | null;
        readonly passport_encrypted: string | null;
        readonly key_version: number | null;
      }
    >(
      `SELECT r.reservation_id, r.tenant_id, r.pnr_code, r.primary_profile_id,
              p.first_name AS guest_first_name, p.last_name AS guest_last_name,
              TRIM(p.citizenship_country) AS guest_citizenship,
              p.tckn_encrypted, p.passport_encrypted, p.key_version,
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
    const hydrated = await this.hydrateReservationIdentityTx(client, tenantUuid, full.rows);
    return hydrated[0]!;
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

      // Wave-16 Sprint 04 (N-P1-2): Mid-stay room moves on CHECKED_IN stays MUST go through
      // moveRoomAtomic() so KBS ODA_DEGISIKLIGI, keycard revocation, HK INSPECTED check,
      // and reservation_stay_segment tracking can never be bypassed.
      if (unitChanged && cur.reservation_status === 'CHECKED_IN') {
        throw new Error(
          `USE_MOVE_ROOM_ATOMIC_FOR_INHOUSE_ROOM_MOVE: In-house reservation ${reservationId} must use moveRoomAtomic() for mid-stay room changes.`,
        );
      }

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
      } else if (nextUnit) {
        await client.query(
          `SELECT unit_id FROM public.physical_unit
           WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
           FOR UPDATE`,
          [tenantUuid, nextUnit],
        );
      }

      if (nextUnit) {
        const overlap = await client.query<{ pnr_code: string }>(
          `SELECT pnr_code FROM public.reservation_master
           WHERE tenant_id = $1::uuid
             AND assigned_unit_id = $2::uuid
             AND reservation_id <> $3::uuid
             AND reservation_status = ANY($6::text[])
             AND departure_date > $4::date
             AND arrival_date < $5::date
           LIMIT 1`,
          [tenantUuid, nextUnit, reservationId, nextArr, nextDep, [...INVENTORY_HOLDING_STATUSES]],
        );
        if (overlap.rows[0]) {
          throw new Error(`UNIT_OVERLAP_CONFLICT: Overlaps with ${overlap.rows[0].pnr_code}`);
        }
      }

      // Recalculate agreed_total_try when dates or unit category change (N-P2-1: Decimal/Money exact)
      const datesChanged = nextArr !== cur.arrival_date || nextDep !== cur.departure_date;
      const categoryChanged = nextCategoryId !== cur.booked_category_id;
      let nextAgreedTotalMoney = Money.from(toDecimal(cur.agreed_total_try || '0'), 'TRY');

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
          nextAgreedTotalMoney = Money.from(toDecimal(gridTotal), 'TRY');
        } else if (datesChanged && nextAgreedTotalMoney.toKurus() > 0n) {
          const prevNights = Math.max(
            1,
            Math.round((Date.parse(cur.departure_date) - Date.parse(cur.arrival_date)) / 86400000),
          );
          const nextNights = Math.max(
            1,
            Math.round((Date.parse(nextDep) - Date.parse(nextArr)) / 86400000),
          );
          nextAgreedTotalMoney = Money.from(
            nextAgreedTotalMoney.amount.dividedBy(prevNights).times(nextNights),
            'TRY',
          );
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
        [tenantUuid, reservationId, nextArr, nextDep, nextUnit, nextCategoryId, nextAgreedTotalMoney.amount.toFixed(2)],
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

      const full = await client.query<
        Omit<ReservationLifecycleRow, 'guest_tckn_or_passport'> & {
          readonly tckn_encrypted: string | null;
          readonly passport_encrypted: string | null;
          readonly key_version: number | null;
        }
      >(
        `SELECT r.reservation_id, r.tenant_id, r.pnr_code, r.primary_profile_id,
                p.first_name AS guest_first_name, p.last_name AS guest_last_name,
                TRIM(p.citizenship_country) AS guest_citizenship,
                p.tckn_encrypted, p.passport_encrypted, p.key_version,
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
      const hydrated = await this.hydrateReservationIdentityTx(client, tenantUuid, full.rows);
      return hydrated[0]!;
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

      const businessDate = await getTenantBusinessDateTx(client, tenantUuid);
      const splitDate = businessDate > nextArrivalDate && businessDate < nextDepartureDate
        ? businessDate
        : nextArrivalDate;

      // O-P2-6: Verify segment-scoped availability on [splitDate, nextDepartureDate)
      // against both reservation_master (using COALESCE(unit_assigned_from_date, arrival_date))
      // and reservation_stay_segment so moving into a room vacated on splitDate never triggers
      // a false whole-stay overlap conflict.
      const overlapCheck = await client.query<{ pnr_code: string }>(
        `SELECT pnr_code FROM public.reservation_master
         WHERE tenant_id = $1::uuid
           AND assigned_unit_id = $2::uuid
           AND reservation_id <> $3::uuid
           AND reservation_status = ANY($6::text[])
           AND departure_date > $4::date
           AND COALESCE(unit_assigned_from_date, arrival_date) < $5::date
         LIMIT 1`,
        [tenantUuid, resolvedTargetUnitId, reservationId, splitDate, nextDepartureDate, [...INVENTORY_HOLDING_STATUSES]],
      );
      if (overlapCheck.rows[0]) {
        throw new Error(`UNIT_OVERLAP_CONFLICT: Overlaps with ${overlapCheck.rows[0].pnr_code}`);
      }

      const segmentOverlapCheck = await client.query<{ segment_id: string; pnr_code: string | null }>(
        `SELECT s.segment_id::text, r.pnr_code
           FROM public.reservation_stay_segment s
           LEFT JOIN public.reservation_master r
             ON r.tenant_id = s.tenant_id AND r.reservation_id = s.reservation_id
          WHERE s.tenant_id = $1::uuid
            AND s.unit_id = $2::uuid
            AND s.reservation_id <> $3::uuid
            AND daterange(s.segment_start, s.segment_end, '[)') && daterange($4::date, $5::date, '[)')
          LIMIT 1`,
        [tenantUuid, resolvedTargetUnitId, reservationId, splitDate, nextDepartureDate],
      );
      if (segmentOverlapCheck.rows[0]) {
        const conflictRef = segmentOverlapCheck.rows[0].pnr_code ?? segmentOverlapCheck.rows[0].segment_id;
        throw new Error(`UNIT_OVERLAP_CONFLICT: Target unit segment overlaps with ${conflictRef}`);
      }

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
      let chargeViaExplicitFolioFee = false;
      if (opts?.upgradeFeeTry !== undefined && opts.upgradeFeeTry !== null && String(opts.upgradeFeeTry).trim() !== '') {
        const explicitDec = toDecimal(opts.upgradeFeeTry);
        if (explicitDec.gt(0)) {
          adjustmentMoney = Money.from(explicitDec, 'TRY');
          chargeViaExplicitFolioFee = true;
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

      // P0-18: Never double-charge room move upgrades.
      // - Explicit one-time upgradeFeeTry -> posted once as ROOM_MOVE_UPGRADE on Window 1; agreed_total_try stays unchanged for future Night Audits.
      // - Rate recalculation (recalculateRate) -> updates agreed_total_try & future segment nightly_rate_try; no separate immediate ROOM_MOVE_UPGRADE folio debit.
      const nextAgreedTotalMoney = chargeViaExplicitFolioFee
        ? curAgreedMoney
        : Money.from(
            Decimal.max(new Decimal(0), curAgreedMoney.amount.plus(adjustmentMoney.amount)),
            'TRY',
          );
      const newNightlyRateMoney = chargeViaExplicitFolioFee
        ? baseNightlyRateMoney
        : remainingNewTotalDec !== null
          ? Money.from(Decimal.max(new Decimal(0), remainingNewTotalDec.dividedBy(remainingNights)), 'TRY')
          : Money.from(
              Decimal.max(
                new Decimal(0),
                baseNightlyRateMoney.amount.plus(adjustmentMoney.amount.dividedBy(remainingNights)),
              ),
              'TRY',
            );

      // Update reservation_master (segment-scoped DB GiST + Lock-Off trigger enforce non-overlap atomically)
      const nextUnitAssignedFromDate = splitDate > nextArrivalDate ? splitDate : null;
      await client.query(
        `UPDATE public.reservation_master
         SET assigned_unit_id = $3::uuid,
             booked_category_id = $4::uuid,
             arrival_date = $5::date,
             departure_date = $6::date,
             unit_assigned_from_date = $7::date,
             agreed_total_try = $8::numeric(18,2)
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [
          tenantUuid,
          reservationId,
          resolvedTargetUnitId,
          targetUnit.category_id,
          nextArrivalDate,
          nextDepartureDate,
          nextUnitAssignedFromDate,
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

      // P0-14 (Law 1774 KBS + Physical Security): When moving an in-house reservation,
      // atomically revoke prior active keycards/wristbands for the old room and enqueue KBS_ODA_DEGISIKLIGI
      if (cur.reservation_status === 'CHECKED_IN') {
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

        const oldUnitNumRes = cur.assigned_unit_id
          ? await client.query<{ unit_number: string }>(
              `SELECT unit_number FROM public.physical_unit
                WHERE tenant_id = $1::uuid AND unit_id = $2::uuid LIMIT 1`,
              [tenantUuid, cur.assigned_unit_id],
            )
          : { rows: [] };
        const targetBlockRes = await client.query<{
          kbs_tesis_kodu: string | null;
          kbs_authority_type: string | null;
        }>(
          `SELECT b.kbs_tesis_kodu, b.kbs_authority_type
             FROM public.physical_unit u
             LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
            WHERE u.tenant_id = $1::uuid AND u.unit_id = $2::uuid
            LIMIT 1`,
          [tenantUuid, resolvedTargetUnitId],
        );
        const kbsTarget = targetBlockRes.rows[0]?.kbs_authority_type === 'JANDARMA' ? 'KBS_JANDARMA' : 'KBS_EGM';
        const sellerVknId = await ensureDefaultVknIdTx(client, tenantUuid);

        // Wave-15 Sprint 04 (N-P1-8): Hydrate all IN_HOUSE occupants (reservation_stay_occupant +
        // decrypted golden_profile identity fields) into guests[] (KbsGuestInfo[]) on KBS_ODA_DEGISIKLIGI.
        const inHouseOccRes = await client.query<{
          stay_id: string | null;
          profile_id: string;
          first_name: string;
          last_name: string;
          citizenship_country: string;
          tckn_encrypted: string | null;
          passport_encrypted: string | null;
          birth_date: string | null;
          gender: string | null;
          father_name: string | null;
          mother_name: string | null;
        }>(
          `SELECT o.stay_id::text,
                  o.profile_id::text,
                  p.first_name,
                  p.last_name,
                  TRIM(COALESCE(p.citizenship_country, '')) AS citizenship_country,
                  p.tckn_encrypted,
                  p.passport_encrypted,
                  TO_CHAR(p.birth_date, 'YYYY-MM-DD') AS birth_date,
                  p.gender,
                  p.father_name,
                  p.mother_name
             FROM public.reservation_stay_occupant o
             INNER JOIN public.golden_profile p ON p.profile_id = o.profile_id
            WHERE o.tenant_id = $1::uuid
              AND o.reservation_id = $2::uuid
              AND o.occupant_status = 'IN_HOUSE'
            ORDER BY (CASE WHEN o.profile_id = $3::uuid THEN 0 ELSE 1 END) ASC, o.stay_id ASC`,
          [tenantUuid, reservationId, cur.primary_profile_id],
        );

        let occupantSourceRows = inHouseOccRes.rows;
        if (occupantSourceRows.length === 0) {
          const primaryFallbackRes = await client.query<{
            stay_id: string | null;
            profile_id: string;
            first_name: string;
            last_name: string;
            citizenship_country: string;
            tckn_encrypted: string | null;
            passport_encrypted: string | null;
            birth_date: string | null;
            gender: string | null;
            father_name: string | null;
            mother_name: string | null;
          }>(
            `SELECT NULL::text AS stay_id,
                    p.profile_id::text,
                    p.first_name,
                    p.last_name,
                    TRIM(COALESCE(p.citizenship_country, '')) AS citizenship_country,
                    p.tckn_encrypted,
                    p.passport_encrypted,
                    TO_CHAR(p.birth_date, 'YYYY-MM-DD') AS birth_date,
                    p.gender,
                    p.father_name,
                    p.mother_name
               FROM public.golden_profile p
              WHERE p.tenant_id = $1::uuid
                AND p.profile_id = $2::uuid
              LIMIT 1`,
            [tenantUuid, cur.primary_profile_id],
          );
          occupantSourceRows = primaryFallbackRes.rows;
        }

        const kbsRoomMoveGuests: KbsGuestInfo[] = [];
        for (const occ of occupantSourceRows) {
          const decryptedId = (
            (await decryptProfileIdentityFieldTx(this.driver, client, {
              profileId: occ.profile_id,
              tenantId: tenantUuid,
              tcknEncrypted: occ.tckn_encrypted,
              passportEncrypted: occ.passport_encrypted,
            })) ?? ''
          ).trim();
          const occNatIso3 = normalizeIsoCountryToIso3(occ.citizenship_country) ?? 'TUR';
          const occGender = normalizeKbsGender(occ.gender) ?? 'M';
          const occDocType =
            occNatIso3 === 'TUR' && /^[1-9]\d{10}$/.test(decryptedId)
              ? 'TC_KIMLIK_KARTI'
              : 'YABANCI_PASAPORT';
          kbsRoomMoveGuests.push({
            profileId: occ.profile_id,
            ...(occ.stay_id ? { stayId: occ.stay_id } : {}),
            identityNumber: decryptedId,
            tcknOrPassport: decryptedId,
            documentType: occDocType,
            firstName: occ.first_name.trim(),
            lastName: occ.last_name.trim(),
            birthDate: occ.birth_date ?? '',
            nationalityIso3: occNatIso3,
            citizenshipCountry: occ.citizenship_country,
            gender: occGender,
            ...(occ.father_name?.trim() ? { fatherName: occ.father_name.trim() } : {}),
            ...(occ.mother_name?.trim() ? { motherName: occ.mother_name.trim() } : {}),
          });
        }

        const odaSeqRes = await client.query<{ next_seq: string }>(
          `SELECT nextval('public.kbs_event_seq')::text AS next_seq`,
        );
        const odaEventSeq = Number(odaSeqRes.rows[0]!.next_seq);
        const primaryMoveGuest = kbsRoomMoveGuests[0];
        const moveTimestampIso = new Date().toISOString();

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
            `KBS-ODA-${reservationId}-${resolvedTargetUnitId}-${businessDate}-${odaEventSeq}`,
            JSON.stringify({
              eventType: 'KBS_ODA_DEGISIKLIGI',
              reservationId,
              pnrCode: cur.pnr_code,
              fromUnitId: cur.assigned_unit_id,
              fromUnitNumber: oldUnitNumRes.rows[0]?.unit_number ?? null,
              toUnitId: resolvedTargetUnitId,
              toUnitNumber: targetUnit.unit_number,
              roomNumber: targetUnit.unit_number,
              eventTimestampIso: moveTimestampIso,
              ...(targetBlockRes.rows[0]?.kbs_tesis_kodu?.trim()
                ? { facilityCode: targetBlockRes.rows[0].kbs_tesis_kodu.trim() }
                : {}),
              jurisdiction: kbsTarget === 'KBS_JANDARMA' ? 'JANDARMA' : 'EGM_POLIS',
              businessDate,
              reason: opts?.reason ?? null,
              guests: kbsRoomMoveGuests,
              ...(primaryMoveGuest ? { occupant: primaryMoveGuest } : {}),
            }),
          ],
        );
      }

      // O-P2-6: Record non-overlapping split-night stay segments with actual Decimal nightly_rate_try.
      // Remove any future segments for this reservation starting on/after splitDate and truncate any
      // active segment spanning splitDate so repeated mid-stay moves stay 100% GiST-compliant.
      await client.query(
        `DELETE FROM public.reservation_stay_segment
          WHERE tenant_id = $1::uuid
            AND reservation_id = $2::uuid
            AND segment_start >= $3::date`,
        [tenantUuid, reservationId, splitDate],
      );
      await client.query(
        `UPDATE public.reservation_stay_segment
            SET segment_end = $3::date
          WHERE tenant_id = $1::uuid
            AND reservation_id = $2::uuid
            AND segment_start < $3::date
            AND segment_end > $3::date`,
        [tenantUuid, reservationId, splitDate],
      );

      const priorSegCountRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.reservation_stay_segment
          WHERE tenant_id = $1::uuid
            AND reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      const hasPriorSegments = Number(priorSegCountRes.rows[0]?.cnt ?? 0) > 0;

      if (!hasPriorSegments && cur.assigned_unit_id && splitDate > nextArrivalDate) {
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

      // Post explicit one-time upgrade fee to W1 folio ONLY when charging via explicit fee (never double-charged with agreed_total_try)
      if (chargeViaExplicitFolioFee && adjustmentMoney.toKurus() > 0n) {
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

      const full = await client.query<
        Omit<ReservationLifecycleRow, 'guest_tckn_or_passport'> & {
          readonly tckn_encrypted: string | null;
          readonly passport_encrypted: string | null;
          readonly key_version: number | null;
        }
      >(
        `SELECT r.reservation_id, r.tenant_id, r.pnr_code, r.primary_profile_id,
                p.first_name AS guest_first_name, p.last_name AS guest_last_name,
                TRIM(p.citizenship_country) AS guest_citizenship,
                p.tckn_encrypted, p.passport_encrypted, p.key_version,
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

      const hydrated = await this.hydrateReservationIdentityTx(client, tenantUuid, full.rows);
      return {
        reservation: hydrated[0]!,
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
    opts?: TransitionReservationStatusOptions,
  ): Promise<ReservationLifecycleRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) =>
      this.transitionReservationStatusTx(client, tenantUuid, reservationId, nextStatus, opts),
    );
  }

  public async transitionReservationStatusTx(
    client: DatabaseQueryClient,
    tenantUuid: string,
    reservationId: string,
    nextStatus: 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED' | 'NO_SHOW' | 'CONFIRMED',
    opts?: TransitionReservationStatusOptions,
  ): Promise<ReservationLifecycleRow> {
      const curRes = await client.query<{
        pnr_code: string;
        primary_profile_id: string;
        assigned_unit_id: string | null;
        rate_plan_id: string | null;
        agreed_total_try: string;
        agreed_nightly_breakdown_jsonb: readonly StayNightlyBreakdownItem[] | null;
        reservation_status: string;
        arrival_date: string;
        departure_date: string;
        first_name: string;
        last_name: string;
        citizenship_country: string;
        tckn_encrypted: string | null;
        passport_encrypted: string | null;
        key_version: number | null;
        birth_date: string | null;
        gender: string | null;
        identity_doc_type: string;
        father_name: string | null;
        mother_name: string | null;
      }>(
        `SELECT r.pnr_code,
                r.primary_profile_id,
                r.assigned_unit_id,
                r.rate_plan_id::text,
                COALESCE(r.agreed_total_try, 0)::text AS agreed_total_try,
                r.agreed_nightly_breakdown_jsonb,
                r.reservation_status,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                p.first_name,
                p.last_name,
                TRIM(p.citizenship_country) AS citizenship_country,
                p.tckn_encrypted,
                p.passport_encrypted,
                p.key_version,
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

      // P0-18: Enforce explicit finite-state transition matrix
      assertValidReservationStatusTransition(cur.reservation_status, nextStatus);
      const wasInHouse = cur.reservation_status === 'CHECKED_IN';
      const isReinstateCheckOut = cur.reservation_status === 'CHECKED_OUT' && nextStatus === 'CHECKED_IN';
      const isUndoCheckIn = cur.reservation_status === 'CHECKED_IN' && nextStatus === 'CANCELLED';
      const isDepartingInHouse = wasInHouse && (nextStatus === 'CHECKED_OUT' || nextStatus === 'CANCELLED');

      const curDecryptedId = await decryptProfileIdentityFieldTx(this.driver, client, {
        profileId: cur.primary_profile_id,
        tenantId: tenantUuid,
        tcknEncrypted: cur.tckn_encrypted,
        passportEncrypted: cur.passport_encrypted,
      });

      const businessDate = await getTenantBusinessDateTx(client, tenantUuid);
      const sellerVknId = await ensureDefaultVknIdTx(client, tenantUuid);

      // Wave-15 Sprint 05 (N-P1-9): Restrict CHECKED_IN -> CANCELLED to zero-posted-nights Undo Check-In
      if (isUndoCheckIn) {
        const postedNightsRes = await client.query<{ posted_nights: number }>(
          `SELECT COUNT(*)::int AS posted_nights
             FROM public.folio_ledger_entry le
             INNER JOIN public.folio_window fw
               ON fw.folio_window_id = le.folio_window_id
              AND fw.tenant_id = le.tenant_id
            WHERE le.tenant_id = $1::uuid
              AND fw.reservation_id = $2::uuid
              AND le.trx_code = 'ROOM_NIGHT_AUDIT'
              AND TRIM(le.entry_direction) = 'D'
              AND le.reverses_entry_id IS NULL
              AND NOT EXISTS (
                SELECT 1 FROM public.folio_ledger_entry rev
                 WHERE rev.tenant_id = le.tenant_id
                   AND rev.reverses_entry_id = le.entry_id
              )`,
          [tenantUuid, reservationId],
        );
        const postedNights = Number(postedNightsRes.rows[0]?.posted_nights ?? 0);
        if (postedNights > 0) {
          throw new ReservationConflictError(
            'INVALID_RESERVATION_STATUS_TRANSITION',
            `UNDO_CHECKIN_FORBIDDEN_NIGHTS_POSTED: Cannot cancel CHECKED_IN reservation ${cur.pnr_code} after ${postedNights} room night(s) have been posted. Perform CHECKED_OUT instead.`,
          );
        }
      }

      // Wave-15 Sprint 05 (N-P1-9): Supervisor-gated same-day CHECKED_OUT -> CHECKED_IN (Reinstate Check-Out)
      if (isReinstateCheckOut) {
        if (!opts?.reinstateCheckOut) {
          throw new ReservationConflictError(
            'INVALID_RESERVATION_STATUS_TRANSITION',
            `REINSTATE_CHECKOUT_SUPERVISOR_REQUIRED: Reinstating CHECKED_OUT reservation ${cur.pnr_code} requires reinstateCheckOut=true and supervisor authorization.`,
          );
        }
        const rawActorId = opts.actorUserId?.trim() || null;
        if (!rawActorId) {
          throw new ReservationConflictError(
            'INVALID_RESERVATION_STATUS_TRANSITION',
            `REINSTATE_CHECKOUT_SUPERVISOR_REQUIRED: Reinstating CHECKED_OUT reservation ${cur.pnr_code} requires an authenticated supervisor actorUserId.`,
          );
        }
        const staffRes = UUID_REGEX.test(rawActorId)
          ? await client.query<{ user_id: string; role_code: string }>(
              `SELECT user_id::text, role_code FROM public.iam_staff_user
                WHERE tenant_id = $1::uuid AND user_id = $2::uuid AND is_active = true
                LIMIT 1`,
              [tenantUuid, rawActorId],
            )
          : await client.query<{ user_id: string; role_code: string }>(
              `SELECT user_id::text, role_code FROM public.iam_staff_user
                WHERE tenant_id = $1::uuid AND LOWER(username) = LOWER($2) AND is_active = true
                LIMIT 1`,
              [tenantUuid, rawActorId],
            );
        const staffRow = staffRes.rows[0] ?? null;
        if (!staffRow || !REINSTATE_CHECKOUT_SUPERVISOR_ROLES.has(staffRow.role_code.trim().toUpperCase())) {
          throw new ReservationConflictError(
            'INVALID_RESERVATION_STATUS_TRANSITION',
            `REINSTATE_CHECKOUT_INSUFFICIENT_ROLE: Staff actor '${rawActorId}' is not authorized to reinstate CHECKED_OUT reservation ${cur.pnr_code}.`,
          );
        }
        if (businessDate > cur.departure_date) {
          throw new ReservationConflictError(
            'INVALID_RESERVATION_STATUS_TRANSITION',
            `REINSTATE_CHECKOUT_SAME_DAY_ONLY: Cannot reinstate ${cur.pnr_code} after business date rolled past departure (${cur.departure_date} < ${businessDate}).`,
          );
        }
        if (businessDate < cur.departure_date) {
          const sameDayHkRes = cur.assigned_unit_id
            ? await client.query<{ cnt: number }>(
                `SELECT COUNT(*)::int AS cnt
                   FROM public.hk_room_cleaning_task
                  WHERE tenant_id = $1::uuid
                    AND unit_id = $2::uuid
                    AND business_date = $3::date`,
                [tenantUuid, cur.assigned_unit_id, businessDate],
              )
            : { rows: [{ cnt: 0 }] };
          if (Number(sameDayHkRes.rows[0]?.cnt ?? 0) === 0) {
            throw new ReservationConflictError(
              'INVALID_RESERVATION_STATUS_TRANSITION',
              `REINSTATE_CHECKOUT_SAME_DAY_ONLY: Reservation ${cur.pnr_code} did not check out on current business date ${businessDate}.`,
            );
          }
        }
      }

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
          block_code: string | null;
        }>(
          `SELECT u.unit_number, u.fo_occupancy_status, u.hk_condition_status,
                  b.kbs_tesis_kodu, b.kbs_authority_type, b.block_code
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
        if (isReinstateCheckOut) {
          if (unit.fo_occupancy_status !== 'VACANT') {
            throw new ReservationConflictError(
              'UNIT_OVERLAP_CONFLICT',
              `REINSTATE_CHECKOUT_ROOM_NOT_VACANT: Unit ${unit.unit_number} is ${unit.fo_occupancy_status} and cannot be reinstated.`,
            );
          }
          const activeOtherRes = await client.query<{ pnr_code: string }>(
            `SELECT pnr_code
               FROM public.reservation_master
              WHERE tenant_id = $1::uuid
                AND assigned_unit_id = $2::uuid
                AND reservation_id <> $3::uuid
                AND reservation_status = 'CHECKED_IN'
              LIMIT 1`,
            [tenantUuid, cur.assigned_unit_id, reservationId],
          );
          if (activeOtherRes.rows[0]) {
            throw new ReservationConflictError(
              'UNIT_OVERLAP_CONFLICT',
              `REINSTATE_CHECKOUT_ROOM_OCCUPIED: Unit ${unit.unit_number} is currently occupied by ${activeOtherRes.rows[0].pnr_code}.`,
            );
          }
        } else if (unit.hk_condition_status !== 'INSPECTED' && !opts?.overrideDirtyCheckIn) {
          throw new Error(
            `ROOM_NOT_INSPECTED_FOR_CHECKIN: Unit ${unit.unit_number} is ${unit.hk_condition_status} (must be INSPECTED or supervisor overrideDirtyCheckIn=true).`,
          );
        }

        // 2. Update profile with any supplied KBS 1774 fields & validate completeness via KbsNotificationPayloadSchema
        const effectiveId = opts?.tcknOrPassport?.trim() || curDecryptedId?.trim() || '';
        const effectiveCountry = (opts?.citizenshipCountry?.trim().toUpperCase().slice(0, 2) || cur.citizenship_country || '').trim();
        const effectiveBirthDate =
          (opts?.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.birthDate.trim()) ? opts.birthDate.trim() : null) ||
          cur.birth_date;
        const effectiveGender = normalizeKbsGender(opts?.gender) ?? normalizeKbsGender(cur.gender);
        const effectiveFather = opts?.fatherName?.trim() || cur.father_name || null;
        const effectiveMother = opts?.motherName?.trim() || cur.mother_name || null;

        if (opts?.tcknOrPassport || opts?.citizenshipCountry || opts?.birthDate || opts?.fatherName || opts?.motherName || opts?.gender) {
          const suppliedDoc = opts?.tcknOrPassport?.trim() || null;
          const encrypted = suppliedDoc
            ? await encryptProfileIdentityFieldsTx(this.driver, client, {
                profileId: cur.primary_profile_id,
                tenantId: tenantUuid,
                rawDocument: suppliedDoc,
                identityDocType: effectiveCountry === 'TR' ? 'TCKK' : 'PASSPORT',
              })
            : null;
          await client.query(
            `UPDATE public.golden_profile
             SET tckn_or_passport = CASE WHEN $3::text IS NOT NULL THEN NULL ELSE tckn_or_passport END,
                 tckn_encrypted = COALESCE($4, tckn_encrypted),
                 passport_encrypted = COALESCE($5, passport_encrypted),
                 identity_doc_blind_index = COALESCE($3, identity_doc_blind_index),
                 key_version = COALESCE($6, key_version),
                 citizenship_country = COALESCE($7, citizenship_country),
                 birth_date = COALESCE($8::date, birth_date),
                 father_name = COALESCE($9, father_name),
                 mother_name = COALESCE($10, mother_name),
                 gender = COALESCE($11, gender)
             WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
            [
              tenantUuid,
              cur.primary_profile_id,
              encrypted?.identityDocBlindIndex ?? null,
              encrypted?.tcknEncrypted ?? null,
              encrypted?.passportEncrypted ?? null,
              encrypted?.keyVersion ?? null,
              opts?.citizenshipCountry?.trim().toUpperCase().slice(0, 2) || null,
              effectiveBirthDate,
              effectiveFather,
              effectiveMother,
              effectiveGender,
            ],
          );
        }

        const effectiveNationalityIso3 = normalizeIsoCountryToIso3(effectiveCountry);
        const effectiveFacilityCode = unit.kbs_tesis_kodu?.trim() ?? '';
        const girisFacilityDeadLetter = kbsMissingFacilityDetail(effectiveFacilityCode, unit.block_code);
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
        if (missingKbsFields.length > 0) {
          throw new KbsIncompleteIdentityError([
            `KBS_1774_REQUIRED_FIELDS_MISSING: Missing mandatory KBS 1774 fields: ${missingKbsFields.join(', ')}`,
          ]);
        }

        const kbsGirisCheck = kbsSchemaForFacility(effectiveFacilityCode).safeParse({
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

        // 3. Ensure W1 folio & primary occupant row exist with exact completed months from DOB relative to arrival_date
        const completedMonthsAtArrival = computeCompletedMonthsFromIso(effectiveBirthDate, cur.arrival_date);
        const w1 = await ensureReservationWindow1Tx(client, tenantUuid, reservationId, cur.primary_profile_id);
        await client.query(
          `INSERT INTO public.reservation_stay_occupant (
             stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
             reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
             completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status, business_date
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date,
             $7::uuid, $8::uuid, $5::date, $6::date,
             $11::smallint, $9::uuid, 'QUEUED', 'IN_HOUSE', $10::date
           )
           ON CONFLICT (tenant_id, reservation_id, profile_id) DO UPDATE SET
             unit_id = EXCLUDED.unit_id,
             completed_months_at_ref = COALESCE(EXCLUDED.completed_months_at_ref, public.reservation_stay_occupant.completed_months_at_ref),
             occupant_status = 'IN_HOUSE',
             kbs_arrival_status = 'QUEUED'`,
          [
            crypto.randomUUID(),
            tenantUuid,
            sellerVknId,
            cur.assigned_unit_id,
            cur.arrival_date,
            cur.departure_date,
            reservationId,
            cur.primary_profile_id,
            w1.folioWindowId,
            businessDate,
            completedMonthsAtArrival,
          ],
        );

        // 4. Enqueue canonical KbsNotificationPayloadSchema rows in public.integration_transactional_outbox
        //    for PRIMARY + ALL companion occupants in public.reservation_stay_occupant (Law 1774 KBS).
        //    Wave-15 Sprint 04 (O-P1-9): Per-event sequence idempotency keys so reinstated stays re-report to KBS.
        const kbsTarget = inferredJurisdiction === 'JANDARMA' ? 'KBS_JANDARMA' : 'KBS_EGM';
        const girisSeqRes = await client.query<{ next_seq: string }>(
          `SELECT nextval('public.kbs_event_seq')::text AS next_seq`,
        );
        const girisEventSeq = Number(girisSeqRes.rows[0]!.next_seq);
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status, last_error_detail
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::jsonb,
             CASE WHEN $7::text IS NULL THEN 'PENDING' ELSE 'DEAD_LETTER' END, $7::text
           )
           ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
          [
            crypto.randomUUID(),
            tenantUuid,
            sellerVknId,
            kbsTarget,
            `KBS-GIRIS-${reservationId}-${girisEventSeq}`,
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
            girisFacilityDeadLetter,
          ],
        );

        // Emit KBS_GIRIS for all non-primary companion/sharer occupants in reservation_stay_occupant
        const companionRowsRes = await client.query<{
          stay_id: string;
          profile_id: string;
          first_name: string;
          last_name: string;
          citizenship_country: string;
          tckn_encrypted: string | null;
          passport_encrypted: string | null;
          birth_date: string | null;
          gender: string | null;
          father_name: string | null;
          mother_name: string | null;
        }>(
          `SELECT o.stay_id::text,
                  o.profile_id::text,
                  p.first_name,
                  p.last_name,
                  TRIM(p.citizenship_country) AS citizenship_country,
                  p.tckn_encrypted,
                  p.passport_encrypted,
                  TO_CHAR(p.birth_date, 'YYYY-MM-DD') AS birth_date,
                  p.gender,
                  p.father_name,
                  p.mother_name
             FROM public.reservation_stay_occupant o
             INNER JOIN public.golden_profile p ON p.profile_id = o.profile_id
            WHERE o.tenant_id = $1::uuid
              AND o.reservation_id = $2::uuid
              AND o.profile_id <> $3::uuid
              AND o.occupant_status NOT IN ('CHECKED_OUT', 'CANCELLED', 'VOIDED', 'NO_SHOW')`,
          [tenantUuid, reservationId, cur.primary_profile_id],
        );

        if (companionRowsRes.rows.length > 0) {
          await client.query(
            `UPDATE public.reservation_stay_occupant
                SET unit_id = $3::uuid,
                    occupant_status = 'IN_HOUSE',
                    kbs_arrival_status = 'QUEUED'
              WHERE tenant_id = $1::uuid
                AND reservation_id = $2::uuid
                AND profile_id <> $4::uuid
                AND occupant_status NOT IN ('CHECKED_OUT', 'CANCELLED', 'VOIDED', 'NO_SHOW')`,
            [tenantUuid, reservationId, cur.assigned_unit_id, cur.primary_profile_id],
          );

          for (const comp of companionRowsRes.rows) {
            const compId = (
              (await decryptProfileIdentityFieldTx(this.driver, client, {
                profileId: comp.profile_id,
                tenantId: tenantUuid,
                tcknEncrypted: comp.tckn_encrypted,
                passportEncrypted: comp.passport_encrypted,
              })) ?? ''
            ).trim();
            const compCountry = (comp.citizenship_country || '').trim();
            const compNatIso3 = normalizeIsoCountryToIso3(compCountry);
            const compGender = normalizeKbsGender(comp.gender);
            const compBirthDate = comp.birth_date;
            const compDocType =
              compNatIso3 === 'TUR' && /^[1-9]\d{10}$/.test(compId)
                ? 'TC_KIMLIK_KARTI'
                : 'YABANCI_PASAPORT';
            const compMissing: string[] = [];
            if (!comp.first_name?.trim()) compMissing.push('first_name');
            if (!comp.last_name?.trim()) compMissing.push('last_name');
            if (!compNatIso3) compMissing.push('citizenship_country');
            if (!compId) compMissing.push('tckn_or_passport');
            if (!compBirthDate) compMissing.push('birth_date');
            if (!compGender) compMissing.push('gender');
            if (compMissing.length > 0) {
              throw new KbsIncompleteIdentityError([
                `KBS_1774_COMPANION_REQUIRED_FIELDS_MISSING(${comp.profile_id}): ${compMissing.join(', ')}`,
              ]);
            }
            const compKbsCheck = kbsSchemaForFacility(effectiveFacilityCode).safeParse({
              eventType: 'GIRIS',
              identityNumber: compId,
              documentType: compDocType,
              firstName: comp.first_name.trim(),
              lastName: comp.last_name.trim(),
              birthDate: compBirthDate,
              nationalityIso3: compNatIso3,
              gender: compGender,
              roomNumber: unit.unit_number,
              eventTimestampIso: new Date().toISOString(),
              facilityCode: effectiveFacilityCode,
              jurisdiction: inferredJurisdiction,
              reservationId,
              pnrCode: cur.pnr_code,
              ...(comp.father_name?.trim() ? { fatherName: comp.father_name.trim() } : {}),
              ...(comp.mother_name?.trim() ? { motherName: comp.mother_name.trim() } : {}),
              arrivalDate: cur.arrival_date,
              departureDate: cur.departure_date,
              businessDate,
            });
            if (!compKbsCheck.success) {
              throw new KbsIncompleteIdentityError([
                `KBS_1774_COMPANION_REQUIRED_FIELDS_MISSING(${comp.profile_id})`,
                ...compKbsCheck.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
              ]);
            }
            await client.query(
              `INSERT INTO public.integration_transactional_outbox (
                 outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
                 payload_jsonb, delivery_status, last_error_detail
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::jsonb,
                 CASE WHEN $7::text IS NULL THEN 'PENDING' ELSE 'DEAD_LETTER' END, $7::text
               )
               ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
              [
                crypto.randomUUID(),
                tenantUuid,
                sellerVknId,
                kbsTarget,
                `KBS-GIRIS-${reservationId}-${comp.profile_id}-${girisEventSeq}`,
                JSON.stringify({
                  ...compKbsCheck.data,
                  unitId: cur.assigned_unit_id,
                  unitNumber: unit.unit_number,
                  occupant: {
                    profileId: comp.profile_id,
                    firstName: comp.first_name,
                    lastName: comp.last_name,
                    citizenshipCountry: compCountry,
                    tcknOrPassport: compId,
                    birthDate: compBirthDate,
                    gender: compGender,
                    fatherName: comp.father_name ?? null,
                    motherName: comp.mother_name ?? null,
                  },
                }),
                girisFacilityDeadLetter,
              ],
            );
          }
        }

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
        // Evaluate Early-Departure policy when checking out strictly before departure_date
        if (businessDate < cur.departure_date) {
          const postedRes = await client.query<{ posted_room_try: string }>(
            `SELECT COALESCE(SUM(le.gross_amount_try), 0)::numeric(18,2)::text AS posted_room_try
             FROM public.folio_window fw
             INNER JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
             WHERE fw.tenant_id = $1::uuid
               AND fw.reservation_id = $2::uuid
               AND TRIM(le.entry_direction) = 'D'
               AND le.trx_code = 'ROOM_NIGHT_AUDIT'`,
            [tenantUuid, reservationId],
          );
          const postedRoomDec = toDecimal(postedRes.rows[0]?.posted_room_try ?? '0.00');
          const agreedTotalDec = toDecimal(cur.agreed_total_try ?? '0.00');
          const totalStayMs = Date.parse(`${cur.departure_date}T00:00:00Z`) - Date.parse(`${cur.arrival_date}T00:00:00Z`);
          const totalNights = Math.max(1, Math.round(totalStayMs / 86_400_000));
          const effCutoffIso = businessDate > cur.arrival_date ? businessDate : cur.arrival_date;
          const unusedMs = Date.parse(`${cur.departure_date}T00:00:00Z`) - Date.parse(`${effCutoffIso}T00:00:00Z`);
          const unusedNights = Math.max(1, Math.round(unusedMs / 86_400_000));

          const rpPolRes = cur.rate_plan_id
            ? await client.query<{
                rate_plan_code: string;
                policy_code: string | null;
                late_cancel_penalty_type: string | null;
                late_cancel_penalty_val: string | null;
              }>(
                `SELECT rp.rate_plan_code,
                        cp.policy_code,
                        cp.late_cancel_penalty_type,
                        cp.late_cancel_penalty_val::text
                 FROM public.rms_rate_plan rp
                 LEFT JOIN public.cancellation_deposit_policy cp ON cp.policy_id = rp.cancel_policy_id
                 WHERE rp.tenant_id = $1::uuid AND rp.rate_plan_id = $2::uuid
                 LIMIT 1`,
                [tenantUuid, cur.rate_plan_id],
              )
            : { rows: [] };
          const rpPol = rpPolRes.rows[0];
          const rpCodeUp = (rpPol?.rate_plan_code ?? '').toUpperCase();
          const polCodeUp = (rpPol?.policy_code ?? '').toUpperCase();
          const hasNonRefundOrEarlyPolicy =
            polCodeUp.startsWith('NR') ||
            polCodeUp.includes('NON_REFUND') ||
            polCodeUp.includes('NONREFUND') ||
            polCodeUp.includes('EARLY_DEP') ||
            rpCodeUp.startsWith('NR') ||
            rpCodeUp.includes('NON_REFUND') ||
            rpCodeUp.includes('NONREFUND');

          const remainingUnpostedDec = Decimal.max(new Decimal(0), agreedTotalDec.minus(postedRoomDec));
          let penaltyDec = new Decimal(0);
          let policyOutcome = 'UNPOSTED_NIGHTS_ADJUSTED';

          if (!opts?.waiveEarlyDeparturePenalty && opts?.earlyDeparturePenaltyTry !== undefined && Number(opts.earlyDeparturePenaltyTry) > 0) {
            penaltyDec = toDecimal(opts.earlyDeparturePenaltyTry).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
            policyOutcome = 'EXPLICIT_PENALTY_POSTED';
          } else if (!opts?.waiveEarlyDeparturePenalty && (opts?.applyEarlyDeparturePolicy === true || hasNonRefundOrEarlyPolicy)) {
            const pType = (rpPol?.late_cancel_penalty_type ?? 'ONE_NIGHT').toUpperCase();
            if (pType === 'FULL_STAY') {
              penaltyDec = remainingUnpostedDec;
            } else if (pType === 'FIXED_TRY' || pType === 'FLAT') {
              penaltyDec = Decimal.min(remainingUnpostedDec, toDecimal(rpPol?.late_cancel_penalty_val ?? '0'));
            } else if (pType === 'PERCENT' || pType === 'PERCENTAGE') {
              penaltyDec = remainingUnpostedDec
                .times(toDecimal(rpPol?.late_cancel_penalty_val ?? '0').dividedBy(100))
                .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
            } else {
              const firstUnpostedItem = Array.isArray(cur.agreed_nightly_breakdown_jsonb)
                ? cur.agreed_nightly_breakdown_jsonb.find((it) => it.stayDate >= effCutoffIso)
                : null;
              const oneNightDec = firstUnpostedItem
                ? toDecimal(firstUnpostedItem.rateTry)
                : agreedTotalDec.dividedBy(totalNights).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
              penaltyDec = Decimal.min(remainingUnpostedDec, oneNightDec);
            }
            if (penaltyDec.gt(0)) {
              policyOutcome = 'EARLY_DEPARTURE_PENALTY_POSTED';
            }
          }

          if (penaltyDec.gt(0)) {
            const w1 = await ensureReservationWindow1Tx(client, tenantUuid, reservationId, cur.primary_profile_id);
            // Wave-15 Sprint 04 (O-P2-15): Read tenant early_departure_penalty_kdv_pct policy
            // (supports 0% statutory compensation / tazminat or configured KDV rate).
            const earlyDepKdvRes = await client.query<{ early_departure_penalty_kdv_pct: string | null }>(
              `SELECT early_departure_penalty_kdv_pct::text
                 FROM public.resort_tenant_campus
                WHERE tenant_id = $1::uuid
                LIMIT 1`,
              [tenantUuid],
            );
            const rawEarlyDepKdv = earlyDepKdvRes.rows[0]?.early_departure_penalty_kdv_pct;
            const earlyDepOverrideKdv =
              rawEarlyDepKdv !== null && rawEarlyDepKdv !== undefined
                ? normalizeStatutoryKdvPct(Number(rawEarlyDepKdv))
                : undefined;
            await postBalancedFolioChargeTx(client, tenantUuid, {
              folioWindowId: w1.folioWindowId,
              sellerVknId: w1.sellerVknId,
              unitId: cur.assigned_unit_id,
              businessDate,
              trxCode: 'EARLY_DEPARTURE_FEE',
              grossAmountTry: penaltyDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
              applyAccommodationTax: false,
              ...(earlyDepOverrideKdv !== undefined ? { overrideKdvPct: earlyDepOverrideKdv } : {}),
              referenceNo: cur.pnr_code,
            });
          } else {
            const stayedBreakdown = Array.isArray(cur.agreed_nightly_breakdown_jsonb)
              ? cur.agreed_nightly_breakdown_jsonb.filter((it) => it.stayDate < effCutoffIso)
              : null;
            const adjustedTotalDec = postedRoomDec.gt(0)
              ? Decimal.min(agreedTotalDec, postedRoomDec)
              : new Decimal(0);
            if (opts?.waiveEarlyDeparturePenalty) {
              policyOutcome = 'WAIVED_ADJUSTED_TO_STAYED_NIGHTS';
            }
            await client.query(
              `UPDATE public.reservation_master
               SET agreed_total_try = $3::numeric(18,2),
                   agreed_nightly_breakdown_jsonb = COALESCE($4::jsonb, agreed_nightly_breakdown_jsonb)
               WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
              [
                tenantUuid,
                reservationId,
                adjustedTotalDec.toFixed(2),
                stayedBreakdown ? JSON.stringify(stayedBreakdown) : null,
              ],
            );
          }

          await recordLifecycleAuditEventTx(client, tenantUuid, {
            actorUserId: opts?.actorUserId,
            actionType: 'EARLY_DEPARTURE_ADJUSTMENT',
            aggregateId: reservationId,
            reasonCode: penaltyDec.gt(0) ? 'EARLY_DEPARTURE_PENALTY' : 'EARLY_DEPARTURE_FLEX',
            diffPayload: {
              pnrCode: cur.pnr_code,
              businessDate,
              scheduledDepartureDate: cur.departure_date,
              unusedNights,
              postedRoomTry: postedRoomDec.toFixed(2),
              originalAgreedTotalTry: agreedTotalDec.toFixed(2),
              penaltyPostedTry: penaltyDec.toFixed(2),
              policyOutcome,
            },
          });
        }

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

        // Wave-15 Sprint 02 (O-P1-5): Check open balance PER WINDOW / PER VKN and transfer city-ledger
        // balances under each window's own folio_window_id and seller_vkn_id (never collapsing into Window 1).
        const winBalRes = await client.query<{
          folio_window_id: string;
          window_number: number;
          seller_vkn_id: string;
          balance_try: string;
        }>(
          `SELECT fw.folio_window_id::text,
                  fw.window_number,
                  fw.seller_vkn_id::text,
                  COALESCE(SUM(
                    CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                         THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                         ELSE 0 END
                  ), 0)::numeric(18,2)::text AS balance_try
           FROM public.folio_window fw
           LEFT JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
           WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid
           GROUP BY fw.folio_window_id, fw.window_number, fw.seller_vkn_id
           ORDER BY fw.window_number ASC`,
          [tenantUuid, reservationId],
        );
        const openWindows = winBalRes.rows
          .map((row) => ({
            folioWindowId: row.folio_window_id,
            windowNumber: Number(row.window_number),
            sellerVknId: row.seller_vkn_id,
            balanceTry: Number(row.balance_try ?? '0'),
          }))
          .filter((w) => w.balanceTry > 0.005);

        if (openWindows.length > 0) {
          const totalOpenBal = openWindows.reduce((acc, w) => acc + w.balanceTry, 0);
          if (opts?.allowCityLedgerTransfer && opts?.targetCariId) {
            for (const ow of openWindows) {
              await postCityLedgerTransferTx(client, tenantUuid, {
                folioWindowId: ow.folioWindowId,
                sellerVknId: ow.sellerVknId,
                unitId: cur.assigned_unit_id,
                businessDate,
                amountTry: ow.balanceTry,
                targetCariId: opts.targetCariId,
              });
            }
          } else if (!opts?.allowOpenBalance) {
            const detail = openWindows
              .map((w) => `W${w.windowNumber}=${w.balanceTry.toFixed(2)}`)
              .join(', ');
            throw new Error(
              `FOLIO_BALANCE_OPEN: Unsettled balance of ${totalOpenBal.toFixed(2)} TRY (${detail}) must be paid before checkout.`,
            );
          }
        }
      }

      if (nextStatus === 'CANCELLED' || nextStatus === 'NO_SHOW') {
        const reason = opts?.cancellationReason?.trim() || null;
        const penaltyDec = Number.isFinite(Number(opts?.cancellationPenaltyTry))
          ? Decimal.max(new Decimal(0), toDecimal(opts!.cancellationPenaltyTry!).toDecimalPlaces(2, Decimal.ROUND_HALF_UP))
          : new Decimal(0);
        const penalty = penaltyDec.toFixed(2);
        await client.query(
          `UPDATE public.reservation_master
           SET reservation_status = $3,
               cancellation_reason = COALESCE($4, cancellation_reason),
               cancellation_penalty_try = $5,
               cancelled_at = NOW()
           WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
          [tenantUuid, reservationId, nextStatus, reason, penalty],
        );
        // P0-18: Post cancellation/no-show penalty atomically into Window 1 inside the same TX
        if (penaltyDec.gt(0)) {
          const w1 = await ensureReservationWindow1Tx(client, tenantUuid, reservationId, cur.primary_profile_id);
          await postBalancedFolioChargeTx(client, tenantUuid, {
            folioWindowId: w1.folioWindowId,
            sellerVknId: w1.sellerVknId,
            unitId: cur.assigned_unit_id,
            businessDate,
            trxCode: nextStatus === 'NO_SHOW' ? 'NO_SHOW_PENALTY' : 'CANCELLATION_PENALTY',
            grossAmountTry: penalty,
            applyAccommodationTax: false,
            referenceNo: cur.pnr_code,
          });
        }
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
          if (isReinstateCheckOut) {
            await recordLifecycleAuditEventTx(client, tenantUuid, {
              actorUserId: opts?.actorUserId,
              actionType: 'REINSTATE_CHECKOUT',
              aggregateId: reservationId,
              reasonCode: opts?.reinstateReason?.trim() || 'SUPERVISOR_SAME_DAY_REINSTATE_CHECKOUT',
              diffPayload: {
                pnrCode: cur.pnr_code,
                businessDate,
                assignedUnitId: cur.assigned_unit_id,
                fromStatus: 'CHECKED_OUT',
                toStatus: 'CHECKED_IN',
              },
            });
          }
        } else if (isDepartingInHouse) {
          // P0-18: ANY departure from CHECKED_IN/IN_HOUSE (CHECKED_OUT or CANCELLED) MUST mark room VACANT + DIRTY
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
            `Departure clean after ${nextStatus.toLowerCase()} of in-house stay ${cur.pnr_code}`,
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

      if (isDepartingInHouse) {
        // P0-18: Fetch all active occupants BEFORE updating status so KBS_CIKIS is emitted for ALL occupants
        const departingCompanionsRes = await client.query<{
          profile_id: string;
          first_name: string;
          last_name: string;
          citizenship_country: string;
          tckn_encrypted: string | null;
          passport_encrypted: string | null;
          birth_date: string | null;
          gender: string | null;
        }>(
          `SELECT o.profile_id::text,
                  p.first_name,
                  p.last_name,
                  TRIM(p.citizenship_country) AS citizenship_country,
                  p.tckn_encrypted,
                  p.passport_encrypted,
                  TO_CHAR(p.birth_date, 'YYYY-MM-DD') AS birth_date,
                  p.gender
             FROM public.reservation_stay_occupant o
             INNER JOIN public.golden_profile p ON p.profile_id = o.profile_id
            WHERE o.tenant_id = $1::uuid
              AND o.reservation_id = $2::uuid
              AND o.profile_id <> $3::uuid
              AND o.occupant_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW', 'CHECKED_OUT')`,
          [tenantUuid, reservationId, cur.primary_profile_id],
        );

        // Mark stay occupants CHECKED_OUT / CANCELLED, revoke all active credential_media_pass keys, enqueue KBS_CIKIS
        await client.query(
          `UPDATE public.reservation_stay_occupant
           SET occupant_status = $3,
               kbs_departure_status = 'QUEUED'
           WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
             AND occupant_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW')`,
          [tenantUuid, reservationId, nextStatus === 'CHECKED_OUT' ? 'CHECKED_OUT' : 'CANCELLED'],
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
              block_code: string | null;
            }>(
              `SELECT u.unit_number, b.kbs_tesis_kodu, b.kbs_authority_type, b.block_code
               FROM public.physical_unit u
               LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
               WHERE u.tenant_id = $1::uuid AND u.unit_id = $2::uuid
               LIMIT 1`,
              [tenantUuid, cur.assigned_unit_id],
            )
          : { rows: [] };
        const coUnit = coUnitRes.rows[0];
        const coFacilityCode = coUnit?.kbs_tesis_kodu?.trim() ?? '';
        const cikisFacilityDeadLetter = kbsMissingFacilityDetail(coFacilityCode, coUnit?.block_code);
        const coIdentity = (opts?.tcknOrPassport?.trim() || curDecryptedId?.trim() || '').trim();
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

        const kbsCikisCheck = kbsSchemaForFacility(coFacilityCode).safeParse({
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

        // Wave-15 Sprint 04 (O-P1-9): Per-event sequence idempotency keys so reinstated stays re-report KBS_CIKIS
        const cikisSeqRes = await client.query<{ next_seq: string }>(
          `SELECT nextval('public.kbs_event_seq')::text AS next_seq`,
        );
        const cikisEventSeq = Number(cikisSeqRes.rows[0]!.next_seq);

        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status, last_error_detail
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, 'KBS_CIKIS', $4, $5::jsonb,
             CASE WHEN $6::text IS NULL THEN 'PENDING' ELSE 'DEAD_LETTER' END, $6::text
           )
           ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
          [
            crypto.randomUUID(),
            tenantUuid,
            sellerVknId,
            `KBS-CIKIS-${reservationId}-${cikisEventSeq}`,
            JSON.stringify({
              ...kbsCikisCheck.data,
              unitId: cur.assigned_unit_id,
              unitNumber: kbsCikisCheck.data.roomNumber,
              checkedOutAt: kbsCikisCheck.data.eventTimestampIso,
            }),
            cikisFacilityDeadLetter,
          ],
        );

        // Emit KBS_CIKIS for every non-primary companion/sharer occupant
        for (const comp of departingCompanionsRes.rows) {
          const compId = (
            (await decryptProfileIdentityFieldTx(this.driver, client, {
              profileId: comp.profile_id,
              tenantId: tenantUuid,
              tcknEncrypted: comp.tckn_encrypted,
              passportEncrypted: comp.passport_encrypted,
            })) ?? ''
          ).trim();
          const compCountry = (comp.citizenship_country || '').trim();
          const compNatIso3 = normalizeIsoCountryToIso3(compCountry);
          const compGender = normalizeKbsGender(comp.gender);
          const compDocType =
            compNatIso3 === 'TUR' && /^[1-9]\d{10}$/.test(compId)
              ? 'TC_KIMLIK_KARTI'
              : 'YABANCI_PASAPORT';
          const compCikisCheck = kbsSchemaForFacility(coFacilityCode).safeParse({
            eventType: 'CIKIS',
            identityNumber: compId,
            documentType: compDocType,
            firstName: comp.first_name.trim(),
            lastName: comp.last_name.trim(),
            birthDate: comp.birth_date ?? '',
            nationalityIso3: compNatIso3 ?? '',
            gender: compGender ?? '',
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
          if (!compCikisCheck.success) {
            throw new KbsIncompleteIdentityError([
              `KBS_1774_COMPANION_REQUIRED_FIELDS_MISSING(${comp.profile_id})`,
              ...compCikisCheck.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
            ]);
          }
          await client.query(
            `INSERT INTO public.integration_transactional_outbox (
               outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
               payload_jsonb, delivery_status, last_error_detail
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, 'KBS_CIKIS', $4, $5::jsonb,
               CASE WHEN $6::text IS NULL THEN 'PENDING' ELSE 'DEAD_LETTER' END, $6::text
             )
             ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
            [
              crypto.randomUUID(),
              tenantUuid,
              sellerVknId,
              `KBS-CIKIS-${reservationId}-${comp.profile_id}-${cikisEventSeq}`,
              JSON.stringify({
                ...compCikisCheck.data,
                unitId: cur.assigned_unit_id,
                unitNumber: compCikisCheck.data.roomNumber,
                occupantProfileId: comp.profile_id,
                checkedOutAt: compCikisCheck.data.eventTimestampIso,
              }),
              cikisFacilityDeadLetter,
            ],
          );
        }
      }

      const full = await client.query<
        Omit<ReservationLifecycleRow, 'guest_tckn_or_passport'> & {
          readonly tckn_encrypted: string | null;
          readonly passport_encrypted: string | null;
          readonly key_version: number | null;
        }
      >(
        `SELECT r.reservation_id, r.tenant_id, r.pnr_code, r.primary_profile_id,
                p.first_name AS guest_first_name, p.last_name AS guest_last_name,
                TRIM(p.citizenship_country) AS guest_citizenship,
                p.tckn_encrypted, p.passport_encrypted, p.key_version,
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
      const hydrated = await this.hydrateReservationIdentityTx(client, tenantUuid, full.rows);
      return hydrated[0]!;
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

      const boardBasisCode = r.board_basis_code?.trim();
      if (!boardBasisCode) {
        throw new Error(`RESERVATION_BOARD_BASIS_REQUIRED: ${reservationId}`);
      }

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
          mediaType, uidHex, nextSeq, boardBasisCode.slice(0, 16),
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
           AND r.reservation_status = ANY($3::text[])
           AND r.arrival_date <= $2::date
         FOR UPDATE OF r`,
        [tenantUuid, businessDate, [...ACTIVE_PRE_ARRIVAL_STATUSES]],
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
                g.category_id::text,
                g.allocated_rooms::int,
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
      readonly categoryId?: string | null | undefined;
      readonly allocatedRooms?: number | undefined;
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
           $1::uuid, $2::uuid, NULL, 1, 'CORPORATE', $3::uuid, $4::uuid, 'OPEN'
         )`,
        [masterFolioWindowId, tenantUuid, sellerVknId, input.organizerCariId],
      );

      const groupId = crypto.randomUUID();
      const routingTpl = (input.routingTemplateCode || 'ROOM_TAX_TO_GROUP_MASTER').trim().slice(0, 32);
      const allocatedRooms = Math.max(0, Math.trunc(Number(input.allocatedRooms ?? 0) || 0));
      const ins = await client.query<GroupBlockWithMasterFolioRow>(
        `INSERT INTO public.group_block_master (
           group_id, tenant_id, group_code, group_name, organizer_cari_id,
           arrival_date, departure_date, block_status, routing_template_code, master_pm_folio_win_id,
           category_id, allocated_rooms
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5::uuid,
           $6::date, $7::date, 'DEFINITE', $8, $9::uuid,
           $10::uuid, $11::smallint
         )
         RETURNING group_id, tenant_id, group_code, group_name, organizer_cari_id,
                   TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                   TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                   block_status, routing_template_code, master_pm_folio_win_id,
                   category_id::text, allocated_rooms::int,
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
          input.categoryId && UUID_REGEX.test(input.categoryId) ? input.categoryId : null,
          allocatedRooms,
        ],
      );
      return ins.rows[0]!;
    });
  }

  public async updateGroupMasterRoutingRules(
    tenantId: string,
    groupId: string,
    input: {
      readonly routingTemplateCode?: string | undefined;
      readonly windowRouting?: Readonly<Record<string, number>> | undefined;
    },
  ): Promise<{
    readonly groupId: string;
    readonly routingTemplateCode: string;
    readonly masterFolioWindowId: string;
    readonly updatedReservationsCount: number;
    readonly windowRouting: Readonly<Record<string, number>>;
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    if (!UUID_REGEX.test(groupId)) {
      throw new Error(`INVALID_GROUP_ID: ${groupId}`);
    }
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const grpRes = await client.query<{
        group_id: string;
        routing_template_code: string;
        master_pm_folio_win_id: string | null;
        organizer_cari_id: string;
      }>(
        `SELECT group_id::text, routing_template_code, master_pm_folio_win_id::text, organizer_cari_id::text
           FROM public.group_block_master
          WHERE tenant_id = $1::uuid AND group_id = $2::uuid
          FOR UPDATE`,
        [tenantUuid, groupId],
      );
      const grp = grpRes.rows[0];
      if (!grp) throw new Error(`GROUP_BLOCK_NOT_FOUND: ${groupId}`);
      if (!grp.master_pm_folio_win_id) {
        throw new Error(`GROUP_MASTER_FOLIO_MISSING: ${groupId}`);
      }

      const nextTemplate = (
        input.routingTemplateCode?.trim() ||
        grp.routing_template_code ||
        'ROOM_TAX_TO_GROUP_MASTER'
      )
        .toUpperCase()
        .slice(0, 32);

      const normalizedRouting: Record<string, number> = {};
      if (input.windowRouting && typeof input.windowRouting === 'object') {
        for (const [k, v] of Object.entries(input.windowRouting)) {
          const code = k.trim().toUpperCase().slice(0, 32);
          const winNum = Math.trunc(Number(v));
          if (code && Number.isInteger(winNum) && winNum >= 1 && winNum <= 8) {
            normalizedRouting[code] = winNum;
          }
        }
      }
      if (Object.keys(normalizedRouting).length === 0) {
        if (nextTemplate === 'ALL_TO_GROUP_MASTER') {
          normalizedRouting['ROOM_CHARGE'] = 1;
          normalizedRouting['ACCOMMODATION'] = 1;
          normalizedRouting['FNB'] = 1;
          normalizedRouting['SPA'] = 1;
          normalizedRouting['MINIBAR'] = 1;
        } else if (nextTemplate === 'GUEST_PAYS_ALL') {
          normalizedRouting['ROOM_CHARGE'] = 2;
          normalizedRouting['ACCOMMODATION'] = 2;
          normalizedRouting['FNB'] = 2;
          normalizedRouting['SPA'] = 2;
        } else {
          normalizedRouting['ROOM_CHARGE'] = 1;
          normalizedRouting['ACCOMMODATION'] = 1;
          normalizedRouting['FNB'] = 2;
          normalizedRouting['SPA'] = 3;
        }
      }

      await client.query(
        `UPDATE public.group_block_master
            SET routing_template_code = $3
          WHERE tenant_id = $1::uuid AND group_id = $2::uuid`,
        [tenantUuid, groupId, nextTemplate],
      );

      const childRes = await client.query<{ reservation_id: string; primary_profile_id: string }>(
        `SELECT reservation_id::text, primary_profile_id::text
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND group_id = $2::uuid`,
        [tenantUuid, groupId],
      );

      const sellerVknId = await ensureDefaultVknIdTx(client, tenantUuid);
      for (const child of childRes.rows) {
        await client.query(
          `UPDATE public.reservation_master
              SET folio_routing_rules_jsonb = $3::jsonb
            WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
          [tenantUuid, child.reservation_id, JSON.stringify(normalizedRouting)],
        );
        await client.query(
          `DELETE FROM public.folio_routing_rule
            WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND group_id = $3::uuid`,
          [tenantUuid, child.reservation_id, groupId],
        );
        for (const [pattern, winNo] of Object.entries(normalizedRouting)) {
          if (winNo === 1) {
            await client.query(
              `INSERT INTO public.folio_routing_rule (
                 tenant_id, reservation_id, group_id, trx_code_pattern,
                 target_folio_window_id, target_seller_vkn_id, split_percentage
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4,
                 $5::uuid, $6::uuid, 100.00
               )`,
              [tenantUuid, child.reservation_id, groupId, pattern, grp.master_pm_folio_win_id, sellerVknId],
            );
          } else {
            const winRes = await client.query<{ folio_window_id: string }>(
              `SELECT folio_window_id::text
                 FROM public.folio_window
                WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND window_number = $3
                LIMIT 1`,
              [tenantUuid, child.reservation_id, winNo],
            );
            let targetWinId = winRes.rows[0]?.folio_window_id;
            if (!targetWinId) {
              targetWinId = crypto.randomUUID();
              await client.query(
                `INSERT INTO public.folio_window (
                   folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
                   seller_vkn_id, payer_profile_id, window_status
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4, $5,
                   $6::uuid, $7::uuid, 'OPEN'
                 )`,
                [
                  targetWinId,
                  tenantUuid,
                  child.reservation_id,
                  winNo,
                  defaultCanonicalWindowPurposeForNumber(winNo),
                  sellerVknId,
                  child.primary_profile_id,
                ],
              );
            }
            await client.query(
              `INSERT INTO public.folio_routing_rule (
                 tenant_id, reservation_id, group_id, trx_code_pattern,
                 target_folio_window_id, target_seller_vkn_id, split_percentage
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4,
                 $5::uuid, $6::uuid, 100.00
               )`,
              [tenantUuid, child.reservation_id, groupId, pattern, targetWinId, sellerVknId],
            );
          }
        }
      }

      return {
        groupId,
        routingTemplateCode: nextTemplate,
        masterFolioWindowId: grp.master_pm_folio_win_id,
        updatedReservationsCount: childRes.rows.length,
        windowRouting: normalizedRouting,
      };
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

    // Execute the ENTIRE bulk rooming list import inside ONE atomic PostgreSQL transaction
    // so any category capacity overrun or overlap rolls back 100% of child reservations.
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const grpRes = await client.query<{
        group_id: string;
        group_code: string;
        arrival_date: string;
        departure_date: string;
        master_pm_folio_win_id: string | null;
        organizer_cari_id: string;
        category_id: string | null;
        routing_template_code: string;
      }>(
        `SELECT group_id::text, group_code,
                TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                master_pm_folio_win_id::text, organizer_cari_id::text,
                category_id::text, routing_template_code
           FROM public.group_block_master
          WHERE tenant_id = $1::uuid AND group_id = $2::uuid
          FOR UPDATE`,
        [tenantUuid, groupId],
      );
      const groupHeader = grpRes.rows[0] ?? null;

      if (!groupHeader) throw new Error(`GROUP_BLOCK_NOT_FOUND: ${groupId}`);
      if (!groupHeader.master_pm_folio_win_id) {
        throw new Error(`GROUP_MASTER_FOLIO_MISSING: Group ${groupId} has no master_pm_folio_win_id`);
      }

      const masterPatterns =
        groupHeader.routing_template_code === 'ALL_TO_GROUP_MASTER'
          ? ['ROOM_CHARGE', 'ACCOMMODATION', 'FNB', 'SPA', 'MINIBAR', 'EXTRA']
          : groupHeader.routing_template_code === 'GUEST_PAYS_ALL'
            ? []
            : ['ROOM_CHARGE', 'ACCOMMODATION'];

      const reservations: ReservationLifecycleRow[] = [];
      let routingRulesCreated = 0;

      for (let idx = 0; idx < entries.length; idx++) {
        const entry = entries[idx]!;
        const arrivalDate = entry.arrivalDate?.trim() || groupHeader.arrival_date;
        const departureDate = entry.departureDate?.trim() || groupHeader.departure_date;
        const pnrSuffix = `${idx + 1}`.padStart(2, '0');
        const pnrCode = `${groupHeader.group_code.slice(0, 9)}-${pnrSuffix}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`.slice(0, 16);

        let resolvedCategoryId = entry.categoryId ?? null;
        if (!resolvedCategoryId && entry.categoryCode?.trim()) {
          const catRes = await client.query<{ category_id: string }>(
            `SELECT category_id::text
               FROM public.unit_category
              WHERE tenant_id = $1::uuid AND UPPER(category_code) = UPPER($2)
              LIMIT 1`,
            [tenantUuid, entry.categoryCode.trim()],
          );
          resolvedCategoryId = catRes.rows[0]?.category_id ?? null;
        }
        if (!resolvedCategoryId && !entry.unitId && !entry.unitNumber) {
          resolvedCategoryId = groupHeader.category_id ?? null;
        }

        const createdRes = await this.createReservationTx(client, tenantUuid, tenantId, {
          pnrCode,
          guest: entry.guest,
          groupId: groupHeader.group_id,
          unitId: entry.unitId ?? null,
          unitNumber: entry.unitNumber ?? null,
          categoryId: resolvedCategoryId,
          ratePlanId: entry.ratePlanId ?? null,
          ratePlanCode: entry.ratePlanCode ?? undefined,
          channelSourceCode: 'GROUP_BLOCK',
          arrivalDate,
          departureDate,
          adultCount: entry.adultCount ?? 2,
          boardBasisCode: entry.boardBasisCode ?? 'BB',
          agreedTotalTry: entry.agreedTotalTry ?? 0,
        });

        const w1 = await ensureReservationWindow1Tx(
          client,
          tenantUuid,
          createdRes.reservation_id,
          createdRes.primary_profile_id,
        );
        for (const pattern of masterPatterns) {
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

        reservations.push(createdRes);
      }

      return {
        groupId: groupHeader.group_id,
        masterFolioWindowId: groupHeader.master_pm_folio_win_id,
        importedCount: reservations.length,
        reservations,
        routingRulesCreated,
      };
    });
  }

  public async listB2bAllotments(tenantId: string): Promise<B2bAllotmentBlockSummaryRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = await getTenantBusinessDateTx(client, tenantUuid);
      const res = await client.query<{
        to_contract_id: string;
        contract_code: string;
        agency_code: string;
        agency_name: string;
        category_id: string;
        category_code: string;
        stay_date: string;
        allotment_type: string;
        allocated_rooms: number;
        sold_rooms: number;
        active_reservations_count: number;
        release_days_before: number;
        days_until_stay: number;
        stop_sell: boolean;
      }>(
        `SELECT b.to_contract_id::text,
                c.contract_code,
                ca.logo_arp_code AS agency_code,
                ca.legal_title AS agency_name,
                b.category_id::text,
                uc.category_code,
                TO_CHAR(b.stay_date, 'YYYY-MM-DD') AS stay_date,
                b.allotment_type,
                b.allocated_rooms::int,
                COALESCE(b.sold_rooms, 0)::int AS sold_rooms,
                COALESCE((
                  SELECT COUNT(*)::int
                    FROM public.reservation_master rm
                   WHERE rm.tenant_id = b.tenant_id
                     AND rm.agency_cari_id = c.cari_id
                     AND rm.booked_category_id = b.category_id
                     AND rm.reservation_status = ANY($3::text[])
                     AND rm.arrival_date <= b.stay_date
                     AND rm.departure_date > b.stay_date
                ), 0)::int AS active_reservations_count,
                COALESCE(c.release_days_override, b.release_days_before)::int AS release_days_before,
                (b.stay_date - $2::date)::int AS days_until_stay,
                COALESCE(b.stop_sell, false) AS stop_sell
           FROM public.b2b_allotment_daily_block b
           INNER JOIN public.b2b_tour_operator_contract c
             ON c.to_contract_id = b.to_contract_id AND c.tenant_id = b.tenant_id
           INNER JOIN public.b2b_cari_account ca
             ON ca.cari_id = c.cari_id
           INNER JOIN public.unit_category uc
             ON uc.category_id = b.category_id
          WHERE b.tenant_id = $1::uuid
          ORDER BY b.stay_date ASC, c.contract_code ASC`,
        [tenantUuid, businessDate, [...INVENTORY_HOLDING_STATUSES]],
      );
      return res.rows.map((r) => {
        const consumed = Math.max(r.sold_rooms, r.active_reservations_count);
        const isCutoffExpired = r.days_until_stay <= r.release_days_before;
        const remaining = r.stop_sell ? 0 : Math.max(0, r.allocated_rooms - consumed);
        return {
          ...r,
          remaining_allotment: remaining,
          is_cutoff_expired: isCutoffExpired,
        };
      });
    });
  }

  public async releaseExpiredB2bAllotments(
    tenantId: string,
    input?: { readonly contractId?: string | undefined; readonly asOfDate?: string | undefined; readonly actorUserId?: string | undefined },
  ): Promise<ReleaseExpiredAllotmentsResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const contractFilter = input?.contractId?.trim() && UUID_REGEX.test(input.contractId.trim()) ? input.contractId.trim() : null;
    const asOfDateOverride = input?.asOfDate?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(input.asOfDate.trim()) ? input.asOfDate.trim() : null;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = asOfDateOverride ?? (await getTenantBusinessDateTx(client, tenantUuid));

      const expiredRes = await client.query<{
        to_contract_id: string;
        contract_code: string;
        category_id: string;
        stay_date: string;
        allocated_rooms: number;
        sold_rooms: number;
        active_res_count: number;
      }>(
        `SELECT b.to_contract_id::text,
                c.contract_code,
                b.category_id::text,
                TO_CHAR(b.stay_date, 'YYYY-MM-DD') AS stay_date,
                b.allocated_rooms::int,
                COALESCE(b.sold_rooms, 0)::int AS sold_rooms,
                COALESCE((
                  SELECT COUNT(*)::int
                    FROM public.reservation_master rm
                   WHERE rm.tenant_id = b.tenant_id
                     AND rm.agency_cari_id = c.cari_id
                     AND rm.booked_category_id = b.category_id
                     AND rm.reservation_status = ANY($4::text[])
                     AND rm.arrival_date <= b.stay_date
                     AND rm.departure_date > b.stay_date
                ), 0)::int AS active_res_count
           FROM public.b2b_allotment_daily_block b
           INNER JOIN public.b2b_tour_operator_contract c
             ON c.to_contract_id = b.to_contract_id AND c.tenant_id = b.tenant_id
          WHERE b.tenant_id = $1::uuid
            AND COALESCE(b.stop_sell, false) = false
            AND ($2::uuid IS NULL OR b.to_contract_id = $2::uuid)
            AND (b.stay_date - $3::date) <= COALESCE(c.release_days_override, b.release_days_before)
            AND b.allocated_rooms > 0
          FOR UPDATE OF b`,
        [tenantUuid, contractFilter, businessDate, [...INVENTORY_HOLDING_STATUSES]],
      );

      const releasedBlocks: Array<{
        toContractId: string;
        contractCode: string;
        categoryId: string;
        stayDate: string;
        previousAllocatedRooms: number;
        soldRooms: number;
        releasedRooms: number;
      }> = [];
      let releasedRoomsCount = 0;
      let minStayDate: string | null = null;
      let maxStayDate: string | null = null;

      for (const blk of expiredRes.rows) {
        const consumed = Math.max(blk.sold_rooms, blk.active_res_count);
        const unused = Math.max(0, blk.allocated_rooms - consumed);
        const newAllocated = Math.min(blk.allocated_rooms, consumed);
        await client.query(
          `UPDATE public.b2b_allotment_daily_block
              SET allocated_rooms = $4::smallint,
                  stop_sell = true,
                  updated_at = NOW()
            WHERE tenant_id = $1::uuid
              AND to_contract_id = $2::uuid
              AND category_id = $3::uuid
              AND stay_date = $5::date`,
          [tenantUuid, blk.to_contract_id, blk.category_id, newAllocated, blk.stay_date],
        );
        releasedRoomsCount += unused;
        if (!minStayDate || blk.stay_date < minStayDate) minStayDate = blk.stay_date;
        if (!maxStayDate || blk.stay_date > maxStayDate) maxStayDate = blk.stay_date;
        releasedBlocks.push({
          toContractId: blk.to_contract_id,
          contractCode: blk.contract_code,
          categoryId: blk.category_id,
          stayDate: blk.stay_date,
          previousAllocatedRooms: blk.allocated_rooms,
          soldRooms: consumed,
          releasedRooms: unused,
        });
      }

      if (releasedBlocks.length > 0) {
        await recordLifecycleAuditEventTx(client, tenantUuid, {
          actorUserId: input?.actorUserId,
          actionType: 'B2B_ALLOTMENT_CUTOFF_RELEASE',
          aggregateId: releasedBlocks[0]!.toContractId,
          reasonCode: 'CUTOFF_RELEASE',
          diffPayload: {
            businessDate,
            releasedBlocksCount: releasedBlocks.length,
            releasedRoomsCount,
            minStayDate,
            maxStayDate,
          },
        });
      }

      return {
        businessDate,
        releasedBlocksCount: releasedBlocks.length,
        releasedRoomsCount,
        minStayDate,
        maxStayDate,
        releasedBlocks,
      };
    });
  }

  public async updateUnitHousekeepingStatus(
    tenantId: string,
    unitId: string,
    hkConditionStatus: 'INSPECTED' | 'CLEAN' | 'DIRTY' | 'OUT_OF_ORDER',
  ): Promise<{ readonly unit_id: string; readonly unit_number: string; readonly hk_condition_status: string; readonly fo_occupancy_status: string }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      // P1-10: Block CLEAN / INSPECTED room status while an unresolved DND / SKIP / SLEEP_OUT discrepancy exists
      if (hkConditionStatus === 'CLEAN' || hkConditionStatus === 'INSPECTED') {
        const unresolvedDiscRes = await client.query<{
          hk_task_id: string;
          sleep_skip_discrepancy: string;
        }>(
          `SELECT hk_task_id::text, sleep_skip_discrepancy
             FROM public.hk_room_cleaning_task
            WHERE tenant_id = $1::uuid
              AND unit_id = $2::uuid
              AND sleep_skip_discrepancy IN ('DND', 'SKIP', 'SLEEP_OUT')
              AND discrepancy_resolved_at IS NULL
            LIMIT 1`,
          [tenantUuid, unitId],
        );
        const unresolvedDisc = unresolvedDiscRes.rows[0];
        if (unresolvedDisc) {
          const err = new Error(
            `HK_UNRESOLVED_DISCREPANCY_BLOCK: Cannot mark unit ${hkConditionStatus} while unresolved ${unresolvedDisc.sleep_skip_discrepancy} discrepancy exists on task ${unresolvedDisc.hk_task_id}.`,
          ) as Error & { statusCode: number; code: string };
          err.statusCode = 409;
          err.code = 'HK_UNRESOLVED_DISCREPANCY_BLOCK';
          throw err;
        }
      }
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
        profile_id: string;
        pnr_code: string;
        unit_number: string;
        guest_name: string;
        citizenship_country: string;
        tckn_encrypted: string | null;
        passport_encrypted: string | null;
        key_version: number | null;
        kbs_arrival_status: string;
        occupant_status: string;
      }>(
        `SELECT o.stay_id,
                o.reservation_id,
                o.profile_id::text,
                r.pnr_code,
                u.unit_number,
                (p.first_name || ' ' || p.last_name) AS guest_name,
                TRIM(p.citizenship_country) AS citizenship_country,
                p.tckn_encrypted,
                p.passport_encrypted,
                p.key_version,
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
      const out = [];
      for (const row of res.rows) {
        const decrypted = await decryptProfileIdentityFieldTx(this.driver, client, {
          profileId: row.profile_id,
          tenantId: tenantUuid,
          tcknEncrypted: row.tckn_encrypted,
          passportEncrypted: row.passport_encrypted,
        });
        out.push({
          stay_id: row.stay_id,
          reservation_id: row.reservation_id,
          pnr_code: row.pnr_code,
          unit_number: row.unit_number,
          guest_name: row.guest_name,
          citizenship_country: row.citizenship_country,
          tckn_or_passport: decrypted,
          kbs_arrival_status: row.kbs_arrival_status,
          occupant_status: row.occupant_status,
        });
      }
      return out;
    });
  }

  public async addStayOccupant(
    tenantId: string,
    reservationId: string,
    guest: UpsertGuestProfileInput,
  ): Promise<{ readonly stay_id: string; readonly reservation_id: string; readonly guest_name: string }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const profile = await this.upsertProfileTx(client, tenantUuid, tenantId, guest);
      const rRes = await client.query<{
        assigned_unit_id: string | null;
        reservation_status: string;
        pnr_code: string;
        arrival_date: string;
        departure_date: string;
      }>(
        `SELECT assigned_unit_id,
                reservation_status,
                pnr_code,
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
        const sellerVknId = await ensureDefaultVknIdTx(client, tenantUuid);
        folioWindowId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.folio_window (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')`,
          [folioWindowId, tenantUuid, reservationId, sellerVknId, profile.profile_id],
        );
      }

      const isInHouse = r.reservation_status === 'CHECKED_IN';
      const completedMonthsAtArrival = computeCompletedMonthsFromIso(
        profile.birth_date ?? guest.birthDate ?? null,
        r.arrival_date,
      );
      const stayId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, unit_id, arrival_date, departure_date,
           reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
           completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::date, $5::date,
           $6::uuid, $7::uuid, $4::date, $5::date,
           $9::smallint, $8::uuid, $10, 'IN_HOUSE'
         )`,
        [
          stayId,
          tenantUuid,
          r.assigned_unit_id,
          r.arrival_date,
          r.departure_date,
          reservationId,
          profile.profile_id,
          folioWindowId,
          completedMonthsAtArrival,
          isInHouse ? 'QUEUED' : 'PENDING',
        ],
      );

      // P0-14 (Law 1774 KBS): Enqueue KBS_GIRIS outbox row when adding an occupant to an already CHECKED_IN / IN_HOUSE reservation
      if (isInHouse) {
        const unitBlockRes = await client.query<{
          unit_number: string;
          kbs_tesis_kodu: string | null;
          kbs_authority_type: string | null;
          block_code: string | null;
        }>(
          `SELECT u.unit_number, b.kbs_tesis_kodu, b.kbs_authority_type, b.block_code
             FROM public.physical_unit u
             LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
            WHERE u.tenant_id = $1::uuid AND u.unit_id = $2::uuid
            LIMIT 1`,
          [tenantUuid, r.assigned_unit_id],
        );
        const unitBlock = unitBlockRes.rows[0];
        const kbsTarget = unitBlock?.kbs_authority_type === 'JANDARMA' ? 'KBS_JANDARMA' : 'KBS_EGM';
        const sellerVknId = await ensureDefaultVknIdTx(client, tenantUuid);
        const businessDate = await getTenantBusinessDateTx(client, tenantUuid);
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status, last_error_detail
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::jsonb,
             CASE WHEN $7::text IS NULL THEN 'PENDING' ELSE 'DEAD_LETTER' END, $7::text
           )
           ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
          [
            crypto.randomUUID(),
            tenantUuid,
            sellerVknId,
            kbsTarget,
            `KBS-GIRIS-${reservationId}-${stayId}`,
            JSON.stringify({
              eventType: 'KBS_GIRIS',
              reservationId,
              pnrCode: r.pnr_code,
              stayId,
              unitId: r.assigned_unit_id,
              unitNumber: unitBlock?.unit_number ?? null,
              ...(unitBlock?.kbs_tesis_kodu?.trim() ? { facilityCode: unitBlock.kbs_tesis_kodu.trim() } : {}),
              jurisdiction: kbsTarget === 'KBS_JANDARMA' ? 'JANDARMA' : 'EGM_POLIS',
              businessDate,
              occupant: {
                profileId: profile.profile_id,
                firstName: profile.first_name,
                lastName: profile.last_name,
                citizenshipCountry: profile.citizenship_country,
                tcknOrPassport: profile.tckn_or_passport,
                birthDate: profile.birth_date,
                gender: profile.gender,
              },
            }),
            kbsMissingFacilityDetail(unitBlock?.kbs_tesis_kodu?.trim() ?? '', unitBlock?.block_code),
          ],
        );
      }

      return { stay_id: stayId, reservation_id: reservationId, guest_name: `${profile.first_name} ${profile.last_name}` };
    });
  }
}
