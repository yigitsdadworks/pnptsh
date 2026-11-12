import { describe, it, expect, beforeEach } from 'vitest';
import { Money, Decimal, RationalShare } from '@panoptesh/kernel';
import {
  DirectCommissionFreeIbeController,
  DevremulkOwnerPortalController,
  InStayGuestWalletAndSpaController,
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

    it('calculates deeded Tapu share (1/52 period co-ownership & 1/23,400 arsa payı) and Dönem Takvimi arrival dates', () => {
      const deed = portal.getDeededTapuShare('OWNER-AYDIN-01', 'VILLA-303', 28);

      expect(deed.periodCoOwnerShare.equals(RationalShare.periodCoOwner())).toBe(true);
      expect(deed.periodCoOwnerShare.toString()).toBe('1/52');

      expect(deed.resortArsaPayiShare.equals(RationalShare.tapuUnitShare(23400n))).toBe(true);
      expect(deed.resortArsaPayiShare.toString()).toBe('1/23400');

      // Check Dönem Takvimi dates for Week 28 of Year 2026
      const periodDates = portal.calculatePeriodDates(2026, 28);
      expect(periodDates.year).toBe(2026);
      expect(periodDates.weekNumber).toBe(28);
      expect(periodDates.arrivalDate).toBeDefined();
      expect(periodDates.departureDate).toBeDefined();

      const arrDate = new Date(periodDates.arrivalDate);
      const depDate = new Date(periodDates.departureDate);
      // Must be 7 days difference minus 4 hours (14:00 check-in to 10:00 check-out)
      const diffHours = (depDate.getTime() - arrDate.getTime()) / 3600000;
      expect(diffHours).toBe(7 * 24 - 4); // 164 hours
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

    it('generates Rental Pool Tri-Party Aidat Mahsup statement with exact kuruş waterfall offset', () => {
      // Scenario A: Net rental income > Aidat (surplus paid out)
      const statementSurplus = portal.generateAidatMahsupStatement({
        statementId: 'MAHSUP-STMT-01',
        ownerId: 'OWNER-SELIM',
        unitCode: 'VILLA-101',
        grossRentalIncome: Money.from('100000.00', 'TRY'),
        outstandingAidat: Money.from('25000.00', 'TRY'),
        operatorFeeRatio: new Decimal('0.30'), // 30% operator fee, 70% owner
      });

      expect(statementSurplus.operatorFee.equals(Money.from('30000.00', 'TRY'))).toBe(true);
      expect(statementSurplus.ownerNetRentalIncome.equals(Money.from('70000.00', 'TRY'))).toBe(true);
      expect(statementSurplus.mahsupOffsetApplied.equals(Money.from('25000.00', 'TRY'))).toBe(true);
      expect(statementSurplus.remainingAidatDue.equals(Money.zero('TRY'))).toBe(true);
      expect(statementSurplus.netPayoutToOwner.equals(Money.from('45000.00', 'TRY'))).toBe(true);

      // Scenario B: Net rental income < Aidat (remaining Aidat balance)
      const statementDeficit = portal.generateAidatMahsupStatement({
        statementId: 'MAHSUP-STMT-02',
        ownerId: 'OWNER-HAKAN',
        unitCode: 'VILLA-102',
        grossRentalIncome: Money.from('20000.00', 'TRY'),
        outstandingAidat: Money.from('25000.00', 'TRY'),
        operatorFeeRatio: new Decimal('0.30'),
      });

      // 70% of 20,000 = 14,000.00 TRY net
      expect(statementDeficit.ownerNetRentalIncome.equals(Money.from('14000.00', 'TRY'))).toBe(true);
      expect(statementDeficit.mahsupOffsetApplied.equals(Money.from('14000.00', 'TRY'))).toBe(true);
      expect(statementDeficit.remainingAidatDue.equals(Money.from('11000.00', 'TRY'))).toBe(true);
      expect(statementDeficit.netPayoutToOwner.equals(Money.zero('TRY'))).toBe(true);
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

      // Now consider a scenario with 3 total owners participating where 2 vote KABUL (2 > 1.5):
      const tally3 = portal.tallyAssemblyVote(agendaId, 3);
      expect(tally3.isHeadcountMajorityMet).toBe(true);
      expect(tally3.isArsaPayiMajorityMet).toBe(true);
      expect(tally3.isMotionPassed).toBe(true);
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
});
