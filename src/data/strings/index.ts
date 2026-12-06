import { en, type StringKey } from './en';

export type { StringKey };

/**
 * Look up a piece of player-visible text. `{name}` placeholders are replaced from `params`. A key built at run time
 * that is missing comes back as itself, so the gap shows instead of breaking the line (a test checks the data).
 */
export function t(key: StringKey, params?: Readonly<Record<string, string | number>>): string {
  const text: string = en[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}
