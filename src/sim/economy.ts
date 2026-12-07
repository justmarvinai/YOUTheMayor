// The economy of one city (docs/ECONOMY.md, docs/ARCHITECTURE.md section 5).
//
// Output of a building = base × type multiplier × local multiplier × global multiplier. The economy never adds up
// buildings one by one: for each type it keeps how many there are and the sum of their local multipliers, and a
// tick multiplies those sums. A building's local multiplier depends on its spot (a road beside it, decorations,
// trees and residents nearby). When something is placed or removed, only the buildings within reach of it are
// looked at again, through the world's listener, so the cost of a change is the size of its neighbourhood and the
// cost of a tick is the number of building types.
//
// Needs (docs/GDD.md section 6.6) work the same way. A building that serves a cover need stamps its reach into that
// need's cover grid, and the homes under the stamp are asked again which needs they have; the city keeps, for each
// need, how many citizens have it. Citizens eat what their supply needs ask of the stockpile as one more piece of
// work per material, so a tick still costs the number of types.
//
// Happiness (docs/ECONOMY.md section 4) depends only on how many of a home's cover needs it has and on the city as a
// whole, so the economy keeps homes in rows by type and by set of cover needs, each row with its count and the sum
// of its local multipliers. The rent of a type is a sum over its rows, and the citizens' average over all rows.
import { D, type Decimal, ZERO } from '../core/decimal';
import { hash2, type Stream } from '../core/rng';
import {
  BUILDINGS,
  type BuildingDef,
  type Cost,
  EVOLVED_FROM,
  mainOutput,
  produces,
  type Synergy,
} from '../data/buildings';
import { ROAD_BONUS } from '../data/covers';
import { ECONOMY } from '../data/economy';
import { MATERIAL_DEFS, MATERIALS, type MaterialId } from '../data/materials';
import { COVER_NEEDS, coverBit, EATEN_NEEDS, NEEDS, type NeedDef } from '../data/needs';
import { RANKS, type RankDef, rankDef } from '../data/ranks';
import { UPGRADES, type UpgradeDef, upgradeDef } from '../data/upgrades';
import { CoverGrid, PointGrid } from './auras';
import { Modifiers } from './modifiers';
import { Scheduler, type Timer } from './scheduler';
import { MATERIAL_INDEX, Stockpile, type Work, whole } from './stockpile';
import { NATURE_BUSH_LAST, NATURE_ROCK, NATURE_TREE_FIRST, NATURE_TREE_LAST } from './world/terrain';
import type { World, WorldListener } from './world/world';

const N = BUILDINGS.length;
const BUILDING_INDEX = new Map(BUILDINGS.map((d, i) => [d.id, i]));
const TPS = ECONOMY.ticksPerSecond;
const MS_PER_TICK = 1000 / TPS;
/** Tiles around a footprint whose decorations count for its Beauty. */
export const BEAUTY_RADIUS = 3;
/** The widest customer radius of any shop: how far a change of residents can reach. */
const CUSTOMER_REACH = Math.max(0, ...BUILDINGS.map((d) => d.customers?.radius ?? 0));
/** How far the top-left tile of a shop with customers can lie from its far edge: its widest footprint, less one. */
const SHOP_SPAN = Math.max(0, ...BUILDINGS.map((d) => (d.customers ? Math.max(d.fw, d.fh) - 1 : 0)));
/** The types with customers: a change of residents asks only them again. */
const SHOPS = Uint8Array.from(BUILDINGS, (d) => (d.customers ? 1 : 0));
/**
 * For each tag that some synergy counts (docs/GDD.md section 6.5): the types that count it, and the widest radius
 * they count it in. When something of the tag comes or goes, only those types within that radius are asked again.
 */
const TAGS: ReadonlyMap<string, { readonly users: Uint8Array; readonly reach: number }> = new Map(
  [...new Set(BUILDINGS.flatMap((d) => (d.synergies ?? []).map((s) => s.from)))].map((tag) => {
    const users = new Uint8Array(N);
    let reach = 0;
    BUILDINGS.forEach((d, i) => {
      for (const s of d.synergies ?? [])
        if (s.from === tag) {
          users[i] = 1;
          reach = Math.max(reach, s.radius);
        }
    });
    return [tag, { users, reach }];
  }),
);
/**
 * What lies about by itself and counts as a tag, as a range of nature codes: every tree of the forest is a `tree`,
 * every rock of the scrub a `rock`.
 */
const NATURE_TAGS: Readonly<Record<string, readonly [number, number]>> = {
  tree: [NATURE_TREE_FIRST, NATURE_TREE_LAST],
  rock: [NATURE_ROCK, NATURE_ROCK],
};
/** The nature codes that make a spot pretty: the trees and the bushes, which follow them. */
const GREEN_FIRST = NATURE_TREE_FIRST;
const GREEN_LAST = NATURE_BUSH_LAST;
/** For each building type, the bits of the cover needs it serves (src/data/needs.ts); 0 for most. */
const SERVES = Uint32Array.from(BUILDINGS, (d) =>
  (d.serves?.needs ?? []).reduce((bits, id) => (coverBit(id) >= 0 ? bits | (1 << coverBit(id)) : bits), 0),
);
/** The types that are homes: a change of cover asks only them again. */
const HOME_TYPES = Uint8Array.from(BUILDINGS, (d) => (d.home ? 1 : 0));
/** The home types, in the order of BUILDINGS, and each type's place among them (-1 for any other type). */
const HOME_DEFS: readonly number[] = BUILDINGS.flatMap((d, i) => (d.home ? [i] : []));
const HOME_ROW = Int32Array.from(BUILDINGS, (_, i) => HOME_DEFS.indexOf(i));
/** How many sets of cover needs a home can have, and how many needs are in each set. */
const SETS = 1 << COVER_NEEDS.length;
const SIZE = Uint8Array.from({ length: SETS }, (_, m) => {
  let n = 0;
  for (let k = m; k; k &= k - 1) n++;
  return n;
});
const MOOD = ECONOMY.happiness;
/**
 * Where the citizens' use of each eaten need keeps its pace in the stockpile: in the slots after the building types,
 * in the order of EATEN_NEEDS.
 */
const EATS_SLOT = N;
/** Input within this long counts as being at the game: bubbles appear only then. */
const ATTENDED_MS = 3 * 60_000;
/** The City Rank from which the stockpile has room and sells what does not fit (docs/CONTENT.md section 10). */
const STOCKPILE_RANK = RANKS.findIndex((r) => r.opens.includes('stockpile')) + 1 || Number.POSITIVE_INFINITY;
const HOUR_MS = 3_600_000;

/** How many count milestones a type has reached with `n` buildings. */
export function milestonesAt(n: number): number {
  const m = ECONOMY.milestones;
  let k = 0;
  for (const at of m.at) if (n >= at) k++;
  const last = m.at[m.at.length - 1] as number;
  if (n > last) k += Math.floor((n - last) / m.every);
  return k;
}

/** The count of the next milestone above `n`. */
export function nextMilestone(n: number): number {
  const m = ECONOMY.milestones;
  for (const at of m.at) if (n < at) return at;
  const last = m.at[m.at.length - 1] as number;
  return last + (Math.floor((n - last) / m.every) + 1) * m.every;
}

/**
 * The factor of a happiness from 0 to 100 (docs/ECONOMY.md section 4): ×1 at neutral, rising evenly to ×`cap` at
 * 100 and falling evenly to ×(1 − low) at 0.
 */
export function moodFactor(h: number, cap: number = MOOD.cap): number {
  return h >= MOOD.neutral
    ? 1 + ((h - MOOD.neutral) / (100 - MOOD.neutral)) * (cap - 1)
    : 1 - ((MOOD.neutral - h) / MOOD.neutral) * MOOD.low;
}

/** The Beauty bonus for so many Beauty points: the first decorations count most, the total stays below the cap. */
export const beautyBonus = (points: number): number =>
  points <= 0 ? 0 : ECONOMY.beauty.cap * (1 - Math.exp(-points / ECONOMY.beauty.scale));

/**
 * The bonus of a synergy with `count` of its things near: about +each for the first, a little less for every one
 * after, and never quite the cap (docs/GDD.md section 6.5: caps and diminishing returns).
 */
export const synergyBonus = (s: Synergy, count: number): number =>
  count <= 0 ? 0 : s.cap * (1 - Math.exp(-(count * s.each) / s.cap));

/** Amounts of materials: what something costs from the stockpile, or, negative, what it gives back. */
export type Bill = readonly (readonly [MaterialId, Decimal])[];

/** The same amounts the other way round: what was taken is given back. */
export const negate = (bill: Bill): Bill => bill.map(([m, a]) => [m, a.neg()] as const);

/** Two bills as one, each material once. */
export function addBills(a: Bill, b: Bill): Bill {
  const sum = new Map<MaterialId, Decimal>();
  for (const [m, v] of [...a, ...b]) sum.set(m, (sum.get(m) ?? ZERO).plus(v));
  return [...sum].filter(([, v]) => !v.eq(0));
}

/** One synergy of a building at a spot: how many of its things are near, and the bonus they give. */
export interface SynergyTerm {
  readonly from: string;
  readonly count: number;
  readonly bonus: number;
}

/** What a building's own spot gives it. Each is a bonus: 0.25 is +25%. */
export interface LocalTerms {
  road: number;
  beauty: number;
  /** Beauty points around it, before the diminishing curve, nature's included. */
  beautyPoints: number;
  /** The part of those points that the trees and bushes around it give. */
  naturePoints: number;
  customers: number;
  /** Residents within the shop's reach. */
  residents: number;
  /** All its synergies together (at most the cap of them all, `ECONOMY.synergy.cap`), and each of them. */
  synergy: number;
  synergies: readonly SynergyTerm[];
}

const NO_SYNERGIES: readonly SynergyTerm[] = [];

