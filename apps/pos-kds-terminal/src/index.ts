/**
 * @panoptesh/pos-kds-terminal
 *
 * Wave 6 Part A: < 2 ms LAN Touch POS, Course-Paced KDS & Turnstile Terminal
 *
 * 1. TouchPosTerminalController (FNB-01 & FNB-03):
 *    - F12 / Alt+S fast waiter badge tap session switching (< 200 ms SLA).
 *    - Per-PLU statutory KDV (1% staple retail / 10% food & non-alcoholic / 20% alcoholic & spa).
 *    - TAPDK minor & zone alcohol guard (enforces >= 18 age / 216 completed months & TAPDK licensed zone).
 *    - MIFARE DESFire EV3 wristband tap settlement with 250 TRY offline floor escrow cryptographic fallback.
 *    - Split-tender GMP-3 YN ÖKC fiscal receipt dispatch separating non-taxable TIP_LIABILITY.
 *    - Multi-VKN room-charge folio routing (1 Window = 1 Seller VKN rule & 8-step hospitality waterfall).
 *
 * 2. CoursePacedKitchenKdsController (FNB-02 & FNB-04):
 *    - pos_kds_ticket_state transitions (HOLD_COURSE -> FIRED_TO_STATION -> PREP_IN_PROGRESS -> EXPO_READY -> TABLE_DELIVERED).
 *    - Corridor timestamps (fired_at, prep_started_at, expo_ready_at, table_delivered_at, expo_acknowledged_by).
 *    - Strict T-451 cycle-time corridor SLA analytics (best, p10, median, mean, p90, worst, corridorWidthMaxMin,
 *      interdecileWidthP90P10, observationCount) filtering out is_experiment and is_reconstructed.
 *    - Open-Buffet live turnstile cover pacing vs. GN pan depletion (T21 / T22 & M03 shallow GN 1/2 switch recommendations).
 */

import crypto from 'node:crypto';
import {
  Money,
  Decimal,
  computeEightStepHospitalityWaterfall,
  type HospitalityWaterfallResult,
} from '@panoptesh/kernel';
import {
  Gmp3FiscalDispatcher,
  type Gmp3DeviceTransport,
  type Gmp3ReceiptItem,
  type Gmp3ReceiptRequest,
  type Gmp3ReceiptResponse,
  type Gmp3TenderType,
} from '@panoptesh/edge-lan-hardware-service';
import { resolveEscrowHmacSecret } from '@panoptesh/station-usb-bridge';

// ============================================================================
// 1. TouchPosTerminalController (FNB-01 & FNB-03)
// ============================================================================

export type PluTaxCategory = 'STAPLE_RETAIL_1' | 'FOOD_NON_ALCOHOLIC_10' | 'ALCOHOLIC_BEVERAGE_20' | 'SPA_PREMIUM_20';

export interface PosPluItem {
  readonly pluId: string;
  readonly code: string;
  readonly name: string;
  readonly unitPrice: Money;
  readonly taxCategory: PluTaxCategory;
  readonly kdvPercent: 1 | 10 | 20;
  readonly isAlcoholic: boolean;
  readonly sellerVkn: string;
  readonly departmentCode: number;
}

export interface PosOrderLine {
  readonly lineId: string;
  readonly plu: PosPluItem;
  readonly quantity: number;
  readonly lineGross: Money;
  readonly lineKdv: Money;
}

export interface PosCustomerContext {
  readonly customerType: 'WALK_IN' | 'HOTEL_GUEST' | 'DAY_VISITOR';
  readonly stayId?: string | undefined;
  readonly guestAgeYears?: number | undefined;
  readonly guestCompletedMonths?: number | undefined;
  readonly wristbandUid?: string | undefined;
  readonly roomNumber?: string | undefined;
  readonly assignedFolioWindowId?: number | undefined;
  readonly assignedSellerVkn?: string | undefined;
}

export interface PosOutletContext {
  readonly outletId: string;
  readonly outletName: string;
  readonly sellerVkn: string;
  readonly sellerTitle: string;
  readonly isTapdkAlcoholLicensed: boolean;
  readonly isProhibitedAlcoholZone: boolean;
}

export type PosTenderType = 'CASH' | 'CREDIT_CARD' | 'WRISTBAND' | 'ROOM_CHARGE';

export interface SplitTenderItem {
  readonly tenderType: PosTenderType;
  readonly amount: Money;
}

export interface SignedOfflineEscrowPayload {
  readonly wristbandUid: string;
  readonly stayId: string;
  readonly offlinePocketCapKurus: string;
  readonly currency: string;
  readonly nonce: string;
  readonly expiresAtIso: string;
  readonly signatureHex: string;
}

export interface RoomChargeKdvSplitBucket {
  readonly kdvPercent: 1 | 10 | 20;
  readonly gross: Money;
  readonly net: Money;
  readonly kdv: Money;
  readonly waterfall: HospitalityWaterfallResult;
}

export interface PosCheckSettlementRequest {
  readonly checkId: string;
  readonly waiterEmployeeId: string;
  readonly outlet: PosOutletContext;
  readonly customer: PosCustomerContext;
  readonly lines: readonly PosOrderLine[];
  readonly tipLiabilityAmount?: Money | undefined; // Non-taxable gratuity / bahşiş
  readonly tenders: readonly SplitTenderItem[];
  readonly isNetworkOnline?: boolean | undefined;
  readonly offlineEscrowPayload?: SignedOfflineEscrowPayload | undefined;
  readonly receiptSequenceNumber?: number | undefined;
}

export interface PosCheckSettlementResult {
  readonly success: boolean;
  readonly checkId: string;
  readonly totalTaxableGross: Money;
  readonly totalKdv: Money;
  readonly tipLiability: Money;
  readonly grandTotalPaid: Money;
  readonly fiscalReceipt?: Gmp3ReceiptResponse | null | undefined;
  readonly roomChargeWaterfall?: HospitalityWaterfallResult | undefined;
  readonly roomChargeKdvBreakdown?: readonly RoomChargeKdvSplitBucket[] | undefined;
  readonly settlementMode: 'ONLINE_GMP3' | 'OFFLINE_ESCROW_FALLBACK';
  readonly fiscalSyncStatus?: 'SYNCED' | 'FISCAL_PENDING' | 'QUEUED_OFFLINE_RETRY' | 'NON_FISCAL_ROOM_TRANSFER' | undefined;
  readonly queuedGmp3Payload?: Gmp3ReceiptRequest | undefined;
  readonly fiscalOfflineError?: string | undefined;
  readonly settledAtUtc: string;
}

