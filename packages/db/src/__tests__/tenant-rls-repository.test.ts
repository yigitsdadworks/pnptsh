import { describe, it, expect, beforeEach } from 'vitest';
import {
  TenantRlsTransactionContext,
  InMemorySqlBackedDatabaseClient,
  PanopteshOperationalRepository,
  withTenantRlsTransaction,
  validateAppUserStatement,
  AppendOnlyLedgerMutationForbiddenError,
  GistExclusionConflictError,
  APPEND_ONLY_TABLES,
} from '../index.js';

describe('Wave 17A: Phase 1 Database Persistence & Tenant RLS Transaction Layer', () => {
  let client: InMemorySqlBackedDatabaseClient;
  let repo: PanopteshOperationalRepository;

  const tenantAContext: TenantRlsTransactionContext = {
    tenantId: '018f3a5b-0001-7000-8000-000000000001',
    actorId: '018f3a5b-0001-7000-8000-000000000010',
    roleCode: 'GENERAL_MANAGER',
    allowedVknIds: ['018f3a5b-0001-7000-8000-000000000100'],
  };

  const tenantBContext: TenantRlsTransactionContext = {
    tenantId: '018f3a5b-0002-7000-8000-000000000002',
    actorId: '018f3a5b-0002-7000-8000-000000000020',
    roleCode: 'NIGHT_AUDITOR',
    allowedVknIds: ['018f3a5b-0002-7000-8000-000000000200'],
  };

  beforeEach(() => {
    client = new InMemorySqlBackedDatabaseClient();
    repo = new PanopteshOperationalRepository(client);
  });

  // ==========================================================================
  // 1. withTenantRlsTransaction & Session GUCs
  // ==========================================================================
  describe('withTenantRlsTransaction Session & Lifecycle', () => {
    it('rejects missing or empty tenantId', async () => {
      const invalidCtx: TenantRlsTransactionContext = {
        tenantId: '',
        actorId: 'actor-1',
        roleCode: 'CLERK',
        allowedVknIds: ['vkn-1'],
      };

      await expect(
        withTenantRlsTransaction(client, invalidCtx, async () => 'ok')
      ).rejects.toThrow('TenantRlsTransactionContext requires a non-empty tenantId');
    });

    it('rejects missing or empty actorId', async () => {
      const invalidCtx: TenantRlsTransactionContext = {
        tenantId: '018f3a5b-0001-7000-8000-000000000001',
        actorId: '   ',
        roleCode: 'CLERK',
        allowedVknIds: ['vkn-1'],
      };

      await expect(
        withTenantRlsTransaction(client, invalidCtx, async () => 'ok')
      ).rejects.toThrow('TenantRlsTransactionContext requires a non-empty actorId');
    });

    it('executes BEGIN, SET LOCAL ROLE app_user, GUCs, and commits cleanly', async () => {
      const result = await withTenantRlsTransaction(client, tenantAContext, async (scopedClient) => {
        expect(client.currentRole).toBe('app_user');
        expect(client.currentTenantId).toBe(tenantAContext.tenantId);
        expect(client.currentActorId).toBe(tenantAContext.actorId);
        expect(client.allowedVknIds).toEqual([...tenantAContext.allowedVknIds]);

        const opRepo = new PanopteshOperationalRepository(scopedClient);
        return opRepo.recordNightAuditRun(tenantAContext, {
          auditRunId: 'AUDIT-2026-11-12',
          businessDate: '2026-11-12',
          sellerVknId: '018f3a5b-0001-7000-8000-000000000100',
          trialBalanceDiffKurus: '0',
          status: 'BALANCED',
        });
      });

      expect(result.auditRunId).toBe('AUDIT-2026-11-12');
      expect(result.status).toBe('BALANCED');

      const sqlList = client.executedQueries.map((q) => q.sql);
      expect(sqlList).toContain('BEGIN TRANSACTION ISOLATION LEVEL READ COMMITTED;');
      expect(sqlList).toContain('SET LOCAL ROLE app_user;');
      expect(sqlList).toContain(`SET LOCAL app.current_tenant_id = '${tenantAContext.tenantId}';`);
      expect(sqlList).toContain(`SET LOCAL app.current_actor_id = '${tenantAContext.actorId}';`);
      expect(sqlList).toContain(`SET LOCAL app.allowed_vkn_ids = '${tenantAContext.allowedVknIds.join(',')}';`);
      expect(sqlList).toContain('COMMIT;');
    });

    it('executes ROLLBACK when callback throws an error and rethrows the original error', async () => {
      const targetError = new Error('Database transaction abort test');

      await expect(
        withTenantRlsTransaction(client, tenantAContext, async () => {
          throw targetError;
        })
      ).rejects.toThrow('Database transaction abort test');

      const sqlList = client.executedQueries.map((q) => q.sql);
      expect(sqlList).toContain('BEGIN TRANSACTION ISOLATION LEVEL READ COMMITTED;');
      expect(sqlList).toContain('ROLLBACK;');
      expect(sqlList).not.toContain('COMMIT;');
    });
  });

  // ==========================================================================
  // 2. Append-Only Immutability Guard
  // ==========================================================================
  describe('Append-Only Immutability Guard', () => {
    it('contains all canonical append-only ledger tables', () => {
      expect(APPEND_ONLY_TABLES.has('folio_ledger_entry')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('vuk_journal_entry_line')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('usali_departmental_voucher')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('wms_stock_ledger_entry')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('kbs_transmission_log')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('system_audit_merkle_log')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('pos_fiscal_receipt_log')).toBe(true);
    });

    it('blocks UPDATE and DELETE on append-only tables via validateAppUserStatement', () => {
      const forbiddenStatements = [
        'UPDATE folio_ledger_entry SET trx_code = "ROOM_REV" WHERE entry_id = "1"',
        'UPDATE "public"."vuk_journal_entry_line" SET net_amount = 100',
        'UPDATE wms_stock_ledger_entry SET quantity_delta = "0"',
        'UPDATE usali_departmental_voucher SET voucher_status = "VOID"',
        'UPDATE system_audit_merkle_log SET leaf_hash = "tampered"',
        'DELETE FROM folio_ledger_entry WHERE entry_id = "1"',
        'DELETE FROM "vuk_journal_entry_line" WHERE line_id = "2"',
        'DELETE FROM wms_stock_ledger_entry',
        'DELETE FROM kbs_transmission_log WHERE id = "99"',
        'DELETE FROM pos_fiscal_receipt_log WHERE receipt_no = "1001"',
        'TRUNCATE TABLE folio_ledger_entry',
      ];

      for (const stmt of forbiddenStatements) {
        expect(
          () => validateAppUserStatement(stmt),
          `Expected validateAppUserStatement to reject: ${stmt}`
        ).toThrow(AppendOnlyLedgerMutationForbiddenError);
      }
    });

    it('allows INSERT and SELECT on append-only tables', () => {
      expect(() => {
        validateAppUserStatement(
          `INSERT INTO folio_ledger_entry (tenant_id, entry_id) VALUES ('t1', 'e1');`
        );
      }).not.toThrow();

      expect(() => {
        validateAppUserStatement(`SELECT * FROM folio_ledger_entry WHERE folio_window_id = 'w1';`);
      }).not.toThrow();
    });

    it('allows UPDATE on mutable non-ledger tables', () => {
      expect(() => {
        validateAppUserStatement(
          `UPDATE reservation_master SET status = 'CHECKED_IN' WHERE reservation_id = 'r1';`
        );
      }).not.toThrow();

      expect(() => {
        validateAppUserStatement(
          `UPDATE pos_kds_ticket_state SET kds_status = 'SERVED' WHERE ticket_id = 'tk1';`
        );
      }).not.toThrow();
    });

    it('blocks UPDATE on append-only table through scopedClient in withTenantRlsTransaction', async () => {
      await withTenantRlsTransaction(client, tenantAContext, async (scopedClient) => {
        await expect(
          scopedClient.query(`UPDATE folio_ledger_entry SET trx_code = 'MUTATED' WHERE entry_id = 'e1';`)
        ).rejects.toThrow(AppendOnlyLedgerMutationForbiddenError);
      });
    });
  });

  // ==========================================================================
  // 3. Cross-Tenant RLS Isolation
  // ==========================================================================
  describe('Cross-Tenant RLS Isolation', () => {
    it('ensures Tenant A rows are completely invisible to Tenant B', async () => {
      // 1. Tenant A persists records
      await withTenantRlsTransaction(client, tenantAContext, async (scopedClient) => {
        const opRepo = new PanopteshOperationalRepository(scopedClient);
        await opRepo.upsertReservationAndLockInventory(tenantAContext, {
          reservationId: 'RES-A-100',
          physicalUnitId: 'UNIT-101',
          stayDates: ['2026-12-01', '2026-12-02'],
          guestProfileId: 'GUEST-A-1',
          sellerVknId: '018f3a5b-0001-7000-8000-000000000100',
          status: 'CONFIRMED',
          netRateTry: '2500.00',
        });

        await opRepo.appendFolioLedgerEntry(tenantAContext, {
          entryId: 'ENTRY-A-1',
          folioWindowId: 'WIN-A-1',
          reservationId: 'RES-A-100',
          sellerVknId: '018f3a5b-0001-7000-8000-000000000100',
          businessDate: '2026-12-01',
          entryDirection: 'D',
          trxCode: 'ROOM_CHARGE',
          netAmountTry: '2500.00',
          kdvAmountTry: '250.00',
          kvAmountTry: '50.00',
          grossAmountTry: '2800.00',
        });
      });

      // 2. Tenant B accesses database
      await withTenantRlsTransaction(client, tenantBContext, async (scopedClient) => {
        const opRepo = new PanopteshOperationalRepository(scopedClient);

        // Inventory locks for Tenant B should be empty
        const locks = await opRepo.listUnitInventoryLocks(tenantBContext);
        expect(locks).toHaveLength(0);

        // Folio entries for Tenant B should be empty
        const entries = await opRepo.listFolioLedgerEntries(tenantBContext, 'WIN-A-1');
        expect(entries).toHaveLength(0);

        // Direct SELECT queries by Tenant B should filter out Tenant A rows
        const reservations = await scopedClient.query('SELECT * FROM reservation_master;');
        expect(reservations.rows).toHaveLength(0);
      });
    });

    it('rejects cross-tenant INSERT if row tenant_id does not match active session tenant', async () => {
      await withTenantRlsTransaction(client, tenantBContext, async (scopedClient) => {
        await expect(
          scopedClient.query(
            `INSERT INTO reservation_master (tenant_id, reservation_id, status) VALUES ($1, $2, $3);`,
            [tenantAContext.tenantId, 'RES-FORGERY', 'CONFIRMED']
          )
        ).rejects.toThrow(/Row-level security violation/i);
      });
    });
  });

  // ==========================================================================
  // 4. GiST Exclusion Conflict Detection
  // ==========================================================================
  describe('GiST Exclusion Overlap Checks', () => {
    describe('unit_inventory_day_lock (tenant_id, physical_unit_id, stay_date)', () => {
      it('prevents double-booking same physical unit on same stay date within tenant', async () => {
        await repo.upsertReservationAndLockInventory(tenantAContext, {
          reservationId: 'RES-101',
          physicalUnitId: 'SUITE-301',
          stayDates: ['2026-12-15', '2026-12-16'],
          guestProfileId: 'GUEST-1',
          sellerVknId: tenantAContext.allowedVknIds[0]!,
          status: 'CONFIRMED',
          netRateTry: '4500.00',
        });

        // Double booking on 2026-12-16 must fail with GistExclusionConflictError
        await expect(
          repo.upsertReservationAndLockInventory(tenantAContext, {
            reservationId: 'RES-102',
            physicalUnitId: 'SUITE-301',
            stayDates: ['2026-12-16', '2026-12-17'],
            guestProfileId: 'GUEST-2',
            sellerVknId: tenantAContext.allowedVknIds[0]!,
            status: 'CONFIRMED',
            netRateTry: '4800.00',
          })
        ).rejects.toThrow(GistExclusionConflictError);
      });

      it('allows booking different physical units on the same stay date', async () => {
        await repo.upsertReservationAndLockInventory(tenantAContext, {
          reservationId: 'RES-A',
          physicalUnitId: 'ROOM-101',
          stayDates: ['2026-12-20'],
          guestProfileId: 'G-A',
          sellerVknId: tenantAContext.allowedVknIds[0]!,
          status: 'CONFIRMED',
          netRateTry: '2000.00',
        });

        const resB = await repo.upsertReservationAndLockInventory(tenantAContext, {
          reservationId: 'RES-B',
          physicalUnitId: 'ROOM-102',
          stayDates: ['2026-12-20'],
          guestProfileId: 'G-B',
          sellerVknId: tenantAContext.allowedVknIds[0]!,
          status: 'CONFIRMED',
          netRateTry: '2000.00',
        });

        expect(resB.lockedDatesCount).toBe(1);
      });
    });

    describe('spa_appointment_slot (5D Resource Collision)', () => {
      const baseSlot = {
        appointmentId: 'APPT-001',
        roomId: 'CABIN-TERMAL-1',
        therapistId: 'STAFF-THERAPIST-ALI',
        equipmentId: 'ASSET-HYDRO-MASSAGE-1',
        familyBathUnitId: 'BATH-SUITE-1',
        startAtIso: '2026-11-20T10:00:00Z',
        endAtIso: '2026-11-20T11:00:00Z',
        guestId: 'GUEST-SPA-1',
      };

      beforeEach(async () => {
        await repo.bookSpaAppointmentSlot(tenantAContext, baseSlot);
      });

      it('rejects overlapping appointment with the same therapist', async () => {
        await expect(
          repo.bookSpaAppointmentSlot(tenantAContext, {
            appointmentId: 'APPT-002',
            roomId: 'CABIN-TERMAL-2', // Different room
            therapistId: 'STAFF-THERAPIST-ALI', // Same therapist
            startAtIso: '2026-11-20T10:30:00Z', // Overlaps [10:00, 11:00)
            endAtIso: '2026-11-20T11:30:00Z',
            guestId: 'GUEST-SPA-2',
          })
        ).rejects.toThrow(GistExclusionConflictError);
      });

      it('rejects overlapping appointment in the same cabin / room', async () => {
        await expect(
          repo.bookSpaAppointmentSlot(tenantAContext, {
            appointmentId: 'APPT-003',
            roomId: 'CABIN-TERMAL-1', // Same room
            therapistId: 'STAFF-THERAPIST-VELI', // Different therapist
            startAtIso: '2026-11-20T10:15:00Z',
            endAtIso: '2026-11-20T10:45:00Z',
            guestId: 'GUEST-SPA-3',
          })
        ).rejects.toThrow(GistExclusionConflictError);
      });

      it('rejects overlapping appointment using the same specialized equipment', async () => {
        await expect(
          repo.bookSpaAppointmentSlot(tenantAContext, {
            appointmentId: 'APPT-004',
            roomId: 'CABIN-TERMAL-3',
            therapistId: 'STAFF-THERAPIST-AYSE',
            equipmentId: 'ASSET-HYDRO-MASSAGE-1', // Same equipment
            startAtIso: '2026-11-20T10:00:00Z',
            endAtIso: '2026-11-20T11:00:00Z',
            guestId: 'GUEST-SPA-4',
          })
        ).rejects.toThrow(GistExclusionConflictError);
      });

      it('rejects overlapping appointment reserving the same family bath suite', async () => {
        await expect(
          repo.bookSpaAppointmentSlot(tenantAContext, {
            appointmentId: 'APPT-005',
            roomId: 'CABIN-TERMAL-4',
            therapistId: 'STAFF-THERAPIST-FATMA',
            familyBathUnitId: 'BATH-SUITE-1', // Same family bath
            startAtIso: '2026-11-20T10:30:00Z',
            endAtIso: '2026-11-20T11:30:00Z',
            guestId: 'GUEST-SPA-5',
          })
        ).rejects.toThrow(GistExclusionConflictError);
      });

      it('permits adjacent non-overlapping appointment for same therapist and room', async () => {
        // [11:00, 12:00) is adjacent to [10:00, 11:00) and does not overlap
        const adjacent = await repo.bookSpaAppointmentSlot(tenantAContext, {
          appointmentId: 'APPT-006',
          roomId: 'CABIN-TERMAL-1',
          therapistId: 'STAFF-THERAPIST-ALI',
          startAtIso: '2026-11-20T11:00:00Z',
          endAtIso: '2026-11-20T12:00:00Z',
          guestId: 'GUEST-SPA-6',
        });

        expect(adjacent.appointmentId).toBe('APPT-006');
      });
    });
  });

  // ==========================================================================
  // 5. All 5 Operational Domains & Saga Transitions
  // ==========================================================================
  describe('All 5 Operational Domains & Saga State Machine', () => {
    it('Domain 1: persists reservations, unit inventory locks, and stay records', async () => {
      const res = await repo.upsertReservationAndLockInventory(tenantAContext, {
        reservationId: 'RES-DOM1',
        physicalUnitId: 'UNIT-D1',
        stayDates: ['2026-12-05', '2026-12-06', '2026-12-07'],
        guestProfileId: 'GUEST-D1',
        sellerVknId: tenantAContext.allowedVknIds[0]!,
        status: 'CONFIRMED',
        netRateTry: '3200.00',
      });
      expect(res.lockedDatesCount).toBe(3);

      const allLocks = await repo.listUnitInventoryLocks(tenantAContext);
      expect(allLocks).toHaveLength(3);

      const filteredLocks = await repo.listUnitInventoryLocks(tenantAContext, ['2026-12-05']);
      expect(filteredLocks).toHaveLength(1);

      const stay = await repo.createOrUpdateStayRecord(tenantAContext, {
        stayId: 'STAY-D1',
        reservationId: 'RES-DOM1',
        physicalUnitId: 'UNIT-D1',
        occupancyStatus: 'IN_HOUSE',
        kbsStatus: 'TRANSMITTED_ACK',
      });
      expect(stay.status).toBe('IN_HOUSE');
    });

    it('Domain 2: appends folio entries, lists entries, and logs night audit runs', async () => {
      await repo.appendFolioLedgerEntry(tenantAContext, {
        entryId: 'ENT-F1',
        folioWindowId: 'WIN-001',
        reservationId: 'RES-DOM1',
        sellerVknId: tenantAContext.allowedVknIds[0]!,
        businessDate: '2026-12-05',
        entryDirection: 'D',
        trxCode: 'SPA_MASSAGE',
        netAmountTry: '1500.00',
        kdvAmountTry: '150.00',
        kvAmountTry: '30.00',
        grossAmountTry: '1680.00',
      });

      await repo.appendFolioLedgerEntry(tenantAContext, {
        entryId: 'ENT-F2',
        folioWindowId: 'WIN-001',
        reservationId: 'RES-DOM1',
        sellerVknId: tenantAContext.allowedVknIds[0]!,
        businessDate: '2026-12-05',
        entryDirection: 'C',
        trxCode: 'CREDIT_CARD_PAYMENT',
        netAmountTry: '1680.00',
        kdvAmountTry: '0.00',
        kvAmountTry: '0.00',
        grossAmountTry: '1680.00',
      });

      const entries = await repo.listFolioLedgerEntries(tenantAContext, 'WIN-001');
      expect(entries).toHaveLength(2);

      const audit = await repo.recordNightAuditRun(tenantAContext, {
        auditRunId: 'AUDIT-2026-12-05',
        businessDate: '2026-12-05',
        sellerVknId: tenantAContext.allowedVknIds[0]!,
        trialBalanceDiffKurus: '0',
        status: 'SUCCESS',
      });
      expect(audit.status).toBe('SUCCESS');
    });

    it('Domain 3: saves POS check and KDS tickets, and records WMS FEFO stock entries', async () => {
      const pos = await repo.savePosCheckAndKdsTicket(tenantAContext, {
        checkId: 'CHK-POS-1',
        ticketId: 'KDS-TKT-1',
        outletId: 'OUTLET-MAIN-RESTAURANT',
        sellerVknId: tenantAContext.allowedVknIds[0]!,
        tableNumber: 'T-14',
        tenderType: 'ROOM_CHARGE',
        grossAmountTry: '850.00',
        kdsStatus: 'COOKING',
      });
      expect(pos.checkId).toBe('CHK-POS-1');
      expect(pos.ticketId).toBe('KDS-TKT-1');

      const stock = await repo.appendWmsStockLedgerEntry(tenantAContext, {
        ledgerEntryId: 'WMS-MOV-1',
        warehouseId: 'WH-CENTRAL-COLD',
        skuCode: 'SKU-KASAP-KOFTE',
        lotNumber: 'LOT-20261112-01',
        movementType: 'FEFO_PICK',
        quantityDelta: '-15.50',
        unitCostTry: '320.00',
      });
      expect(stock.ledgerEntryId).toBe('WMS-MOV-1');
    });

    it('Domain 4: manages devremülk contracts and generates promissory senet notes', async () => {
      const devremulk = await repo.upsertDevremulkContractAndSenet(tenantAContext, {
        contractId: 'DEV-2026-0042',
        deedUnitId: 'DEED-BLOCK-A-P14',
        periodNo: 14,
        buyerProfileId: 'GUEST-OWNER-7',
        signedAtIso: '2026-11-12T14:30:00Z',
        coolingOffLockedUntilIso: '2026-11-26T23:59:59Z',
        status: 'ACTIVE_COOLING_OFF',
        senetCount: 12,
      });

      expect(devremulk.contractId).toBe('DEV-2026-0042');
      expect(devremulk.senetGenerated).toBe(12);

      const senetTable = client.getTable('promissory_senet_note');
      expect(senetTable.size).toBe(12);
    });

    it('Domain 5: outbox event queue and durable 4-saga state machine transitions', async () => {
      // 1. Transactional Outbox
      const event = await repo.enqueueOutboxEvent(tenantAContext, {
        eventId: 'EVT-OUTBOX-1',
        channel: 'LOGO_REST',
        idempotencyKey: 'IDEMP-LOGO-001',
        payloadJson: JSON.stringify({ invoiceNumber: 'GIB202600000001' }),
        status: 'PENDING',
      });
      expect(event.status).toBe('PENDING');

      const pendingEvents = await repo.listPendingOutboxEvents(tenantAContext, 'LOGO_REST');
      expect(pendingEvents).toHaveLength(1);

      // 2. Durable Saga State Machine: RUNNING -> COMPENSATING -> COMPENSATED_ROLLED_BACK
      const sagaId = 'SAGA-GMP3-001';

      // Step A: RUNNING
      await repo.upsertDurableSagaState(tenantAContext, {
        sagaId,
        sagaType: 'GMP3_FISCAL_SAGA',
        correlationKey: 'CORR-POS-CHECK-99',
        currentStep: 'SEND_TO_INTER_FISCAL_PRINTER',
        status: 'RUNNING',
        statePayloadJson: JSON.stringify({ totalAmountKurus: '50000', currency: 'TRY' }),
      });

      let sagaState = await repo.getDurableSagaState(tenantAContext, sagaId);
      expect(sagaState).not.toBeNull();
      expect(sagaState?.status).toBe('RUNNING');
      expect(sagaState?.current_step).toBe('SEND_TO_INTER_FISCAL_PRINTER');

      // Step B: Transition to COMPENSATING
      await repo.upsertDurableSagaState(tenantAContext, {
        sagaId,
        sagaType: 'GMP3_FISCAL_SAGA',
        correlationKey: 'CORR-POS-CHECK-99',
        currentStep: 'COMPENSATE_VOID_RECEIPT',
        status: 'COMPENSATING',
        statePayloadJson: JSON.stringify({ error: 'Hardware bridge connection timeout' }),
        compensationLog: ['REVERSE_POS_CHECK_CHARGES'],
      });

      sagaState = await repo.getDurableSagaState(tenantAContext, sagaId);
      expect(sagaState?.status).toBe('COMPENSATING');
      expect(sagaState?.compensation_log_json).toContain('REVERSE_POS_CHECK_CHARGES');

      // Step C: Transition to COMPENSATED_ROLLED_BACK
      await repo.upsertDurableSagaState(tenantAContext, {
        sagaId,
        sagaType: 'GMP3_FISCAL_SAGA',
        correlationKey: 'CORR-POS-CHECK-99',
        currentStep: 'COMPLETED_ROLLBACK',
        status: 'COMPENSATED_ROLLED_BACK',
        statePayloadJson: JSON.stringify({ rollbackCompletedAt: '2026-11-12T15:00:00Z' }),
        compensationLog: ['REVERSE_POS_CHECK_CHARGES', 'NOTIFY_FRONT_DESK_FAILURE'],
      });

      sagaState = await repo.getDurableSagaState(tenantAContext, sagaId);
      expect(sagaState?.status).toBe('COMPENSATED_ROLLED_BACK');
      expect(sagaState?.compensation_log_json).toContain('NOTIFY_FRONT_DESK_FAILURE');
    });
  });
});
