import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { BUILDINGS, buildingIndex } from '../../../src/data/buildings';
import { COVER_NONE, coverCode } from '../../../src/data/covers';
import {
  bulldoze,
  bulldozeArea,
  buy,
  type Change,
  History,
  isProblem,
  lay,
  lStroke,
  move,
  type Problem,
  pickVariant,
  place,
  undo,
} from '../../../src/sim/actions';
import { type City, foundCity } from '../../../src/sim/city';
import { NATURE_NONE, WATER } from '../../../src/sim/world/terrain';

const ROAD = coverCode('road.asphalt');
const PATH = coverCode('path.gravel');
const COTTAGE = buildingIndex('home.cottage');
const HALL = buildingIndex('civic.town-hall');

/** A city at Village with coins to spare, for the rules that are not about coins. */
function rich(seed = 4242): City {
  const city = foundCity({ seed });
  city.economy.setRank(2);
  city.economy.coins = D(1e9);
  return city;
}

function ok(r: Change | Problem): Change {
  if (isProblem(r)) throw new Error(`expected a change, got "${r}"`);
  return r;
}

/** Everything that can be seen of a city's ground and buildings in a square, to compare before and after. */
function snapshot(city: City, x0 = -24, y0 = -24, n = 48): string {
  const w = city.world;
  const rows: string[] = [];
  for (let y = y0; y < y0 + n; y++) {
    let row = '';
    for (let x = x0; x < x0 + n; x++) {
      const id = w.occupant(x, y);
      const e = w.entities;
      row += id >= 0 ? `B${e.def[id]}.${e.x[id]}.${e.y[id]}.${e.variant[id]}.${e.cond[id]}` : '';
      row += `|${w.cover(x, y)}${w.nature(x, y)},`;
    }
    rows.push(row);
  }
  return `${rows.join('\n')}\nplots ${[...city.land.plots()].sort().join(' ')}`;
}

/** The first tile in the starting land, searching row by row, that matches. */
function find(test: (x: number, y: number) => boolean): [number, number] {
  for (let y = -24; y < 24; y++) for (let x = -24; x < 24; x++) if (test(x, y)) return [x, y];
  throw new Error('nothing found');
}

describe('strokes', () => {
  it('run along the longer side first, then turn, with every tile once', () => {
    expect(lStroke(0, 0, 3, 1)).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [3, 1],
    ]);
    expect(lStroke(0, 0, -1, -2)).toEqual([
      [0, 0],
      [0, -1],
      [0, -2],
      [-1, -2],
    ]);
    expect(lStroke(5, 5, 5, 5)).toEqual([[5, 5]]);
  });
});

describe('placing', () => {
  it('needs owned, dry, free ground, and clears trees, which undo brings back', () => {
    const city = rich();
    expect(place(city, COTTAGE, 30, 0, 0)).toBe('land');
    expect(place(city, COTTAGE, 23, 0, 0)).toBe('land');
    const water = find((x, y) => city.world.terr(x, y) === WATER);
    expect(place(city, COTTAGE, water[0], water[1], 0)).toBe('water');
    expect(place(city, COTTAGE, -1, -1, 0)).toBe('blocked');

    const tree = find(
      (x, y) =>
        city.world.nature(x, y) !== NATURE_NONE &&
        [0, 1].every((j) => [0, 1].every((i) => city.world.terr(x + i, y + j) !== WATER)),
    );
    const before = snapshot(city);
    const ch = ok(place(city, COTTAGE, tree[0], tree[1], 2));
    expect(ch.tiles.length).toBeGreaterThanOrEqual(1);
    expect(city.world.nature(tree[0], tree[1])).toBe(NATURE_NONE);
    const id = city.world.occupant(tree[0] + 1, tree[1] + 1);
    expect(city.world.entities.variant[id]).toBe(2);
    expect(undo(city, ch)).toBeNull();
    expect(snapshot(city)).toBe(before);
  });

  it('picks looks from the city stream, the same for the same seed', () => {
    const a = foundCity({ seed: 7 });
    const b = foundCity({ seed: 7 });
    const def = BUILDINGS[COTTAGE];
    if (!def) throw new Error('no cottage');
    const looks = Array.from({ length: 20 }, () => pickVariant(a, def));
    expect(Array.from({ length: 20 }, () => pickVariant(b, def))).toEqual(looks);
    expect(new Set(looks).size).toBeGreaterThan(2);
    expect(looks.every((v) => v >= 0 && v < def.variants.length)).toBe(true);
  });
});

