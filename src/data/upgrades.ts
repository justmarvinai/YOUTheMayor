// Type upgrades (docs/GDD.md section 6.13): one-time purchases that multiply what every building of a type earns
// or makes, for ever. They are generated from a tier table: the n-th upgrade of a type appears once the city owns
// enough of that type and costs a multiple of the type's base price. Names come from the string table as
// `upgrade.<id>`; each has its own.
import { BUILDINGS } from './buildings';

export interface UpgradeDef {
  /** `<building id>.<tier>`, for example 'home.cottage.1'. Saved, so it must never change. */
  readonly id: string;
  /** The building type it improves. */
  readonly building: string;
  readonly tier: number;
  /** How many of the type the city must own before it is offered. */
  readonly own: number;
  /** Its price in coins. */
  readonly cost: number;
  /** What it multiplies the type's output by. */
  readonly factor: number;
}

/** The tiers: when each is offered, its price as a multiple of the type's base price, and its effect. */
const TIERS = [
  { own: 1, price: 10, factor: 2 },
  { own: 5, price: 75, factor: 2 },
  { own: 15, price: 600, factor: 2 },
] as const;

/** The types that have upgrades so far. Every one needs a name per tier in the string table. */
const UPGRADED = ['home.cottage', 'shop.market-stall', 'industry.farm-field'];

export const UPGRADES: readonly UpgradeDef[] = UPGRADED.flatMap((building) => {
  const def = BUILDINGS.find((d) => d.id === building);
  if (!def?.cost) throw new Error(`An upgraded building needs a price: ${building}`);
  const base = def.cost.base;
  return TIERS.map((t, i) => ({
    id: `${building}.${i + 1}`,
    building,
    tier: i + 1,
    own: t.own,
    cost: base * t.price,
    factor: t.factor,
  }));
});

const byId = new Map(UPGRADES.map((u) => [u.id, u]));

export const upgradeDef = (id: string): UpgradeDef | undefined => byId.get(id);
