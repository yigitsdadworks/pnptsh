import { Decimal, Money, allocateKurusWaterfall } from '@panoptesh/kernel';

export type SupportedKdvRate = 0 | 1 | 10 | 20;

export interface DiscountablePosLineInput {
  readonly lineId: string;
  readonly lineCode?: string | undefined;
  readonly itemName: string;
  readonly quantity: number;
  readonly grossBeforeDiscountTry: string;
  readonly kdvRatePct: SupportedKdvRate;
}

export interface PersistedPosDiscountInput {
  readonly scope: 'CHECK' | 'ITEM';
  readonly checkLineId?: string | null | undefined;
  readonly discountType: 'PERCENT' | 'FIXED_TRY';
  readonly discountValue: string | number;
  readonly discountAmountTry?: string | number | null | undefined;
}

export interface AllocatedDiscountedPosLine {
  readonly lineId: string;
  readonly lineCode: string;
  readonly grossBeforeDiscountTry: string;
  readonly itemDiscountTry: string;
  readonly checkDiscountShareTry: string;
  readonly totalDiscountTry: string;
  readonly discountedGrossTry: string;
  readonly discountedNetTry: string;
  readonly discountedKdvTry: string;
  readonly kdvRatePct: SupportedKdvRate;
}

export interface PosDiscountAllocationResult {
  readonly lines: readonly AllocatedDiscountedPosLine[];
  readonly grossBeforeDiscountTry: string;
  readonly totalDiscountTry: string;
  readonly totalDiscountedGrossTry: string;
  readonly totalDiscountedNetTry: string;
  readonly totalDiscountedKdvTry: string;
}