/**
 * What a building of a type would get at a spot before it stands there, for the plate beside the ghost (docs/GDD.md
 * section 6.2): its own yield there, and what it would do for the buildings around it.
 */
export interface SpotPreview {
  /** What the spot gives it, for a building that earns or makes something; null for any other. */
  readonly terms: LocalTerms | null;
  /** The local multiplier those terms make: (1 + synergies) × (1 + road) × (1 + Beauty) × (1 + customers). */
  readonly local: number;
  /** Coins a second it would earn there, with the city's multipliers as they are now. */
  readonly coins: Decimal;
  /** What it would make of its main material a second there, at full pace; null if it makes nothing. */
  readonly makes: { readonly material: MaterialId; readonly amount: Decimal } | null;
  /**
   * A home: the cover needs it would have there (bits), its happiness and the factor of its rent, how many of its
   * open needs would be met in full, and how many are open; null for any other building.
   */
  readonly home: {
    readonly bits: number;
    readonly value: number;
    readonly factor: number;
    readonly met: number;
    readonly open: number;
  } | null;
  /** A building that serves needs: the homes it would reach there, and their citizens; null for any other. */
  readonly reach: { readonly homes: number; readonly citizens: number } | null;
  /** A building with Beauty: how many buildings that earn or make something it would make prettier. */
  readonly pretty: number;
  /** How many buildings would count it for a synergy of theirs: the bakeries near a farm field. */
  readonly boosts: number;
}

export interface Bubble {
  readonly key: number;
  readonly entity: number;
  readonly value: Decimal;
  /** World time it appeared, in milliseconds. */
  readonly born: number;
}

/** What happened in the economy that the interface may want to show. */
export type EconomyEvent =
  | { readonly kind: 'pop' | 'burst'; readonly entity: number; readonly coins: Decimal }
  | { readonly kind: 'harvest'; readonly entity: number; readonly material: MaterialId; readonly amount: Decimal }
  | { readonly kind: 'milestone'; readonly def: number; readonly count: number; readonly entity: number }
  | { readonly kind: 'upgrade'; readonly upgrade: string }
  | { readonly kind: 'rank'; readonly rank: number }
  | { readonly kind: 'brownout'; readonly on: boolean }
  /** Citizens went short of a supply need that hurts when it is short (Food), or have enough again. */
  | { readonly kind: 'short'; readonly need: string; readonly on: boolean }
  /** A home evolved in place: `entity` is the home as it is now, `from` and `to` its types before and after. */
  | { readonly kind: 'evolve'; readonly entity: number; readonly from: number; readonly to: number }
  /**
   * A building that serves needs was placed (`entity`), and the `homes` it reaches have a need they want now that
   * they did not have before: `needs` holds those needs as cover bits.
   */
  | { readonly kind: 'reached'; readonly entity: number; readonly homes: readonly number[]; readonly needs: number };

/** The city's power (docs/GDD.md section 6.10): one number for the whole city, worked out per type. */
export interface PowerState {
  /** What the power plants supply, and what the buildings that use power want. */
  readonly supply: number;
  readonly demand: number;
  /** The share of the demand that the supply covers, 0 to 1: 0 without a power plant, 1 when nothing wants any. */
  readonly share: number;
  /** How deep a brownout is, 0 to 1: 0 while the supply covers at least half of the demand, 1 at none. */
  readonly brownout: number;
}

/** How happy the city is (docs/ECONOMY.md section 4): its citizens' average, and where it comes from. */
export interface Mood {
  /** Whether homes have needs yet. Before, every home is neutral and happiness changes nothing. */
  readonly open: boolean;
  /** The citizens' average happiness, 0 to 100, and the factor of everything the city earns and makes. */
  readonly value: number;
  readonly factor: number;
  /** On average, the points the citizens have from their needs; the points they lose to hunger and a brownout. */
  readonly needs: number;
  readonly hunger: number;
  readonly brownout: number;
}

/** How happy one home is, and why. */
export interface HomeMood {
  /** Its happiness, 0 to 100, and the factor of its rent. */
  readonly value: number;
  readonly factor: number;
  /** The points it has from its needs, and loses to hunger and a brownout. */
  readonly needs: number;
  readonly hunger: number;
  readonly brownout: number;
  /** How many of its open needs are met in full, and how many are open. */
  readonly met: number;
  readonly open: number;
}

const CALM: Mood = { open: false, value: MOOD.neutral, factor: 1, needs: 0, hunger: 0, brownout: 0 };

/** How far a city is from its next rank. */
export interface RankGoal {
  readonly rank: number;
  readonly def: RankDef;
  readonly population: number;
  readonly needs: readonly { readonly building: string; readonly count: number; readonly have: number }[];
  readonly ready: boolean;
}

/** What a city earned while nobody was at it. */
export interface AwayEarnings {
  /** Time away, and the part of it that counted, in milliseconds. */
  readonly awayMs: number;
  readonly countedMs: number;
  readonly coins: Decimal;
  /** Food the store gained while away. */
  readonly food: Decimal;
}

export class Economy implements WorldListener {
  coins: Decimal = D(ECONOMY.startCoins);
  /** Coins earned in all, by every means. */
  earned: Decimal = ZERO;
  /** The materials the city holds, and what flowed through them in the last tick. */
  readonly stockpile = new Stockpile(N + EATEN_NEEDS.length);
  /** City Rank, counted from 1 (Hamlet). */
  rank = 1;
  readonly upgrades = new Set<string>();
  readonly mods = new Modifiers();
  readonly scheduler = new Scheduler();
  /** Per building type: how many stand, and the sum of their local multipliers. */
  readonly count = new Int32Array(N);
  readonly sumLocal = new Float64Array(N);
  /** Per entity: its local multiplier (0 for buildings that produce nothing). */
  local = new Float64Array(256);
  /** Beauty points of decorations, on their tiles. */
  readonly beauty = new PointGrid();
  /** Citizens of homes, on the middle tile of each home. */
  readonly residents = new PointGrid();
  /** For each tag that a synergy counts, one point on the middle tile of every building that carries it. */
  private readonly tagged = new Map<string, PointGrid>([...TAGS.keys()].map((tag) => [tag, new PointGrid()]));
  /** For each cover need, in the order of COVER_NEEDS: how many buildings that serve it reach each tile. */
  private readonly reach = COVER_NEEDS.map(() => new CoverGrid());
  /** Per entity: the bits of the cover needs a home has, in the order of COVER_NEEDS (0 for other buildings). */
  private met = new Uint32Array(256);
  /** For each cover need: the citizens who have it, and the homes. */
  readonly coveredCitizens = new Float64Array(COVER_NEEDS.length);
  readonly coveredHomes = new Int32Array(COVER_NEEDS.length);
  /**
   * For each home type and each set of cover needs (the bits of `met`), at [row × SETS + set]: how many homes of
   * the type have exactly that set, and the sum of their local multipliers.
   */
  private readonly homesIn = new Int32Array(HOME_DEFS.length * SETS);
  private readonly localIn = new Float64Array(HOME_DEFS.length * SETS);
  population = 0;
  /** World time of the player's last input. */
  lastInput = 0;
  /** Entities on screen that may get a bubble; the interface keeps this up to date. */
  visible: readonly number[] = [];
  readonly bubbles = new Map<number, Bubble>();
  /** News for the interface, oldest first. The interface takes them. */
  readonly events: EconomyEvent[] = [];
  /** During one action (`together`), the homes that lost cover needs in it, with those needs. */
  private lostInAction: Map<number, number> | null = null;
  /**
   * Grows with every change of what stands where, and with the rank: whatever the overlays show of the city may
   * have changed (docs/UI_UX.md section 5).
   */
  revision = 0;

  private readonly world: World;
  private readonly random: Stream;
  private listening = true;
  private dirty = true;
  private seenMods = -1;
  private readonly typeMult: Decimal[] = Array.from({ length: N }, () => D(1));
  private global = D(1);
  /** Coins a second that need nothing from the stockpile. */
  private rateCoins = ZERO;
  /** The work of every type on the stockpile, in the stages of a run; and the same without the citizens' meals. */
  private stages: Work[][] = [];
  private idleStages: Work[][] = [];
  /** Room for each material, or null before the stockpile opens; and what a unit of each sells for. */
  private room: Decimal[] | null = null;
  /** Power supplied and wanted, and the share of the demand covered: 0 without a power plant. */
  private powerSupply = 0;
  private powerDemand = 0;
  private gridShare = 0;
  /** Whether the last tick had a brownout, for the news when it starts or ends. */
  private dark = false;
  /** For each eaten need: whether the citizens went short of it in the last tick, for the news. */
  private readonly short = EATEN_NEEDS.map(() => false);
  /** The city's happiness as last worked out. */
  private mood: Mood = CALM;
  /** The cover needs open at the city's rank, as bits, and how many needs are open in all. */
  private openSet = 0;
  private openNeeds = 0;
  /** The open supply needs: their shares summed, and how many of them are met in full. */
  private supplyMet = 0;
  private supplyFull = 0;
  /** The happiness of a home with so many of its cover needs met, from none to all, and the factor of its rent. */
  private readonly moodBy = new Float64Array(COVER_NEEDS.length + 1).fill(MOOD.neutral);
  private readonly rentBy = new Float64Array(COVER_NEEDS.length + 1).fill(1);
  /** The share of each eaten need that happiness was worked out with: when one changes, it is worked out again. */
  private readonly fed = new Float64Array(EATEN_NEEDS.length).fill(1);
  private unitPrice: Decimal[] = MATERIALS.map(() => ZERO);
  private seenRank = 0;
  private nextBubble = 1;
  private readonly seen = new Set<number>();
  private readonly near: number[] = [];

  constructor(world: World, random: Stream) {
    this.world = world;
    this.random = random;
    this.scheduler.in(ECONOMY.bubbles.every * TPS, 'bubble.spawn');
  }

  // ── what things cost ─────────────────────────────────────────────────────────────────────

