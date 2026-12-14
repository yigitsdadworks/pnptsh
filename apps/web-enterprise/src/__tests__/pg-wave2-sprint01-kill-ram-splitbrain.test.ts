import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  CoreStaffIamRepository,
  LivePostgresWriteThroughAdapter,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  RmsRateCalendarRepository,
  toDeterministicUuid,
} from '@panoptesh/db';
import { createPanopteshPortalServer } from '../portal-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractSessionCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(/panoptesh_session=([^;\s]+)/);
  return match ? `panoptesh_session=${match[1]}` : '';
}

describe('Wave-2 Sprint 01 — Kill :4100 RAM Split-Brain, Snapshot Clobber, Look-to-Book Math & Embedded Checkout', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const rmsRepo = new RmsRateCalendarRepository(driver);
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const iamRepo = new CoreStaffIamRepository(driver);

  let server: http.Server | null = null;
  let baseUrl = '';
  let adminCookie = '';

  const tenantKey = `w2s01_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const adminUsername = `w2s01_admin_${suf}`;
  const adminPin = '246810';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const stdCatId = crypto.randomUUID();
  const suiteCatId = crypto.randomUUID();
  const unit701Id = crypto.randomUUID();
  const unit702Id = crypto.randomUUID();
  const unit703Id = crypto.randomUUID();
  const pkgId = crypto.randomUUID();
  const polId = crypto.randomUUID();
  const rpId = crypto.randomUUID();
  const stdCatCode = `STD_${suf}`;
  const suiteCatCode = `STE_${suf}`;
  const rpCode = `BAR_${suf}`;

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] =
      process.env['PANOPTESH_SESSION_HMAC_SECRET'] || 'wave2-sprint01-test-hmac-secret-32chars!!';

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, '2026-09-10'::date)`,
        [tenantId, `W2S01_${suf}`, `Wave2 Sprint01 Resort ${suf}`],
      );
      await client.query(
        `INSERT INTO public.folio_tender_gl_account (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
         VALUES ($1::uuid, 'CASH', 'CASH', '100.01.001', TRUE),
                ($1::uuid, 'CREDIT_CARD', 'CARD', '108.01.001', TRUE),
                ($1::uuid, 'BANK', 'BANK_TRANSFER', '102.01.001', TRUE)
         ON CONFLICT (tenant_id, tender_code) DO NOTHING`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave2 Sprint01 AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `89${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave2 Block', 'HOTEL_WING')`,
        [blockId, tenantId, `W2B_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Standard Thermal', 2, 2),
           ($2::uuid, $3::uuid, $5, 'Deluxe Thermal Suite', 3, 2)`,
        [stdCatId, suiteCatId, tenantId, stdCatCode, suiteCatCode],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $4::uuid, $5::uuid, '701', $6::uuid, 7, 'SEC-7', $7::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $4::uuid, $5::uuid, '702', $6::uuid, 7, 'SEC-7', $8::uuid, 'VACANT', 'INSPECTED'),
           ($3::uuid, $4::uuid, $5::uuid, '703', $6::uuid, 7, 'SEC-7', $7::uuid, 'VACANT', 'INSPECTED')`,
        [unit701Id, unit702Id, unit703Id, tenantId, vknId, blockId, stdCatId, suiteCatId],
      );
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'BB')`,
        [pkgId, tenantId, `PKG_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, deposit_pct_at_booking, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES ($1::uuid, $2::uuid, $3, 0.00, 7, 'FIRST_NIGHT', 100.00)`,
        [polId, tenantId, `POL_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Wave2', $4::uuid, $5::uuid)`,
        [rpId, tenantId, rpCode, pkgId, polId],
      );

      for (const stayDate of ['2026-09-10', '2026-09-11', '2026-09-12', '2026-09-13', '2026-09-14']) {
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid
             (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate)
           VALUES
             ($1::uuid, $2::uuid, $3::uuid, $5::date, 3000.00, 4000.00, 1000.00),
             ($1::uuid, $2::uuid, $4::uuid, $5::date, 5000.00, 6000.00, 1500.00)`,
          [tenantId, rpId, stdCatId, suiteCatId, stayDate],
        );
      }

      // Seed HB board basis supplement (Adult +500 TRY/night, Child +250 TRY/night)
      await client.query(
        `INSERT INTO public.rms_board_basis_supplement
           (tenant_id, board_basis_code, board_basis_name, adult_supplement_try, child_supplement_try, is_active)
         VALUES ($1::uuid, 'HB', 'Yarım Pansiyon', 500.00, 250.00, true)
         ON CONFLICT (tenant_id, board_basis_code) DO UPDATE SET
           adult_supplement_try = 500.00,
           child_supplement_try = 250.00,
           is_active = true`,
        [tenantId],
      );

      // Seed child age bracket (0..143 months -> 50% discount off extra_adult_rate, first_child_free = false)
      await client.query(
        `INSERT INTO public.rms_child_age_bracket
           (tenant_id, rate_plan_id, bracket_code, min_months, max_months, discount_percent, first_child_free, is_active)
         VALUES ($1::uuid, $2::uuid, 'CHD_6_12', 24, 143, 50.00, false, true)`,
        [tenantId, rpId],
      );
    });

    await iamRepo.upsertStaffUser(tenantKey, {
      username: adminUsername,
      fullName: 'Wave2 Sprint01 Admin',
      roleCode: 'SUPER_ADMIN',
      departmentNo: 1,
      pinCode: adminPin,
      isActive: true,
    });

    server = createPanopteshPortalServer();
    await new Promise<void>((resolve) => {
      server!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const loginRes = await fetch(`${baseUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId: tenantKey, actorId: adminUsername, pinCode: adminPin }),
    });
    expect(loginRes.status).toBe(200);
    adminCookie = extractSessionCookie(loginRes.headers.get('set-cookie'));
    expect(adminCookie).toMatch(/^panoptesh_session=/);
  }, 30_000);

  afterAll(async () => {
    if (server) {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    await driver.withTransaction(async (client) => {
      await client.query(`SET LOCAL session_replication_role = 'replica'`);
      await client.query(`DELETE FROM public.iam_staff_user WHERE username = $1`, [adminUsername]);
      await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.folio_window WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.reservation_stay_segment WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.reservation_stay_occupant WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.golden_profile WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.rms_child_age_bracket WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.rms_board_basis_supplement WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.rms_daily_rate_restriction_grid WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.rms_rate_plan WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.cancellation_deposit_policy WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.package_wrapper WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.physical_unit WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.unit_category WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.campus_building_block WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantId]);
    });
    await driver.close();
  });

  it('AC1: Snapshot write-through flush does NOT clobber physical_unit (INSPECTED) or reservation_master (CHECKED_OUT)', async () => {
    const created = await resRepo.createReservation(tenantId, {
      pnrCode: `CLOB_${suf}`.slice(0, 16),
      guest: {
        firstName: 'Ayse',
        lastName: 'Demir',
        tcknOrPassport: '12345678902',
        citizenshipCountry: 'TR',
        birthDate: '1988-05-15',
        gender: 'F',
      },
      unitId: unit703Id,
      categoryId: stdCatId,
      ratePlanId: rpId,
      arrivalDate: '2026-09-10',
      departureDate: '2026-09-12',
      agreedTotalTry: 8000,
    });
    await resRepo.transitionReservationStatus(tenantId, created.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: '12345678902',
      gender: 'F',
    });
    await resRepo.transitionReservationStatus(tenantId, created.reservation_id, 'CHECKED_OUT', {
      allowOpenBalance: true,
    });

    // Simulate :4102 Staff PWA marking unit 703 CLEAN_UNINSPECTED -> INSPECTED
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.physical_unit
         SET fo_occupancy_status = 'VACANT', hk_condition_status = 'INSPECTED'
         WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unit703Id],
      );
    });

    // Now flush a STALE Gateway RAM snapshot claiming unit 703 is OCCUPIED/DIRTY and reservation is CHECKED_IN
    const adapter = new LivePostgresWriteThroughAdapter({ connectionString: DB_URL });
    await adapter.persistTenantSnapshotToPostgresAsync({
      tenantId: tenantKey,
      vknId,
      revision: 99,
      businessDate: '2026-09-10',
      savedAtIso: new Date().toISOString(),
      lastMutationProcedure: 'test.staleSnapshotFlush',
      rooms: [
        {
          unitId: unit703Id,
          unitNumber: '703',
          foOccupancyStatus: 'OCCUPIED',
          hkConditionStatus: 'DIRTY',
        },
      ],
      reservations: [
        {
          reservationId: created.reservation_id,
          pnrCode: created.pnr_code,
          unitId: '703',
          arrivalDate: '2026-09-10',
          departureDate: '2026-09-12',
          reservationStatus: 'CHECKED_IN',
        },
      ],
      folios: [],
      posChecks: [],
      kdsTickets: [],
      spaBookings: [],
      hkTasks: [],
    });

    const check = await driver.withTenantTransaction(tenantId, async (client) => {
      const u = await client.query<{ fo_occupancy_status: string; hk_condition_status: string }>(
        `SELECT fo_occupancy_status, hk_condition_status FROM public.physical_unit WHERE unit_id = $1::uuid`,
        [unit703Id],
      );
      const r = await client.query<{ reservation_status: string }>(
        `SELECT reservation_status FROM public.reservation_master WHERE reservation_id = $1::uuid`,
        [created.reservation_id],
      );
      return { unit: u.rows[0], res: r.rows[0] };
    });

    expect(check.unit?.fo_occupancy_status).toBe('VACANT');
    expect(check.unit?.hk_condition_status).toBe('INSPECTED');
    expect(check.res?.reservation_status).toBe('CHECKED_OUT');
  });

  it('AC2: Look-to-Book /api/core-pms/rms/quote with boardBasis="HB" & 1 child (72m) matches RmsRateCalendarRepository.quoteStayPricing kuruş-for-kuruş', async () => {
    const httpRes = await fetch(`${baseUrl}/api/core-pms/rms/quote?tenantId=${encodeURIComponent(tenantId)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        checkInDate: '2026-09-10',
        checkOutDate: '2026-09-12',
        adults: 2,
        childAgesMonths: [72],
        roomCategory: stdCatCode,
        ratePlanCode: rpCode,
        boardBasis: 'HB',
      }),
    });
    expect(httpRes.status).toBe(200);
    const body = (await httpRes.json()) as {
      ok: boolean;
      boardBasisCode: string;
      agreedTotalTry: string;
      quote: {
        adultRoomTry: string;
        boardSupplementTry: string;
        childSupplementTry: string;
        grossTry: string;
      };
    };
    expect(body.ok).toBe(true);
    expect(body.boardBasisCode).toBe('HB');

    const directQuote = await rmsRepo.quoteStayPricing(tenantId, {
      categoryId: stdCatId,
      ratePlanId: rpId,
      arrivalDate: '2026-09-10',
      departureDate: '2026-09-12',
      adultCount: 2,
      childAgesMonths: [72],
      boardBasisCode: 'HB',
    });

    expect(directQuote.ok).toBe(true);
    // 2 nights * (4000 adultRoom + 500 child [50% of 1000 extra_adult_rate] + 1250 HB [2*500 + 1*250]) = 11500.00
    expect(body.quote.adultRoomTry).toBe('8000.00');
    expect(body.quote.childSupplementTry).toBe('1000.00');
    expect(body.quote.boardSupplementTry).toBe('2500.00');
    expect(body.agreedTotalTry).toBe('11500.00');
    expect(body.agreedTotalTry).toBe(directQuote.agreedTotalTry);
  });

  it('AC3: moveRoomAtomic persists exact Decimal nightly_rate_try (not just delta) on reservation_stay_segment', async () => {
    const stay = await resRepo.createReservation(tenantId, {
      pnrCode: `MOV_${suf}`.slice(0, 16),
      guest: {
        firstName: 'Mehmet',
        lastName: 'Kaya',
        tcknOrPassport: '22345678904',
        citizenshipCountry: 'TR',
        birthDate: '1985-03-20',
        gender: 'M',
      },
      unitId: unit701Id,
      categoryId: stdCatId,
      ratePlanId: rpId,
      arrivalDate: '2026-09-10',
      departureDate: '2026-09-13', // 3 nights * 4000 = 12000.00
      agreedTotalTry: 12000,
    });
    await resRepo.transitionReservationStatus(tenantId, stay.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: '22345678904',
      gender: 'M',
    });

    // Move from 701 (STD 4000/night) to 702 (SUITE 6000/night) via HTTP /api/core-pms/reservations/:id/move-room
    const moveRes = await fetch(
      `${baseUrl}/api/core-pms/reservations/${encodeURIComponent(stay.reservation_id)}/move-room?tenantId=${encodeURIComponent(tenantId)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          targetUnitId: '702', // also verifies unit_number resolution!
          recalculateRate: true,
          reason: 'Upgrade to Thermal Suite',
        }),
      },
    );
    expect(moveRes.status).toBe(200);
    const moveBody = (await moveRes.json()) as { ok: boolean; rateAdjustmentTry: string; targetUnitId: string };
    expect(moveBody.ok).toBe(true);
    expect(moveBody.targetUnitId).toBe(unit702Id);
    expect(moveBody.rateAdjustmentTry).toBe('6000.00'); // 3 nights * (6000 - 4000)

    const segs = await driver.withTenantTransaction(tenantId, async (client) => {
      const s = await client.query<{ unit_id: string; nightly_rate_try: string; move_reason: string }>(
        `SELECT unit_id::text, nightly_rate_try::numeric(18,2)::text AS nightly_rate_try, move_reason
         FROM public.reservation_stay_segment
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
         ORDER BY segment_start ASC`,
        [tenantId, stay.reservation_id],
      );
      const rm = await client.query<{ agreed_total_try: string; assigned_unit_id: string }>(
        `SELECT agreed_total_try::numeric(18,2)::text AS agreed_total_try, assigned_unit_id::text
         FROM public.reservation_master WHERE reservation_id = $1::uuid`,
        [stay.reservation_id],
      );
      return { segments: s.rows, rm: rm.rows[0] };
    });

    // Must persist actual new nightly rate (6000.00), NOT just the 2000.00 delta or 0!
    const targetSeg = segs.segments.find((s) => s.unit_id === unit702Id);
    expect(targetSeg).toBeDefined();
    expect(targetSeg?.nightly_rate_try).toBe('6000.00');
    expect(segs.rm?.agreed_total_try).toBe('18000.00');
  });

  it('AC4: :4100 embedded /api/superapp/express-checkout NEVER posts a new charge and settles+checks out in PG', async () => {
    // Re-inspect unit 703 so we can book it cleanly
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.physical_unit SET fo_occupancy_status = 'VACANT', hk_condition_status = 'INSPECTED' WHERE unit_id = $1::uuid`,
        [unit703Id],
      );
    });

    const stay = await resRepo.createReservation(tenantId, {
      pnrCode: `ECO_${suf}`.slice(0, 16),
      guest: {
        firstName: 'Zeynep',
        lastName: 'Arslan',
        tcknOrPassport: '32345678906',
        citizenshipCountry: 'TR',
        birthDate: '1991-11-08',
        gender: 'F',
      },
      unitId: unit703Id,
      categoryId: stdCatId,
      ratePlanId: rpId,
      arrivalDate: '2026-09-10',
      departureDate: '2026-09-11',
      agreedTotalTry: 1000,
    });
    await resRepo.transitionReservationStatus(tenantId, stay.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: '32345678906',
      gender: 'F',
    });

    // Post a 1000.00 TRY charge onto W1
    await folioRepo.postFolioCharge(tenantId, {
      reservationId: stay.reservation_id,
      windowNumber: 1,
      trxCode: 'ROOM_CHARGE',
      grossAmountTry: 1000,
      applyAccommodationTax: true,
      description: 'Room Night 1',
    });

    const countCharges = async (): Promise<number> => {
      const r = await driver.withTenantTransaction(tenantId, async (client) =>
        client.query<{ cnt: string }>(
          `SELECT COUNT(*)::text AS cnt
           FROM public.folio_ledger_entry fle
           INNER JOIN public.folio_window fw ON fw.folio_window_id = fle.folio_window_id
           WHERE fw.tenant_id = $1::uuid
             AND fw.reservation_id = $2::uuid
             AND TRIM(fle.entry_direction) = 'D'
             AND fle.logo_gl_account_code LIKE '120.01.%'`,
          [tenantId, stay.reservation_id],
        ),
      );
      return Number(r.rows[0]?.cnt ?? '0');
    };

    const chargesBefore = await countCharges();
    expect(chargesBefore).toBeGreaterThan(0);

    // 1) Calling express-checkout without settling open balance must reject (402) and NEVER add a charge
    const blockedRes = await fetch(`${baseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId,
        reservationId: stay.reservation_id,
      }),
    });
    expect(blockedRes.status).toBe(402);
    expect(await countCharges()).toBe(chargesBefore);

    // 2) Calling express-checkout with verified card payment intent settles via postFolioPayment & transitions to CHECKED_OUT without posting a charge
    const verifiedIntentId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.pay_by_link_intent (
           payment_intent_id, tenant_id, reservation_id, hold_generation_token,
           amount_requested, currency_code, installment_count, vpos_gateway_code,
           webhook_status, bank_rrn_auth_code, expires_at, payment_method, intent_type, payment_token_ref
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           1000.00, 'TRY', 1, 'GARANTI_VPOS',
           'VERIFIED', 'VPOS-W2S01-01', NOW() + INTERVAL '24 hours', '3DS_CREDIT_CARD', '3DS_PAYMENT', 'tok_w2s01_verified'
         )`,
        [verifiedIntentId, tenantId, stay.reservation_id, crypto.randomUUID()],
      );
    });
    const okRes = await fetch(`${baseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId,
        reservationId: stay.reservation_id,
        tenderCode: 'CREDIT_CARD',
        paymentIntentId: verifiedIntentId,
        amountTry: 1000,
        referenceNo: 'VPOS-W2S01-01',
      }),
    });
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as { ok: boolean; checkedOut: boolean; paymentPostedTry: string };
    expect(okBody.ok).toBe(true);
    expect(okBody.checkedOut).toBe(true);
    expect(okBody.paymentPostedTry).toBe('1000.00');
    expect(await countCharges()).toBe(chargesBefore);

    const finalBal = await folioRepo.getReservationBalanceTry(tenantId, stay.reservation_id);
    expect(Number(finalBal)).toBe(0);
  });

  it('AC5: hospitality-client-runtime.ts has zero legacy /api/pms/* folio/tape/group/night-audit/look-to-book RAM calls', () => {
    const runtimeSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'packages/ui/src/hospitality-client-runtime.ts'),
      'utf8',
    );
    expect(runtimeSrc).not.toContain("'/api/pms/folio-settle-payment'");
    expect(runtimeSrc).not.toContain("'/api/pms/folio-void-rebate'");
    expect(runtimeSrc).not.toContain("'/api/pms/folio-split-transfer'");
    expect(runtimeSrc).not.toContain("'/api/pms/tape-chart-move'");
    expect(runtimeSrc).not.toContain("'/api/pms/group-rooming-import'");
    expect(runtimeSrc).not.toContain("'/api/pms/night-audit-action'");
    expect(runtimeSrc).not.toContain("'/api/pms/look-to-book-quote'");
    // Confirm openRoomModal lost-key re-encode trigger is wired to canonical PG endpoint
    expect(runtimeSrc).toContain('room-reissue-keycard');
    expect(runtimeSrc).toContain('/reissue-keycard');
  });
});
