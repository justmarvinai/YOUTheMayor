// What a citizen says when the mayor clicks one (docs/GDD.md section 6.7): a name, and a thought. The thought often
// hints at something their part of town is short of, and names what would put it right; otherwise it tells where
// they are going, or what they make of the day. Citizens are cosmetic, so a thought is worked out from the city when
// it is asked for, and kept nowhere. The lines are in the string table; this file only chooses one.
import { hash2 } from '../core/rng';
import { BUILDINGS, type BuildingDef, buyable } from '../data/buildings';
import { COVERS } from '../data/covers';
import { COVER_NEEDS, coverBit, meets } from '../data/needs';
import { hasText, type StringKey, t } from '../data/strings';
import type { City } from '../sim/city';

/** The citizen a thought is worked out for, as the agents know them. */
export interface Thinker {
  /** Their own number: it chooses their name, and with `asked` their thought. */
  readonly seed: number;
  /** How often the mayor asked them before: each time brings another thought. */
  readonly asked: number;
  /** They walk over open ground, because no road or path leads to their door. */
  readonly strolling: boolean;
  /** The home they came out of, and the building they are on their way to; -1 for none. */
  readonly home: number;
  readonly target: number;
}

/** How often someone with something to hint at says it, and how often someone on an errand tells of it. */
const HINT_CHANCE = 0.6;
const ERRAND_CHANCE = 0.6;
/** The parts of the day by where they end (0 is sunrise and dusk is 0.58 to 0.78, as in src/render/sky.ts). */
const DAY_PARTS: readonly (readonly [number, StringKey])[] = [
  [0.25, 'thought.time.morning'],
  [0.58, 'thought.time.day'],
  [0.78, 'thought.time.evening'],
  [1, 'thought.time.night'],
];

const words = (key: StringKey): string[] => t(key).split(' ');
const FIRST = words('citizen.names.first');
const LAST = words('citizen.names.last');

/** One of a list, by a value in [0, 1). */
const pick = <T>(list: readonly T[], h: number): T => list[Math.floor(h * list.length)] as T;

/** A citizen's name, the same for the same seed. */
export function citizenName(seed: number): string {
  return t('citizen.name', { first: pick(FIRST, hash2(seed, 0, 90)), last: pick(LAST, hash2(seed, 1, 90)) });
}

/** What a citizen thinks, in the city as it is now. */
export function thought(city: City, who: Thinker): string {
  return pick(t(thoughtKey(city, who), { city: city.name }).split('|'), hash2(who.seed, who.asked, 95));
}

/** Which of the thoughts of the string table it is: a hint, else an errand, else the day or the town. */
export function thoughtKey(city: City, who: Thinker): StringKey {
  const h = (salt: number): number => hash2(who.seed, who.asked, salt);
  const hints = wants(city, who);
  if (hints.length && h(91) < HINT_CHANCE) return pick(hints, h(92));
  const errand = errandOf(city, who);
  if (errand && h(93) < ERRAND_CHANCE) return errand;
  return h(94) < 0.5 ? 'thought.town' : timeOfDay(city.day);
}

/**
 * What the citizen's part of town is short of, each as the key of its hint: only what the city can already put
 * right at its rank, so a hint never asks for a thing that is not on offer.
 */
export function wants(city: City, who: Thinker): StringKey[] {
  const out: StringKey[] = [];
  const eco = city.economy;
  const rank = eco.rank;
  const offered = (test: (d: BuildingDef) => unknown): boolean =>
    BUILDINGS.some((d) => buyable(d) && d.rank <= rank && test(d));
  // The market stalls, or from Village the citizens themselves, went short of Food.
  if (eco.supplied('food') < 1 && offered((d) => !!d.recipe?.gives.food)) out.push('thought.hint.food');
  if (who.strolling && COVERS.some((c) => c.rank <= rank)) out.push('thought.hint.way');
  const e = city.world.entities;
  if (who.home < 0 || !e.alive(who.home)) return out;
  const def = BUILDINGS[e.def[who.home] as number] as BuildingDef;
  const spot = eco.terms(def, e.x[who.home] as number, e.y[who.home] as number);
  // Their door is on a path: a road would add to the rent.
  if (!who.strolling && spot.road === 0 && COVERS.some((c) => c.road > 0 && c.rank <= rank))
    out.push('thought.hint.road');
  if (spot.beautyPoints === 0 && offered((d) => d.beauty)) out.push('thought.hint.beauty');
  if (!eco.nearShop(who.home) && offered((d) => d.customers)) out.push('thought.hint.shop');
  // A need their home wants that nothing near it brings, when the city can build what would.
  const bits = eco.coverOf(who.home);
  for (const need of COVER_NEEDS) {
    const key = `thought.hint.need.${need.id}`;
    if (!eco.needOpen(need) || bits & (1 << coverBit(need.id)) || !hasText(key)) continue;
    if (offered((d) => meets(need, d))) out.push(key as StringKey);
  }
  return out;
}

/** The line for the part of the day it is. */
function timeOfDay(day: number): StringKey {
  for (const [end, key] of DAY_PARTS) if (day < end) return key;
  return 'thought.time.night';
}

/** Where the citizen is going, as the key of its line: the building's own, else its family's. Null for nowhere. */
function errandOf(city: City, who: Thinker): StringKey | null {
  const e = city.world.entities;
  if (who.target < 0 || !e.alive(who.target)) return null;
  const def = BUILDINGS[e.def[who.target] as number] as BuildingDef;
  if (def.home) return who.target === who.home ? 'thought.to.home' : 'thought.to.visit';
  const own = `thought.to.${def.id}`;
  return hasText(own) ? own : (`thought.to.${def.family}` as StringKey);
}