  /** The price of the next building of a type: base × growth ^ owned. */
  price(def: number): Decimal {
    const c = (BUILDINGS[def] as BuildingDef).cost;
    return c ? coinsOf(c, this.count[def] as number) : ZERO;
  }

  /**
   * What demolishing one gives back: exactly what the last one cost. For a home of a tier homes evolve into, that is
   * the fee of the last evolution into it, and what one more of the tier it evolved from costs now (that tier's own
   * fee and the tier below, down to the home that is bought), so that building, evolving and demolishing again is
   * always neutral.
   */
  refund(def: number): Decimal {
    const d = BUILDINGS[def] as BuildingDef;
    const n = this.count[def] as number;
    if (n <= 0) return ZERO;
    if (d.evolve) return coinsOf(d.evolve.cost, n - 1).plus(this.worth(EVOLVED_FROM[def] as number));
    return d.cost ? coinsOf(d.cost, n - 1) : ZERO;
  }

  /**
   * The materials the next building of a type costs from the stockpile: amount × growth ^ (owned ÷ 2), rounded up
   * to whole units, so they grow more slowly than its price in coins (docs/ECONOMY.md section 2). Most cost none.
   */
  materialPrice(def: number): Bill {
    return bill((BUILDINGS[def] as BuildingDef).cost, this.count[def] as number);
  }

  /** What demolishing one gives back of them: exactly what the last one cost, the way `refund` counts it. */
  materialRefund(def: number): Bill {
    const d = BUILDINGS[def] as BuildingDef;
    const n = this.count[def] as number;
    if (n <= 0) return [];
    if (d.evolve) return addBills(bill(d.evolve.cost, n - 1), this.materialWorth(EVOLVED_FROM[def] as number));
    return bill(d.cost, n - 1);
  }

  /** The fee of the next evolution into a tier of home: its coins, with how many of that tier the city owns. */
  evolveFee(def: number): Decimal {
    const c = (BUILDINGS[def] as BuildingDef).evolve?.cost;
    return c ? coinsOf(c, this.count[def] as number) : ZERO;
  }

  /** The materials the next evolution into a tier of home costs. */
  evolveBill(def: number): Bill {
    return bill((BUILDINGS[def] as BuildingDef).evolve?.cost, this.count[def] as number);
  }

  /** What one more of a type would cost in coins now: its price, or for an evolved tier its fee and its way there. */
  private worth(def: number): Decimal {
    const d = BUILDINGS[def];
    if (!d) return ZERO;
    return d.evolve ? this.evolveFee(def).plus(this.worth(EVOLVED_FROM[def] as number)) : this.price(def);
  }

  /** The same in materials. */
  private materialWorth(def: number): Bill {
    const d = BUILDINGS[def];
    if (!d) return [];
    return d.evolve
      ? addBills(this.evolveBill(def), this.materialWorth(EVOLVED_FROM[def] as number))
      : this.materialPrice(def);
  }

  /** Whether the stockpile holds everything a bill asks for. */
  hasMaterials(b: Bill): boolean {
    return b.every(([m, a]) => !a.gt(0) || this.stockpile.get(m).gte(a));
  }

  /** Take what a bill asks for from the stockpile; what it gives back (negative amounts) is put in. */
  spend(b: Bill): void {
    for (const [m, a] of b) this.stockpile.add(m, a.neg());
  }

  /** The price of the next land plot, after `bought` plots. */
  landPrice(bought: number): Decimal {
    return D(ECONOMY.land.growth).pow(bought).times(ECONOMY.land.base);
  }

  canAfford(amount: Decimal): boolean {
    return this.coins.gte(amount);
  }

  /** Take coins (negative to give them). */
  pay(amount: Decimal): void {
    this.coins = this.coins.minus(amount);
  }

  // ── multipliers ──────────────────────────────────────────────────────────────────────────