export interface TouchPosControllerOptions {
  readonly hmacSecret?: string | undefined;
  readonly edgeLanUrl?: string | undefined;
  readonly hardwareServiceToken?: string | undefined;
  readonly fetchFn?: typeof fetch | undefined;
  readonly gmp3Host?: string | undefined;
  readonly gmp3Port?: number | undefined;
  readonly gmp3Transport?: Gmp3DeviceTransport | undefined;
}

export class TouchPosTerminalController {
  private readonly terminalId: string;
  private readonly gmp3Dispatcher: Gmp3FiscalDispatcher;
  private readonly edgeLanUrl: string;
  private readonly hardwareServiceToken: string;
  private readonly fetchFn: typeof fetch;
  private readonly hasDirectTransportOverride: boolean;
  private readonly explicitHmacSecret: string | undefined;
  private waiterRegistry: Map<string, { employeeId: string; name: string; pinHash: string; pinSalt: string }> = new Map();
  private activeWaiterSession: { employeeId: string; name: string; authenticatedAtUtc: string } | null = null;

  constructor(
    terminalId = 'POS-TER-FNB-01',
    secretOrOptions?: string | TouchPosControllerOptions | undefined,
  ) {
    this.terminalId = terminalId;
    const opts: TouchPosControllerOptions =
      typeof secretOrOptions === 'string'
        ? { hmacSecret: secretOrOptions }
        : (secretOrOptions ?? {});
    this.explicitHmacSecret = opts.hmacSecret;
    this.edgeLanUrl = opts.edgeLanUrl?.trim() || process.env['PANOPTESH_EDGE_LAN_URL']?.trim() || '';
    this.hardwareServiceToken =
      opts.hardwareServiceToken?.trim() || process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN']?.trim() || '';
    this.fetchFn = opts.fetchFn ?? globalThis.fetch;
    this.hasDirectTransportOverride = Boolean(opts.gmp3Transport);
    const gmp3Host = opts.gmp3Host?.trim() || process.env['PANOPTESH_GMP3_TCP_HOST']?.trim() || '';
    const envPort = process.env['PANOPTESH_GMP3_TCP_PORT']
      ? Number.parseInt(process.env['PANOPTESH_GMP3_TCP_PORT'], 10)
      : 0;
    const gmp3Port = opts.gmp3Port ?? (envPort > 0 ? envPort : 4444);
    this.gmp3Dispatcher = new Gmp3FiscalDispatcher({ transport: opts.gmp3Transport });
    if (gmp3Host || opts.gmp3Transport) {
      this.gmp3Dispatcher.registerTerminal(terminalId, gmp3Host || 'transport-bound', gmp3Port);
    }
  }

  registerWaiter(waiter: { badgeUid: string; employeeId: string; name: string; pin: string }): void {
    const salt = crypto.randomBytes(16).toString('hex');
    const pinHash = crypto.scryptSync(waiter.pin, salt, 32, { N: 16384, r: 8, p: 1 }).toString('hex');
    this.waiterRegistry.set(waiter.badgeUid, {
      employeeId: waiter.employeeId,
      name: waiter.name,
      pinHash,
      pinSalt: salt,
    });
  }

  private static readonly DUMMY_SCRYPT_SALT = 'touch_pos_constant_time_dummy_salt';
  private static readonly DUMMY_SCRYPT_HASH = crypto
    .scryptSync('0000', 'touch_pos_constant_time_dummy_salt', 32, { N: 16384, r: 8, p: 1 })
    .toString('hex');

  private static readonly MAX_LOCKOUT_TRACKER_ENTRIES = 10_000;
  private failedPinAttempts: Map<string, { count: number; lockedUntilMs: number }> = new Map();

  private recordFailedPinAttempt(badgeUid: string, currentCount: number): number {
    if (
      !this.failedPinAttempts.has(badgeUid) &&
      this.failedPinAttempts.size >= TouchPosTerminalController.MAX_LOCKOUT_TRACKER_ENTRIES
    ) {
      const oldestKey = this.failedPinAttempts.keys().next().value;
      if (oldestKey !== undefined) {
        this.failedPinAttempts.delete(oldestKey);
      }
    }
    const nextCount = currentCount + 1;
    this.failedPinAttempts.set(badgeUid, {
      count: nextCount,
      lockedUntilMs: nextCount >= 5 ? Date.now() + 5 * 60 * 1000 : 0,
    });
    return nextCount;
  }

