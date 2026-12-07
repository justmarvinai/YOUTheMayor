// What citizens need (docs/GDD.md section 6.6). A cover need is met for a home by a building that serves it within
// its radius: a Well brings Water to the homes around it. A supply need is met for every home at once, as far as the
// city supplies it: Food and Goods, which citizens use from the stockpile, and power from the grid.
//
// Needs come a few at a time with the City Ranks, from Village on (docs/CONTENT.md section 10). Milestone M6 has the
// needs whose buildings it has: Education, Health and Transit open at Borough, a rank after the School, the Clinic and
// the Bus Stop, so a city can be ready for them; Safety, Culture and Shopping come later. Names come from the string
// table as `need.<id>`.
import type { BuildingDef } from './buildings';
import type { MaterialId } from './materials';

export interface NeedDef {
  readonly id: string;
  /** Met by a building near the home (`cover`), or by the city as a whole (`supply`). */
  readonly kind: 'cover' | 'supply';
  /** The City Rank from which homes want it. */
  readonly rank: number;
  /** Its icon: the name of an `icon.*` sprite. */
  readonly icon: string;
  /** Its colour in the Needs overlay: the name of a palette ramp, as light and dark as its icon. */
  readonly tint: string;
  /**
   * A supply need of a material: every citizen uses `perCitizen` of it a second from the stockpile, while the need
   * is open. Without it, a supply need is power, met as far as the grid covers what the city wants. A need that
   * `hurts` is trouble when it runs short, not only a need that is not met: hungry citizens grumble, the news says
   * so when it starts and when it ends, and their homes lose happiness in proportion (docs/ECONOMY.md section 4).
   */
  readonly eats?: { readonly material: MaterialId; readonly perCitizen: number; readonly hurts?: boolean };
}

export const NEEDS: readonly NeedDef[] = [
  { id: 'water', kind: 'cover', rank: 2, icon: 'water', tint: 'water' },
  { id: 'leisure', kind: 'cover', rank: 2, icon: 'leisure', tint: 'purple' },
  {
    id: 'food',
    kind: 'supply',
    rank: 2,
    icon: 'wheat',
    tint: 'mustard',
    eats: { material: 'food', perCitizen: 0.005, hurts: true },
  },
  { id: 'power', kind: 'supply', rank: 3, icon: 'bolt', tint: 'gold' },
  { id: 'goods', kind: 'supply', rank: 3, icon: 'goods', tint: 'wood', eats: { material: 'goods', perCitizen: 0.002 } },
  { id: 'education', kind: 'cover', rank: 4, icon: 'education', tint: 'blue' },
  { id: 'health', kind: 'cover', rank: 4, icon: 'health', tint: 'leaf' },
  { id: 'transit', kind: 'cover', rank: 4, icon: 'transit', tint: 'teal' },
];

/** The cover needs in the order of NEEDS: a home keeps which of them it has as the bits of one number. */
export const COVER_NEEDS: readonly NeedDef[] = NEEDS.filter((n) => n.kind === 'cover');

/** The supply needs that citizens eat from the stockpile, in the order of NEEDS. */
export const EATEN_NEEDS: readonly NeedDef[] = NEEDS.filter((n) => n.eats);

const byId = new Map(NEEDS.map((n) => [n.id, n]));

export const needDef = (id: string): NeedDef | undefined => byId.get(id);

/** The bit of a cover need in a home's set of met needs, or -1 for one that is not a cover need. */
export const coverBit = (id: string): number => COVER_NEEDS.findIndex((n) => n.id === id);

/** Whether a building meets a need: it serves a cover need, makes the material of an eaten one, or supplies power. */
export function meets(need: NeedDef, d: BuildingDef): boolean {
  if (need.kind === 'cover') return !!d.serves?.needs.includes(need.id);
  if (need.eats) return (d.recipe?.gives[need.eats.material] ?? 0) > 0;
  return (d.power?.supply ?? 0) > 0;
}