  private refresh(): void {
    if (this.mods.version !== this.seenMods) {
      this.seenMods = this.mods.version;
      for (let d = 0; d < N; d++) this.typeMult[d] = this.mods.factor(`output.${(BUILDINGS[d] as BuildingDef).id}`);
      this.global = this.mods.factor('output');
      const sale = this.mods.factor('sale').times(ECONOMY.materials.sale);
      this.unitPrice = MATERIALS.map((m) => sale.times(MATERIAL_DEFS[m].value));
      this.dirty = true;
    }
    if (this.rank !== this.seenRank) {
      this.seenRank = this.rank;
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.dirty = false;
    // Power first: what the plants supply decides how much more every building that uses power makes.
    let supply = 0;
    let want = 0;
    for (let d = 0; d < N; d++) {
      const n = this.count[d] as number;
      const p = (BUILDINGS[d] as BuildingDef).power;
      if (!n || !p) continue;
      if (p.supply) supply += (this.typeMult[d] as Decimal).toNumber() * p.supply * n;
      if (p.use) want += p.use * n;
    }
    this.powerSupply = supply;
    this.powerDemand = want;
    this.gridShare = supply > 0 ? (want > 0 ? whole(Math.min(1, supply / want)) : 1) : 0;
    // Happiness next: it scales the rent of every home, and through the citizens' average everything else.
    this.feel();
    let coins = ZERO;
    let storage = 0;
    const stages: Work[][] = [];
    const stage = (n: number): Work[] => {
      for (let k = stages.length; k <= n; k++) stages.push([]);
      return stages[n] as Work[];
    };
    for (let d = 0; d < N; d++) {
      const n = this.count[d] as number;
      if (!n) continue;
      const def = BUILDINGS[d] as BuildingDef;
      storage += (def.storage ?? 0) * n;
      // A home type's local multipliers count each with the factor of its happiness, row by row.
      const row = HOME_ROW[d] as number;
      const local = row >= 0 ? this.rentSum(row) : (this.sumLocal[d] as number);
      const m = (this.typeMult[d] as Decimal)
        .times(this.global)
        .times(local * (def.power?.use ? 1 + this.gridShare : 1));
      const base = coinBase(def);
      const r = base > 0 ? m.times(base) : ZERO;
      // A shop's stock bonus is as much again as its base, while the stockpile has what it sells.
      if (def.stock) {
        const i = MATERIAL_INDEX.get(def.stock.material) as number;
        stage(MATERIAL_DEFS[def.stock.material].tier).push({
          def: d,
          takes: [[i, D(def.stock.use * n)]],
          gives: [],
          coins: r,
        });
      }
      coins = coins.plus(r);
      if (def.recipe) {
        const pairs = (a: Readonly<Partial<Record<MaterialId, number>>> | undefined): [number, Decimal][] =>
          Object.entries(a ?? {})
            .filter(([, v]) => v)
            .map(([k, v]) => [MATERIAL_INDEX.get(k as MaterialId) as number, m.times(v as number)]);
        const takes = pairs(def.recipe.takes);
        let tier = 0;
        for (const k of Object.keys(def.recipe.takes ?? {})) tier = Math.max(tier, MATERIAL_DEFS[k as MaterialId].tier);
        stage(tier).push({ def: d, takes, gives: pairs(def.recipe.gives), coins: ZERO });
      }
    }
    // The citizens eat what their open supply needs ask for, beside the shops that sell the same. Their meals do not
    // grow with any multiplier: a citizen eats as much in a Megacity as in a Village.
    if (this.population > 0)
      EATEN_NEEDS.forEach((need, k) => {
        const eats = need.eats;
        if (!eats || need.rank > this.rank) return;
        stage(MATERIAL_DEFS[eats.material].tier).push({
          def: EATS_SLOT + k,
          takes: [[MATERIAL_INDEX.get(eats.material) as number, D(eats.perCitizen * this.population)]],
          gives: [],
          coins: ZERO,
        });
      });
    this.rateCoins = coins;
    this.stages = stages;
    // While nobody is at the game nothing bad may happen (docs/GDD.md section 8), so the citizens do not eat then:
    // a stock cannot run out behind the player's back.
    this.idleStages = stages.map((st) => st.filter((w) => w.def < EATS_SLOT));
    const room = this.mods.factor('storage').times(1 + storage);
    this.room = this.rank >= STOCKPILE_RANK ? MATERIALS.map((k) => room.times(MATERIAL_DEFS[k].storage)) : null;
  }

  /**
   * Work out happiness (docs/ECONOMY.md section 4) from the needs open at the city's rank, the supply needs as the
   * last tick met them, and the grid: for a home with so many of its cover needs met, its happiness and the factor
   * of its rent; then the citizens' average, whose factor joins the global multiplier. Costs the rows of the homes.
   */
  private feel(): void {
    let set = 0;
    let open = 0;
    let supply = 0;
    let full = 0;
    let hunger = 0;
    for (const need of NEEDS) {
      if (!this.needOpen(need)) continue;
      open++;
      if (need.kind === 'cover') {
        set |= 1 << coverBit(need.id);
        continue;
      }
      const share = this.shareOf(need);
      supply += share;
      if (share >= 1) full++;
      if (need.eats?.hurts) hunger += MOOD.hunger * (1 - share);
    }
    EATEN_NEEDS.forEach((need, k) => {
      this.fed[k] = this.shareOf(need);
    });
    const brownout = open ? MOOD.brownout * this.depth() : 0;
    this.openSet = set;
    this.openNeeds = open;
    this.supplyMet = supply;
    this.supplyFull = full;
    for (let c = 0; c <= COVER_NEEDS.length; c++) {
      const h = open ? clamp(MOOD.neutral + (MOOD.needs * (c + supply)) / open - hunger - brownout) : MOOD.neutral;
      this.moodBy[c] = h;
      this.rentBy[c] = moodFactor(h);
    }
    let citizens = 0;
    let sum = 0;
    let needs = 0;
    HOME_DEFS.forEach((d, row) => {
      const per = (BUILDINGS[d] as BuildingDef).home?.citizens ?? 0;
      for (let m = 0; m < SETS; m++) {
        const n = this.homesIn[row * SETS + m] as number;
        if (!n) continue;
        const c = SIZE[m & set] as number;
        citizens += n * per;
        sum += n * per * (this.moodBy[c] as number);
        if (open) needs += (n * per * MOOD.needs * (c + supply)) / open;
      }
    });
    const value = open && citizens > 0 ? sum / citizens : MOOD.neutral;
    const factor = moodFactor(value);
    this.mood = {
      open: open > 0,
      value,
      factor,
      needs: citizens > 0 ? needs / citizens : 0,
      hunger: open ? hunger : 0,
      brownout,
    };
    this.mods.set('happiness', factor !== 1 ? [{ stat: 'output', op: 'mul', value: factor }] : []);
    if (this.mods.version !== this.seenMods) {
      // Only the global stat changed: the type multipliers and the sale price stay as they were.
      this.seenMods = this.mods.version;
      this.global = this.mods.factor('output');
    }
  }

  /** A home type's local multipliers, each with the factor of the rent of its row's happiness. */
  private rentSum(row: number): number {
    let sum = 0;
    for (let m = 0; m < SETS; m++) {
      const local = this.localIn[row * SETS + m] as number;
      if (local) sum += local * (this.rentBy[SIZE[m & this.openSet] as number] as number);
    }
    return sum;
  }

  /** How deep a brownout is, 0 to 1: 0 while the supply covers at least half of the demand, and without a plant. */
  private depth(): number {
    const low = ECONOMY.power.brownout;
    return this.powerSupply > 0 && this.gridShare < low ? 1 - this.gridShare / low : 0;
  }

  /** How far a supply need is met, as `supplyShare` says, from what the last refresh and tick left. */
  private shareOf(need: NeedDef): number {
    const k = EATEN_NEEDS.indexOf(need);
    if (k < 0) return this.gridShare;
    return this.needOpen(need) && this.population > 0 ? (this.stockpile.pace[EATS_SLOT + k] as number) : 1;
  }

  /** The type multiplier: type upgrades and count milestones. */
  typeFactor(def: number): Decimal {
    this.refresh();
    return this.typeMult[def] as Decimal;
  }

  /**
   * What power does for the buildings of a type: 1 + the share of the demand the supply covers, for a type that uses
   * power; 1 for the rest, and for every type while the city has no power plant.
   */
  powerFactor(def: number): number {
    this.refresh();
    return (BUILDINGS[def] as BuildingDef).power?.use ? 1 + this.gridShare : 1;
  }

  /** The city's power as it stands. */
  power(): PowerState {
    this.refresh();
    return { supply: this.powerSupply, demand: this.powerDemand, share: this.gridShare, brownout: this.depth() };
  }

  // ── needs ────────────────────────────────────────────────────────────────────────────────

  /** Whether homes want a need yet: from its City Rank on (docs/CONTENT.md section 10). */
  needOpen(need: NeedDef): boolean {
    return this.rank >= need.rank;
  }

  /**
   * How far the city meets a supply need, 0 to 1: of what the citizens wanted of its material in the last tick, the
   * share they had (all of it while they want none); for power, the share of the demand that the grid covers, 0
   * without a power plant.
   */
  supplyShare(need: NeedDef): number {
    this.refresh();
    return this.shareOf(need);
  }

  /** What the citizens want of an eaten need's material a second: none before the need opens. */
  eaten(need: NeedDef): Decimal {
    return need.eats && this.needOpen(need) ? D(need.eats.perCitizen * this.population) : ZERO;
  }

  /** The bits of the cover needs a home has, in the order of COVER_NEEDS; 0 for anything else. */
  coverOf(id: number): number {
    return this.world.entities.alive(id) ? (this.met[id] as number) : 0;
  }

  /** How happy the city is: its citizens' average, as of the last tick. */
  happiness(): Mood {
    this.refresh();
    return this.mood;
  }

  /** How happy a home is, and why; null for anything that is not a home. */
  homeMood(id: number): HomeMood | null {
    const e = this.world.entities;
    if (!e.alive(id) || !(BUILDINGS[e.def[id] as number] as BuildingDef).home) return null;
    this.refresh();
    const c = SIZE[(this.met[id] as number) & this.openSet] as number;
    const open = this.openNeeds;
    return {
      value: this.moodBy[c] as number,
      factor: this.rentBy[c] as number,
      needs: open ? (MOOD.needs * (c + this.supplyMet)) / open : 0,
      hunger: this.mood.hunger,
      brownout: this.mood.brownout,
      met: c + this.supplyFull,
      open,
    };
  }

  /**
   * How many of a home's open needs are met in full: the cover needs it has, and the supply needs the city meets
   * entirely. A home evolves with enough of them.
   */
  needsMet(id: number): number {
    return this.homeMood(id)?.met ?? 0;
  }

  /** The homes a building that serves needs reaches, and their citizens, for its card. Costs the size of its reach. */
  reached(id: number): { homes: number; citizens: number } {
    const e = this.world.entities;
    const def = e.alive(id) ? BUILDINGS[e.def[id] as number] : undefined;
    let homes = 0;
    let citizens = 0;
    if (def?.serves) {
      const [x0, y0, x1, y1] = this.reachOf(id, def);
      this.visit(x0, y0, x1, y1, id, HOME_TYPES, (h) => {
        homes++;
        citizens += (BUILDINGS[e.def[h] as number] as BuildingDef).home?.citizens ?? 0;
      });
    }
    return { homes, citizens };
  }

  /** The global multiplier: City Rank, and later skills, council, policies and the rest. */
  globalFactor(): Decimal {
    this.refresh();
    return this.global;
  }

  /** Coins per second as the city runs now: its buildings, the shops as well stocked as they are, the sale. */
  income(): Decimal {
    this.refresh();
    let coins = this.rateCoins.plus(this.stockpile.sales);
    const pace = this.stockpile.pace;
    for (const stage of this.stages) for (const w of stage) coins = coins.plus(w.coins.times(pace[w.def] as number));
    return coins;
  }

  /** The share of what the city's works wanted of a material that there was in the last tick, 0 to 1. */
  supplied(m: MaterialId): number {
    return this.stockpile.supplied[MATERIAL_INDEX.get(m) as number] as number;
  }

  /** What the city's works and shops want of a material a second, running at full pace. */
  demand(m: MaterialId): Decimal {
    this.refresh();
    const i = MATERIAL_INDEX.get(m) as number;
    let sum = ZERO;
    for (const stage of this.stages)
      for (const w of stage) for (const [k, r] of w.takes) if (k === i) sum = sum.plus(r);
    return sum;
  }

  /** The pace the buildings of a type ran at in the last tick, 0 to 1: below 1 when what they take ran short. */
  paceOf(def: number): number {
    return this.stockpile.pace[def] as number;
  }

  /** What one building makes of its main material a second, as it stands now, at the pace of its type. */
  outputOf(id: number): Decimal {
    const e = this.world.entities;
    if (!e.alive(id)) return ZERO;
    const d = e.def[id] as number;
    const out = mainOutput(BUILDINGS[d] as BuildingDef);
    if (!out) return ZERO;
    return this.typeFactor(d)
      .times(this.global)
      .times(out.perSecond * (this.local[id] as number) * this.paceOf(d) * this.powerFactor(d));
  }

  /** Room for a material in the stockpile, or null while it has no limit (before the stockpile opens). */
  roomFor(m: MaterialId): Decimal | null {
    this.refresh();
    return this.room ? (this.room[MATERIAL_INDEX.get(m) as number] as Decimal) : null;
  }

  /** What a unit of a material sells for when it does not fit. */
  salePrice(m: MaterialId): Decimal {
    this.refresh();
    return this.unitPrice[MATERIAL_INDEX.get(m) as number] as Decimal;
  }

  /** Whether any building type the city owns makes or uses a material, so that the interface shows it. */
  touches(m: MaterialId): boolean {
    this.refresh();
    const i = MATERIAL_INDEX.get(m) as number;
    return this.stages.some((st) => st.some((w) => w.takes.some(([k]) => k === i) || w.gives.some(([k]) => k === i)));
  }

  /** Coins per second of one building, as it stands now. */
  incomeOf(id: number): Decimal {
    const e = this.world.entities;
    if (!e.alive(id)) return ZERO;
    const d = e.def[id] as number;
    const mood = (BUILDINGS[d] as BuildingDef).home ? (this.homeMood(id)?.factor ?? 1) : 1;
    return this.coinsWith(d, this.local[id] as number, mood);
  }

  /** Coins per second of a building of a type with a local multiplier and, for a home, the factor of its rent. */
  private coinsWith(d: number, local: number, mood: number): Decimal {
    const def = BUILDINGS[d] as BuildingDef;
    const base = coinBase(def);
    if (base <= 0) return ZERO;
    const stock = def.stock ? 1 + this.supplied(def.stock.material) : 1;
    return this.typeFactor(d)
      .times(this.global)
      .times(base * local * stock * mood * this.powerFactor(d));
  }

  /**
   * What a building of type `d` would get with its top-left tile at (x, y), and what it would do for its neighbours,
   * without placing it. `moving` is a building being moved there, which does not count for itself. Costs the size
   * of the reaches it looks at, never the size of the city.
   */
  preview(d: number, x: number, y: number, moving = -1): SpotPreview {
    this.refresh();
    const def = BUILDINGS[d] as BuildingDef;
    const terms = produces(def) ? this.terms(def, x, y) : null;
    const local = terms ? localFrom(terms) : 0;
    let home: SpotPreview['home'] = null;
    if (def.home) {
      const bits = this.coverAt(def, x, y);
      const c = SIZE[bits & this.openSet] as number;
      home = {
        bits,
        value: this.moodBy[c] as number,
        factor: this.rentBy[c] as number,
        met: c + this.supplyFull,
        open: this.openNeeds,
      };
    }
    const coins = terms ? this.coinsWith(d, local, home?.factor ?? 1) : ZERO;
    const out = mainOutput(def);
    const makes =
      out && terms
        ? {
            material: out.material,
            amount: this.typeFactor(d)
              .times(this.global)
              .times(out.perSecond * local * this.powerFactor(d)),
          }
        : null;
    const e = this.world.entities;
    let reach: SpotPreview['reach'] = null;
    if (def.serves) {
      const r = def.serves.radius;
      let homes = 0;
      let citizens = 0;
      this.visit(x - r, y - r, x + def.fw - 1 + r, y + def.fh - 1 + r, moving, HOME_TYPES, (h) => {
        homes++;
        citizens += (BUILDINGS[e.def[h] as number] as BuildingDef).home?.citizens ?? 0;
      });
      reach = { homes, citizens };
    }
    // Its Beauty and its tags count on the middle tile of its footprint, as they will once it stands there.
    const cx = x + (def.fw >> 1);
    const cy = y + (def.fh >> 1);
    let pretty = 0;
    if (def.beauty) {
      const R = BEAUTY_RADIUS;
      this.visit(cx - R, cy - R, cx + R, cy + R, moving, null, (id) => {
        if (produces(BUILDINGS[e.def[id] as number] as BuildingDef)) pretty++;
      });
    }
    let boosts = 0;
    for (const tag of def.tags ?? []) {
      const info = TAGS.get(tag);
      if (!info) continue;
      const r = info.reach;
      this.visit(cx - r, cy - r, cx + r, cy + r, moving, info.users, (id) => {
        const other = BUILDINGS[e.def[id] as number] as BuildingDef;
        const bx = e.x[id] as number;
        const by = e.y[id] as number;
        // It counts the middle tile when that lies within its own footprint widened by its radius for the tag.
        const near = (other.synergies ?? []).some(
          (sy) =>
            sy.from === tag &&
            cx >= bx - sy.radius &&
            cx <= bx + other.fw - 1 + sy.radius &&
            cy >= by - sy.radius &&
            cy <= by + other.fh - 1 + sy.radius,
        );
        if (near) boosts++;
      });
    }
    return { terms, local, coins, makes, home, reach, pretty, boosts };
  }

  /** Food one field gives per growth cycle, as it stands now. */
  harvestOf(id: number): Decimal {
    const e = this.world.entities;
    if (!e.alive(id)) return ZERO;
    const d = e.def[id] as number;
    const def = BUILDINGS[d] as BuildingDef;
    const out = mainOutput(def);
    if (!out || !def.grow) return ZERO;
    const cycle = def.grow.frames * def.grow.stageSeconds;
    return this.typeFactor(d)
      .times(this.global)
      .times(out.perSecond * cycle * (this.local[id] as number));
  }

  // ── the spot a building stands on ────────────────────────────────────────────────────────

  /** What a building's spot gives it, for its local multiplier and the breakdown on the selection card. */
  terms(def: BuildingDef, x: number, y: number): LocalTerms {
    const w = this.world;
    let road = 0;
    for (let i = 0; i < def.fw; i++) {
      road = Math.max(
        road,
        ROAD_BONUS[w.peekCover(x + i, y - 1)] ?? 0,
        ROAD_BONUS[w.peekCover(x + i, y + def.fh)] ?? 0,
      );
    }
    for (let j = 0; j < def.fh; j++) {
      road = Math.max(
        road,
        ROAD_BONUS[w.peekCover(x - 1, y + j)] ?? 0,
        ROAD_BONUS[w.peekCover(x + def.fw, y + j)] ?? 0,
      );
    }
    // Beauty: decorations near it, and the trees and bushes that grow there by themselves, up to a limit, so that a
    // spot in the woods is pretty and decorations still make it prettier.
    const R = BEAUTY_RADIUS;
    const bx0 = x - R;
    const by0 = y - R;
    const bx1 = x + def.fw - 1 + R;
    const by1 = y + def.fh - 1 + R;
    const green = this.world.countNature(bx0, by0, bx1, by1, GREEN_FIRST, GREEN_LAST);
    const naturePoints = Math.min(ECONOMY.beauty.natureMax, green * ECONOMY.beauty.nature);
    const beautyPoints = this.beauty.sum(bx0, by0, bx1, by1) + naturePoints;
    let residents = 0;
    let customers = 0;
    const c = def.customers;
    if (c) {
      residents = this.residents.sum(x - c.radius, y - c.radius, x + def.fw - 1 + c.radius, y + def.fh - 1 + c.radius);
      customers = Math.min(c.cap, (residents / c.per) * c.step);
    }
    let synergy = 0;
    let synergies = NO_SYNERGIES;
    if (def.synergies) {
      synergies = def.synergies.map((s) => {
        const count = this.countTag(
          s.from,
          x - s.radius,
          y - s.radius,
          x + def.fw - 1 + s.radius,
          y + def.fh - 1 + s.radius,
        );
        const bonus = synergyBonus(s, count);
        synergy += bonus;
        return { from: s.from, count, bonus };
      });
      synergy = Math.min(synergy, ECONOMY.synergy.cap);
    }
    return {
      road,
      beauty: beautyBonus(beautyPoints),
      beautyPoints,
      naturePoints,
      customers,
      residents,
      synergy,
      synergies,
    };
  }

  /** How many things of a tag are in a rectangle of tiles: buildings that carry it, and what grows there by itself. */
  countTag(tag: string, x0: number, y0: number, x1: number, y1: number): number {
    const n = this.tagged.get(tag)?.sum(x0, y0, x1, y1) ?? 0;
    const codes = NATURE_TAGS[tag];
    return codes ? n + this.world.countNature(x0, y0, x1, y1, codes[0], codes[1]) : n;
  }

  // ── for the overlays ─────────────────────────────────────────────────────────────────────

  /**
   * For each of the `w` by `h` tiles from (x0, y0), row by row: how many buildings that serve the `k`th cover need
   * reach it (the Needs overlay). Costs the size of the rectangle.
   */
  reachRect(k: number, x0: number, y0: number, w: number, h: number): Int32Array {
    const out = new Int32Array(w * h);
    this.reach[k]?.addRect(x0, y0, w, h, out);
    return out;
  }

  /**
   * For each of the `w` by `h` tiles from (x0, y0), row by row: the Beauty bonus a building on that one tile would
   * have, from decorations and from nature, as `terms` works it out (the Beauty overlay). Costs the size of the
   * rectangle widened by the Beauty radius, however pretty it is.
   */
  beautyRect(x0: number, y0: number, w: number, h: number): Float32Array {
    const R = BEAUTY_RADIUS;
    const W = w + 2 * R;
    const H = h + 2 * R;
    const points = new Float64Array(W * H);
    this.beauty.addRect(x0 - R, y0 - R, W, H, points);
    const nature = new Uint8Array(W * H);
    this.world.natureRect(x0 - R, y0 - R, W, H, nature);
    // Running sums with a row and a column of zeros in front: any box is then four look-ups.
    const P = new Float64Array((W + 1) * (H + 1));
    const G = new Int32Array((W + 1) * (H + 1));
    for (let j = 0; j < H; j++) {
      let p = 0;
      let g = 0;
      for (let i = 0; i < W; i++) {
        p += points[j * W + i] as number;
        const code = nature[j * W + i] as number;
        if (code >= GREEN_FIRST && code <= GREEN_LAST) g++;
        const at = (j + 1) * (W + 1) + i + 1;
        P[at] = (P[at - W - 1] as number) + p;
        G[at] = (G[at - W - 1] as number) + g;
      }
    }
    const S = 2 * R + 1;
    const out = new Float32Array(w * h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const a = j * (W + 1) + i;
        const b = a + S;
        const c = a + S * (W + 1);
        const d = c + S;
        const sum = (P[d] as number) - (P[b] as number) - (P[c] as number) + (P[a] as number);
        const green = (G[d] as number) - (G[b] as number) - (G[c] as number) + (G[a] as number);
        // As in `sum`: adding and taking away the same whole numbers is exact, fractions may leave a trace.
        const decor = Math.abs(sum) < 1e-9 ? 0 : sum;
        out[j * w + i] = beautyBonus(decor + Math.min(ECONOMY.beauty.natureMax, green * ECONOMY.beauty.nature));
      }
    return out;
  }

  /** The bonus a building has from its synergies, all of them together (0 for one that has none). */
  synergyOf(id: number): number {
    const e = this.world.entities;
    if (!e.alive(id)) return 0;
    const def = BUILDINGS[e.def[id] as number] as BuildingDef;
    if (!def.synergies) return 0;
    const x = e.x[id] as number;
    const y = e.y[id] as number;
    let sum = 0;
    for (const s of def.synergies)
      sum += synergyBonus(
        s,
        this.countTag(s.from, x - s.radius, y - s.radius, x + def.fw - 1 + s.radius, y + def.fh - 1 + s.radius),
      );
    return Math.min(sum, ECONOMY.synergy.cap);
  }

  /** Whether a building takes part in synergies: it has some, or it carries a tag that some building counts. */
  takesPart(d: number): boolean {
    const def = BUILDINGS[d] as BuildingDef;
    return !!def.synergies?.length || !!def.tags?.some((tag) => TAGS.has(tag));
  }

  /**
   * The buildings a building of type `d` with its corner at (x, y) would count for its synergies (`from`), and those
   * that would count it for theirs (`to`), as `terms` and `preview` count them: by the middle tile of each footprint.
   * `moving` is a building being moved, which counts for neither. Costs the size of the synergies' reach.
   */
  links(d: number, x: number, y: number, moving = -1): { from: number[]; to: number[] } {
    const def = BUILDINGS[d] as BuildingDef;
    const e = this.world.entities;
    const from: number[] = [];
    const to: number[] = [];
    const middle = (id: number): [number, number] => {
      const o = BUILDINGS[e.def[id] as number] as BuildingDef;
      return [(e.x[id] as number) + (o.fw >> 1), (e.y[id] as number) + (o.fh >> 1)];
    };
    for (const s of def.synergies ?? []) {
      const x0 = x - s.radius;
      const y0 = y - s.radius;
      const x1 = x + def.fw - 1 + s.radius;
      const y1 = y + def.fh - 1 + s.radius;
      // A footprint's middle is one of its own tiles: a building that counts has a tile in the reach.
      this.visit(x0, y0, x1, y1, moving, null, (id) => {
        if (!(BUILDINGS[e.def[id] as number] as BuildingDef).tags?.includes(s.from)) return;
        const [mx, my] = middle(id);
        if (mx >= x0 && mx <= x1 && my >= y0 && my <= y1 && !from.includes(id)) from.push(id);
      });
    }
    const cx = x + (def.fw >> 1);
    const cy = y + (def.fh >> 1);
    for (const tag of def.tags ?? []) {
      const info = TAGS.get(tag);
      if (!info) continue;
      const r = info.reach;
      this.visit(cx - r, cy - r, cx + r, cy + r, moving, info.users, (id) => {
        const other = BUILDINGS[e.def[id] as number] as BuildingDef;
        const bx = e.x[id] as number;
        const by = e.y[id] as number;
        const near = (other.synergies ?? []).some(
          (sy) =>
            sy.from === tag &&
            cx >= bx - sy.radius &&
            cx <= bx + other.fw - 1 + sy.radius &&
            cy >= by - sy.radius &&
            cy <= by + other.fh - 1 + sy.radius,
        );
        if (near && !to.includes(id)) to.push(id);
      });
    }
    return { from, to };
  }

  /** A building's local multiplier at a spot: (1 + synergies) × (1 + road) × (1 + Beauty) × (1 + customers). */
  localAt(def: BuildingDef, x: number, y: number): number {
    return produces(def) ? localFrom(this.terms(def, x, y)) : 0;
  }

  private localOf(id: number): number {
    const e = this.world.entities;
    return this.localAt(BUILDINGS[e.def[id] as number] as BuildingDef, e.x[id] as number, e.y[id] as number);
  }

  /** Look at one building's spot again. */
  private recompute(id: number): void {
    const e = this.world.entities;
    if (!e.alive(id)) return;
    const d = e.def[id] as number;
    if (!produces(BUILDINGS[d] as BuildingDef)) return;
    const was = this.local[id] as number;
    const now = this.localOf(id);
    if (now === was) return;
    this.local[id] = now;
    this.sumLocal[d] = (this.sumLocal[d] as number) + now - was;
    const row = HOME_ROW[d] as number;
    if (row >= 0) {
      const k = row * SETS + (this.met[id] as number);
      this.localIn[k] = (this.localIn[k] as number) + now - was;
    }
    this.dirty = true;
  }

  /** Look again at every building with a tile in a rectangle, except one; with `only`, at the types it marks. */
  private around(x0: number, y0: number, x1: number, y1: number, except: number, only: Uint8Array | null): void {
    this.visit(x0, y0, x1, y1, except, only, (id) => this.recompute(id));
  }

  /** Call `fn` once for every building with a tile in a rectangle, except one; with `only`, of the types it marks. */
  private visit(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    except: number,
    only: Uint8Array | null,
    fn: (id: number) => void,
  ): void {
    const w = this.world;
    const e = w.entities;
    const seen = this.seen;
    seen.clear();
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const id = w.peekOccupant(x, y);
        if (id < 0 || id === except || seen.has(id)) continue;
        seen.add(id);
        if (only && !only[e.def[id] as number]) continue;
        fn(id);
      }
  }

