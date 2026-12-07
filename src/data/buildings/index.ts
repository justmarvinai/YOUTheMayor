// Building definitions: what the world and the renderer need to place and draw a building (footprint, looks,
// moving parts) and what the economy needs to price and run it (docs/ECONOMY.md). Systems never name a building;
// they read these records. The lists live in one file per family; this file joins them in a fixed order.
//
// The order of BUILDINGS is not saved (a save names buildings by id), so new entries may go anywhere.
import type { Amounts, MaterialId } from '../materials';
import { CIVIC } from './civic';
import { DECOR } from './decor';
import { HOMES } from './homes';
import { INDUSTRY } from './industry';
import { POWER } from './power';
import { SHOPS } from './shops';

/** The families of the build bar (docs/UI_UX.md section 3), in its order. */
export const FAMILIES = ['home', 'shop', 'industry', 'civic', 'power', 'decor'] as const;
export type Family = (typeof FAMILIES)[number];

/** The sub-categories of the Decor tab, in their order. Names come from the string table as `decor.group.<id>`. */
export const DECOR_GROUPS = ['garden', 'park', 'street', 'farm'] as const;
export type DecorGroup = (typeof DECOR_GROUPS)[number];

/**
 * What something costs, with the number the city owns: base × growth ^ owned coins, and each of its `materials`
 * × growth ^ (owned ÷ 2), rounded up to whole units (docs/ECONOMY.md section 2). A growth of 1 is a flat price.
 */
export interface Cost {
  readonly base: number;
  readonly growth: number;
  readonly materials?: Amounts;
}

/** A stat and how it changes, in the terms of the one modifier system (src/sim/modifiers.ts). */
export interface StatChange {
  readonly stat: string;
  readonly op: 'mul' | 'add';
  readonly value: number;
}

/**
 * A bonus from things of one kind near a building (docs/GDD.md section 6.5): about +`each` for each of them within
 * `radius` tiles of its footprint, a little less for every one after the first, and never more than +`cap`.
 */
export interface Synergy {
  /**
   * The tag of what counts: the buildings whose `tags` name it, and for `tree` the trees that grow by themselves
   * as well (a tree planted from the Decor tab counts the same as one of the forest).
   */
  readonly from: string;
  readonly radius: number;
  readonly each: number;
  readonly cap: number;
}

/** A sprite that is drawn on top of a building at one of its attachment points and plays in a loop. */
export interface Attachment {
  /** Id of the first frame. The other frames follow it in the sprite registry. */
  readonly sprite: string;
  readonly frames: number;
  /** Frames per second. */
  readonly fps: number;
  /** Which attachment point of the building sprite it hangs on. */
  readonly point: 'hub' | 'flag';
  /** Offset of the attachment's top-left corner from that point, in art pixels. */
  readonly dx: number;
  readonly dy: number;
}

export interface BuildingDef {
  readonly id: string;
  readonly family: Family;
  /** The theme it belongs to (docs/ARCHITECTURE.md section 6). */
  readonly theme: string;
  /** The City Rank that unlocks it (1 Hamlet, 2 Village, ...). */
  readonly rank: number;
  /** Footprint in tiles. */
  readonly fw: number;
  readonly fh: number;
  /** One sprite id per look. A building stores which one it uses. */
  readonly variants: readonly string[];
  /** The building sprite itself plays these frames in a loop (the fountain's water). */
  readonly anim?: { readonly frames: number; readonly fps: number };
  readonly attach?: readonly Attachment[];
  /**
   * People go in and out of it. Citizens come out of the doors of homes and walk to the doors of the buildings
   * around them; they are cosmetic and change nothing (docs/ARCHITECTURE.md section 5).
   */
  readonly door?: boolean;
  /**
   * Smoke from the chimney at its sprite's `smoke` point (art bible section 12): now and then a puff from a home
   * or a bakery, a thick plume from a works. Every look of a building that smokes has that point.
   */
  readonly smoke?: 'puff' | 'plume';
  /** Lies flat on the ground (fields), so people and cars at its lower edge are drawn in front of it. */
  readonly flat?: boolean;
  /**
   * Where it has to stand: `shore`, with water on a tile beside its footprint (a Fishing Hut, a Water Wheel). Its
   * sprite draws the water it works in, so it looks right on any side of a lake or a river.
   */
  readonly site?: 'shore';
  /** Can be moved but never demolished: the Town Hall. */
  readonly permanent?: boolean;
  /** The 24×24 miniature for the build bar: the name of a `mini.*` sprite (art bible section 14). */
  readonly mini?: string;
  /** Decorations: the sub-category of the Decor tab it is listed under (docs/UI_UX.md section 3). */
  readonly group?: DecorGroup;

