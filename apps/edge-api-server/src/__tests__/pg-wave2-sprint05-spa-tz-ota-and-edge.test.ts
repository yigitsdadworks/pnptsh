import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CanonicalFnbSpaRepository,
  formatTimeInPropertyTimezone,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { DOMAIN_ROUTER_REGISTRY, type RpcExecutionContext } from '../routers/domain-routers.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-2 Sprint 05 — Spa Europe/Istanbul Timezone Parity, Single OTA Webhook Route & Live PG Edge Routers', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const spaRepo = new CanonicalFnbSpaRepository(driver);

  const tenantKey = `w2_s05_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-08-18';

  const clinicVknId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unitDirtyId = crypto.randomUUID();
  const unitCleanId = crypto.randomUUID();

  const cabinAId = crypto.randomUUID();
  const cabinBId = crypto.randomUUID();
  const therapistId = crypto.randomUUID();
  const physicianId = crypto.randomUUID();
  const auditorId = crypto.randomUUID();
  const serviceBathId = crypto.randomUUID();

  const guestForeignId = crypto.randomUUID();
  const guestQueuedId = crypto.randomUUID();
  const resForeignId = crypto.randomUUID();
  const resQueuedId = crypto.randomUUID();
  const folioWindow3Id = crypto.randomUUID();
  const dossierId = crypto.randomUUID();
  const failedOutboxId = crypto.randomUUID();

  const makeCtx = (router: RpcExecutionContext['router'], procedure: string): RpcExecutionContext => ({
    rpcId: `rpc-w2s05-${suf}-${procedure}`,
    router,
    procedure,
    callType: 'MUTATION',
    actor: {
      id: physicianId,
      staffUserUuid: physicianId,
      tenantUuid: tenantId,
      tenantId,
      roleCode: 'GM_ADMIN',
      departmentNo: 5,
      privilegeTier: 50,
      isActive: true,
      sgkVerified: true,
      allowedVknIds: [clinicVknId],
    },
    scopeContext: { vknId: tenantId },
    tenantId,
  });

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date, timezone)
         VALUES ($1::uuid, $2, $3, $4::date, 'Europe/Istanbul')`,
        [tenantId, `W2S05_${suf}`, `Wave2 Sprint05 Resort ${suf}`, businessDate],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave2 S05 Clinic AS', 'Bolu VD', 'MEDICAL_CLINIC', 2, 1)`,
        [clinicVknId, tenantId, `85${String(Date.now()).slice(-8)}`],
      );

      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Thermal Spa W2S05', 5, 'SPA_WELLNESS', 'CC-SPA-W2')`,
        [profitCenterId, tenantId, clinicVknId, `SPAW2_${suf}`],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Wing W2', 'HOTEL_WING')`,
        [blockId, tenantId, `BW2_${suf}`],
      );

      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite W2', 2, 1)`,
        [catId, tenantId, `TSW2_${suf}`],
      );

      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $3::uuid, '501', $4::uuid, 5, 'SEC-5', $5::uuid, 'VACANT', 'DIRTY'),
           ($2::uuid, $3::uuid, '502', $4::uuid, 5, 'SEC-5', $5::uuid, 'OCCUPIED', 'INSPECTED')`,
        [unitDirtyId, unitCleanId, tenantId, blockId, catId],
      );

      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
         VALUES
           ($1::uuid, $4::uuid, $5, 'Ayse TRT Therapist', 'SPA_THERAPIST', 5, 10, true),
           ($2::uuid, $4::uuid, $6, 'Dr. Hakan FTR', 'MEDICAL_DIRECTOR', 5, 40, true),
           ($3::uuid, $4::uuid, $7, 'Deniz Auditor', 'INCOME_AUDITOR', 2, 30, true)`,
        [therapistId, physicianId, auditorId, tenantId, `ayse_${suf}`, `hakan_${suf}`, `deniz_${suf}`],
      );

      // Therapist with Europe/Istanbul 09:00-17:00 shift!
      await client.query(
        `INSERT INTO public.spa_therapist_roster
           (therapist_user_id, tenant_id, therapist_gender, certified_modalities, daily_fatigue_cap_pts, commission_rate_pct, shift_start_time, shift_end_time, is_active)
         VALUES ($1::uuid, $2::uuid, 'F', ARRAY['THERMAL_BATH', 'MEDICAL_FTR_CURE'], 10.00, 15.00, '09:00:00', '17:00:00', true)`,
        [therapistId, tenantId],
      );

      // Two real private family bath cabins (NOT 24!)
      await client.query(
        `INSERT INTO public.spa_cabin_resource
           (cabin_id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath, capability_tags, aile_banyosu_state, pull_cord_tested_ok)
         VALUES
           ($1::uuid, $3::uuid, $4::uuid, 'AILE-W2-01', true, ARRAY['THERMAL_TUB'], 'READY_INSPECTED', true),
           ($2::uuid, $3::uuid, $4::uuid, 'AILE-W2-02', true, ARRAY['THERMAL_TUB'], 'DRAINING_SANITIZING', true)`,
        [cabinAId, cabinBId, tenantId, clinicVknId],
      );

      await client.query(
        `INSERT INTO public.spa_service_menu_item
           (service_id, tenant_id, profit_center_id, service_code, service_name_tr, duration_minutes,
            turnaround_buffer_mins, required_therapist_cnt, required_modality_tag, requires_thermal_refill,
            fatigue_points_score, sale_price_try, tax_type_code, requires_medical_clearance, service_classification)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'BATH-W2-60', 'Aile Termal Banyosu 60dk', 60, 25, 1, 'THERMAL_BATH', true, 2.00, 1800.00, 'KDV_ALCOHOL_GENERAL', false, 'AESTHETIC_WELLNESS')`,
        [serviceBathId, tenantId, profitCenterId],
      );

      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, holds_tr_ykn_residence, first_name, last_name, mobile_phone_e164)
         VALUES
           ($1::uuid, $3::uuid, 'PASSPORT', 'DE99887711', 'DE', false, 'Klaus', 'Weber', '+491701234567'),
           ($2::uuid, $3::uuid, 'TCKN', '10000000146', 'TR', false, 'Can', 'Demir', '+905321112233')`,
        [guestForeignId, guestQueuedId, tenantId],
      );

      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
            arrival_date, departure_date, adult_count, child_count, reservation_status, channel_source_code)
         VALUES
           ($1::uuid, $3::uuid, $4, $5::uuid, $7::uuid, $9::date, ($9::date + 4), 2, 0, 'CHECKED_IN', 'DIRECT_WEB'),
           ($2::uuid, $3::uuid, $6, $10::uuid, $8::uuid, $9::date, ($9::date + 2), 2, 0, 'CONFIRMED', 'DIRECT_WEB')`,
        [
          resForeignId,
          resQueuedId,
          tenantId,
          `PNR-W2F-${suf}`,
          guestForeignId,
          `PNR-W2Q-${suf}`,
          unitCleanId,
          unitDirtyId,
          businessDate,
          guestQueuedId,
        ],
      );

      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 3, 'MEDICAL_CLINIC_13L', $4::uuid, $5::uuid, 'OPEN')`,
        [folioWindow3Id, tenantId, resForeignId, clinicVknId, guestForeignId],
      );

      await client.query(
        `INSERT INTO public.health_tourism_exemption_dossier
           (dossier_id, tenant_id, seller_vkn_id, folio_window_id, patient_profile_id, clinic_vkn_id,
            citizenship_country, holds_tr_ykn_residence, days_in_tr_last_365d, passport_no,
            foreign_home_address, entry_stamp_scan_uri, licensed_clinic_premise, service_class,
            gib_exemption_code, physician_approved_by, auditor_approved_by)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $3::uuid,
                 'DE', false, 12, 'DE99887711',
                 'Munich Str 10, Germany', 's3://docs/stamp-klaus.pdf', true, 'MEDICAL_FTR_CURE',
                 '325', $6::uuid, $7::uuid)`,
        [dossierId, tenantId, clinicVknId, folioWindow3Id, guestForeignId, physicianId, auditorId],
      );

      // Seed one FAILED Logo REST outbox item for retry testing
      await client.query(
        `INSERT INTO public.integration_transactional_outbox
           (outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status, retry_count, last_error_detail)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'LOGO_REST', $4, '{"voucherType":"SALES_INVOICE"}'::jsonb, 'FAILED', 3, 'TIMEOUT_LOGO_REST')`,
        [failedOutboxId, tenantId, clinicVknId, `LOGO-FAIL-${suf}`],
      );
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('W2-5.1: enforces Europe/Istanbul (UTC+3) therapist shift windows without 3-hour UTC drift', async () => {
    expect(formatTimeInPropertyTimezone(`${businessDate}T06:30:00.000Z`, 'Europe/Istanbul')).toBe('09:30:00');
    expect(formatTimeInPropertyTimezone(`${businessDate}T15:00:00.000Z`, 'Europe/Istanbul')).toBe('18:00:00');

    // 09:30+03:00 (06:30:00Z) is INSIDE 09:00-17:00 TRT shift -> availability includes therapist AND booking SUCCEEDS!
    const availMorning = await spaRepo.getSpaAvailableSlots(tenantId, {
      startTs: `${businessDate}T06:30:00.000Z`,
      durationMinutes: 60,
      requiresThermalRefill: true,
    });
    expect(availMorning.availableTherapists.some((t) => t.therapist_user_id === therapistId)).toBe(true);

    const morningBooking = await spaRepo.bookSpaAppointmentAtomic(tenantId, {
      guestProfileId: guestForeignId,
      cabinId: cabinAId,
      serviceId: serviceBathId,
      therapistUserId: therapistId,
      appointmentStartTs: `${businessDate}T09:30:00+03:00`,
      durationMinutes: 60,
      requiresThermalRefill: true,
      postToFolio: false,
    });
    expect(morningBooking.booking.booking_status).toBe('BOOKED');
    expect(new Date(morningBooking.booking.appointment_start_ts).toISOString()).toBe(`${businessDate}T06:30:00.000Z`);

    // 18:00+03:00 (15:00:00Z) is OUTSIDE 09:00-17:00 TRT shift -> availability excludes therapist AND booking FAILS with THERAPIST_OFF_SHIFT!
    const availEvening = await spaRepo.getSpaAvailableSlots(tenantId, {
      startTs: `${businessDate}T15:00:00.000Z`,
      durationMinutes: 60,
      requiresThermalRefill: false,
    });
    expect(availEvening.availableTherapists.some((t) => t.therapist_user_id === therapistId)).toBe(false);

    await expect(
      spaRepo.bookSpaAppointmentAtomic(tenantId, {
        guestProfileId: guestForeignId,
        cabinId: cabinBId,
        serviceId: serviceBathId,
        therapistUserId: therapistId,
        appointmentStartTs: `${businessDate}T18:00:00+03:00`,
        durationMinutes: 60,
        postToFolio: false,
      }),
    ).rejects.toMatchObject({ code: 'THERAPIST_OFF_SHIFT' });
  });

  it('W2-5.2: confirms shadowed legacy /api/ota/webhook/reservation-ingest branch is deleted from portal-server.tsx', () => {
    const portalServerPath = path.resolve(process.cwd(), 'apps/web-enterprise/src/portal-server.tsx');
    const source = fs.readFileSync(portalServerPath, 'utf8');
    const matches = source.match(/reservation-ingest/g) ?? [];
    // Only the comment + the single public HMAC-SHA256 / BasicAuth route check remain
    expect(matches.length).toBeLessThanOrEqual(2);
    expect(source).toContain("pathname === '/api/ota/webhook/reservation-ingest'");
    expect(source).not.toContain("subpath === 'webhook/reservation-ingest'");
  });

  it('W2-5.3a: aileBanyosuTurnaround reads real PG cabins and persists sanitization task + cabin state to PostgreSQL', async () => {
    // First complete the morning booking on cabinAId so a real PENDING_SANITIZATION task is spawned in PG
    const bookingLookup = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ spa_booking_id: string }>(
        `SELECT spa_booking_id::text FROM public.spa_appointment_booking WHERE tenant_id = $1::uuid AND cabin_id = $2::uuid LIMIT 1`,
        [tenantId, cabinAId],
      );
      return r.rows[0]!.spa_booking_id;
    });
    await spaRepo.completeSpaAppointmentAndAccrueCommission(tenantId, bookingLookup);

    const schedProc = DOMAIN_ROUTER_REGISTRY.aileBanyosuTurnaround.procedures.getTurnaroundSchedule;
    const schedRes = (await schedProc.handler({ tenantId }, makeCtx('aileBanyosuTurnaround', 'getTurnaroundSchedule'))) as Record<string, any>;
    expect(schedRes['totalFamilyBathsCount']).toBe(2); // Real PG count, NOT hardcoded 24!
    expect(Array.isArray(schedRes['suites'])).toBe(true);
    const cabinAEntry = (schedRes['suites'] as Array<Record<string, any>>).find((s) => s['cabinId'] === cabinAId);
    expect(cabinAEntry).toBeDefined();
    expect(cabinAEntry!['turnaroundStatus']).toBe('DRAINING_SANITIZING');
    expect(cabinAEntry!['sanitizationTaskStatus']).toBe('PENDING_SANITIZATION');

    // Complete turnaround via Edge RPC -> must persist COMPLETED task and READY_INSPECTED cabin in PG
    const completeProc = DOMAIN_ROUTER_REGISTRY.aileBanyosuTurnaround.procedures.completeBathCleaningTurnaround;
    const completeRes = (await completeProc.handler(
      { tenantId, cabinId: cabinAId, pullCordTestedOk: true },
      makeCtx('aileBanyosuTurnaround', 'completeBathCleaningTurnaround'),
    )) as Record<string, any>;
    expect(completeRes['turnaroundStatus']).toBe('READY_INSPECTED');
    expect(completeRes['completedSanitizationTasksCount']).toBe(1);

    // Verify directly in PostgreSQL
    await driver.withTenantTransaction(tenantId, async (client) => {
      const cab = await client.query<{ aile_banyosu_state: string; refill_completed_at: string | null }>(
        `SELECT aile_banyosu_state, refill_completed_at::text FROM public.spa_cabin_resource WHERE tenant_id = $1::uuid AND cabin_id = $2::uuid`,
        [tenantId, cabinAId],
      );
      expect(cab.rows[0]?.aile_banyosu_state).toBe('READY_INSPECTED');
      expect(cab.rows[0]?.refill_completed_at).not.toBeNull();

      const task = await client.query<{ task_status: string; completed_at: string | null }>(
        `SELECT task_status, completed_at::text FROM public.spa_cabin_sanitization_task WHERE tenant_id = $1::uuid AND spa_booking_id = $2::uuid`,
        [tenantId, bookingLookup],
      );
      expect(task.rows[0]?.task_status).toBe('COMPLETED');
      expect(task.rows[0]?.completed_at).not.toBeNull();
    });
  });

  it('W2-5.3b: ftrClinic13l reads and persists public.health_tourism_exemption_dossier via evaluateHealthTourism13lExemption', async () => {
    const getProc = DOMAIN_ROUTER_REGISTRY.ftrClinic13l.procedures.getHealthTourismDossier;
    const getRes = (await getProc.handler(
      { tenantId, dossierId, hasFxPaymentProof: true },
      makeCtx('ftrClinic13l', 'getHealthTourismDossier'),
    )) as Record<string, any>;
    expect(getRes['dossierId']).toBe(dossierId);
    expect(getRes['eligibleForCode325']).toBe(true);
    expect(getRes['domainResult']['passportNo']).toBe('DE99887711');
    expect(getRes['domainResult']['citizenship']).toBe('DE');

    // Approve with missing FX proof -> must downgrade to non-exempt & persist gib_exemption_code = 'NONE' in PG!
    const approveProc = DOMAIN_ROUTER_REGISTRY.ftrClinic13l.procedures.approveKdvk13lExemption;
    const rejectRes = (await approveProc.handler(
      { tenantId, dossierId, hasFxPaymentProof: false, invoiceGrossMatrah: '10000.00' },
      makeCtx('ftrClinic13l', 'approveKdvk13lExemption'),
    )) as Record<string, any>;
    expect(rejectRes['isExempt']).toBe(false);
    expect(rejectRes['persistedToPostgres']).toBe(true);

    // Approve with FX proof -> must approve Code 325 & persist gib_exemption_code = '325' in PG!
    const passRes = (await approveProc.handler(
      { tenantId, dossierId, hasFxPaymentProof: true, invoiceGrossMatrah: '10000.00' },
      makeCtx('ftrClinic13l', 'approveKdvk13lExemption'),
    )) as Record<string, any>;
    expect(passRes['isExempt']).toBe(true);
    expect(passRes['ublTrExemptionReasonCode']).toBe('325');
    expect(passRes['persistedToPostgres']).toBe(true);

    await driver.withTenantTransaction(tenantId, async (client) => {
      const d = await client.query<{ gib_exemption_code: string }>(
        `SELECT gib_exemption_code FROM public.health_tourism_exemption_dossier WHERE tenant_id = $1::uuid AND dossier_id = $2::uuid`,
        [tenantId, dossierId],
      );
      expect(d.rows[0]?.gib_exemption_code).toBe('325');
    });
  });

  it('W2-5.3c: queueRoom & logoAndGibOutbox read and mutate live PostgreSQL 17.11 tables', async () => {
    // 1. queueRoom: getQueuedArrivals finds resQueuedId (DIRTY unit 501)
    const getQueueProc = DOMAIN_ROUTER_REGISTRY.queueRoom.procedures.getQueuedArrivals;
    const qRes = (await getQueueProc.handler({ tenantId, businessDate }, makeCtx('queueRoom', 'getQueuedArrivals'))) as Record<string, any>;
    expect(qRes['totalQueuedCount']).toBe(1);
    expect((qRes['queueEntries'] as Array<Record<string, any>>)[0]!['reservationId']).toBe(resQueuedId);

    // escalateQueuePriority persists score to reservation_master and stages QUEUE_ROOM_SMS in integration_transactional_outbox
    const escProc = DOMAIN_ROUTER_REGISTRY.queueRoom.procedures.escalateQueuePriority;
    const escRes = (await escProc.handler(
      { tenantId, reservationId: resQueuedId, priorityBoost: 120 },
      makeCtx('queueRoom', 'escalateQueuePriority'),
    )) as Record<string, any>;
    expect(escRes['domainResult']['escalatedScore']).toBe(120);

    // 2. logoAndGibOutbox: getOutboxQueueStatus sees our FAILED row, retryFailedOutboxVoucher requeues it to PENDING in PG!
    const statusProc = DOMAIN_ROUTER_REGISTRY.logoAndGibOutbox.procedures.getOutboxQueueStatus;
    const statusBefore = (await statusProc.handler({ tenantId }, makeCtx('logoAndGibOutbox', 'getOutboxQueueStatus'))) as Record<string, any>;
    expect(statusBefore['domainResult']['failedPendingRetryCount']).toBeGreaterThanOrEqual(1);

    const retryProc = DOMAIN_ROUTER_REGISTRY.logoAndGibOutbox.procedures.retryFailedOutboxVoucher;
    const retryRes = (await retryProc.handler(
      { tenantId, outboxId: failedOutboxId },
      makeCtx('logoAndGibOutbox', 'retryFailedOutboxVoucher'),
    )) as Record<string, any>;
    expect(retryRes['outboxId']).toBe(failedOutboxId);
    expect(retryRes['deliveryStatus']).toBe('PENDING');

    await driver.withTenantTransaction(tenantId, async (client) => {
      const ob = await client.query<{ delivery_status: string; retry_count: number }>(
        `SELECT delivery_status, retry_count::int FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantId, failedOutboxId],
      );
      expect(ob.rows[0]?.delivery_status).toBe('PENDING');
      expect(ob.rows[0]?.retry_count).toBe(0);
    });
  });
});
