import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CanonicalFnbSpaRepository,
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 07 — Live PostgreSQL 17.11 Thermal Spa 25m Buffer GiST, Therapist Roster/Commissions & KDVK 13/l Code 325', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const spaRepo = new CanonicalFnbSpaRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantKey = `s07_spa_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-08-10';

  const hotelVknId = crypto.randomUUID();
  const clinicVknId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const unit2Id = crypto.randomUUID();

  const cabinThermalAId = crypto.randomUUID();
  const cabinThermalBId = crypto.randomUUID();

  const therapistMaleId = crypto.randomUUID();
  const therapistFemaleId = crypto.randomUUID();
  const physicianUserId = crypto.randomUUID();
  const auditorUserId = crypto.randomUUID();

  const serviceThermalBathId = crypto.randomUUID();
  const serviceMedicalCureId = crypto.randomUUID();

  const guestForeignId = crypto.randomUUID();
  const guestDomesticId = crypto.randomUUID();
  const resForeignId = crypto.randomUUID();
  const resDomesticId = crypto.randomUUID();
  const folioWindow3ForeignId = crypto.randomUUID();
  const dossierForeignId = crypto.randomUUID();

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S07_${suf}`, `Sprint07 Thermal Spa Resort ${suf}`, businessDate],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Sprint07 Resort Hotel AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1),
           ($2::uuid, $3::uuid, $5, 'Sprint07 FTR Medical Clinic AS', 'Bolu VD', 'MEDICAL_CLINIC', 2, 1)`,
        [
          hotelVknId,
          clinicVknId,
          tenantId,
          `71${String(Date.now()).slice(-8)}`,
          `72${String(Date.now()).slice(-8)}`,
        ],
      );

      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Thermal Spa & FTR Center', 5, 'SPA_WELLNESS', 'CC-SPA-01')`,
        [profitCenterId, tenantId, clinicVknId, `SPA_${suf}`],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Wing S07', 'HOTEL_WING')`,
        [blockId, tenantId, `B07_${suf}`],
      );

      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite S07', 2, 2)`,
        [catId, tenantId, `TS7_${suf}`],
      );

      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $3::uuid, '701', $4::uuid, 7, 'SEC-7', $5::uuid, 'OCCUPIED', 'INSPECTED'),
           ($2::uuid, $3::uuid, '702', $4::uuid, 7, 'SEC-7', $5::uuid, 'OCCUPIED', 'INSPECTED')`,
        [unitId, unit2Id, tenantId, blockId, catId],
      );

      // Staff users: therapists, physician, income auditor
      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
         VALUES
           ($1::uuid, $5::uuid, $6, 'Emre Therapist', 'SPA_THERAPIST', 5, 10, true),
           ($2::uuid, $5::uuid, $7, 'Zeynep Therapist', 'SPA_THERAPIST', 5, 10, true),
           ($3::uuid, $5::uuid, $8, 'Dr. Ahmet FTR', 'MEDICAL_DIRECTOR', 5, 40, true),
           ($4::uuid, $5::uuid, $9, 'Selin Auditor', 'INCOME_AUDITOR', 2, 30, true)`,
        [
          therapistMaleId,
          therapistFemaleId,
          physicianUserId,
          auditorUserId,
          tenantId,
          `th_m_${suf}`,
          `th_f_${suf}`,
          `dr_${suf}`,
          `aud_${suf}`,
        ],
      );

      // Real PG therapist roster rows (shift 08:00-20:00, fatigue caps, commission %)
      await client.query(
        `INSERT INTO public.spa_therapist_roster
           (therapist_user_id, tenant_id, therapist_gender, certified_modalities, daily_fatigue_cap_pts, commission_rate_pct, shift_start_time, shift_end_time, is_active)
         VALUES
           ($1::uuid, $3::uuid, 'M', ARRAY['THERMAL_BATH', 'BALI_MASSAGE', 'MEDICAL_FTR_CURE'], 6.00, 15.00, '08:00:00', '20:00:00', true),
           ($2::uuid, $3::uuid, 'F', ARRAY['THERMAL_BATH', 'FTR_HYDROTHERAPY', 'MEDICAL_FTR_CURE'], 12.00, 18.00, '08:00:00', '20:00:00', true)`,
        [therapistMaleId, therapistFemaleId, tenantId],
      );

      // Thermal Cabins A & B
      await client.query(
        `INSERT INTO public.spa_cabin_resource
           (cabin_id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath, capability_tags, aile_banyosu_state)
         VALUES
           ($1::uuid, $3::uuid, $4::uuid, 'THERM-CAB-A', true, ARRAY['THERMAL_TUB', 'HYDRO'], 'READY_INSPECTED'),
           ($2::uuid, $3::uuid, $4::uuid, 'THERM-CAB-B', true, ARRAY['THERMAL_TUB', 'FTR_CURE'], 'READY_INSPECTED')`,
        [cabinThermalAId, cabinThermalBId, tenantId, clinicVknId],
      );

      // Spa Service Menu Items
      await client.query(
        `INSERT INTO public.spa_service_menu_item
           (service_id, tenant_id, profit_center_id, service_code, service_name_tr, duration_minutes,
            turnaround_buffer_mins, required_therapist_cnt, required_modality_tag, requires_thermal_refill,
            fatigue_points_score, sale_price_try, tax_type_code, requires_medical_clearance, service_classification)
         VALUES
           ($1::uuid, $3::uuid, $4::uuid, 'THERM-BATH-60', 'Aile Termal Banyosu 60dk', 60, 25, 1, 'THERMAL_BATH', true, 3.00, 2000.00, 'KDV_ALCOHOL_GENERAL', false, 'AESTHETIC_WELLNESS'),
           ($2::uuid, $3::uuid, $4::uuid, 'FTR-CURE-60', 'Medikal FTR Termal Kur 60dk', 60, 25, 1, 'MEDICAL_FTR_CURE', true, 2.00, 5000.00, 'KDV_EXEMPT_13L', true, 'MEDICAL_FTR_CURE')`,
        [serviceThermalBathId, serviceMedicalCureId, tenantId, profitCenterId],
      );

      // Guest Golden Profiles
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, holds_tr_ykn_residence, first_name, last_name)
         VALUES
           ($1::uuid, $3::uuid, 'PASSPORT', 'C44889911', 'DE', false, 'Hans', 'Mueller'),
           ($2::uuid, $3::uuid, 'TCKN', '10000000146', 'TR', false, 'Mehmet', 'Yilmaz')`,
        [guestForeignId, guestDomesticId, tenantId],
      );

      // Checked-in Reservations (two distinct units respecting Sprint 03 unit-date GiST)
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
            arrival_date, departure_date, adult_count, child_count, reservation_status, channel_source_code)
         VALUES
           ($1::uuid, $3::uuid, $4, $5::uuid, $7::uuid, $9::date, ($9::date + 5), 2, 0, 'CHECKED_IN', 'DIRECT_WEB'),
           ($2::uuid, $3::uuid, $6, $10::uuid, $8::uuid, $9::date, ($9::date + 3), 1, 0, 'CHECKED_IN', 'DIRECT_WEB')`,
        [
          resForeignId,
          resDomesticId,
          tenantId,
          `PNR-FOR-${suf}`,
          guestForeignId,
          `PNR-DOM-${suf}`,
          unitId,
          unit2Id,
          businessDate,
          guestDomesticId,
        ],
      );

      // Window 3 (Medical Clinic 13/l) for Foreign Guest + Clinical Dossier
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, 3, 'MEDICAL_CLINIC_13L', $4::uuid, $5::uuid, 'OPEN')`,
        [folioWindow3ForeignId, tenantId, resForeignId, clinicVknId, guestForeignId],
      );

      await client.query(
        `INSERT INTO public.health_tourism_exemption_dossier
           (dossier_id, tenant_id, seller_vkn_id, folio_window_id, patient_profile_id, clinic_vkn_id,
            citizenship_country, holds_tr_ykn_residence, days_in_tr_last_365d, passport_no,
            foreign_home_address, entry_stamp_scan_uri, licensed_clinic_premise, service_class,
            gib_exemption_code, physician_approved_by, auditor_approved_by)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $3::uuid,
            'DE', false, 14, 'C44889911',
            'Berliner Str 42, Berlin, Germany', 's3://docs/entry-stamp-hans.pdf', true, 'MEDICAL_FTR_CURE',
            '325', $6::uuid, $7::uuid)`,
        [
          dossierForeignId,
          tenantId,
          clinicVknId,
          folioWindow3ForeignId,
          guestForeignId,
          physicianUserId,
          auditorUserId,
        ],
      );
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('enforces the mandatory 25-minute thermal sanitization buffer in PostgreSQL GiST (23P01 inside buffer, PASS at +25m)', async () => {
    // 1. Book Thermal Cabin A from 10:00 to 11:00 with requiresThermalRefill = true
    const booking1 = await spaRepo.bookSpaAppointmentAtomic(tenantId, {
      guestProfileId: guestDomesticId,
      cabinId: cabinThermalAId,
      serviceId: serviceThermalBathId,
      therapistUserId: therapistMaleId,
      appointmentStartTs: `${businessDate}T10:00:00.000Z`,
      durationMinutes: 60,
      requiresThermalRefill: true,
      postToFolio: false,
    });

    expect(booking1.booking.booking_status).toBe('BOOKED');
    expect(booking1.booking.requires_thermal_refill).toBe(true);
    expect(new Date(booking1.booking.appointment_end_ts).toISOString()).toBe(`${businessDate}T11:00:00.000Z`);
    expect(new Date(booking1.booking.effective_block_end_ts).toISOString()).toBe(`${businessDate}T11:25:00.000Z`);

    // 2. Availability query inside 25m buffer (11:15) excludes Cabin A
    const availDuringBuffer = await spaRepo.getSpaAvailableSlots(tenantId, {
      startTs: `${businessDate}T11:15:00.000Z`,
      durationMinutes: 60,
      requiresThermalRefill: true,
    });
    expect(availDuringBuffer.availableCabins.some((c) => c.cabin_id === cabinThermalAId)).toBe(false);

    // 3. Attempt to book Thermal Cabin A at 11:15 (inside 11:00-11:25 buffer) -> REJECTED with PG 23P01!
    let caughtBufferErr: { code?: string; constraint?: string } | null = null;
    try {
      await spaRepo.bookSpaAppointmentAtomic(tenantId, {
        guestProfileId: guestForeignId,
        cabinId: cabinThermalAId,
        serviceId: serviceThermalBathId,
        therapistUserId: therapistFemaleId,
        appointmentStartTs: `${businessDate}T11:15:00.000Z`,
        durationMinutes: 60,
        requiresThermalRefill: true,
        postToFolio: false,
      });
    } catch (err) {
      caughtBufferErr = err as { code?: string; constraint?: string };
    }
    expect(caughtBufferErr).not.toBeNull();
    expect(caughtBufferErr?.code).toBe('23P01');
    expect(caughtBufferErr?.constraint).toBe('spa_appointment_cabin_excl');

    // 4. Book Thermal Cabin A at 11:25 (exact end of 25-min thermal buffer) -> PASS!
    const booking2 = await spaRepo.bookSpaAppointmentAtomic(tenantId, {
      guestProfileId: guestForeignId,
      cabinId: cabinThermalAId,
      serviceId: serviceThermalBathId,
      therapistUserId: therapistMaleId,
      appointmentStartTs: `${businessDate}T11:25:00.000Z`,
      durationMinutes: 60,
      requiresThermalRefill: true,
      postToFolio: false,
    });
    expect(booking2.booking.booking_status).toBe('BOOKED');
    expect(new Date(booking2.booking.effective_block_end_ts).toISOString()).toBe(`${businessDate}T12:50:00.000Z`);
  });

  it('enforces PG therapist overlap (23P01), shift window, skill certification, gender preference, and daily fatigue credits', async () => {
    // 1. Therapist overlap: therapistMaleId is already booked 10:00-11:00 in Cabin A -> booking in Cabin B at 10:30 fails with PG 23P01!
    //    (use fatiguePointsScore = 0 so fatigue check passes and PG GiST therapist constraint fires!)
    let caughtOverlapErr: { code?: string; constraint?: string } | null = null;
    try {
      await spaRepo.bookSpaAppointmentAtomic(tenantId, {
        guestProfileId: guestDomesticId,
        cabinId: cabinThermalBId,
        therapistUserId: therapistMaleId,
        appointmentStartTs: `${businessDate}T10:30:00.000Z`,
        durationMinutes: 60,
        requiresThermalRefill: false,
        fatiguePointsScore: 0,
        postToFolio: false,
      });
    } catch (err) {
      caughtOverlapErr = err as { code?: string; constraint?: string };
    }
    expect(caughtOverlapErr).not.toBeNull();
    expect(caughtOverlapErr?.code).toBe('23P01');
    expect(caughtOverlapErr?.constraint).toBe('spa_appointment_therapist_excl');

    // 2. Daily fatigue cap: therapistMaleId has cap 6.00 and already used 3.00 + 3.00 = 6.00 from test 1 -> 3rd booking rejected!
    await expect(
      spaRepo.bookSpaAppointmentAtomic(tenantId, {
        guestProfileId: guestDomesticId,
        cabinId: cabinThermalBId,
        serviceId: serviceThermalBathId,
        therapistUserId: therapistMaleId,
        appointmentStartTs: `${businessDate}T14:00:00.000Z`,
        durationMinutes: 60,
        postToFolio: false,
      }),
    ).rejects.toMatchObject({ code: 'THERAPIST_FATIGUE_LIMIT_EXCEEDED' });

    // 3. Off-shift check: 06:00-07:00 TRT (+03:00) is before 08:00 shift_start_time
    await expect(
      spaRepo.bookSpaAppointmentAtomic(tenantId, {
        guestProfileId: guestDomesticId,
        cabinId: cabinThermalBId,
        therapistUserId: therapistFemaleId,
        appointmentStartTs: `${businessDate}T06:00:00+03:00`,
        durationMinutes: 60,
        postToFolio: false,
      }),
    ).rejects.toMatchObject({ code: 'THERAPIST_OFF_SHIFT' });

    // 4. Skill certification mismatch: therapistFemaleId is not certified for 'BALI_MASSAGE'
    await expect(
      spaRepo.bookSpaAppointmentAtomic(tenantId, {
        guestProfileId: guestDomesticId,
        cabinId: cabinThermalBId,
        therapistUserId: therapistFemaleId,
        appointmentStartTs: `${businessDate}T14:00:00.000Z`,
        durationMinutes: 60,
        requiredSkill: 'BALI_MASSAGE',
        postToFolio: false,
      }),
    ).rejects.toMatchObject({ code: 'THERAPIST_SKILL_MISMATCH' });

    // 5. Gender preference mismatch: requesting MALE therapist while assigning therapistFemaleId (F)
    await expect(
      spaRepo.bookSpaAppointmentAtomic(tenantId, {
        guestProfileId: guestDomesticId,
        cabinId: cabinThermalBId,
        therapistUserId: therapistFemaleId,
        appointmentStartTs: `${businessDate}T14:00:00.000Z`,
        durationMinutes: 60,
        genderPreference: 'MALE',
        postToFolio: false,
      }),
    ).rejects.toMatchObject({ code: 'THERAPIST_GENDER_MISMATCH' });
  });

  it('blocks medical thermal cure without SPA-06/SPA-12 clearance, allows after physician clearance, and posts KDVK 13/l Code 325 (0% KDV) vs standard 20% KDV on real stay folio', async () => {
    // 1. No intake signed yet -> REJECTED (MEDICAL_CONTRAINDICATION_CLEARANCE_REQUIRED)
    await expect(
      spaRepo.bookSpaAppointmentAtomic(tenantId, {
        guestProfileId: guestForeignId,
        cabinId: cabinThermalBId,
        serviceId: serviceMedicalCureId,
        therapistUserId: therapistFemaleId,
        appointmentStartTs: `${businessDate}T14:00:00.000Z`,
        reservationId: resForeignId,
      }),
    ).rejects.toMatchObject({ code: 'MEDICAL_CONTRAINDICATION_CLEARANCE_REQUIRED' });

    // 2. Signed intake WITH hypertension flag but NO physician sign-off -> STILL REJECTED!
    await spaRepo.signSpaHealthIntakeClearance(tenantId, {
      guestProfileId: guestForeignId,
      contraindicationFlags: 'HYPERTENSION',
      thermalClearanceStatus: 'CLEARED',
      kvkkSigned: true,
      physicianClearedBy: null,
    });
    await expect(
      spaRepo.bookSpaAppointmentAtomic(tenantId, {
        guestProfileId: guestForeignId,
        cabinId: cabinThermalBId,
        serviceId: serviceMedicalCureId,
        therapistUserId: therapistFemaleId,
        appointmentStartTs: `${businessDate}T14:00:00.000Z`,
        reservationId: resForeignId,
      }),
    ).rejects.toMatchObject({ code: 'MEDICAL_CONTRAINDICATION_CLEARANCE_REQUIRED' });

    // 3. Physician signs clearance -> PASS + KDVK Art. 13/l Code 325 (0% KDV) posted on Window 3 (120.01.001 / 600.03.001)
    await spaRepo.signSpaHealthIntakeClearance(tenantId, {
      guestProfileId: guestForeignId,
      contraindicationFlags: 'HYPERTENSION',
      thermalClearanceStatus: 'CLEARED',
      kvkkSigned: true,
      physicianClearedBy: physicianUserId,
    });

    const exemptBooking = await spaRepo.bookSpaAppointmentAtomic(tenantId, {
      guestProfileId: guestForeignId,
      cabinId: cabinThermalBId,
      serviceId: serviceMedicalCureId,
      therapistUserId: therapistFemaleId,
      appointmentStartTs: `${businessDate}T14:00:00.000Z`,
      reservationId: resForeignId,
      folioWindowNumber: 3,
      healthTourism13lContext: {
        dossierId: dossierForeignId,
        hasFxPaymentProof: true,
        folioWindowNumber: 3,
      },
    });

    expect(exemptBooking.booking.health_intake_signed).toBe(true);
    expect(exemptBooking.booking.is_code_325_exempt).toBe(true);
    expect(exemptBooking.booking.kdv_exemption_code).toBe('325');
    expect(exemptBooking.folioPosting).not.toBeNull();
    expect(exemptBooking.folioPosting?.isCode325Exempt).toBe(true);
    expect(exemptBooking.folioPosting?.kdvRatePct).toBe(0);
    expect(exemptBooking.folioPosting?.kdvAmountTry).toBe('0.00');
    expect(exemptBooking.folioPosting?.netAmountTry).toBe('5000.00');
    expect(exemptBooking.folioPosting?.grossAmountTry).toBe('5000.00');
    expect(exemptBooking.folioPosting?.kdvExemptionCode).toBe('325');
    expect(exemptBooking.folioPosting?.receivableGlAccount).toBe('120.01.001');
    expect(exemptBooking.folioPosting?.revenueGlAccount).toBe('600.03.001');

    // Verify real guest folio balance via CoreFolioAndNightAuditRepository
    const foreignBalance = await folioRepo.getReservationBalanceTry(tenantId, resForeignId);
    expect(foreignBalance).toBe('5000.00');

    // 4. Missing FX payment proof -> automatically downgraded to standard 20% KDV (no Code 325)
    await spaRepo.signSpaHealthIntakeClearance(tenantId, {
      guestProfileId: guestDomesticId,
      contraindicationFlags: 'NONE',
      thermalClearanceStatus: 'CLEARED',
      kvkkSigned: true,
    });

    const nonExemptBooking = await spaRepo.bookSpaAppointmentAtomic(tenantId, {
      guestProfileId: guestDomesticId,
      cabinId: cabinThermalBId,
      serviceId: serviceMedicalCureId,
      therapistUserId: therapistFemaleId,
      appointmentStartTs: `${businessDate}T15:30:00.000Z`,
      reservationId: resDomesticId,
      folioWindowNumber: 3,
      healthTourism13lContext: {
        citizenship: 'DE',
        foreignPassportNumber: 'C99887766',
        hasPassportBioScan: true,
        hasEntryStampOrETicket: true,
        daysInTurkeyLast12Months: 10,
        isMinistryLicensedPremises: true,
        sellerVknId: clinicVknId,
        clinicVknId: clinicVknId,
        serviceClassification: 'MEDICAL_FTR_CURE',
        ftrDoctorPrescriptionId: 'RX-FTR-991',
        hasSignedClinicalCureLogs: true,
        hasFxPaymentProof: false, // Missing mandatory FX proof!
        folioWindowNumber: 3,
        hasMedicalDirectorSignOff: true,
        hasIncomeAuditorSignOff: true,
      },
    });

    expect(nonExemptBooking.booking.is_code_325_exempt).toBe(false);
    expect(nonExemptBooking.booking.kdv_exemption_code).toBeNull();
    expect(nonExemptBooking.folioPosting?.isCode325Exempt).toBe(false);
    expect(nonExemptBooking.folioPosting?.kdvRatePct).toBe(20);
    expect(nonExemptBooking.folioPosting?.kdvAmountTry).toBe('833.33');
    expect(nonExemptBooking.folioPosting?.netAmountTry).toBe('4166.67');
    expect(nonExemptBooking.folioPosting?.grossAmountTry).toBe('5000.00');
    expect(nonExemptBooking.folioPosting?.missing13lRequirements.length).toBeGreaterThan(0);

    const domesticBalance = await folioRepo.getReservationBalanceTry(tenantId, resDomesticId);
    expect(domesticBalance).toBe('5000.00');

    // 5. Full lifecycle BOOKED -> CHECKED_IN -> IN_SERVICE -> COMPLETED + Therapist Commission + 25m Sanitization Task
    const checkedIn = await spaRepo.transitionSpaAppointmentStatus(
      tenantId,
      exemptBooking.booking.spa_booking_id,
      'CHECKED_IN',
    );
    expect(checkedIn.booking_status).toBe('CHECKED_IN');

    const inService = await spaRepo.transitionSpaAppointmentStatus(
      tenantId,
      exemptBooking.booking.spa_booking_id,
      'IN_SERVICE',
    );
    expect(inService.booking_status).toBe('IN_SERVICE');

    const completed = await spaRepo.completeSpaAppointmentAndAccrueCommission(
      tenantId,
      exemptBooking.booking.spa_booking_id,
    );
    expect(completed.booking.booking_status).toBe('COMPLETED');
    expect(completed.commissionLedgerRow).not.toBeNull();
    // therapistFemaleId has 18% commission on 5000.00 TRY = 900.00 TRY
    expect(completed.commissionLedgerRow?.commission_rate_pct).toBe('18.00');
    expect(completed.commissionLedgerRow?.gross_service_amount_try).toBe('5000.00');
    expect(completed.commissionLedgerRow?.commission_amount_try).toBe('900.00');
    expect(completed.commissionLedgerRow?.ledger_status).toBe('ACCRUED');

    // 25-minute thermal sanitization turnaround task persisted in PG
    expect(completed.sanitizationTaskRow).not.toBeNull();
    expect(completed.sanitizationTaskRow?.buffer_minutes).toBe(25);
    expect(completed.sanitizationTaskRow?.task_status).toBe('PENDING_SANITIZATION');

    // Invalid transition from COMPLETED -> CANCELLED rejected
    await expect(
      spaRepo.transitionSpaAppointmentStatus(
        tenantId,
        exemptBooking.booking.spa_booking_id,
        'CANCELLED',
      ),
    ).rejects.toMatchObject({ code: 'INVALID_SPA_LIFECYCLE_TRANSITION' });

    // Cancelling nonExemptBooking (15:30) releases its GiST slot so re-booking 15:30 succeeds
    const cancelled = await spaRepo.transitionSpaAppointmentStatus(
      tenantId,
      nonExemptBooking.booking.spa_booking_id,
      'CANCELLED',
    );
    expect(cancelled.booking_status).toBe('CANCELLED');

    const rebooked = await spaRepo.bookSpaAppointmentAtomic(tenantId, {
      guestProfileId: guestForeignId,
      cabinId: cabinThermalBId,
      serviceId: serviceMedicalCureId,
      therapistUserId: therapistFemaleId,
      appointmentStartTs: `${businessDate}T15:30:00.000Z`,
      postToFolio: false,
    });
    expect(rebooked.booking.booking_status).toBe('BOOKED');
  });
});
