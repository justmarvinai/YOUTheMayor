// Ranks 2 to 4 (milestone M6): the rest of the buildings of Village, Town and Borough, and what is new in them. A
// Fishing Hut and a Water Wheel stand by the water; rocks are a Quarry's deposit; a Windmill helps the fields around
// it; a Warehouse gives every material room and a Trading Post a better price; Borough needs a School, and its homes
// want Education, Health and Transit.
import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { BUILDINGS, type BuildingDef, buildingIndex } from '../../../src/data/buildings';
import { MATERIALS } from '../../../src/data/materials';
import { coverBit, type NeedDef, needDef } from '../../../src/data/needs';
import { rankDef } from '../../../src/data/ranks';
import {
  bulldoze,
  byWater,
  type Change,
  isProblem,
  move,
  type Problem,
  place,
  placeProblem,
  undo,
} from '../../../src/sim/actions';
import { City } from '../../../src/sim/city';
import { synergyBonus } from '../../../src/sim/economy';
import { NATURE_ROCK, WATER } from '../../../src/sim/world/terrain';

const COTTAGE = buildingIndex('home.cottage');
const FARM = buildingIndex('industry.farm-field');
const QUARRY = buildingIndex('industry.quarry');
const FISHING = buildingIndex('industry.fishing-hut');
const WINDMILL = buildingIndex('industry.windmill');
const BRICKWORKS = buildingIndex('industry.brickworks');
const WAREHOUSE = buildingIndex('industry.warehouse');
const TRADING = buildingIndex('industry.trading-post');
const SCHOOL = buildingIndex('civic.school');
const WATER_WHEEL = buildingIndex('power.water-wheel');
const ROCK = buildingIndex('decor.rock');
const def = (index: number): BuildingDef => BUILDINGS[index] as BuildingDef;
const EDUCATION = needDef('education') as NeedDef;

/**
 * A test city at `rank` with plenty of coins and some of every material: the square from (2, 2) to (31, 31) is
 * cleared to build on.
 */
function field(rank: number): City {
  const city = new City({ seed: 4242, test: true });
  for (let y = 2; y < 32; y++) for (let x = 2; x < 32; x++) city.world.setNature(x, y, 0);
  city.economy.coins = D(1e9);
  city.economy.setRank(rank);
  for (const m of MATERIALS) city.economy.stockpile.set(m, D(200));
  return city;
}

function ok(r: Change | Problem): Change {
  if (isProblem(r)) throw new Error(`expected a change, got "${r}"`);
  return r;
}

/** The first spot, row by row in a wide square, where a footprint of `w` by `h` tiles passes a test. */
function find(test: (x: number, y: number) => boolean): [number, number] {
  for (let y = -80; y < 80; y++) for (let x = -80; x < 80; x++) if (test(x, y)) return [x, y];
  throw new Error('no such spot');
}

describe('the shore', () => {
  it('takes a Fishing Hut or a Water Wheel only with water along a side, and anything else anywhere dry', () => {
    const city = field(3);
    const w = city.world;
    const dry = (x: number, y: number, n: number): boolean => {
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (w.terr(x + i, y + j) === WATER) return false;
      return true;
    };
    // A dry 2×2 with water beside its left side.
    const [sx, sy] = find(
      (x, y) => dry(x, y, 2) && w.terr(x - 1, y) === WATER && placeProblem(city, def(FISHING), x, y) === null,
    );
    expect(byWater(w, sx, sy, 2, 2)).toBe(true);
    // One with no water anywhere around it.
    const [ix, iy] = find((x, y) => dry(x - 2, y - 2, 6) && x > 2 && y > 2 && x < 28 && y < 28);
    expect(placeProblem(city, def(FISHING), ix, iy)).toBe('shore');
    expect(placeProblem(city, def(WATER_WHEEL), ix, iy)).toBe('shore');
    expect(place(city, FISHING, ix, iy, 0)).toBe('shore');
    expect(placeProblem(city, def(COTTAGE), ix, iy)).toBeNull();
    // Water only at a corner is not a shore.
    const [cx, cy] = find(
      (x, y) =>
        w.terr(x - 1, y - 1) === WATER &&
        [w.terr(x - 1, y), w.terr(x, y - 1), w.terr(x + 1, y), w.terr(x, y + 1), w.terr(x, y)].every(
          (t) => t !== WATER,
        ),
    );
    expect(byWater(w, cx, cy, 1, 1)).toBe(false);
    // By the water it stands, and it cannot be moved away from it.
    ok(place(city, FISHING, sx, sy, 0));
    const hut = w.occupant(sx, sy);
    expect(move(city, hut, ix, iy)).toBe('shore');
    expect(w.occupant(sx, sy)).toBe(hut);
  });
});

