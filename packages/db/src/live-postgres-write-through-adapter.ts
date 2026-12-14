/**
 * @panoptesh/db — Canonical Read-Only PostgreSQL 17.11 OLTP Snapshot Projection Adapter
 * (`packages/db/src/live-postgres-write-through-adapter.ts`)
 *
 * Wave-15 Sprint 03 (O-P0-5):
 * - All legacy RAM→PostgreSQL bulk snapshot upsert paths have been retired and deleted.
 * - All domain mutations execute exclusively through canonical domain repositories.
 * - `toDeterministicUuid` has been extracted to `packages/db/src/deterministic-uuid.ts`.
 * - This module retains read-only PostgreSQL 17.11 projection, connection verification,
 *   and mutation journal query helpers.
 */

import {
  getSharedPostgresPoolDriver,
  type PostgresPoolSqlDriver,
} from './pg-pool-driver.js';
import { toDeterministicUuid } from './deterministic-uuid.js';

export { toDeterministicUuid };

export interface RuntimeTenantSnapshotEnvelope {
  readonly tenantId: string;
  readonly vknId: string;
  readonly revision: number;
  readonly lastMutationProcedure: string;
  readonly savedAtIso: string;
  readonly rooms: readonly unknown[];
  readonly reservations: readonly unknown[];
  readonly stays: readonly unknown[];
  readonly folios: readonly unknown[];
  readonly posChecks: readonly unknown[];
  readonly kdsTickets: readonly unknown[];
  readonly hkTasks: readonly unknown[];
  readonly spaAppointments: readonly unknown[];
  readonly devremulkContracts: readonly unknown[];
  readonly outboxEvents: readonly unknown[];
  readonly nightAuditRuns: readonly unknown[];
  readonly checkedInStays?: readonly unknown[] | undefined;
  readonly queueRooms?: readonly unknown[] | undefined;
  readonly postedLineItems?: readonly unknown[] | undefined;
  readonly folioRoutingRules?: readonly unknown[] | undefined;
  readonly depositLedgerEntries?: readonly unknown[] | undefined;
  readonly arInvoices?: readonly unknown[] | undefined;
  readonly ratePlans?: readonly unknown[] | undefined;
  readonly b2bContracts?: readonly unknown[] | undefined;
  readonly crsAllotmentBlocks?: readonly unknown[] | undefined;
  readonly banquetBeoOrders?: readonly unknown[] | undefined;
  readonly conciergeValetLogs?: readonly unknown[] | undefined;
  readonly cmmsWorkOrders?: readonly unknown[] | undefined;
  readonly preventiveMaintenanceLogs?: readonly unknown[] | undefined;
  readonly spaBookings?: readonly unknown[] | undefined;
  readonly familyBathSuites?: readonly unknown[] | undefined;
  readonly ftrDossiers?: readonly unknown[] | undefined;
  readonly recreationKidsClubLogs?: readonly unknown[] | undefined;
  readonly wmsStockLots?: readonly unknown[] | undefined;
  readonly procurementPurchaseOrders?: readonly unknown[] | undefined;
  readonly senetNotes?: readonly unknown[] | undefined;
  readonly aidatAssessments?: readonly unknown[] | undefined;
  readonly generalAssemblyBallots?: readonly unknown[] | undefined;
  readonly hrShiftsAndPdks?: readonly unknown[] | undefined;
  readonly nightAuditDiscrepancies?: readonly unknown[] | undefined;
  readonly nightAuditDueIns?: readonly unknown[] | undefined;
  readonly nightAuditDueOuts?: readonly unknown[] | undefined;
  readonly nightAuditRateVariances?: readonly unknown[] | undefined;
  readonly securityMusterRolls?: readonly unknown[] | undefined;
  readonly businessDate?: string | undefined;
  readonly auditCompletedCount?: number | undefined;
  readonly lastNightAuditClosure?: Record<string, unknown> | null | undefined;
  readonly totalArBalanceTry?: string | undefined;
  readonly wristbands?: readonly unknown[] | undefined;
  readonly carkTours?: readonly unknown[] | undefined;
  readonly rentalPoolOffsets?: readonly unknown[] | undefined;
  readonly makerCheckerProposals?: readonly unknown[] | undefined;
  readonly sweeps?: readonly unknown[] | undefined;
}

export interface RuntimeMutationJournalEntry {
  readonly journalId: string;
  readonly tenantId: string;
  readonly vknId: string;
  readonly revision: number;
  readonly procedurePath: string;
  readonly payloadSummaryJson: string;
  readonly recordedAtIso: string;
}

