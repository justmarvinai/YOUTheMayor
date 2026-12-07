// Numbers and lists as the interface writes them, in the player's language (docs/ECONOMY.md section 13).
import type { DecimalSource } from '../core/decimal';
import { formatNumber, type NumberStyle } from '../core/format';
import { hasText, type StringKey, t } from '../data/strings';

const SUFFIXES = t('number.suffixes').split(' ');

/** A count or an amount of coins: whole, cut, never more than there is. */
export const fmt = (v: DecimalSource, style: NumberStyle = 'whole'): string => formatNumber(v, SUFFIXES, style);

/** A price: rounded up, so whoever sees enough coins can pay. */
export const price = (v: DecimalSource): string => formatNumber(v, SUFFIXES, 'price');

/** An amount per second: "4.5/s". */
export const perSecond = (v: DecimalSource): string => t('number.rate', { value: formatNumber(v, SUFFIXES, 'rate') });

/** A small amount with up to three digits, such as a rate or a factor: 0.25, 1.5, 12.3. */
export const small = (v: DecimalSource): string => formatNumber(v, SUFFIXES, 'rate');

/** A bonus as whole percent: 0.25 is "25". */
export const pct = (v: number): string => String(Math.round(v * 100));

/** A list for a sentence: "a", "a and b", "a, b and c". */
export function listOf(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(t('list.comma'))}${t('list.and')}${items[items.length - 1]}`;
}

/** The text of a key built at run time, such as `building.<id>`. */
export const named = (key: string): string => t(key as StringKey);

/** A material's name to go with an amount as written: "1 Plank", "2 Planks". Food, Wood and the like stay as they are. */
export const materialNamed = (m: string, amount: string): string =>
  amount === '1' && hasText(`material.${m}.one`) ? t(`material.${m}.one` as StringKey) : named(`material.${m}`);