  /**
   * The price of the next one, with how many the city owns (a flat price for decorations). Without a cost a
   * building is not in the build bar: it comes with the city, by evolution, or with a later milestone. A building
   * of a higher tier also costs materials from the stockpile, which grow more slowly than its coins.
   */
  readonly cost?: Cost;
  /** What kind of thing it is, for the synergies of other buildings: `tree` for a planted tree. */
  readonly tags?: readonly string[];
  /** Bonuses it gets from things of a kind near it: a lumber camp from trees. */
  readonly synergies?: readonly Synergy[];
  /** A home: how many citizens live in it and the rent each pays per second. */
  readonly home?: { readonly citizens: number; readonly rent: number };
  /**
   * A tier of home that others evolve into in place (docs/GDD.md section 6.6): a home of type `from` with at least
   * `needs` of its open needs met in full can become one, for a fee that grows like a price with how many of this
   * tier the city owns. Homes never evolve back.
   */
  readonly evolve?: { readonly from: string; readonly needs: number; readonly cost: Cost };
  /** Coins per second, before any multiplier. */
  readonly coins?: number;
  /**
   * A shop's customers: +step for every `per` residents of homes within `radius` tiles of its footprint, counted
   * in proportion, up to +cap (docs/ECONOMY.md section 5).
   */
  readonly customers?: { readonly radius: number; readonly per: number; readonly step: number; readonly cap: number };
  /** A shop that sells a material: +100% while the city can supply it, using `use` per second. */
  readonly stock?: { readonly material: MaterialId; readonly use: number };
  /**
   * What it takes from the stockpile and puts in, per second at full pace, before any multiplier (docs/ECONOMY.md
   * section 6). Its multipliers scale both sides, so a better building needs more too. A building that takes
   * something runs at the pace the scarcest of it allows; a producer takes nothing and always runs.
   */
  readonly recipe?: { readonly takes?: Amounts; readonly gives: Amounts };
  /** Room it adds to the stockpile, as a share of every material's own room (a warehouse). */
  readonly storage?: number;
  /**
   * Power (docs/GDD.md section 6.10): what a power plant supplies, or what a building that uses power wants. One
   * number for the whole city: a building that uses power makes up to twice as much, as much more as the supply
   * covers of the demand. A plant's supply grows with its type's multipliers; what a building wants does not.
   */
  readonly power?: { readonly supply?: number; readonly use?: number };
  /** What the city gets while it owns at least one, from the one modifier system (a trading post's better price). */
  readonly owned?: readonly StatChange[];
  /**
   * Crops that grow and ripen: each look's sprite is the first of `frames` growth stages that follow it in the
   * sprite registry, each shown for `stageSeconds`. The last stage is ripe and can be harvested by hand.
   */
  readonly grow?: { readonly frames: number; readonly stageSeconds: number };
  /** Beauty for the buildings within `radius` tiles of it. */
  readonly beauty?: { readonly points: number; readonly radius: number };
  /**
   * Cover needs it meets (docs/GDD.md section 6.6, src/data/needs.ts): every home with a tile within `radius` tiles
   * of its footprint has them. A Well brings Water to the homes around it.
   */
  readonly serves?: { readonly needs: readonly string[]; readonly radius: number };
}

export const BUILDINGS: readonly BuildingDef[] = [...HOMES, ...SHOPS, ...INDUSTRY, ...CIVIC, ...POWER, ...DECOR];

const byId = new Map(BUILDINGS.map((d, i) => [d.id, i]));

/** The index of a definition in BUILDINGS. Entities store this number. */
export function buildingIndex(id: string): number {
  const i = byId.get(id);
  if (i === undefined) throw new Error(`Unknown building: ${id}`);
  return i;
}

/** For each type, the tier its homes evolve into, as an index in BUILDINGS; -1 for none. */
export const EVOLVES_TO: readonly number[] = BUILDINGS.map((d) => BUILDINGS.findIndex((n) => n.evolve?.from === d.id));

/** For each type, the tier its homes evolved from, as an index in BUILDINGS; -1 for none. */
export const EVOLVED_FROM: readonly number[] = BUILDINGS.map((d) => (d.evolve ? (byId.get(d.evolve.from) ?? -1) : -1));

/** Whether a building earns coins or makes something, and so has a local multiplier. */
export const produces = (d: BuildingDef): boolean => d.home !== undefined || d.coins !== undefined || !!d.recipe;

/** What a building mainly makes: the first material of its recipe and how much a second, or null. */
export function mainOutput(d: BuildingDef): { material: MaterialId; perSecond: number } | null {
  for (const [material, perSecond] of Object.entries(d.recipe?.gives ?? {}))
    if (perSecond) return { material: material as MaterialId, perSecond };
  return null;
}

/** Whether the player can buy it at all (some come with the city, by evolution or in a later milestone). */
export const buyable = (d: BuildingDef): boolean => d.cost !== undefined;
