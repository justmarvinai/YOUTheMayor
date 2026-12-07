// Synergies (docs/GDD.md section 6.5): buildings work better near the things their data names, each bonus with a
// soft cap of its own and all of them together at most `ECONOMY.synergy.cap`. And what a building would get at a
// spot before it stands there, for the plate beside the ghost (docs/GDD.md section 6.2).
import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { BUILDINGS, type BuildingDef, buildingIndex } from '../../../src/data/buildings';
import { ECONOMY } from '../../../src/data/economy';
import { bulldoze, type Change, isProblem, type Problem, place } from '../../../src/sim/actions';
import { City } from '../../../src/sim/city';
import { synergyBonus } from '../../../src/sim/economy';
import { NATURE_TREE_FIRST } from '../../../src/sim/world/terrain';

const FARM = buildingIndex('industry.farm-field');
const CAMP = buildingIndex('industry.lumber-camp');
const SAWMILL = buildingIndex('industry.sawmill');
const WORKSHOP = buildingIndex('industry.workshop');
const BAKERY = buildingIndex('shop.bakery');
const COTTAGE = buildingIndex('home.cottage');
const WELL = buildingIndex('civic.well');
const FLOWERS = buildingIndex('decor.flower-bed');
const def = (index: number): BuildingDef => BUILDINGS[index] as BuildingDef;
const FARM_SYNERGY = def(BAKERY).synergies?.[0] as NonNullable<BuildingDef['synergies']>[number];

/** A test city at `rank` with plenty of coins: the dry square from (2, 2) to (31, 31) is cleared to build on. */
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

describe('synergies', () => {
  it('gives a bakery more near farm fields: about +20% for one, +32% for two, never quite +50%', () => {
    const city = field(2);
    const eco = city.economy;
    eco.stockpile.set('wood', D(100));
    ok(place(city, BAKERY, 10, 10, 0));
    const bakery = city.world.occupant(10, 10);
    const synergy = (): number => eco.terms(def(BAKERY), 10, 10).synergy;
    expect(eco.terms(def(BAKERY), 10, 10).synergies).toEqual([{ from: 'farm', count: 0, bonus: 0 }]);
    // A field counts when the middle of its footprint is within 4 tiles of the bakery's.
    ok(place(city, FARM, 13, 10, 0));
    expect(synergy()).toBeCloseTo(0.197, 3);
    ok(place(city, FARM, 6, 13, 0));
    expect(synergy()).toBeCloseTo(0.316, 3);
    expect(synergy()).toBeCloseTo(synergyBonus(FARM_SYNERGY, 2), 12);
    // One further away does not count; the bakery's own local multiplier follows every change.
    ok(place(city, FARM, 20, 20, 0));
    expect(eco.terms(def(BAKERY), 10, 10).synergies[0]?.count).toBe(2);
    expect(eco.local[bakery]).toBeCloseTo(eco.localAt(def(BAKERY), 10, 10), 12);
    ok(bulldoze(city, 13, 10));
    expect(synergy()).toBeCloseTo(synergyBonus(FARM_SYNERGY, 1), 12);
    expect(eco.local[bakery]).toBeCloseTo(eco.localAt(def(BAKERY), 10, 10), 12);
    // However many fields fit around it, it comes near its cap and never past it.
    expect(synergyBonus(FARM_SYNERGY, 10)).toBeLessThan(FARM_SYNERGY.cap);
    expect(synergyBonus(FARM_SYNERGY, 1000)).toBeLessThanOrEqual(FARM_SYNERGY.cap);
  });

  it('makes each link of the chain work faster near the one before it, and take more for it', () => {
    const city = field(3);
    const eco = city.economy;
    eco.stockpile.set('wood', D(100));
    eco.stockpile.set('planks', D(100));
    ok(place(city, SAWMILL, 10, 10, 0));
    ok(place(city, WORKSHOP, 10, 14, 0));
    const saw = city.world.occupant(10, 10);
    const shop = city.world.occupant(10, 14);
    // The workshop has a sawmill within 4 tiles; the sawmill has no lumber camp near it yet.
    expect(eco.terms(def(WORKSHOP), 10, 14).synergies).toEqual([
      { from: 'sawmill', count: 1, bonus: synergyBonus({ from: 'sawmill', radius: 4, each: 0.25, cap: 0.5 }, 1) },
    ]);
    expect(eco.local[saw]).toBe(1);
    ok(place(city, CAMP, 14, 10, 0));
    expect(eco.local[saw]).toBeCloseTo(1.197, 3);
    expect(eco.local[shop]).toBeCloseTo(1.197, 3);
    // Its multipliers scale both sides of its recipe: a faster sawmill wants more Wood.
    city.advance(1000);
    const g = eco.globalFactor().toNumber();
    expect(eco.demand('wood').toNumber()).toBeCloseTo(0.5 * g * (eco.local[saw] as number), 9);
  });

  it('keeps all of a building’s synergies together at most the cap', () => {
    const city = field(2);
    const eco = city.economy;
    for (let x = 4; x <= 20; x++) for (const y of [4, 5]) city.world.setNature(x, y, NATURE_TREE_FIRST);
    for (const x of [6, 10, 14]) city.world.place(FARM, x, 10, 0, city.world.now);
    // A building with two strong synergies, as later ones may have: each alone near its cap of +100%.
    const both: BuildingDef = {
      ...def(BAKERY),
      synergies: [
        { from: 'farm', radius: 6, each: 1, cap: 1 },
        { from: 'tree', radius: 6, each: 1, cap: 1 },
      ],
    };
    const terms = eco.terms(both, 10, 6);
    const sum = terms.synergies.reduce((s, t) => s + t.bonus, 0);
    expect(sum).toBeGreaterThan(ECONOMY.synergy.cap);
    expect(terms.synergy).toBe(ECONOMY.synergy.cap);
  });
});

