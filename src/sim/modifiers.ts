// The one modifier system (AGENTS.md section 3): every bonus and every penalty in the game is a stat name plus an
// operation, grouped by where it comes from. A stat's factor is the product of its multipliers times one plus the
// sum of its additions: multipliers from different sources compound, small additive bonuses pool
// (docs/ECONOMY.md section 1, "multiply, do not add").
//
// Stats so far:
//   output                 everything the city earns and makes (City Rank, the citizens' happiness)
//   output.<building id>   one building type (type upgrades, count milestones)
import { D, type Decimal, ONE } from '../core/decimal';

export type ModOp = 'mul' | 'add';

export interface Modifier {
  readonly stat: string;
  readonly op: ModOp;
  readonly value: number;
}

/** One line of a breakdown: where a modifier comes from and what it does. */
export interface ModLine {
  readonly source: string;
  readonly op: ModOp;
  readonly value: number;
}

export class Modifiers {
  private readonly sources = new Map<string, readonly Modifier[]>();
  private readonly cache = new Map<string, Decimal>();
  /** Grows with every change, so whoever caches a factor knows when to ask again. */
  version = 0;

  /** Replace everything one source gives. An empty list removes the source. */
  set(source: string, mods: readonly Modifier[]): void {
    const old = this.sources.get(source);
    if (old && old.length === mods.length && old.every((m, i) => same(m, mods[i] as Modifier))) return;
    if (!old && mods.length === 0) return;
    if (mods.length) this.sources.set(source, mods);
    else this.sources.delete(source);
    this.cache.clear();
    this.version++;
  }

  has(source: string): boolean {
    return this.sources.has(source);
  }

  /** The factor of a stat: its multipliers times one plus its additions. 1 when nothing touches it. */
  factor(stat: string): Decimal {
    let f = this.cache.get(stat);
    if (!f) {
      let mul = ONE;
      let add = 0;
      for (const list of this.sources.values())
        for (const m of list) {
          if (m.stat !== stat) continue;
          if (m.op === 'mul') mul = mul.times(m.value);
          else add += m.value;
        }
      f = add === 0 ? mul : mul.times(D(1 + add));
      this.cache.set(stat, f);
    }
    return f;
  }

  /** Every modifier on a stat with its source, for the breakdown on the selection card. */
  explain(stat: string): ModLine[] {
    const out: ModLine[] = [];
    for (const [source, list] of this.sources)
      for (const m of list) if (m.stat === stat) out.push({ source, op: m.op, value: m.value });
    return out;
  }
}

const same = (a: Modifier, b: Modifier): boolean => a.stat === b.stat && a.op === b.op && a.value === b.value;