  /** The cover needs a home at a spot has: those whose grid reaches one of its tiles, as bits. */
  private coverAt(def: BuildingDef, x: number, y: number): number {
    let bits = 0;
    for (let k = 0; k < COVER_NEEDS.length; k++)
      if ((this.reach[k] as CoverGrid).any(x, y, x + def.fw - 1, y + def.fh - 1)) bits |= 1 << k;
    return bits;
  }

  /** Look again at which cover needs home `id` has, and keep the city's counts in step. Returns the needs it gained. */
  private recover(id: number): number {
    const e = this.world.entities;
    const d = e.def[id] as number;
    const def = BUILDINGS[d] as BuildingDef;
    if (!def.home) return 0;
    const was = this.met[id] as number;
    const now = this.coverAt(def, e.x[id] as number, e.y[id] as number);
    if (now === was) return 0;
    this.file(id, d, -1);
    this.met[id] = now;
    this.file(id, d, 1);
    this.tally(was, -def.home.citizens, -1);
    this.tally(now, def.home.citizens, 1);
    this.dirty = true;
    return now & ~was;
  }

  /** The cover needs homes want at the city's rank, as bits. */
  private openCover(): number {
    let bits = 0;
    for (let k = 0; k < COVER_NEEDS.length; k++) if (this.needOpen(COVER_NEEDS[k] as NeedDef)) bits |= 1 << k;
    return bits;
  }

