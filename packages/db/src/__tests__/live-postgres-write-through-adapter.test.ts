/**
 * @panoptesh/db — Wave 55: Relational PostgreSQL 17 Persistence & Prisma Foreign-Key Integrity Suite
 * (`packages/db/src/__tests__/live-postgres-write-through-adapter.test.ts`)
 *
 * Verifies:
 * 1. `packages/db/prisma/schema.prisma` has >= 35 `@relation` declarations while preserving all 153 canonical tables.
 * 2. `LivePostgresWriteThroughAdapter` provisions normalized relational runtime tables (`relational_tenants`,
 *    `relational_units`, `relational_reservations`, `relational_folios`, `relational_pos_checks`,
 *    `relational_hk_tasks`, `relational_outbox_events`) with foreign key cascades and RLS policies.
 * 3. `persistTenantSnapshotToPostgres` and `persistTenantSnapshotToPostgresAsync` atomically populate
 *    both snapshot/journal and all 6 normalized `panoptesh_runtime.relational_*` tables, and
 *    `queryRelationalTableCountsFromPostgres` returns accurate row counts.
 */

import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  LivePostgresWriteThroughAdapter,
  RuntimeTenantSnapshotEnvelope,
  toDeterministicUuid,
} from '../live-postgres-write-through-adapter.js';
import {
  getSharedPostgresPoolDriver,
  mapPostgresErrorToHttpStatus,
} from '../pg-pool-driver.js';
import {
  resolvePrismaSchemaPath,
  verifyPrismaAndCanonicalTableParity,
} from '../schema-ddl-manifest.js';

const TEST_TENANT_ID = 'wave55-relational-tenant-001';
const TEST_VKN_ID = '9990005501';

function createSampleEnvelope(revision = 1): RuntimeTenantSnapshotEnvelope {
  return {
    tenantId: TEST_TENANT_ID,
    vknId: TEST_VKN_ID,
    revision,
    lastMutationProcedure: 'frontDesk.checkInWithRelationalSync',
    savedAtIso: '2026-11-16T17:00:00.000Z',
    rooms: [
      {
        unitId: 'B1-101',
        roomNumber: '101',
        categoryCode: 'VILLA_2BR',
        foStatus: 'OCCUPIED',
        hkStatus: 'INSPECTED',
        isOoo: false,
      },
      {
        unitId: 'B1-102',
        roomNumber: '102',
        categoryCode: 'SUITE_1BR',
        foStatus: 'VACANT',
        hkStatus: 'DIRTY',
        isOoo: false,
      },
      {
        unitId: 'B1-103',
        roomNumber: '103',
        categoryCode: 'STD_THERMAL',
        foStatus: 'VACANT',
        hkStatus: 'OUT_OF_ORDER',
        isOoo: true,
      },
    ],
    reservations: [
      {
        reservationId: 'RES-W55-001',
        guestName: 'Çağrı Öztürk',
        unitId: 'B1-101',
        status: 'CHECKED_IN',
        checkInDate: '2026-11-16',
        checkOutDate: '2026-11-20',
        rateTry: '14500.00',
      },
      {
        reservationId: 'RES-W55-002',
        guestName: 'İdil Şahin',
        unitId: 'B1-102',
        status: 'CONFIRMED',
        checkInDate: '2026-11-18',
        checkOutDate: '2026-11-22',
        rateTry: '18250.00',
      },
    ],
    stays: [
      {
        stayId: 'STAY-W55-001',
        reservationId: 'RES-W55-001',
        unitId: 'B1-101',
      },
    ],
    folios: [
      {
        folioId: 'FOL-W55-001',
        vknOrTckn: TEST_VKN_ID,
        balanceTryString: '14500.00',
        windows: [
          { windowNumber: 1, purpose: 'W1_ACCOMMODATION', sellerVkn: TEST_VKN_ID, balanceTry: '14500.00' },
          { windowNumber: 2, purpose: 'W2_EXTRAS', sellerVkn: TEST_VKN_ID, balanceTry: '0.00' },
          { windowNumber: 3, purpose: 'W3_SPA_CLINIC', sellerVkn: TEST_VKN_ID, balanceTry: '0.00' },
          { windowNumber: 4, purpose: 'W4_DEVREMULK', sellerVkn: TEST_VKN_ID, balanceTry: '0.00' },
        ],
      },
    ],
    posChecks: [
      {
        checkId: 'CHK-W55-001',
        tableCode: 'TERRACE-04',
        status: 'OPEN',
        totalTry: '1850.00',
      },
      {
        checkId: 'CHK-W55-002',
        tableCode: 'LOBBY-02',
        status: 'CLOSED_FOLIO_CHARGED',
        totalTry: '920.00',
      },
    ],
    kdsTickets: [
      {
        ticketId: 'KDS-W55-001',
        checkId: 'CHK-W55-001',
        status: 'FIRED',
      },
    ],
    hkTasks: [
      {
        taskId: 'HK-W55-001',
        unitId: 'B1-102',
        stage: 'CLEANING_STARTED',
      },
      {
        taskId: 'HK-W55-002',
        unitId: 'B1-103',
        stage: 'QUEUED',
      },
    ],
    spaAppointments: [],
    devremulkContracts: [],
    outboxEvents: [
      {
        eventId: 'EV-W55-001',
        channel: 'GIB_EFATURA',
        status: 'DELIVERED',
      },
      {
        eventId: 'EV-W55-002',
        channel: 'JANDARMA_KBS',
        status: 'QUEUED',
      },
      {
        eventId: 'EV-W55-003',
        channel: 'LOGO_TIGER_MAHSUP',
        status: 'DELIVERED',
      },
    ],
    nightAuditRuns: [],
  };
}