describe('the second chain', () => {
  it('lets a Quarry cut more among rocks, wild ones and placed ones alike', () => {
    const city = field(2);
    const eco = city.economy;
    const synergy = def(QUARRY).synergies?.[0] as NonNullable<BuildingDef['synergies']>[number];
    const count = (): number => eco.terms(def(QUARRY), 10, 10).synergies[0]?.count ?? -1;
    expect(count()).toBe(0);
    // Two rocks of the wild and one from the Decor tab, within 3 tiles of its 3×3 footprint; one further away.
    city.world.setNature(8, 10, NATURE_ROCK);
    city.world.setNature(14, 12, NATURE_ROCK);
    ok(place(city, ROCK, 11, 15, 0));
    city.world.setNature(20, 20, NATURE_ROCK);
    expect(count()).toBe(3);
    expect(eco.terms(def(QUARRY), 10, 10).synergy).toBeCloseTo(synergyBonus(synergy, 3), 12);
    // A Quarry standing there knows when a rock goes.
    ok(place(city, QUARRY, 10, 10, 0));
    const quarry = city.world.occupant(10, 10);
    ok(bulldoze(city, 8, 10));
    expect(eco.local[quarry]).toBeCloseTo(eco.localAt(def(QUARRY), 10, 10), 12);
    expect(eco.terms(def(QUARRY), 10, 10).synergies[0]?.count).toBe(2);
  });

  it('fires the Quarry’s Stone into Bricks, and a Windmill makes the fields around it grow more', () => {
    const city = field(3);
    const eco = city.economy;
    eco.stockpile.set('stone', D(100));
    ok(place(city, QUARRY, 4, 4, 0));
    ok(place(city, BRICKWORKS, 8, 4, 0));
    city.advance(10_000);
    expect(eco.stockpile.get('bricks').toNumber()).toBeGreaterThan(0);
    expect(eco.terms(def(BRICKWORKS), 8, 4).synergies[0]?.count).toBe(1);
    // The field counts a Windmill within 4 tiles; one far away does nothing for it.
    const mill = def(FARM).synergies?.find((s) => s.from === 'windmill');
    ok(place(city, FARM, 10, 20, 0));
    ok(place(city, WINDMILL, 26, 26, 0));
    expect(eco.terms(def(FARM), 10, 20).synergies[0]?.count).toBe(0);
    ok(place(city, WINDMILL, 14, 20, 0));
    expect(eco.terms(def(FARM), 10, 20).synergy).toBeCloseTo(synergyBonus(mill as NonNullable<typeof mill>, 1), 12);
    // About half as much again from one Windmill.
    expect(synergyBonus(mill as NonNullable<typeof mill>, 1)).toBeGreaterThan(0.4);
  });
});

describe('trade', () => {
  it('gives every material half its room again with each Warehouse, and the full price with a Trading Post', () => {
    const city = field(4);
    const eco = city.economy;
    const room = eco.roomFor('stone')?.toNumber() as number;
    const price = eco.salePrice('wood').toNumber();
    ok(place(city, WAREHOUSE, 4, 4, 0));
    expect(eco.roomFor('stone')?.toNumber()).toBeCloseTo(room * 1.5, 9);
    ok(place(city, WAREHOUSE, 4, 8, 0));
    expect(eco.roomFor('stone')?.toNumber()).toBeCloseTo(room * 2, 9);
    // One Trading Post doubles the price surplus sells for; a second adds nothing; without them it is as it was.
    ok(place(city, TRADING, 10, 4, 0));
    expect(eco.salePrice('wood').toNumber()).toBeCloseTo(price * 2, 9);
    ok(place(city, TRADING, 13, 4, 0));
    expect(eco.salePrice('wood').toNumber()).toBeCloseTo(price * 2, 9);
    ok(bulldoze(city, 10, 4));
    ok(bulldoze(city, 13, 4));
    expect(eco.salePrice('wood').toNumber()).toBeCloseTo(price, 9);
  });
});

