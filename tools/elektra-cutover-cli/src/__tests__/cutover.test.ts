import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Money } from '@panoptesh/kernel';
import {
  importElektraMasterCrosswalk,
  filterSlaCorridorRecords,
  runShadowReplayParityDiff,
  OvernightBetaCutoverRunbookExecutor,
  runElektraCutoverCli,
  LegacyElektraRoom,
  LegacyElektraTourOperatorContract,
  LegacyElektraTimeshareLedger,
  LegacyElektraLogoCrosswalk,
  ReplayDailyComparisonItem,
} from '../index.js';

describe('Tools: ElektraWeb Cutover & Alpha Shadow-Replay CLI (EXEC-10)', () => {
  // ===========================================================================
  // 1. Phase A.1: Master Crosswalk Importer & is_reconstructed = true Invariant
  // ===========================================================================
  describe('Phase A.1: Master Crosswalk Importer & is_reconstructed Invariant', () => {
    it('imports rooms, builds Lock-Off DAG edges, preserves cooling-off & senet states, and tags is_reconstructed = true', () => {
      const rooms: LegacyElektraRoom[] = [
        {
          roomId: 'room-parent-204',
          roomNumber: 'RES-B-204-P',
          categoryCode: 'RES_2PLUS1_PARENT',
          buildingBlock: 'BLOCK_B',
          isLockOffChild: false,
          doorLockHardwareAddr: 'B-204',
          currentKeySeqCounter: 3,
        },
        {
          roomId: 'room-child-205',
          roomNumber: 'RES-B-205-C',
          categoryCode: 'RES_1PLUS1_CHILD',
          buildingBlock: 'BLOCK_B',
          isLockOffChild: true,
          parentRoomId: 'room-parent-204',
          connectingDoorAddr: 'B-204-CONN-205',
          doorLockHardwareAddr: 'B-205',
          currentKeySeqCounter: 1,
        },
      ];

      const contracts: LegacyElektraTourOperatorContract[] = [
        {
          contractId: 'contract-ets-001',
          agencyCode: 'ETS_TUR',
          agencyName: 'Etur Turizm A.S.',
          currency: 'TRY',
          marketSegment: 'DOMESTIC_B2B_FIT',
          contractedDailyRate: Money.from('4500.00', 'TRY'),
          earlyBirdDiscountPct: 0.15,
          paymentTermsDays: 14,
          validFrom: '2026-01-01',
          validUntil: '2026-12-31',
        },
      ];

      const timeshares: LegacyElektraTimeshareLedger[] = [
        {
          deedContractId: 'ts-deed-0842',
          ownerFullName: 'Ahmet Yilmaz',
          ownerTcknOrVkn: '12345678902',
          unitNumber: 'RES-B-402',
          annualPeriodNo: 14,
          contractDate: '2026-11-05',
          coolingOffLockedUntil: '2026-11-19T23:59:59Z', // Active 14-day lock
          coolingOffStatus: 'LOCKED',
          senetNotes: [
            {
              senetNumber: 'SNT-2026-0842-01',
              installmentNo: 1,
              dueDate: '2026-12-05',
              nominalAmount: Money.from('18500.00', 'TRY'),
              protestStatus: 'CLEAN',
            },
          ],
        },
      ];

      const logoAccounts: LegacyElektraLogoCrosswalk[] = [
        {
          elektraAccountCode: '120.ETS',
          logoGlCode: '120.02.001',
          logoCariArpCode: '120.02.ETS001',
          accountDescription: 'ETS Tur Cari Hesabi',
        },
      ];

      const now = new Date('2026-11-11T12:00:00Z');
      const crosswalk = importElektraMasterCrosswalk(
        { rooms, contracts, timeshares, logoAccounts },
        now,
      );

      // Verify Lock-Off DAG edge created
      expect(crosswalk.lockOffDagEdges).toHaveLength(1);
      expect(crosswalk.lockOffDagEdges[0]?.parentRoomId).toBe('room-parent-204');
      expect(crosswalk.lockOffDagEdges[0]?.childRoomId).toBe('room-child-205');
      expect(crosswalk.lockOffDagEdges[0]?.connectingDoorAddr).toBe('B-204-CONN-205');

      // Verify cooling-off active and Senet notes preserved
      const ts = crosswalk.timeshares[0]!;
      expect(ts.isCoolingOffActive).toBe(true);
      expect(ts.activeSenetCount).toBe(1);
      expect(ts.totalSenetNominalAmount.format()).toBe('18500.00 TRY');

      // Verify is_reconstructed = true across ALL records
      for (const r of crosswalk.rooms) {
        expect(r.metadata.is_reconstructed).toBe(true);
        expect(r.metadata.legacySourceSystem).toBe('ELEKTRAWEB');
      }
      for (const e of crosswalk.lockOffDagEdges) {
        expect(e.metadata.is_reconstructed).toBe(true);
      }
      for (const c of crosswalk.b2bContracts) {
        expect(c.metadata.is_reconstructed).toBe(true);
      }
      for (const t of crosswalk.timeshares) {
        expect(t.metadata.is_reconstructed).toBe(true);
      }
      for (const l of crosswalk.logoMap) {
        expect(l.metadata.is_reconstructed).toBe(true);
      }
    });

    it('proves that filterSlaCorridorRecords excludes all is_reconstructed records from T-451 SLA corridors', () => {
      const historicalRecords = [
        { id: 'hist-1', durationMinutes: 45, metadata: { is_reconstructed: true } },
        { id: 'hist-2', durationMinutes: 50, metadata: { is_reconstructed: true } },
      ];
      const liveOperationalRecords = [
        { id: 'live-1', durationMinutes: 28, metadata: { is_reconstructed: false } },
        { id: 'live-2', durationMinutes: 32 },
      ];

      const all = [...historicalRecords, ...liveOperationalRecords];
      const filtered = filterSlaCorridorRecords(all);

      expect(filtered).toHaveLength(2);
      expect(filtered.map((r) => r.id)).toEqual(['live-1', 'live-2']);
    });
  });

  // ===========================================================================
  // 2. Phase A.2–A.3: 7-Day Shadow-Replay & Parity Diff Report (0.00 TRY Gate)
  // ===========================================================================
  describe('Phase A.2–A.3: 7-Day Shadow-Replay & Parity Diff Report', () => {
    function createBitExactDay(businessDate: string): ReplayDailyComparisonItem {
      return {
        businessDate,
        legacyRoomRevenue: Money.from('300000.00', 'TRY'),
        panopteshRoomRevenue: Money.from('300000.00', 'TRY'),
        legacyChildPricing: Money.from('25000.00', 'TRY'),
        panopteshChildPricing: Money.from('25000.00', 'TRY'),
        legacyKdv: Money.from('32500.00', 'TRY'),
        panopteshKdv: Money.from('32500.00', 'TRY'),
        legacyKv: Money.from('3250.00', 'TRY'),
        panopteshKv: Money.from('3250.00', 'TRY'),
        legacyLogoGlDebit: Money.from('360750.00', 'TRY'),
        panopteshLogoGlDebit: Money.from('360750.00', 'TRY'),
        legacyLogoGlCredit: Money.from('360750.00', 'TRY'),
        panopteshLogoGlCredit: Money.from('360750.00', 'TRY'),
      };
    }

    it('unlocks Beta Cutover when 7 consecutive days show 0.00 TRY unexplained variance', () => {
      const days: ReplayDailyComparisonItem[] = [
        createBitExactDay('2026-11-04'),
        createBitExactDay('2026-11-05'),
        createBitExactDay('2026-11-06'),
        createBitExactDay('2026-11-07'),
        createBitExactDay('2026-11-08'),
        createBitExactDay('2026-11-09'),
        createBitExactDay('2026-11-10'),
      ];

      const report = runShadowReplayParityDiff(days);

      expect(report.daysReplayed).toBe(7);
      expect(report.totalUnexplainedVariance.format()).toBe('0.00 TRY');
      expect(report.totalUnexplainedVariance.toKurus()).toBe(0n);
      expect(report.isBetaCutoverUnlocked).toBe(true);
      expect(report.reportSummaryText).toContain('Beta Cutover Gate UNLOCKED');
    });

    it('strictly locks Beta Cutover if even 1 kuruş (0.01 TRY) variance exists', () => {
      const days: ReplayDailyComparisonItem[] = [
        createBitExactDay('2026-11-04'),
        createBitExactDay('2026-11-05'),
        createBitExactDay('2026-11-06'),
        createBitExactDay('2026-11-07'),
        createBitExactDay('2026-11-08'),
        createBitExactDay('2026-11-09'),
        {
          ...createBitExactDay('2026-11-10'),
          // 0.01 TRY (1 kuruş) variance in child pricing
          panopteshChildPricing: Money.from('25000.01', 'TRY'),
        },
      ];

      const report = runShadowReplayParityDiff(days);

      expect(report.totalUnexplainedVariance.toKurus()).toBeGreaterThan(0n);
      expect(report.isBetaCutoverUnlocked).toBe(false);
      expect(report.reportSummaryText).toContain('Beta Cutover Gate LOCKED');
    });

    it('locks Beta Cutover if fewer than 7 days have been replayed', () => {
      const sixDays = [
        createBitExactDay('2026-11-04'),
        createBitExactDay('2026-11-05'),
        createBitExactDay('2026-11-06'),
        createBitExactDay('2026-11-07'),
        createBitExactDay('2026-11-08'),
        createBitExactDay('2026-11-09'),
      ];

      const report = runShadowReplayParityDiff(sixDays);

      expect(report.totalUnexplainedVariance.toKurus()).toBe(0n);
      expect(report.isBetaCutoverUnlocked).toBe(false); // Insufficient days
      expect(report.reportSummaryText).toContain('insufficient replay days (6/7)');
    });
  });

  // ===========================================================================
  // 3. Phase B: Overnight Beta Cutover Execution Timeline (23:30 -> 07:00)
  // ===========================================================================
  describe('Phase B: Overnight Beta Cutover Execution Timeline (23:30 -> 07:00)', () => {
    it('executes full cutover timeline, quiesces AI schedulers at 00:00, validates 00:50 TB identity, and signs off at 07:00', () => {
      const executor = new OvernightBetaCutoverRunbookExecutor();

      const result = executor.executeRunbook({
        trialBalanceProof: {
          openingDebits: Money.from('12500000.00', 'TRY'),
          openingCredits: Money.from('12500000.00', 'TRY'),
          elektraWebClosingBalance: Money.from('12500000.00', 'TRY'),
          panopteshOpeningBalance: Money.from('12500000.00', 'TRY'),
        },
        roomCountInHouseAndOtbParity: true,
        physicalKaleJoinCardTestPass: true,
        gmp3TestReceiptPass: true,
        logoKbsHeartbeatPass: true,
      });

      expect(result.overallStatus).toBe('SUCCESS_GO_LIVE');
      expect(result.completionSignOffTime).toBe('07:00');

      // Verify AI scheduler quiesced at 00:00
      expect(result.adminPolicyToggles['AI_LAYER2_NIGHTLY_SWEEP']).toBe('DISABLED');
      expect(executor.getPolicyToggles()['AI_LAYER2_NIGHTLY_SWEEP']).toBe('DISABLED');

      // Verify VLAN 20 switched to Panoptesh Edge and Elektra write disabled
      expect(executor.isVlan20OnPanopteshEdge()).toBe(true);
      expect(executor.isElektraWebWriteDisabled()).toBe(true);
      expect(executor.isHoldQueueActive()).toBe(false); // Drained at 02:00

      // Verify all 5 points in Go/No-Go passed
      expect(result.goNoGoEvaluation.decision).toBe('GO');
      expect(result.goNoGoEvaluation.checkpoint1TrialBalanceDiffZero).toBe(true);
      expect(result.goNoGoEvaluation.checkpoint2RoomParityExact).toBe(true);
      expect(result.goNoGoEvaluation.checkpoint3KaleJoinCardPass).toBe(true);
      expect(result.goNoGoEvaluation.checkpoint4Gmp3TestReceiptPass).toBe(true);
      expect(result.goNoGoEvaluation.checkpoint5LogoKbsHeartbeatPass).toBe(true);
    });

    it('triggers immediate NO-GO abort and rollback if Trial Balance proof has non-zero diff', () => {
      const executor = new OvernightBetaCutoverRunbookExecutor();

      const result = executor.executeRunbook({
        trialBalanceProof: {
          openingDebits: Money.from('12500000.00', 'TRY'),
          openingCredits: Money.from('12500000.00', 'TRY'),
          elektraWebClosingBalance: Money.from('12500000.00', 'TRY'),
          panopteshOpeningBalance: Money.from('12500050.00', 'TRY'), // 50.00 TRY discrepancy!
        },
        roomCountInHouseAndOtbParity: true,
        physicalKaleJoinCardTestPass: true,
        gmp3TestReceiptPass: true,
        logoKbsHeartbeatPass: true,
      });

      expect(result.overallStatus).toBe('ABORTED_ROLLBACK');
      expect(result.goNoGoEvaluation.decision).toBe('NO_GO_ABORT');
      expect(result.goNoGoEvaluation.checkpoint1TrialBalanceDiffZero).toBe(false);

      // Terminals NOT switched to Edge
      expect(executor.isVlan20OnPanopteshEdge()).toBe(false);
    });

    it('triggers immediate NO-GO abort if physical Kale Kilit join card door test fails', () => {
      const executor = new OvernightBetaCutoverRunbookExecutor();

      const result = executor.executeRunbook({
        trialBalanceProof: {
          openingDebits: Money.from('12500000.00', 'TRY'),
          openingCredits: Money.from('12500000.00', 'TRY'),
          elektraWebClosingBalance: Money.from('12500000.00', 'TRY'),
          panopteshOpeningBalance: Money.from('12500000.00', 'TRY'),
        },
        roomCountInHouseAndOtbParity: true,
        physicalKaleJoinCardTestPass: false, // Physical lock failed to accept duplicate key
        gmp3TestReceiptPass: true,
        logoKbsHeartbeatPass: true,
      });

      expect(result.overallStatus).toBe('ABORTED_ROLLBACK');
      expect(result.goNoGoEvaluation.decision).toBe('NO_GO_ABORT');
      expect(result.goNoGoEvaluation.checkpoint3KaleJoinCardPass).toBe(false);
    });

    it('loads external crosswalk and daily trial balance JSON when --input=<path> is provided to runElektraCutoverCli', () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'elektra-cutover-'));
      const jsonPath = path.join(tmpDir, 'cutover-input.json');
      try {
        const makeDay = (businessDate: string, diffTry = '0.00') => ({
          businessDate,
          legacyRoomRevenue: '250000.00',
          panopteshRoomRevenue: diffTry === '0.00' ? '250000.00' : '250010.00',
          legacyChildPricing: '10000.00',
          panopteshChildPricing: '10000.00',
          legacyKdv: '26000.00',
          panopteshKdv: '26000.00',
          legacyKv: '5200.00',
          panopteshKv: '5200.00',
          legacyLogoGlDebit: '291200.00',
          panopteshLogoGlDebit: '291200.00',
          legacyLogoGlCredit: '291200.00',
          panopteshLogoGlCredit: '291200.00',
        });

        const payload = {
          crosswalk: {
            rooms: [
              {
                roomId: 'ext-room-101',
                roomNumber: '101',
                categoryCode: 'THERMAL_SUITE',
                buildingBlock: 'BLOCK_A',
                isLockOffChild: false,
                doorLockHardwareAddr: 'A-101',
                currentKeySeqCounter: 2,
              },
            ],
            contracts: [
              {
                contractId: 'ext-c-1',
                agencyCode: 'SAN_TSG',
                agencyName: 'SAN Tourism',
                currency: 'EUR',
                marketSegment: 'INBOUND_TOUR_OP',
                contractedDailyRate: '180.00',
                earlyBirdDiscountPct: 0.1,
                paymentTermsDays: 30,
                validFrom: '2026-01-01',
                validUntil: '2026-12-31',
              },
            ],
            timeshares: [],
            logoAccounts: [
              {
                elektraAccountCode: '120.SANTSG',
                logoGlCode: '120.02.010',
                logoCariArpCode: '120.02.SN010',
                accountDescription: 'SAN TSG Cari',
              },
            ],
          },
          dailyComparisons: [
            makeDay('2026-11-10'),
            makeDay('2026-11-11'),
            makeDay('2026-11-12'),
            makeDay('2026-11-13'),
            makeDay('2026-11-14'),
            makeDay('2026-11-15'),
            makeDay('2026-11-16'),
          ],
          openingBalanceTry: '2038400.00',
          roomCountInHouseAndOtbParity: true,
          physicalKaleJoinCardTestPass: true,
          gmp3TestReceiptPass: true,
          logoKbsHeartbeatPass: true,
        };
        fs.writeFileSync(jsonPath, JSON.stringify(payload), 'utf8');

        const missingRun = runElektraCutoverCli([]);
        expect(missingRun.exitCode).toBe(2);
        expect(missingRun.summary['error']).toBe('MISSING_CUTOVER_INPUT_FILE');

        const fixturePath = path.resolve(
          path.dirname(new URL(import.meta.url).pathname),
          'fixtures/cutover-payload.json',
        );
        const fixtureRun = runElektraCutoverCli(['--input', fixturePath]);
        expect(fixtureRun.exitCode).toBe(0);
        expect(fixtureRun.summary['inputSource']).toBe(fixturePath);

        const okRun = runElektraCutoverCli([`--input=${jsonPath}`]);
        expect(okRun.exitCode).toBe(0);
        expect(okRun.summary['inputSource']).toBe(jsonPath);
        expect(okRun.summary['decision']).toBe('GO');
        expect(okRun.summary['daysReplayed']).toBe(7);
        expect(okRun.summary['totalUnexplainedVariance']).toBe('0.00 TRY');

        // Also test variance abort from external file
        const badPath = path.join(tmpDir, 'cutover-bad.json');
        fs.writeFileSync(
          badPath,
          JSON.stringify({
            ...payload,
            dailyComparisons: [...payload.dailyComparisons.slice(0, 6), makeDay('2026-11-16', '10.00')],
          }),
          'utf8',
        );
        const failRun = runElektraCutoverCli(['--input', badPath]);
        expect(failRun.exitCode).toBe(1);
        expect(failRun.summary['decision']).toBe('NO_GO_ABORT');
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    it('executeLivePostgresCutoverAsync queries live PG counts and persists GO/NO-GO audit journal', async () => {
      const executedSql: string[] = [];
      const mockDriver = {
        async query<T extends Record<string, unknown>>(sql: string): Promise<{ rows: T[] }> {
          executedSql.push(sql);
          if (sql.includes('FROM public.physical_unit')) {
            return { rows: [{ cnt: 144 } as unknown as T] };
          }
          if (sql.includes('FROM public.reservation_master')) {
            return { rows: [{ cnt: 62 } as unknown as T] };
          }
          if (sql.includes('FROM public.integration_transactional_outbox')) {
            return { rows: [{ cnt: 0 } as unknown as T] };
          }
          if (sql.includes('FROM public.night_audit_run_log')) {
            return { rows: [{ cnt: 7 } as unknown as T] };
          }
          return { rows: [] };
        },
      };

      const executor = new OvernightBetaCutoverRunbookExecutor();
      const opening = Money.from('1500000.00', 'TRY');
      const result = await executor.executeLivePostgresCutoverAsync(mockDriver, {
        tenantId: 'narven-resort',
        vknId: 'VKN-NARVEN-AS',
        trialBalanceProof: {
          openingDebits: opening,
          openingCredits: opening,
          elektraWebClosingBalance: opening,
          panopteshOpeningBalance: opening,
        },
        roomCountInHouseAndOtbParity: true,
        physicalKaleJoinCardTestPass: true,
        gmp3TestReceiptPass: true,
        logoKbsHeartbeatPass: true,
      });

      expect(result.overallStatus).toBe('SUCCESS_GO_LIVE');
      expect(result.livePgUnitCount).toBe(144);
      expect(result.livePgReservationCount).toBe(62);
      expect(result.livePgPendingOutboxCount).toBe(0);
      expect(result.livePgNightAuditRunCount).toBe(7);
      expect(result.livePgLedgerVarianceTry).toBe('0.00');
      expect(result.persistedAuditJournalId).toContain('cutover-narven-resort-');
      expect(executedSql.some((s) => s.includes('panoptesh_runtime.mutation_journal'))).toBe(true);
      // R11-3: Verify RLS set_config executes BEFORE any public.* query
      const firstSetConfigIdx = executedSql.findIndex((s) => s.includes('set_config'));
      const firstPublicQueryIdx = executedSql.findIndex((s) => s.includes('FROM public.'));
      expect(firstSetConfigIdx).toBeGreaterThanOrEqual(0);
      expect(firstSetConfigIdx).toBeLessThan(firstPublicQueryIdx);
      expect(executedSql.filter((s) => s.includes('FROM public.')).every((s) => s.includes('WHERE tenant_id = $1::uuid'))).toBe(true);
    });

    it('executeLivePostgresCutoverAsync forces NO_GO_ABORT when live PG folio_ledger_entry D/C variance is non-zero', async () => {
      let persistedPayload: Record<string, unknown> | null = null;
      const imbalancedDriver = {
        async query<T extends Record<string, unknown>>(
          sql: string,
          params?: readonly unknown[],
        ): Promise<{ rows: T[] }> {
          if (sql.includes('FROM public.physical_unit')) {
            return { rows: [{ cnt: 144 } as unknown as T] };
          }
          if (sql.includes('FROM public.reservation_master')) {
            return { rows: [{ cnt: 62 } as unknown as T] };
          }
          if (sql.includes('FROM public.integration_transactional_outbox')) {
            return { rows: [{ cnt: 0 } as unknown as T] };
          }
          if (sql.includes('FROM public.night_audit_run_log')) {
            return { rows: [{ cnt: 7 } as unknown as T] };
          }
          if (sql.includes('FROM public.folio_ledger_entry')) {
            return { rows: [{ variance_try: '12.50' } as unknown as T] };
          }
          if (sql.includes('INSERT INTO panoptesh_runtime.mutation_journal') && params?.[3]) {
            persistedPayload = JSON.parse(String(params[3])) as Record<string, unknown>;
          }
          return { rows: [] };
        },
      };

      const executor = new OvernightBetaCutoverRunbookExecutor();
      const opening = Money.from('1500000.00', 'TRY');
      const result = await executor.executeLivePostgresCutoverAsync(imbalancedDriver, {
        tenantId: 'narven-resort',
        vknId: 'VKN-NARVEN-AS',
        trialBalanceProof: {
          openingDebits: opening,
          openingCredits: opening,
          elektraWebClosingBalance: opening,
          panopteshOpeningBalance: opening,
        },
        roomCountInHouseAndOtbParity: true,
        physicalKaleJoinCardTestPass: true,
        gmp3TestReceiptPass: true,
        logoKbsHeartbeatPass: true,
      });

      expect(result.overallStatus).toBe('ABORTED_ROLLBACK');
      expect(result.goNoGoEvaluation.decision).toBe('NO_GO_ABORT');
      expect(result.livePgLedgerVarianceTry).toBe('12.50');
      expect(persistedPayload).not.toBeNull();
      expect(persistedPayload!['decision']).toBe('NO_GO_ABORT');
      expect(persistedPayload!['livePgLedgerBalanced']).toBe(false);
      expect(Array.isArray(persistedPayload!['stepAuditEvidence'])).toBe(true);
    });
  });
});
