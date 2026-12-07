// The city's stockpile (docs/ECONOMY.md section 6, docs/ARCHITECTURE.md section 5): one shared store of every
// material, with no logistics. The economy hands it the work of each building type as a whole, so a run costs the
// number of types, never the number of buildings: producers put in so much a second, processors take some
// materials and give others at the pace the scarcest of what they take allows, shops take what they sell.
//
// A run lets any number of seconds pass in one closed-form step, so a tick and a long absence come out the same.
// It goes in stages: the producers first, then the works that take raw materials, then those that take what was
// made of them, so that a chain fills from the bottom up. Works of one stage that want the same material share
// what there is in proportion. What does not fit in the stockpile's room is sold.
import { type Decimal, ZERO } from '../core/decimal';
import { MATERIALS, type MaterialId } from '../data/materials';

const M = MATERIALS.length;

/** The index of a material in MATERIALS. */
export const MATERIAL_INDEX: ReadonlyMap<MaterialId, number> = new Map(MATERIALS.map((m, i) => [m, i]));

/** What all the buildings of one type do to the stockpile per second at full pace. */
export interface Work {
  /** The building type. */
  readonly def: number;
  /** [material index, amount a second] pairs. */
  readonly takes: readonly (readonly [number, Decimal])[];
  readonly gives: readonly (readonly [number, Decimal])[];
  /** Coins a second that come with its pace: a shop earns its stock bonus while it has what it sells. */
  readonly coins: Decimal;
}

/** One material over the last run, per second: made, used, and sold because it did not fit. */
export interface Flow {
  readonly made: Decimal;
  readonly used: Decimal;
  readonly sold: Decimal;
}

const NO_FLOW: Flow = { made: ZERO, used: ZERO, sold: ZERO };

/**
 * A share of what was wanted, at most 1. Rounding in the sums leaves a chain that makes exactly what it uses a hair
 * short (0.9999999999999999), which the Ledger would show in amber: within a billionth of all of it counts as all.
 */
export const whole = (share: number): number => (share > 1 - 1e-9 ? 1 : share);

export class Stockpile {
  /** How much of each material the city holds, by index in MATERIALS. */
  readonly amount: Decimal[] = MATERIALS.map(() => ZERO);
  /** For each material, the share of what the works wanted of it that there was in the last run; 1 if unwanted. */
  readonly supplied = new Float64Array(M).fill(1);
  /** For each building type, the pace its works ran at in the last run, from 0 to 1. */
  readonly pace: Float64Array;
  /** For each material, what the last run made, used and sold of it, per second. */
  flows: readonly Flow[] = MATERIALS.map(() => NO_FLOW);
  /** Coins a second from surplus sold in the last run. */
  sales: Decimal = ZERO;

  constructor(types: number) {
    this.pace = new Float64Array(types).fill(1);
  }

  get(m: MaterialId): Decimal {
    return this.amount[MATERIAL_INDEX.get(m) as number] as Decimal;
  }

  set(m: MaterialId, v: Decimal): void {
    this.amount[MATERIAL_INDEX.get(m) as number] = v;
  }

  add(m: MaterialId, v: Decimal): void {
    const i = MATERIAL_INDEX.get(m) as number;
    this.amount[i] = (this.amount[i] as Decimal).plus(v);
  }

  /**
   * Let `seconds` pass: the works of each stage in turn, then the sale of what does not fit in `room` at `price`
   * coins a unit. Without room (before the stockpile opens) nothing is sold and there is no limit. Returns the
   * coins it brought: the works' stock bonuses and the sale. A dry run works out the paces, the supply and the
   * flows as the run would, and leaves the amounts as they are.
   */
  run(
    stages: readonly (readonly Work[])[],
    seconds: number,
    room: readonly Decimal[] | null,
    price: readonly Decimal[],
    dry = false,
  ): Decimal {
    const have = this.amount.slice();
    const made: Decimal[] = MATERIALS.map(() => ZERO);
    const used: Decimal[] = MATERIALS.map(() => ZERO);
    const need: Decimal[] = MATERIALS.map(() => ZERO);
    const share = new Float64Array(M);
    this.supplied.fill(1);
    let coins = ZERO;
    for (const stage of stages) {
      need.fill(ZERO);
      for (const w of stage) for (const [i, r] of w.takes) need[i] = (need[i] as Decimal).plus(r.times(seconds));
      for (let i = 0; i < M; i++) {
        const n = need[i] as Decimal;
        share[i] = n.gt(0) ? whole((have[i] as Decimal).div(n).toNumber()) : 1;
        if (n.gt(0)) this.supplied[i] = share[i] as number;
      }
      for (const w of stage) {
        let pace = 1;
        for (const [i] of w.takes) pace = Math.min(pace, share[i] as number);
        this.pace[w.def] = pace;
        const s = seconds * pace;
        for (const [i, r] of w.takes) {
          const x = r.times(s);
          have[i] = (have[i] as Decimal).minus(x).max(0);
          used[i] = (used[i] as Decimal).plus(x);
        }
        for (const [i, r] of w.gives) {
          const x = r.times(s);
          have[i] = (have[i] as Decimal).plus(x);
          made[i] = (made[i] as Decimal).plus(x);
        }
        coins = coins.plus(w.coins.times(s));
      }
    }
    let sales = ZERO;
    const sold: Decimal[] = MATERIALS.map(() => ZERO);
    if (room)
      for (let i = 0; i < M; i++) {
        const over = (have[i] as Decimal).minus(room[i] as Decimal);
        if (!over.gt(0)) continue;
        sold[i] = over;
        have[i] = room[i] as Decimal;
        sales = sales.plus(over.times(price[i] as Decimal));
      }
    if (seconds > 0) {
      this.flows = MATERIALS.map((_, i) => ({
        made: (made[i] as Decimal).div(seconds),
        used: (used[i] as Decimal).div(seconds),
        sold: (sold[i] as Decimal).div(seconds),
      }));
      this.sales = sales.div(seconds);
    }
    if (!dry) for (let i = 0; i < M; i++) this.amount[i] = have[i] as Decimal;
    return coins.plus(sales);
  }
}
