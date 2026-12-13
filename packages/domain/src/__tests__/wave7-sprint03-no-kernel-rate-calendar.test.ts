import { describe, expect, it } from 'vitest';
import {
  Decimal,
  Money,
  computeEightStepHospitalityWaterfall,
} from '@panoptesh/kernel';
import {
  computeKonaklamaVergisi,
  decomposePackageNightlyPosting,
} from '../index.js';

describe('Wave-7 Sprint 03 (N19): No kernel decree calendar; explicit KV rate required', () => {
  it('throws KONAKLAMA_RATE_REQUIRED when computeEightStepHospitalityWaterfall has positive base, isExemptKv=false, and no kvRateOverride', () => {
    expect(() =>
      computeEightStepHospitalityWaterfall({
        baseContractRate: Money.from('10000.00', 'TRY'),
        isExemptKv: false,
        kdvRate: new Decimal('0.10'),
      }),
    ).toThrow(/KONAKLAMA_RATE_REQUIRED/);
  });

  it('computes KV = base * 0.01 exactly when kvRateOverride is 0.01', () => {
    const wf = computeEightStepHospitalityWaterfall({
      baseContractRate: Money.from('10000.00', 'TRY'),
      isExemptKv: false,
      kvRateOverride: 0.01,
      kdvRate: new Decimal('0.10'),
    });
    expect(wf.step5NetAccommodationBase.amount.toFixed(2)).toBe('10000.00');
    expect(wf.step6KvRate.toFixed(2)).toBe('0.01');
    expect(wf.step6KonaklamaVergisi.amount.toFixed(2)).toBe('100.00');
    expect(wf.step7Kdv.amount.toFixed(2)).toBe('1000.00');
    expect(wf.step8GrossFolioTotal.amount.toFixed(2)).toBe('11100.00');
  });

  it('decomposePackageNightlyPosting with kvRate 0.01 yields totalKv equal to sum of accommodation component bases * 0.01', () => {
    const res = decomposePackageNightlyPosting('HB', Money.from('11100.00', 'TRY'), 0.01);
    const expectedKvFromComponents = res.components.reduce((acc, comp) => {
      if (comp.kvMoney.toKurus() === 0n) return acc;
      const expectedCompKv = Money.from(comp.netMoney.amount.times('0.01'), 'TRY');
      return acc.add(expectedCompKv);
    }, Money.zero('TRY'));
    expect(res.totalKvMoney.toKurus()).toBe(expectedKvFromComponents.toKurus());
    expect(res.totalKvMoney.toKurus()).toBeGreaterThan(0n);
    expect(
      res.totalNetBaseMoney.toKurus() + res.totalKdvMoney.toKurus() + res.totalKvMoney.toKurus(),
    ).toBe(Money.from('11100.00', 'TRY').toKurus());
  });

  it('computeKonaklamaVergisi with kvRateDecimal 0.01 on base 10000.00 yields 100.00', () => {
    const res = computeKonaklamaVergisi({
      grossPackagePriceExclKdvTry: Money.from('10000.00', 'TRY'),
      businessDate: '2027-06-15',
      kvRateDecimal: 0.01,
    });
    expect(res.taxBaseTry.amount.toFixed(2)).toBe('10000.00');
    expect(res.ratePercent.toFixed(2)).toBe('0.01');
    expect(res.taxAmountTry.amount.toFixed(2)).toBe('100.00');
  });
});