describe('Borough', () => {
  it('needs a School, and its homes want Education, which a School within 6 tiles brings', () => {
    const city = field(3);
    const eco = city.economy;
    expect(rankDef(4)?.needs).toEqual([{ building: 'civic.school', count: 1 }]);
    expect(eco.nextRank()?.needs).toEqual([{ building: 'civic.school', count: 1, have: 0 }]);
    ok(place(city, COTTAGE, 10, 10, 0));
    const home = city.world.occupant(10, 10);
    // A School at Town already reaches the home, though the home wants nothing of it yet.
    ok(place(city, SCHOOL, 14, 10, 0));
    expect(eco.nextRank()?.needs[0]?.have).toBe(1);
    expect(eco.needOpen(EDUCATION)).toBe(false);
    const bit = 1 << coverBit('education');
    expect(eco.coverOf(home) & bit).toBe(bit);
    eco.setRank(4);
    expect(eco.needOpen(EDUCATION)).toBe(true);
    for (const id of ['health', 'transit']) expect(eco.needOpen(needDef(id) as NeedDef), id).toBe(true);
    // A home beyond its reach goes without.
    ok(place(city, COTTAGE, 25, 25, 0));
    expect(eco.coverOf(city.world.occupant(25, 25)) & bit).toBe(0);
  });

  it('tells which homes a School gives Education they want, so the city can show it', () => {
    const city = field(3);
    const eco = city.economy;
    const reached = () => eco.events.splice(0).filter((e) => e.kind === 'reached');
    for (const [x, y] of [
      [6, 6],
      [10, 6],
      [26, 26],
    ] as const)
      ok(place(city, COTTAGE, x, y, 0));
    const near = [city.world.occupant(6, 6), city.world.occupant(10, 6)];
    // At Town homes do not want Education yet: the School reaches them, and nothing is told.
    eco.events.length = 0;
    ok(place(city, SCHOOL, 8, 10, 0));
    expect(reached()).toEqual([]);
    ok(bulldoze(city, 8, 10));
    // At Borough they do: the two near it are told, the one far away is not.
    eco.setRank(4);
    eco.events.length = 0;
    ok(place(city, SCHOOL, 8, 10, 0));
    const school = city.world.occupant(8, 10);
    expect(reached()).toEqual([{ kind: 'reached', entity: school, homes: near, needs: 1 << coverBit('education') }]);
    // A second School over the same homes gives them nothing new; taking one away tells nothing either.
    ok(place(city, SCHOOL, 12, 10, 0));
    expect(reached()).toEqual([]);
    ok(bulldoze(city, 8, 10));
    expect(reached()).toEqual([]);
    // Moved, a School tells only the homes it reaches from its new spot and did not before; undone, the same.
    ok(bulldoze(city, 12, 10));
    ok(place(city, SCHOOL, 8, 10, 0));
    const moved = city.world.occupant(8, 10);
    ok(place(city, COTTAGE, 8, 19, 0));
    eco.events.length = 0;
    const back = ok(move(city, moved, 8, 13));
    expect(reached()).toEqual([
      {
        kind: 'reached',
        entity: city.world.occupant(8, 13),
        homes: [city.world.occupant(8, 19)],
        needs: 1 << coverBit('education'),
      },
    ]);
    // Undone, it goes back to where the homes it reaches had Education all along.
    expect(undo(city, back)).toBeNull();
    expect(city.world.occupant(8, 10)).toBeGreaterThanOrEqual(0);
    expect(reached()).toEqual([]);
  });
});