  /** Put home `id` in the row of its type and its set of cover needs (sign 1), or take it out (sign -1). */
  private file(id: number, d: number, sign: 1 | -1): void {
    const row = HOME_ROW[d] as number;
    if (row < 0) return;
    const k = row * SETS + (this.met[id] as number);
    const n = (this.homesIn[k] as number) + sign;
    this.homesIn[k] = n;
    // An empty row holds exactly nothing, whatever rounding the sums picked up.
    this.localIn[k] = n ? (this.localIn[k] as number) + sign * (this.local[id] as number) : 0;
  }

  /** Add citizens and homes to the count of every cover need in `bits`. */
  private tally(bits: number, citizens: number, homes: number): void {
    for (let k = 0; k < COVER_NEEDS.length; k++)
      if (bits & (1 << k)) {
        this.coveredCitizens[k] = (this.coveredCitizens[k] as number) + citizens;
        this.coveredHomes[k] = (this.coveredHomes[k] as number) + homes;
      }
  }

  /** Make room in the arrays kept per entity for entity `id`. */
  private fit(id: number): void {
    if (id < this.local.length) return;
    const size = Math.max(id + 1, this.local.length * 2);
    const local = new Float64Array(size);
    local.set(this.local);
    this.local = local;
    const met = new Uint32Array(size);
    met.set(this.met);
    this.met = met;
  }

  /**
   * Things of a tag came or went in a rectangle: look again at the buildings near it that count them. Costs
   * nothing while the city has none of those.
   */
  private tagChanged(tag: string, x0: number, y0: number, x1: number, y1: number, except: number): void {
    const info = TAGS.get(tag);
    if (!info) return;
    let owned = false;
    for (let d = 0; d < N && !owned; d++) owned = info.users[d] === 1 && (this.count[d] as number) > 0;
    if (!owned) return;
    const r = info.reach;
    this.around(x0 - r, y0 - r, x1 + r, y1 + r, except, info.users);
  }

  /**
   * When a field without a planting time was sown. One just put up is sown now. One that was there already (put
   * back by undo, read from a save of before fields grew, built by a test scene) gets a time of its own within its
   * cycle, so the fields of a town do not all ripen together. Planting times are whole milliseconds, like the clock
   * the GPU counts growth with, so that the stage drawn is the stage the economy sees, even at a stage's edge.
   */
  private sown(id: number, grow: { frames: number; stageSeconds: number }): number {
    const e = this.world.entities;
    const now = Math.floor(this.world.now);
    if (Number.isFinite(e.born[id] as number)) return now;
    return now - Math.floor(hash2(e.x[id] as number, e.y[id] as number, 51) * grow.frames * grow.stageSeconds * 1000);
  }

  /** Whether the residents of home `id` count as customers of at least one shop (the rule of `terms`). */
  nearShop(id: number): boolean {
    const w = this.world;
    const e = w.entities;
    const [cx, cy] = this.centre(id, BUILDINGS[e.def[id] as number] as BuildingDef);
    const r = CUSTOMER_REACH;
    for (const s of w.entitiesInRect(cx - r - SHOP_SPAN, cy - r - SHOP_SPAN, cx + r, cy + r, this.near)) {
      const def = BUILDINGS[e.def[s] as number] as BuildingDef;
      const c = def.customers;
      if (!c) continue;
      const x = e.x[s] as number;
      const y = e.y[s] as number;
      if (
        cx >= x - c.radius &&
        cx <= x + def.fw - 1 + c.radius &&
        cy >= y - c.radius &&
        cy <= y + def.fh - 1 + c.radius
      )
        return true;
    }
    return false;
  }

  /** The tile a building's residents or Beauty count on: the middle of its footprint. */
  private centre(id: number, def: BuildingDef): [number, number] {
    const e = this.world.entities;
    return [(e.x[id] as number) + (def.fw >> 1), (e.y[id] as number) + (def.fh >> 1)];
  }

  // ── the world's news ─────────────────────────────────────────────────────────────────────

  placed(id: number): void {
    if (!this.listening) return;
    this.revision++;
    const e = this.world.entities;
    const d = e.def[id] as number;
    const def = BUILDINGS[d] as BuildingDef;
    if (def.grow && Number.isNaN(e.planted[id] as number)) e.planted[id] = this.sown(id, def.grow);
    this.fit(id);
    // Its own local multiplier and needs are worked out below, once: what it changes around it must not ask it too.
    this.addSources(id, def, 1, id);
    const local = this.localOf(id);
    this.local[id] = local;
    this.sumLocal[d] = (this.sumLocal[d] as number) + local;
    if (def.home) {
      const bits = this.coverAt(def, e.x[id] as number, e.y[id] as number);
      this.met[id] = bits;
      this.file(id, d, 1);
      this.tally(bits, def.home.citizens, 1);
    }
    this.counted(d, 1, id);
  }

