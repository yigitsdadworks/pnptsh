import crypto from 'node:crypto';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  CoreStaffIamRepository,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  resolveActiveFolioWindowByRoomOrReservation,
  setReservationFolioRoutingRules,
  toDeterministicUuid,
} from '@panoptesh/db';
import { h, renderToHtml } from '@panoptesh/ui';
import { createPanopteshPortalServer } from '../portal-server.js';
import {
  LiveFin02EDocumentWorkbench,
  LiveWms02BlindReceivingWorkbench,
  LiveTs05CaymaSenetWorkbench,
} from '../screens/LiveOperationalWorkbenches.js';
import { NWindowFolioScreen } from '../screens/PMSScreens.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractSessionCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(/panoptesh_session=([^;\s]+)/);
  return match ? `panoptesh_session=${match[1]}` : '';
}

describe('Wave-2 Sprint 02 — Operational Workbenches, Accounting Edge Cases & Full W1–W8 Routing', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const iamRepo = new CoreStaffIamRepository(driver);

  let server: http.Server | null = null;
  let baseUrl = '';
  let adminCookie = '';

  const tenantKey = `w2s02_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const adminUsername = `w2s02_admin_${suf}`;
  const adminPin = '246810';
  let adminUserId = '';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unit801Id = crypto.randomUUID();
  const unit802Id = crypto.randomUUID();
  const unit803Id = crypto.randomUUID();
  const unit804Id = crypto.randomUUID();
  const pkgId = crypto.randomUUID();
  const polId = crypto.randomUUID();
  const rpId = crypto.randomUUID();
  const cariId = crypto.randomUUID();
  const agencyCode = `AGW2_${suf}`.toUpperCase();

  let resActiveId = '';
  let resOutOfBoundsId = '';
  let resAgency1Id = '';
  let resAgency2Id = '';
  let skuId = '';
  let tsContractId = '';
  let invoiceIdForXml = '';

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] =
      process.env['PANOPTESH_SESSION_HMAC_SECRET'] || 'wave2-sprint02-test-hmac-secret-32chars!!';

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, '2026-10-15'::date)`,
        [tenantId, `W2S02_${suf}`, `Wave2 Sprint02 Resort ${suf}`],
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
         VALUES ($1::uuid, $2::uuid, $3, 'Wave2 Sprint02 Hotel AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `88${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave2 Block', 'HOTEL_WING')`,
        [blockId, tenantId, `W2B_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite', 2, 2)`,
        [catId, tenantId, `STD_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $5::uuid, $6::uuid, '801', $7::uuid, 8, 'SEC-8', $8::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $5::uuid, $6::uuid, '802', $7::uuid, 8, 'SEC-8', $8::uuid, 'VACANT', 'INSPECTED'),
           ($3::uuid, $5::uuid, $6::uuid, '803', $7::uuid, 8, 'SEC-8', $8::uuid, 'VACANT', 'INSPECTED'),
           ($4::uuid, $5::uuid, $6::uuid, '804', $7::uuid, 8, 'SEC-8', $8::uuid, 'VACANT', 'INSPECTED')`,
        [unit801Id, unit802Id, unit803Id, unit804Id, tenantId, vknId, blockId, catId],
      );
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'HB')`,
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
         VALUES ($1::uuid, $2::uuid, $3, 'BAR W2S02', $4::uuid, $5::uuid)`,
        [rpId, tenantId, `BAR_${suf}`, pkgId, polId],
      );
      await client.query(
        `INSERT INTO public.b2b_cari_account
           (cari_id, tenant_id, logo_arp_code, legal_title, vkn_tax_number, account_type, city_ledger_credit_limit)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave2 Tour Operator AS', '5554443322', 'AGENCY', 500000.00)`,
        [cariId, tenantId, agencyCode],
      );
      skuId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.wms_sku_master
           (sku_id, tenant_id, sku_code, sku_name_tr, purchasing_uom, stocking_uom, recipe_uom,
            moving_weighted_avg_try, logo_inventory_gl_code, logo_cogs_gl_code)
         VALUES ($1::uuid, $2::uuid, $3, 'Taze Somon Fileto', 'KG', 'KG', 'G', 420.00, '150.01.001', '621.01.001')`,
        [skuId, tenantId, `SKU_${suf}`],
      );
    });

    const staff = await iamRepo.upsertStaffUser(tenantId, {
      username: adminUsername,
      fullName: 'Wave2 Sprint02 Admin',
      roleCode: 'SUPER_ADMIN',
      departmentNo: 1,
      pinCode: adminPin,
      supervisorOverrideCap: 50000,
      isActive: true,
    });
    adminUserId = staff.user_id;

    // Seed Timeshare contract, Senets, Commission Ledger, and a sample e_document_invoice + outbox item
    await driver.withTenantTransaction(tenantId, async (client) => {
      const buyerProfileId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, first_name, last_name, citizenship_country, tckn_or_passport)
         VALUES ($1::uuid, $2::uuid, 'Mehmet', 'CaymaOwner', 'TR', '11122233344')`,
        [buyerProfileId, tenantId],
      );

      tsContractId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.timeshare_deed_contract
           (ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
            annual_period_no, period_nights, buyer_profile_id, total_contract_price,
            signed_at, cooling_off_ends_at, contract_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D', $5::uuid,
            1, 15, $6::uuid, 450000.00,
            NOW() - INTERVAL '5 days', NOW() + INTERVAL '9 days', 'COOLING_OFF_LOCKED')`,
        [tsContractId, tenantId, vknId, `TS_${suf}`, unit804Id, buyerProfileId],
      );

      await client.query(
        `INSERT INTO public.promissory_senet_note
           (tenant_id, seller_vkn_id, ts_contract_id, installment_seq_no, total_installments, due_date, amount_try, custody_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, 1, 2, '2026-11-10'::date, 50000.00, 'IN_VAULT'),
           ($1::uuid, $2::uuid, $3::uuid, 2, 2, '2026-12-10'::date, 50000.00, 'IN_VAULT')`,
        [tenantId, vknId, tsContractId],
      );

      await client.query(
        `INSERT INTO public.ts_qa_and_commission_ledger
           (tenant_id, ts_contract_id, qa_officer_user_id, qa_10pt_script_passed,
            recipient_user_id, recipient_role, commission_amount_try, commission_state)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, true, $3::uuid, 'SALES_REP', 12500.00, 'LOCKED_IN_COOLING_OFF')`,
        [tenantId, tsContractId, adminUserId],
      );

      invoiceIdForXml = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.e_document_invoice
           (invoice_id, tenant_id, seller_vkn_id, buyer_cari_id, gib_ettn_uuid,
            document_type, gib_invoice_number, fiscal_document_ts, business_date, already_sent_to_gib, logo_sync_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, gen_random_uuid(),
            'E_FATURA', $5, NOW(), '2026-10-15'::date, false, 'PENDING')`,
        [invoiceIdForXml, tenantId, vknId, cariId, `GIB${suf.toUpperCase()}01`],
      );
    });

    // Create 4 reservations for accounting & routing tests
    const rActive = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Ayse',
        lastName: 'RoutingGuest',
        citizenshipCountry: 'TR',
        tcknOrPassport: '22233344455',
        birthDate: '1988-05-14',
        gender: 'M',
      },
      arrivalDate: '2026-10-15',
      departureDate: '2026-10-18',
      bookedCategoryId: catId,
      unitId: unit801Id,
      ratePlanId: rpId,
      agreedTotalTry: 9000,
    });
    resActiveId = rActive.reservation_id;
    await resRepo.transitionReservationStatus(tenantId, resActiveId, 'CHECKED_IN', {
      actorUserId: adminUserId,
    });

    // Out-of-bounds reservation: departure_date === closedDate ('2026-10-15'), must be SKIPPED by Night Audit
    const rOob = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'DueOut',
        lastName: 'BoundaryGuest',
        citizenshipCountry: 'TR',
        tcknOrPassport: '33344455566',
        birthDate: '1985-03-21',
        gender: 'M',
      },
      arrivalDate: '2026-10-13',
      departureDate: '2026-10-15',
      bookedCategoryId: catId,
      unitId: unit802Id,
      ratePlanId: rpId,
      agreedTotalTry: 6000,
    });
    resOutOfBoundsId = rOob.reservation_id;
    await resRepo.transitionReservationStatus(tenantId, resOutOfBoundsId, 'CHECKED_IN', {
      actorUserId: adminUserId,
    });

    // Two agency stays for batch agency invoice double-billing protection test
    const rAg1 = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'AgencyOne',
        lastName: 'Guest',
        citizenshipCountry: 'TR',
        tcknOrPassport: '44455566677',
        birthDate: '1990-07-11',
        gender: 'F',
      },
      arrivalDate: '2026-10-15',
      departureDate: '2026-10-17',
      bookedCategoryId: catId,
      unitId: unit803Id,
      ratePlanId: rpId,
      agreedTotalTry: 4000,
    });
    resAgency1Id = rAg1.reservation_id;
    await resRepo.transitionReservationStatus(tenantId, resAgency1Id, 'CHECKED_IN', {
      actorUserId: adminUserId,
    });

    const rAg2 = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'AgencyTwo',
        lastName: 'Guest',
        citizenshipCountry: 'TR',
        tcknOrPassport: '55566677788',
        birthDate: '1992-09-02',
        gender: 'F',
      },
      arrivalDate: '2026-10-15',
      departureDate: '2026-10-17',
      bookedCategoryId: catId,
      unitId: unit804Id,
      ratePlanId: rpId,
      agreedTotalTry: 5000,
    });
    resAgency2Id = rAg2.reservation_id;
    await resRepo.transitionReservationStatus(tenantId, resAgency2Id, 'CHECKED_IN', {
      actorUserId: adminUserId,
    });

    // Link agency cari to both agency reservations
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.reservation_master
            SET agency_cari_id = $2::uuid
          WHERE tenant_id = $1::uuid AND reservation_id = ANY($3::uuid[])`,
        [tenantId, cariId, [resAgency1Id, resAgency2Id]],
      );
    });

    // Start live Portal HTTP server on an ephemeral port
    server = createPanopteshPortalServer();
    await new Promise<void>((resolve) => {
      server!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // Authenticate as admin via real PG-backed /api/session/switch-badge
    const loginResp = await fetch(`${baseUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Tenant-Id': tenantKey,
      },
      body: JSON.stringify({
        actorId: adminUsername,
        pinCode: adminPin,
      }),
    });
    expect(loginResp.status).toBe(200);
    adminCookie = extractSessionCookie(loginResp.headers.get('set-cookie'));
    expect(adminCookie).toContain('panoptesh_session=');
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    await driver.close();
  });

  it('W2-2.1a: renders FIN-02, WMS-02, TS-05 workbenches with /api/core-pms/* actions and data-pg-crud-form="true"', () => {
    const finHtml = renderToHtml(h(LiveFin02EDocumentWorkbench, {}));
    const wmsHtml = renderToHtml(h(LiveWms02BlindReceivingWorkbench, {}));
    const tsHtml = renderToHtml(h(LiveTs05CaymaSenetWorkbench, {}));

    expect(finHtml).toContain('action="/api/core-pms/integrations/outbox/dispatch"');
    expect(finHtml).toContain('data-pg-crud-form="true"');
    expect(finHtml).toContain('href="/api/core-pms/integrations/outbox/status"');
    expect(finHtml).toContain('action="/api/core-pms/integrations/gib/xml-preview"');
    expect(finHtml).not.toContain('/api/pms/');

    expect(wmsHtml).toContain('action="/api/core-pms/wms/blind-receive-and-create-lot"');
    expect(wmsHtml).toContain('data-pg-crud-form="true"');
    expect(wmsHtml).not.toContain('/api/pms/');

    expect(tsHtml).toContain('action="/api/core-pms/timeshare/trigger-cayma-clawback"');
    expect(tsHtml).toContain('data-pg-crud-form="true"');
    expect(tsHtml).not.toContain('/api/pms/');
  });

  it('W2-2.1b: executes FIN-02 outbox dispatch + GİB XML preview, WMS-02 blind receiving lot, and TS-05 Cayma + CLAWED_BACK over real HTTP & PG', async () => {
    // 1. FIN-02 outbox dispatch & GİB XML preview
    const dispatchResp = await fetch(`${baseUrl}/api/core-pms/integrations/outbox/dispatch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
        'X-Tenant-Id': tenantKey,
      },
      body: JSON.stringify({ tenantId: tenantKey, sandboxMode: true }),
    });
    expect(dispatchResp.status).toBe(200);
    const dispatchJson = (await dispatchResp.json()) as Record<string, unknown>;
    expect(dispatchJson['ok']).toBe(true);

    const xmlResp = await fetch(
      `${baseUrl}/api/core-pms/integrations/gib/xml-preview?invoiceId=${encodeURIComponent(invoiceIdForXml)}&tenantId=${encodeURIComponent(tenantKey)}`,
      {
        headers: {
          Cookie: adminCookie,
          'X-Tenant-Id': tenantKey,
        },
      },
    );
    expect(xmlResp.status).toBe(200);
    const xmlText = await xmlResp.text();
    expect(xmlText).toContain('<Invoice');

    // 2. WMS-02 blind receiving lot creation
    const wmsResp = await fetch(`${baseUrl}/api/core-pms/wms/blind-receive-and-create-lot`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
        'X-Tenant-Id': tenantKey,
      },
      body: JSON.stringify({
        tenantId: tenantKey,
        skuId,
        depotCode: 'MAIN_KITCHEN',
        poExpectedQty: 50,
        actualReceivedQty: 48.5,
        unitCostTry: 420,
        expiryDateSkt: '2026-12-31',
        measuredTempCelsius: 2.5,
      }),
    });
    expect(wmsResp.status).toBe(201);
    const wmsJson = (await wmsResp.json()) as {
      ok: boolean;
      lot: { lot_id: string; qty_on_hand_stock_uom: string };
      coldChainCompliant: boolean;
    };
    expect(wmsJson.ok).toBe(true);
    expect(wmsJson.coldChainCompliant).toBe(true);
    expect(Number(wmsJson.lot.qty_on_hand_stock_uom)).toBeCloseTo(48.5, 2);

    // 3. TS-05 Cayma + Senet void + append-only ts_qa_and_commission_ledger CLAWED_BACK
    const tsResp = await fetch(`${baseUrl}/api/core-pms/timeshare/trigger-cayma-clawback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
        'X-Tenant-Id': tenantKey,
      },
      body: JSON.stringify({
        tenantId: tenantKey,
        tsContractId,
        noticeDate: '2026-10-15',
      }),
    });
    expect(tsResp.status).toBe(200);
    const tsJson = (await tsResp.json()) as {
      ok: boolean;
      withinStatutoryWindow: boolean;
      voidedSenetCount: number;
      clawedBackCommissionCount: number;
      contractStatus: string;
    };
    expect(tsJson.ok).toBe(true);
    expect(tsJson.withinStatutoryWindow).toBe(true);
    expect(tsJson.contractStatus).toBe('CAYMA_RESCINDED');
    expect(tsJson.voidedSenetCount).toBe(2);
    expect(tsJson.clawedBackCommissionCount).toBe(1);

    // Verify real PG state in ts_qa_and_commission_ledger
    const pgCheck = await driver.withTenantTransaction(tenantId, async (client) => {
      const commRes = await client.query<{ commission_state: string; commission_amount_try: string }>(
        `SELECT commission_state, commission_amount_try::text
           FROM public.ts_qa_and_commission_ledger
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
          ORDER BY commission_amount_try ASC`,
        [tenantId, tsContractId],
      );
      return commRes.rows;
    });
    expect(pgCheck.some((r) => r.commission_state === 'CLAWED_BACK' && r.commission_amount_try === '-12500.00')).toBe(
      true,
    );
  });

  it('W2-2.2a: routes POS charges to W2 and Minibar charges to W4 via W1–W8 routing rules', async () => {
    await setReservationFolioRoutingRules(driver, tenantId, resActiveId, {
      ROOM_CHARGE: 5,
      POS_ROOM_CHARGE: 2,
      MINIBAR_AR: 4,
    });

    const posPosted = await folioRepo.postPosRoomChargeByUnit(tenantId, {
      unitNumber: '801',
      trxCode: 'POS_ROOM_CHARGE',
      grossAmountTry: 650,
      description: 'Lobby Bar Dinner',
    });
    expect(posPosted.windowNumber).toBe(2);

    // Verify Minibar resolution honors W4
    const minibarResolved = await driver.withTenantTransaction(tenantId, async (client) =>
      resolveActiveFolioWindowByRoomOrReservation(client, tenantId, {
        unitNumber: '801',
        departmentCode: 'MINIBAR',
        trxCode: 'MINIBAR_AR',
      }),
    );
    expect(minibarResolved.windowNumber).toBe(4);
  });

  it('W2-2.2b: Night Audit skips out-of-bounds stays and honors W5 agency/group routing rule', async () => {
    const rollover = await folioRepo.executeNightAuditRollover(tenantId, {
      forceRollover: true,
      actorUserId: adminUserId,
    });
    expect(rollover.closedBusinessDate).toBe('2026-10-15');

    const auditEntries = await driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{
        reservation_id: string;
        window_number: number;
        trx_code: string;
      }>(
        `SELECT fw.reservation_id::text, fw.window_number::int, le.trx_code
           FROM public.folio_ledger_entry le
           INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
          WHERE le.tenant_id = $1::uuid
            AND le.business_date = '2026-10-15'::date
            AND le.trx_code = 'ROOM_NIGHT_AUDIT'`,
        [tenantId],
      );
      return res.rows;
    });

    // resActiveId had ROOM_CHARGE -> W5 routing rule
    const activeAudit = auditEntries.find((r) => r.reservation_id === resActiveId);
    expect(activeAudit).toBeDefined();
    expect(activeAudit?.window_number).toBe(5);

    // resOutOfBoundsId had departure_date === '2026-10-15' -> MUST be skipped
    const oobAudit = auditEntries.find((r) => r.reservation_id === resOutOfBoundsId);
    expect(oobAudit).toBeUndefined();
  });

  it('W2-2.2c: transferFolioEntryToWindow preserves 120.01.002 / 120.02.001 GL and checkout blocks on 120.01.002 balance', async () => {
    const { entry12001002Id, entry12002001Id } = await driver.withTenantTransaction(tenantId, async (client) => {
      const winRes = await client.query<{ folio_window_id: string; seller_vkn_id: string }>(
        `SELECT folio_window_id::text, seller_vkn_id::text
           FROM public.folio_window
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND window_number = 1
          LIMIT 1`,
        [tenantId, resOutOfBoundsId],
      );
      let fwId = winRes.rows[0]?.folio_window_id;
      let svId = winRes.rows[0]?.seller_vkn_id ?? vknId;
      if (!fwId) {
        const insWin = await client.query<{ folio_window_id: string }>(
          `INSERT INTO public.folio_window (tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, window_status)
           VALUES ($1::uuid, $2::uuid, 1, 'GUEST_PERSONAL', $3::uuid, 'OPEN')
           RETURNING folio_window_id::text`,
          [tenantId, resOutOfBoundsId, svId],
        );
        fwId = insWin.rows[0]!.folio_window_id;
      }

      const b1 = crypto.randomUUID();
      const e1 = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry
           (entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id, business_date, entry_direction,
            trx_code, usali_schedule_code, logo_gl_account_code, net_amount_try, kdv_rate_pct, kdv_amount_try,
            konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try, fx_currency_code, fx_amount,
            debit_amount_try, credit_amount_try, amount_net_try, is_revenue, transaction_group, journal_batch_id)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-10-16'::date, 'D',
            'SPA_SUB', 'SPA', '120.01.002', 100.00, 10, 10.00, 0, 0.00, 110.00, 'TRY', 110.00,
            110.00, 0.00, 100.00, true, 'SPA', $6::uuid),
           (gen_random_uuid(), $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-10-16'::date, 'C',
            'SPA_SUB_REV', 'SPA', '600.03.001', 100.00, 10, 10.00, 0, 0.00, 110.00, 'TRY', 110.00,
            0.00, 110.00, 100.00, false, 'SPA', $6::uuid)`,
        [e1, tenantId, fwId, svId, unit802Id, b1],
      );

      const b2 = crypto.randomUUID();
      const e2 = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry
           (entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id, business_date, entry_direction,
            trx_code, usali_schedule_code, logo_gl_account_code, net_amount_try, kdv_rate_pct, kdv_amount_try,
            konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try, fx_currency_code, fx_amount,
            debit_amount_try, credit_amount_try, amount_net_try, is_revenue, transaction_group, journal_batch_id)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-10-16'::date, 'D',
            'CL_SUB', 'ROOMS', '120.02.001', 200.00, 10, 20.00, 0, 0.00, 220.00, 'TRY', 220.00,
            220.00, 0.00, 200.00, true, 'CITY_LEDGER', $6::uuid),
           (gen_random_uuid(), $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-10-16'::date, 'C',
            'CL_SUB_REV', 'ROOMS', '600.01.001', 200.00, 10, 20.00, 0, 0.00, 220.00, 'TRY', 220.00,
            0.00, 220.00, 200.00, false, 'CITY_LEDGER', $6::uuid)`,
        [e2, tenantId, fwId, svId, unit802Id, b2],
      );

      return { entry12001002Id: e1, entry12002001Id: e2 };
    });

    // Checkout MUST fail because 120.01.002 open balance is detected by LIKE '120.01.%'
    await expect(
      resRepo.transitionReservationStatus(tenantId, resOutOfBoundsId, 'CHECKED_OUT'),
    ).rejects.toThrow(/FOLIO_BALANCE_OPEN/);

    // Transfer both entries to W3 and verify original GL codes (120.01.002 & 120.02.001) are preserved
    await folioRepo.transferFolioEntryToWindow(tenantId, entry12001002Id, 3);
    await folioRepo.transferFolioEntryToWindow(tenantId, entry12002001Id, 3);

    const transferredRows = await driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{ trx_code: string; logo_gl_account_code: string; entry_direction: string }>(
        `SELECT le.trx_code, le.logo_gl_account_code, TRIM(le.entry_direction) AS entry_direction
           FROM public.folio_ledger_entry le
           INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
          WHERE le.tenant_id = $1::uuid
            AND fw.reservation_id = $2::uuid
            AND fw.window_number = 3
            AND TRIM(le.entry_direction) = 'D'`,
        [tenantId, resOutOfBoundsId],
      );
      return res.rows;
    });

    expect(transferredRows.some((r) => r.trx_code === 'SPA_SUB' && r.logo_gl_account_code === '120.01.002')).toBe(
      true,
    );
    expect(transferredRows.some((r) => r.trx_code === 'CL_SUB' && r.logo_gl_account_code === '120.02.001')).toBe(
      true,
    );
  });

  it('W2-2.2d: generateBatchAgencyInvoice stamps ALL included windows so a second run cannot double-bill windows 2..N', async () => {
    await folioRepo.postCityLedgerTransfer(tenantId, {
      reservationId: resAgency1Id,
      windowNumber: 1,
      payerCariId: cariId,
      grossAmountTry: 1100,
    });
    await folioRepo.postCityLedgerTransfer(tenantId, {
      reservationId: resAgency2Id,
      windowNumber: 1,
      payerCariId: cariId,
      grossAmountTry: 2200,
    });

    const firstBatch = await folioRepo.generateBatchAgencyInvoice(tenantId, {
      agencyCode,
      cariId,
    });
    expect(firstBatch.settledStaysCount).toBe(2);
    expect(firstBatch.totalGrossTry).toBe('3300.00');

    // Verify BOTH folio windows are stamped with firstBatch.invoiceId
    const stampedCount = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.folio_window
          WHERE tenant_id = $1::uuid AND e_document_invoice_id = $2::uuid`,
        [tenantId, firstBatch.invoiceId],
      );
      return r.rows[0]?.cnt ?? 0;
    });
    expect(stampedCount).toBe(2);

    // Second run MUST reject (zero double-billing on windows 2..N)
    await expect(
      folioRepo.generateBatchAgencyInvoice(tenantId, {
        agencyCode,
        cariId,
      }),
    ).rejects.toThrow(/NO_UNINVOICED_CITY_LEDGER_ENTRIES/);
  });

  it('W2-2.3: renders PMS-05 W1–W8 windows, live routing editor, and serves /api/core-pms/folio/printable-statement & /folio-routing', async () => {
    // 1. POST & GET /api/core-pms/reservations/:id/folio-routing
    const routeSaveResp = await fetch(
      `${baseUrl}/api/core-pms/reservations/${encodeURIComponent(resActiveId)}/folio-routing`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: adminCookie,
          'X-Tenant-Id': tenantKey,
        },
        body: JSON.stringify({ tenantId: tenantKey, trxCode: 'SPA_TREATMENT', windowNumber: 3 }),
      },
    );
    expect(routeSaveResp.status).toBe(200);
    const routeSaveJson = (await routeSaveResp.json()) as {
      ok: boolean;
      rules: Record<string, number>;
    };
    expect(routeSaveJson.ok).toBe(true);
    expect(routeSaveJson.rules['SPA_TREATMENT']).toBe(3);

    // 2. Render NWindowFolioScreen and assert all W1–W8 cards + routing editor + printable statement links
    const pms05Html = renderToHtml(
      h(NWindowFolioScreen, {
        liveState: {
          folios: [
            {
              id: resActiveId,
              windows: [
                {
                  windowNumber: 1,
                  purpose: 'Room & Tax',
                  sellerVkn: '1234567899',
                  sellerTitle: 'Wave2 Sprint02 Hotel AS',
                  balanceTry: '0.00 TRY',
                },
              ],
              totalBalance: '0.00 TRY',
            },
          ],
          folioRoutingRules: routeSaveJson.rules,
        } as unknown as Record<string, unknown>,
      }),
    );
    for (let w = 1; w <= 8; w += 1) {
      expect(pms05Html).toContain(`data-testid="folio-window-${w}"`);
      expect(pms05Html).toContain(
        `/api/core-pms/folio/printable-statement?reservationId=${encodeURIComponent(resActiveId)}&amp;windowNumber=${w}`,
      );
    }
    expect(pms05Html).toContain('data-testid="pms-05-folio-routing-editor"');
    expect(pms05Html).toContain('ROUTE:SPA_TREATMENT');

    // 3. Live HTTP printable statement (Folio Window W2 + Night Audit Pack)
    const stmtResp = await fetch(
      `${baseUrl}/api/core-pms/folio/printable-statement?reservationId=${encodeURIComponent(resActiveId)}&windowNumber=2&tenantId=${encodeURIComponent(tenantKey)}`,
      {
        headers: {
          Cookie: adminCookie,
          'X-Tenant-Id': tenantKey,
        },
      },
    );
    expect(stmtResp.status).toBe(200);
    const stmtHtml = await stmtResp.text();
    expect(stmtHtml).toContain('Window W2');
    expect(stmtHtml).toContain('POS_ROOM_CHARGE');

    const naPackResp = await fetch(
      `${baseUrl}/api/core-pms/folio/printable-statement?type=NIGHT_AUDIT_PACK&tenantId=${encodeURIComponent(tenantKey)}`,
      {
        headers: {
          Cookie: adminCookie,
          'X-Tenant-Id': tenantKey,
        },
      },
    );
    expect(naPackResp.status).toBe(200);
    const naPackHtml = await naPackResp.text();
    expect(naPackHtml).toContain('Night Audit Statutory Pack');
  });
});
