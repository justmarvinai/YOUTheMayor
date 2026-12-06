// Numbers as the player reads them (docs/ECONOMY.md section 13): three significant digits with a short suffix,
// 1.23K, 45.6M, 789B, up to Dc (decillion), then scientific notation, 1.23e36. Digits are cut, never rounded
// up, so the counter never shows a coin more than there is. The suffixes are text and come from the string table;
// the interface passes them in.
import { D, type DecimalSource } from './decimal';

/**
 * 'whole' shows small numbers as whole numbers (coins, citizens); 'rate' keeps up to three digits (0.25/s);
 * 'price' is 'whole' rounded up instead of cut, so a price never reads less than it is and the player who sees
 * enough coins can always pay.
 */
export type NumberStyle = 'whole' | 'rate' | 'price';

/** Where scientific notation takes over: after the last suffix. */
const SCIENTIFIC_FROM = 36;

/** Cut a number to `decimals` places without rounding up. The nudge absorbs binary noise such as 1.23 = 1.2299…. */
const cut = (v: number, decimals: number): string => {
  const f = 10 ** decimals;
  return (Math.floor(v * f + 1e-9) / f).toFixed(decimals);
};

/**
 * Format a number. `suffixes` holds the eleven suffixes for 1e3 to 1e33 (K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, Dc),
 * in the player's language.
 */
export function formatNumber(value: DecimalSource, suffixes: readonly string[], style: NumberStyle = 'whole'): string {
  const d = D(value);
  if (d.lt(0)) return `-${formatNumber(d.neg(), suffixes, style)}`;
  if (style === 'price') {
    if (d.lt(1000)) return String(Math.ceil(d.toNumber() - 1e-9));
    // Up to the next number that three significant digits can show, then shown as usual.
    const step = D(10).pow(d.exponent - 2);
    return formatNumber(step.times(Math.ceil(d.div(step).toNumber() - 1e-9)), suffixes, 'whole');
  }
  if (d.lt(1000)) {
    const n = d.toNumber();
    if (style === 'whole') return String(Math.floor(n + 1e-9));
    if (n === 0) return '0';
    if (n < 0.01) return cut(0.01, 2);
    const decimals = n >= 100 ? 0 : n >= 10 ? 1 : 2;
    // Small rates lose their trailing zeros: 1.5/s, not 1.50/s.
    return cut(n, decimals).replace(/\.?0+$/, '');
  }
  const e = d.exponent;
  const m = d.mantissa;
  if (e >= SCIENTIFIC_FROM || e >= (suffixes.length + 1) * 3) return `${cut(m, 2)}e${e}`;
  const group = Math.floor(e / 3);
  const whole = e - group * 3 + 1;
  return `${cut(m * 10 ** (whole - 1), 3 - whole)}${suffixes[group - 1] ?? ''}`;
}