describe('roads and paths', () => {
  it('are laid where they can go, replace each other, and undo puts the ground back', () => {
    const city = rich();
    const before = snapshot(city);
    // A stroke across the Town Hall and out of the starting land: those tiles are left out.
    const ch = ok(lay(city, ROAD, lStroke(-6, -1, 30, -1)));
    expect(city.world.cover(-6, -1)).toBe(ROAD);
    expect(city.world.cover(0, -1)).toBe(COVER_NONE);
    expect(city.world.cover(23, -1)).toBe(ROAD);
    expect(city.world.cover(24, -1)).toBe(COVER_NONE);
    expect(lay(city, ROAD, [[30, 30]])).toBe('land');
    expect(lay(city, ROAD, [[-6, -1]])).toBe('nothing');
    const swap = ok(lay(city, PATH, [[-6, -1]]));
    expect(city.world.cover(-6, -1)).toBe(PATH);
    expect(undo(city, swap)).toBeNull();
    expect(city.world.cover(-6, -1)).toBe(ROAD);
    expect(undo(city, ch)).toBeNull();
    expect(snapshot(city)).toBe(before);
  });
});

describe('the bulldozer', () => {
  it('takes the top thing on a tile, never the Town Hall', () => {
    const city = rich();
    expect(bulldoze(city, 0, 0)).toBe('permanent');
    const spot = find(
      (x, y) =>
        city.world.nature(x, y) === NATURE_NONE &&
        city.world.occupant(x, y) < 0 &&
        city.world.terr(x, y) !== WATER &&
        city.world.terr(x + 1, y + 1) !== WATER &&
        city.world.terr(x + 1, y) !== WATER &&
        city.world.terr(x, y + 1) !== WATER &&
        city.world.nature(x + 1, y) === NATURE_NONE &&
        city.world.nature(x, y + 1) === NATURE_NONE &&
        city.world.nature(x + 1, y + 1) === NATURE_NONE,
    );
    const before = snapshot(city);
    ok(place(city, COTTAGE, spot[0], spot[1], 3));
    const id = city.world.occupant(spot[0], spot[1]);
    city.world.entities.cond[id] = 2;
    const gone = ok(bulldoze(city, spot[0] + 1, spot[1] + 1));
    expect(city.world.occupant(spot[0], spot[1])).toBe(-1);
    expect(gone.removed).toEqual([{ def: COTTAGE, x: spot[0], y: spot[1], variant: 3, cond: 2 }]);
    expect(undo(city, gone)).toBeNull();
    const back = city.world.occupant(spot[0], spot[1]);
    expect([city.world.entities.variant[back], city.world.entities.cond[back]]).toEqual([3, 2]);

    const tree = find((x, y) => city.world.nature(x, y) !== NATURE_NONE);
    const felled = ok(bulldoze(city, tree[0], tree[1]));
    expect(city.world.nature(tree[0], tree[1])).toBe(NATURE_NONE);
    expect(undo(city, felled)).toBeNull();
    expect(bulldoze(city, 40, 40)).toBe('land');
    city.world.remove(back);
    expect(snapshot(city)).toBe(before);
  });

  it('clears a street in a rectangle but leaves the trees, unless only trees are inside', () => {
    const city = rich();
    // Make sure every chunk of the starting land exists, as it would once the player has looked at it.
    for (let y = -24; y < 24; y++) for (let x = -24; x < 24; x++) city.world.terr(x, y);
    const before = snapshot(city);
    const road = ok(lay(city, ROAD, lStroke(-20, 10, 20, 10)));
    const area = (x0: number, y0: number, x1: number, y1: number) => {
      let trees = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (city.world.nature(x, y)) trees++;
      return trees;
    };
    const trees = area(-20, 8, 20, 12);
    expect(trees).toBeGreaterThan(0);
    const street = ok(bulldozeArea(city, 20, 12, -20, 8));
    expect(city.world.cover(0, 10)).toBe(COVER_NONE);
    expect(area(-20, 8, 20, 12)).toBe(trees);
    const wood = ok(bulldozeArea(city, -20, 8, 20, 12));
    expect(area(-20, 8, 20, 12)).toBe(0);
    expect(wood.tiles.length).toBe(trees);
    // The Town Hall is never taken, and nothing around it either while it stands in the rectangle.
    expect(bulldozeArea(city, -2, -2, 1, 0)).toBe('permanent');
    expect(city.world.occupant(0, 0)).toBeGreaterThanOrEqual(0);
    expect(undo(city, wood)).toBeNull();
    expect(undo(city, street)).toBeNull();
    expect(city.world.cover(0, 10)).toBe(ROAD);
    expect(undo(city, road)).toBeNull();
    expect(snapshot(city)).toBe(before);
  });
});