describe('Wave 55: Relational PostgreSQL 17 Persistence & Prisma Foreign-Key Integrity', () => {
  describe('1. Prisma Schema @relation Foreign-Key Integrity (>= 35 Relations & 153 Models)', () => {
    it('verifies schema.prisma contains at least 35 explicit @relation(...) foreign key declarations and 153 models', () => {
      const schemaPath = resolvePrismaSchemaPath();
      const schemaContent = fs.readFileSync(schemaPath, 'utf8');

      const relationMatches = schemaContent.match(/@relation\s*\(/g) ?? [];
      expect(relationMatches.length).toBeGreaterThanOrEqual(35);

      const parity = verifyPrismaAndCanonicalTableParity(schemaPath);
      expect(parity.valid).toBe(true);
      expect(parity.prismaModelCount).toBe(153);
      expect(parity.totalCanonicalTables).toBe(153);
      expect(parity.modelsWithZeroFloat).toBe(true);
    });
  });

  describe('2. LivePostgresWriteThroughAdapter Normalized Relational Tables & Async Write-Through', () => {
    const adapter = new LivePostgresWriteThroughAdapter();

    beforeEach(async () => {
      await adapter.ensureRuntimeWriteThroughSchemaAsync();
      await adapter.clearTenantRuntimeStateInPostgresAsync(TEST_TENANT_ID);
    });

    afterEach(async () => {
      await adapter.clearTenantRuntimeStateInPostgresAsync(TEST_TENANT_ID);
    });

    it('populates snapshot, journal, and all 10 normalized panoptesh_runtime.relational_* tables asynchronously via pool driver', async () => {
      const envelope = createSampleEnvelope(1);
      const persistRes = await adapter.persistTenantSnapshotToPostgresAsync(envelope);

      expect(persistRes.persisted).toBe(true);
      expect(persistRes.tenantId).toBe(TEST_TENANT_ID);
      expect(persistRes.revision).toBe(1);

      const counts = await adapter.queryRelationalTableCountsFromPostgresAsync(TEST_TENANT_ID);
      expect(counts).toEqual({
        units: 3,
        reservations: 2,
        stays: 1,
        folios: 1,
        posChecks: 2,
        kdsTickets: 1,
        hkTasks: 2,
        spaAppointments: 0,
        devremulkContracts: 0,
        outboxEvents: 3,
      });

      const loaded = await adapter.loadTenantSnapshotFromPostgresAsync(TEST_TENANT_ID);
      expect(loaded).not.toBeNull();
      expect(loaded?.revision).toBe(1);
      expect(loaded?.rooms).toHaveLength(3);
      expect(loaded?.reservations).toHaveLength(2);
      expect(loaded?.stays).toHaveLength(1);
      expect(loaded?.kdsTickets).toHaveLength(1);

      // Re-persisting an updated snapshot with stays cleared reconciles panoptesh_runtime.relational_stays
      await adapter.persistTenantSnapshotToPostgresAsync({
        ...createSampleEnvelope(2),
        stays: [],
      });
      const countsAfterShrink =
        await adapter.queryRelationalTableCountsFromPostgresAsync(TEST_TENANT_ID);
      expect(countsAfterShrink.stays).toBe(0);
    });

    it('populates normalized relational tables non-blockingly via persistTenantSnapshotToPostgresAsync and cascades on clear', async () => {
      const envelope = createSampleEnvelope(2);
      const persistRes = await adapter.persistTenantSnapshotToPostgresAsync(envelope);

      expect(persistRes.persisted).toBe(true);
      expect(persistRes.revision).toBe(2);

      const countsAfterPersist =
        await adapter.queryRelationalTableCountsFromPostgresAsync(TEST_TENANT_ID);
      expect(countsAfterPersist).toEqual({
        units: 3,
        reservations: 2,
        stays: 1,
        folios: 1,
        posChecks: 2,
        kdsTickets: 1,
        hkTasks: 2,
        spaAppointments: 0,
        devremulkContracts: 0,
        outboxEvents: 3,
      });

      await adapter.clearTenantRuntimeStateInPostgresAsync(TEST_TENANT_ID);

      const countsAfterClear =
        await adapter.queryRelationalTableCountsFromPostgresAsync(TEST_TENANT_ID);
      expect(countsAfterClear).toEqual({
        units: 0,
        reservations: 0,
        stays: 0,
        folios: 0,
        posChecks: 0,
        kdsTickets: 0,
        hkTasks: 0,
        spaAppointments: 0,
        devremulkContracts: 0,
        outboxEvents: 0,
      });
    });

    it('proves bidirectional read-write relational persistence when relational_reservations columns are updated via parameterized pool SQL', async () => {
      const envelope = createSampleEnvelope(3);
      await adapter.persistTenantSnapshotToPostgresAsync(envelope);

      // Update ONLY the first-class relational scalar columns (guest_name, status) in PostgreSQL,
      // leaving tenant_state_snapshots.snapshot_json and relational_reservations.row_json untouched
      await adapter.updateRelationalReservationGuestAsync(
        TEST_TENANT_ID,
        'RES-W55-002',
        'Prof. Dr. İrem Çelik (Relational SQL Verified)',
        'CHECKED_IN',
      );

      const loaded = await adapter.loadTenantSnapshotFromPostgresAsync(TEST_TENANT_ID);
      expect(loaded).not.toBeNull();

      const updatedRes = (loaded?.reservations as Array<Record<string, unknown>>).find(
        (r) => r['reservationId'] === 'RES-W55-002',
      );
      expect(updatedRes).toBeDefined();
      expect(updatedRes?.['guestName']).toBe('Prof. Dr. İrem Çelik (Relational SQL Verified)');
      expect(updatedRes?.['guestFullName']).toBe('Prof. Dr. İrem Çelik (Relational SQL Verified)');
      expect(updatedRes?.['status']).toBe('CHECKED_IN');
      expect(updatedRes?.['reservationStatus']).toBe('CHECKED_IN');

      // Also verify targeted single-row upsert and filtered SQL query
      await adapter.upsertRelationalReservationInPostgresAsync(TEST_TENANT_ID, TEST_VKN_ID, {
        reservationId: 'RES-W63-003',
        guestName: 'Doç. Dr. Bora Yalçın',
        unitId: 'B1-103',
        status: 'CHECKED_IN',
        checkInDate: '2026-11-19',
        checkOutDate: '2026-11-23',
        rateTry: '21500.00',
      });

      const checkedInRows = await adapter.queryRelationalReservationsInPostgresAsync(TEST_TENANT_ID, {
        status: 'CHECKED_IN',
      });
      expect(checkedInRows).toHaveLength(3);
      expect(
        checkedInRows.some(
          (r) =>
            r['reservationId'] === 'RES-W55-002' &&
            r['guestName'] === 'Prof. Dr. İrem Çelik (Relational SQL Verified)',
        ),
      ).toBe(true);
      expect(
        checkedInRows.some(
          (r) =>
            r['reservationId'] === 'RES-W63-003' && r['guestName'] === 'Doç. Dr. Bora Yalçın',
        ),
      ).toBe(true);
    });
  });

  describe('3. Spot 2 & Spot 3 True OLTP Integrity: Balanced Ledger, GiST Rejections & Full Public Schema', () => {
    const adapter = new LivePostgresWriteThroughAdapter();

    it('writes balanced D/C folio ledger entries with statutory KDV + KV rates and populates operational public.* tables', async () => {
      const tenantId = `spot3-balanced-${Date.now()}`;
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const envelope: RuntimeTenantSnapshotEnvelope = {
        ...createSampleEnvelope(10),
        tenantId,
        businessDate: '2026-11-16',
        devremulkContracts: [
          { contractId: 'DVR-SPOT3-01', unitId: 'B1-101', periodNights: 15, status: 'ACTIVE' },
        ],
      };

      const res = await adapter.persistTenantSnapshotToPostgresAsync(envelope);
      expect(res.persisted).toBe(true);

      const poolDriver = getSharedPostgresPoolDriver();
      const sumsRes = await poolDriver.withTenantTransaction(tenantUuid, async (client) =>
        client.query<{
          debit_sum: string;
          credit_sum: string;
          kv_rate: string;
          kdv_rate: string;
        }>(
          `SELECT
             COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'D'), 0)::text AS debit_sum,
             COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'C'), 0)::text AS credit_sum,
             MAX(konaklama_tax_rate_pct)::text AS kv_rate,
             MAX(kdv_rate_pct)::text AS kdv_rate
           FROM public.folio_ledger_entry
           WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        ),
      );
      const row = sumsRes.rows[0]!;
      expect(row.debit_sum).toBe('14500.00');
      expect(row.credit_sum).toBe('14500.00');
      expect(row.kv_rate).toBe('1.00');
      expect(row.kdv_rate).toBe('10.00');

      const countsRes = await poolDriver.withTenantTransaction(tenantUuid, async (client) =>
        client.query<{ tbl: string; cnt: string }>(
          `SELECT 'b2b_cari_account' AS tbl, COUNT(*)::text AS cnt FROM public.b2b_cari_account WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'b2b_tour_operator_contract', COUNT(*)::text FROM public.b2b_tour_operator_contract WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'group_block_master', COUNT(*)::text FROM public.group_block_master WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'banquet_event_order_beo', COUNT(*)::text FROM public.banquet_event_order_beo WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'e_document_invoice', COUNT(*)::text FROM public.e_document_invoice WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'city_ledger_ar_settlement', COUNT(*)::text FROM public.city_ledger_ar_settlement WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'cashier_shift_session', COUNT(*)::text FROM public.cashier_shift_session WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'wms_depot_physical_lot', COUNT(*)::text FROM public.wms_depot_physical_lot WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'wms_purchase_order', COUNT(*)::text FROM public.wms_purchase_order WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'cmms_engineering_work_order', COUNT(*)::text FROM public.cmms_engineering_work_order WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'engineering_legionella_and_energy_log', COUNT(*)::text FROM public.engineering_legionella_and_energy_log WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'pool_thermal_water_quality_log', COUNT(*)::text FROM public.pool_thermal_water_quality_log WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'hoa_aidat_installment_accrual', COUNT(*)::text FROM public.hoa_aidat_installment_accrual WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'hoa_assembly_resolution_vote', COUNT(*)::text FROM public.hoa_assembly_resolution_vote WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'health_tourism_exemption_dossier', COUNT(*)::text FROM public.health_tourism_exemption_dossier WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'kids_club_custody_session', COUNT(*)::text FROM public.kids_club_custody_session WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'hr_pdks_attendance_punch', COUNT(*)::text FROM public.hr_pdks_attendance_punch WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'subject_encryption_keys', COUNT(*)::text FROM public.subject_encryption_keys WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'maker_checker_approval_request', COUNT(*)::text FROM public.maker_checker_approval_request WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'audit_trail_events', COUNT(*)::text FROM public.audit_trail_events WHERE tenant_id = $1::uuid
           UNION ALL SELECT 'internal_domain_events', COUNT(*)::text FROM public.internal_domain_events WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        ),
      );
      for (const r of countsRes.rows) {
        expect(Number(r.cnt), `Expected >= 1 row in public.${r.tbl}`).toBeGreaterThanOrEqual(1);
      }

      // Defect 2D Gate: verify EVERY canonical public.* base table has > 0 rows
      const allEmptyRes = await poolDriver.withTenantTransaction(tenantUuid, async (client) =>
        client.query<{ empty_tbl: string }>(
          `SELECT t.table_name AS empty_tbl
           FROM information_schema.tables t
           CROSS JOIN LATERAL (
             SELECT (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) AS cnt FROM public.%I', t.table_name), false, true, '')))[1]::text::bigint AS row_cnt
           ) c
           WHERE t.table_schema = 'public'
             AND t.table_type = 'BASE TABLE'
             AND t.table_name <> 'panoptesh_schema_migrations'
             AND COALESCE(c.row_cnt, 0) = 0
           ORDER BY t.table_name`,
        ),
      );
      expect(
        allEmptyRes.rows.map((r) => r.empty_tbl),
        'Every public.* base table must contain at least 1 persisted row',
      ).toEqual([]);
    });

    it('enforces real GiST 23P01 exclusions for overlapping active stays and spa bookings without mass status wipes', async () => {
      const tenantId = `spot3-gist-${Date.now()}`;

      // Overlapping active stays on unit B1-101 must trigger 23P01 -> HTTP 409
      const overlappingStaysEnvelope: RuntimeTenantSnapshotEnvelope = {
        ...createSampleEnvelope(1),
        tenantId,
        stays: [
          {
            stayId: 'STAY-GIST-1',
            reservationId: 'RES-W55-001',
            unitId: 'B1-101',
            arrivalDate: '2026-11-16',
            departureDate: '2026-11-20',
            occupantStatus: 'IN_HOUSE',
          },
          {
            stayId: 'STAY-GIST-2',
            reservationId: 'RES-W55-002',
            unitId: 'B1-101',
            arrivalDate: '2026-11-18',
            departureDate: '2026-11-21',
            occupantStatus: 'IN_HOUSE',
          },
        ],
      };

      let stayOverlapErr: unknown;
      try {
        await adapter.persistTenantSnapshotToPostgresAsync(overlappingStaysEnvelope);
      } catch (err) {
        stayOverlapErr = err;
      }
      expect(stayOverlapErr).toBeDefined();
      expect(mapPostgresErrorToHttpStatus(stayOverlapErr).status).toBe(409);

      // Overlapping BOOKED spa appointments on same cabin CAB-A must trigger 23P01 -> HTTP 409
      const overlappingSpaEnvelope: RuntimeTenantSnapshotEnvelope = {
        ...createSampleEnvelope(2),
        tenantId: `${tenantId}-spa`,
        stays: [],
        spaAppointments: [
          {
            appointmentId: 'SPA-GIST-1',
            cabinId: 'CAB-A',
            therapistUserId: 'THER-1',
            startUtc: '2026-11-16T10:00:00.000Z',
            endUtc: '2026-11-16T11:00:00.000Z',
            bookingStatus: 'BOOKED',
          },
          {
            appointmentId: 'SPA-GIST-2',
            cabinId: 'CAB-A',
            therapistUserId: 'THER-2',
            startUtc: '2026-11-16T10:30:00.000Z',
            endUtc: '2026-11-16T11:30:00.000Z',
            bookingStatus: 'BOOKED',
          },
        ],
      };

      let spaOverlapErr: unknown;
      try {
        await adapter.persistTenantSnapshotToPostgresAsync(overlappingSpaEnvelope);
      } catch (err) {
        spaOverlapErr = err;
      }
      expect(spaOverlapErr).toBeDefined();
      expect(mapPostgresErrorToHttpStatus(spaOverlapErr).status).toBe(409);
    });

    it('enforces chk_kmk_634_min_15_nights and chk_folio_entry_direction statutory CHECK constraints with SQLSTATE 23514', async () => {
      const tenantId = `spot2-chk-${Date.now()}`;
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      await adapter.persistTenantSnapshotToPostgresAsync({
        ...createSampleEnvelope(1),
        tenantId,
      });

      const poolDriver = getSharedPostgresPoolDriver();

      let kmkErr: unknown;
      try {
        await poolDriver.withTenantTransaction(tenantUuid, async (client) =>
          client.query(
            `INSERT INTO public.timeshare_deed_contract (
               tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
               annual_period_no, period_nights, buyer_profile_id, total_contract_price,
               signed_at, cooling_off_ends_at, contract_status
             )
             SELECT
               tenant_id, seller_vkn_id, 'INVALID-7D-KMK', 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, unit_id,
               2, 7, buyer_profile_id, 240000.00,
               NOW(), NOW() + interval '14 days', 'ACTIVE'
             FROM public.timeshare_deed_contract
             WHERE tenant_id = $1::uuid
             LIMIT 1`,
            [tenantUuid],
          ),
        );
      } catch (err) {
        kmkErr = err;
      }
      expect(kmkErr).toBeDefined();
      expect(mapPostgresErrorToHttpStatus(kmkErr).status).toBe(422);

      let dirErr: unknown;
      try {
        await poolDriver.withTenantTransaction(tenantUuid, async (client) =>
          client.query(
            `INSERT INTO public.folio_ledger_entry (
               tenant_id, folio_window_id, seller_vkn_id, business_date, entry_direction,
               trx_code, usali_schedule_code, logo_gl_account_code, net_amount_try,
               kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount
             )
             SELECT
               tenant_id, folio_window_id, seller_vkn_id, business_date, 'X',
               'BAD-DIR', 'SCH-01-ROOMS', '600.01.001', 100.00,
               10.00, 10.00, 1.00, 1.00,
               111.00, 'TRY', 111.00
             FROM public.folio_ledger_entry
             WHERE tenant_id = $1::uuid
             LIMIT 1`,
            [tenantUuid],
          ),
        );
      } catch (err) {
        dirErr = err;
      }
      expect(dirErr).toBeDefined();
      expect(mapPostgresErrorToHttpStatus(dirErr).status).toBe(422);
    });
  });
});