  /**
   * Fast waiter badge tap switch via F12 / Alt+S (< 200 ms SLA) with 5-attempt / 5-minute lockout.
   */
  async switchWaiterFast(badgeUid: string, pin: string): Promise<{ success: boolean; employeeId?: string; durationMs: number; reason?: string }> {
    const start = performance.now();
    const nowMs = Date.now();
    let lockState = this.failedPinAttempts.get(badgeUid);
    if (lockState && lockState.lockedUntilMs > nowMs) {
      return { success: false, durationMs: performance.now() - start, reason: 'BADGE_PIN_LOCKED_OUT' };
    }
    if (lockState && lockState.lockedUntilMs > 0 && lockState.lockedUntilMs <= nowMs) {
      this.failedPinAttempts.delete(badgeUid);
      lockState = undefined;
    }
    const waiter = this.waiterRegistry.get(badgeUid);
    if (!waiter) {
      await new Promise<void>((resolve) => {
        crypto.scrypt(
          pin,
          TouchPosTerminalController.DUMMY_SCRYPT_SALT,
          32,
          { N: 16384, r: 8, p: 1 },
          (_err, derived) => {
            if (derived) {
              const dummyBuf = Buffer.from(TouchPosTerminalController.DUMMY_SCRYPT_HASH, 'hex');
              if (derived.length === dummyBuf.length) {
                crypto.timingSafeEqual(derived, dummyBuf);
              }
            }
            resolve();
          },
        );
      });
      const nextCount = this.recordFailedPinAttempt(badgeUid, lockState?.count ?? 0);
      return {
        success: false,
        durationMs: performance.now() - start,
        reason: nextCount >= 5 ? 'BADGE_PIN_LOCKED_OUT' : 'INVALID_CREDENTIALS',
      };
    }

    const testHashBuf = await new Promise<Buffer>((resolve, reject) => {
      crypto.scrypt(pin, waiter.pinSalt, 32, { N: 16384, r: 8, p: 1 }, (err, key) => {
        if (err) reject(err);
        else resolve(key);
      });
    });
    const storedHashBuf = Buffer.from(waiter.pinHash, 'hex');
    if (
      testHashBuf.length !== storedHashBuf.length ||
      !crypto.timingSafeEqual(testHashBuf, storedHashBuf)
    ) {
      const nextCount = this.recordFailedPinAttempt(badgeUid, lockState?.count ?? 0);
      return {
        success: false,
        durationMs: performance.now() - start,
        reason: nextCount >= 5 ? 'BADGE_PIN_LOCKED_OUT' : 'INVALID_CREDENTIALS',
      };
    }
    this.failedPinAttempts.delete(badgeUid);

    const durationMs = performance.now() - start;
    if (durationMs > 200) {
      throw new Error(`Fast switch exceeded 200 ms SLA: took ${durationMs} ms`);
    }

    this.activeWaiterSession = {
      employeeId: waiter.employeeId,
      name: waiter.name,
      authenticatedAtUtc: new Date().toISOString(),
    };

    return {
      success: true,
      employeeId: waiter.employeeId,
      durationMs,
    };
  }

  getActiveWaiter() {
    return this.activeWaiterSession;
  }

  /**
   * Verifies per-PLU statutory KDV and TAPDK Minor & Zone Alcohol Guards.
   */
  validatePluOrderLine(
    plu: PosPluItem,
    qty: number,
    customer: PosCustomerContext,
    outlet: PosOutletContext,
  ): PosOrderLine {
    // 1. Statutory KDV assignment verification
    if (plu.taxCategory === 'STAPLE_RETAIL_1' && plu.kdvPercent !== 1) {
      throw new Error(`Statutory KDV Mismatch: STAPLE_RETAIL_1 must be exactly 1% KDV, got ${plu.kdvPercent}%`);
    }
    if (plu.taxCategory === 'FOOD_NON_ALCOHOLIC_10' && plu.kdvPercent !== 10) {
      throw new Error(`Statutory KDV Mismatch: FOOD_NON_ALCOHOLIC_10 must be exactly 10% KDV, got ${plu.kdvPercent}%`);
    }
    if (
      (plu.taxCategory === 'ALCOHOLIC_BEVERAGE_20' || plu.taxCategory === 'SPA_PREMIUM_20') &&
      plu.kdvPercent !== 20
    ) {
      throw new Error(`Statutory KDV Mismatch: ${plu.taxCategory} must be exactly 20% KDV, got ${plu.kdvPercent}%`);
    }

    // 2. TAPDK Minor & Zone Alcohol Guard (Law 4250 & TAPDK Regulations)
    if (plu.isAlcoholic || plu.taxCategory === 'ALCOHOLIC_BEVERAGE_20') {
      // 2a. Minor Age Guard: Must be at least 18 years old (or >= 216 completed months)
      if (customer.guestAgeYears != null && customer.guestAgeYears < 18) {
        throw new Error(
          `TAPDK_MINOR_ALCOHOL_FORBIDDEN: Alcoholic beverage sale to minor (${customer.guestAgeYears} years) is prohibited by Law 4250`,
        );
      }
      if (customer.guestCompletedMonths != null && customer.guestCompletedMonths < 216) {
        throw new Error(
          `TAPDK_MINOR_ALCOHOL_FORBIDDEN: Alcoholic beverage sale to minor (${customer.guestCompletedMonths} completed months) is prohibited by Law 4250`,
        );
      }

      // 2b. Zone & Outlet TAPDK License Guard
      if (!outlet.isTapdkAlcoholLicensed) {
        throw new Error(
          `TAPDK_ZONE_RESTRICTION_FORBIDDEN: Outlet '${outlet.outletName}' does not possess an active TAPDK alcohol retail license`,
        );
      }
      if (outlet.isProhibitedAlcoholZone) {
        throw new Error(
          `TAPDK_ZONE_RESTRICTION_FORBIDDEN: Zone '${outlet.outletName}' is designated alcohol-free (Family/Spa/Religious Area)`,
        );
      }
    }

    // Line total arithmetic using Money
    const lineGross = plu.unitPrice.multiply(qty);

    // KDV decomposition: gross - (gross / (1 + rate))
    const rateDecimal = new Decimal(plu.kdvPercent).dividedBy(100);
    const baseAmount = lineGross.amount.dividedBy(new Decimal(1).plus(rateDecimal));
    const kdvAmount = lineGross.amount.minus(baseAmount);
    const lineKdv = Money.from(kdvAmount, lineGross.currency);

    return {
      lineId: `line_${plu.pluId}_${Date.now()}`,
      plu,
      quantity: qty,
      lineGross,
      lineKdv,
    };
  }