  /**
   * Run an action that takes buildings away and puts them down again (a move, an undo) as one: a home that loses a
   * need in it and has it again by its end is not told it gained that need.
   */
  together<T>(action: () => T): T {
    if (this.lostInAction) return action();
    this.lostInAction = new Map();
    try {
      return action();
    } finally {
      this.lostInAction = null;
    }
  }

  removing(id: number): void {
    if (!this.listening) return;
    this.revision++;
    const e = this.world.entities;
    const d = e.def[id] as number;
    const def = BUILDINGS[d] as BuildingDef;
    this.sumLocal[d] = (this.sumLocal[d] as number) - (this.local[id] as number);
    if (def.home) {
      this.file(id, d, -1);
      this.tally(this.met[id] as number, -def.home.citizens, -1);
      this.met[id] = 0;
    }
    this.local[id] = 0;
    this.addSources(id, def, -1, id);
    this.counted(d, -1);
    for (const [key, b] of this.bubbles) if (b.entity === id) this.bubbles.delete(key);
  }

  grown(x0: number, y0: number, x1: number, y1: number): void {
    if (!this.listening) return;
    this.revision++;
    // Trees and bushes are Beauty for everything near them, and trees count for the synergies that want them.
    const R = BEAUTY_RADIUS;
    this.around(x0 - R, y0 - R, x1 + R, y1 + R, -1, null);
    for (const tag in NATURE_TAGS) this.tagChanged(tag, x0, y0, x1, y1, -1);
  }

  covered(tx: number, ty: number): void {
    if (!this.listening) return;
    this.revision++;
    const w = this.world;
    for (const [x, y] of [
      [tx, ty - 1],
      [tx + 1, ty],
      [tx, ty + 1],
      [tx - 1, ty],
    ] as const) {
      const id = w.peekOccupant(x, y);
      if (id >= 0) this.recompute(id);
    }
  }

  /** Add (sign 1) or take away (sign -1) what a building gives its neighbours, and tell those neighbours. */
  private addSources(id: number, def: BuildingDef, sign: 1 | -1, except = -1): void {
    if (def.home) {
      const [cx, cy] = this.centre(id, def);
      this.population += sign * def.home.citizens;
      this.residents.add(cx, cy, sign * def.home.citizens);
      const r = CUSTOMER_REACH;
      if (r > 0) this.around(cx - r, cy - r, cx + r, cy + r, except, SHOPS);
    }
    if (def.beauty) {
      const [cx, cy] = this.centre(id, def);
      this.beauty.add(cx, cy, sign * def.beauty.points);
      const r = BEAUTY_RADIUS;
      this.around(cx - r, cy - r, cx + r, cy + r, except, null);
    }
    for (const tag of def.tags ?? []) {
      const grid = this.tagged.get(tag);
      if (!grid) continue;
      const [cx, cy] = this.centre(id, def);
      grid.add(cx, cy, sign);
      this.tagChanged(tag, cx, cy, cx, cy, except);
    }
    const bits = SERVES[this.world.entities.def[id] as number] as number;
    if (bits && def.serves) {
      const [x0, y0, x1, y1] = this.reachOf(id, def);
      for (let k = 0; k < COVER_NEEDS.length; k++)
        if (bits & (1 << k)) (this.reach[k] as CoverGrid).stamp(x0, y0, x1, y1, sign);
      // The homes that now have a need they want are told to the effects, so the mayor sees whom it reaches. Within
      // one action (a move, an undo) a home that lost a need and has it again gains nothing.
      const wanted = bits & this.openCover();
      const lost = this.lostInAction;
      const homes: number[] = [];
      this.visit(x0, y0, x1, y1, except, HOME_TYPES, (h) => {
        const was = this.met[h] as number;
        const gained = this.recover(h);
        const gone = was & ~(this.met[h] as number);
        if (gone && lost) lost.set(h, (lost.get(h) ?? 0) | gone);
        if (gained & wanted & ~(lost?.get(h) ?? 0)) homes.push(h);
      });
      if (homes.length) this.events.push({ kind: 'reached', entity: id, homes, needs: wanted });
    }
  }

  /** The tiles a building that serves needs reaches: its footprint widened by its radius. */
  reachOf(id: number, def: BuildingDef): [number, number, number, number] {
    const e = this.world.entities;
    const r = def.serves?.radius ?? 0;
    const x = e.x[id] as number;
    const y = e.y[id] as number;
    return [x - r, y - r, x + def.fw - 1 + r, y + def.fh - 1 + r];
  }

  /** A type's count changed, by building `id` coming or going: its count milestones may have too. */
  private counted(d: number, by: 1 | -1, id = -1): void {
    const before = this.count[d] as number;
    const after = before + by;
    this.count[d] = after;
    if (after === 0) this.sumLocal[d] = 0;
    this.dirty = true;
    if ((before === 0) !== (after === 0)) this.setOwned(d);
    const k = milestonesAt(after);
    if (k !== milestonesAt(before)) {
      this.setMilestones(d, k);
      if (by > 0) this.events.push({ kind: 'milestone', def: d, count: after, entity: id });
    }
  }

  /** What a type gives the city while it owns at least one (a trading post's better price). */
  private setOwned(d: number): void {
    const def = BUILDINGS[d] as BuildingDef;
    if (def.owned) this.mods.set(`owned:${def.id}`, (this.count[d] as number) > 0 ? def.owned : []);
  }

  private setMilestones(d: number, k: number): void {
    const def = BUILDINGS[d] as BuildingDef;
    this.mods.set(
      `milestone:${def.id}`,
      k > 0 ? [{ stat: `output.${def.id}`, op: 'mul', value: ECONOMY.milestones.factor ** k }] : [],
    );
  }

  /** Stop listening, while a save is put back building by building. `rebuild` starts again. */
  suspend(): void {
    this.listening = false;
  }

  /** Work everything out from scratch: after loading, once. Costs one pass over the city. */
  rebuild(): void {
    this.listening = true;
    this.revision++;
    this.count.fill(0);
    this.sumLocal.fill(0);
    this.beauty.clear();
    this.residents.clear();
    for (const grid of this.tagged.values()) grid.clear();
    for (const grid of this.reach) grid.clear();
    this.coveredCitizens.fill(0);
    this.coveredHomes.fill(0);
    this.homesIn.fill(0);
    this.localIn.fill(0);
    this.population = 0;
    const e = this.world.entities;
    if (this.local.length < e.span) {
      this.local = new Float64Array(Math.max(256, e.span));
      this.met = new Uint32Array(this.local.length);
    } else {
      this.local.fill(0);
      this.met.fill(0);
    }
    for (let id = 0; id < e.span; id++) {
      if (!e.alive(id)) continue;
      const d = e.def[id] as number;
      const def = BUILDINGS[d] as BuildingDef;
      this.count[d] = (this.count[d] as number) + 1;
      const [cx, cy] = this.centre(id, def);
      if (def.home) {
        this.population += def.home.citizens;
        this.residents.add(cx, cy, def.home.citizens);
      }
      if (def.beauty) this.beauty.add(cx, cy, def.beauty.points);
      for (const tag of def.tags ?? []) this.tagged.get(tag)?.add(cx, cy, 1);
      const bits = SERVES[d] as number;
      if (bits) {
        const [x0, y0, x1, y1] = this.reachOf(id, def);
        for (let k = 0; k < COVER_NEEDS.length; k++)
          if (bits & (1 << k)) (this.reach[k] as CoverGrid).stamp(x0, y0, x1, y1, 1);
      }
      if (def.grow && Number.isNaN(e.planted[id] as number)) e.planted[id] = this.sown(id, def.grow);
    }
    for (let id = 0; id < e.span; id++) {
      if (!e.alive(id)) continue;
      const local = this.localOf(id);
      this.local[id] = local;
      const d = e.def[id] as number;
      this.sumLocal[d] = (this.sumLocal[d] as number) + local;
      const home = (BUILDINGS[d] as BuildingDef).home;
      if (home) {
        const bits = this.coverAt(BUILDINGS[d] as BuildingDef, e.x[id] as number, e.y[id] as number);
        this.met[id] = bits;
        this.file(id, d, 1);
        this.tally(bits, home.citizens, 1);
      }
    }
    for (let d = 0; d < N; d++) {
      this.setMilestones(d, milestonesAt(this.count[d] as number));
      this.setOwned(d);
    }
    this.bubbles.clear();
    this.dirty = true;
    // How well the shops are stocked, the works supplied and the citizens fed is not saved: work it out as the next
    // tick would, without using anything. Happiness follows how well the citizens are fed, and what the works make
    // follows happiness, so the run goes again until the two agree, as they did in the city that was saved.
    for (let pass = 0; pass < 4; pass++) {
      this.refresh();
      this.stockpile.run(this.stages, 1 / TPS, this.room, this.unitPrice, true);
      if (EATEN_NEEDS.every((need, k) => this.shareOf(need) === this.fed[k])) break;
      this.dirty = true;
    }
    // A brownout the city was left in is no news.
    this.dark = this.power().brownout > 0;
    EATEN_NEEDS.forEach((need, k) => {
      this.short[k] = this.goesShort(need);
    });
  }

  /** Whether the citizens are short of an eaten need that hurts when it is short, as of the last tick. */
  private goesShort(need: NeedDef): boolean {
    return !!need.eats?.hurts && this.supplyShare(need) < 1;
  }

  // ── rank and upgrades ────────────────────────────────────────────────────────────────────

  /** The next City Rank and how far the city is from it, or null at the top. */
  nextRank(): RankGoal | null {
    const def = rankDef(this.rank + 1);
    if (!def) return null;
    const needs = def.needs.map((n) => ({ ...n, have: this.count[BUILDING_INDEX.get(n.building) ?? -1] ?? 0 }));
    const ready = this.population >= def.population && needs.every((n) => n.have >= n.count);
    return { rank: this.rank + 1, def, population: this.population, needs, ready };
  }

