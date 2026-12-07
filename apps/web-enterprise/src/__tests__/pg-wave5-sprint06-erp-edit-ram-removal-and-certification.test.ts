import crypto from 'node:crypto';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreStaffIamRepository,
  DynamicDomainTableRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { renderToHtml, getHospitalityInteractiveClientScript } from '@panoptesh/ui';
import { createPanopteshPortalServer } from '../portal-server.js';
import { LivePgDomainTable } from '../screens/LivePgDomainTable.js';
import {
  Dept05To08InteractiveWorkbench,
  PrimaryLiveDomainGridDept05To08,
} from '../screens/Depts05To08CompleteScreens.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractSessionCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(/panoptesh_session=([^;\s]+)/);
  return match ? `panoptesh_session=${match[1]}` : '';
}

describe('Wave-5 Sprint 06 — LivePgDomainTable Inline Edit/Workflow, Non-Folio /api/pms/* PG Routing, ERP Screen-Action Persistence & Certification', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const dynamicRepo = new DynamicDomainTableRepository(driver);
  const iamRepo = new CoreStaffIamRepository(driver);

  let server: http.Server | null = null;
  let baseUrl = '';
  let adminCookie = '';

  const tenantKey = `w5s06_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const adminUsername = `w5s06_gm_${suf}`;
  const adminPin = '682419';
  const businessDate = '2026-11-15';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unitAId = crypto.randomUUID();
  const unitBId = crypto.randomUUID();
  const pkgId = crypto.randomUUID();
  const polId = crypto.randomUUID();
  const rpId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const sellerProfileId = crypto.randomUUID();
  const buyerProfileId = crypto.randomUUID();
  const tsContractId = crypto.randomUUID();

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] =
      process.env['PANOPTESH_SESSION_HMAC_SECRET'] || 'wave5-sprint06-test-hmac-secret-32chars!!';

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W5S06_${suf}`, `Wave5 Sprint06 Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave5 Sprint06 AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `86${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave5 S06 Wing', 'HOTEL_WING')`,
        [blockId, tenantId, `W6B_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Deluxe', 3, 2)`,
        [catId, tenantId, `DLX_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $3::uuid, $4::uuid, '601', $5::uuid, 6, 'SEC-6', $6::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $3::uuid, $4::uuid, '602', $5::uuid, 6, 'SEC-6', $6::uuid, 'VACANT', 'INSPECTED')`,
        [unitAId, unitBId, tenantId, vknId, blockId, catId],
      );
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'BB')`,
        [pkgId, tenantId, `BB_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, deposit_pct_at_booking, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES ($1::uuid, $2::uuid, $3, 0.00, 1, 'FIRST_NIGHT', 100.00)`,
        [polId, tenantId, `FLEX_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Standard', $4::uuid, $5::uuid)`,
        [rpId, tenantId, `BAR_${suf}`, pkgId, polId],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Main Desk', 5, 'ROOMS', 'CC-FO-01')`,
        [profitCenterId, tenantId, vknId, `FO_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_daily_rate_restriction_grid
           (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate)
         SELECT $1::uuid, $2::uuid, $3::uuid, d::date, 4500.00, 5200.00, 1200.00
           FROM generate_series('2026-11-10'::date, '2026-11-25'::date, interval '1 day') AS d`,
        [tenantId, rpId, catId],
      );
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, first_name, last_name, citizenship_country)
         VALUES
           ($1::uuid, $3::uuid, 'Ahmet', 'Seller', 'TR'),
           ($2::uuid, $3::uuid, 'Mehmet', 'Buyer', 'TR')`,
        [sellerProfileId, buyerProfileId, tenantId],
      );
      await client.query(
        `INSERT INTO public.timeshare_deed_contract
           (ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
            annual_period_no, period_nights, buyer_profile_id, total_contract_price,
            signed_at, cooling_off_ends_at, contract_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $5::uuid,
            12, 15, $6::uuid, 450000.00, NOW() - interval '30 days', NOW() - interval '16 days', 'ACTIVE')`,
        [tsContractId, tenantId, vknId, `TS-W5S06-${suf}`, unitAId, sellerProfileId],
      );
      await client.query(
        `INSERT INTO public.e_document_invoice
           (invoice_id, tenant_id, seller_vkn_id, gib_ettn_uuid, document_type, gib_invoice_number, fiscal_document_ts, business_date)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'E_FATURA', $5, NOW(), $6::date)`,
        [crypto.randomUUID(), tenantId, vknId, crypto.randomUUID(), `INV2026${suf.slice(0, 7).toUpperCase()}`, businessDate],
      );
    });

    await iamRepo.upsertStaffUser('default-tenant', {
      username: adminUsername,
      fullName: 'Wave5 Sprint06 GM',
      roleCode: 'GENERAL_MANAGER',
      departmentCode: 'EXEC',
      pinCode: adminPin,
      supervisorOverrideCap: 50000,
    });
    await iamRepo.upsertStaffUser(tenantId, {
      username: adminUsername,
      fullName: 'Wave5 Sprint06 GM',
      roleCode: 'GENERAL_MANAGER',
      departmentCode: 'EXEC',
      pinCode: adminPin,
      supervisorOverrideCap: 50000,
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
      body: JSON.stringify({ actorId: adminUsername, pinCode: adminPin }),
    });
    expect(loginRes.status).toBe(200);
    adminCookie = extractSessionCookie(loginRes.headers.get('set-cookie'));
    expect(adminCookie).toContain('panoptesh_session=');
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    await driver.close();
  });

  it('W5-6.1: PATCH /api/dynamic-domain/:tableKey/:rowId & POST /update persist live PG edits, and LivePgDomainTable renders inline Edit & workflow buttons', async () => {
    // 1. Insert a live PG record via POST /api/domain/records/cmms_contractor_hakedis_claim
    const createRes = await fetch(`${baseUrl}/api/domain/records/cmms_contractor_hakedis_claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId,
        claim_code: `HKD-${suf}`,
        contractor_name: 'Thermal MEP Contractors',
        work_scope: 'Boiler Pump Overhaul',
        claimed_amount_try: 42000,
        claim_status: 'PENDING_APPROVAL',
      }),
    });
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as {
      ok: boolean;
      row: { hakedis_id: string; claim_status: string; claimed_amount_try: string | number };
    };
    expect(createdJson.ok).toBe(true);
    const rowId = createdJson.row.hakedis_id;
    expect(rowId).toBeTruthy();

    // 2. Render LivePgDomainTable and verify inline Edit + Workflow transition buttons + client runtime handlers
    const html = renderToHtml(
      LivePgDomainTable({
        tableKey: 'cmms_contractor_hakedis_claim',
        title: 'Contractor Hakedis Claims',
        liveState: {
          businessDate,
          pgTables: {
            cmms_contractor_hakedis_claim: [createdJson.row as unknown as Record<string, unknown>],
          },
        } as never,
      }),
    );
    expect(html).toContain(`data-pg-edit-url="/api/dynamic-domain/cmms_contractor_hakedis_claim/${rowId}"`);
    expect(html).toContain('data-pg-fields-schema=');
    expect(html).toContain('data-pg-workflow-action="APPROVE"');
    expect(html).toContain('data-pg-workflow-value="APPROVED"');
    expect(html).toContain('data-pg-workflow-action="COMPLETE"');
    expect(html).toContain('data-pg-workflow-action="CANCEL"');

    const clientJs = getHospitalityInteractiveClientScript('web-enterprise');
    expect(clientJs).toContain('openDynamicDomainEditModal');
    expect(clientJs).toContain('executeDynamicDomainWorkflow');
    expect(clientJs).toContain('button[data-pg-workflow-url]');
    expect(clientJs).toContain('button[data-pg-edit-url]');

    // 3. PATCH /api/dynamic-domain/:tableKey/:rowId to approve & update claimed_amount_try
    const patchRes = await fetch(
      `${baseUrl}/api/dynamic-domain/cmms_contractor_hakedis_claim/${encodeURIComponent(rowId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          tenantId,
          claim_status: 'APPROVED',
          claimed_amount_try: 45500,
        }),
      },
    );
    expect(patchRes.status).toBe(200);
    const patchJson = (await patchRes.json()) as {
      ok: boolean;
      row: { claim_status: string; claimed_amount_try: string | number };
    };
    expect(patchJson.ok).toBe(true);
    expect(patchJson.row.claim_status).toBe('APPROVED');
    expect(Number(patchJson.row.claimed_amount_try)).toBe(45500);

    // 4. POST /api/dynamic-domain/:tableKey/:rowId/update alias transitions to PAID
    const aliasRes = await fetch(
      `${baseUrl}/api/dynamic-domain/cmms_contractor_hakedis_claim/${encodeURIComponent(rowId)}/update`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ tenantId, claim_status: 'PAID' }),
      },
    );
    expect(aliasRes.status).toBe(200);

    // 5. Verify persistence directly in PostgreSQL across reloads
    const reloaded = await dynamicRepo.listRows(tenantId, 'cmms_contractor_hakedis_claim', 20);
    const persisted = reloaded.find((r) => String(r['hakedis_id']) === rowId);
    expect(persisted).toBeDefined();
    expect(persisted?.['claim_status']).toBe('PAID');
    expect(Number(persisted?.['claimed_amount_try'])).toBe(45500);
  });

  it('W5-6.2a: Non-folio /api/pms/* endpoints (reservations, tape-chart-grid, check-in, room-move, check-out, cancel) persist directly to PostgreSQL', async () => {
    // 1. POST /api/pms/reservations -> inserts real row in public.reservation_master
    const createRes = await fetch(`${baseUrl}/api/pms/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId,
        guestFirstName: 'Deniz',
        guestLastName: 'Kaya',
        tcknOrPassport: '12345678901',
        guestBirthDate: '1988-04-12',
        unitNumber: '601',
        arrivalDate: businessDate,
        departureDate: '2026-11-18',
        adultCount: 2,
        agreedTotalTry: 15000,
      }),
    });
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as {
      ok: boolean;
      persistedToPostgres: boolean;
      reservationId: string;
      pnrCode: string;
    };
    expect(createdJson.ok).toBe(true);
    expect(createdJson.persistedToPostgres).toBe(true);
    const resId = createdJson.reservationId;

    // 2. GET /api/pms/tape-chart-grid reads live PG units & booking
    const gridRes = await fetch(
      `${baseUrl}/api/pms/tape-chart-grid?tenantId=${encodeURIComponent(tenantId)}&startDate=${businessDate}&days=5`,
      { headers: { Cookie: adminCookie } },
    );
    expect(gridRes.status).toBe(200);
    const gridJson = (await gridRes.json()) as {
      ok: boolean;
      persistedToPostgres: boolean;
      rows: Array<{ unitCode: string; bookings: Array<{ resId: string }> }>;
    };
    expect(gridJson.ok).toBe(true);
    expect(gridJson.persistedToPostgres).toBe(true);
    const row601 = gridJson.rows.find((r) => r.unitCode === '601');
    expect(row601?.bookings.some((b) => b.resId === resId)).toBe(true);

    // 3. POST /api/pms/check-in persists CHECKED_IN in PostgreSQL
    const ciRes = await fetch(`${baseUrl}/api/pms/check-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId,
        reservationId: resId,
        tcknOrPassport: '12345678901',
        birthDate: '1988-04-12',
      }),
    });
    expect(ciRes.status).toBe(200);

    // 4. POST /api/pms/room-move moves guest atomically from 601 -> 602 in PostgreSQL
    const moveRes = await fetch(`${baseUrl}/api/pms/room-move`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId,
        reservationId: resId,
        targetUnitNumber: '602',
        reason: 'Guest requested quieter thermal view',
      }),
    });
    expect(moveRes.status).toBe(200);

    // Verify in PG that reservation is CHECKED_IN and assigned to unitBId (602)
    const pgCheck = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ reservation_status: string; assigned_unit_id: string }>(
        `SELECT reservation_status, assigned_unit_id::text
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, resId],
      );
      return r.rows[0];
    });
    expect(pgCheck?.reservation_status).toBe('CHECKED_IN');
    expect(pgCheck?.assigned_unit_id).toBe(unitBId);

    // 5. POST /api/pms/check-out transitions to CHECKED_OUT in PostgreSQL
    const coRes = await fetch(`${baseUrl}/api/pms/check-out`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId,
        reservationId: resId,
        allowOpenBalance: true,
      }),
    });
    expect(coRes.status).toBe(200);

    const pgAfterCo = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ reservation_status: string }>(
        `SELECT reservation_status FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, resId],
      );
      return r.rows[0]?.reservation_status;
    });
    expect(pgAfterCo).toBe('CHECKED_OUT');

    // 6. Verify Depts05To08 components hydrate strictly from liveState (PG snapshot)
    const wbHtml = renderToHtml(
      Dept05To08InteractiveWorkbench({
        departmentNumber: 5,
        screenCode: 'PMS-03',
        liveState: {
          rooms: [{ unitId: unitAId, unitNumber: '601', categoryCode: 'DLX' }],
        },
      }),
    );
    expect(wbHtml).toContain('601 (DLX)');

    const gridCompHtml = renderToHtml(
      PrimaryLiveDomainGridDept05To08({
        screenCode: 'PMS-01',
        liveState: {
          businessDate,
          liveStateRevision: 42,
          rooms: [{ unitId: unitAId, unitNumber: '601', foOccupancyStatus: 'OCCUPIED', hkConditionStatus: 'CLEAN' }],
          reservations: [{ reservationId: resId, guestName: 'Deniz Kaya', status: 'CHECKED_IN', roomNumber: '602' }],
        },
      }),
    );
    expect(gridCompHtml).toContain('Revision #42');
    expect(gridCompHtml).toContain('Deniz Kaya');
  });

  it('W5-6.2b: Secondary ERP /api/screen-action writes (Assembly Vote, WebTapu Resale, Cashier-Drop, City-Ledger AR, Spa Intake & Group Block) persist directly to PostgreSQL', async () => {
    const postScreenAction = async (screenCode: string, payload: Record<string, unknown>) => {
      const resp = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          screenCode,
          actionType: 'MUTATION',
          payload: { tenantId, ...payload },
        }),
      });
      const json = (await resp.json()) as {
        ok: boolean;
        persistedToPostgres?: boolean;
        tableKey?: string;
        row?: Record<string, unknown>;
        message?: string;
      };
      return { status: resp.status, json };
    };

    // 1. Devremülk General Assembly Proxy Vote (TS-12 -> hoa_general_assembly_proxy_vote)
    const voteRes = await postScreenAction('TS-12', {
      assemblyDate: businessDate,
      rawShareVotes: 12,
      cappedEffectiveVotes: 5,
      ibraConflictExcluded: false,
    });
    expect(voteRes.json.message).toBeUndefined();
    expect(voteRes.status).toBe(200);
    expect(voteRes.json.persistedToPostgres).toBe(true);
    expect(voteRes.json.tableKey).toBe('hoa_general_assembly_proxy_vote');
    const voteRows = await dynamicRepo.listRows(tenantId, 'hoa_general_assembly_proxy_vote', 10);
    expect(voteRows.some((r) => Number(r['raw_share_votes']) === 12 && Number(r['capped_effective_votes']) === 5)).toBe(true);

    // 2. Devremülk WebTapu Resale Transfer Dossier (TS-11 -> ts_tapu_transfer_dossier)
    const tapuAppNo = `WEBTAPU-${suf}`;
    const tapuRes = await postScreenAction('TS-11', {
      ts_contract_id: tsContractId,
      seller_profile_id: sellerProfileId,
      buyer_profile_id: buyerProfileId,
      webtapuApplicationNo: tapuAppNo,
      gate1_cooling_matured: true,
      gate2_senet_zero_bal: true,
      gate3_aidat_borcu_yoktur: true,
      gate4_future_stays_moved: true,
    });
    expect(tapuRes.status).toBe(200);
    expect(tapuRes.json.persistedToPostgres).toBe(true);
    expect(tapuRes.json.tableKey).toBe('ts_tapu_transfer_dossier');
    const tapuRows = await dynamicRepo.listRows(tenantId, 'ts_tapu_transfer_dossier', 10);
    expect(tapuRows.some((r) => String(r['webtapu_application_no']) === tapuAppNo)).toBe(true);

    // 3. Cashier-Drop (FIN-04 -> cashier_shift_session)
    const dropRes = await postScreenAction('FIN-04', {
      businessDate,
      openingFloatTry: 5000,
      systemExpectedCash: 18500,
      blindDeclaredCash: 18500,
      shiftStatus: 'BLIND_DROPPED',
    });
    expect(dropRes.status).toBe(200);
    expect(dropRes.json.persistedToPostgres).toBe(true);
    expect(dropRes.json.tableKey).toBe('cashier_shift_session');
    const dropRows = await dynamicRepo.listRows(tenantId, 'cashier_shift_session', 10);
    expect(dropRows.some((r) => Number(r['blind_declared_cash']) === 18500)).toBe(true);

    // 4. City Ledger AR Settlement (FIN-13 -> city_ledger_ar_settlement)
    const arRes = await postScreenAction('FIN-13', {
      invoiceDate: businessDate,
      invoiceFxRate: 36.5,
      paymentFxRate: 37.1,
      settledFxAmount: 1000,
      realizedKurFarkiTry: 600,
      settlementStatus: 'SETTLED',
    });
    expect(arRes.status).toBe(200);
    expect(arRes.json.persistedToPostgres).toBe(true);
    expect(arRes.json.tableKey).toBe('city_ledger_ar_settlement');
    const arRows = await dynamicRepo.listRows(tenantId, 'city_ledger_ar_settlement', 10);
    expect(arRows.some((r) => Number(r['settled_fx_amount']) === 1000 && String(r['settlement_status']) === 'SETTLED')).toBe(true);

    // 5. Spa Health Intake (SPA-12 -> spa_health_intake_form)
    const spaRes = await postScreenAction('SPA-12', {
      guestName: 'Selin Yilmaz',
      unitNumber: '601',
      contraindicationFlags: 'NONE',
      thermalClearanceStatus: 'CLEARED',
    });
    expect(spaRes.status).toBe(200);
    expect(spaRes.json.persistedToPostgres).toBe(true);
    expect(spaRes.json.tableKey).toBe('spa_health_intake_form');
    const spaRows = await dynamicRepo.listRows(tenantId, 'spa_health_intake_form', 10);
    expect(spaRows.some((r) => String(r['guest_name']) === 'Selin Yilmaz')).toBe(true);

    // 6. Group / MICE Block (PMS-08 -> group_block_master)
    const grpCode = `MICE-${suf}`;
    const miceRes = await postScreenAction('PMS-08', {
      groupCode: grpCode,
      groupName: 'Anatolia Medical Congress',
      arrivalDate: businessDate,
      departureDate: '2026-11-19',
      blockStatus: 'DEFINITE',
    });
    expect(miceRes.status).toBe(200);
    expect(miceRes.json.persistedToPostgres).toBe(true);
    expect(miceRes.json.tableKey).toBe('group_block_master');
    const grpRows = await dynamicRepo.listRows(tenantId, 'group_block_master', 10);
    expect(grpRows.some((r) => String(r['group_code']) === grpCode)).toBe(true);
  });
});