describe('moving', () => {
  it('moves a building, also onto its own old tiles, and undo moves it back', () => {
    const city = rich();
    const hall = city.world.occupant(0, 0);
    expect(move(city, hall, 30, 0)).toBe('land');
    const before = snapshot(city);
    const ch = ok(move(city, hall, -1, -2));
    const moved = city.world.occupant(2, -2);
    expect(city.world.entities.def[moved]).toBe(HALL);
    expect(city.world.occupant(-2, -2)).toBe(-1);
    expect(move(city, moved, -1, -2)).toBe('nothing');
    expect(undo(city, ch)).toBeNull();
    expect(snapshot(city)).toBe(before);
  });

  it('refuses a spot that is taken', () => {
    const city = rich();
    const hall = city.world.occupant(0, 0);
    ok(lay(city, PATH, [[5, -2]]));
    expect(move(city, hall, 2, -2)).toBe('blocked');
    expect(city.world.occupant(0, 0)).toBe(hall);
  });
});

describe('land', () => {
  it('can be bought next to owned land, and undo gives it back', () => {
    const city = rich();
    expect(buy(city, 0, 0)).toBe('nothing');
    expect(buy(city, 3, 0)).toBe('not-for-sale');
    const ch = ok(buy(city, 2, 0));
    expect(city.land.owns(30, 0)).toBe(true);
    expect(place(city, COTTAGE, 30, 0, 0)).not.toBe('land');
    expect(undo(city, place(city, COTTAGE, 26, 0, 0) as Change)).toBeNull();
    expect(undo(city, ch)).toBeNull();
    expect(city.land.owns(30, 0)).toBe(false);
  });
});

describe('the history', () => {
  it('undoes newest first and keeps only the last hundred actions', () => {
    const city = rich();
    const history = new History();
    const before = snapshot(city);
    for (let i = 0; i < 3; i++) history.push(ok(lay(city, PATH, [[-10 + i, 12]])));
    expect(history.size).toBe(3);
    while (history.undo(city) === null);
    expect(snapshot(city)).toBe(before);
    for (let i = 0; i < 120; i++) history.push(ok(lay(city, i % 2 ? ROAD : PATH, [[5, 5]])));
    expect(history.size).toBe(100);
  });

  it('refuses to undo when the world no longer matches', () => {
    const city = rich();
    const ch = ok(place(city, COTTAGE, 4, 4, 0));
    city.world.remove(city.world.occupant(4, 4));
    ok(lay(city, PATH, [[4, 4]]));
    expect(undo(city, ch)).toBe('stale');
    expect(city.world.cover(4, 4)).toBe(PATH);
  });
});
