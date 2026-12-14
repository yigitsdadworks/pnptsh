import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { h, renderToHtml } from '@panoptesh/ui';
import { signActorSessionContext } from '@panoptesh/kernel';
import {
  CoreFolioAndNightAuditRepository,
  CoreHkAndCmmsRepository,
  ReservationLifecycleRepository,
  PostgresPoolSqlDriver,
} from '../index.js';
import '../../../../apps/edge-api-server/src/routers/domain-routers.js';
import { DOMAIN_ROUTER_HANDLERS } from '../../../../apps/edge-api-server/src/routers/domain-router-handlers.js';
import { createGuestOwnerSuperAppServer } from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.js';
import {
  GuestAndOwnerSuperAppScreen,
  resetLiveGuestOwnerSuperAppStore,
} from '../../../../apps/guest-owner-superapp/src/screens/GuestSuperAppScreens.js';
import {
  MaidRoomTurnoverScreen,
  ValetAndPoolPlantScreen,
} from '../../../../apps/staff-mobile-pwa/src/screens/StaffMobileScreens.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-8 Sprint 06 — B2B Contracting (P1-06), KMK Art. 31 (P1-07), SuperApp PDF/Tickets/UI (P1-08/09/14), HK Discrepancy (P1-10) & Staff PWA (P1-13)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const hkRepo = new CoreHkAndCmmsRepository(driver);
  const resRepo = new ReservationLifecycleRepository(driver);

  const tenantId = crypto.randomUUID();
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-07-15';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId1 = crypto.randomUUID();
  const unitId2 = crypto.randomUUID();
  const unitId3 = crypto.randomUUID();
  const extraUnitsForUnitMixup: string[] = Array.from({ length: 7 }, () => crypto.randomUUID());

  const staffSupervisorId = crypto.randomUUID();
  const staffMaidId = crypto.randomUUID();

  const guestProfileId = crypto.randomUUID();
  const owner1ProfileId = crypto.randomUUID();
  const owner2ProfileId = crypto.randomUUID();
  const owner3ProfileId = crypto.randomUUID();
  const proxyHolderProfileId = crypto.randomUUID();

  const cariId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const toContractId = crypto.randomUUID();
  const contractCode = `B2B-S06-${suf.toUpperCase()}`;

  const targetResId = crypto.randomUUID();
  const targetPnr = `S06-${suf.toUpperCase()}`;
  const otherSeasonResId = crypto.randomUUID();
  const folioWindowId = crypto.randomUUID();
  const tsContract1Id = crypto.randomUUID();
  const tsContract2Id = crypto.randomUUID();
  const tsContractNo1 = `DM-S06-1-${suf.toUpperCase()}`;
  const tsContractNo2 = `DM-S06-2-${suf.toUpperCase()}`;
  const logoGpRefUid = crypto.randomUUID();

  const routerCtx = {
    actor: {
      id: staffSupervisorId,
      roleCode: 'GENERAL_MANAGER',
      privilegeTier: 40,
      departmentNo: 1,
    },
    scopeContext: {
      tenantId,
      vknId,
    },
    correlationId: `corr-s06-${suf}`,
  } as unknown as Parameters<typeof DOMAIN_ROUTER_HANDLERS.b2bTourOperator.updateStopSaleRelease>[1];

  beforeAll(async () => {
    const packageId = crypto.randomUUID();
    const cancelPolicyId = crypto.randomUUID();

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date
         ) VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S06_${suf}`, `Wave8 Sprint06 Resort ${suf}`, businessDate],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr
         ) VALUES ($1::uuid, $2::uuid, $3, $4, 'Afyonkarahisar VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantId, `66${String(crypto.randomInt(10_000_000, 99_999_999))}`, `Sprint06 Operator ${suf}`],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type
         ) VALUES ($1::uuid, $2::uuid, $3, 'Sprint06 Block', 'HOTEL_WING')`,
        [blockId, tenantId, `B06_${suf}`],
      );

      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr, max_adults, max_children
         ) VALUES ($1::uuid, $2::uuid, $3, 'Deluxe Thermal Suite', 4, 2)`,
        [categoryId, tenantId, `C06_${suf}`],
      );

      const allUnitIds = [unitId1, unitId2, unitId3, ...extraUnitsForUnitMixup];
      for (let i = 0; i < allUnitIds.length; i++) {
        await client.query(
          `INSERT INTO public.physical_unit (
             unit_id, tenant_id, block_id, category_id, unit_number, floor_number,
             hk_section_code, hk_condition_status, fo_occupancy_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, 1, 'SEC-6', 'DIRTY', 'OCCUPIED')`,
          [allUnitIds[i], tenantId, blockId, categoryId, `S06-${101 + i}`],
        );
      }

      // Staff users
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, supervisor_override_cap, is_active
         ) VALUES
           ($1::uuid, $3::uuid, $4, 'HK Supervisor S06', 'HOUSEKEEPING_SUPERVISOR', 7, 30, 5000.00, true),
           ($2::uuid, $3::uuid, $5, 'HK Attendant S06', 'ROOM_ATTENDANT', 7, 10, 0.00, true)`,
        [staffSupervisorId, staffMaidId, tenantId, `sup_${suf}`, `maid_${suf}`],
      );

      // Profiles
      const profiles = [
        [guestProfileId, 'Ahmet', 'Yilmaz'],
        [owner1ProfileId, 'Mehmet', 'Demir'],
        [owner2ProfileId, 'Ayse', 'Kaya'],
        [owner3ProfileId, 'Fatma', 'Celik'],
        [proxyHolderProfileId, 'Hasan', 'Vekil'],
      ] as const;
      for (const [pid, first, last] of profiles) {
        await client.query(
          `INSERT INTO public.golden_profile (
             profile_id, tenant_id, first_name, last_name, citizenship_country
           ) VALUES ($1::uuid, $2::uuid, $3, $4, 'TR')`,
          [pid, tenantId, first, last],
        );
      }

      // B2B Cari, Package, Cancel Policy, Rate Plan, Contract, EB Tiers, RMS Daily Grid
      await client.query(
        `INSERT INTO public.b2b_cari_account (
           cari_id, tenant_id, account_type, logo_arp_code, vkn_tax_number, legal_title, contract_currency
         ) VALUES ($1::uuid, $2::uuid, 'TOUR_OPERATOR', $3, '1234567890', 'Sprint06 Tour Operator A.S.', 'TRY')`,
        [cariId, tenantId, `120.02.S06_${suf.toUpperCase()}`],
      );

      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Half Board')`,
        [packageId, tenantId, `PK06_${suf}`],
      );

      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
         VALUES ($1::uuid, $2::uuid, $3, 'FIRST_NIGHT')`,
        [cancelPolicyId, tenantId, `PL06_${suf}`],
      );

      await client.query(
        `INSERT INTO public.rms_rate_plan (
           rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id
         ) VALUES ($1::uuid, $2::uuid, $3, 'Sprint06 B2B Net', $4::uuid, $5::uuid)`,
        [ratePlanId, tenantId, `RP06_${suf}`, packageId, cancelPolicyId],
      );

      await client.query(
        `INSERT INTO public.b2b_tour_operator_contract (
           to_contract_id, tenant_id, cari_id, contract_code, season_year,
           contract_currency, rate_plan_id, free_pax_group_ratio
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 2026, 'TRY', $5::uuid, 20)`,
        [toContractId, tenantId, cariId, contractCode, ratePlanId],
      );

      // Chained EB tiers: 20% + 10% => retained = 0.8 * 0.9 = 0.72 => discount = 0.2800
      await client.query(
        `INSERT INTO public.b2b_contract_eb_tier (
           eb_tier_id, tenant_id, to_contract_id, tier_code,
           booking_window_start, booking_window_end, stay_window_start, stay_window_end,
           discount_pct, payment_due_date
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, 'EB-1', '2026-01-01', '2026-03-31', '2026-05-01', '2026-10-31', 20.00, '2026-04-15'),
           ($2::uuid, $3::uuid, $4::uuid, 'EB-2', '2026-04-01', '2026-04-30', '2026-05-01', '2026-10-31', 10.00, '2026-05-15')`,
        [crypto.randomUUID(), crypto.randomUUID(), tenantId, toContractId],
      );

      // RMS grid: 2 nights (2026-07-15, 2026-07-16): double_rate=1000, extra_adult_rate=300
      for (const stayDate of ['2026-07-15', '2026-07-16']) {
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid (
             tenant_id, rate_plan_id, category_id, stay_date,
             single_rate, double_rate, extra_adult_rate
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 800.00, 1000.00, 300.00)`,
          [tenantId, ratePlanId, categoryId, stayDate],
        );
      }

      // Target reservation: 3 adults, 2 nights => raw grid = (1000 + 300) * 2 = 2600.00; after 28% EB = 1872.00
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, agency_cari_id,
           booked_category_id, assigned_unit_id, rate_plan_id, channel_source_code,
           arrival_date, departure_date, adult_count, child_count,
           agreed_total_try, agreed_nightly_breakdown_jsonb, reservation_status
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
           $6::uuid, $7::uuid, $8::uuid, 'TOUR_OPERATOR',
           '2026-07-15', '2026-07-17', 3, 0,
           1872.00, '{}'::jsonb, 'CHECKED_IN'
         )`,
        [targetResId, tenantId, targetPnr, guestProfileId, cariId, categoryId, unitId1, ratePlanId],
      );

      // Second reservation in 2027 on the SAME agency (must NOT pollute 2026 or target reservation check)
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, agency_cari_id,
           booked_category_id, assigned_unit_id, rate_plan_id, channel_source_code,
           arrival_date, departure_date, adult_count, child_count,
           agreed_total_try, agreed_nightly_breakdown_jsonb, reservation_status
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
           $6::uuid, $7::uuid, $8::uuid, 'TOUR_OPERATOR',
           '2027-07-15', '2027-07-17', 2, 0,
           5000.00, '{}'::jsonb, 'CONFIRMED'
         )`,
        [otherSeasonResId, tenantId, `P27-${suf.toUpperCase()}`, guestProfileId, cariId, categoryId, unitId2, ratePlanId],
      );

      // Folio window + real PG ledger entry for P1-08 PDF test
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose, payer_profile_id, seller_vkn_id, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_INCIDENTALS', $4::uuid, $5::uuid, 'OPEN')`,
        [folioWindowId, tenantId, targetResId, guestProfileId, vknId],
      );

      // Statutory tax schedule for balanced folio posting
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule
           (tenant_id, tax_type_code, rate_percent, effective_from, effective_to)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2026-01-01'::date, NULL),
                ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2026-01-01'::date, NULL)`,
        [tenantId],
      );

      // 2 deeded units in timeshare_deed_contract for P1-07 & P1-08 & P1-09
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights,
           period_co_owner_num, period_co_owner_den, tapu_unit_share_num, tapu_unit_share_den,
           buyer_profile_id, contract_currency, total_contract_price, signed_at, cooling_off_ends_at, contract_status
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5, 'KMK_634_DEED_MIN_15D',
            $7::uuid, 28, 15, 1, 24, 1, 100, $9::uuid, 'TRY', 450000.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '16 days', 'ACTIVE'),
           ($2::uuid, $3::uuid, $4::uuid, $6, 'KMK_634_DEED_MIN_15D',
            $8::uuid, 29, 15, 1, 24, 1, 100, $10::uuid, 'TRY', 460000.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '16 days', 'ACTIVE')`,
        [
          tsContract1Id,
          tsContract2Id,
          tenantId,
          vknId,
          tsContractNo1,
          tsContractNo2,
          unitId1,
          unitId2,
          owner1ProfileId,
          owner2ProfileId,
        ],
      );

      // Authoritative rental_pool_consignment_payout for P1-08 PDF test
      await client.query(
        `INSERT INTO public.rental_pool_consignment_payout (
           payout_id, tenant_id, ts_contract_id, owner_profile_id, fiscal_year,
           tri_party_mandate_signed, payout_tax_regime, gross_room_revenue_try,
           ota_agency_comm_try, hk_turnover_fee_try, operator_mgmt_share_try,
           net_distributable_try, aidat_mahsup_offset_try, gvk_stopaj_rate_pct,
           gvk_stopaj_amount_try, kdv2_reverse_charge_try, net_bank_payout_try,
           logo_ext_ref_uid, mahsup_settlement_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, 2026,
           true, 'GVK_94_CODE_041', 20000.00,
           0.00, 1000.00, 4000.00,
           15000.00, 2000.00, 20.00,
           3000.00, 0.00, 10000.00,
           $5::uuid, 'SETTLED'
         )`,
        [crypto.randomUUID(), tenantId, tsContract1Id, owner1ProfileId, logoGpRefUid],
      );

      // Open HOA Aidat installment for P1-09 EFT verification test
      const budgetProjectId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.hoa_annual_budget_project (
           budget_project_id, tenant_id, hoa_vkn_id, fiscal_year,
           equal_share_pool_try, arsa_payi_pool_try, notified_owners_at, objection_window_ends, project_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 2026,
           50000.00, 50000.00, '2026-01-01'::date, '2026-01-08'::date, 'FINALIZED'
         )`,
        [budgetProjectId, tenantId, vknId],
      );

      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual (
           aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id,
           due_date, principal_amount_try, paid_principal_try, simple_delay_comp_try,
           billing_year_month, accrual_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           '2026-07-01'::date, 2500.00, 0.00, 0.00, '2026-07', 'OPEN'
         )`,
        [crypto.randomUUID(), tenantId, vknId, budgetProjectId, tsContract1Id],
      );
    });

    // Post balanced double-entry folio charge for P1-08 PDF test
    await folioRepo.postFolioCharge(tenantId, {
      reservationId: targetResId,
      windowNumber: 1,
      trxCode: 'ROOM_CHARGE',
      grossAmountTry: '1120.00',
      applyAccommodationTax: true,
      description: 'PG_AUTHORITATIVE_THERMAL_SUITE_STAY',
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('P1-10: blocks CLEAN and INSPECTED while unresolved DND/SKIP/SLEEP_OUT exists and resolves linked service_ticket inside resolveDiscrepancy', async () => {
    const task = await hkRepo.createHkTask(tenantId, {
      unitId: unitId1,
      taskType: 'STAYOVER_CLEAN',
      assignedAttendantId: staffMaidId,
    });

    await hkRepo.advanceHkTaskStatus(tenantId, task.hk_task_id, 'IN_PROGRESS', {
      userId: staffMaidId,
      roleCode: 'ROOM_ATTENDANT',
      privilegeTier: 10,
      departmentNo: 7,
    });

    // Flag SLEEP_OUT discrepancy (auto-creates Dept 05 service_ticket)
    const discReport = await hkRepo.flagRoomDiscrepancy(
      tenantId,
      {
        unitId: unitId1,
        hkTaskId: task.hk_task_id,
        discrepancyType: 'SLEEP_OUT',
        notes: 'No luggage in occupied room',
      },
      {
        userId: staffMaidId,
        roleCode: 'ROOM_ATTENDANT',
        privilegeTier: 10,
        departmentNo: 7,
      },
    );
    expect(discReport.discrepancyType).toBe('SLEEP_OUT');
    expect(discReport.alertTicketId).toBeTruthy();

    // 1. advanceHkTaskStatus -> CLEAN must reject with 409 HK_UNRESOLVED_DISCREPANCY_BLOCK
    await expect(
      hkRepo.advanceHkTaskStatus(tenantId, task.hk_task_id, 'CLEAN', {
        userId: staffMaidId,
        roleCode: 'ROOM_ATTENDANT',
        privilegeTier: 10,
        departmentNo: 7,
      }),
    ).rejects.toMatchObject({
      name: 'HkInterlockError',
      statusCode: 409,
      code: 'HK_UNRESOLVED_DISCREPANCY_BLOCK',
    });

    // 2. Direct room status update -> CLEAN and INSPECTED must also reject with 409 HK_UNRESOLVED_DISCREPANCY_BLOCK
    await expect(
      resRepo.updateUnitHousekeepingStatus(tenantId, unitId1, 'CLEAN'),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'HK_UNRESOLVED_DISCREPANCY_BLOCK',
    });
    await expect(
      resRepo.updateUnitHousekeepingStatus(tenantId, unitId1, 'INSPECTED'),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'HK_UNRESOLVED_DISCREPANCY_BLOCK',
    });

    // 3. resolveDiscrepancy must clear discrepancy AND resolve linked service_ticket in PG
    const resolvedTask = await hkRepo.resolveDiscrepancy(
      tenantId,
      task.hk_task_id,
      'Front Office confirmed guest departed early',
    );
    expect(resolvedTask.sleep_skip_discrepancy).toBe('NONE');
    expect(resolvedTask.discrepancy_resolved_at).toBeTruthy();

    const ticketState = await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `SELECT set_config('app.current_actor_kind', 'SYSTEM_SLA_WORKER', true),
                set_config('app.current_privilege_tier', '99', true),
                set_config('app.current_is_ymm_auditor', 'false', true)`,
      );
      const r = await client.query<{ ticket_status: string; resolved_at: string | null }>(
        `SELECT ticket_status, resolved_at::text
           FROM public.service_ticket
          WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid`,
        [tenantId, discReport.alertTicketId],
      );
      return r.rows[0];
    });
    expect(ticketState?.ticket_status).toBe('RESOLVED');
    expect(ticketState?.resolved_at).toBeTruthy();

    // 4. After resolution, CLEAN -> INSPECTED succeeds
    const cleaned = await hkRepo.advanceHkTaskStatus(tenantId, task.hk_task_id, 'CLEAN', {
      userId: staffMaidId,
      roleCode: 'ROOM_ATTENDANT',
      privilegeTier: 10,
      departmentNo: 7,
    });
    expect(cleaned.task_status).toBe('CLEAN_DONE');

    const inspected = await hkRepo.advanceHkTaskStatus(tenantId, task.hk_task_id, 'INSPECTED', {
      userId: staffSupervisorId,
      roleCode: 'HOUSEKEEPING_SUPERVISOR',
      privilegeTier: 30,
      departmentNo: 7,
    });
    expect(inspected.task_status).toBe('INSPECTED');
  });

  it('P1-06: verifyAgencyProformaFiyatKontrol subtracts chainedEbDiscountPct & scopes to target reservation; updateStopSaleRelease enqueues OTA_ARI_STOP_SALE', async () => {
    const checkRes = await DOMAIN_ROUTER_HANDLERS.b2bTourOperator.verifyAgencyProformaFiyatKontrol(
      {
        tenantId,
        contractCode,
        reservationId: targetResId,
        agencyVoucherNo: `VCH-S06-${suf}`,
        proformaGrossTry: '1872.00',
      },
      routerCtx,
    );

    const domainResult = (checkRes as unknown as { domainResult: Record<string, unknown> }).domainResult;
    // Scoped to targetResId only (ignores 2027 reservation of 5000 TRY)
    expect(domainResult['liveReservationCount']).toBe(1);
    expect(domainResult['chainedEarlyBirdDiscountPct']).toBe('0.2800');
    // Raw = (1000 double + 300 extra adult) * 2 nights = 2600.00; * 0.72 = 1872.00
    expect(domainResult['rawGridTariffTry']).toBe('2600.00');
    expect(domainResult['contractedTariffTry']).toBe('1872.00');
    expect(domainResult['proformaFiyatKontrolVarianceTry']).toBe('0.00');
    expect(domainResult['isZeroVariance']).toBe(true);
    expect(domainResult['fiyatKontrolStatus']).toBe('VERIFIED_ZERO_VARIANCE');

    // updateStopSaleRelease must enqueue OTA_ARI_STOP_SALE in integration_transactional_outbox
    const stopRes = await DOMAIN_ROUTER_HANDLERS.b2bTourOperator.updateStopSaleRelease(
      {
        tenantId,
        contractCode,
        stopSale: true,
        releaseDaysBefore: 5,
        startDate: '2026-07-15',
        endDate: '2026-07-20',
      },
      routerCtx,
    );
    const stopDomain = (stopRes as unknown as { domainResult: Record<string, unknown> }).domainResult;
    expect(stopDomain['stopSaleActive']).toBe(true);
    expect(stopDomain['otaAriOutboxId']).toBeTruthy();

    const outboxRow = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        target_system: string;
        delivery_status: string;
        payload_jsonb: Record<string, unknown>;
      }>(
        `SELECT target_system, delivery_status, payload_jsonb
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantId, String(stopDomain['otaAriOutboxId'])],
      );
      return r.rows[0];
    });
    expect(outboxRow?.target_system).toBe('OTA_ARI_STOP_SALE');
    expect(outboxRow?.delivery_status).toBe('PENDING');
    expect(outboxRow?.payload_jsonb?.['stopSale']).toBe(true);
    expect(outboxRow?.payload_jsonb?.['contractCode']).toBe(contractCode);
  });

  it('P1-07: KMK Art. 31 assembly vote computes totalIndependentUnits & heldProxyCount strictly from PG and does not conflate own shares with maxProxiesAllowed', async () => {
    const sessionId = `GA-S06-${suf}`;

    // Tenant has 2 deeded units in timeshare_deed_contract => maxProxiesAllowed = 2 (KMK Art. 31 <= 40 units)
    // Client attempts to spoof totalIndependentUnits = 10000 and heldProxyCount = 0!
    const vote1 = await DOMAIN_ROUTER_HANDLERS.hoaAidatAndAssembly.castGeneralAssemblyArsaPayiVote(
      {
        tenantId,
        resolutionId: sessionId,
        assemblySessionId: sessionId,
        ownerId: owner1ProfileId,
        proxyHolderProfileId,
        isProxyVote: true,
        ownerShares: 1,
        totalIndependentUnits: 10000,
        heldProxyCount: 0,
        vote: 'FOR',
      },
      routerCtx,
    );
    const r1 = (vote1 as unknown as { domainResult: Record<string, unknown> }).domainResult;
    expect(r1['totalIndependentUnits']).toBe(2);
    expect(r1['heldProxyCount']).toBe(1);
    expect(r1['voteAccepted']).toBe(true);

    // 2nd proxy vote for same proxy holder -> still allowed (2 <= 2)
    const vote2 = await DOMAIN_ROUTER_HANDLERS.hoaAidatAndAssembly.castGeneralAssemblyArsaPayiVote(
      {
        tenantId,
        resolutionId: sessionId,
        assemblySessionId: sessionId,
        ownerId: owner2ProfileId,
        proxyHolderProfileId,
        isProxyVote: true,
        ownerShares: 1,
        totalIndependentUnits: 10000,
        heldProxyCount: 0,
        vote: 'FOR',
      },
      routerCtx,
    );
    const r2 = (vote2 as unknown as { domainResult: Record<string, unknown> }).domainResult;
    expect(r2['totalIndependentUnits']).toBe(2);
    expect(r2['heldProxyCount']).toBe(2);
    expect(r2['voteAccepted']).toBe(true);

    // 3rd proxy vote for same proxy holder -> MUST be rejected even though client spoofs totalIndependentUnits=10000 & heldProxyCount=0
    const vote3 = await DOMAIN_ROUTER_HANDLERS.hoaAidatAndAssembly.castGeneralAssemblyArsaPayiVote(
      {
        tenantId,
        resolutionId: sessionId,
        assemblySessionId: sessionId,
        ownerId: owner3ProfileId,
        proxyHolderProfileId,
        isProxyVote: true,
        ownerShares: 1,
        totalIndependentUnits: 10000,
        heldProxyCount: 0,
        vote: 'FOR',
      },
      routerCtx,
    );
    const r3 = (vote3 as unknown as { domainResult: Record<string, unknown> }).domainResult;
    expect(r3['totalIndependentUnits']).toBe(2);
    expect(r3['heldProxyCount']).toBe(3);
    expect(r3['voteAccepted']).toBe(false);
    expect(r3['rejectionCode']).toBe('KMK_ART_31_PROXY_CAP_EXCEEDED');

    // Verify no unit mixup between own shares (oneThirdCap) and maxProxiesAllowed:
    // Seed 7 more deeded units => 9 deeded units total => oneThirdCap = 3, maxProxiesAllowed = 2.
    // A proxy vote with rawOwnerShares=3 and heldProxyCount=1 must get effectiveVotingShares=3 (NOT capped to maxProxiesAllowed=2)!
    await driver.withTenantTransaction(tenantId, async (client) => {
      for (let i = 0; i < extraUnitsForUnitMixup.length; i++) {
        await client.query(
          `INSERT INTO public.timeshare_deed_contract (
             ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
             unit_id, annual_period_no, period_nights,
             period_co_owner_num, period_co_owner_den, tapu_unit_share_num, tapu_unit_share_den,
             buyer_profile_id, contract_currency, total_contract_price, signed_at, cooling_off_ends_at, contract_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D',
             $5::uuid, $6, 15, 1, 24, 1, 100, $7::uuid, 'TRY', 400000.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '16 days', 'ACTIVE'
           )`,
          [
            crypto.randomUUID(),
            tenantId,
            vknId,
            `DM-S06-EXTRA-${i}-${suf}`,
            extraUnitsForUnitMixup[i],
            1 + i,
            owner1ProfileId,
          ],
        );
      }
    });

    const sessionId2 = `GA-S06-MIX-${suf}`;
    const mixVote = await DOMAIN_ROUTER_HANDLERS.hoaAidatAndAssembly.castGeneralAssemblyArsaPayiVote(
      {
        tenantId,
        resolutionId: sessionId2,
        assemblySessionId: sessionId2,
        ownerId: owner1ProfileId,
        proxyHolderProfileId,
        isProxyVote: true,
        ownerShares: 3,
        vote: 'FOR',
      },
      routerCtx,
    );
    const rMix = (mixVote as unknown as { domainResult: Record<string, unknown> }).domainResult;
    expect(rMix['totalIndependentUnits']).toBe(9);
    expect(rMix['voteAccepted']).toBe(true);
    expect(rMix['effectiveVotingShares']).toBe(3);
  });

  it('P1-08 & P1-09: SuperApp PDF renders from authoritative PG (even with empty RAM store) and EFT/Lost-Key tickets route to Finance (16) / Security (19) — never Dept 1 GM', async () => {
    resetLiveGuestOwnerSuperAppStore(tenantId);
    const sessionSecret = 'wave8-sprint06-test-hmac-secret-000000000000';
    const superApp = createGuestOwnerSuperAppServer({
      tenantId,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      sessionHmacSecret: sessionSecret,
    });
    const makeStaffHeaders = (extra: Record<string, string> = {}): Record<string, string> => {
      const actorCtxStr = JSON.stringify({
        id: staffSupervisorId,
        userId: staffSupervisorId,
        isActive: true,
        sgkVerified: true,
        role: 'SUPER_ADMIN',
        roles: ['SUPER_ADMIN', 'D01_GENERAL_MANAGER', 'GENERAL_MANAGER'],
        roleCode: 'SUPER_ADMIN',
        privilegeTier: 99,
        departmentNo: 1,
        tenantId,
        tenantUuid: tenantId,
        jti: crypto.randomUUID(),
        exp: Date.now() + 300_000,
      });
      const actorSig = signActorSessionContext(actorCtxStr, sessionSecret);
      return {
        'x-actor-context': actorCtxStr,
        'x-actor-signature': actorSig,
        'x-tenant-id': tenantId,
        ...extra,
      };
    };

    await new Promise<void>((resolve) => superApp.listen(0, '127.0.0.1', () => resolve()));
    const port = (superApp.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      // P1-08a: GUEST_FOLIO PDF must read public.folio_ledger_entry from PG
      const folioPdfRes = await fetch(
        `${baseUrl}/api/superapp/documents/pdf?type=GUEST_FOLIO&reservationId=${encodeURIComponent(targetPnr)}`,
        { headers: makeStaffHeaders() },
      );
      expect(folioPdfRes.status).toBe(200);
      expect(folioPdfRes.headers.get('content-type')).toContain('application/pdf');
      expect(folioPdfRes.headers.get('x-panoptesh-pdf-source')).toBe('POSTGRESQL');
      const folioPdfText = Buffer.from(await folioPdfRes.arrayBuffer()).toString('latin1');
      expect(folioPdfText.startsWith('%PDF-1.4')).toBe(true);
      expect(folioPdfText).toContain('PG_AUTHORITATIVE_THERMAL_SUITE_STAY');
      expect(folioPdfText).toContain('1120.00');

      // P1-08b: TAPU_DEED_SUMMARY & GIDER_PUSULASI_041 PDFs must read timeshare_deed_contract & rental_pool_consignment_payout
      const tapuPdfRes = await fetch(
        `${baseUrl}/api/superapp/documents/pdf?type=TAPU_DEED_SUMMARY&contractId=${encodeURIComponent(tsContract1Id)}`,
        { headers: makeStaffHeaders() },
      );
      expect(tapuPdfRes.status).toBe(200);
      const tapuPdfText = Buffer.from(await tapuPdfRes.arrayBuffer()).toString('latin1');
      expect(tapuPdfText).toContain(tsContractNo1);

      const gpPdfRes = await fetch(
        `${baseUrl}/api/superapp/documents/pdf?type=GIDER_PUSULASI_041&ownerId=${encodeURIComponent(owner1ProfileId)}`,
        { headers: makeStaffHeaders() },
      );
      expect(gpPdfRes.status).toBe(200);
      const gpPdfText = Buffer.from(await gpPdfRes.arrayBuffer()).toString('latin1');
      expect(gpPdfText).toContain(logoGpRefUid);

      // P1-09a: Aidat EFT/IBAN verification ticket routes to Dept 16 (Operational Finance & Accounting), NOT Dept 1 or 2
      const eftAidatRes = await fetch(`${baseUrl}/api/superapp/pay-aidat`, {
        method: 'POST',
        headers: makeStaffHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          ownerId: owner1ProfileId,
          contractId: tsContract1Id,
          amountTry: '1500.00',
          paymentMethod: 'EFT_IBAN_REF',
          ibanReference: 'EFT-S06-AIDAT-001',
        }),
      });
      const eftAidatJson = (await eftAidatRes.json()) as { financeTicketId?: string; error?: string; message?: string };
      expect(eftAidatRes.status, JSON.stringify(eftAidatJson)).toBe(202);
      expect(eftAidatJson.financeTicketId).toBeTruthy();

      const eftTicket = await driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `SELECT set_config('app.current_actor_kind', 'SYSTEM_SLA_WORKER', true),
                  set_config('app.current_privilege_tier', '99', true),
                  set_config('app.current_is_ymm_auditor', 'false', true)`,
        );
        const r = await client.query<{ target_department_no: number }>(
          `SELECT target_department_no::int FROM public.service_ticket WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid`,
          [tenantId, eftAidatJson.financeTicketId],
        );
        return r.rows[0];
      });
      expect(eftTicket?.target_department_no).toBe(16);

      // P1-09b: Lost Phone / Revoke Digital Key security ticket routes to Dept 19 (Security) or Dept 5 (Front Office), NEVER Dept 1 (GM)
      const revokeRes = await fetch(`${baseUrl}/api/superapp/digital-key/revoke`, {
        method: 'POST',
        headers: makeStaffHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          reservationId: targetPnr,
          reason: 'LOST_PHONE_GUEST_REPORTED',
        }),
      });
      expect(revokeRes.status).toBe(200);
      const revokeJson = (await revokeRes.json()) as { ticketId?: string | null };
      expect(revokeJson.ticketId).toBeTruthy();

      const revokeTicket = await driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `SELECT set_config('app.current_actor_kind', 'SYSTEM_SLA_WORKER', true),
                  set_config('app.current_privilege_tier', '99', true),
                  set_config('app.current_is_ymm_auditor', 'false', true)`,
        );
        const r = await client.query<{ target_department_no: number }>(
          `SELECT target_department_no::int FROM public.service_ticket WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid`,
          [tenantId, revokeJson.ticketId],
        );
        return r.rows[0];
      });
      expect([5, 19]).toContain(revokeTicket?.target_department_no);
      expect(revokeTicket?.target_department_no).not.toBe(1);
    } finally {
      await new Promise<void>((resolve) => superApp.close(() => resolve()));
    }
  });

  it('P1-13 & P1-14: SuperApp HTML has no static unissued compliance badges & Staff PWA removes spoofable reportedByStaffId / client interlock clear', () => {
    resetLiveGuestOwnerSuperAppStore(tenantId);

    // P1-14: Unissued SuperApp HTML must NOT render static GİB/Tapu/Voucher compliance claims
    const superAppHtml = renderToHtml(
      h(GuestAndOwnerSuperAppScreen, {
        tenantId,
        activeTab: 'ALL',
        guestName: 'Ahmet Yilmaz',
        roomNumber: 'S06-101',
        rentalPayout: {
          grossIncomeTry: '20000.00',
          operatorFeeTry: '4000.00',
          stopajWithholdingTry: '3000.00',
          netPayoutTry: '10000.00',
          settlementStatus: 'PENDING_AUDIT',
        },
      }),
    );
    expect(superAppHtml).not.toContain('GİB UBL-TR 1.2.1 e-Arşiv Ready');
    expect(superAppHtml).not.toContain('Verified Deeded Period (&gt;= 15 Days)');
    expect(superAppHtml).not.toContain('Statutory Electronic Voucher Issued');
    expect(superAppHtml).toContain('Pending Logo Issuance');

    // P1-13: Staff PWA CMMS form has no editable reportedByStaffId input or hardcoded dataset overrides
    const staffCmmsHtml = renderToHtml(
      h(MaidRoomTurnoverScreen, {
        tenantId,
        activeView: 'maintenance',
        maidStaffId: staffMaidId,
        roomNumber: 'S06-101',
      }),
    );
    const submitBtnMatch = staffCmmsHtml.match(/<button[^>]*data-testid="cmms-defect-submit-btn"[^>]*>/);
    expect(submitBtnMatch?.[0]).toBeTruthy();
    expect(staffCmmsHtml).not.toContain('name="reportedByStaffId"');
    expect(submitBtnMatch?.[0]).not.toContain('data-defect-category="HVAC_GEOTHERMAL"');
    expect(submitBtnMatch?.[0]).not.toContain('data-severity="URGENT"');

    // P1-13: Pool interlock is strictly driven by server-provided poolSensors.backwashInterlockActive
    const staffPoolLockedHtml = renderToHtml(
      h(ValetAndPoolPlantScreen, {
        tenantId,
        activeView: 'pool-plant',
        poolSensors: {
          freeChlorinePpm: '0.40',
          combinedChlorinePpm: '0.20',
          phValue: '7.40',
          orpMv: '620',
          tempCelsius: '38.5',
          backwashInterlockActive: true,
        },
      }),
    );
    expect(staffPoolLockedHtml).toContain('data-testid="backwash-safety-interlock"');

    const staffPoolClearedHtml = renderToHtml(
      h(ValetAndPoolPlantScreen, {
        tenantId,
        activeView: 'pool-plant',
        poolSensors: {
          freeChlorinePpm: '1.80',
          combinedChlorinePpm: '0.20',
          phValue: '7.40',
          orpMv: '740',
          tempCelsius: '38.5',
          backwashInterlockActive: false,
        },
      }),
    );
    expect(staffPoolClearedHtml).not.toContain('data-testid="backwash-safety-interlock"');
  });
});