  /**
   * Pure pre-flight settlement validator (zero hardware dispatch, zero RAM mutation).
   * Used before committing PostgreSQL settlement transactions so rejected settlements
   * never dispatch fiscal receipts or mutate terminal state.
   */
  validateSettlementPreFlight(request: PosCheckSettlementRequest): {
    totalTaxableGross: Money;
    totalKdv: Money;
    tipLiability: Money;
    grandTotalPaid: Money;
    isOnline: boolean;
    roomChargeWaterfall?: HospitalityWaterfallResult | undefined;
    roomChargeKdvBreakdown?: readonly RoomChargeKdvSplitBucket[] | undefined;
  } {
    if (request.lines.length === 0) {
      throw new Error('Cannot settle an empty POS check: at least 1 line is required');
    }

    let totalTaxableGross = Money.zero('TRY');
    let totalKdv = Money.zero('TRY');

    for (const line of request.lines) {
      totalTaxableGross = totalTaxableGross.add(line.lineGross);
      totalKdv = totalKdv.add(line.lineKdv);
    }

    const tipLiability = request.tipLiabilityAmount ?? Money.zero('TRY');
    const grandTotalPaid = totalTaxableGross.add(tipLiability);

    let totalTender = Money.zero('TRY');
    for (const t of request.tenders) {
      totalTender = totalTender.add(t.amount);
    }

    if (!grandTotalPaid.equals(totalTender)) {
      throw new Error(
        `Tender balance error: Tender sum (${totalTender.format()}) does not match grand total (${grandTotalPaid.format()})`,
      );
    }

    const isOnline = request.isNetworkOnline ?? true;
    if (!isOnline) {
      const wristbandTender = request.tenders.find((t) => t.tenderType === 'WRISTBAND');
      if (!wristbandTender) {
        throw new Error('Offline terminal settlement only permits verified MIFARE DESFire EV3 WRISTBAND escrow tender');
      }
      if (!request.offlineEscrowPayload) {
        throw new Error('Missing signed offline escrow payload for offline wristband transaction');
      }
      const validSig = this.verifyOfflineEscrowSignature(request.offlineEscrowPayload);
      if (!validSig) {
        throw new Error('Offline Escrow Cryptographic Signature Invalid: forged or tampered offline wristband payload');
      }
      const capAmount = Money.from(new Decimal(request.offlineEscrowPayload.offlinePocketCapKurus).dividedBy(100), 'TRY');
      if (grandTotalPaid.amount.greaterThan(capAmount.amount)) {
        throw new Error(
          `EXCEEDS_OFFLINE_ESCROW_CAP: Grand total (${grandTotalPaid.format()}) exceeds 250 TRY offline floor escrow cap (${capAmount.format()})`,
        );
      }
      return { totalTaxableGross, totalKdv, tipLiability, grandTotalPaid, isOnline };
    }

    // Multi-VKN Room-Charge Folio Routing (1 Window = 1 Seller VKN Rule) + exact line-level 1%/10%/20% KDV splits
    let roomChargeWaterfall: HospitalityWaterfallResult | undefined;
    let roomChargeKdvBreakdown: RoomChargeKdvSplitBucket[] | undefined;
    const roomChargeTender = request.tenders.find((t) => t.tenderType === 'ROOM_CHARGE');
    if (roomChargeTender) {
      if (!request.customer.stayId || request.customer.assignedFolioWindowId == null) {
        throw new Error('ROOM_CHARGE tender requires verified guest stayId and assignedFolioWindowId');
      }
      if (request.customer.assignedSellerVkn && request.customer.assignedSellerVkn !== request.outlet.sellerVkn) {
        throw new Error(
          `1 WINDOW = 1 SELLER VKN RULE VIOLATION: Cannot route charge from seller VKN '${request.outlet.sellerVkn}' into folio window assigned to VKN '${request.customer.assignedSellerVkn}'`,
        );
      }

      const bucketGrossMap = new Map<1 | 10 | 20, Decimal>();
      for (const line of request.lines) {
        const pct: 1 | 10 | 20 =
          line.plu.kdvPercent === 1 ? 1 : line.plu.kdvPercent === 20 ? 20 : 10;
        const prev = bucketGrossMap.get(pct) ?? new Decimal(0);
        bucketGrossMap.set(pct, prev.plus(line.lineGross.amount));
      }

      const taxableRoomShare = Decimal.min(roomChargeTender.amount.amount, totalTaxableGross.amount);
      const prorationRatio = totalTaxableGross.amount.gt(0)
        ? taxableRoomShare.dividedBy(totalTaxableGross.amount)
        : new Decimal(0);

      const sortedEntries = Array.from(bucketGrossMap.entries()).sort((a, b) => a[0] - b[0]);
      const buckets: RoomChargeKdvSplitBucket[] = [];
      let allocatedGrossSum = new Decimal(0);
      let aggNet = Money.zero('TRY');
      let aggKdv = Money.zero('TRY');
      let aggGross = Money.zero('TRY');

      for (let i = 0; i < sortedEntries.length; i++) {
        const [kdvPercent, rawBucketGross] = sortedEntries[i]!;
        const isLast = i === sortedEntries.length - 1;
        const scaledGrossDec = isLast
          ? Decimal.max(new Decimal(0), taxableRoomShare.minus(allocatedGrossSum)).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN)
          : rawBucketGross.times(prorationRatio).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
        allocatedGrossSum = allocatedGrossSum.plus(scaledGrossDec);
        if (!scaledGrossDec.gt(0)) continue;

        const rateDecimal = new Decimal(kdvPercent).dividedBy(100);
        const grossMoney = Money.from(scaledGrossDec, 'TRY');
        const netDec = scaledGrossDec.dividedBy(new Decimal(1).plus(rateDecimal)).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
        const netMoney = Money.from(netDec, 'TRY');
        const kdvMoney = grossMoney.subtract(netMoney);

        const bucketWaterfall = computeEightStepHospitalityWaterfall({
          baseContractRate: netMoney,
          kdvRate: rateDecimal,
          kvRateOverride: new Decimal('0.00'), // No Konaklama Vergisi on pure outlet F&B
        });
        const exactBucketWaterfall: HospitalityWaterfallResult = {
          ...bucketWaterfall,
          step5NetAccommodationBase: netMoney,
          step7Kdv: kdvMoney,
          step7KdvRate: rateDecimal,
          step8GrossFolioTotal: grossMoney,
        };

        buckets.push({
          kdvPercent,
          gross: grossMoney,
          net: netMoney,
          kdv: kdvMoney,
          waterfall: exactBucketWaterfall,
        });

        aggNet = aggNet.add(netMoney);
        aggKdv = aggKdv.add(kdvMoney);
        aggGross = aggGross.add(grossMoney);
      }

      roomChargeKdvBreakdown = buckets;
      const effectiveRate =
        buckets.length === 1
          ? new Decimal(buckets[0]!.kdvPercent).dividedBy(100)
          : aggNet.amount.gt(0)
            ? aggKdv.amount.dividedBy(aggNet.amount).toDecimalPlaces(4, Decimal.ROUND_HALF_EVEN)
            : new Decimal(0);

      roomChargeWaterfall = {
        step1BaseRate: aggNet,
        step2EarlyBirdDiscount: Money.zero('TRY'),
        step3CampaignDiscount: Money.zero('TRY'),
        step4ChildSupplementsTotal: Money.zero('TRY'),
        step5NetAccommodationBase: aggNet,
        step6KonaklamaVergisi: Money.zero('TRY'),
        step6KvRate: new Decimal('0.00'),
        step7Kdv: aggKdv,
        step7KdvRate: effectiveRate,
        step8GrossFolioTotal: aggGross,
      };
    }