export interface LivePostgresConnectionConfig {
  readonly host?: string | undefined;
  readonly port?: string | undefined;
  readonly database?: string | undefined;
}

export interface LivePostgresConnectionStatus {
  readonly connected: boolean;
  readonly pgVersion: string;
  readonly database: string;
  readonly tableCount: number;
}

export interface RelationalTableCountsResult {
  readonly units: number;
  readonly reservations: number;
  readonly stays: number;
  readonly folios: number;
  readonly posChecks: number;
  readonly kdsTickets: number;
  readonly hkTasks: number;
  readonly spaAppointments: number;
  readonly devremulkContracts: number;
  readonly outboxEvents: number;
}

function sanitizeSqlIdentifierValue(raw: string, fieldName: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error(`Invalid empty ${fieldName} in LivePostgresWriteThroughAdapter`);
  }
  if (
    trimmed.includes("'") ||
    trimmed.includes('"') ||
    trimmed.includes(';') ||
    trimmed.includes('--') ||
    trimmed.includes('/*') ||
    trimmed.includes('*/') ||
    trimmed.includes('\0')
  ) {
    throw new Error(`Prohibited SQL token in ${fieldName}`);
  }
  return trimmed;
}

export class LivePostgresWriteThroughAdapter {
  private readonly host: string;
  private readonly port: string;
  private readonly database: string;
  private readonly poolDriver: PostgresPoolSqlDriver;
  private schemaEnsured = false;
  private static globalSchemaEnsured = false;

  constructor(config?: LivePostgresConnectionConfig, driver?: PostgresPoolSqlDriver) {
    this.host = config?.host ?? process.env['PGHOST'] ?? '127.0.0.1';
    this.port = config?.port ?? process.env['PGPORT'] ?? '5432';
    this.database = config?.database ?? process.env['PGDATABASE'] ?? 'panoptesh_test';
    this.poolDriver =
      driver ??
      getSharedPostgresPoolDriver({
        host: this.host,
        port: Number(this.port),
        database: this.database,
      });
  }

  public async verifyLivePostgresConnectionAsync(): Promise<LivePostgresConnectionStatus> {
    const res = await this.poolDriver.query<{
      pg_version: string;
      db_name: string;
      table_count: string;
    }>(
      `SELECT
         version() AS pg_version,
         current_database() AS db_name,
         (SELECT count(*)::text FROM pg_tables WHERE schemaname = 'public') AS table_count`,
    );
    const row = res.rows[0];
    if (!row) {
      throw new Error('Failed to verify PostgreSQL connection');
    }
    return {
      connected: true,
      pgVersion: row.pg_version,
      database: row.db_name,
      tableCount: parseInt(row.table_count, 10) || 0,
    };
  }

  /**
   * Ensures the lightweight `panoptesh_runtime.mutation_journal` audit table exists
   * with strict RLS and REVOKE ALL FROM PUBLIC / ai_copilot_ro.
   * Never creates JSONB state snapshots or shadow tables.
   */
  public async ensureRuntimeWriteThroughSchemaAsync(): Promise<void> {
    if (this.schemaEnsured || LivePostgresWriteThroughAdapter.globalSchemaEnsured) {
      this.schemaEnsured = true;
      return;
    }

    await this.poolDriver.query(`
      CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;
      REVOKE ALL ON SCHEMA panoptesh_runtime FROM PUBLIC;
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_copilot_ro') THEN
          REVOKE ALL ON SCHEMA panoptesh_runtime FROM ai_copilot_ro;
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.mutation_journal (
        journal_id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        vkn_id TEXT NOT NULL,
        revision INTEGER NOT NULL,
        procedure_path TEXT NOT NULL,
        payload_summary_json JSONB NOT NULL,
        recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_mutation_journal_tenant_rev
        ON panoptesh_runtime.mutation_journal (tenant_id, revision DESC);

      ALTER TABLE panoptesh_runtime.mutation_journal ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.mutation_journal FORCE ROW LEVEL SECURITY;

      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
          GRANT USAGE ON SCHEMA panoptesh_runtime TO app_user;
          GRANT SELECT, INSERT ON panoptesh_runtime.mutation_journal TO app_user;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname = 'panoptesh_runtime'
            AND tablename = 'mutation_journal'
            AND policyname = 'rls_mutation_journal_tenant'
        ) THEN
          CREATE POLICY rls_mutation_journal_tenant ON panoptesh_runtime.mutation_journal
            USING (tenant_id = current_setting('app.current_tenant_id', true))
            WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));
        END IF;
      END $$;
    `);

    this.schemaEnsured = true;
    LivePostgresWriteThroughAdapter.globalSchemaEnsured = true;
  }

