import { Decimal, toDecimal } from './decimal.js';
import { Money } from './money.js';

export class IncompatibleUnitError extends Error {
  constructor(u1: string, u2: string) {
    super(`Cannot operate on incompatible units: ${u1} and ${u2}`);
    this.name = 'IncompatibleUnitError';
  }
}

export class InvalidRationalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidRationalError';
  }
}

/**
 * Calculates Greatest Common Divisor (GCD) for bigint using Euclidean algorithm.
 */
export function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const temp = y;
    y = x % y;
    x = temp;
  }
  return x;
}

/**
 * Immutable Quantity class representing physical resort quantities (NUMERIC(18,6)).
 * Used for F&B recipe ingredients, linen counts, utility meter readings (kWh, Sm3, Liters),
 * and thermal pool chemical dosages.
 */
export class Quantity {
  readonly amount: Decimal;
  readonly unit: string;

  constructor(amount: Decimal | string | number | bigint, unit: string) {
    const dec = toDecimal(amount);
    // NUMERIC(18,6): Round strictly to 6 decimal places using ROUND_HALF_EVEN
    this.amount = dec.toDecimalPlaces(6, Decimal.ROUND_HALF_EVEN);
    this.unit = unit.trim().toLowerCase();
  }

  static from(amount: Decimal | string | number | bigint, unit: string): Quantity {
    return new Quantity(amount, unit);
  }

  static zero(unit: string): Quantity {
    return new Quantity(0, unit);
  }

  private assertSameUnit(other: Quantity): void {
    if (this.unit !== other.unit) {
      throw new IncompatibleUnitError(this.unit, other.unit);
    }
  }

  add(other: Quantity): Quantity {
    this.assertSameUnit(other);
    return new Quantity(this.amount.plus(other.amount), this.unit);
  }

  subtract(other: Quantity): Quantity {
    this.assertSameUnit(other);
    return new Quantity(this.amount.minus(other.amount), this.unit);
  }

  multiply(factor: Decimal | string | number | bigint): Quantity {
    const factorDec = toDecimal(factor);
    return new Quantity(this.amount.times(factorDec), this.unit);
  }

  divide(divisor: Decimal | string | number | bigint): Quantity {
    const divisorDec = toDecimal(divisor);
    if (divisorDec.isZero()) {
      throw new Error('Division by zero in Quantity');
    }
    return new Quantity(this.amount.dividedBy(divisorDec), this.unit);
  }

  equals(other: Quantity): boolean {
    return this.unit === other.unit && this.amount.equals(other.amount);
  }

  isZero(): boolean {
    return this.amount.isZero();
  }

  isPositive(): boolean {
    return this.amount.greaterThan(0);
  }

  isNegative(): boolean {
    return this.amount.lessThan(0);
  }

  format(): string {
    return `${this.amount.toFixed(6)} ${this.unit}`;
  }

  toString(): string {
    return this.format();
  }
}

/**
 * Immutable RationalShare class (numerator: bigint, denominator: bigint)
 * with exact GCD reduction. Used for Deeded Timeshare (Devremülk) period co-ownership
 * (1/52 per unit) vs tapu unit share (1/23,400 across 450 units) and Arsa Payı math.
 */
export class RationalShare {
  readonly numerator: bigint;
  readonly denominator: bigint;

  constructor(numerator: bigint | number, denominator: bigint | number) {
    let num = BigInt(numerator);
    let den = BigInt(denominator);

    if (den === 0n) {
      throw new InvalidRationalError('Denominator cannot be zero in RationalShare');
    }

    // Normalize sign so denominator is always positive
    if (den < 0n) {
      num = -num;
      den = -den;
    }

    // Exact GCD reduction
    const common = gcdBigInt(num, den);
    this.numerator = num / common;
    this.denominator = den / common;
  }

  static from(numerator: bigint | number, denominator: bigint | number): RationalShare {
    return new RationalShare(numerator, denominator);
  }

  /**
   * Factory for standard 1/52 unit-period co-owner share (1 week out of 52 weeks in a unit).
   */
  static periodCoOwner(): RationalShare {
    return new RationalShare(1n, 52n);
  }

  /**
   * Factory for 1/23,400 resort-wide deeded Arsa Payı share
   * (450 units * 52 weeks = 23,400 total timeshare owner weeks).
   */
  static tapuUnitShare(totalResortWeeks: bigint | number = 23400n): RationalShare {
    return new RationalShare(1n, totalResortWeeks);
  }

  add(other: RationalShare): RationalShare {
    // a/b + c/d = (a*d + b*c) / (b*d)
    const newNum = this.numerator * other.denominator + other.numerator * this.denominator;
    const newDen = this.denominator * other.denominator;
    return new RationalShare(newNum, newDen);
  }

  subtract(other: RationalShare): RationalShare {
    const newNum = this.numerator * other.denominator - other.numerator * this.denominator;
    const newDen = this.denominator * other.denominator;
    return new RationalShare(newNum, newDen);
  }

  multiply(other: RationalShare): RationalShare {
    return new RationalShare(
      this.numerator * other.numerator,
      this.denominator * other.denominator,
    );
  }

  divide(other: RationalShare): RationalShare {
    if (other.numerator === 0n) {
      throw new InvalidRationalError('Division by zero in RationalShare');
    }
    return new RationalShare(
      this.numerator * other.denominator,
      this.denominator * other.numerator,
    );
  }

  equals(other: RationalShare): boolean {
    return (
      this.numerator === other.numerator &&
      this.denominator === other.denominator
    );
  }

  /**
   * Converts rational share to high-precision Decimal.
   */
  toDecimal(precision: number = 40): Decimal {
    const n = new Decimal(this.numerator.toString());
    const d = new Decimal(this.denominator.toString());
    return n.dividedBy(d).toDecimalPlaces(precision, Decimal.ROUND_HALF_EVEN);
  }

  /**
   * Applies rational share to Money with exact kuruş rounding.
   */
  multiplyMoney(money: Money): Money {
    return money.multiplyRatio(this.numerator, this.denominator);
  }

  toFractionString(): string {
    return `${this.numerator}/${this.denominator}`;
  }

  toString(): string {
    return this.toFractionString();
  }
}