    return {
      totalTaxableGross,
      totalKdv,
      tipLiability,
      grandTotalPaid,
      isOnline,
      roomChargeWaterfall,
      roomChargeKdvBreakdown,
    };
  }

  /**
   * Settles a POS check with split tender, non-taxable TIP_LIABILITY separation,
   * MIFARE DESFire EV3 wristband settlement (with 250 TRY offline escrow fallback),
   * and multi-VKN room-charge folio routing.
   */
  async settleCheck(request: PosCheckSettlementRequest): Promise<PosCheckSettlementResult> {
    const nowUtc = new Date().toISOString();
    const preFlight = this.validateSettlementPreFlight(request);
    const {
      totalTaxableGross,
      totalKdv,
      tipLiability,
      grandTotalPaid,
      isOnline,
      roomChargeWaterfall,
      roomChargeKdvBreakdown,
    } = preFlight;

    if (!isOnline) {
      return {
        success: true,
        checkId: request.checkId,
        totalTaxableGross,
        totalKdv,
        tipLiability,
        grandTotalPaid,
        settlementMode: 'OFFLINE_ESCROW_FALLBACK',
        settledAtUtc: nowUtc,
      };
    }

    // 6. Online GMP-3 Fiscal Receipt Dispatch
    const receiptItems: Gmp3ReceiptItem[] = request.lines.map((l) => {
      const undiscountedGross = l.plu.unitPrice.multiply(l.quantity);
      const isDiscountedOrCustomGross = !l.lineGross.equals(undiscountedGross);
      return {
        departmentCode: l.plu.departmentCode,
        name: l.plu.name,
        unitAmount: isDiscountedOrCustomGross ? l.lineGross : l.plu.unitPrice,
        unitQty: isDiscountedOrCustomGross ? 1 : l.quantity,
        kdvPercent: l.plu.kdvPercent,
      };
    });

    // If tip liability is present, add non-taxable tip line (Dept 0, 0% KDV)
    if (tipLiability.amount.greaterThan(0)) {
      receiptItems.push({
        departmentCode: 0,
        name: 'BAHSIŞ / TIP LIABILITY (NON-TAXABLE)',
        unitAmount: tipLiability,
        unitQty: 1,
        kdvPercent: 0,
      });
    }

    const gmp3Tenders = request.tenders.map((t) => {
      let gmpType: Gmp3TenderType = 'CASH';
      if (t.tenderType === 'CREDIT_CARD' || t.tenderType === 'WRISTBAND') {
        gmpType = 'CREDIT_CARD';
      } else if (t.tenderType === 'ROOM_CHARGE') {
        gmpType = 'ROOM_FOLIO_CARI';
      }
      return { tenderType: gmpType, amount: t.amount };
    });

    const wireSeqNo = request.receiptSequenceNumber ?? 0;
    const gmp3Req: Gmp3ReceiptRequest = {
      terminalId: this.terminalId,
      cashierId: request.waiterEmployeeId,
      receiptNumber: wireSeqNo,
      ...(request.customer.stayId ? { stayId: request.customer.stayId } : {}),
      ...(request.customer.assignedFolioWindowId != null ? { folioWindowId: String(request.customer.assignedFolioWindowId) } : {}),
      items: receiptItems,
      tenders: gmp3Tenders,
    };

    const isPureRoomCharge =
      request.tenders.length > 0 && request.tenders.every((t) => t.tenderType === 'ROOM_CHARGE');
    let fiscalReceipt: Gmp3ReceiptResponse | null = null;
    let fiscalSyncStatus: 'SYNCED' | 'FISCAL_PENDING' | 'NON_FISCAL_ROOM_TRANSFER' = isPureRoomCharge
      ? 'NON_FISCAL_ROOM_TRANSFER'
      : 'FISCAL_PENDING';
    let queuedGmp3Payload: Gmp3ReceiptRequest | undefined;
    let fiscalOfflineError: string | undefined;

    if (this.edgeLanUrl && !this.hasDirectTransportOverride) {
      try {
        const daemonRes = await this.fetchFn(
          `${this.edgeLanUrl.replace(/\/+$/, '')}/api/gmp3/pair-and-print`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(this.hardwareServiceToken
                ? { 'x-hardware-service-token': this.hardwareServiceToken }
                : {}),
            },
            body: JSON.stringify({
              terminalId: this.terminalId,
              cashierId: request.waiterEmployeeId,
              receiptNumber: wireSeqNo,
              items: receiptItems.map((it) => ({
                departmentCode: it.departmentCode,
                name: it.name,
                unitAmount: it.unitAmount.amount.toFixed(2),
                unitQty: it.unitQty,
                kdvPercent: it.kdvPercent,
              })),
              tenders: gmp3Tenders.map((t) => ({
                tenderType: t.tenderType,
                amountTry: t.amount.amount.toFixed(2),
              })),
              ...(tipLiability.amount.greaterThan(0)
                ? { tipTry: tipLiability.amount.toFixed(2) }
                : {}),
            }),
          },
        );
        if (!daemonRes.ok) {
          throw new Error(`GMP3_EDGE_DAEMON_HTTP_${daemonRes.status}`);
        }
        const body = (await daemonRes.json()) as {
          fiscalStatus?: string;
          okcReceiptNo?: string | null;
          fiscalSlipUid?: string | null;
          zReportNo?: number | null;
          zReportNumber?: number | null;
          receiptNumber?: number | null;
          gibQrUrl?: string | null;
          qrCodeData?: string | null;
          ejHash?: string | null;
          ejArchiveHash?: string | null;
          tlvBinaryFrameHex?: string;
          crc16CcittHex?: string;
          rawFrameHex?: string;
          hardwareAckHex?: string;
          timestampUtc?: string;
        };
        const realOkcNo =
          (typeof body.okcReceiptNo === 'string' && body.okcReceiptNo.trim()
            ? body.okcReceiptNo.trim()
            : typeof body.fiscalSlipUid === 'string' && body.fiscalSlipUid.trim()
              ? body.fiscalSlipUid.trim()
              : null) ?? null;
        const realZNo =
          typeof body.zReportNo === 'number' && Number.isInteger(body.zReportNo) && body.zReportNo > 0
            ? body.zReportNo
            : typeof body.zReportNumber === 'number' &&
                Number.isInteger(body.zReportNumber) &&
                body.zReportNumber > 0
              ? body.zReportNumber
              : null;
        if (body.fiscalStatus === 'SYNCED' && realOkcNo && realZNo !== null) {
          fiscalSyncStatus = 'SYNCED';
          fiscalReceipt = {
            success: true,
            fiscalStatus: 'SYNCED',
            terminalId: this.terminalId,
            receiptNumber: typeof body.receiptNumber === 'number' ? body.receiptNumber : null,
            zReportNumber: realZNo,
            zReportNo: realZNo,
            okcReceiptNo: realOkcNo,
            fiscalSlipUid: realOkcNo,
            fiscalTotal: totalTaxableGross,
            kdvTotal: totalKdv,
            qrCodeData: body.gibQrUrl ?? body.qrCodeData ?? null,
            gibQrUrl: body.gibQrUrl ?? body.qrCodeData ?? null,
            ejArchiveHash: body.ejHash ?? body.ejArchiveHash ?? null,
            ejHash: body.ejHash ?? body.ejArchiveHash ?? null,
            timestampUtc: body.timestampUtc ?? nowUtc,
            rawFrameHex: body.rawFrameHex ?? '',
            tlvBinaryFrameHex: body.tlvBinaryFrameHex ?? '',
            crc16CcittHex: body.crc16CcittHex ?? '',
            hardwareAckHex: body.hardwareAckHex ?? '',
          };
        } else if (!isPureRoomCharge) {
          fiscalSyncStatus = 'FISCAL_PENDING';
          queuedGmp3Payload = gmp3Req;
          fiscalOfflineError = 'GMP3_FISCAL_IDENTIFIERS_ABSENT';
          fiscalReceipt = null;
        }
      } catch (daemonErr: unknown) {
        const msg = daemonErr instanceof Error ? daemonErr.message : String(daemonErr);
        if (isPureRoomCharge) {
          fiscalSyncStatus = 'NON_FISCAL_ROOM_TRANSFER';
          fiscalReceipt = null;
        } else {
          fiscalSyncStatus = 'FISCAL_PENDING';
          queuedGmp3Payload = gmp3Req;
          fiscalOfflineError = msg;
          fiscalReceipt = null;
        }
      }
    } else if (this.gmp3Dispatcher.hasTerminal(this.terminalId)) {
      try {
        const dispatched = await this.gmp3Dispatcher.dispatchFiscalReceipt(gmp3Req);
        if (dispatched.fiscalStatus === 'SYNCED' && dispatched.okcReceiptNo) {
          fiscalReceipt = dispatched;
          fiscalSyncStatus = 'SYNCED';
        } else if (isPureRoomCharge) {
          fiscalSyncStatus = 'NON_FISCAL_ROOM_TRANSFER';
          fiscalReceipt = null;
        } else {
          fiscalSyncStatus = 'FISCAL_PENDING';
          queuedGmp3Payload = gmp3Req;
          fiscalOfflineError = 'GMP3_FISCAL_IDENTIFIERS_ABSENT';
          fiscalReceipt = dispatched;
        }
      } catch (gmpErr: unknown) {
        const msg = gmpErr instanceof Error ? gmpErr.message : String(gmpErr);
        const isGmp3Unreachable =
          msg.includes('GMP3_DEVICE_OFFLINE') ||
          msg.includes('GMP3_NAK_REJECTED') ||
          msg.includes('ECONNREFUSED') ||
          msg.includes('ETIMEDOUT') ||
          msg.includes('EHOSTUNREACH') ||
          msg.includes('socket');
        if (isPureRoomCharge && isGmp3Unreachable) {
          // D7: Room Folio transfer (Odaya At) is non-fiscal at POS; never synthesize fake receipt numbers.
          fiscalSyncStatus = 'NON_FISCAL_ROOM_TRANSFER';
          fiscalReceipt = null;
        } else if (isGmp3Unreachable) {
          // D7: Mark FISCAL_PENDING and enqueue PENDING GMP3_FISCAL_RECEIPT outbox row; never fabricate receipt numbers.
          fiscalSyncStatus = 'FISCAL_PENDING';
          queuedGmp3Payload = gmp3Req;
          fiscalOfflineError = msg;
          fiscalReceipt = null;
        } else {
          throw gmpErr;
        }
      }
    } else if (!isPureRoomCharge) {
      // D7: No configured edge-LAN daemon URL or ÖKC endpoint -> fail closed to FISCAL_PENDING.
      fiscalSyncStatus = 'FISCAL_PENDING';
      queuedGmp3Payload = gmp3Req;
      fiscalOfflineError = 'GMP3_EDGE_DAEMON_NOT_CONFIGURED';
      fiscalReceipt = null;
    }

    return {
      success: true,
      checkId: request.checkId,
      totalTaxableGross,
      totalKdv,
      tipLiability,
      grandTotalPaid,
      fiscalReceipt,
      roomChargeWaterfall,
      roomChargeKdvBreakdown,
      settlementMode: 'ONLINE_GMP3',
      fiscalSyncStatus,
      ...(queuedGmp3Payload ? { queuedGmp3Payload } : {}),
      ...(fiscalOfflineError ? { fiscalOfflineError } : {}),
      settledAtUtc: nowUtc,
    };
  }

  private verifyOfflineEscrowSignature(payload: SignedOfflineEscrowPayload): boolean {
    const resolvedSecret = resolveEscrowHmacSecret(this.explicitHmacSecret);
    const masterHmacKey = crypto.createHash('sha256').update(resolvedSecret).digest();
    const dataToSign = `${payload.wristbandUid}|${payload.stayId}|${payload.offlinePocketCapKurus}|${payload.currency}|${payload.nonce}|${payload.expiresAtIso}`;
    const expectedSig = crypto.createHmac('sha256', masterHmacKey).update(dataToSign).digest('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(payload.signatureHex, 'hex'), Buffer.from(expectedSig, 'hex'));
    } catch {
      return false;
    }
  }
}

