// Money and other numbers that grow without bound are `Decimal`s (break_infinity.js): a mantissa and an exponent,
// so a city can earn 1e100 coins a second and keep going. Counts that stay small (buildings of a type, plots,
// citizens of one home) stay plain numbers. TypeScript refuses `+` and `*` between the two, which keeps them apart.
import Decimal, { type DecimalSource } from 'break_infinity.js';

export { Decimal, type DecimalSource };

export const ZERO = new Decimal(0);
export const ONE = new Decimal(1);

/** A Decimal from a number, a string or another Decimal. */
export const D = (v: DecimalSource): Decimal => new Decimal(v);

/** How a Decimal is written into a save: exact, short and readable ("1.5e3"). */
export const decimalToSave = (d: Decimal): string => d.toString();

/** A Decimal read back from a save. Returns null for anything that is not a finite number. */
export function decimalFromSave(v: unknown): Decimal | null {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  if (typeof v === 'string' && !/^-?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(v.trim())) return null;
  const d = new Decimal(v);
  return Number.isFinite(d.mantissa) && Number.isFinite(d.exponent) ? d : null;
}
