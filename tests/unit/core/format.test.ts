import { describe, expect, it } from 'vitest';
import { D, decimalFromSave, decimalToSave } from '../../../src/core/decimal';
import { formatNumber } from '../../../src/core/format';

const SUFFIXES = 'K M B T Qa Qi Sx Sp Oc No Dc'.split(' ');
const f = (v: Parameters<typeof formatNumber>[0], style?: 'whole' | 'rate' | 'price'): string =>
  formatNumber(v, SUFFIXES, style);

describe('formatNumber', () => {
  it('shows small numbers whole, cut and not rounded', () => {
    expect(f(0)).toBe('0');
    expect(f(7.99)).toBe('7');
    expect(f(999.999)).toBe('999');
  });

  it('keeps up to three digits of small rates and drops trailing zeros', () => {
    expect(f(0.25, 'rate')).toBe('0.25');
    expect(f(1.5, 'rate')).toBe('1.5');
    expect(f(2, 'rate')).toBe('2');
    expect(f(12.34, 'rate')).toBe('12.3');
    expect(f(123.9, 'rate')).toBe('123');
    expect(f(0.001, 'rate')).toBe('0.01');
    expect(f(0, 'rate')).toBe('0');
  });

  it('uses three significant digits with a suffix from a thousand on', () => {
    expect(f(1000)).toBe('1.00K');
    expect(f(1234)).toBe('1.23K');
    expect(f(1999)).toBe('1.99K');
    expect(f(12_345)).toBe('12.3K');
    expect(f(123_456)).toBe('123K');
    expect(f(1.23e6)).toBe('1.23M');
    expect(f(4.56e10)).toBe('45.6B');
    expect(f(7.89e14)).toBe('789T');
    expect(f(D('1e15'))).toBe('1.00Qa');
    expect(f(D('9.999e35'))).toBe('999Dc');
  });

  it('switches to scientific notation after the last suffix', () => {
    expect(f(D('1.234e36'))).toBe('1.23e36');
    expect(f(D('5e1000'))).toBe('5.00e1000');
  });

  it('never shows more than there is', () => {
    // 1.23 is 1.2299999... in binary; it must still read 1.23K, and 1.9999K must read 1.99K.
    expect(f(1230)).toBe('1.23K');
    expect(f(1999.9)).toBe('1.99K');
    expect(f(D('2.9999999999e6'))).toBe('2.99M');
  });

  it('rounds prices up, so a price never reads less than it is', () => {
    expect(f(15, 'price')).toBe('15');
    expect(f(16.05, 'price')).toBe('17');
    expect(f(1230, 'price')).toBe('1.23K');
    expect(f(1234, 'price')).toBe('1.24K');
    expect(f(999_500, 'price')).toBe('1.00M');
    expect(f(D('1.001e40'), 'price')).toBe('1.01e40');
  });

  it('writes negative numbers with a minus', () => {
    expect(f(-0.5, 'rate')).toBe('-0.5');
    expect(f(-2500)).toBe('-2.50K');
  });
});

describe('Decimal in saves', () => {
  it('round-trips exactly', () => {
    for (const v of ['0', '1.5', '123456789', '1.2345e300', '7e123456']) {
      const back = decimalFromSave(decimalToSave(D(v)));
      expect(back?.eq(D(v))).toBe(true);
    }
  });

  it('refuses what is not a number', () => {
    expect(decimalFromSave('abc')).toBeNull();
    expect(decimalFromSave('1e5e5')).toBeNull();
    expect(decimalFromSave({})).toBeNull();
    expect(decimalFromSave(null)).toBeNull();
    expect(decimalFromSave('NaN')).toBeNull();
    expect(decimalFromSave('Infinity')).toBeNull();
  });
});
