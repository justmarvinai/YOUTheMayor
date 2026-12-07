// The first production chain (milestone M6): a Lumber Camp fells Wood, more among trees; a Sawmill saws it into
// Planks; a Workshop makes Goods of them, which the General Store sells. Buildings of a higher tier cost materials
// as well as coins, and give them back the same way.
import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { BUILDINGS, type BuildingDef, buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { ECONOMY } from '../../../src/data/economy';
import type { MaterialId } from '../../../src/data/materials';
import { hasText } from '../../../src/data/strings';
import {
  bulldoze,
  bulldozeArea,
  type Change,
  History,
  isProblem,
  lay,
  type Problem,
  place,
} from '../../../src/sim/actions';
import { City } from '../../../src/sim/city';
import { addBills, type Bill, beautyBonus, negate, synergyBonus } from '../../../src/sim/economy';
import { NATURE_BUSH_FIRST, NATURE_ROCK, NATURE_TREE_FIRST, NATURE_TREE_LAST } from '../../../src/sim/world/terrain';

const CAMP = buildingIndex('industry.lumber-camp');
const SAWMILL = buildingIndex('industry.sawmill');
const WORKSHOP = buildingIndex('industry.workshop');
const STORE = buildingIndex('shop.general-store');
const BAKERY = buildingIndex('shop.bakery');
const GARDEN_TREE = buildingIndex('decor.tree');
const ROAD = coverCode('road.asphalt');
const def = (index: number): BuildingDef => BUILDINGS[index] as BuildingDef;
const TREE_SYNERGY = def(CAMP).synergies?.[0] as NonNullable<BuildingDef['synergies']>[number];

/** A test city at `rank`: all its land is open, and the dry square from (2, 2) to (31, 31) is cleared to build on. */
function field(rank: number): City {
  const city = new City({ seed: 4242, test: true });
  for (let y = 2; y < 32; y++) for (let x = 2; x < 32; x++) city.world.setNature(x, y, 0);
  city.economy.coins = D(1e9);
  city.economy.setRank(rank);
  return city;
}

function ok(r: Change | Problem): Change {
  if (isProblem(r)) throw new Error(`expected a change, got "${r}"`);
  return r;
}

const amounts = (b: Bill): Record<string, number> => Object.fromEntries(b.map(([m, a]) => [m, a.toNumber()]));
const stock = (city: City, m: MaterialId): number => city.economy.stockpile.get(m).toNumber();

describe('the tree bonus of a lumber camp', () => {
  it('counts the wild trees and the planted ones within its reach, never more than its cap', () => {
    const city = field(2);
    const eco = city.economy;
    // On an open meadow a camp fells its plain rate.
    ok(place(city, CAMP, 10, 10, 0));
    const id = city.world.occupant(10, 10);
    expect(eco.terms(def(CAMP), 10, 10).synergies).toEqual([{ from: 'tree', count: 0, bonus: 0 }]);
    expect(eco.local[id]).toBe(1);
    // Twelve trees of the forest within 3 tiles of its footprint (x 7 to 15, y 7 to 14), and some just beyond.
    for (let x = 7; x <= 15; x += 2) city.world.setNature(x, 7, NATURE_TREE_FIRST);
    for (let x = 8; x <= 14; x += 2) city.world.setNature(x, 14, NATURE_TREE_LAST);
    for (const y of [9, 12, 13]) city.world.setNature(7, y, NATURE_TREE_FIRST + 2);
    for (const [x, y] of [
      [6, 10],
      [16, 10],
      [10, 15],
      [10, 6],
    ] as const)
      city.world.setNature(x, y, NATURE_TREE_FIRST);
    const bonus = synergyBonus(TREE_SYNERGY, 12);
    const t = eco.terms(def(CAMP), 10, 10);
    expect(t.synergies[0]).toEqual({ from: 'tree', count: 12, bonus });
    // The trees make the spot pretty as well: half a point of Beauty each, at most four points from nature.
    expect(t.naturePoints).toBe(ECONOMY.beauty.natureMax);
    expect(t.beauty).toBeCloseTo(beautyBonus(ECONOMY.beauty.natureMax), 12);
    // The world told the economy: the camp's multiplier is up already, without a full count.
    expect(eco.local[id]).toBeCloseTo((1 + bonus) * (1 + t.beauty), 12);
    // The first trees count most, and a whole forest stops short of the cap: twice the Wood, never more.
    expect(synergyBonus(TREE_SYNERGY, 1)).toBeCloseTo(TREE_SYNERGY.each, 2);
    expect(synergyBonus(TREE_SYNERGY, 12)).toBeLessThan(12 * TREE_SYNERGY.each);
    expect(synergyBonus(TREE_SYNERGY, 66)).toBeLessThan(TREE_SYNERGY.cap);
    expect(synergyBonus(TREE_SYNERGY, 66)).toBeGreaterThan(0.99 * TREE_SYNERGY.cap);
  });

  it('hears when a tree is felled or planted, when undo brings one back, and when a road comes', () => {
    const city = field(2);
    const eco = city.economy;
    ok(place(city, CAMP, 10, 10, 0));
    const id = city.world.occupant(10, 10);
    for (let x = 8; x <= 14; x++) city.world.setNature(x, 8, NATURE_TREE_FIRST);
    const local = (): number => eco.local[id] as number;
    // Seven trees: the synergy, and 3.5 points of Beauty from nature.
    const nature = (n: number): number =>
      1 + beautyBonus(Math.min(ECONOMY.beauty.natureMax, n * ECONOMY.beauty.nature));
    expect(local()).toBeCloseTo((1 + synergyBonus(TREE_SYNERGY, 7)) * nature(7), 12);
    // Felling one with the bulldozer leaves six.
    const felled = ok(bulldoze(city, 9, 8));
    expect(local()).toBeCloseTo((1 + synergyBonus(TREE_SYNERGY, 6)) * nature(6), 12);
    // A Garden Tree counts as one of the forest, and its Beauty as a decoration counts on top of nature's.
    ok(place(city, GARDEN_TREE, 13, 12, 0));
    const t = eco.terms(def(CAMP), 10, 10);
    expect(t.synergies[0]?.count).toBe(7);
    expect(t.naturePoints).toBe(3);
    expect(t.beautyPoints).toBeGreaterThan(t.naturePoints);
    expect(local()).toBeCloseTo((1 + synergyBonus(TREE_SYNERGY, 7)) * (1 + t.beauty), 12);
    // Undoing the felling puts the tree back, and the camp counts it, as a tree and as Beauty.
    const history = new History();
    history.push(felled);
    expect(history.undo(city)).toBeNull();
    const back = eco.terms(def(CAMP), 10, 10);
    expect(back.synergies[0]?.count).toBe(8);
    expect(back.naturePoints).toBe(3.5);
    expect(local()).toBeCloseTo((1 + synergyBonus(TREE_SYNERGY, 8)) * (1 + back.beauty), 12);
    // A road beside it multiplies on top.
    ok(lay(city, ROAD, [[10, 12]]));
    const r = eco.terms(def(CAMP), 10, 10);
    expect(r.road).toBeGreaterThan(0);
    expect(local()).toBeCloseTo((1 + r.synergy) * (1 + r.road) * (1 + r.beauty), 12);
    // Building on the trees fells them, and the camp next to them hears it.
    ok(place(city, CAMP, 12, 7, 0));
    expect(eco.terms(def(CAMP), 10, 10).synergies[0]?.count).toBe(5);
    expect(local()).toBeCloseTo(
      (1 + synergyBonus(TREE_SYNERGY, 5)) * (1 + r.road) * (1 + eco.terms(def(CAMP), 10, 10).beauty),
      12,
    );
  });

  it('gives a sawmill nothing for trees: only the types whose data names them count them', () => {
    const city = field(2);
    const eco = city.economy;
    city.economy.stockpile.set('wood', D(100));
    ok(place(city, SAWMILL, 10, 10, 0));
    for (let x = 8; x <= 14; x++) city.world.setNature(x, 8, NATURE_TREE_FIRST);
    expect(eco.terms(def(SAWMILL), 10, 10).synergies).toEqual([{ from: 'lumber', count: 0, bonus: 0 }]);
    // The trees are only Beauty to it, like to any building near them; so are bushes, and rocks are not.
    expect(eco.local[city.world.occupant(10, 10)]).toBeCloseTo(1 + beautyBonus(7 * ECONOMY.beauty.nature), 12);
    for (let x = 8; x <= 14; x++) city.world.setNature(x, 8, NATURE_BUSH_FIRST);
    expect(eco.terms(def(SAWMILL), 10, 10).naturePoints).toBe(3.5);
    for (let x = 8; x <= 14; x++) city.world.setNature(x, 8, NATURE_ROCK);
    expect(eco.terms(def(SAWMILL), 10, 10).naturePoints).toBe(0);
    expect(eco.local[city.world.occupant(10, 10)]).toBe(1);
  });
});

describe('material prices', () => {
  it('a sawmill costs Wood as well as coins, a little more for each, rounded up to whole units', () => {
    const city = field(2);
    const eco = city.economy;
    // 20 Wood, then 20 × 1.12^(1/2) = 21.2, then 20 × 1.12 = 22.4: the materials grow at half the pace of coins.
    expect(amounts(eco.materialPrice(SAWMILL))).toEqual({ wood: 20 });
    expect(place(city, SAWMILL, 4, 4, 0)).toBe('materials');
    expect(city.world.occupant(4, 4)).toBe(-1);
    eco.stockpile.set('wood', D(100));
    ok(place(city, SAWMILL, 4, 4, 0));
    expect(stock(city, 'wood')).toBe(80);
    expect(amounts(eco.materialPrice(SAWMILL))).toEqual({ wood: 22 });
    ok(place(city, SAWMILL, 8, 4, 0));
    expect(stock(city, 'wood')).toBe(58);
    expect(amounts(eco.materialPrice(SAWMILL))).toEqual({ wood: 23 });
    // The Village's shops cost a few materials too; a camp costs none, so a new Village can always start.
    expect(amounts(eco.materialPrice(BAKERY))).toEqual({ wood: 10 });
    expect(amounts(eco.materialPrice(STORE))).toEqual({ planks: 10 });
    expect(eco.materialPrice(CAMP)).toEqual([]);
  });

  it('demolishing gives back what the last one cost, and undo takes it again, or waits until it can', () => {
    const city = field(2);
    const eco = city.economy;
    eco.stockpile.set('wood', D(100));
    const history = new History();
    history.push(ok(place(city, SAWMILL, 4, 4, 0)));
    history.push(ok(place(city, SAWMILL, 8, 4, 0)));
    expect(stock(city, 'wood')).toBe(58);
    expect(amounts(eco.materialRefund(SAWMILL))).toEqual({ wood: 22 });
    history.push(ok(bulldoze(city, 8, 4)));
    expect(stock(city, 'wood')).toBe(80);
    // The Wood it gave back is spent: putting the sawmill back would need it again, so the undo waits.
    eco.stockpile.set('wood', D(10));
    expect(history.undo(city)).toBe('materials');
    expect(history.size).toBe(3);
    expect(city.world.occupant(8, 4)).toBe(-1);
    eco.stockpile.set('wood', D(80));
    expect(history.undo(city)).toBeNull();
    expect(city.world.occupant(8, 4)).toBeGreaterThanOrEqual(0);
    expect(stock(city, 'wood')).toBe(58);
    // Undoing the two placements gives back their Wood: building and taking away again is always neutral.
    expect(history.undo(city)).toBeNull();
    expect(history.undo(city)).toBeNull();
    expect(stock(city, 'wood')).toBe(100);
  });

  it('clearing an area gives back what each building cost, all at once', () => {
    const city = field(2);
    const eco = city.economy;
    eco.stockpile.set('wood', D(100));
    eco.stockpile.set('planks', D(50));
    ok(place(city, SAWMILL, 4, 4, 0));
    ok(place(city, SAWMILL, 8, 4, 0));
    ok(place(city, STORE, 12, 4, 0));
    expect([stock(city, 'wood'), stock(city, 'planks')]).toEqual([58, 40]);
    const cleared = ok(bulldozeArea(city, 4, 4, 13, 5));
    expect(amounts(cleared.stock)).toEqual({ wood: -42, planks: -10 });
    expect([stock(city, 'wood'), stock(city, 'planks')]).toEqual([100, 50]);
    // Bills add up material by material.
    expect(amounts(addBills(cleared.stock, negate(cleared.stock)))).toEqual({});
  });
});

describe('the chain', () => {
  it('runs from the camps to the store, each building at the pace its scarcest input allows', () => {
    const city = field(3);
    const eco = city.economy;
    eco.stockpile.set('wood', D(20));
    eco.stockpile.set('planks', D(35));
    // In the middle of the cleared square, where no wild tree is in a camp's reach, and none of the chain near the
    // one before it: those synergies have a test of their own.
    ok(place(city, CAMP, 5, 10, 0));
    ok(place(city, CAMP, 9, 10, 0));
    ok(place(city, SAWMILL, 15, 10, 0));
    ok(place(city, WORKSHOP, 21, 10, 0));
    ok(place(city, STORE, 25, 10, 0));
    expect([stock(city, 'wood'), stock(city, 'planks')]).toEqual([0, 0]);
    const g = eco.globalFactor().toNumber();
    // Two camps fell 0.5 Wood a second each; the sawmill takes 0.5 of it and saws 0.25 Planks; the workshop wants
    // 0.5 Planks, so it runs at half pace and makes 0.1 Goods; the store sells 0.1 Goods a second (all times the
    // city's multiplier, which the store's use is not).
    city.advance(10_000);
    expect(eco.paceOf(CAMP)).toBe(1);
    expect(eco.paceOf(SAWMILL)).toBe(1);
    expect(eco.paceOf(WORKSHOP)).toBeCloseTo(0.5, 9);
    expect(eco.supplied('planks')).toBeCloseTo(0.5, 9);
    expect(eco.supplied('goods')).toBe(1);
    expect(eco.demand('wood').toNumber()).toBeCloseTo(0.5 * g, 9);
    expect(eco.demand('goods').toNumber()).toBeCloseTo(0.1, 9);
    const workshop = city.world.occupant(21, 10);
    expect(eco.outputOf(workshop).toNumber()).toBeCloseTo(0.2 * g * 0.5, 9);
    expect(stock(city, 'wood')).toBeCloseTo(0.5 * g * 10, 6);
    expect(stock(city, 'planks')).toBeCloseTo(0, 6);
    expect(stock(city, 'goods')).toBeCloseTo((0.1 * g - 0.1) * 10, 6);
    // A second sawmill doubles the Planks: the workshop runs at full pace, and the Wood is all used.
    eco.stockpile.set('wood', D(100));
    ok(place(city, SAWMILL, 15, 18, 0));
    city.advance(1000);
    expect(eco.paceOf(WORKSHOP)).toBe(1);
    expect(eco.supplied('wood')).toBe(1);
    const flows = eco.stockpile.flows[1];
    expect(flows?.made.toNumber()).toBeCloseTo(flows?.used.toNumber() ?? -1, 9);
  });

  it('names every building that makes a material in the plural too, for the hints of the Ledger', () => {
    for (const d of BUILDINGS)
      if (d.recipe) expect(hasText(`building.${d.id}.many`), `building.${d.id}.many`).toBe(true);
  });
});
