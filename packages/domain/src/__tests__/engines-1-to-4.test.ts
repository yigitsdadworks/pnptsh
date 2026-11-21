import { describe, it, expect } from 'vitest';
import { Decimal, Money } from '@panoptesh/kernel';
import {
  TripleLedgerFolioEngine,
  VKN_HOTEL,
  VKN_MEDICAL_CLINIC,
  VKN_HOA_KMK,
  VKN_TIMESHARE_DEV,
  decomposePackageNightlyPosting,
  sweepPackageBreakage,
  computeKatmaDegerTable,
  runNightAuditPipeline,
  computeCityLedgerAgingSchedule,
  postDepositLedger340MahsupTransfer,
} from '../ledger/triple-ledger-engine.js';
import {
  GoldenProfile,
  scoreProfileMatch,
  mergeProfiles,
  shredGuestPiiEnvelope,
  shredGuestPiiEnvelopeAsync,
  registerSubjectPiiEncryptionKeyAsync,
  PostgresBackedSubjectEncryptionKeyRepository,
  executeKvkkCryptoShredding,
  assertIysCommercialConsent,
  assertStaffSgkPreShiftGate,
  ImmutableFinancialLedgerRecord,
  StaffSgkProfile,
  IysRecipientConsent,
} from '../identity/golden-profile-engine.js';
import {
  LockOffDagSolver,
  LockOffDagInventorySolver,
  PhysicalUnitNode,
  UnitStayDateStatus,
  UnassignedCategoryBooking,
  allocateWanPartitionRootTreeLeases,
} from '../inventory/lock-off-dag-solver.js';
import {
  computeCompletedMonthsAge,
  evaluateOccupancyChildPricing,
  calculateMultiNightResortContractStayQuote,
  validateContiguousChildAgeBrackets,
  RatePlanChildPricingConfig,
} from '../pricing/completed-month-pricing-engine.js';

