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
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

export interface GuestProfile360Row {
  readonly profile_id: string;
  readonly tenant_id: string;
  readonly identity_doc_type: string;
  readonly tckn_or_passport: string | null;
  readonly citizenship_country: string;
  readonly first_name: string;
  readonly last_name: string;
  readonly birth_date: string | null;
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
  readonly mobilePhoneE164?: string | null;
  readonly emailAddress?: string | null;
  readonly birthDate?: string | null;
  readonly vipLoyaltyTier?: string;
}

export interface CreateLifecycleReservationInput {
  readonly pnrCode?: string;
  readonly guest: UpsertGuestProfileInput;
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
    const phone = input.mobilePhoneE164?.trim().slice(0, 20) || null;
    const email = input.emailAddress?.trim() || null;
    const dob = input.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(input.birthDate.trim()) ? input.birthDate.trim() : null;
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
               vip_loyalty_tier = $10
           WHERE tenant_id = $1::uuid AND profile_id = $2::uuid
           RETURNING profile_id, tenant_id, identity_doc_type, tckn_or_passport,
                     TRIM(citizenship_country) AS citizenship_country,
                     first_name, last_name, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
                     mobile_phone_e164, email_address, vip_loyalty_tier, blacklist_status,
                     0::int AS stay_count`,
          [tenantUuid, existingId, firstName, lastName, country, docType, phone, email, dob, vip],
        );
        return upd.rows[0]!;
      }

      const ins = await client.query<GuestProfile360Row>(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport,
           citizenship_country, first_name, last_name, birth_date,
           mobile_phone_e164, email_address, vip_loyalty_tier
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8::date, $9, $10, $11
         )
         RETURNING profile_id, tenant_id, identity_doc_type, tckn_or_passport,
                   TRIM(citizenship_country) AS citizenship_country,
                   first_name, last_name, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
                   mobile_phone_e164, email_address, vip_loyalty_tier, blacklist_status,
                   0::int AS stay_count`,
        [crypto.randomUUID(), tenantUuid, docType, tckn, country, firstName, lastName, dob, phone, email, vip],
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
      const agreedTotal = Number.isFinite(Number(input.agreedTotalTry)) ? Number(input.agreedTotalTry).toFixed(2) : '0.00';
      const payMethod = (input.paymentGuaranteeMethod || 'PAY_AT_HOTEL').trim().toUpperCase().slice(0, 32);
      const specReq = input.specialRequests?.trim() || null;
      const otaRef = input.otaBookingRef?.trim().slice(0, 64) || null;
      const nightlyJson = input.agreedNightlyBreakdown ? JSON.stringify(input.agreedNightlyBreakdown) : null;

      const insRes = await client.query<{ reservation_id: string }>(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id,
           booked_category_id, assigned_unit_id, rate_plan_id,
           channel_source_code, arrival_date, departure_date, reservation_status,
           adult_count, child_count, child_ages_months, board_basis_code,
           agreed_total_try, agreed_nightly_breakdown_jsonb, payment_guarantee_method,
           special_requests, ota_booking_ref
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid,
           $5::uuid, $6::uuid, $7::uuid,
           $8, $9::date, $10::date, 'CONFIRMED',
           $11, $12, $13::smallint[], $14,
           $15, $16::jsonb, $17, $18, $19
         )
         ON CONFLICT (tenant_id, pnr_code) DO UPDATE SET
           primary_profile_id = EXCLUDED.primary_profile_id,
           booked_category_id = EXCLUDED.booked_category_id,
           assigned_unit_id = EXCLUDED.assigned_unit_id,
           rate_plan_id = EXCLUDED.rate_plan_id,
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
        ],
      );
      const effectiveResId = insRes.rows[0]?.reservation_id ?? resId;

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
      readonly arrivalDate?: string;
      readonly departureDate?: string;
      readonly assignedUnitId?: string;
    },
  ): Promise<ReservationLifecycleRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const curRes = await client.query<{
        arrival_date: string;
        departure_date: string;
        assigned_unit_id: string | null;
      }>(
        `SELECT TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                assigned_unit_id
         FROM public.reservation_master
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      const cur = curRes.rows[0];
      if (!cur) throw new Error(`RESERVATION_NOT_FOUND: ${reservationId}`);

      const nextArr = patch.arrivalDate?.trim() || cur.arrival_date;
      const nextDep = patch.departureDate?.trim() || cur.departure_date;
      const nextUnit = patch.assignedUnitId?.trim() || cur.assigned_unit_id;
      if (nextDep <= nextArr) throw new Error('DEPARTURE_MUST_BE_AFTER_ARRIVAL');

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

      await client.query(
        `UPDATE public.reservation_master
         SET arrival_date = $3::date,
             departure_date = $4::date,
             assigned_unit_id = $5::uuid
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantUuid, reservationId, nextArr, nextDep, nextUnit],
      );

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

  public async transitionReservationStatus(
    tenantId: string,
    reservationId: string,
    nextStatus: 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED' | 'NO_SHOW',
    opts?: {
      readonly tcknOrPassport?: string;
      readonly allowOpenBalance?: boolean;
      readonly cancellationReason?: string;
      readonly cancellationPenaltyTry?: number;
    },
  ): Promise<ReservationLifecycleRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const curRes = await client.query<{
        primary_profile_id: string;
        assigned_unit_id: string | null;
        tckn_or_passport: string | null;
      }>(
        `SELECT r.primary_profile_id, r.assigned_unit_id, p.tckn_or_passport
         FROM public.reservation_master r
         INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
         WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      const cur = curRes.rows[0];
      if (!cur) throw new Error(`RESERVATION_NOT_FOUND: ${reservationId}`);

      if (nextStatus === 'CHECKED_IN') {
        const effectiveId = opts?.tcknOrPassport?.trim() || cur.tckn_or_passport;
        if (!effectiveId) {
          throw new Error('KBS_IDENTITY_REQUIRED_FOR_CHECKIN');
        }
        if (opts?.tcknOrPassport?.trim()) {
          await client.query(
            `UPDATE public.golden_profile SET tckn_or_passport = $3
             WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
            [tenantUuid, cur.primary_profile_id, opts.tcknOrPassport.trim()],
          );
        }
      }

      if (nextStatus === 'CHECKED_OUT' && !opts?.allowOpenBalance) {
        const balRes = await client.query<{ balance_try: string }>(
          `SELECT COALESCE(SUM(
                    CASE WHEN le.logo_gl_account_code = '120.01.001'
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
          throw new Error(`FOLIO_BALANCE_OPEN: Unsettled balance of ${openBal.toFixed(2)} TRY must be paid before checkout.`);
        }
      }

      if (nextStatus === 'CANCELLED') {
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
        } else if (nextStatus === 'CANCELLED' || nextStatus === 'NO_SHOW') {
          await client.query(
            `UPDATE public.physical_unit SET fo_occupancy_status = 'VACANT'
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
            [tenantUuid, cur.assigned_unit_id],
          );
        }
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