export function computeNetAndKdvFromGross(
  grossDec: Decimal,
  kdvPct: number,
): { readonly net: Decimal; readonly kdv: Decimal } {
  const safeGross = Decimal.max(new Decimal(0), grossDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  if (safeGross.lte(0) || kdvPct <= 0) {
    return { net: safeGross, kdv: new Decimal(0) };
  }
  const rateDivisor = new Decimal(1).plus(new Decimal(kdvPct).dividedBy(new Decimal(100)));
  const net = safeGross.dividedBy(rateDivisor).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const kdv = safeGross.minus(net).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return { net, kdv };
}

function resolveDiscountForBase(
  baseBalance: Decimal,
  discount: PersistedPosDiscountInput,
): Decimal {
  if (baseBalance.lte(0)) {
    return new Decimal(0);
  }
  const explicitAmount =
    discount.discountAmountTry !== undefined && discount.discountAmountTry !== null
      ? new Decimal(String(discount.discountAmountTry))
      : new Decimal(0);
  if (explicitAmount.gt(0)) {
    return Decimal.min(baseBalance, explicitAmount.toDecimalPlaces(2, Decimal.ROUND_HALF_UP));
  }
  const rawValue = new Decimal(String(discount.discountValue || '0'));
  if (rawValue.lte(0)) {
    return new Decimal(0);
  }
  if (discount.discountType === 'PERCENT') {
    const clampedPct = Decimal.min(new Decimal(100), rawValue);
    const baseKurus = baseBalance.times(new Decimal(100)).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
    const discKurus = baseKurus
      .times(clampedPct)
      .dividedBy(new Decimal(100))
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
    return Decimal.min(baseBalance, discKurus.dividedBy(new Decimal(100)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP));
  }
  return Decimal.min(baseBalance, rawValue.toDecimalPlaces(2, Decimal.ROUND_HALF_UP));
}

export function allocateDiscountsAcrossPosLines(
  lines: readonly DiscountablePosLineInput[],
  discounts: readonly PersistedPosDiscountInput[],
): PosDiscountAllocationResult {
  if (lines.length === 0) {
    return {
      lines: [],
      grossBeforeDiscountTry: '0.00',
      totalDiscountTry: '0.00',
      totalDiscountedGrossTry: '0.00',
      totalDiscountedNetTry: '0.00',
      totalDiscountedKdvTry: '0.00',
    };
  }

  const originalGross = lines.map((ln) =>
    Decimal.max(new Decimal(0), new Decimal(ln.grossBeforeDiscountTry || '0').toDecimalPlaces(2, Decimal.ROUND_HALF_UP)),
  );
  const remainingGross = originalGross.map((g) => g);
  const itemDiscountTotals = lines.map(() => new Decimal(0));
  const checkDiscountTotals = lines.map(() => new Decimal(0));

  for (const disc of discounts) {
    if (disc.scope === 'ITEM' && disc.checkLineId) {
      const targetKey = disc.checkLineId.trim();
      const idx = lines.findIndex(
        (ln) => ln.lineId === targetKey || (ln.lineCode && ln.lineCode === targetKey),
      );
      if (idx >= 0) {
        const applied = resolveDiscountForBase(remainingGross[idx]!, disc);
        if (applied.gt(0)) {
          remainingGross[idx] = Decimal.max(new Decimal(0), remainingGross[idx]!.minus(applied));
          itemDiscountTotals[idx] = itemDiscountTotals[idx]!.plus(applied);
        }
      }
      continue;
    }

    const totalRemaining = remainingGross.reduce((acc, g) => acc.plus(g), new Decimal(0));
    const appliedCheckDisc = resolveDiscountForBase(totalRemaining, disc);
    if (appliedCheckDisc.gt(0) && totalRemaining.gt(0)) {
      const shares = allocateKurusWaterfall(
        Money.from(appliedCheckDisc.toFixed(2), 'TRY'),
        remainingGross,
      );
      for (let i = 0; i < lines.length; i++) {
        const shareDec = shares[i]!.amount;
        if (shareDec.gt(0)) {
          remainingGross[i] = Decimal.max(new Decimal(0), remainingGross[i]!.minus(shareDec));
          checkDiscountTotals[i] = checkDiscountTotals[i]!.plus(shareDec);
        }
      }
    }
  }

  let grossBeforeSum = new Decimal(0);
  let totalDiscountSum = new Decimal(0);
  let discountedGrossSum = new Decimal(0);
  let discountedNetSum = new Decimal(0);
  let discountedKdvSum = new Decimal(0);

  const allocatedLines: AllocatedDiscountedPosLine[] = lines.map((ln, idx) => {
    const beforeDec = originalGross[idx]!;
    const itemDiscDec = itemDiscountTotals[idx]!;
    const checkDiscDec = checkDiscountTotals[idx]!;
    const lineDiscDec = itemDiscDec.plus(checkDiscDec);
    const afterDec = remainingGross[idx]!;
    const { net, kdv } = computeNetAndKdvFromGross(afterDec, ln.kdvRatePct);

    grossBeforeSum = grossBeforeSum.plus(beforeDec);
    totalDiscountSum = totalDiscountSum.plus(lineDiscDec);
    discountedGrossSum = discountedGrossSum.plus(afterDec);
    discountedNetSum = discountedNetSum.plus(net);
    discountedKdvSum = discountedKdvSum.plus(kdv);

    return {
      lineId: ln.lineId,
      lineCode: ln.lineCode ?? ln.lineId,
      grossBeforeDiscountTry: beforeDec.toFixed(2),
      itemDiscountTry: itemDiscDec.toFixed(2),
      checkDiscountShareTry: checkDiscDec.toFixed(2),
      totalDiscountTry: lineDiscDec.toFixed(2),
      discountedGrossTry: afterDec.toFixed(2),
      discountedNetTry: net.toFixed(2),
      discountedKdvTry: kdv.toFixed(2),
      kdvRatePct: ln.kdvRatePct,
    };
  });

  return {
    lines: allocatedLines,
    grossBeforeDiscountTry: grossBeforeSum.toFixed(2),
    totalDiscountTry: totalDiscountSum.toFixed(2),
    totalDiscountedGrossTry: discountedGrossSum.toFixed(2),
    totalDiscountedNetTry: discountedNetSum.toFixed(2),
    totalDiscountedKdvTry: discountedKdvSum.toFixed(2),
  };
}