// ============================================================================
// 2. CoursePacedKitchenKdsController (FNB-02 & FNB-04, T-451, GN Depletion)
// ============================================================================

export type KdsTicketState =
  | 'HOLD_COURSE'
  | 'FIRED_TO_STATION'
  | 'PREP_IN_PROGRESS'
  | 'EXPO_READY'
  | 'TABLE_DELIVERED'
  | 'VOIDED_CANCELLED';

export interface PosKdsTicketItem {
  readonly checkLineId: string;
  readonly pluName: string;
  readonly quantity: number;
  readonly stationCode: string; // e.g. KDS-GRILL, KDS-SALAD, KDS-OVEN
  readonly courseIndex: number; // 1 = Starter, 2 = Main, 3 = Dessert
}

export interface PosKdsTicket {
  readonly ticketId: string;
  readonly checkId: string;
  readonly tableNumber: string;
  readonly waiterEmployeeId: string;
  readonly items: readonly PosKdsTicketItem[];
  state: KdsTicketState;
  readonly createdAt: Date;
  firedAt?: Date | undefined;
  prepStartedAt?: Date | undefined;
  expoReadyAt?: Date | undefined;
  tableDeliveredAt?: Date | undefined;
  expoAcknowledgedBy?: string | undefined;
  isExperiment: boolean;
  isReconstructed: boolean;
}

