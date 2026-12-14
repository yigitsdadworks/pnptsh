import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
  DynamicDomainTableRepository,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  toDeterministicUuid,
  type DomainTableDefinition,
} from '@panoptesh/db';
import {
  LIVE_PG_SNAPSHOT_TTL_MS,
  getLivePgCacheTelemetry,
  refreshLivePgSnapshot,
} from '../live-pg-cache.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-5 Sprint 03 — Scoped Live PG Cache, Cross-Lambda Revision Check & Per-Chunk Fallback Isolation', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const dynamicRepo = new DynamicDomainTableRepository(driver);
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantKey = `w5s03_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unit501Id = crypto.randomUUID();
  const pkgId = crypto.randomUUID();
  const polId = crypto.randomUUID();
  const rpId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();

  let createdCmsContentId = '';

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, '2026-12-07'::date)`,
        [tenantId, `W5S03_${suf}`, `Wave5 Sprint03 Resort ${suf}`],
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
         VALUES ($1::uuid, $2::uuid, $3, 'Wave5 Sprint03 AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `85${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave5 Block', 'HOTEL_WING')`,
        [blockId, tenantId, `W5B_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite', 3, 2)`,
        [catId, tenantId, `STE_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, '501', $4::uuid, 5, 'SEC-5', $5::uuid, 'VACANT', 'INSPECTED')`,
        [unit501Id, tenantId, vknId, blockId, catId],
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
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Wave5', $4::uuid, $5::uuid)`,
        [rpId, tenantId, `BAR_${suf}`, pkgId, polId],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Front Desk Cashier', 5, 'ROOMS', 'CC-FO-01')`,
        [profitCenterId, tenantId, vknId, `FO_${suf}`],
      );
    });

    const cmsRow = await dynamicRepo.insertRow(tenantId, 'cms_iptv_content_item', {
      channel_code: 'IPTV',
      title: `Wave5 Welcome Banner ${suf}`,
      locale_code: 'tr',
      content_type: 'BANNER',
      publish_status: 'PUBLISHED',
      target_segment: 'ALL_GUESTS',
    });
    createdCmsContentId = String(cmsRow['content_id'] ?? '');
  });

  afterAll(async () => {
    DynamicDomainTableRepository.clearSchemaInvalidTableKeys();
    await driver
      .withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        await client.query(`DROP TABLE IF EXISTS public.w5_s3_broken_probe`);
        await client.query(`DELETE FROM public.cms_iptv_content_item WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.folio_window_account WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.reservation_stay_occupant WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.reservation_stay_segment WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.golden_profile WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.profit_center_facility WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.rms_rate_plan WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.cancellation_deposit_policy WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.package_wrapper WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.physical_unit WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.unit_category WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.campus_building_block WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantId]);
      })
      .catch(() => {});
    await driver.close();
  });

  it('1. queryAllDomainTablesSnapshot(tenantId, 50, [valid_key]) fetches only requested keys cleanly', async () => {
    const filtered = await dynamicRepo.queryAllDomainTablesSnapshot(tenantId, 50, [
      'cms_iptv_content_item',
    ]);
    expect(Object.keys(filtered)).toEqual(['cms_iptv_content_item']);
    expect(filtered['cms_iptv_content_item']?.some((r) => String(r['content_id']) === createdCmsContentId)).toBe(
      true,
    );

    const metrics = dynamicRepo.getLastSnapshotMetrics();
    expect(metrics).not.toBeNull();
    expect(metrics!.requestedKeyCount).toBe(1);
    expect(metrics!.activeKeyCount).toBe(1);
    expect(metrics!.chunksExecuted).toBe(1);
    expect(metrics!.chunksFallbacked).toBe(0);
    expect(metrics!.perTableQueriesExecuted).toBe(0);

    const emptyFiltered = await dynamicRepo.queryAllDomainTablesSnapshot(tenantId, 50, []);
    expect(emptyFiltered).toEqual({});
    expect(dynamicRepo.getLastSnapshotMetrics()?.chunksExecuted).toBe(0);
  });

  it('2. A failing table in one chunk does NOT force healthy chunks into per-table sequential fallback and caches schema-invalid keys process-wide', async () => {
    const probeKey = 'w5_s3_broken_probe';
    const mutableRegistry = DYNAMIC_DOMAIN_TABLE_REGISTRY as Record<string, DomainTableDefinition>;

    await driver.withTransaction(async (client) => {
      await client.query(
        `CREATE TABLE IF NOT EXISTS public.w5_s3_broken_probe (probe_id uuid PRIMARY KEY)`,
      );
    });

    DynamicDomainTableRepository.clearSchemaInvalidTableKeys();
    mutableRegistry[probeKey] = {
      key: probeKey,
      tableName: probeKey,
      pkColumn: 'probe_id',
      orderByColumn: 'nonexistent_order_col',
      readPermission: 'IT_CONFIG_READ',
      writePermission: 'IT_CONFIG_WRITE',
      fields: [],
    };

    try {
      const isolatedRepo = new DynamicDomainTableRepository(driver);
      const snap1 = await isolatedRepo.queryAllDomainTablesSnapshot(tenantId, 10);
      const metrics1 = isolatedRepo.getLastSnapshotMetrics();

      expect(metrics1).not.toBeNull();
      // Registry has > 40 active tables, so multiple chunks execute.
      expect(metrics1!.chunksExecuted).toBeGreaterThanOrEqual(2);
      // ONLY the chunk containing the broken probe table degraded to per-table fallback!
      expect(metrics1!.chunksFallbacked).toBe(1);
      expect(metrics1!.perTableQueriesExecuted).toBeLessThanOrEqual(40);
      expect(metrics1!.perTableQueriesExecuted).toBeLessThan(metrics1!.activeKeyCount);

      // Healthy chunk (chunk 0) still returned real rows cleanly.
      expect(snap1['cms_iptv_content_item']?.some((r) => String(r['content_id']) === createdCmsContentId)).toBe(
        true,
      );
      expect(snap1[probeKey]).toEqual([]);

      // Broken key is cached process-wide so subsequent calls never trigger savepoint rollbacks.
      expect(DynamicDomainTableRepository.getSchemaInvalidTableKeys().has(probeKey)).toBe(true);

      const snap2 = await isolatedRepo.queryAllDomainTablesSnapshot(tenantId, 10);
      const metrics2 = isolatedRepo.getLastSnapshotMetrics();
      expect(metrics2).not.toBeNull();
      expect(metrics2!.chunksFallbacked).toBe(0);
      expect(metrics2!.perTableQueriesExecuted).toBe(0);
      expect(metrics2!.skippedInvalidKeyCount).toBeGreaterThanOrEqual(1);
      expect(snap2[probeKey]).toEqual([]);
      expect(snap2['cms_iptv_content_item']?.some((r) => String(r['content_id']) === createdCmsContentId)).toBe(
        true,
      );
    } finally {
      delete mutableRegistry[probeKey];
      DynamicDomainTableRepository.clearSchemaInvalidTableKeys();
      await driver.withTransaction(async (client) => {
        await client.query(`DROP TABLE IF EXISTS public.w5_s3_broken_probe`);
      });
    }
  });

  it('3. Scoped refreshLivePgSnapshot(tenantId, true, "core-pms" | "hk-cmms" | { dynamicTableKeys }) updates target slices without invoking the 122-table scan', async () => {
    const coldSnap = await refreshLivePgSnapshot(tenantId, true, 'full');
    expect(coldSnap).not.toBeNull();
    const baselineTelemetry = getLivePgCacheTelemetry(tenantId);
    const baselineDynamicCalls = baselineTelemetry.dynamicSnapshotCallCount;
    expect(baselineDynamicCalls).toBeGreaterThanOrEqual(1);
    expect(baselineTelemetry.lastRefreshError).toBeNull();
    expect(baselineTelemetry.lastRefreshedAtIso).not.toBeNull();

    // Perform real PMS mutations: create reservation + post folio charge
    const createdRes = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Deniz',
        lastName: `Kaya_${suf}`,
        emailAddress: `deniz.${suf}@example.com`,
        mobilePhoneE164: '+905551112233',
        citizenshipCountry: 'TR',
      },
      categoryId: catId,
      ratePlanId: rpId,
      arrivalDate: '2026-12-08',
      departureDate: '2026-12-10',
      adultCount: 2,
      boardBasisCode: 'BB',
      agreedTotalTry: 7500,
    });
    await folioRepo.postFolioCharge(tenantId, {
      reservationId: createdRes.reservation_id,
      trxCode: 'ROOM_REV',
      grossAmountTry: 3750,
      description: `Night 1 Room Charge ${suf}`,
    });

    // Scoped core-pms refresh must see new reservation & folio entry WITHOUT calling queryAllDomainTablesSnapshot
    const pmsSnap = await refreshLivePgSnapshot(tenantId, true, 'core-pms');
    expect(pmsSnap).not.toBeNull();
    expect(pmsSnap!.pgReservations.some((r) => r.reservation_id === createdRes.reservation_id)).toBe(true);
    expect(pmsSnap!.folioEntries.some((e) => e.description?.includes(`Night 1 Room Charge ${suf}`))).toBe(true);

    const afterPmsTelemetry = getLivePgCacheTelemetry(tenantId);
    expect(afterPmsTelemetry.dynamicSnapshotCallCount).toBe(baselineDynamicCalls);
    expect(afterPmsTelemetry.lastRefreshScope).toBe('core-pms');
    expect(afterPmsTelemetry.lastRefreshError).toBeNull();

    // Scoped hk-cmms refresh updates unit HK status WITHOUT calling queryAllDomainTablesSnapshot
    await resRepo.updateUnitHousekeepingStatus(tenantId, unit501Id, 'DIRTY');
    const hkSnap = await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
    expect(hkSnap).not.toBeNull();
    const unit501AfterHk = hkSnap!.facilityTopology.units.find((u) => u.unit_id === unit501Id);
    expect(unit501AfterHk?.hk_condition_status).toBe('DIRTY');
    expect(getLivePgCacheTelemetry(tenantId).dynamicSnapshotCallCount).toBe(baselineDynamicCalls);
    expect(getLivePgCacheTelemetry(tenantId).lastRefreshScope).toBe('hk-cmms');

    // Scoped dynamicTableKeys refresh fetches only the requested table key
    const dynSnap = await refreshLivePgSnapshot(tenantId, true, {
      dynamicTableKeys: ['cms_iptv_content_item'],
    });
    expect(dynSnap).not.toBeNull();
    expect(
      dynSnap!.pgTables['cms_iptv_content_item']?.some(
        (r) => String(r['content_id']) === createdCmsContentId,
      ),
    ).toBe(true);
    expect(getLivePgCacheTelemetry(tenantId).dynamicSnapshotCallCount).toBe(baselineDynamicCalls + 1);
    expect(getLivePgCacheTelemetry(tenantId).lastRefreshScope).toBe('dynamicTableKeys(1)');
  });

  it('4. Cross-instance (two-lambda simulation) freshness detects a direct DB mutation immediately via PG revision check within bounded TTL', async () => {
    expect(LIVE_PG_SNAPSHOT_TTL_MS).toBeLessThanOrEqual(3000);
    expect(LIVE_PG_SNAPSHOT_TTL_MS).toBeGreaterThanOrEqual(1000);

    // Warm Lambda B cache
    const warmSnap = await refreshLivePgSnapshot(tenantId, true, 'full');
    expect(warmSnap).not.toBeNull();
    const beforeHitTelemetry = getLivePgCacheTelemetry(tenantId);

    // No DB mutation -> Lambda B non-forced read hits the lightweight PG revision check (no full reload)
    const cachedHitSnap = await refreshLivePgSnapshot(tenantId, false);
    expect(cachedHitSnap).not.toBeNull();
    const afterHitTelemetry = getLivePgCacheTelemetry(tenantId);
    expect(afterHitTelemetry.revisionCheckHits).toBe(beforeHitTelemetry.revisionCheckHits + 1);
    expect(afterHitTelemetry.fullRefreshCount).toBe(beforeHitTelemetry.fullRefreshCount);

    // Simulate Lambda A writing directly to PostgreSQL WITHOUT invalidating Lambda B's in-memory cache
    await resRepo.updateUnitHousekeepingStatus(tenantId, unit501Id, 'INSPECTED');

    // Immediately (well inside 2000ms TTL), Lambda B calls refreshLivePgSnapshot(tenantId, false)
    const afterLambdaAMutationSnap = await refreshLivePgSnapshot(tenantId, false);
    expect(afterLambdaAMutationSnap).not.toBeNull();
    const unit501LambdaB = afterLambdaAMutationSnap!.facilityTopology.units.find(
      (u) => u.unit_id === unit501Id,
    );
    expect(unit501LambdaB?.hk_condition_status).toBe('INSPECTED');

    const afterMissTelemetry = getLivePgCacheTelemetry(tenantId);
    expect(afterMissTelemetry.revisionCheckMisses).toBe(afterHitTelemetry.revisionCheckMisses + 1);
    expect(afterMissTelemetry.lastRevisionToken).not.toBe(afterHitTelemetry.lastRevisionToken);
    expect(afterMissTelemetry.lastRefreshError).toBeNull();
  });
});