describe('what a building would get at a spot', () => {
  it("tells a home's rent there with the needs it would have, as it earns once it stands there", () => {
    const city = field(2);
    const eco = city.economy;
    eco.stockpile.set('food', D(100));
    ok(place(city, WELL, 10, 10, 0));
    ok(place(city, COTTAGE, 12, 10, 0));
    city.advance(1000);
    // By the Well: Water and Food, two of its three needs, as the cottage already there has.
    const near = eco.preview(COTTAGE, 7, 10);
    expect(near.home).toMatchObject({ met: 2, open: 3 });
    expect(near.home?.value).toBeCloseTo(50 + 50 * (2 / 3), 9);
    // Far from it: only Food.
    const far = eco.preview(COTTAGE, 25, 25);
    expect(far.home).toMatchObject({ bits: 0, met: 1 });
    expect(far.coins.lt(near.coins)).toBe(true);
    // Once it stands by the Well it earns what the preview said, the city's happiness being the same.
    const coins = near.coins.toNumber();
    ok(place(city, COTTAGE, 7, 10, 0));
    city.advance(1000);
    expect(eco.incomeOf(city.world.occupant(7, 10)).toNumber()).toBeCloseTo(coins, 9);
  });

  it('tells what a works would make there, whom a Well would reach, what a decoration would make prettier', () => {
    const city = field(3);
    const eco = city.economy;
    eco.stockpile.set('wood', D(100));
    for (let x = 4; x <= 11; x++) city.world.setNature(x, 4, NATURE_TREE_FIRST);
    const camp = eco.preview(CAMP, 6, 6);
    expect(camp.terms?.synergies[0]?.count).toBe(8);
    expect(camp.makes?.material).toBe('wood');
    expect(camp.makes?.amount.toNumber()).toBeCloseTo(0.5 * eco.globalFactor().toNumber() * camp.local, 9);
    expect(camp.coins.toNumber()).toBe(0);
    // A Well among two cottages reaches both; one further off reaches none.
    ok(place(city, COTTAGE, 14, 14, 0));
    ok(place(city, COTTAGE, 18, 14, 0));
    expect(eco.preview(WELL, 16, 14).reach).toEqual({ homes: 2, citizens: 8 });
    expect(eco.preview(WELL, 28, 28).reach).toEqual({ homes: 0, citizens: 0 });
    // Flowers between them make both prettier, and the Well too has no use for them: it earns nothing.
    ok(place(city, WELL, 22, 22, 0));
    expect(eco.preview(FLOWERS, 16, 15).pretty).toBe(2);
    expect(eco.preview(FLOWERS, 22, 24).pretty).toBe(0);
    // Nothing of a building's own yield for a decoration.
    expect(eco.preview(FLOWERS, 16, 15)).toMatchObject({ terms: null, local: 0, makes: null, home: null });
  });

  it('counts the buildings near it whose synergies would count it', () => {
    const city = field(2);
    const eco = city.economy;
    eco.stockpile.set('wood', D(100));
    ok(place(city, BAKERY, 10, 10, 0));
    ok(place(city, BAKERY, 22, 10, 0));
    // A field between the bakeries is near the first only; a field with nothing near it boosts nothing.
    expect(eco.preview(FARM, 13, 10).boosts).toBe(1);
    expect(eco.preview(FARM, 13, 24).boosts).toBe(0);
    // A camp boosts sawmills, not bakeries.
    expect(eco.preview(CAMP, 13, 10).boosts).toBe(0);
  });
});