export interface T451CorridorMetrics {
  readonly best: number; // min seconds
  readonly p10: number;
  readonly medianP50: number;
  readonly mean: number;
  readonly p90: number;
  readonly worst: number; // max seconds
  readonly corridorWidthMaxMin: number;
  readonly interdecileWidthP90P10: number;
  readonly observationCount: number;
}

export interface BuffetPanState {
  readonly panId: string;
  readonly foodItemName: string;
  readonly panStandardType: 'GN_1_1_DEEP' | 'GN_1_2_SHALLOW';
  readonly tareWeightKg: number;
  currentNetWeightKg: number;
  readonly initialIssuedWeightKg: number;
  readonly replenishmentThresholdKg: number;
}

export interface BuffetPanSwitchRecommendation {
  readonly modelId: 'M03';
  readonly actionType: 'SWITCH_TO_SHALLOW_GN_1_2';
  readonly targetPanId: string;
  readonly currentPanType: string;
  readonly recommendedPanType: 'GN_1_2_SHALLOW';
  readonly timeRemainingMinutes: number;
  readonly estimatedWasteReductionPct: string;
  readonly reason: string;
}

export class CoursePacedKitchenKdsController {
  private tickets: Map<string, PosKdsTicket> = new Map();
  private buffetPans: Map<string, BuffetPanState> = new Map();
  private turnstileCumulativeCovers = 0;