describe('Wave 3 Part A: Core Hospitality Engines 1 to 4', () => {
  // ==========================================================================
  // ENGINE 1: Triple-Ledger, Multi-VKN Folio, Packages, Katma Değer & Night Audit
  // ==========================================================================
  describe('Engine 1: Triple-Ledger & Folio Engine', () => {
    it('enforces 1 Window = 1 Seller VKN and auto-routes cross-VKN postings', () => {
      const engine = new TripleLedgerFolioEngine();
      const resId = 'res-101';

      // 1. Initial Hotel window
      const win1 = engine.registerWindow({
        folioWindowId: 'win-1',
        reservationId: resId,
        windowNumber: 1,
        windowPurpose: 'W1_ACCOMMODATION_AGENCY',
        sellerVknId: VKN_HOTEL,
        windowStatus: 'OPEN',
        currentBalance: Money.zero('TRY'),
      });

      expect(win1.sellerVknId).toBe(VKN_HOTEL);

      // 2. Post Hotel room charge
      const r1 = engine.postTransaction({
        reservationId: resId,
        targetFolioWindowId: 'win-1',
        sellerVknId: VKN_HOTEL,
        businessDate: '2026-11-12',
        entryDirection: 'D',
        trxCode: 'ROOM_BAR',
        usaliScheduleCode: 'USALI_01_ROOMS',
        logoGlAccountCode: '600.01',
        netAmountTry: Money.from('2000.00', 'TRY'),
        kdvRatePct: 0.10,
        konaklamaTaxRatePct: 0.01,
      });

      expect(r1.routedWindowId).toBe('win-1');
      expect(win1.currentBalance.amount.toString()).toBe('2220'); // 2000 + 200 (10% KDV) + 20 (1% KV)

      // 3. Post Medical Clinic charge targeted at win-1 -> must auto-route to Clinic VKN window
      const r2 = engine.postTransaction({
        reservationId: resId,
        targetFolioWindowId: 'win-1', // requested win-1, but VKN is clinic!
        sellerVknId: VKN_MEDICAL_CLINIC,
        businessDate: '2026-11-12',
        entryDirection: 'D',
        trxCode: 'CLINIC_FTR_CURE',
        usaliScheduleCode: 'USALI_03_OTHER_OPERATED',
        logoGlAccountCode: '600.04',
        netAmountTry: Money.from('1500.00', 'TRY'),
        kdvRatePct: 0.20,
      });

      expect(r2.routedWindowId).not.toBe('win-1');
      const clinicWin = engine.getWindow(r2.routedWindowId);
      expect(clinicWin).toBeDefined();
      expect(clinicWin?.sellerVknId).toBe(VKN_MEDICAL_CLINIC);
      expect(clinicWin?.currentBalance.amount.toString()).toBe('1800'); // 1500 + 300 (20% KDV)
    });

    it('proves Zero-Unbalanced-Journal invariant (sum Debits === sum Credits per VKN) across 500 randomized postings', () => {
      const engine = new TripleLedgerFolioEngine();
      const vkns = [VKN_HOTEL, VKN_MEDICAL_CLINIC, VKN_HOA_KMK, VKN_TIMESHARE_DEV];
      const trxCodes = ['ROOM_CHARGE', 'SPA_MASSAGE', 'FNB_DINNER', 'HOA_AIDAT', 'CASH_PAYMENT'];

      for (let i = 0; i < 500; i++) {
        const vkn = vkns[i % vkns.length]!;
        const trx = trxCodes[i % trxCodes.length]!;
        const isPayment = trx === 'CASH_PAYMENT';
        const netTry = Money.fromKurus((BigInt(i + 1) * 12347n) % 1000000n + 1000n, 'TRY');
        const kdv = (i % 2 === 0) ? 0.10 : 0.20;
        const kv = (vkn === VKN_HOTEL && !isPayment) ? 0.01 : 0.00;

        const result = engine.postTransaction({
          reservationId: `res-rnd-${i % 20}`,
          sellerVknId: vkn,
          businessDate: '2026-11-12',
          entryDirection: isPayment ? 'C' : 'D',
          trxCode: trx,
          usaliScheduleCode: 'USALI_OPS',
          logoGlAccountCode: isPayment ? '102.01' : '600.01',
          netAmountTry: netTry,
          kdvRatePct: kdv,
          konaklamaTaxRatePct: kv,
        });

        // Verify USALI voucher debit/credit equality
        expect(result.usaliVoucher.totalDebits.equals(result.usaliVoucher.totalCredits)).toBe(true);

        // Verify VUK double-entry journal balance
        let vukDebit = Money.zero('TRY');
        let vukCredit = Money.zero('TRY');
        for (const line of result.vukJournalLines) {
          if (line.direction === 'DEBIT') {
            vukDebit = vukDebit.add(line.postedMoney);
          } else {
            vukCredit = vukCredit.add(line.postedMoney);
          }
        }
        expect(vukDebit.equals(vukCredit)).toBe(true);
      }
    });

    it('splits bundled package allowances across multi-rate KDV lines with 0.00 kuruş residual and sweeps breakage', () => {
      const packagePrice = Money.from('5750.00', 'TRY'); // All-Inclusive package price

      const decomp = decomposePackageNightlyPosting('AI', packagePrice, 0.01);
      expect(decomp.totalGrossPackageMoney.equals(packagePrice)).toBe(true);

      // Verify exact sum of component gross amounts equals package total
      let sumComponentGross = Money.zero('TRY');
      for (const comp of decomp.components) {
        sumComponentGross = sumComponentGross.add(comp.grossMoney);
      }
      expect(sumComponentGross.equals(packagePrice)).toBe(true);

      // Verify that Room is 10% KDV, Alcoholic F&B is 20% KDV
      const alcoholComp = decomp.components.find((c) => c.componentCode === 'FNB_ALCOHOL_ENTERTAINMENT');
      expect(alcoholComp).toBeDefined();
      expect(alcoholComp?.kdvRatePct.toString()).toBe('0.2');

      // Test Breakage Sweeps
      const consumedMap = new Map<string, Money>();
      consumedMap.set('FNB_NON_ALCOHOLIC', Money.from('500.00', 'TRY')); // partially consumed
      consumedMap.set('FNB_ALCOHOL_ENTERTAINMENT', Money.zero('TRY')); // zero consumed

      // Policy 1: DAILY_USE_OR_LOSE -> sweeps unused to breakage
      const sweepDaily = sweepPackageBreakage(decomp.components, consumedMap, 'DAILY_USE_OR_LOSE');
      const alcSweep = sweepDaily.find((s) => s.componentCode === 'FNB_ALCOHOL_ENTERTAINMENT');
      expect(alcSweep?.sweptBreakageGrossMoney.equals(alcSweep.allocatedGrossMoney)).toBe(true);
      expect(alcSweep?.carriedForwardGrossMoney.isZero()).toBe(true);

      // Policy 2: STAY_ROLLOVER -> rolls over unused balance
      const sweepRollover = sweepPackageBreakage(decomp.components, consumedMap, 'STAY_ROLLOVER');
      const alcRoll = sweepRollover.find((s) => s.componentCode === 'FNB_ALCOHOL_ENTERTAINMENT');
      expect(alcRoll?.sweptBreakageGrossMoney.isZero()).toBe(true);
      expect(alcRoll?.carriedForwardGrossMoney.equals(alcRoll.allocatedGrossMoney)).toBe(true);

      // Verify zero kuruş leak on 11.15 TRY with 10% KDV + 2% KV
      const decomp1115 = decomposePackageNightlyPosting('AI', Money.from('11.15', 'TRY'), '0.02');
      let sumNetKdvKv = Money.zero('TRY');
      for (const comp of decomp1115.components) {
        const compSum = comp.netMoney.add(comp.kdvMoney).add(comp.kvMoney);
        expect(compSum.toKurus()).toBe(comp.grossMoney.toKurus());
        sumNetKdvKv = sumNetKdvKv.add(compSum);
      }
      expect(sumNetKdvKv.toKurus()).toBe(1115n);

      // Verify City Ledger Aging Schedule & 340 Mahsup transfer
      const aging = computeCityLedgerAgingSchedule(
        [
          {
            invoiceId: 'INV-1',
            agencyOrCorporateCariId: 'CARI-ETS',
            issueDate: '2026-10-01',
            dueDate: '2026-10-15',
            openBalanceTry: Money.from('10000.00', 'TRY'),
          },
        ],
        '2026-11-20',
      );
      expect(aging.bucket31To60DaysTry.format()).toBe('10000.00 TRY');

      const mahsup = postDepositLedger340MahsupTransfer({
        reservationId: 'RES-340',
        sellerVknId: VKN_HOTEL,
        businessDate: '2026-11-12',
        advanceDepositGrossTry: Money.from('5000.00', 'TRY'),
      });
      expect(mahsup.balanced).toBe(true);
    });

    it('computes 20-line Katma Değer statement proving exact Net Value Added === Distributed balance', () => {
      const table = computeKatmaDegerTable({
        grossRoomRevenue: Money.from('5000000.00', 'TRY'),
        grossFnbRevenue: Money.from('2000000.00', 'TRY'),
        grossSpaThermalRevenue: Money.from('800000.00', 'TRY'),
        grossClinicHealthRevenue: Money.from('400000.00', 'TRY'),
        grossOtherOperatingRevenue: Money.from('300000.00', 'TRY'),
        salesReturnsDiscounts: Money.from('150000.00', 'TRY'),
        rawMaterialsCostOfSales: Money.from('1200000.00', 'TRY'),
        externalServicesAndOperatingExpenses: Money.from('1800000.00', 'TRY'),
        depreciationAmortization: Money.from('750000.00', 'TRY'),
        toEmployeesPayroll: Money.from('1600000.00', 'TRY'),
        toGovernmentTaxesLevies: Money.from('450000.00', 'TRY'),
        toFinancialLendersInterest: Money.from('300000.00', 'TRY'),
        toLessorsHoaAidat: Money.from('250000.00', 'TRY'),
        toFfeCapitalReserve: Money.from('350000.00', 'TRY'),
      });

      expect(table.line06_totalGrossOutput.amount.toString()).toBe('8500000'); // Sum(1..5)
      expect(table.line08_netCommercialTurnover.amount.toString()).toBe('8350000'); // 8.5M - 150K
      expect(table.line11_grossValueAdded.amount.toString()).toBe('5350000'); // 8.35M - 1.2M - 1.8M
      expect(table.line13_netValueAdded.amount.toString()).toBe('4600000'); // 5.35M - 750K

      // Line 13 Net Value Added must bit-exact equal Line 20 Total Value Added Distributed
      expect(table.isDistributionExact).toBe(true);
      expect(table.line13_netValueAdded.equals(table.line20_totalValueAddedDistributed)).toBe(true);
      expect(table.line19_toShareholdersRetainedEarnings.amount.toString()).toBe('1650000'); // 4.6M - 2.95M
    });

    it('executes 13-stage Zero-Downtime Night Audit pipeline asserting sequential transitions and Merkle anchor seal', () => {
      const vknTb = new Map<string, { totalDebits: Money; totalCredits: Money }>();
      vknTb.set(VKN_HOTEL, {
        totalDebits: Money.from('150000.00', 'TRY'),
        totalCredits: Money.from('150000.00', 'TRY'),
      });
      vknTb.set(VKN_MEDICAL_CLINIC, {
        totalDebits: Money.from('45000.00', 'TRY'),
        totalCredits: Money.from('45000.00', 'TRY'),
      });

      const auditResult = runNightAuditPipeline({
        businessDateToClose: '2026-11-12',
        nextBusinessDate: '2026-11-13',
        vknTrialBalances: vknTb,
        dailyTransactionsSummary: {
          roomPostingsCount: 142,
          totalRoomRevenue: Money.from('150000.00', 'TRY'),
          posBatchZSummaryCount: 18,
          kbsTransmittedAckCount: 215,
          unverifiedCashierShiftsCount: 0,
        },
        prevAuditMerkleHash: '0000000000000000000000000000000000000000000000000000000000000000',
      });

      expect(auditResult.isCompletedSuccessfully).toBe(true);
      expect(auditResult.stageProofs.length).toBe(13);
      expect(auditResult.businessDateClosed).toBe('2026-11-12');
      expect(auditResult.nextBusinessDate).toBe('2026-11-13');
      expect(auditResult.finalMerkleAnchorHash).toBeDefined();
      expect(auditResult.finalMerkleAnchorHash.length).toBe(64);

      // Verify trial balance failure halts the pipeline
      const unbalancedTb = new Map<string, { totalDebits: Money; totalCredits: Money }>();
      unbalancedTb.set(VKN_HOTEL, {
        totalDebits: Money.from('150000.00', 'TRY'),
        totalCredits: Money.from('149999.00', 'TRY'), // 1 TRY difference!
      });

      expect(() =>
        runNightAuditPipeline({
          businessDateToClose: '2026-11-12',
          nextBusinessDate: '2026-11-13',
          vknTrialBalances: unbalancedTb,
          dailyTransactionsSummary: {
            roomPostingsCount: 10,
            totalRoomRevenue: Money.from('1000.00', 'TRY'),
            posBatchZSummaryCount: 1,
            kbsTransmittedAckCount: 10,
            unverifiedCashierShiftsCount: 0,
          },
          prevAuditMerkleHash: 'abc',
        }),
      ).toThrowError(/Zero-Unbalanced-Journal invariant violated/);
    });
  });

  // ==========================================================================
  // ENGINE 2: Golden Profile Deduplication, KVKK Shredding, İYS & SGK Gates
  // ==========================================================================
  describe('Engine 2: Identity & Compliance Gates', () => {
    it('accurately scores identity deduplication and executes profile merges', () => {
      const p1: GoldenProfile = {
        profileId: 'prof-1',
        tckn: '10000000146',
        fullName: 'Ahmet Yılmaz',
        phoneE164: '+905321112233',
        email: 'ahmet@example.com',
        piiKeyStatus: 'ACTIVE_ENCRYPTED',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      };

      const p2Duplicate: GoldenProfile = {
        profileId: 'prof-2',
        tckn: '10000000146', // Matching valid TCKN
        fullName: 'AHMET YILMAZ',
        phoneE164: '0532 111 22 33',
        piiKeyStatus: 'ACTIVE_ENCRYPTED',
        createdAt: '2026-02-01T00:00:00Z',
        updatedAt: '2026-02-01T00:00:00Z',
      };

      const match = scoreProfileMatch(p1, p2Duplicate);
      expect(match.decision).toBe('AUTO_MERGE');
      expect(match.totalScore).toBeGreaterThanOrEqual(100);

      const merge = mergeProfiles(p1, p2Duplicate);
      expect(merge.primaryProfile.email).toBe('ahmet@example.com');
      expect(merge.secondaryProfile.isMerged).toBe(true);
      expect(merge.secondaryProfile.mergedIntoProfileId).toBe('prof-1');

      // Verify co-owner spouses with distinct TCKNs sharing a deed are NEVER auto-merged
      const husband: GoldenProfile = {
        ...p1,
        profileId: 'spouse-1',
        tckn: '10000000146',
        fullName: 'Ahmet Yılmaz',
        deededTimeshareShareIds: ['DEED-01'],
      };
      const wife: GoldenProfile = {
        ...p1,
        profileId: 'spouse-2',
        tckn: '24681357900',
        fullName: 'Ayşe Yılmaz',
        deededTimeshareShareIds: ['DEED-01'],
      };
      const spouseMatch = scoreProfileMatch(husband, wife);
      expect(spouseMatch.decision).toBe('MANUAL_REVIEW_SUGGESTION');
      expect(spouseMatch.totalScore).toBeLessThan(90);
    });

    it('crypto-shreds guest PII envelope while strictly preserving immutable VUK/TTK tax records', () => {
      const profile: GoldenProfile = {
        profileId: 'guest-kvkk-1',
        tckn: '10000000146',
        fullName: 'Zeynep Kaya',
        phoneE164: '+905559876543',
        email: 'zeynep@example.com',
        birthDate: '1988-06-12',
        residentialAddress: 'Atatürk Cad. No: 42 Bolu',
        specialAllergyNotes: 'Severe peanut allergy',
        piiKeyStatus: 'ACTIVE_ENCRYPTED',
        createdAt: '2025-01-01T00:00:00Z',
        updatedAt: '2025-01-01T00:00:00Z',
      };

      const immutableLedgers: ImmutableFinancialLedgerRecord[] = [
        {
          entryId: 'folio-entry-1',
          voucherOrInvoiceNo: 'EFO2026000000123',
          businessDate: '2026-08-15',
          grossAmountFormatted: '12500.00 TRY',
          sellerVknId: VKN_HOTEL,
          statutoryRetentionRule: 'VUK_253_5_YEARS',
        },
      ];

      const { anonymizedProfile, receipt } = shredGuestPiiEnvelope(profile, immutableLedgers);

      // Verify PII is shredded
      expect(anonymizedProfile.fullName).toBe('[KVKK_SHREDDED]');
      expect(anonymizedProfile.tckn).toBe('[KVKK_SHREDDED]');
      expect(anonymizedProfile.phoneE164).toBeUndefined();
      expect(anonymizedProfile.email).toBeUndefined();
      expect(anonymizedProfile.birthDate).toBeUndefined();
      expect(anonymizedProfile.specialAllergyNotes).toBeUndefined();
      expect(anonymizedProfile.piiKeyStatus).toBe('SHREDDED_ANONYMIZED');

      // Verify receipt proofs and real AES-256-GCM DEK destruction
      expect(receipt.preservedFinancialRecordsCount).toBe(1);
      expect(receipt.preservedFinancialRecordsAuditHash).toBeDefined();
      expect(receipt.confirmationProofHash).toBeDefined();
      expect(receipt.dekZeroizedInPlace).toBe(true);
      expect(receipt.ciphertextVerifiedUnrecoverable).toBe(true);
      expect(executeKvkkCryptoShredding).toBe(shredGuestPiiEnvelope);
    });

    it('persists AES-256-GCM wrapped DEK to public.subject_encryption_keys and shreds DEK + golden_profile while leaving VUK 253 tables intact', async () => {
      const executedQueries: Array<{ sql: string; params: unknown[] }> = [];
      const mockTableStore = new Map<string, { encrypted_dek: Buffer | null; shredded_at: Date | null }>();
      const fakeDriver = {
        query: async <T = unknown>(sql: string, params: readonly unknown[] = []) => {
          executedQueries.push({ sql, params: [...params] });
          return { rows: [] as T[], rowCount: 0 };
        },
        withTenantTransaction: async <R>(
          _tenantUuid: string,
          fn: (client: { query: <T = unknown>(sql: string, params?: unknown[]) => Promise<{ rows: T[]; rowCount?: number }> }) => Promise<R>,
        ): Promise<R> => {
          return fn({
            query: async <T = unknown>(sql: string, params: unknown[] = []) => {
              executedQueries.push({ sql, params: [...params] });
              if (sql.includes('INSERT INTO public.subject_encryption_keys') && params.length >= 4 && Buffer.isBuffer(params[3])) {
                mockTableStore.set(String(params[0]), {
                  encrypted_dek: params[3] as Buffer,
                  shredded_at: null,
                });
              } else if (sql.includes('SELECT profile_id, tenant_id, encrypted_dek')) {
                const row = mockTableStore.get(String(params[0]));
                return {
                  rows: (row
                    ? [
                        {
                          profile_id: String(params[0]),
                          tenant_id: String(params[1]),
                          encrypted_dek: row.encrypted_dek,
                          shredded_at: row.shredded_at,
                          shred_reason_dsar_id: null,
                        },
                      ]
                    : []) as T[],
                  rowCount: row ? 1 : 0,
                };
              } else if (sql.includes('UPDATE public.subject_encryption_keys')) {
                const row = mockTableStore.get(String(params[0]));
                if (row) {
                  row.encrypted_dek = null;
                  row.shredded_at = new Date();
                  return { rows: [{ profile_id: String(params[0]) }] as T[], rowCount: 1 };
                }
                return { rows: [] as T[], rowCount: 0 };
              }
              return { rows: [] as T[], rowCount: 1 };
            },
          });
        },
      };

      const tenantId = '00000000-0000-4000-8000-000000000001';
      const profileId = '00000000-0000-4000-8000-000000000099';
      const dsarId = '00000000-0000-4000-8000-000000000777';
      const repo = new PostgresBackedSubjectEncryptionKeyRepository({
        driver: fakeDriver,
        defaultTenantId: tenantId,
        masterKekHex: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      });

      const profile: GoldenProfile = {
        profileId,
        tenantId,
        tckn: '10000000146',
        fullName: 'Deniz Arslan',
        email: 'deniz@example.com',
        phoneE164: '+905321112233',
        piiKeyStatus: 'ACTIVE_ENCRYPTED',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      };

      const registered = await registerSubjectPiiEncryptionKeyAsync(profile, repo);
      const persistedRow = mockTableStore.get(profileId);
      expect(persistedRow?.encrypted_dek).toBeInstanceOf(Buffer);
      // 12B IV + 16B GCM authTag + 32B wrapped DEK = 60 bytes
      expect(persistedRow?.encrypted_dek?.length).toBe(60);

      const unwrapped = await repo.loadSubjectDekFromPostgresAsync(profileId, tenantId);
      expect(unwrapped?.equals(registered.dekBuffer)).toBe(true);

      const { anonymizedProfile, receipt } = await shredGuestPiiEnvelopeAsync(
        profile,
        [
          {
            entryId: 'inv-1',
            voucherOrInvoiceNo: 'PAN2026000000001',
            businessDate: '2026-11-12',
            grossAmountFormatted: '5000.00 TRY',
            sellerVknId: VKN_HOTEL,
            statutoryRetentionRule: 'VUK_253_5_YEARS',
          },
        ],
        repo,
        { dsarId, tenantId },
      );

      expect(anonymizedProfile.piiKeyStatus).toBe('SHREDDED_ANONYMIZED');
      expect(receipt.dekZeroizedInPlace).toBe(true);
      expect(mockTableStore.get(profileId)?.encrypted_dek).toBeNull();
      expect(mockTableStore.get(profileId)?.shredded_at).toBeInstanceOf(Date);
      expect(
        executedQueries.some((q) => q.sql.includes('UPDATE public.golden_profile')),
      ).toBe(true);
      expect(
        executedQueries.some(
          (q) =>
            q.sql.includes('folio_ledger_entry') || q.sql.includes('e_document_invoice'),
        ),
      ).toBe(false);
    });

    it('enforces Law 6563 İYS gate for promotional vs exempt transactional communications', () => {
      const consentOnay: IysRecipientConsent = {
        recipientId: 'guest-1',
        iysStatus: 'ONAY',
        allowedChannels: { SMS: true, EMAIL: true, WHATSAPP: false },
      };

      const consentRet: IysRecipientConsent = {
        recipientId: 'guest-2',
        iysStatus: 'RET',
        allowedChannels: { SMS: false, EMAIL: false },
      };

      // 1. Transactional messages are exempt regardless of consent
      const t1 = assertIysCommercialConsent(consentRet, 'SMS', 'TRANSACTIONAL_OPERATIONAL');
      expect(t1.allowed).toBe(true);
      expect(t1.reason).toBe('EXEMPT_TRANSACTIONAL');

      // 2. Promotional messages permitted only with ONAY and channel flag
      const p1 = assertIysCommercialConsent(consentOnay, 'SMS', 'COMMERCIAL_PROMOTION');
      expect(p1.allowed).toBe(true);

      // Blocked channel (WhatsApp not approved)
      expect(() =>
        assertIysCommercialConsent(consentOnay, 'WHATSAPP', 'COMMERCIAL_PROMOTION'),
      ).toThrowError(/not consented to promotional messaging on channel 'WHATSAPP'/);

      // Blocked recipient (İYS status RET)
      expect(() =>
        assertIysCommercialConsent(consentRet, 'SMS', 'COMMERCIAL_PROMOTION'),
      ).toThrowError(/İYS status is 'RET'/);
    });

    it('enforces Pre-Shift SGK İşe Giriş operational task gate', () => {
      const validStaff: StaffSgkProfile = {
        staffUserId: 'staff-1',
        fullName: 'Mehmet Demir',
        tckn: '10000000146',
        sgkSicilNo: '2401202612345',
        sgkIseGirisBildirgesiAckNo: 'SGK-2026-0987654321',
        sgkStatus: 'ACTIVE',
        hireDate: '2026-01-01',
      };

      const unregisteredStaff: StaffSgkProfile = {
        staffUserId: 'staff-2',
        fullName: 'Ali Vural',
        tckn: '10000000146',
        sgkSicilNo: '2401202699999',
        sgkStatus: 'PENDING_REGISTRATION',
        hireDate: '2026-11-20',
      };

      // Valid staff allowed on HK task
      const check = assertStaffSgkPreShiftGate(validStaff, 'HK_CLEANING', '2026-11-12');
      expect(check.allowed).toBe(true);

      // Unregistered staff blocked
      expect(() =>
        assertStaffSgkPreShiftGate(unregisteredStaff, 'POS_CASHIER', '2026-11-12'),
      ).toThrowError(/Staff SGK status is 'PENDING_REGISTRATION'/);

      // Shift before hire date blocked
      expect(() =>
        assertStaffSgkPreShiftGate(validStaff, 'FRONT_DESK', '2025-12-31'),
      ).toThrowError(/Shift date 2025-12-31 precedes statutory hire date/);
    });
  });

  // ==========================================================================
  // ENGINE 3: Lock-Off DAG Bipartite Max-Flow & WAN Partition Leases
  // ==========================================================================
  describe('Engine 3: Lock-Off DAG & Inventory Leases', () => {
    it('solves Lock-Off DAG inventory across 200 combinations proving zero overbooking of coupled units', () => {
      // Setup 5 coupled Lock-Off Trees (5 Parents each having Child A + Child B -> 15 physical units)
      const units: PhysicalUnitNode[] = [];
      for (let i = 1; i <= 5; i++) {
        const parentId = `parent-suite-${i}`;
        const childAId = `child-room-${i}A`;
        const childBId = `child-room-${i}B`;

        units.push({
          unitId: parentId,
          unitNumber: `Suite-${i}00`,
          categoryCode: 'CAT_PARENT_SUITE',
          role: 'PARENT_COMPOSITE',
          childUnitIds: [childAId, childBId],
        });
        units.push({
          unitId: childAId,
          unitNumber: `Room-${i}01`,
          categoryCode: 'CAT_CHILD_A',
          role: 'CHILD_LEAF',
          parentUnitId: parentId,
        });
        units.push({
          unitId: childBId,
          unitNumber: `Room-${i}02`,
          categoryCode: 'CAT_CHILD_B',
          role: 'CHILD_LEAF',
          parentUnitId: parentId,
        });
      }

      const solver = new LockOffDagSolver(units);

      // Test 200 randomized booking scenarios
      for (let scenario = 0; scenario < 200; scenario++) {
        const stayDate = '2026-11-15';
        const blocks: UnitStayDateStatus[] = [];

        // Randomly block some units
        const blockParent1 = scenario % 3 === 0;
        const blockChild2A = scenario % 4 === 0;
        const blockChild3B = scenario % 5 === 0;

        if (blockParent1) {
          blocks.push({ unitId: 'parent-suite-1', stayDate, isFree: false, blockReason: 'DIRECT_RESERVATION' });
        }
        if (blockChild2A) {
          blocks.push({ unitId: 'child-room-2A', stayDate, isFree: false, blockReason: 'DIRECT_RESERVATION' });
        }
        if (blockChild3B) {
          blocks.push({ unitId: 'child-room-3B', stayDate, isFree: false, blockReason: 'DIRECT_RESERVATION' });
        }

        const unassigned: UnassignedCategoryBooking[] = [];
        if (scenario % 2 === 0) {
          unassigned.push({ bookingId: `ub-${scenario}-1`, categoryCode: 'CAT_CHILD_A', stayDates: [stayDate] });
        }
        if (scenario % 3 === 0) {
          unassigned.push({ bookingId: `ub-${scenario}-2`, categoryCode: 'CAT_PARENT_SUITE', stayDates: [stayDate] });
        }

        const snapshots = solver.computeSellableInventory([stayDate], blocks, unassigned);
        expect(snapshots.length).toBe(1);
        const snap = snapshots[0]!;

        // Hard Invariant 1: Sellable Parent Suites can NEVER exceed intact coupled trees!
        expect(snap.sellableParentSuitesCount).toBeLessThanOrEqual(5);
        if (blockParent1) {
          expect(snap.sellableParentSuitesCount).toBeLessThanOrEqual(4);
        }
        if (blockParent1 && blockChild2A && blockChild3B) {
          // Trees 1, 2, 3 are blocked or broken -> at most 2 intact parents (Trees 4 and 5)
          expect(snap.sellableParentSuitesCount).toBeLessThanOrEqual(2);
        }

        // Hard Invariant 2: Total sold/blocked + sellable never violates physical capacity
        for (const cat of snap.categories) {
          expect(cat.assignedBlockedCount + cat.sellableAvailableCount).toBe(cat.physicalCapacityCount);
        }
      }
    });

    it('allocates WAN partition leases strictly at root-tree level with zero split-tree leases', () => {
      // 10 Lock-off root trees
      const trees = [];
      for (let i = 1; i <= 10; i++) {
        trees.push({
          treeId: `tree-${i}`,
          parentUnit: {
            unitId: `p-${i}`,
            unitNumber: `Suite-${i}00`,
            categoryCode: 'CAT_PARENT_SUITE',
            role: 'PARENT_COMPOSITE' as const,
            childUnitIds: [`c-${i}A`, `c-${i}B`],
          },
          childUnits: [
            { unitId: `c-${i}A`, unitNumber: `Room-${i}01`, categoryCode: 'CAT_CHILD_A', role: 'CHILD_LEAF' as const, parentUnitId: `p-${i}` },
            { unitId: `c-${i}B`, unitNumber: `Room-${i}02`, categoryCode: 'CAT_CHILD_B', role: 'CHILD_LEAF' as const, parentUnitId: `p-${i}` },
          ],
        });
      }

      const result = allocateWanPartitionRootTreeLeases(trees, {
        defaultEdgeRatio: 0.20,
        minEdgeTreesPerCategory: 2,
      });

      expect(result.edgeTreesCount).toBe(2); // 20% of 10 = 2
      expect(result.cloudTreesCount).toBe(8);
      expect(result.isSplitTreeDetected).toBe(false);

      // Verify that every lease preserves whole tree coupling
      for (const lease of result.leases) {
        expect(lease.isTreeCoupledTogether).toBe(true);
        expect(lease.childUnitIds.length).toBe(2);
      }

      // Verify LockOffDagInventorySolver confirmed booking protection
      const unitsProtect: PhysicalUnitNode[] = [
        {
          unitId: 'P-100',
          unitNumber: '100',
          categoryCode: 'CAT_PARENT',
          role: 'PARENT_COMPOSITE',
          childUnitIds: ['C-101', 'C-102'],
        },
        {
          unitId: 'C-101',
          unitNumber: '101',
          categoryCode: 'CAT_CHILD_A',
          role: 'CHILD_LEAF',
          parentUnitId: 'P-100',
        },
        {
          unitId: 'C-102',
          unitNumber: '102',
          categoryCode: 'CAT_CHILD_B',
          role: 'CHILD_LEAF',
          parentUnitId: 'P-100',
        },
      ];
      const invSolver = new LockOffDagInventorySolver(unitsProtect);
      const solProtect = invSolver.solveMaxRevenueAllocation([
        {
          bookingId: 'CONFIRMED-CHILD',
          categoryCode: 'CAT_CHILD_A',
          stayDates: ['2026-11-20'],
          nightlyRateTry: Money.from('1500.00', 'TRY'),
          isConfirmedCannotEvict: true,
        },
        {
          bookingId: 'HIGH-YIELD-PARENT',
          categoryCode: 'CAT_PARENT',
          stayDates: ['2026-11-20'],
          nightlyRateTry: Money.from('9000.00', 'TRY'),
        },
      ]);
      expect(
        solProtect.assignments.some((a) => a.bookingId === 'CONFIRMED-CHILD'),
      ).toBe(true);
      expect(solProtect.unassignedBookingIds).toContain('HIGH-YIELD-PARENT');
    });

    it('solves a 5-hop (6-unit) deep augmenting-path relocation chain via BFS without MAX_AUGMENT_DEPTH cutoff', () => {
      // U1..U6 all share category CAT_CHAIN, plus parent lock-off P1 over U1 to verify DAG closure checks
      const units: PhysicalUnitNode[] = [
        {
          unitId: 'P1',
          unitNumber: 'Suite-P1',
          categoryCode: 'CAT_PARENT',
          role: 'PARENT_COMPOSITE',
          childUnitIds: ['U1'],
        },
        { unitId: 'U1', unitNumber: '101', categoryCode: 'CAT_CHAIN', role: 'CHILD_LEAF', parentUnitId: 'P1' },
        { unitId: 'U2', unitNumber: '102', categoryCode: 'CAT_CHAIN', role: 'STANDALONE' },
        { unitId: 'U3', unitNumber: '103', categoryCode: 'CAT_CHAIN', role: 'STANDALONE' },
        { unitId: 'U4', unitNumber: '104', categoryCode: 'CAT_CHAIN', role: 'STANDALONE' },
        { unitId: 'U5', unitNumber: '105', categoryCode: 'CAT_CHAIN', role: 'STANDALONE' },
        { unitId: 'U6', unitNumber: '106', categoryCode: 'CAT_CHAIN', role: 'STANDALONE' },
      ];

      // Initial blocks force an exact 5-hop chain on shared date D_SHARED:
      // - R1 fits {U1, U2}; R2 fits {U1..U3}; R3 fits {U1..U4}; R4 fits {U1..U5}; R5 fits {U1..U6}; R_new fits ONLY {U1}
      const existingBlocks: UnitStayDateStatus[] = [
        // D_R1: U3..U6 blocked
        { unitId: 'U3', stayDate: 'D_R1', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        { unitId: 'U4', stayDate: 'D_R1', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        { unitId: 'U5', stayDate: 'D_R1', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        { unitId: 'U6', stayDate: 'D_R1', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        // D_R2: U4..U6 blocked
        { unitId: 'U4', stayDate: 'D_R2', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        { unitId: 'U5', stayDate: 'D_R2', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        { unitId: 'U6', stayDate: 'D_R2', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        // D_R3: U5..U6 blocked
        { unitId: 'U5', stayDate: 'D_R3', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        { unitId: 'U6', stayDate: 'D_R3', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        // D_R4: U6 blocked
        { unitId: 'U6', stayDate: 'D_R4', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        // D_NEW: U2..U6 blocked so R_new fits ONLY U1
        { unitId: 'U2', stayDate: 'D_NEW', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        { unitId: 'U3', stayDate: 'D_NEW', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        { unitId: 'U4', stayDate: 'D_NEW', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        { unitId: 'U5', stayDate: 'D_NEW', isFree: false, blockReason: 'MAINTENANCE_OOO' },
        { unitId: 'U6', stayDate: 'D_NEW', isFree: false, blockReason: 'MAINTENANCE_OOO' },
      ];

      const solver = new LockOffDagInventorySolver(units);
      const sol = solver.solveMaxRevenueAllocation(
        [
          { bookingId: 'R1', categoryCode: 'CAT_CHAIN', stayDates: ['D_SHARED', 'D_R1'], nightlyRateTry: Money.from('5000.00', 'TRY') },
          { bookingId: 'R2', categoryCode: 'CAT_CHAIN', stayDates: ['D_SHARED', 'D_R2'], nightlyRateTry: Money.from('4900.00', 'TRY') },
          { bookingId: 'R3', categoryCode: 'CAT_CHAIN', stayDates: ['D_SHARED', 'D_R3'], nightlyRateTry: Money.from('4800.00', 'TRY') },
          { bookingId: 'R4', categoryCode: 'CAT_CHAIN', stayDates: ['D_SHARED', 'D_R4'], nightlyRateTry: Money.from('4700.00', 'TRY') },
          { bookingId: 'R5', categoryCode: 'CAT_CHAIN', stayDates: ['D_SHARED', 'D_R5'], nightlyRateTry: Money.from('4600.00', 'TRY') },
          { bookingId: 'R_NEW', categoryCode: 'CAT_CHAIN', stayDates: ['D_SHARED', 'D_NEW'], nightlyRateTry: Money.from('1000.00', 'TRY') },
        ],
        existingBlocks,
      );

      expect(sol.unassignedBookingIds).toEqual([]);
      expect(sol.totalAssignedBookings).toBe(6);
      expect(sol.residualGraphAugmentingPathsCount).toBeGreaterThanOrEqual(1);
      const byBooking = new Map(
        sol.assignments.map((a) => [a.bookingId, a.assignedPhysicalUnitId]),
      );
      expect(byBooking.get('R_NEW')).toBe('U1');
      expect(byBooking.get('R1')).toBe('U2');
      expect(byBooking.get('R2')).toBe('U3');
      expect(byBooking.get('R3')).toBe('U4');
      expect(byBooking.get('R4')).toBe('U5');
      expect(byBooking.get('R5')).toBe('U6');
    });
  });

  // ==========================================================================
  // ENGINE 4: Completed-Month Child Age Pricing Engine
  // ==========================================================================
  describe('Engine 4: Completed-Month Child Pricing', () => {
    it('computes exact completed months with leap-year and month-end clamping', () => {
      // 1. Leap year Feb 29 birthdate evaluated in non-leap year Feb 28 -> completes 12 months exactly on Feb 28
      const mLeap = computeCompletedMonthsAge('2024-02-29', '2025-02-28');
      expect(mLeap).toBe(12);

      // 2. Month-end Jan 31 evaluated in leap year Feb 28 vs Feb 29
      const mJan31Feb28 = computeCompletedMonthsAge('2024-01-31', '2024-02-28');
      expect(mJan31Feb28).toBe(0); // Not completed yet in leap year (Feb has 29 days)

      const mJan31Feb29 = computeCompletedMonthsAge('2024-01-31', '2024-02-29');
      expect(mJan31Feb29).toBe(1); // Completed 1 full month on Feb 29

      // 3. Month-end Jan 31 evaluated in non-leap year Feb 28 -> completes 1 month on Feb 28
      const mNonLeap = computeCompletedMonthsAge('2023-01-31', '2023-02-28');
      expect(mNonLeap).toBe(1);

      // 4. Boundary test: 215 months (Child) vs 216 months (Adult)
      // Born 2006-05-15:
      // Evaluated on 2024-05-14: 17 years 364 days -> 215 completed months (Child)
      const mChildBoundary = computeCompletedMonthsAge('2006-05-15', '2024-05-14');
      expect(mChildBoundary).toBe(215);

      // Evaluated on 2024-05-15: 18th birthday -> 216 completed months (Adult)
      const mAdultBoundary = computeCompletedMonthsAge('2006-05-15', '2024-05-15');
      expect(mAdultBoundary).toBe(216);
    });

    it('enforces contiguous child bracket validation over [0, 215] months', () => {
      const validConfig = [
        { bracketCode: 'INFANT', minMonths: 0, maxMonths: 23, discountPercent: 1.00 },
        { bracketCode: 'CHILD_1', minMonths: 24, maxMonths: 83, discountPercent: 0.50 },
        { bracketCode: 'CHILD_2', minMonths: 84, maxMonths: 143, discountPercent: 0.30 },
        { bracketCode: 'TEENAGER', minMonths: 144, maxMonths: 215, discountPercent: 0.15 },
      ];

      expect(() => validateContiguousChildAgeBrackets(validConfig)).not.toThrow();

      // Non-contiguous gap (gap between 23 and 25)
      const gapConfig = [
        { bracketCode: 'INFANT', minMonths: 0, maxMonths: 23 },
        { bracketCode: 'CHILD_1', minMonths: 25, maxMonths: 215 },
      ];
      expect(() => validateContiguousChildAgeBrackets(gapConfig)).toThrowError(/Non-contiguous/);

      // Bracket doesn't end at 215
      const shortConfig = [
        { bracketCode: 'INFANT', minMonths: 0, maxMonths: 180 },
      ];
      expect(() => validateContiguousChildAgeBrackets(shortConfig)).toThrowError(/must end exactly at month 215/);
    });

    it('evaluates occupancy pricing supporting mid-stay birthday transitions and singleAdultOverride', () => {
      const config: RatePlanChildPricingConfig = {
        ratePlanCode: 'BAR_ALL_INC',
        ageReferenceRule: 'EACH_STAY_NIGHT',
        childOrderingRule: 'OLDEST_FIRST',
        singleAdultOverride: true,
        adultBaseRate: Money.from('3000.00', 'TRY'),
        brackets: [
          { bracketCode: 'INFANT', minMonths: 0, maxMonths: 23, discountPercent: 1.00 }, // Free
          { bracketCode: 'CHILD_1', minMonths: 24, maxMonths: 83, discountPercent: 0.50 }, // 50% off
          { bracketCode: 'CHILD_2', minMonths: 84, maxMonths: 215, discountPercent: 0.20 }, // 20% off
        ],
      };

      // 1. Single adult + 1 child with singleAdultOverride -> child billed as 2nd adult
      const rSingleParent = evaluateOccupancyChildPricing(config, {
        stayDate: '2026-07-01',
        arrivalDate: '2026-07-01',
        bookingDate: '2026-06-01',
        adultCount: 1,
        children: [{ guestId: 'c1', birthDate: '2020-07-01' }], // 6 years old
      });

      expect(rSingleParent.effectiveAdultCount).toBe(2);
      expect(rSingleParent.evaluatedChildren[0]?.billedAsAdult).toBe(true);

      // 2. Mid-stay birthday transition under EACH_STAY_NIGHT
      // Child born 2024-07-02 turns 24 months (transitions from INFANT 100% free to CHILD_1 50% pay) on 2026-07-02:
      const rNight1 = evaluateOccupancyChildPricing(config, {
        stayDate: '2026-07-01', // 23 months old
        arrivalDate: '2026-07-01',
        bookingDate: '2026-06-01',
        adultCount: 2,
        children: [{ guestId: 'c-bday', birthDate: '2024-07-02' }],
      });

      expect(rNight1.evaluatedChildren[0]?.completedMonths).toBe(23);
      expect(rNight1.evaluatedChildren[0]?.assignedBracketCode).toBe('INFANT');
      expect(rNight1.totalChildSupplementsMoney.isZero()).toBe(true); // 100% free

      const rNight2 = evaluateOccupancyChildPricing(config, {
        stayDate: '2026-07-02', // 24 months old! (Birthday)
        arrivalDate: '2026-07-01',
        bookingDate: '2026-06-01',
        adultCount: 2,
        children: [{ guestId: 'c-bday', birthDate: '2024-07-02' }],
      });

      expect(rNight2.evaluatedChildren[0]?.completedMonths).toBe(24);
      expect(rNight2.evaluatedChildren[0]?.assignedBracketCode).toBe('CHILD_1');
      // 50% discount on adult rate (3000 * 0.50 = 1500 TRY supplement)
      expect(rNight2.totalChildSupplementsMoney.amount.toString()).toBe('1500');

      // 3. Multi-night 7=6 Stay-Pay quote discounting cheapest night
      const stayDates7 = [
        '2026-07-01',
        '2026-07-02',
        '2026-07-03',
        '2026-07-04',
        '2026-07-05',
        '2026-07-06',
        '2026-07-07',
      ];
      const stayQuote = calculateMultiNightResortContractStayQuote(config, {
        stayDates: stayDates7,
        arrivalDate: '2026-07-01',
        bookingDate: '2026-06-01',
        adultCount: 2,
        children: [],
        stayPayOffer: { stayNights: 7, payNights: 6 },
      });
      expect(stayQuote.totalNights).toBe(7);
      expect(stayQuote.freeStayPayNightsCount).toBe(1);
      expect(stayQuote.stayPayDiscountGrossMoney.isPositive()).toBe(true);
    });
  });
});
