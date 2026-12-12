import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CanonicalFnbSpaRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { DOMAIN_ROUTER_REGISTRY, type RpcExecutionContext } from '../routers/domain-routers.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 07 — Edge RPC spaFiveDGrid Live PostgreSQL 17.11 & evaluateHealthTourism13lExemption Code 325 E2E', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 4 });
  const spaRepo = new CanonicalFnbSpaRepository(driver);

  const tenantKey = `s07_edge_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-08-12';

  const clinicVknId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const cabinId = crypto.randomUUID();
  const therapistId = crypto.randomUUID();
  const doctorId = crypto.randomUUID();
  const serviceId = crypto.randomUUID();
  const guestId = crypto.randomUUID();
  const reservationId = crypto.randomUUID();

  const ctx: RpcExecutionContext = {
    rpcId: `rpc-s07-${suf}`,
    router: 'spaFiveDGrid',
    procedure: 'bookSpaTreatment',
    callType: 'MUTATION',
    actor: {
      id: doctorId,
      staffUserUuid: doctorId,
      tenantUuid: tenantId,
      tenantId,
      roleCode: 'SPA_MANAGER',
      departmentNo: 5,
      privilegeTier: 40,
      isActive: true,
      sgkVerified: true,
      allowedVknIds: [clinicVknId],
    },
    scopeContext: {
      vknId: tenantId,
    },
    tenantId,
  };

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S07E_${suf}`, `Sprint07 Edge Spa ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint07 Edge Clinic AS', 'Bolu VD', 'MEDICAL_CLINIC', 2, 1)`,
        [clinicVknId, tenantId, `79${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Edge Thermal Spa', 5, 'SPA_WELLNESS', 'CC-SPA-E1')`,
        [profitCenterId, tenantId, clinicVknId, `SPAE_${suf}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Wing E7', 'HOTEL_WING')`,
        [blockId, tenantId, `BE7_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite E7', 2, 1)`,
        [catId, tenantId, `TSE7_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES ($1::uuid, $2::uuid, '801', $3::uuid, 8, 'SEC-8', $4::uuid, 'OCCUPIED', 'INSPECTED')`,
        [unitId, tenantId, blockId, catId],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Leyla Therapist', 'SPA_THERAPIST', 5, 10, true),
           ($2::uuid, $3::uuid, $5, 'Dr. Kemal FTR', 'MEDICAL_DIRECTOR', 5, 40, true)`,
        [therapistId, doctorId, tenantId, `leyla_${suf}`, `kemal_${suf}`],
      );
      await client.query(
        `INSERT INTO public.spa_therapist_roster
           (therapist_user_id, tenant_id, therapist_gender, certified_modalities, daily_fatigue_cap_pts, commission_rate_pct, shift_start_time, shift_end_time, is_active)
         VALUES ($1::uuid, $2::uuid, 'F', ARRAY['MEDICAL_FTR_CURE', 'THERMAL_BATH'], 10.00, 20.00, '08:00:00', '20:00:00', true)`,
        [therapistId, tenantId],
      );
      await client.query(
        `INSERT INTO public.spa_cabin_resource
           (cabin_id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath, capability_tags, aile_banyosu_state)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'EDGE-THERM-01', true, ARRAY['THERMAL_TUB'], 'READY_INSPECTED')`,
        [cabinId, tenantId, clinicVknId],
      );
      await client.query(
        `INSERT INTO public.spa_service_menu_item
           (service_id, tenant_id, profit_center_id, service_code, service_name_tr, duration_minutes,
            turnaround_buffer_mins, required_therapist_cnt, required_modality_tag, requires_thermal_refill,
            fatigue_points_score, sale_price_try, tax_type_code, requires_medical_clearance, service_classification)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'EDGE-FTR-60', 'Medikal Termal Kur 60dk', 60, 25, 1, 'MEDICAL_FTR_CURE', true, 2.00, 4000.00, 'KDV_EXEMPT_13L', true, 'MEDICAL_FTR_CURE')`,
        [serviceId, tenantId, profitCenterId],
      );
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, holds_tr_ykn_residence, first_name, last_name)
         VALUES ($1::uuid, $2::uuid, 'PASSPORT', 'C77665544', 'DE', false, 'Anna', 'Schmidt')`,
        [guestId, tenantId],
      );
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
            arrival_date, departure_date, adult_count, child_count, reservation_status, channel_source_code)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::date, ($6::date + 4), 1, 0, 'CHECKED_IN', 'DIRECT_WEB')`,
        [reservationId, tenantId, `PNR-E7-${suf}`, guestId, unitId, businessDate],
      );
    });

    await spaRepo.signSpaHealthIntakeClearance(tenantId, {
      guestProfileId: guestId,
      contraindicationFlags: 'NONE',
      thermalClearanceStatus: 'CLEARED',
      kvkkSigned: true,
      physicianClearedBy: doctorId,
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('wires evaluateHealthTourism13lExemption (Code 325 0% KDV) into real PG stay folio and enforces 25m thermal GiST buffer', async () => {
    const bookHandler = DOMAIN_ROUTER_REGISTRY.spaFiveDGrid.procedures['bookSpaTreatment']?.handler;
    expect(bookHandler).toBeDefined();

    // 1. Book via Edge RPC with full KDVK Art. 13/l criteria -> 0% KDV Code 325 on Window 3
    const res1 = (await bookHandler!(
      {
        tenantId,
        guestProfileId: guestId,
        cabinId,
        serviceId,
        therapistUserId: therapistId,
        appointmentStartTs: `${businessDate}T10:00:00.000Z`,
        reservationId,
        folioWindowNumber: 3,
        grossAmountTry: '4000.00',
        healthTourism13l: {
          citizenship: 'DE',
          hasTurkishCitizenshipOrMaviKart: false,
          hasYknResidencyPermit: false,
          daysInTurkeyLast12Months: 12,
          foreignPassportNumber: 'C77665544',
          hasPassportBioScan: true,
          hasEntryStampOrETicket: true,
          isMinistryLicensedPremises: true,
          sellerVknId: clinicVknId,
          clinicVknId: clinicVknId,
          serviceClassification: 'MEDICAL_FTR_CURE',
          ftrDoctorPrescriptionId: 'RX-FTR-2026-01',
          hasSignedClinicalCureLogs: true,
          hasFxPaymentProof: true,
          folioWindowNumber: 3,
          hasAccommodationOrFnbItemsInWindow: false,
          hasMedicalDirectorSignOff: true,
          hasIncomeAuditorSignOff: true,
        },
      },
      ctx,
    )) as Record<string, unknown>;

    expect(res1['status']).toBe('BOOKED_CONFIRMED');
    expect(res1['isCode325Exempt']).toBe(true);
    const domain = res1['domainResult'] as Record<string, unknown>;
    const posting = domain['folioPosting'] as Record<string, unknown>;
    expect(posting['kdvRatePct']).toBe(0);
    expect(posting['kdvAmountTry']).toBe('0.00');
    expect(posting['kdvExemptionCode']).toBe('325');
    expect(posting['receivableGlAccount']).toBe('120.01.001');
    expect(posting['revenueGlAccount']).toBe('600.03.001');

    // 2. Booking inside 25-min thermal buffer (11:10) via Edge RPC -> REJECTED with PG 23P01!
    await expect(
      bookHandler!(
        {
          tenantId,
          guestProfileId: guestId,
          cabinId,
          serviceId,
          therapistUserId: therapistId,
          appointmentStartTs: `${businessDate}T11:10:00.000Z`,
          postToFolio: false,
        },
        ctx,
      ),
    ).rejects.toMatchObject({ code: '23P01' });

    // 3. Booking after 25-min thermal buffer (11:25) with missing FX proof -> downgraded to 20% KDV
    const res3 = (await bookHandler!(
      {
        tenantId,
        guestProfileId: guestId,
        cabinId,
        serviceId,
        therapistUserId: therapistId,
        appointmentStartTs: `${businessDate}T11:25:00.000Z`,
        reservationId,
        folioWindowNumber: 3,
        grossAmountTry: '4000.00',
        healthTourism13l: {
          citizenship: 'DE',
          hasTurkishCitizenshipOrMaviKart: false,
          hasYknResidencyPermit: false,
          daysInTurkeyLast12Months: 12,
          foreignPassportNumber: 'C77665544',
          hasPassportBioScan: true,
          hasEntryStampOrETicket: true,
          isMinistryLicensedPremises: true,
          sellerVknId: clinicVknId,
          clinicVknId: clinicVknId,
          serviceClassification: 'MEDICAL_FTR_CURE',
          ftrDoctorPrescriptionId: 'RX-FTR-2026-02',
          hasSignedClinicalCureLogs: true,
          hasFxPaymentProof: false, // Missing FX proof -> standard 20% KDV
          folioWindowNumber: 3,
          hasAccommodationOrFnbItemsInWindow: false,
          hasMedicalDirectorSignOff: true,
          hasIncomeAuditorSignOff: true,
        },
      },
      ctx,
    )) as Record<string, unknown>;

    expect(res3['status']).toBe('BOOKED_CONFIRMED');
    expect(res3['isCode325Exempt']).toBe(false);
    const domain3 = res3['domainResult'] as Record<string, unknown>;
    const posting3 = domain3['folioPosting'] as Record<string, unknown>;
    expect(posting3['kdvRatePct']).toBe(20);
    expect(posting3['kdvExemptionCode']).toBeNull();
  });
});