  /** Rise to the next rank, if the city has everything it needs. True if it did. */
  claimRank(): boolean {
    if (!this.nextRank()?.ready) return false;
    this.setRank(this.rank + 1);
    this.events.push({ kind: 'rank', rank: this.rank });
    return true;
  }

  setRank(rank: number): void {
    this.rank = rank;
    this.revision++;
    this.mods.set('rank', rank > 1 ? [{ stat: 'output', op: 'mul', value: ECONOMY.rankFactor ** (rank - 1) }] : []);
  }

  /** Apply an upgrade the city owns (bought now, or read from a save). */
  applyUpgrade(u: UpgradeDef): void {
    this.upgrades.add(u.id);
    this.mods.set(`upgrade:${u.id}`, [{ stat: `output.${u.building}`, op: 'mul', value: u.factor }]);
  }

  /** The upgrades on offer: for each type, its next tier, once the city owns enough of that type. */
  offered(): UpgradeDef[] {
    const out: UpgradeDef[] = [];
    for (const u of UPGRADES) {
      if (this.upgrades.has(u.id)) continue;
      if (u.tier > 1 && !this.upgrades.has(`${u.building}.${u.tier - 1}`)) continue;
      const d = BUILDING_INDEX.get(u.building) ?? -1;
      if (d < 0 || (this.count[d] as number) < u.own) continue;
      out.push(u);
    }
    return out;
  }

  /** Buy an upgrade on offer. Returns why not, or null when it is bought. */
  buyUpgrade(id: string): 'coins' | 'nothing' | null {
    const u = upgradeDef(id);
    if (!u || !this.offered().some((o) => o.id === id)) return 'nothing';
    const cost = D(u.cost);
    if (!this.canAfford(cost)) return 'coins';
    this.pay(cost);
    this.applyUpgrade(u);
    this.events.push({ kind: 'upgrade', upgrade: id });
    return null;
  }

  // ── time ─────────────────────────────────────────────────────────────────────────────────

  /** The player did something. */
  attend(now: number): void {
    this.lastInput = now;
  }

  /** Whether the player is at the game. */
  attended(now: number): boolean {
    return now - this.lastInput < ATTENDED_MS;
  }

  /** The share of income an open game earns now: all of it, until 2 hours pass without input. */
  private share(now: number): number {
    return now - this.lastInput > ECONOMY.idle.graceHours * HOUR_MS ? ECONOMY.idle.rate : 1;
  }

  /** One tick of the simulation: a tenth of a second at the game. */
  tick(): void {
    this.refresh();
    const dark = this.power().brownout > 0;
    if (dark !== this.dark) {
      this.dark = dark;
      this.events.push({ kind: 'brownout', on: dark });
    }
    const share = this.share(this.world.now);
    const idle = share < 1;
    const gain = this.feed(share / TPS, idle);
    this.coins = this.coins.plus(gain);
    this.earned = this.earned.plus(gain);
    // Happiness follows how well the citizens were fed: when that changed, it is worked out again.
    EATEN_NEEDS.forEach((need, k) => {
      if (this.shareOf(need) !== this.fed[k]) this.dirty = true;
    });
    // Going short of Food is news when it starts and when it ends; while nobody is at the game nobody eats, so
    // nothing changes.
    if (!idle)
      EATEN_NEEDS.forEach((need, k) => {
        const short = this.goesShort(need);
        if (short === this.short[k]) return;
        this.short[k] = short;
        this.events.push({ kind: 'short', need: need.id, on: short });
      });
    this.scheduler.advance(this.scheduler.tick + 1, (t) => this.fire(t));
  }

  /**
   * Let `seconds` of full income pass: the coins of every building, and a run of the stockpile, in which the
   * producers fill it, the works take what they need while it lasts, the shops earn their stock bonus for as long
   * as they had what they sell, the citizens eat unless the game is `idle`, and what does not fit is sold. Returns
   * the coins earned. One tick or a whole absence comes out the same, because everything grows in step with time.
   */
  private feed(seconds: number, idle: boolean): Decimal {
    const stages = idle ? this.idleStages : this.stages;
    return this.rateCoins.times(seconds).plus(this.stockpile.run(stages, seconds, this.room, this.unitPrice));
  }

  /**
   * Time the game was closed or hidden, as one closed-form step (docs/ECONOMY.md section 9): nothing for the
   * first 2 hours, then the idle rate of the active income, for at most 7 days. Nothing else happens.
   */
  away(ms: number): AwayEarnings {
    const idle = ECONOMY.idle;
    const counted = Math.max(0, Math.min(ms - idle.graceHours * HOUR_MS, idle.maxDays * 24 * HOUR_MS));
    if (counted <= 0) return { awayMs: ms, countedMs: 0, coins: ZERO, food: ZERO };
    this.refresh();
    const before = this.stockpile.get('food');
    const coins = this.feed((counted / 1000) * idle.rate, true);
    this.coins = this.coins.plus(coins);
    this.earned = this.earned.plus(coins);
    return { awayMs: ms, countedMs: counted, coins, food: this.stockpile.get('food').minus(before).max(0) };
  }

  // ── bubbles and harvests ─────────────────────────────────────────────────────────────────

  private fire(t: Timer): void {
    if (t.kind === 'bubble.spawn') {
      this.scheduler.in(ECONOMY.bubbles.every * TPS, 'bubble.spawn');
      this.spawn();
    } else if (t.kind === 'bubble.burst') {
      const b = this.bubbles.get(t.a);
      if (!b) return;
      this.bubbles.delete(t.a);
      const coins = b.value.times(ECONOMY.bubbles.burst);
      this.coins = this.coins.plus(coins);
      this.earned = this.earned.plus(coins);
      this.events.push({ kind: 'burst', entity: b.entity, coins });
    }
  }

  /** Put a bubble over a building on screen, if the player is here and there is room. */
  spawn(): Bubble | null {
    const now = this.world.now;
    if (!this.attended(now) || this.bubbles.size >= ECONOMY.bubbles.cap || !this.visible.length) return null;
    const taken = new Set<number>();
    for (const b of this.bubbles.values()) taken.add(b.entity);
    const pool = this.visible.filter((id) => !taken.has(id) && this.incomeOf(id).gt(0));
    if (!pool.length) return null;
    const entity = pool[this.random.below(pool.length)] as number;
    const value = this.incomeOf(entity).times(ECONOMY.bubbles.seconds);
    const b: Bubble = { key: this.nextBubble++, entity, value, born: now };
    this.bubbles.set(b.key, b);
    this.scheduler.in(ECONOMY.bubbles.life * TPS, 'bubble.burst', b.key);
    return b;
  }

  /** Pop a bubble: its whole value. Returns the coins, or null if it is gone. */
  pop(key: number): Decimal | null {
    const b = this.bubbles.get(key);
    if (!b) return null;
    this.bubbles.delete(key);
    this.coins = this.coins.plus(b.value);
    this.earned = this.earned.plus(b.value);
    this.events.push({ kind: 'pop', entity: b.entity, coins: b.value });
    return b.value;
  }

  /** The growth stage of a crop, 0 to frames − 1, and whether it is ripe. */
  stage(id: number): { stage: number; ripe: boolean } {
    const e = this.world.entities;
    const def = BUILDINGS[e.def[id] as number] as BuildingDef;
    if (!e.alive(id) || !def.grow) return { stage: 0, ripe: false };
    const stage = growthStage(def.grow, this.world.now - (e.planted[id] as number));
    return { stage, ripe: stage === def.grow.frames - 1 };
  }

  /**
   * Harvest a ripe field by hand: the harvest of a whole cycle comes on top of what it made by itself, so it gives
   * twice as much that cycle, and it is planted again at once. Returns the extra harvest, or null if it is not
   * ripe. It goes into the stockpile; if it does not fit, the next tick sells what is over.
   */
  harvest(id: number): Decimal | null {
    if (!this.stage(id).ripe) return null;
    const out = mainOutput(BUILDINGS[this.world.entities.def[id] as number] as BuildingDef);
    if (!out) return null;
    const amount = this.harvestOf(id).times(ECONOMY.handHarvest - 1);
    this.stockpile.add(out.material, amount);
    this.world.entities.planted[id] = Math.floor(this.world.now);
    this.world.redraw(id);
    this.events.push({ kind: 'harvest', entity: id, material: out.material, amount });
    return amount;
  }

  /** Milliseconds per simulation tick. */
  static readonly TICK_MS = MS_PER_TICK;
}

/** A happiness kept between 0 and 100. */
const clamp = (h: number): number => Math.max(0, Math.min(100, h));

/** A local multiplier from what a spot gives: (1 + synergies) × (1 + road) × (1 + Beauty) × (1 + customers). */
const localFrom = (t: LocalTerms): number => (1 + t.synergy) * (1 + t.road) * (1 + t.beauty) * (1 + t.customers);

/** Coins per second of one building of a type, before any multiplier. */
export const coinBase = (def: BuildingDef): number => (def.home ? def.home.citizens * def.home.rent : (def.coins ?? 0));

/** The coins of a cost when the city owns `owned` of what it buys: base × growth ^ owned. */
function coinsOf(c: Cost, owned: number): Decimal {
  return c.growth === 1 ? D(c.base) : D(c.growth).pow(owned).times(c.base);
}

/** The materials of a cost when the city owns `owned` of what it buys (the rule of materialPrice). */
function bill(c: Cost | undefined, owned: number): Bill {
  const m = c?.materials;
  if (!m) return [];
  const f = D(c.growth).pow(owned / 2);
  return Object.entries(m)
    .filter(([, v]) => v)
    .map(([k, v]) => [k as MaterialId, f.times(v as number).ceil()] as const);
}

/** The stage of a crop planted `ageMs` ago. The renderer draws the same stage from the same numbers. */
export function growthStage(grow: { frames: number; stageSeconds: number }, ageMs: number): number {
  const stages = Math.floor(Math.max(0, ageMs) / 1000 / grow.stageSeconds);
  return stages % grow.frames;
}