  public async queryRelationalTableCountsFromPostgresAsync(
    tenantId: string,
  ): Promise<RelationalTableCountsResult> {
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');
    const tenantUuid = toDeterministicUuid('tenant', safeTenantId);

    return this.poolDriver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<Record<string, string>>(
        `SELECT
           (SELECT count(*)::text FROM public.physical_unit WHERE tenant_id = $1::uuid) AS units,
           (SELECT count(*)::text FROM public.reservation_master WHERE tenant_id = $1::uuid) AS reservations,
           (SELECT count(*)::text FROM public.reservation_stay_occupant WHERE tenant_id = $1::uuid) AS stays,
           (SELECT count(*)::text FROM public.folio_window WHERE tenant_id = $1::uuid) AS folios,
           (SELECT count(*)::text FROM public.pos_check_header WHERE tenant_id = $1::uuid) AS pos_checks,
           (SELECT count(*)::text FROM public.pos_kds_ticket_state WHERE tenant_id = $1::uuid) AS kds_tickets,
           (SELECT count(*)::text FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid) AS hk_tasks,
           (SELECT count(*)::text FROM public.spa_appointment_booking WHERE tenant_id = $1::uuid) AS spa_appointments,
           (SELECT count(*)::text FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid) AS devremulk_contracts,
           (SELECT count(*)::text FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid) AS outbox_events`,
        [tenantUuid],
      );
      const r = res.rows[0] ?? {};
      return {
        units: parseInt(r['units'] ?? '0', 10) || 0,
        reservations: parseInt(r['reservations'] ?? '0', 10) || 0,
        stays: parseInt(r['stays'] ?? '0', 10) || 0,
        folios: parseInt(r['folios'] ?? '0', 10) || 0,
        posChecks: parseInt(r['pos_checks'] ?? '0', 10) || 0,
        kdsTickets: parseInt(r['kds_tickets'] ?? '0', 10) || 0,
        hkTasks: parseInt(r['hk_tasks'] ?? '0', 10) || 0,
        spaAppointments: parseInt(r['spa_appointments'] ?? '0', 10) || 0,
        devremulkContracts: parseInt(r['devremulk_contracts'] ?? '0', 10) || 0,
        outboxEvents: parseInt(r['outbox_events'] ?? '0', 10) || 0,
      };
    });
  }

  /**
   * Hydrates `RuntimeTenantSnapshotEnvelope` 100% read-only from canonical normalized `public.*` tables.
   */
  public async loadTenantSnapshotFromPostgresAsync(
    tenantId: string,
  ): Promise<RuntimeTenantSnapshotEnvelope | null> {
    await this.ensureRuntimeWriteThroughSchemaAsync();
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');
    const tenantUuid = toDeterministicUuid('tenant', safeTenantId);

    const campusAndRows = await this.poolDriver.withTenantTransaction(tenantUuid, async (client) => {
      const campusRes = await client.query<{ current_business_date: string }>(
        `SELECT current_business_date::text FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid LIMIT 1`,
        [tenantUuid],
      );
      if (campusRes.rows.length === 0) {
        return null;
      }
      const businessDate = campusRes.rows[0]?.current_business_date ?? new Date().toISOString().slice(0, 10);

      const vknRes = await client.query<{ vkn_id: string }>(
        `SELECT vkn_id::text
           FROM public.legal_entity_vkn
          WHERE tenant_id = $1::uuid
          ORDER BY (entity_role = 'HOTEL_OPERATOR') DESC, created_at ASC
          LIMIT 1`,
        [tenantUuid],
      );
      const primaryVknId = vknRes.rows[0]?.vkn_id ?? '';

      const unitsRes = await client.query<Record<string, unknown>>(
        `SELECT unit_id AS "unitId", unit_number AS "unitNumber", floor_number AS "floorNumber",
                fo_occupancy_status AS "foOccupancyStatus", hk_condition_status AS "hkConditionStatus",
                kale_lock_is_online AS "kaleLockIsOnline"
         FROM public.physical_unit WHERE tenant_id = $1::uuid ORDER BY unit_number ASC`,
        [tenantUuid],
      );
      const resRes = await client.query<Record<string, unknown>>(
        `SELECT reservation_id AS "reservationId", pnr_code AS "pnrCode",
                assigned_unit_id AS "assignedUnitId", arrival_date::text AS "arrivalDate",
                departure_date::text AS "departureDate", reservation_status AS "reservationStatus",
                reservation_status AS "status"
         FROM public.reservation_master WHERE tenant_id = $1::uuid ORDER BY arrival_date DESC`,
        [tenantUuid],
      );
      const staysRes = await client.query<Record<string, unknown>>(
        `SELECT stay_id AS "stayId", unit_id AS "unitId", reservation_id AS "reservationId",
                arrival_date::text AS "arrivalDate", departure_date::text AS "departureDate",
                occupant_status AS "occupantStatus"
         FROM public.reservation_stay_occupant WHERE tenant_id = $1::uuid ORDER BY arrival_date DESC`,
        [tenantUuid],
      );
      const foliosRes = await client.query<Record<string, unknown>>(
        `SELECT folio_window_id AS "folioWindowId", folio_window_id AS "folioId",
                reservation_id AS "reservationId",
                window_number AS "windowNumber", seller_vkn_id AS "sellerVknId",
                window_status AS "windowStatus"
         FROM public.folio_window WHERE tenant_id = $1::uuid ORDER BY window_number ASC`,
        [tenantUuid],
      );
      const posChecksRes = await client.query<Record<string, unknown>>(
        `SELECT pos_check_id AS "checkId", profit_center_id AS "profitCenterId",
                seller_vkn_id AS "sellerVknId", business_date::text AS "businessDate",
                guest_cover_count AS "guestCoverCount", settlement_tender AS "settlementTender",
                e_adisyon_ettn_uuid AS "eAdisyonEttnUuid"
         FROM public.pos_check_header WHERE tenant_id = $1::uuid ORDER BY opened_at DESC`,
        [tenantUuid],
      );
      const kdsTicketsRes = await client.query<Record<string, unknown>>(
        `SELECT check_line_id AS "ticketId", kds_station_code AS "kdsStationCode",
                kds_status AS "courseState", fired_at::text AS "firedAt"
         FROM public.pos_kds_ticket_state WHERE tenant_id = $1::uuid ORDER BY fired_at DESC NULLS LAST`,
        [tenantUuid],
      );
      const hkRes = await client.query<Record<string, unknown>>(
        `SELECT hk_task_id AS "hkTaskId", unit_id AS "unitId", business_date::text AS "businessDate",
                task_type AS "taskType", effort_credits::text AS "effortCredits",
                task_status AS "taskStatus"
         FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid ORDER BY queued_at DESC`,
        [tenantUuid],
      );
      const spaRes = await client.query<Record<string, unknown>>(
        `SELECT spa_booking_id AS "bookingId", therapist_user_id AS "therapistUserId",
                guest_profile_id AS "guestProfileId", cabin_id AS "cabinId",
                appointment_start_ts::text AS "startAt", appointment_end_ts::text AS "endAt",
                booking_status AS "status"
         FROM public.spa_appointment_booking WHERE tenant_id = $1::uuid ORDER BY appointment_start_ts DESC`,
        [tenantUuid],
      );
      const tsRes = await client.query<Record<string, unknown>>(
        `SELECT ts_contract_id AS "contractId", contract_no AS "contractNo",
                unit_id AS "unitId", buyer_profile_id AS "buyerProfileId",
                total_contract_price::text AS "totalContractPrice",
                contract_status AS "status"
         FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid ORDER BY signed_at DESC`,
        [tenantUuid],
      );
      const outboxRes = await client.query<Record<string, unknown>>(
        `SELECT outbox_id AS "outboxId", outbox_id AS "eventId",
                target_system AS "targetSystem", target_system AS "channel",
                idempotency_key AS "idempotencyKey", delivery_status AS "deliveryStatus",
                delivery_status AS "status",
                retry_count AS "retryCount", payload_jsonb AS "payload",
                created_at::text AS "createdAt"
         FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid ORDER BY created_at DESC`,
        [tenantUuid],
      );
      const auditRes = await client.query<Record<string, unknown>>(
        `SELECT audit_run_id AS "auditRunId", business_date_closed::text AS "businessDateClosed",
                guest_ledger_balance::text AS "guestLedgerBalance",
                city_ledger_balance::text AS "cityLedgerBalance",
                deposit_ledger_balance::text AS "depositLedgerBalance",
                logo_mahsup_pushed AS "logoMahsupPushed"
         FROM public.night_audit_run_log WHERE tenant_id = $1::uuid ORDER BY business_date_closed DESC`,
        [tenantUuid],
      );

      return {
        businessDate,
        primaryVknId,
        rooms: unitsRes.rows,
        reservations: resRes.rows,
        stays: staysRes.rows,
        folios: foliosRes.rows,
        posChecks: posChecksRes.rows,
        kdsTickets: kdsTicketsRes.rows,
        hkTasks: hkRes.rows,
        spaAppointments: spaRes.rows,
        devremulkContracts: tsRes.rows,
        outboxEvents: outboxRes.rows,
        nightAuditRuns: auditRes.rows,
      };
    });

    if (!campusAndRows) {
      return null;
    }

    const latestJournal = await this.queryRuntimeJournalFromPostgresAsync(safeTenantId, 1);
    const rev = latestJournal[0]?.revision ?? 1;
    const vknId = latestJournal[0]?.vknId ?? campusAndRows.primaryVknId;
    const lastProc = latestJournal[0]?.procedurePath ?? 'canonical.load';

    return {
      tenantId: safeTenantId,
      vknId,
      revision: rev,
      lastMutationProcedure: lastProc,
      savedAtIso: new Date().toISOString(),
      businessDate: campusAndRows.businessDate,
      rooms: campusAndRows.rooms,
      reservations: campusAndRows.reservations,
      stays: campusAndRows.stays,
      folios: campusAndRows.folios,
      posChecks: campusAndRows.posChecks,
      kdsTickets: campusAndRows.kdsTickets,
      hkTasks: campusAndRows.hkTasks,
      spaAppointments: campusAndRows.spaAppointments,
      devremulkContracts: campusAndRows.devremulkContracts,
      outboxEvents: campusAndRows.outboxEvents,
      nightAuditRuns: campusAndRows.nightAuditRuns,
    };
  }

  public async updateRelationalReservationGuestAsync(
    tenantId: string,
    reservationId: string,
    _guestName: string,
    status?: string,
  ): Promise<number> {
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');
    const tenantUuid = toDeterministicUuid('tenant', safeTenantId);
    const resUuid = toDeterministicUuid('reservation', `${safeTenantId}:${reservationId}`);

    return this.poolDriver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query(
        `UPDATE public.reservation_master
         SET reservation_status = COALESCE($3, reservation_status)
         WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantUuid, resUuid, status ?? null],
      );
      return res.rowCount ?? 0;
    });
  }

  public async queryRelationalReservationsInPostgresAsync(
    tenantId: string,
    filter?: {
      unitId?: string;
      status?: string;
      startDate?: string;
      endDate?: string;
    },
  ): Promise<Array<Record<string, unknown>>> {
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');
    const tenantUuid = toDeterministicUuid('tenant', safeTenantId);
    const params: unknown[] = [tenantUuid];
    const conditions: string[] = ['tenant_id = $1::uuid'];

    if (filter?.status) {
      params.push(sanitizeSqlIdentifierValue(filter.status, 'filter.status'));
      conditions.push(`reservation_status = $${params.length}`);
    }
    if (filter?.startDate) {
      params.push(sanitizeSqlIdentifierValue(filter.startDate, 'filter.startDate'));
      conditions.push(`arrival_date >= $${params.length}::date`);
    }
    if (filter?.endDate) {
      params.push(sanitizeSqlIdentifierValue(filter.endDate, 'filter.endDate'));
      conditions.push(`departure_date <= $${params.length}::date`);
    }

    return this.poolDriver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<Record<string, unknown>>(
        `SELECT reservation_id AS "reservationId", pnr_code AS "pnrCode",
                assigned_unit_id AS "unitId", reservation_status AS "status",
                arrival_date::text AS "arrivalDate", departure_date::text AS "departureDate"
         FROM public.reservation_master
         WHERE ${conditions.join(' AND ')}
         ORDER BY arrival_date ASC`,
        params,
      );
      return res.rows;
    });
  }

  public async queryRuntimeJournalFromPostgresAsync(
    tenantId: string,
    limit = 25,
  ): Promise<RuntimeMutationJournalEntry[]> {
    await this.ensureRuntimeWriteThroughSchemaAsync();
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');
    const safeLimit = parseInt(String(limit), 10) > 0 ? parseInt(String(limit), 10) : 25;

    return this.poolDriver.withTenantTransaction(safeTenantId, async (client) => {
      const res = await client.query<RuntimeMutationJournalEntry>(
        `SELECT
           journal_id AS "journalId",
           tenant_id AS "tenantId",
           vkn_id AS "vknId",
           revision,
           procedure_path AS "procedurePath",
           payload_summary_json::text AS "payloadSummaryJson",
           to_char(recorded_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "recordedAtIso"
         FROM panoptesh_runtime.mutation_journal
         WHERE tenant_id = $1
         ORDER BY revision DESC
         LIMIT $2`,
        [safeTenantId, safeLimit],
      );
      return res.rows;
    });
  }
}
