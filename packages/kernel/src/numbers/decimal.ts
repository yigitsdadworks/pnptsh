import { Decimal } from 'decimal.js';

// Configure global Decimal precision per @panoptesh/kernel specifications:
// precision: 40, rounding: Decimal.ROUND_HALF_EVEN
Decimal.set({
  precision: 40,
  rounding: Decimal.ROUND_HALF_EVEN,
  toExpNeg: -12,
  toExpPos: 24,
});

export { Decimal };

export function toDecimal(value: string | number | bigint | Decimal): Decimal {
  if (typeof value === 'number' || typeof value === 'bigint') {
    return new Decimal(value.toString());
  }
  return new Decimal(value);
}

export function formatDecimalString(value: Decimal, decimalPlaces?: number): string {
  if (decimalPlaces !== undefined) {
    return value.toFixed(decimalPlaces);
  }
  return value.toString();
}
