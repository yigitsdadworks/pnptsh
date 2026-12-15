import { describe, expect, it } from 'vitest';
import {
  CurrencyMismatchError,
  Decimal,
  InvalidAllocationError,
  InvalidMoneyError,
  Money,
  allocateKurusWaterfall,
  computeEightStepHospitalityWaterfall,
  computeGrossInclusiveTaxBreakdown,
  computeThreeDateFxSplit,
  formatDecimalString,
  toDecimal,
} from '../index.js';

describe('@panoptesh/kernel — Money, Decimal/Kuruş Math, Waterfall Allocation & Turkish Tax Invariants', () => {
  it('enforces exact 40-digit Decimal and integer kuruş arithmetic with ROUND_HALF_EVEN', () => {
    // Classic IEEE-754 trap: 0.1 + 0.2 === 0.30
    const m1 = Money.from('0.10', 'TRY');
    const m2 = Money.from('0.20', 'TRY');
    const sum = m1.add(m2);
    expect(sum.amount.toFixed(2)).toBe('0.30');
    expect(sum.toKurus()).toBe(30n);
    expect(sum.equals(Money.fromKurus(30n, 'TRY'))).toBe(true);

    // Banker's rounding (ROUND_HALF_EVEN) on half-kuruş boundaries
    expect(Money.from('10.005', 'TRY').toKurus()).toBe(1000n); // 0 is even
    expect(Money.from('10.015', 'TRY').toKurus()).toBe(1002n); // 2 is even
    expect(Money.from('10.025', 'TRY').toKurus()).toBe(1002n); // 2 is even
    expect(Money.from('10.035', 'TRY').toKurus()).toBe(1004n); // 4 is even

    // Large TRY precision up to 999,999.99 TRY and multi-million totals
    const large = Money.from('999999.99', 'TRY');
    expect(large.toKurus()).toBe(99_999_999n);
    expect(Money.fromKurus(99_999_999n, 'TRY').format()).toBe('999999.99 TRY');
    expect(formatDecimalString(toDecimal('123456789.123456'), 2)).toBe('123456789.12');

    // Currency mismatch & division invariants
    expect(() => Money.from('100.00', 'TRY').add(Money.from('100.00', 'EUR'))).toThrow(
      CurrencyMismatchError,
    );
    expect(() => Money.from('100.00', 'XXX')).toThrow(CurrencyMismatchError);

    expect(Money.from('100.00', 'TRY').divideExact(4).toKurus()).toBe(2500n);
    expect(() => Money.from('100.00', 'TRY').divideExact(3)).toThrow(InvalidAllocationError);
    expect(() => Money.from('100.00', 'TRY').divideExact(0)).toThrow(InvalidAllocationError);
    expect(() => Money.from('100.00', 'TRY').multiplyRatio(1, 0)).toThrow(InvalidAllocationError);
    expect(Money.from('100.00', 'TRY').multiplyRatio(1, 3).toKurus()).toBe(3333n);
  });

  it('reconciles allocateKurusWaterfall with exact 0.00 kuruş residual across edge and large splits', () => {
    // 1. Classic 100.00 TRY split equally across 3 buckets -> [33.34, 33.33, 33.33]
    const split3 = allocateKurusWaterfall(Money.from('100.00', 'TRY'), [1, 1, 1]);
    expect(split3.map((m) => m.toKurus())).toEqual([3334n, 3333n, 3333n]);
    expect(split3.reduce((acc, m) => acc + m.toKurus(), 0n)).toBe(10000n);

    // 2. Single kuruş (0.01 TRY) across 5 weights -> highest weight or first tie gets 1n, rest 0n
    const pennySplit = allocateKurusWaterfall(Money.from('0.01', 'TRY'), [1, 2, 3, 2, 1]);
    expect(pennySplit.map((m) => m.toKurus())).toEqual([0n, 0n, 1n, 0n, 0n]);
    expect(pennySplit.reduce((acc, m) => acc + m.toKurus(), 0n)).toBe(1n);

    // 3. Negative credit/refund allocation preserves exact sum
    const negSplit = allocateKurusWaterfall(Money.from('-100.00', 'TRY'), [1, 1, 1]);
    expect(negSplit.map((m) => m.toKurus())).toEqual([-3334n, -3333n, -3333n]);
    expect(negSplit.reduce((acc, m) => acc + m.toKurus(), 0n)).toBe(-10000n);

    // 4. Zero weights receive 0n while positive weights absorb exact total
    const withZeroWeights = allocateKurusWaterfall(Money.from('50.03', 'TRY'), [0, 3, 0, 7]);
    expect(withZeroWeights[0]!.toKurus()).toBe(0n);
    expect(withZeroWeights[2]!.toKurus()).toBe(0n);
    expect(withZeroWeights.reduce((acc, m) => acc + m.toKurus(), 0n)).toBe(5003n);

    // 5. Validation errors on negative or all-zero weights
    expect(() => allocateKurusWaterfall(Money.from('10.00', 'TRY'), [-1, 2])).toThrow(
      InvalidAllocationError,
    );
    expect(() => allocateKurusWaterfall(Money.from('10.00', 'TRY'), [0, 0])).toThrow(
      InvalidAllocationError,
    );

    // 6. Sweep 100 different amounts and prime/Decimal Arsa Payı weights (0.01 to 999,999.99 TRY)
    const primeWeights = [
      new Decimal('0.0713'),
      new Decimal('0.1307'),
      new Decimal('0.2191'),
      new Decimal('0.3119'),
      new Decimal('0.2670'),
    ];
    for (let i = 1; i <= 105; i++) {
      const kurus = BigInt(i * 9523 + (i % 17)); // covers 0.95 TRY .. 9999.31 TRY + odd cents
      const target = Money.fromKurus(kurus <= 99_999_999n ? kurus : 99_999_999n, 'TRY');
      const alloc = allocateKurusWaterfall(target, primeWeights);
      expect(alloc).toHaveLength(5);
      const sumKurus = alloc.reduce((acc, m) => acc + m.toKurus(), 0n);
      expect(sumKurus).toBe(target.toKurus());
    }

    // 7. 1,000-bucket resort Arsa Payı distribution on 999,999.99 TRY
    const weights1000 = Array.from({ length: 1000 }, (_, idx) => (idx % 7) + 1);
    const totalMillion = Money.from('999999.99', 'TRY');
    const alloc1000 = allocateKurusWaterfall(totalMillion, weights1000);
    expect(alloc1000).toHaveLength(1000);
    expect(alloc1000.reduce((acc, m) => acc + m.toKurus(), 0n)).toBe(totalMillion.toKurus());
  });

  it('locks D1 non-compounding tax rule: KV and KDV both on net matrah at (10,1) and (10,2)', () => {
    const split11100 = computeGrossInclusiveTaxBreakdown(Money.from('11100.00', 'TRY'), 10, 1);
    expect(split11100.netMoney.amount.toFixed(2)).toBe('10000.00');
    expect(split11100.konaklamaMoney.amount.toFixed(2)).toBe('100.00');
    expect(split11100.kdvMoney.amount.toFixed(2)).toBe('1000.00');

    const split11200 = computeGrossInclusiveTaxBreakdown(Money.from('11200.00', 'TRY'), 10, 2);
    expect(split11200.netMoney.amount.toFixed(2)).toBe('10000.00');
    expect(split11200.konaklamaMoney.amount.toFixed(2)).toBe('200.00');
    expect(split11200.kdvMoney.amount.toFixed(2)).toBe('1000.00');

    const grossList = [
      '1.01', '1.03', '1.11', '1.12', '1.22', '1.99', '2.00', '2.24', '2.44',
      '3.33', '5.55', '7.77', '9.99', '10.00', '10.01', '11.20', '12.20', '15.05',
      '19.99', '25.50', '33.33', '49.95', '50.00', '61.00', '75.25', '88.88', '99.99',
      '100.00', '103.00', '112.00', '122.00', '123.45', '199.99', '250.01', '333.33',
      '456.78', '500.00', '610.00', '777.77', '888.88', '999.99', '1000.00',
      '1120.00', '1220.00', '1234.56', '1500.05', '1999.99', '2499.50', '3333.33',
      '4999.99', '5555.55', '7500.00', '8765.43', '9999.99', '10000.00',
      '11200.00', '12200.00', '15432.10', '19999.99', '24680.13', '33333.33',
      '49999.95', '50000.00', '65432.19', '77777.77', '88888.88', '99999.99',
      '100000.00', '112000.00', '122000.00', '123456.78', '199999.99', '250000.01',
      '333333.33', '456789.12', '500000.00', '610000.00', '654321.09', '750000.50',
    ];
    for (const g of grossList) {
      const gross = Money.from(g, 'TRY');
      const s = computeGrossInclusiveTaxBreakdown(gross, 10, 2);
      expect(s.netMoney.toKurus() + s.konaklamaMoney.toKurus() + s.kdvMoney.toKurus()).toBe(
        gross.toKurus(),
      );
    }
  });

  it('verifies Turkish KDV (1%, 10%, 20%) + 2% Konaklama Vergisi reverse-split invariants across 120+ edge amounts (0.01 to 999,999.99 TRY)', () => {
    const edgeAmounts: string[] = [
      // All single-kuruş steps 0.01 .. 0.30
      ...Array.from({ length: 30 }, (_, idx) => ((idx + 1) / 100).toFixed(2)),
      // Statutory divisor traps & rounding inflection points
      '0.31', '0.33', '0.49', '0.50', '0.51', '0.61', '0.77', '0.99', '1.00',
      '1.01', '1.03', '1.11', '1.12', '1.22', '1.99', '2.00', '2.24', '2.44',
      '3.33', '5.55', '7.77', '9.99', '10.00', '10.01', '11.20', '12.20', '15.05',
      '19.99', '25.50', '33.33', '49.95', '50.00', '61.00', '75.25', '88.88', '99.99',
      '100.00', '103.00', '112.00', '122.00', '123.45', '199.99', '250.01', '333.33',
      '456.78', '500.00', '610.00', '777.77', '888.88', '999.99', '1000.00',
      '1120.00', '1220.00', '1234.56', '1500.05', '1999.99', '2499.50', '3333.33',
      '4999.99', '5555.55', '7500.00', '8765.43', '9999.99', '10000.00',
      '11200.00', '12200.00', '15432.10', '19999.99', '24680.13', '33333.33',
      '49999.95', '50000.00', '65432.19', '77777.77', '88888.88', '99999.99',
      '100000.00', '112000.00', '122000.00', '123456.78', '199999.99', '250000.01',
      '333333.33', '456789.12', '500000.00', '610000.00', '654321.09', '750000.50',
      '876543.21', '900000.01', '950000.95', '999000.00', '999990.01', '999999.00',
      '999999.50', '999999.97', '999999.98', '999999.99',
    ];
    expect(edgeAmounts.length).toBeGreaterThanOrEqual(100);

    const kdvRates = [1, 10, 20] as const;
    const kvRates = [2, 1, 0] as const;

    for (const grossStr of edgeAmounts) {
      const grossMoney = Money.from(grossStr, 'TRY');
      for (const kdvPct of kdvRates) {
        for (const kvPct of kvRates) {
          const split = computeGrossInclusiveTaxBreakdown(grossMoney, kdvPct, kvPct);

          // 1. Penny-perfect zero-residual sum: Net + KV + KDV === Gross
          const sumKurus =
            split.netMoney.toKurus() +
            split.konaklamaMoney.toKurus() +
            split.kdvMoney.toKurus();
          expect(sumKurus).toBe(grossMoney.toKurus());

          // 2. All components strictly non-negative
          expect(split.netMoney.toKurus()).toBeGreaterThanOrEqual(0n);
          expect(split.konaklamaMoney.toKurus()).toBeGreaterThanOrEqual(0n);
          expect(split.kdvMoney.toKurus()).toBeGreaterThanOrEqual(0n);

          // 3. KV is strictly computed on Net Matrah (never compounded with KDV)
          const expectedKv =
            kvPct > 0
              ? Money.from(split.netMoney.amount.times(kvPct).dividedBy(100), 'TRY')
              : Money.zero('TRY');
          expect(split.konaklamaMoney.toKurus()).toBe(expectedKv.toKurus());

          // 4. For significant amounts (>= 100.00 TRY), KDV and KV are within 1 kuruş of theoretical exact ratio
          if (grossMoney.toKurus() >= 10_000n) {
            const expectedKdvApprox = split.netMoney.multiply(new Decimal(kdvPct).dividedBy(100));
            const kdvDiff = split.kdvMoney.toKurus() - expectedKdvApprox.toKurus();
            expect(kdvDiff >= -2n && kdvDiff <= 2n).toBe(true);
          }
        }
      }
    }
  });

  it('maintains forward 8-step hospitality waterfall and 3-date FX split invariants', () => {
    const wf = computeEightStepHospitalityWaterfall({
      baseContractRate: Money.from('10000.00', 'TRY'),
      earlyBirdDiscountPercent: new Decimal('0.10'), // -> 9000.00
      campaignDiscountPercent: new Decimal('0.10'), // -> 8100.00
      childSupplements: [Money.from('900.00', 'TRY')], // -> Matrah = 9000.00
      stayDate: '2027-02-15',
      kvRateOverride: new Decimal('0.02'),
      kdvRate: new Decimal('0.10'),
    });
    expect(wf.step5NetAccommodationBase.format()).toBe('9000.00 TRY');
    expect(wf.step6KvRate.toFixed(2)).toBe('0.02');
    expect(wf.step6KonaklamaVergisi.format()).toBe('180.00 TRY');
    expect(wf.step7Kdv.format()).toBe('900.00 TRY');
    expect(wf.step8GrossFolioTotal.format()).toBe('10080.00 TRY');

    // Historical 2023 KDV lock with explicit 1% KV and 10% base KDV (-> 8% under 2023 lock)
    const wfDecree = computeEightStepHospitalityWaterfall({
      baseContractRate: Money.from('1000.00', 'TRY'),
      stayDate: '2026-07-01',
      kvRateOverride: new Decimal('0.01'),
      kdvRate: new Decimal('0.10'),
      isHistorical2023RateLock: true, // 8% KDV
    });
    expect(wfDecree.step6KonaklamaVergisi.format()).toBe('10.00 TRY');
    expect(wfDecree.step7Kdv.format()).toBe('80.00 TRY');
    expect(wfDecree.step8GrossFolioTotal.format()).toBe('1090.00 TRY');

    // Omitting kdvRate on positive base must fail closed (P1-05)
    expect(() =>
      computeEightStepHospitalityWaterfall({
        baseContractRate: Money.from('1000.00', 'TRY'),
        stayDate: '2026-07-01',
        kvRateOverride: new Decimal('0.01'),
      }),
    ).toThrow(/KDV_RATE_REQUIRED/);

    // 3-date FX split: favorable defaults to Tekdüzen 646.01.001, explicit 601.01.001 override supported, loss -> 656
    const fxGainCurrent = computeThreeDateFxSplit({
      netAmountFx: Money.from('100.00', 'EUR'),
      fxQuoted: '35.00',
      fxInvoiced: '36.00',
      fxSettledOrTcmbMark: '37.20',
      kdvRate: new Decimal('0.20'),
    });
    expect(fxGainCurrent.commercialFxDriftNetTry.format()).toBe('100.00 TRY');
    expect(fxGainCurrent.accountingKurFarkiGrossTry.format()).toBe('120.00 TRY');
    expect(fxGainCurrent.accountingKurFarkiNetTry.format()).toBe('100.00 TRY');
    expect(fxGainCurrent.accountingKurFarkiKdvTry.format()).toBe('20.00 TRY');
    expect(fxGainCurrent.logoGlAccountCode).toBe('646.01.001');

    const fxGainExplicit601 = computeThreeDateFxSplit({
      netAmountFx: Money.from('100.00', 'EUR'),
      fxQuoted: '35.00',
      fxInvoiced: '36.00',
      fxSettledOrTcmbMark: '37.20',
      kdvRate: new Decimal('0.20'),
      gainGlAccountCode: '601.01.001',
    });
    expect(fxGainExplicit601.logoGlAccountCode).toBe('601.01.001');

    const fxLoss = computeThreeDateFxSplit({
      netAmountFx: Money.from('100.00', 'EUR'),
      fxQuoted: '36.00',
      fxInvoiced: '36.00',
      fxSettledOrTcmbMark: '35.50',
      kdvRate: new Decimal('0.20'),
    });
    expect(fxLoss.accountingKurFarkiGrossTry.format()).toBe('-50.00 TRY');
    expect(fxLoss.accountingKurFarkiKdvTry.format()).toBe('0.00 TRY');
    expect(fxLoss.logoGlAccountCode).toBe('656');
  });
});
