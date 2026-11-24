import { describe, it, expect, beforeEach, beforeAll, afterAll } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Money, Decimal, RationalShare } from '@panoptesh/kernel';
import {
  ensureTestAuthEnvironment,
  mintSignedTestStaffSession,
  TEST_PCI_VAULT_KEK,
} from '@panoptesh/kernel/testing';
import { MockVposAcquirerServer } from '../../../../tools/hil-hardware-simulators/src/hardware-daemon-simulators.js';
import {
  getSharedPostgresPoolDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { clearTestTenantOperationalStateAsync } from '@panoptesh/db/testing';
import {
  startPciTokenizationVaultDaemon,
  type PciTokenizationVaultDaemonHandle,
} from '@panoptesh/pci-tokenization-vault';
import {
  DirectCommissionFreeIbeController,
  DevremulkOwnerPortalController,
  InStayGuestWalletAndSpaController,
  createGuestOwnerSuperAppServer,
  resetLiveGuestOwnerSuperAppStore,
  upsertOwnerCredentialAsync,
  generateCryptoReservationPnr,
  type GuestOwnerSuperAppServer,
  type InventoryRoom,
} from '../index.js';

describe('apps/guest-owner-superapp — Guest & Devremülk Owner SuperApp Suite', () => {
  describe('1. DirectCommissionFreeIbeController (WEB-01..03 IBE Pricing & WAN Clamping)', () => {
    let ibe: DirectCommissionFreeIbeController;

    beforeEach(() => {
      ibe = new DirectCommissionFreeIbeController();
    });

    it('evaluates Completed-Month child-age pricing (0..215m) and exact 8-step hospitality waterfall', () => {
      const baseContractRate = Money.from('10000.00', 'TRY');

      // 2 Adults + 2 Children:
      // - Child 1: Birth 2025-05-12, stay 2026-11-12 -> 18 months old (infant bracket 0-23m: 100% free -> 0 TRY)
      // - Child 2: Birth 2022-11-12, stay 2026-11-12 -> 48 months old (bracket 24-71m: 50% discount -> 5,000 TRY)
      const quote = ibe.evaluateDirectBookingQuote({
        stayDate: '2026-11-12',
        arrivalDate: '2026-11-12',
        bookingDate: '2026-10-01',
        adultCount: 2,
        children: [
          { guestId: 'CH-INFANT', birthDate: '2025-05-12' },
          { guestId: 'CH-TODDLER', birthDate: '2022-11-12' },
        ],
        baseContractRate,
        earlyBirdDiscountPercent: new Decimal('0.10'), // 10% Early Bird
        campaignDiscountPercent: new Decimal('0.05'), // 5% Campaign
        kdvRate: new Decimal('0.10'), // 10% KDV
        kvRate: new Decimal('0.02'), // 2% Konaklama Vergisi
      });

      expect(quote.adultCount).toBe(2);
      expect(quote.evaluatedChildren.length).toBe(2);

      const infant = quote.evaluatedChildren[0]!;
      expect(infant.completedMonths).toBe(18);
      expect(infant.supplementAmount.equals(Money.zero('TRY'))).toBe(true);

      const toddler = quote.evaluatedChildren[1]!;
      expect(toddler.completedMonths).toBe(48);
      expect(toddler.supplementAmount.equals(Money.from('5000.00', 'TRY'))).toBe(true);

      expect(quote.childSupplementsTotal.equals(Money.from('5000.00', 'TRY'))).toBe(true);

      // Verify Waterfall math:
      // Step 1: Base rate = 10,000.00 TRY
      expect(quote.waterfall.step1BaseRate.equals(Money.from('10000.00', 'TRY'))).toBe(true);
      // Step 2: 10% Early Bird discount = 1,000.00 TRY (remaining: 9,000.00 TRY)
      expect(quote.waterfall.step2EarlyBirdDiscount.equals(Money.from('1000.00', 'TRY'))).toBe(true);
      // Step 3: 5% Campaign discount on 9,000.00 = 450.00 TRY (remaining: 8,550.00 TRY)
      expect(quote.waterfall.step3CampaignDiscount.equals(Money.from('450.00', 'TRY'))).toBe(true);
      // Step 4: Child supplement total = 5,000.00 TRY
      expect(quote.waterfall.step4ChildSupplementsTotal.equals(Money.from('5000.00', 'TRY'))).toBe(true);
      // Step 5: Net Accommodation Base = 8,550.00 + 5,000.00 = 13,550.00 TRY
      expect(quote.waterfall.step5NetAccommodationBase.equals(Money.from('13550.00', 'TRY'))).toBe(true);
      // Step 6: Konaklama Vergisi (2% on 13,550.00) = 271.00 TRY
      expect(quote.waterfall.step6KonaklamaVergisi.equals(Money.from('271.00', 'TRY'))).toBe(true);
      // Step 7: KDV (10% on 13,550.00) = 1,355.00 TRY
      expect(quote.waterfall.step7Kdv.equals(Money.from('1355.00', 'TRY'))).toBe(true);
      // Step 8: Gross Folio Total = 13,550.00 + 271.00 + 1,355.00 = 15,176.00 TRY
      expect(quote.waterfall.step8GrossFolioTotal.equals(Money.from('15176.00', 'TRY'))).toBe(true);
      expect(quote.waterfall.step8GrossFolioTotal.toKurus()).toBe(1517600n);
    });

    it('clamps inventory availability strictly to wan_partition_lease_owner === CLOUD during WAN partition', () => {
      const mockInventory: InventoryRoom[] = [
        { unitCode: 'VILLA-101', roomType: 'VILLA_DELUXE', baseRate: Money.from('12000.00', 'TRY'), wanPartitionLeaseOwner: 'CLOUD', isAvailable: true },
        { unitCode: 'VILLA-102', roomType: 'VILLA_DELUXE', baseRate: Money.from('12000.00', 'TRY'), wanPartitionLeaseOwner: 'CLOUD', isAvailable: true },
        { unitCode: 'VILLA-103', roomType: 'VILLA_DELUXE', baseRate: Money.from('12000.00', 'TRY'), wanPartitionLeaseOwner: 'CLOUD', isAvailable: true },
        { unitCode: 'VILLA-104', roomType: 'VILLA_DELUXE', baseRate: Money.from('12000.00', 'TRY'), wanPartitionLeaseOwner: 'CLOUD', isAvailable: true },
        { unitCode: 'VILLA-201', roomType: 'VILLA_PRESIDENTIAL', baseRate: Money.from('30000.00', 'TRY'), wanPartitionLeaseOwner: 'EDGE', isAvailable: true },
        { unitCode: 'VILLA-202', roomType: 'VILLA_PRESIDENTIAL', baseRate: Money.from('30000.00', 'TRY'), wanPartitionLeaseOwner: 'EDGE', isAvailable: true },
      ];

      // Normal conditions (online): all 6 available rooms can be sold
      const onlineResult = ibe.filterInventoryForIbe(mockInventory, false);
      expect(onlineResult.availableRooms.length).toBe(6);
      expect(onlineResult.clampedEdgeCount).toBe(0);
      expect(onlineResult.isPartitionClamped).toBe(false);

      // Fiber cut / WAN partition: only CLOUD-leased rooms available online (4 rooms)
      const partitionedResult = ibe.filterInventoryForIbe(mockInventory, true);
      expect(partitionedResult.availableRooms.length).toBe(4);
      expect(partitionedResult.clampedEdgeCount).toBe(2);
      expect(partitionedResult.isPartitionClamped).toBe(true);
      expect(partitionedResult.availableRooms.every((r) => r.wanPartitionLeaseOwner === 'CLOUD')).toBe(true);
    });
  });

  describe('2. DevremulkOwnerPortalController (APP-04, TS-05, TS-06, TS-08)', () => {
    let portal: DevremulkOwnerPortalController;

    beforeEach(() => {
      portal = new DevremulkOwnerPortalController();
    });

    it('calculates deeded Tapu share (1/24 statutory period co-ownership & 1/10,800 arsa payı under Law 634 KMK Art. 57/59) and Dönem Takvimi arrival dates (min 15 days)', () => {
      // 1. Statutory Tapulu Devremülk (default regime: min 15 days, max 24 periods per year)
      const deed = portal.getDeededTapuShare('OWNER-AYDIN-01', 'VILLA-303', 10);

      expect(deed.periodCoOwnerShare.equals(RationalShare.periodCoOwner())).toBe(true);
      expect(deed.periodCoOwnerShare.toString()).toBe('1/24');

      expect(deed.resortArsaPayiShare.equals(RationalShare.tapuUnitShare(10800n))).toBe(true);
      expect(deed.resortArsaPayiShare.toString()).toBe('1/10800');
      expect(deed.contractRegime).toBe('TAPULU_DEVREMULK');
      expect(deed.annualPeriods).toBe(24);

      // Check Dönem Takvimi dates for Period 10 of Year 2026 (defaults to 15-day period)
      const periodDates = portal.calculatePeriodDates(2026, 10);
      expect(periodDates.year).toBe(2026);
      expect(periodDates.weekNumber).toBe(10);
      expect(periodDates.arrivalDate).toBeDefined();
      expect(periodDates.departureDate).toBeDefined();

      const arrDate = new Date(periodDates.arrivalDate);
      const depDate = new Date(periodDates.departureDate);
      // Must be 15 days difference minus 4 hours (14:00 check-in to 10:00 check-out)
      const diffHours = (depDate.getTime() - arrDate.getTime()) / 3600000;
      expect(diffHours).toBe(15 * 24 - 4); // 356 hours

      // 2. Enforces Law 634 KMK Art. 59: Minimum 15 days for TAPULU_DEVREMULK
      expect(() => {
        portal.getDeededTapuShare('OWNER-AYDIN-01', 'VILLA-303', 28, {
          annualPeriods: 52,
          contractRegime: 'TAPULU_DEVREMULK',
        });
      }).toThrow(/KMK_ART59_MIN_15_DAYS_VIOLATION/);

      expect(() => {
        portal.calculatePeriodDates(2026, 28, 7, 'TAPULU_DEVREMULK');
      }).toThrow(/KMK_ART59_MIN_15_DAYS_VIOLATION/);

      // 3. Contractual Devre Tatil (TKHK Art. 50: 52 weekly periods)
      const deedTatil = portal.getDeededTapuShare('OWNER-AYDIN-01', 'VILLA-303', 28, {
        annualPeriods: 52,
        contractRegime: 'DEVRE_TATIL',
      });
      expect(deedTatil.periodCoOwnerShare.toString()).toBe('1/52');
      expect(deedTatil.resortArsaPayiShare.toString()).toBe('1/23400');
      expect(deedTatil.contractRegime).toBe('DEVRE_TATIL');

      const datesTatil = portal.calculatePeriodDates(2026, 28, 7, 'DEVRE_TATIL');
      const diffHoursTatil = (new Date(datesTatil.departureDate).getTime() - new Date(datesTatil.arrivalDate).getTime()) / 3600000;
      expect(diffHoursTatil).toBe(7 * 24 - 4); // 164 hours
    });

    it('enforces 634 KMK Aidat Balance calculation with statutory 5% monthly penalty on overdue Senet notes', () => {
      const ownerId = 'OWNER-KARA-55';

      // 1. Current unpaid note (Due in future: 2026-12-01)
      portal.registerSenetNote({
        senetId: 'SENET-2026-12',
        ownerId,
        dueDate: '2026-12-01',
        principal: Money.from('20000.00', 'TRY'),
        status: 'UNPAID',
      });

      // 2. Overdue note (Due 2 months ago: 2026-09-01)
      portal.registerSenetNote({
        senetId: 'SENET-2026-09-OVERDUE',
        ownerId,
        dueDate: '2026-09-01',
        principal: Money.from('10000.00', 'TRY'),
        status: 'UNPAID',
      });

      // Evaluate as of 2026-11-01 (approx 2 months late on second note)
      const summary = portal.calculateAidatBalanceWithInterest(ownerId, '2026-11-01');

      expect(summary.overdueNotesCount).toBe(1);
      expect(summary.totalUnpaidPrincipal.equals(Money.from('30000.00', 'TRY'))).toBe(true);

      // Overdue note: 10,000.00 TRY * (5% * 2 months = 10%) = 1,000.00 TRY penalty
      expect(summary.totalStatutoryPenalty.equals(Money.from('1000.00', 'TRY'))).toBe(true);
      // Total due = 30,000.00 + 1,000.00 = 31,000.00 TRY
      expect(summary.totalOutstandingDue.equals(Money.from('31000.00', 'TRY'))).toBe(true);
    });

    it('validates timeshare exchange proposals (T31) and enforces seasonal hierarchy', () => {
      const proposal = portal.submitExchangeProposal({
        proposalId: 'EXCH-PROP-001',
        ownerId: 'OWNER-SERKAN',
        depositedPeriod: {
          unitCode: 'VILLA-202',
          year: 2026,
          weekNumber: 15,
          seasonTier: 'BLUE',
        },
        requestedSeasonTier: 'RED',
        requestedUnitType: 'VILLA_DELUXE',
      });

      expect(proposal.status).toBe('SUBMITTED');

      // Attempting to match BLUE week directly with RED week without upgrade throws error
      expect(() => {
        portal.matchExchangeProposal('EXCH-PROP-001', {
          unitCode: 'VILLA-104',
          year: 2026,
          weekNumber: 30,
          seasonTier: 'RED',
        });
      }).toThrow(/Cannot exchange BLUE week for higher tier RED week without supplement/);

      // Matching BLUE week with another BLUE week succeeds
      const matched = portal.matchExchangeProposal('EXCH-PROP-001', {
        unitCode: 'VILLA-108',
        year: 2026,
        weekNumber: 18,
        seasonTier: 'BLUE',
      });
      expect(matched.status).toBe('MATCHED');
    });

    it('generates Rental Pool Tri-Party Aidat Mahsup statement with exact kuruş waterfall offset and 193 GVK Art. 70/94 20% Stopaj', () => {
      // Scenario A: Natural Person Owner (Gerçek Kişi) — Net rental income > Aidat (surplus paid out)
      const statementSurplus = portal.generateAidatMahsupStatement({
        statementId: 'MAHSUP-STMT-01',
        ownerId: 'OWNER-SELIM',
        unitCode: 'VILLA-101',
        grossRentalIncome: Money.from('100000.00', 'TRY'),
        outstandingAidat: Money.from('25000.00', 'TRY'),
        operatorFeeRatio: new Decimal('0.30'), // 30% operator fee, 70% owner
      });

      expect(statementSurplus.operatorFee.equals(Money.from('30000.00', 'TRY'))).toBe(true);
      expect(statementSurplus.operatorCommissionKdv.equals(Money.from('6000.00', 'TRY'))).toBe(true); // 20% KDV
      expect(statementSurplus.ownerNetRentalIncome.equals(Money.from('70000.00', 'TRY'))).toBe(true);

      // Statutory 20% Stopaj under GVK Art. 94/5-a (Muhtasar Code 041)
      expect(statementSurplus.stopajWithheldMoney.equals(Money.from('14000.00', 'TRY'))).toBe(true);
      expect(statementSurplus.ownerAfterStopajIncome.equals(Money.from('56000.00', 'TRY'))).toBe(true);

      // 56,000 TRY after-stopaj > 25,000 TRY Aidat -> full aidat cleared
      expect(statementSurplus.mahsupOffsetApplied.equals(Money.from('25000.00', 'TRY'))).toBe(true);
      expect(statementSurplus.remainingAidatDue.equals(Money.zero('TRY'))).toBe(true);
      expect(statementSurplus.netPayoutToOwner.equals(Money.from('45000.00', 'TRY'))).toBe(true); // Pre-tax surplus
      expect(statementSurplus.netPayoutAfterStopajToOwner.equals(Money.from('31000.00', 'TRY'))).toBe(true); // 56,000 - 25,000

      // Gider Pusulası (VUK Art. 234)
      expect(statementSurplus.giderPusulasiDocument).toBeDefined();
      expect(statementSurplus.giderPusulasiDocument?.vukBasis).toBe('VUK_ART_234_GIDER_PUSULASI');
      expect(statementSurplus.giderPusulasiDocument?.gvkBasis).toBe('GVK_ART_94_5A_STOPAJ_20_PCT');
      expect(statementSurplus.giderPusulasiDocument?.muhtasarCode).toBe('041');
      expect(statementSurplus.giderPusulasiDocument?.grossEntitlementMoney.equals(Money.from('70000.00', 'TRY'))).toBe(true);
      expect(statementSurplus.giderPusulasiDocument?.stopajTaxWithheldMoney.equals(Money.from('14000.00', 'TRY'))).toBe(true);
      expect(statementSurplus.giderPusulasiDocument?.netEntitlementMoney.equals(Money.from('56000.00', 'TRY'))).toBe(true);

      // Scenario B: Natural Person Owner — Net rental income < Aidat (remaining Aidat balance)
      const statementDeficit = portal.generateAidatMahsupStatement({
        statementId: 'MAHSUP-STMT-02',
        ownerId: 'OWNER-HAKAN',
        unitCode: 'VILLA-102',
        grossRentalIncome: Money.from('20000.00', 'TRY'),
        outstandingAidat: Money.from('25000.00', 'TRY'),
        operatorFeeRatio: new Decimal('0.30'),
      });

      // Gross 70% = 14,000.00 TRY; 20% Stopaj = 2,800.00 TRY; Net after Stopaj = 11,200.00 TRY
      expect(statementDeficit.ownerNetRentalIncome.equals(Money.from('14000.00', 'TRY'))).toBe(true);
      expect(statementDeficit.stopajWithheldMoney.equals(Money.from('2800.00', 'TRY'))).toBe(true);
      expect(statementDeficit.ownerAfterStopajIncome.equals(Money.from('11200.00', 'TRY'))).toBe(true);
      expect(statementDeficit.mahsupOffsetApplied.equals(Money.from('11200.00', 'TRY'))).toBe(true);
      expect(statementDeficit.remainingAidatDue.equals(Money.from('13800.00', 'TRY'))).toBe(true);
      expect(statementDeficit.netPayoutToOwner.equals(Money.zero('TRY'))).toBe(true);
      expect(statementDeficit.netPayoutAfterStopajToOwner.equals(Money.zero('TRY'))).toBe(true);

      // Scenario C: Corporate Owner (Tüzel Kişi Mükellef) — Commercial invoice with no Stopaj
      const statementCorporate = portal.generateAidatMahsupStatement({
        statementId: 'MAHSUP-STMT-03',
        ownerId: 'CORP-TURIZM-AS',
        unitCode: 'VILLA-103',
        grossRentalIncome: Money.from('20000.00', 'TRY'),
        outstandingAidat: Money.from('25000.00', 'TRY'),
        operatorFeeRatio: new Decimal('0.30'),
        ownerTaxStatus: 'CORPORATE_MUKELLEF',
      });

      expect(statementCorporate.ownerTaxStatus).toBe('CORPORATE_MUKELLEF');
      expect(statementCorporate.ownerNetRentalIncome.equals(Money.from('14000.00', 'TRY'))).toBe(true);
      expect(statementCorporate.stopajWithheldMoney.equals(Money.zero('TRY'))).toBe(true);
      expect(statementCorporate.ownerAfterStopajIncome.equals(Money.from('14000.00', 'TRY'))).toBe(true);
      expect(statementCorporate.mahsupOffsetApplied.equals(Money.from('14000.00', 'TRY'))).toBe(true);
      expect(statementCorporate.remainingAidatDue.equals(Money.from('11000.00', 'TRY'))).toBe(true);
      expect(statementCorporate.giderPusulasiDocument).toBeUndefined();
    });

    it('tallies cryptographic KMK assembly voting weighted by Arsa Payı and checks double-majority quorum', () => {
      const agendaId = 'AGENDA-2027-THERMAL-FACILITY-RENOVATION';

      // 4 Owners cast ballots:
      // Owner 1: 30/100 share -> KABUL
      portal.castAssemblyBallot({
        ballotId: 'BAL-01',
        ownerId: 'OWNER-1',
        agendaItemId: agendaId,
        vote: 'KABUL',
        arsaPayi: new RationalShare(30n, 100n),
      });

      // Owner 2: 25/100 share -> KABUL
      portal.castAssemblyBallot({
        ballotId: 'BAL-02',
        ownerId: 'OWNER-2',
        agendaItemId: agendaId,
        vote: 'KABUL',
        arsaPayi: new RationalShare(25n, 100n),
      });

      // Owner 3: 20/100 share -> RED
      portal.castAssemblyBallot({
        ballotId: 'BAL-03',
        ownerId: 'OWNER-3',
        agendaItemId: agendaId,
        vote: 'RED',
        arsaPayi: new RationalShare(20n, 100n),
      });

      // Owner 4: 10/100 share -> CEKIMSER
      portal.castAssemblyBallot({
        ballotId: 'BAL-04',
        ownerId: 'OWNER-4',
        agendaItemId: agendaId,
        vote: 'CEKIMSER',
        arsaPayi: new RationalShare(10n, 100n),
      });

      // Tally for 4 total resort owners
      // Kabul count: 2 (not > 4/2 = 2, so headcount majority not met if need strictly > 50%)
      const tally4 = portal.tallyAssemblyVote(agendaId, 4);
      expect(tally4.totalKabulOwners).toBe(2);
      expect(tally4.totalRedOwners).toBe(1);
      expect(tally4.totalCekimserOwners).toBe(1);
      // Kabul Arsa Payı = 30/100 + 25/100 = 55/100 (55% > 50%)
      expect(tally4.totalKabulArsaPayi.equals(new RationalShare(55n, 100n))).toBe(true);
      expect(tally4.isArsaPayiMajorityMet).toBe(true);
      expect(tally4.isHeadcountMajorityMet).toBe(false); // 2 is not > 2
      expect(tally4.isMotionPassed).toBe(false);
      expect(tally4.cappedOwnersCount).toBe(0);
      expect(tally4.cappedProxiesCount).toBe(0);
      expect(tally4.excludedBoardConflictBallots).toBe(0);

      // Now consider a scenario with 3 total owners participating where 2 vote KABUL (2 > 1.5):
      const tally3 = portal.tallyAssemblyVote(agendaId, 3);
      expect(tally3.isHeadcountMajorityMet).toBe(true);
      expect(tally3.isArsaPayiMajorityMet).toBe(true);
      expect(tally3.isMotionPassed).toBe(true);
    });

    it('enforces Law 634 KMK Art. 31/1 1/3 single-owner voting cap, preventing 45% owner from passing unilateral resolution', () => {
      const agendaId = 'AGENDA-MAJORITY-OWNER-CAP-CHECK';

      // Dominant Owner holds 45% (45/100) of Arsa Payı and votes KABUL
      portal.castAssemblyBallot({
        ballotId: 'BAL-DOM-01',
        ownerId: 'DOMINANT-OWNER',
        agendaItemId: agendaId,
        vote: 'KABUL',
        arsaPayi: new RationalShare(45n, 100n),
      });

      // Minor Owner 1 holds 20/100 and votes RED
      portal.castAssemblyBallot({
        ballotId: 'BAL-MIN-01',
        ownerId: 'MINOR-OWNER-1',
        agendaItemId: agendaId,
        vote: 'RED',
        arsaPayi: new RationalShare(20n, 100n),
      });

      // Minor Owner 2 holds 20/100 and votes RED
      portal.castAssemblyBallot({
        ballotId: 'BAL-MIN-02',
        ownerId: 'MINOR-OWNER-2',
        agendaItemId: agendaId,
        vote: 'RED',
        arsaPayi: new RationalShare(20n, 100n),
      });

      // Tally with 3 total owners:
      // Dominant owner's 45% is capped at 1/3 (33.333...%) under KMK Art. 31/1
      const tally = portal.tallyAssemblyVote(agendaId, 3);

      expect(tally.cappedOwnersCount).toBe(1);
      // Kabul Arsa Payı is capped at exactly 1/3
      expect(tally.totalKabulArsaPayi.equals(RationalShare.from(1n, 3n))).toBe(true);
      // Red Arsa Payı = 20/100 + 20/100 = 40/100 = 2/5 (40%)
      expect(tally.totalRedArsaPayi.equals(RationalShare.from(40n, 100n))).toBe(true);
      // Red (40%) > Kabul (33.33%), so Arsa Payı majority is NOT met
      expect(tally.isArsaPayiMajorityMet).toBe(false);
      expect(tally.isHeadcountMajorityMet).toBe(false); // 1 is not > 1.5
      expect(tally.isMotionPassed).toBe(false);
    });

    it('enforces Law 634 KMK Art. 31/4 Proxy Caps: max 2 proxy votes for <= 40 units and max 5% (1/20) for > 40 units', () => {
      // 1. Small property (<= 40 owners): Single proxy cannot represent more than 2 owners
      const smallAgenda = 'AGENDA-PROXY-SMALL-BUILDING';
      const proxyId = 'PROXY-AVUKAT-AHMET';

      portal.castAssemblyBallot({
        ballotId: 'BAL-PRX-01',
        ownerId: 'OWNER-SMALL-1',
        agendaItemId: smallAgenda,
        vote: 'KABUL',
        arsaPayi: new RationalShare(5n, 100n),
        proxyOwnerId: proxyId,
      });

      portal.castAssemblyBallot({
        ballotId: 'BAL-PRX-02',
        ownerId: 'OWNER-SMALL-2',
        agendaItemId: smallAgenda,
        vote: 'KABUL',
        arsaPayi: new RationalShare(5n, 100n),
        proxyOwnerId: proxyId,
      });

      // 3rd proxy ballot for the same proxy in a 20-unit building exceeds KMK 31/4 max 2 cap
      portal.castAssemblyBallot({
        ballotId: 'BAL-PRX-03',
        ownerId: 'OWNER-SMALL-3',
        agendaItemId: smallAgenda,
        vote: 'KABUL',
        arsaPayi: new RationalShare(5n, 100n),
        proxyOwnerId: proxyId,
      });

      const smallTally = portal.tallyAssemblyVote(smallAgenda, 20);
      expect(smallTally.cappedProxiesCount).toBe(1);
      // Only 2 proxy ballots counted, 3rd ballot excluded
      expect(smallTally.totalBallotsCast).toBe(2);
      expect(smallTally.totalKabulOwners).toBe(2);
      expect(smallTally.totalKabulArsaPayi.equals(new RationalShare(10n, 100n))).toBe(true);

      // 2. Large resort (> 40 units, e.g. 100 units): Proxy cannot represent > 5% (1/20)
      const largeAgenda = 'AGENDA-PROXY-LARGE-RESORT';
      const largeProxyId = 'PROXY-YONETICI-MEHMET';

      portal.castAssemblyBallot({
        ballotId: 'BAL-LG-01',
        ownerId: 'OWNER-LG-1',
        agendaItemId: largeAgenda,
        vote: 'KABUL',
        arsaPayi: new RationalShare(6n, 100n), // 6% > 5%
        proxyOwnerId: largeProxyId,
      });

      portal.castAssemblyBallot({
        ballotId: 'BAL-LG-02',
        ownerId: 'OWNER-LG-2',
        agendaItemId: largeAgenda,
        vote: 'KABUL',
        arsaPayi: new RationalShare(4n, 100n), // 4%
        proxyOwnerId: largeProxyId,
      });

      // Total represented = 10% (10/100), exceeding 5% (1/20)
      const largeTally = portal.tallyAssemblyVote(largeAgenda, 100);
      expect(largeTally.cappedProxiesCount).toBe(1);
      // Capped at exactly 1/20 (5%)
      expect(largeTally.totalKabulArsaPayi.equals(RationalShare.from(1n, 20n))).toBe(true);
    });

    it('enforces Law 634 KMK Art. 31/3 Board Discharge (İbra) conflict-of-interest exclusion', () => {
      const ibraAgenda = 'AGENDA-2026-BOARD-FINANCIAL-DISCHARGE';

      // Board Member votes KABUL on their own discharge
      portal.castAssemblyBallot({
        ballotId: 'BAL-BOARD-01',
        ownerId: 'BOARD-PRESIDENT-KEMAL',
        agendaItemId: ibraAgenda,
        vote: 'KABUL',
        arsaPayi: new RationalShare(20n, 100n),
        isBoardMember: true,
      });

      // Regular Owner 1 votes KABUL
      portal.castAssemblyBallot({
        ballotId: 'BAL-REG-01',
        ownerId: 'REGULAR-OWNER-1',
        agendaItemId: ibraAgenda,
        vote: 'KABUL',
        arsaPayi: new RationalShare(25n, 100n),
        isBoardMember: false,
      });

      // Regular Owner 2 votes RED
      portal.castAssemblyBallot({
        ballotId: 'BAL-REG-02',
        ownerId: 'REGULAR-OWNER-2',
        agendaItemId: ibraAgenda,
        vote: 'RED',
        arsaPayi: new RationalShare(25n, 100n),
        isBoardMember: false,
      });

      // 1. Tally with BOARD_DISCHARGE_IBRA: Board member's ballot is excluded
      const ibraTally = portal.tallyAssemblyVote(ibraAgenda, 3, {
        agendaType: 'BOARD_DISCHARGE_IBRA',
      });

      expect(ibraTally.excludedBoardConflictBallots).toBe(1);
      expect(ibraTally.totalBallotsCast).toBe(2);
      expect(ibraTally.totalKabulOwners).toBe(1); // Only regular owner 1
      expect(ibraTally.totalRedOwners).toBe(1);
      expect(ibraTally.totalKabulArsaPayi.equals(new RationalShare(25n, 100n))).toBe(true); // Excludes board's 20/100
      expect(ibraTally.isMotionPassed).toBe(false);

      // 2. Tally with STANDARD agenda: Board member's ballot is included
      const standardTally = portal.tallyAssemblyVote(ibraAgenda, 3, {
        agendaType: 'STANDARD',
      });

      expect(standardTally.excludedBoardConflictBallots).toBe(0);
      expect(standardTally.totalBallotsCast).toBe(3);
      expect(standardTally.totalKabulOwners).toBe(2);
      expect(standardTally.totalKabulArsaPayi.equals(new RationalShare(45n, 100n))).toBe(true);
    });
  });

  describe('3. InStayGuestWalletAndSpaController (APP-02, APP-05, KSK-01, GX-10)', () => {
    let walletSpa: InStayGuestWalletAndSpaController;

    beforeEach(() => {
      walletSpa = new InStayGuestWalletAndSpaController();
    });

    it('generates 1-tap wristband top-up nudge when balance is below threshold and executes top-up', () => {
      const guestId = 'GST-CANER-ERK';
      const wallet = walletSpa.createWallet({
        guestId,
        wristbandCardUid: '04:77:88:99:AA:BB:CC',
        initialBalance: Money.from('240.00', 'TRY'),
        lowBalanceThreshold: Money.from('500.00', 'TRY'),
      });
      expect(wallet.currentBalance.toKurus()).toBe(24000n);

      // Nudge generated because 240.00 < 500.00 TRY
      const nudge = walletSpa.checkBalanceAndGenerateNudge(guestId);
      expect(nudge).toBeDefined();
      expect(nudge?.currentBalance.equals(Money.from('240.00', 'TRY'))).toBe(true);
      expect(nudge?.nudgeMessage).toContain('Your thermal wristband balance is 240.00 TRY');

      // Guest performs 1-tap 2,500.00 TRY top-up
      const topUpResult = walletSpa.topUpWristband({
        guestId,
        topUpAmount: Money.from('2500.00', 'TRY'),
        paymentToken: 'tok_applepay_99812',
      });

      expect(topUpResult.wallet.currentBalance.equals(Money.from('2740.00', 'TRY'))).toBe(true);

      // Subsequent nudge check returns undefined because 2,740.00 >= 500.00 TRY
      const nudgeAfter = walletSpa.checkBalanceAndGenerateNudge(guestId);
      expect(nudgeAfter).toBeUndefined();
    });

    it('queues thermal spa slot booking as PENDING_EDGE_CONFIRMATION during property WAN partition', () => {
      const req = {
        bookingId: 'SPA-BOOKING-99',
        guestId: 'GST-MELISSA',
        slotDate: '2026-11-13',
        startTime: '10:00',
        endTime: '11:30',
        facilityType: 'AILE_BANYOSU_PRIVATE_THERMAL_POOL' as const,
        roomId: 'SUITE_FAMILY_BATH_03',
        guestGender: 'COUPLE' as const,
      };

      // When WAN is partitioned (fiber cut), booking is queued with status PENDING_EDGE_CONFIRMATION
      const partitionedBooking = walletSpa.bookSpaSlot(req, true);
      expect(partitionedBooking.status).toBe('PENDING_EDGE_CONFIRMATION');
      expect(partitionedBooking.isWanPartitioned).toBe(true);
      expect(partitionedBooking.message).toContain('PENDING_EDGE_CONFIRMATION');

      // When WAN is online, booking is immediately confirmed
      const onlineBooking = walletSpa.bookSpaSlot(
        { ...req, bookingId: 'SPA-BOOKING-100' },
        false,
      );
      expect(onlineBooking.status).toBe('CONFIRMED');
      expect(onlineBooking.isWanPartitioned).toBe(false);
    });

    it('enforces Law 6563 İYS preference updates with digital SHA-256 audit trail', () => {
      const pref = walletSpa.updateIysPreference({
        guestId: 'GST-VOLKAN',
        channel: 'SMS',
        status: 'ONAY',
        source: 'MOBILE_SUPERAPP',
        ipAddress: '176.240.12.88',
        timestamp: '2026-11-12T12:00:00.000Z',
      });

      expect(pref.channel).toBe('SMS');
      expect(pref.status).toBe('ONAY');
      expect(pref.auditHash).toBeDefined();
      expect(pref.auditHash.length).toBe(64); // SHA-256 hex string length

      const prefs = walletSpa.getIysPreferences('GST-VOLKAN');
      expect(prefs.length).toBe(1);
      expect(prefs[0]?.status).toBe('ONAY');
    });
  });

  describe('4. Wave 60 Real 5D Thermal Bath Solver & Official PDF 1.4 Statement Downloads', () => {
    let server: GuestOwnerSuperAppServer;
    let baseUrl: string;
    let vposServer: MockVposAcquirerServer;
    let pciVaultHandle: PciTokenizationVaultDaemonHandle;
    let cookieHeader: { Cookie: string };
    let authJsonHeaders: Record<string, string>;
    let pciServiceToken: string;

    beforeAll(async () => {
      const authEnv = ensureTestAuthEnvironment();
      pciServiceToken = authEnv.pciServiceToken;
      const gmCookie = mintSignedTestStaffSession({}, authEnv.sessionHmacSecret);
      cookieHeader = { Cookie: gmCookie };
      authJsonHeaders = { 'Content-Type': 'application/json', Cookie: gmCookie };

      await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'wave60-tenant');
      vposServer = new MockVposAcquirerServer();
      const vposUrl = await vposServer.start('127.0.0.1', 0);
      pciVaultHandle = await startPciTokenizationVaultDaemon({
        host: '127.0.0.1',
        port: 0,
        masterKek: TEST_PCI_VAULT_KEK,
        serviceAuthToken: pciServiceToken,
        vposConfig: { gatewayUrl: vposUrl },
        disableDiskStore: true,
      });
      server = createGuestOwnerSuperAppServer({
        tenantId: 'wave60-tenant',
        sessionHmacSecret: authEnv.sessionHmacSecret,
        hardwareDaemons: { pciVaultUrl: pciVaultHandle.url, pciServiceToken },
      });
      await new Promise<void>((resolvePromise) => {
        server.listen(0, '127.0.0.1', () => {
          const addr = server.address() as AddressInfo;
          baseUrl = `http://127.0.0.1:${addr.port}`;
          resolvePromise();
        });
      });
    });

    afterAll(async () => {
      await new Promise<void>((resolvePromise, reject) => {
        server.close((err) => (err ? reject(err) : resolvePromise()));
      });
      await pciVaultHandle.stop();
      await vposServer.stop();
      await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'wave60-tenant');
    });

    beforeEach(async () => {
      await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'wave60-tenant');
      resetLiveGuestOwnerSuperAppStore('wave60-tenant');
    });

    it('POST /api/superapp/book-thermal-bath books a thermal family bath slot, validates 25m turnaround & geothermal header concurrency, charges the guest folio in exact Money arithmetic, and rejects duplicate overlapping bookings of the same (bathSuiteId, slotWindow) with HTTP 409', async () => {
      const res1 = await fetch(`${baseUrl}/api/superapp/book-thermal-bath?tenantId=wave60-tenant`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          bathSuiteId: 'SLOT-BATH-10',
          suiteName: 'Sultan Aile Banyosu #1',
          slotWindow: '10:00 - 11:30',
          guestName: 'Prof. Dr. İrem Çelik',
          roomNumber: 'Thermal Suite 402',
          priceTry: '1200.00',
          guestsCount: 4,
        }),
      });

      expect(res1.status).toBe(200);
      const data1 = (await res1.json()) as {
        ok: boolean;
        bookingId: string;
        bathSuiteId: string;
        suiteName: string;
        slotWindow: string;
        turnaroundMinutes: number;
        hydroSanitizationRequired: boolean;
        geothermalHeaderValidated: boolean;
        chargedTry: string;
        updatedFolioBalanceTry: string;
      };

      expect(data1.ok).toBe(true);
      expect(data1.bathSuiteId).toBe('SLOT-BATH-10');
      expect(data1.suiteName).toBe('Sultan Aile Banyosu #1');
      expect(data1.slotWindow).toBe('10:00 - 11:30');
      expect(data1.turnaroundMinutes).toBe(25);
      expect(data1.hydroSanitizationRequired).toBe(true);
      expect(data1.geothermalHeaderValidated).toBe(true);
      expect(data1.chargedTry).toBe('1200.00');
      // 4050.00 initial + 1200.00 thermal bath charge = 5250.00 TRY
      expect(data1.updatedFolioBalanceTry).toBe('5250.00');

      // Duplicate overlapping booking of the same (bathSuiteId, slotWindow) must be rejected with HTTP 409
      const resDup = await fetch(`${baseUrl}/api/superapp/book-thermal-bath?tenantId=wave60-tenant`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          bathSuiteId: 'SLOT-BATH-10',
          suiteName: 'Sultan Aile Banyosu #1',
          slotWindow: '10:00 - 11:30',
          guestName: 'Prof. Dr. İrem Çelik',
          roomNumber: 'Thermal Suite 402',
          priceTry: '1200.00',
          guestsCount: 4,
        }),
      });

      expect(resDup.status).toBe(409);
      const dupJson = (await resDup.json()) as {
        ok: boolean;
        error: string;
        bathSuiteId: string;
        slotWindow: string;
      };
      expect(dupJson.ok).toBe(false);
      expect(dupJson.error).toBe('SLOT_ALREADY_BOOKED_GIST_EXCLUSION');
      expect(dupJson.bathSuiteId).toBe('SLOT-BATH-10');
      expect(dupJson.slotWindow).toBe('10:00 - 11:30');

      // Verify bridge telemetry emitted SUPERAPP_THERMAL_BATH_BOOKED
      const bridgeRes = await fetch(`${baseUrl}/api/bridge/events`, { headers: cookieHeader });
      const bridgeJson = (await bridgeRes.json()) as {
        events: Array<{ eventType: string; payload: Record<string, unknown> }>;
      };
      expect(bridgeJson.events.some((e) => e.eventType === 'SUPERAPP_THERMAL_BATH_BOOKED')).toBe(true);
    });

    it('GET /api/superapp/documents/pdf?type=GIDER_PUSULASI_041 returns HTTP 200 with content-type: application/pdf and valid %PDF-1.4 binary bytes with /Differences Turkish glyph encoding', async () => {
      const pdfRes = await fetch(
        `${baseUrl}/api/superapp/documents/pdf?type=GIDER_PUSULASI_041&tenantId=wave60-tenant`,
        { headers: cookieHeader },
      );
      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers.get('content-type')).toContain('application/pdf');
      expect(pdfRes.headers.get('x-panoptesh-pdf-encoding')).toBe('WINANSI_TR_ISO8859_9_DIFFERENCES');

      const pdfBytes = Buffer.from(await pdfRes.arrayBuffer());
      const pdfText = pdfBytes.toString('utf-8');
      expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
      expect(pdfText).toContain('/BaseEncoding /WinAnsiEncoding');
      expect(pdfText).toContain(
        '/Differences [ 208 /Gbreve 221 /Idotaccent 222 /Scedilla 240 /gbreve 253 /dotlessi 254 /scedilla 199 /Ccedilla 231 /ccedilla 214 /Odieresis 246 /odieresis 220 /Udieresis 252 /udieresis ]',
      );
      expect(pdfText).toContain('1/10800 Arsa Payı');
      expect(pdfText).toContain('DÖNEM-K-10');
      expect(pdfText).toContain('041');
      expect(pdfText.trimEnd().endsWith('%%EOF')).toBe(true);

      // Verify SSR HTML renders PDF download buttons and book-bath-slot action
      const htmlRes = await fetch(`${baseUrl}/?tenantId=wave60-tenant`, { headers: cookieHeader });
      const html = await htmlRes.text();
      expect(html).toContain('data-testid="superapp-download-folio-pdf"');
      expect(html).toContain('data-testid="superapp-download-gider-pusulasi-pdf"');
      expect(html).toContain('data-action="book-bath-slot"');
      expect(html).toContain('/api/superapp/book-thermal-bath');
    });

    it('POST /api/superapp/express-checkout settles store.folioBalanceTry to 0.00 on the server, appends settlement credit line to store.folioItems, emits SUPERAPP_EXPRESS_CHECKOUT_COMPLETED, and subsequent GET / renders 0.00 TRY from server state', async () => {
      // Initial state check
      const initialLiveRes = await fetch(`${baseUrl}/api/superapp/live-state?tenantId=wave60-tenant`, {
        headers: cookieHeader,
      });
      const initialLive = (await initialLiveRes.json()) as {
        folioBalanceTry: string;
        folioItems: Array<{ description: string; netAmountTry: string; amountTry?: string }>;
      };
      expect(initialLive.folioBalanceTry).toBe('4050.00');
      const initialItemsCount = initialLive.folioItems.length;

      // Tokenize card via PCI Vault and execute Express Checkout
      const tokRes = await fetch(`${pciVaultHandle.url}/api/pci/tokenize`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-pci-service-token': pciServiceToken,
        },
        body: JSON.stringify({
          pan: '4111111111111111',
          expiryMonth: 12,
          expiryYear: 2028,
          cvv: '123',
          isVirtualCreditCard: false,
        }),
      });
      expect(tokRes.status).toBe(200);
      const { token: paymentToken } = (await tokRes.json()) as { token: string };

      const checkoutRes = await fetch(`${baseUrl}/api/superapp/express-checkout?tenantId=wave60-tenant`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          reservationId: 'RES-NRV-ARRIVAL-01',
          roomNumber: 'Thermal Suite 402',
          guestName: 'Prof. Dr. İrem Çelik',
          paymentMethod: 'SAVED_VCC_TOKEN',
          paymentToken,
          requestEArsivInvoice: true,
        }),
      });

      expect(checkoutRes.status).toBe(200);
      const checkoutJson = (await checkoutRes.json()) as {
        ok: boolean;
        reservationId: string;
        settledAmountTry: string;
        remainingFolioBalanceTry: string;
        eArsivStaged: boolean;
        status: string;
        data: {
          reservationId: string;
          settledAmountTry: string;
          remainingFolioBalanceTry: string;
          eArsivStaged: boolean;
          status: string;
        };
      };

      expect(checkoutJson.ok).toBe(true);
      expect(checkoutJson.reservationId).toBe('RES-NRV-ARRIVAL-01');
      expect(checkoutJson.settledAmountTry).toBe('4050.00');
      expect(checkoutJson.remainingFolioBalanceTry).toBe('0.00');
      expect(checkoutJson.eArsivStaged).toBe(true);
      expect(checkoutJson.status).toBe('CHECKED_OUT_EXPRESS');
      expect(checkoutJson.data.remainingFolioBalanceTry).toBe('0.00');
      expect(checkoutJson.data.status).toBe('CHECKED_OUT_EXPRESS');

      // Verify live server state updated
      const afterLiveRes = await fetch(`${baseUrl}/api/superapp/live-state?tenantId=wave60-tenant`, {
        headers: cookieHeader,
      });
      const afterLive = (await afterLiveRes.json()) as {
        folioBalanceTry: string;
        reservationStatus: string;
        folioItems: Array<{ description: string; netAmountTry: string; amountTry?: string }>;
      };
      expect(afterLive.folioBalanceTry).toBe('0.00');
      expect(afterLive.reservationStatus).toBe('CHECKED_OUT_EXPRESS');
      expect(afterLive.folioItems.length).toBe(initialItemsCount + 1);
      const lastItem = afterLive.folioItems[afterLive.folioItems.length - 1]!;
      expect(lastItem.description).toMatch(/^1-Click Express Checkout Settlement \(SAVED_VCC_TOKEN · Auth .+\)$/);
      expect(lastItem.amountTry).toBe('-4050.00');

      // Verify subsequent GET / renders 0.00 TRY and the settlement receipt from server state
      const getHtmlRes = await fetch(`${baseUrl}/?tenantId=wave60-tenant`, { headers: cookieHeader });
      const getHtml = await getHtmlRes.text();
      expect(getHtml).toContain('Balance: 0.00 TRY');
      expect(getHtml).toContain('data-testid="folio-total-value">0.00 TRY</span>');
      expect(getHtml).toContain('1-Click Express Checkout Settlement (SAVED_VCC_TOKEN');
      expect(getHtml).toContain('-4050.00 TRY');

      // Verify bridge event SUPERAPP_EXPRESS_CHECKOUT_COMPLETED emitted
      const bridgeRes = await fetch(`${baseUrl}/api/bridge/events`, { headers: cookieHeader });
      const bridgeJson = (await bridgeRes.json()) as {
        events: Array<{ eventType: string; payload: Record<string, unknown> }>;
      };
      expect(
        bridgeJson.events.some((e) => e.eventType === 'SUPERAPP_EXPRESS_CHECKOUT_COMPLETED'),
      ).toBe(true);
    });

    it('renders client script binding express-checkout-btn to /api/superapp/express-checkout and book-slot-btn- strictly to /api/superapp/book-thermal-bath (never /api/superapp/mobile-checkin)', async () => {
      const htmlRes = await fetch(`${baseUrl}/?tenantId=wave60-tenant`, { headers: cookieHeader });
      const html = await htmlRes.text();

      expect(html).toContain('/api/superapp/express-checkout');
      expect(html).toContain('/api/superapp/book-thermal-bath');

      // Extract all book-slot-btn listener blocks and verify mobile-checkin never appears inside them
      const bathListenerMatches = html.match(/var bathBtn = target\.closest\([\s\S]*?return;\s*\}/g) ?? [];
      expect(bathListenerMatches.length).toBeGreaterThanOrEqual(2);
      for (const block of bathListenerMatches) {
        expect(block).toContain('/api/superapp/book-thermal-bath');
        expect(block).not.toContain('/api/superapp/mobile-checkin');
      }

      // Extract all express-checkout-btn listener blocks and verify they call /api/superapp/express-checkout
      const checkoutListenerMatches =
        html.match(/var checkoutBtn = target\.closest\([\s\S]*?return;\s*\}/g) ?? [];
      expect(checkoutListenerMatches.length).toBeGreaterThanOrEqual(2);
      for (const block of checkoutListenerMatches) {
        expect(block).toContain('/api/superapp/express-checkout');
      }
    });

    it('R17-3: enforces Guest PNR login, Devremülk Owner scrypt login, Phone-Verified SMS Password Reset (anti-enumeration), and Forced First-Login Password Change', async () => {
      const pgDriver = getSharedPostgresPoolDriver();
      const tenantId = 'wave60-tenant';
      const ownerId = 'OWNER-AYDIN-01';

      // 1. Unauthenticated GET / redirects to SuperApp /login (not :4100 staff portal), and GET /login renders all 3 panels
      const unauthHome = await fetch(`${baseUrl}/?tenantId=${tenantId}`, { redirect: 'manual' });
      expect(unauthHome.status).toBe(302);
      expect(unauthHome.headers.get('location')).toContain('/login');

      const loginPageRes = await fetch(`${baseUrl}/login?tenantId=${tenantId}`);
      expect(loginPageRes.status).toBe(200);
      const loginHtml = await loginPageRes.text();
      expect(loginHtml).toContain('data-testid="superapp-owner-login-panel"');
      expect(loginHtml).toContain('data-testid="superapp-guest-login-panel"');
      expect(loginHtml).toContain('data-testid="superapp-owner-reset-panel"');

      // 2. Guest PNR + Last Name Login
      const badGuestLogin = await fetch(`${baseUrl}/api/superapp/auth/guest-login?tenantId=${tenantId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pnr: 'RES-88219-IREM', lastName: 'WrongSurname' }),
      });
      expect(badGuestLogin.status).toBe(401);

      const okGuestLogin = await fetch(`${baseUrl}/api/superapp/auth/guest-login?tenantId=${tenantId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pnr: 'RES-88219-IREM', lastName: 'Çelik' }),
      });
      expect(okGuestLogin.status).toBe(200);
      const guestSetCookie = okGuestLogin.headers.get('set-cookie') ?? '';
      expect(guestSetCookie).toContain('panoptesh_guest_session=');
      expect(guestSetCookie).toContain('HttpOnly');
      const guestCookiePair = guestSetCookie.split(';')[0]!;

      const guestLiveRes = await fetch(`${baseUrl}/api/superapp/live-state?tenantId=${tenantId}`, {
        headers: { cookie: guestCookiePair },
      });
      expect(guestLiveRes.status).toBe(200);

      // Guest session MUST NOT see Devremülk/RCI/Genel Kurul UI or access owner HTML routes
      for (const ownerOnlyPath of ['/owner-portal', '/rci-exchange', '/general-assembly']) {
        const guestOwnerRedirect = await fetch(`${baseUrl}${ownerOnlyPath}?tenantId=${tenantId}`, {
          headers: { cookie: guestCookiePair },
          redirect: 'manual',
        });
        expect(guestOwnerRedirect.status).toBe(302);
        expect(guestOwnerRedirect.headers.get('location')).toBe('/guest');
      }
      const guestHtml = await (
        await fetch(`${baseUrl}/guest?tenantId=${tenantId}`, { headers: { cookie: guestCookiePair } })
      ).text();
      expect(guestHtml).not.toContain('data-testid="nav-link-owner"');
      expect(guestHtml).not.toContain('data-testid="nav-link-rci"');
      expect(guestHtml).not.toContain('data-testid="nav-link-assembly"');
      expect(guestHtml).not.toContain('data-testid="tab-owner-portal"');
      expect(guestHtml).not.toContain('data-testid="app-06-owner-portal"');
      expect(guestHtml).not.toContain('data-testid="superapp-live-domain-records"');
      expect(guestHtml).not.toContain('data-testid="superapp-live-checkins-panel"');

      const guestFolioHtml = await (
        await fetch(`${baseUrl}/folio-checkout?tenantId=${tenantId}`, { headers: { cookie: guestCookiePair } })
      ).text();
      expect(guestFolioHtml).toContain('data-testid="folio-item-auth-0"');
      expect(guestFolioHtml).toContain('MIFARE Wristband');

      // 3. Seed Devremülk Co-Owner Credential in panoptesh_iam.owner_credential
      await upsertOwnerCredentialAsync(pgDriver, {
        ownerId,
        tenantId,
        fullName: 'Dr. Aydın Yılmaz',
        email: 'aydin.yilmaz@narven.test',
        tckn: '24681357994',
        phoneE164: '+905325550199',
        passwordPlaintext: 'InitialPass2026!',
        mustChangePassword: false,
      });

      // Normal owner login succeeds
      const ownerLoginOk = await fetch(`${baseUrl}/api/superapp/auth/owner-login?tenantId=${tenantId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier: 'aydin.yilmaz@narven.test', password: 'InitialPass2026!' }),
      });
      expect(ownerLoginOk.status).toBe(200);
      const ownerLoginJson = (await ownerLoginOk.json()) as { ok: boolean; ownerId: string; mustChangePassword: boolean };
      expect(ownerLoginJson.ok).toBe(true);
      expect(ownerLoginJson.ownerId).toBe(ownerId);
      expect(ownerLoginJson.mustChangePassword).toBe(false);

      // 4. Phone-Verified Password Reset — anti-enumeration on unknown phone
      const unknownReset = await fetch(`${baseUrl}/api/superapp/auth/owner-reset-password?tenantId=${tenantId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ phoneNumber: '0599 000 00 00' }),
      });
      expect(unknownReset.status).toBe(200);
      const unknownResetJson = (await unknownReset.json()) as { ok: boolean; message: string; tempPassword?: string };
      expect(unknownResetJson.ok).toBe(true);
      expect(unknownResetJson.tempPassword).toBeUndefined();

      // Registered phone number (in local Turkish format 0532 555 01 99) triggers SMS outbox & sets must_change_password = true
      const validReset = await fetch(`${baseUrl}/api/superapp/auth/owner-reset-password?tenantId=${tenantId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ phoneNumber: '0532 555 01 99' }),
      });
      expect(validReset.status).toBe(200);
      const validResetJson = (await validReset.json()) as { ok: boolean; message: string; tempPassword?: string };
      expect(validResetJson.ok).toBe(true);
      expect(validResetJson.message).toBe(unknownResetJson.message);
      expect(validResetJson.tempPassword).toBeUndefined();

      // Read staged SMS tempPassword directly from PostgreSQL integration_transactional_outbox
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const outboxRes = await pgDriver.withTenantTransaction(tenantUuid, async (tx) =>
        tx.query<{ payload_jsonb: { tempPassword: string; recipientPhoneE164: string; ownerId: string } }>(
          `SELECT payload_jsonb
             FROM public.integration_transactional_outbox
            WHERE tenant_id = $1::uuid AND target_system = 'SMS_PASSWORD_RESET'
            ORDER BY created_at DESC
            LIMIT 1`,
          [tenantUuid],
        ),
      );
      expect(outboxRes.rows.length).toBe(1);
      const smsPayload = outboxRes.rows[0]!.payload_jsonb;
      expect(smsPayload.recipientPhoneE164).toBe('+905325550199');
      expect(smsPayload.ownerId).toBe(ownerId);
      expect(smsPayload.tempPassword).toMatch(/^[2-9A-HJ-NP-Za-km-z]{4}-[2-9A-HJ-NP-Za-km-z]{4}-[2-9A-HJ-NP-Za-km-z]{4}$/);

      // 4b. Verify strict 1-per-15-min SMS reset throttle (429 PASSWORD_RESET_RATE_LIMITED)
      const secondReset = await fetch(`${baseUrl}/api/superapp/auth/owner-reset-password?tenantId=${tenantId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ phoneNumber: '0532 555 01 99' }),
      });
      expect(secondReset.status).toBe(429);
      expect(Number(secondReset.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(((await secondReset.json()) as { error: string }).error).toBe('PASSWORD_RESET_RATE_LIMITED');

      // 4c. Verify crypto-random non-sequential PNR format (NRV-XXXX-XXXX, zero ambiguous 0/O/1/I/L)
      const generatedPnr = generateCryptoReservationPnr();
      expect(generatedPnr).toMatch(/^NRV-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);

      // 4d. Verify Guest login 5-attempt lockout -> 6th attempt returns 429 GUEST_LOGIN_RATE_LIMITED
      for (let i = 0; i < 5; i += 1) {
        const failRes = await fetch(`${baseUrl}/api/superapp/auth/guest-login?tenantId=${tenantId}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ pnr: generatedPnr, lastName: 'BruteAttempt' }),
        });
        expect(failRes.status).toBe(401);
      }
      const lockedGuestRes = await fetch(`${baseUrl}/api/superapp/auth/guest-login?tenantId=${tenantId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pnr: generatedPnr, lastName: 'BruteAttempt' }),
      });
      expect(lockedGuestRes.status).toBe(429);
      expect(((await lockedGuestRes.json()) as { error: string }).error).toBe('GUEST_LOGIN_RATE_LIMITED');

      // 5. First login with temporary SMS password returns mustChangePassword: true & restricted cookie
      const tempLoginRes = await fetch(`${baseUrl}/api/superapp/auth/owner-login?tenantId=${tenantId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier: ownerId, password: smsPayload.tempPassword }),
      });
      expect(tempLoginRes.status).toBe(200);
      const tempLoginJson = (await tempLoginRes.json()) as {
        ok: boolean;
        mustChangePassword: boolean;
        nextAction: string;
      };
      expect(tempLoginJson.mustChangePassword).toBe(true);
      expect(tempLoginJson.nextAction).toBe('CHANGE_PASSWORD');
      const restrictedCookiePair = (tempLoginRes.headers.get('set-cookie') ?? '').split(';')[0]!;
      expect(restrictedCookiePair).toContain('panoptesh_owner_session=');

      // Restricted session MUST be blocked on Devremülk endpoints (403 PASSWORD_CHANGE_REQUIRED) and redirected on GET /owner-portal
      const blockedLive = await fetch(`${baseUrl}/api/superapp/live-state?tenantId=${tenantId}`, {
        headers: { cookie: restrictedCookiePair },
      });
      expect(blockedLive.status).toBe(403);
      expect(((await blockedLive.json()) as { error: string }).error).toBe('PASSWORD_CHANGE_REQUIRED');

      const blockedPortalHtml = await fetch(`${baseUrl}/owner-portal?tenantId=${tenantId}`, {
        headers: { cookie: restrictedCookiePair },
        redirect: 'manual',
      });
      expect(blockedPortalHtml.status).toBe(302);
      expect(blockedPortalHtml.headers.get('location')).toBe('/change-password');

      // 6. Forced Password Change rejects weak, resort-word, and personal-info passwords (400 WEAK_PASSWORD)
      for (const badPw of ['short', 'NarvenOwner2026Strong!', 'Aydin2026Strong!']) {
        const weakChange = await fetch(`${baseUrl}/api/superapp/auth/owner-change-password?tenantId=${tenantId}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: restrictedCookiePair },
          body: JSON.stringify({ currentPassword: smsPayload.tempPassword, newPassword: badPw }),
        });
        expect(weakChange.status).toBe(400);
        expect(((await weakChange.json()) as { error: string }).error).toBe('WEAK_PASSWORD');
      }

      // Forced Password Change succeeds with strong non-predictable password and rotates into full owner session cookie
      const strongChange = await fetch(`${baseUrl}/api/superapp/auth/owner-change-password?tenantId=${tenantId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: restrictedCookiePair },
        body: JSON.stringify({
          currentPassword: smsPayload.tempPassword,
          newPassword: 'BoluPine#8472Kx',
        }),
      });
      expect(strongChange.status).toBe(200);
      const strongChangeJson = (await strongChange.json()) as { ok: boolean; mustChangePassword: boolean };
      expect(strongChangeJson.ok).toBe(true);
      expect(strongChangeJson.mustChangePassword).toBe(false);
      const fullCookiePair = (strongChange.headers.get('set-cookie') ?? '').split(';')[0]!;

      // Full cookie immediately unlocks owner APIs and /owner-portal HTML
      const unlockedLive = await fetch(`${baseUrl}/api/superapp/live-state?tenantId=${tenantId}`, {
        headers: { cookie: fullCookiePair },
      });
      expect(unlockedLive.status).toBe(200);

      const unlockedPortalHtml = await fetch(`${baseUrl}/owner-portal?tenantId=${tenantId}`, {
        headers: { cookie: fullCookiePair },
      });
      expect(unlockedPortalHtml.status).toBe(200);

      // Old temp password no longer works; new password works cleanly without mustChangePassword
      const oldTempRetry = await fetch(`${baseUrl}/api/superapp/auth/owner-login?tenantId=${tenantId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier: ownerId, password: smsPayload.tempPassword }),
      });
      expect(oldTempRetry.status).toBe(401);

      const newPassLogin = await fetch(`${baseUrl}/api/superapp/auth/owner-login?tenantId=${tenantId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier: ownerId, password: 'BoluPine#8472Kx' }),
      });
      expect(newPassLogin.status).toBe(200);
      expect(((await newPassLogin.json()) as { mustChangePassword: boolean }).mustChangePassword).toBe(false);
    });
  });
});