  createTicket(params: {
    checkId: string;
    tableNumber: string;
    waiterEmployeeId: string;
    items: readonly PosKdsTicketItem[];
    autoFire?: boolean | undefined;
    isExperiment?: boolean | undefined;
    isReconstructed?: boolean | undefined;
  }): PosKdsTicket {
    const ticketId = `kds_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date();
    const isAutoFire = params.autoFire ?? false;

    const ticket: PosKdsTicket = {
      ticketId,
      checkId: params.checkId,
      tableNumber: params.tableNumber,
      waiterEmployeeId: params.waiterEmployeeId,
      items: params.items,
      state: isAutoFire ? 'FIRED_TO_STATION' : 'HOLD_COURSE',
      createdAt: now,
      firedAt: isAutoFire ? now : undefined,
      isExperiment: params.isExperiment ?? false,
      isReconstructed: params.isReconstructed ?? false,
    };

    this.tickets.set(ticketId, ticket);
    return ticket;
  }

  getTicket(ticketId: string): PosKdsTicket | undefined {
    return this.tickets.get(ticketId);
  }

  /**
   * Fires held course to kitchen prep stations.
   */
  fireCourse(ticketId: string): PosKdsTicket {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) throw new Error(`Ticket '${ticketId}' not found`);

    if (ticket.state !== 'HOLD_COURSE') {
      throw new Error(`Cannot fire ticket in state '${ticket.state}': expected 'HOLD_COURSE'`);
    }

    ticket.state = 'FIRED_TO_STATION';
    ticket.firedAt = new Date();
    return ticket;
  }

  /**
   * Station line cook acknowledges order and starts active prep.
   */
  startPrep(ticketId: string): PosKdsTicket {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) throw new Error(`Ticket '${ticketId}' not found`);

    if (ticket.state !== 'FIRED_TO_STATION') {
      throw new Error(`Cannot start prep for ticket in state '${ticket.state}': expected 'FIRED_TO_STATION'`);
    }

    ticket.state = 'PREP_IN_PROGRESS';
    ticket.prepStartedAt = new Date();
    return ticket;
  }

  /**
   * Line cook bumps completed dishes to Expo Window (EXPO_READY).
   */
  bumpToExpoReady(ticketId: string, expoStaffId: string): PosKdsTicket {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) throw new Error(`Ticket '${ticketId}' not found`);

    if (ticket.state !== 'PREP_IN_PROGRESS' && ticket.state !== 'FIRED_TO_STATION') {
      throw new Error(`Cannot bump to expo from state '${ticket.state}'`);
    }

    ticket.state = 'EXPO_READY';
    ticket.expoReadyAt = new Date();
    ticket.expoAcknowledgedBy = expoStaffId;
    return ticket;
  }

  /**
   * Runner delivers dishes to table (TABLE_DELIVERED).
   */
  markTableDelivered(ticketId: string): PosKdsTicket {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) throw new Error(`Ticket '${ticketId}' not found`);

    if (ticket.state !== 'EXPO_READY') {
      throw new Error(`Cannot mark delivered from state '${ticket.state}': expected 'EXPO_READY'`);
    }

    ticket.state = 'TABLE_DELIVERED';
    ticket.tableDeliveredAt = new Date();
    return ticket;
  }

  /**
   * T-451 Operational Corridor Analytics:
   * Computes min, p10, median, mean, p90, max, width, and interdecile width over completed cycle times.
   * Strict invariant: Excludes is_experiment === true and is_reconstructed === true.
   */
  computeT451CorridorMetrics(options?: {
    includeExperiments?: boolean | undefined;
    includeReconstructed?: boolean | undefined;
  }): T451CorridorMetrics {
    const includeExperiments = options?.includeExperiments ?? false;
    const includeReconstructed = options?.includeReconstructed ?? false;

    const durationsSec: number[] = [];

    for (const ticket of this.tickets.values()) {
      // Acceptance 6 & 8 Invariant: Filter out experiments and reconstructed backfills
      if (!includeExperiments && ticket.isExperiment) continue;
      if (!includeReconstructed && ticket.isReconstructed) continue;

      if (ticket.firedAt && ticket.tableDeliveredAt) {
        const diffSec = Math.max(0, Math.floor((ticket.tableDeliveredAt.getTime() - ticket.firedAt.getTime()) / 1000));
        durationsSec.push(diffSec);
      } else if (ticket.firedAt && ticket.expoReadyAt) {
        const diffSec = Math.max(0, Math.floor((ticket.expoReadyAt.getTime() - ticket.firedAt.getTime()) / 1000));
        durationsSec.push(diffSec);
      }
    }

    if (durationsSec.length === 0) {
      return {
        best: 0,
        p10: 0,
        medianP50: 0,
        mean: 0,
        p90: 0,
        worst: 0,
        corridorWidthMaxMin: 0,
        interdecileWidthP90P10: 0,
        observationCount: 0,
      };
    }

    durationsSec.sort((a, b) => a - b);
    const N = durationsSec.length;

    const best = durationsSec[0]!;
    const worst = durationsSec[N - 1]!;
    const sum = durationsSec.reduce((acc, v) => acc + v, 0);
    const meanHundredths = parseInt(
      new Decimal(sum).dividedBy(N).times(100).toFixed(0),
      10,
    );
    const mean = meanHundredths / 100;

    const p10Idx = parseInt(new Decimal('0.1').times(N - 1).toFixed(0), 10);
    const p50Idx = parseInt(new Decimal('0.5').times(N - 1).toFixed(0), 10);
    const p90Idx = parseInt(new Decimal('0.9').times(N - 1).toFixed(0), 10);
    const p10 = durationsSec[p10Idx]!;
    const medianP50 = durationsSec[p50Idx]!;
    const p90 = durationsSec[p90Idx]!;

    const corridorWidthMaxMin = worst - best;
    const interdecileWidthP90P10 = p90 - p10;

    return {
      best,
      p10,
      medianP50,
      mean,
      p90,
      worst,
      corridorWidthMaxMin,
      interdecileWidthP90P10,
      observationCount: N,
    };
  }

  // ---------------------------------------------------------------------------
  // Open-Buffet Live Turnstile Cover Pacing vs. GN Pan Depletion (T21/T22 & M03)
  // ---------------------------------------------------------------------------

  registerBuffetPan(pan: BuffetPanState): void {
    this.buffetPans.set(pan.panId, pan);
  }

  recordTurnstileCoverIncrement(count = 1): number {
    this.turnstileCumulativeCovers += count;
    return this.turnstileCumulativeCovers;
  }

  getTurnstileCumulativeCovers(): number {
    return this.turnstileCumulativeCovers;
  }

  updatePanWeight(panId: string, currentGrossWeightKg: number): void {
    const pan = this.buffetPans.get(panId);
    if (!pan) throw new Error(`Buffet Pan '${panId}' not registered`);
    pan.currentNetWeightKg = Math.max(0, currentGrossWeightKg - pan.tareWeightKg);
  }

  /**
   * M03 Open-Buffet Production & GN 1/2 Pan Switch Optimizer:
   * During the final 45 minutes of buffet service, recommends switching from deep GN 1/1
   * pans to shallow GN 1/2 pans to cut food waste by 11–16% while preserving buffet fullness aesthetics.
   */
  evaluateM03PanSwitchRecommendations(timeRemainingInServiceMinutes: number): BuffetPanSwitchRecommendation[] {
    const recommendations: BuffetPanSwitchRecommendation[] = [];

    // Trigger only within final 45 minutes of meal service
    if (timeRemainingInServiceMinutes > 45) {
      return [];
    }

    for (const pan of this.buffetPans.values()) {
      if (pan.panStandardType === 'GN_1_1_DEEP') {
        recommendations.push({
          modelId: 'M03',
          actionType: 'SWITCH_TO_SHALLOW_GN_1_2',
          targetPanId: pan.panId,
          currentPanType: 'GN_1_1_DEEP',
          recommendedPanType: 'GN_1_2_SHALLOW',
          timeRemainingMinutes: timeRemainingInServiceMinutes,
          estimatedWasteReductionPct: '11%–16%',
          reason: `Service ending in ${timeRemainingInServiceMinutes} minutes. Switching from deep GN 1/1 to shallow GN 1/2 cuts leftover waste while maintaining visual presentation fullness.`,
        });
      }
    }

    return recommendations;
  }
}

export * from './pos-discount-pricing.js';
export * from './screens/PosAndKdsScreens.js';
export * from './pos-kds-server.js';

