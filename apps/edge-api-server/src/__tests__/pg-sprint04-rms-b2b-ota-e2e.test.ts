import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  toDeterministicUuid,
} from '@panoptesh/db';
import { OtaChannelPollingCoordinator } from '@panoptesh/connector-ota-santsg';
import { DOMAIN_ROUTER_REGISTRY } from '../routers/domain-routers.js';

function getProcedureHandler(
  routerKey: 'rmsRateGrid' | 'b2bTourOperator',
  procName: string,
): (input: Record<string, unknown>, ctx: any) => Promise<Record<string, unknown>> {
  const proc = (DOMAIN_ROUTER_REGISTRY[routerKey].procedures as Record<string, { handler?: any }>)[procName];
  if (!proc?.handler) {
    throw new Error(`${routerKey}.${procName} handler not attached`);
  }
  return proc.handler;
}

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 04 — Live PostgreSQL 17.11 Edge RMS Rate Grid, B2B Allotments, Fiyat Kontrol & SanTSG Single-Rate Bug Fix', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const resRepo = new ReservationLifecycleRepository(driver);

  const tenantKey = `s04_edge_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-07-01';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unit1Id = crypto.randomUUID();
  const unit2Id = crypto.randomUUID();
  const pkgId = crypto.randomUUID();
  const polId = crypto.randomUUID();
  const rpBarId = crypto.randomUUID();
  const rpNrId = crypto.randomUUID();
  const cariId = crypto.randomUUID();
  const contractId = crypto.randomUUID();
  const channelId = crypto.randomUUID();
  const contractCode = `CTR-S04-${suf.toUpperCase()}`;
  const agencyCode = `AGY_${suf.toUpperCase()}`;

  const rpcCtx = {
    requestId: `req-s04-${suf}`,
    actor: {
      userId: 'usr-s04-rev',
      roleCode: 'REVENUE_MANAGER',
      departmentNo: 2,
      privilegeTier: 60,
    },
    scopeContext: {
      tenantId: tenantKey,
      vknId,
    },
  } as any;

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S04E_${suf}`, `Sprint04 Edge Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint04 Edge AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `85${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'B2B Wing', 'HOTEL_WING')`,
        [blockId, tenantId, `BW_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Superior Garden', 3, 2)`,
        [catId, tenantId, `SUP_${suf}`],
      );
      for (const [uId, uNo] of [
        [unit1Id, '501'],
        [unit2Id, '502'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 5, 'SEC-5', $5::uuid, 'VACANT', 'INSPECTED')`,
          [uId, tenantId, uNo, blockId, catId],
        );
      }
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Bed & Breakfast')`,
        [pkgId, tenantId, `PKGE_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, deposit_pct_at_booking, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES ($1::uuid, $2::uuid, $3, 0.00, 7, 'FIRST_NIGHT', 100.00)`,
        [polId, tenantId, `POLE_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id, parent_rate_plan_id, derived_offset_pct, derived_offset_flat)
         VALUES
           ($1::uuid, $3::uuid, $4, 'BAR Edge', $6::uuid, $7::uuid, NULL, 0.00, 0.00),
           ($2::uuid, $3::uuid, $5, 'NR Edge -10%', $6::uuid, $7::uuid, $1::uuid, -10.00, 0.00)`,
        [rpBarId, rpNrId, tenantId, `BAR_E_${suf}`, `NR_E_${suf}`, pkgId, polId],
      );

      // Seed initial BAR grid for 2026-07-20..2026-07-21
      for (const stayDate of ['2026-07-20', '2026-07-21']) {
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid
             (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate, min_los_nights, max_los_nights)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 3000.00, 4000.00, 1000.00, 1, 14)`,
          [tenantId, rpBarId, catId, stayDate],
        );
      }

      // OTA channel + SKU mapping so updateRateHurdle pushes real OTA_ARI outbox row
      await client.query(
        `INSERT INTO public.channel_manager_connection
           (channel_id, tenant_id, channel_code, channel_name, endpoint_url, commission_default_pct, is_active)
         VALUES ($1::uuid, $2::uuid, 'EXPEDIA_EQC', 'Expedia EQC', 'https://services.expediapartnercentral.com/eqc/ar', 18.00, true)`,
        [channelId, tenantId],
      );
      await client.query(
        `INSERT INTO public.channel_sku_mapping
           (tenant_id, channel_id, category_id, rate_plan_id, external_room_code, external_rate_code, rate_multiplier_pct)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'EQC-SUP', 'EQC-BAR', 100.00)`,
        [tenantId, channelId, catId, rpBarId],
      );

      // B2B Tour Operator Cari, Contract, 2 EB tiers (10% + 10% = 19.00% chained, proving not hardcoded 0.1925!), and Allotment Block
      await client.query(
        `INSERT INTO public.b2b_cari_account (cari_id, tenant_id, account_type, logo_arp_code, vkn_tax_number, legal_title, contract_currency)
         VALUES ($1::uuid, $2::uuid, 'TOUR_OPERATOR', $3, $4, 'Anatolia Tours AS', 'TRY')`,
        [cariId, tenantId, agencyCode, `77${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.b2b_tour_operator_contract
           (to_contract_id, tenant_id, cari_id, contract_code, season_year, contract_currency, rate_plan_id, free_pax_group_ratio)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 2026, 'TRY', $5::uuid, 20)`,
        [contractId, tenantId, cariId, contractCode, rpBarId],
      );
      await client.query(
        `INSERT INTO public.b2b_contract_eb_tier
           (tenant_id, to_contract_id, tier_code, booking_window_start, booking_window_end, stay_window_start, stay_window_end, discount_pct, payment_due_date)
         VALUES
           ($1::uuid, $2::uuid, 'EB1', '2026-01-01', '2026-03-31', '2026-07-01', '2026-08-31', 10.00, '2026-04-15'),
           ($1::uuid, $2::uuid, 'EB2', '2026-04-01', '2026-05-31', '2026-07-01', '2026-08-31', 10.00, '2026-06-15')`,
        [tenantId, contractId],
      );
      await client.query(
        `INSERT INTO public.b2b_allotment_daily_block
           (tenant_id, to_contract_id, category_id, stay_date, allotment_type, allocated_rooms, sold_rooms, release_days_before)
         VALUES ($1::uuid, $2::uuid, $3::uuid, '2026-07-20', 'GUARANTEE', 10, 0, 14)`,
        [tenantId, contractId, catId],
      );
    });

    // Create 2 live agency reservations on 2026-07-20..2026-07-22 (2 nights * 4000 = 8000 each -> 16000 total)
    await resRepo.createReservation(tenantKey, {
      guest: { firstName: 'B2B', lastName: 'GuestOne' },
      unitId: unit1Id,
      categoryId: catId,
      ratePlanId: rpBarId,
      agencyCariId: cariId,
      channelSourceCode: 'B2B_AGENCY',
      arrivalDate: '2026-07-20',
      departureDate: '2026-07-22',
      adultCount: 2,
    });
    await resRepo.createReservation(tenantKey, {
      guest: { firstName: 'B2B', lastName: 'GuestTwo' },
      unitId: unit2Id,
      categoryId: catId,
      ratePlanId: rpBarId,
      agencyCariId: cariId,
      channelSourceCode: 'B2B_AGENCY',
      arrivalDate: '2026-07-20',
      departureDate: '2026-07-22',
      adultCount: 2,
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('4.3a — OtaChannelPollingCoordinator preserves explicit singleRateTry without * 0.85 bug, and derives * 0.85 only when omitted', async () => {
    const coordinator = new OtaChannelPollingCoordinator(driver, tenantId);
    const res = await coordinator.persistPolledRatesAndAllotments([
      {
        channelCode: 'SAN_TSG',
        stayDate: '2026-07-25',
        categoryId: catId,
        ratePlanId: rpBarId,
        doubleRateTry: '4000.00',
        singleRateTry: '3500.00', // explicit! MUST NOT be multiplied by 0.85 (would be 2975.00)
      },
      {
        channelCode: 'SAN_TSG',
        stayDate: '2026-07-26',
        categoryId: catId,
        ratePlanId: rpBarId,
        doubleRateTry: '4000.00',
        // singleRateTry omitted -> MUST derive 4000 * 0.85 = 3400.00
      },
    ]);
    expect(res.updatedRateCells).toBe(2);

    const rows = await driver.withTenantTransaction(tenantId, async (client) =>
      client.query<{ stay_date: string; single_rate: string; double_rate: string }>(
        `SELECT TO_CHAR(stay_date, 'YYYY-MM-DD') AS stay_date, single_rate::text, double_rate::text
         FROM public.rms_daily_rate_restriction_grid
         WHERE tenant_id = $1::uuid AND rate_plan_id = $2::uuid AND category_id = $3::uuid
           AND stay_date IN ('2026-07-25'::date, '2026-07-26'::date)
         ORDER BY stay_date ASC`,
        [tenantId, rpBarId, catId],
      ),
    );
    expect(rows.rows[0]?.single_rate).toBe('3500.00');
    expect(rows.rows[0]?.double_rate).toBe('4000.00');
    expect(rows.rows[1]?.single_rate).toBe('3400.00');
    expect(rows.rows[1]?.double_rate).toBe('4000.00');
  });

  it('4.2a — Edge rmsRateGrid.updateRateHurdle persists to PG, cascades to derived NR plan, pushes OTA_ARI outbox, and getDynamicRateGrid reads live rows', async () => {
    const upd = await getProcedureHandler('rmsRateGrid', 'updateRateHurdle')(
      {
        tenantId: tenantKey,
        ratePlanId: rpBarId,
        categoryId: catId,
        startDate: '2026-07-20',
        endDate: '2026-07-21',
        hurdleMultiplier: '1.10', // 4000 -> 4400, 3000 -> 3300; NR (-10%) -> 3960, 2970
        minLosNights: 3,
        closedToArrival: false,
      },
      rpcCtx,
    );
    const updResult = upd['domainResult'] as Record<string, unknown>;
    expect(updResult['updatedCount']).toBe(2);
    expect(updResult['cascadedPlansCount']).toBe(1);
    expect(updResult['cascadedRowsCount']).toBe(2);
    expect(updResult['minLosUpdated']).toBe(3);
    expect(updResult['otaChannelsPushed']).toBe(1);

    const gridResp = await getProcedureHandler('rmsRateGrid', 'getDynamicRateGrid')(
      {
        tenantId: tenantKey,
        categoryId: catId,
        startDate: '2026-07-20',
        endDate: '2026-07-20',
      },
      rpcCtx,
    );
    const gridResult = gridResp['domainResult'] as Record<string, unknown>;
    const rateGrid = gridResult['rateGrid'] as Array<Record<string, unknown>>;
    expect(rateGrid.length).toBeGreaterThanOrEqual(2);
    const barRow = rateGrid.find((r) => r['ratePlanId'] === rpBarId);
    const nrRow = rateGrid.find((r) => r['ratePlanId'] === rpNrId);
    expect(barRow?.['doubleRateTry']).toBe('4400.00');
    expect(nrRow?.['doubleRateTry']).toBe('3960.00');
    expect(nrRow?.['minLosNights']).toBe(3);
  });

  it('4.2b — Edge b2bTourOperator handlers query real allotments minus live reservations, persist stop-sale/release, and compute real Fiyat Kontrol variance', async () => {
    const statusResp = await getProcedureHandler('b2bTourOperator', 'getAgencyAllotmentStatus')(
      {
        tenantId: tenantKey,
        agencyCode,
      },
      rpcCtx,
    );
    const statusResult = statusResp['domainResult'] as Record<string, unknown>;
    const contracts = statusResult['contracts'] as Array<Record<string, unknown>>;
    expect(contracts.length).toBe(1);
    expect(contracts[0]?.['allocatedRooms']).toBe(10);
    expect(contracts[0]?.['activeReservationsCount']).toBe(2);
    expect(contracts[0]?.['remainingAllotment']).toBe(8);
    expect(contracts[0]?.['stopSellActive']).toBe(false);

    // Update stop-sale = true & releaseDaysBefore = 7
    const stopResp = await getProcedureHandler('b2bTourOperator', 'updateStopSaleRelease')(
      {
        tenantId: tenantKey,
        contractCode,
        stopSale: true,
        releaseDaysBefore: 7,
      },
      rpcCtx,
    );
    const stopResult = stopResp['domainResult'] as Record<string, unknown>;
    expect(stopResult['stopSaleActive']).toBe(true);
    expect(stopResult['updatedAllotmentBlocksCount']).toBe(1);
    // 2 EB tiers of 10% + 10% = 1 - (0.9 * 0.9) = 0.1900 (NOT hardcoded '0.1925'!)
    expect(stopResult['chainedEarlyBirdDiscountPct']).toBe('0.1900');

    // Verify Proforma Fiyat Kontrol with mismatched agency proforma amount -> DISCREPANCY_QUARANTINED in PG
    // Grid was updated to 4400/night for 2026-07-20..2026-07-21 -> 2 rooms * 2 nights * 4400 = 17600.00 TRY
    // Agency claims 16000.00 TRY -> variance = -1600.00 TRY
    const fkResp = await getProcedureHandler('b2bTourOperator', 'verifyAgencyProformaFiyatKontrol')(
      {
        tenantId: tenantKey,
        contractCode,
        agencyVoucherNo: `VCH-S04-${suf}`,
        proformaGrossTry: '16000.00',
      },
      rpcCtx,
    );
    const fkResult = fkResp['domainResult'] as Record<string, unknown>;
    expect(fkResult['contractedTariffTry']).toBe('17600.00');
    expect(fkResult['proformaGrossTry']).toBe('16000.00');
    expect(fkResult['proformaFiyatKontrolVarianceTry']).toBe('-1600.00');
    expect(fkResult['fiyatKontrolStatus']).toBe('DISCREPANCY_QUARANTINED');
    expect(fkResult['isZeroVariance']).toBe(false);

    // Verify persisted in public.to_voucher_price_check_queue
    const qRes = await driver.withTenantTransaction(tenantId, async (client) =>
      client.query<{ discrepancy_diff: string; audit_status: string }>(
        `SELECT discrepancy_diff::text, audit_status FROM public.to_voucher_price_check_queue
         WHERE tenant_id = $1::uuid AND voucher_check_id = $2::uuid`,
        [tenantId, fkResult['voucherCheckId']],
      ),
    );
    expect(qRes.rows[0]?.discrepancy_diff).toBe('-1600.00');
    expect(qRes.rows[0]?.audit_status).toBe('DISCREPANCY_QUARANTINED');
  });
});
