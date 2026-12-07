import { describe, expect, it } from 'vitest';
import { mulberry32, Stream } from '../../../src/core/rng';
import { BUILDINGS, buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { ECONOMY } from '../../../src/data/economy';
import { LAND } from '../../../src/data/land';
import { en } from '../../../src/data/strings/en';
import { City, cityName, foundCity } from '../../../src/sim/city';
import { Land, plotOf, plotStart } from '../../../src/sim/land';
import { EntityTable } from '../../../src/sim/world/entities';
import { mainland, NATURE_ROCK, WATER } from '../../../src/sim/world/terrain';
import { World } from '../../../src/sim/world/world';

describe('random streams', () => {
  it('draw the same numbers as mulberry32, and carry on from a saved state', () => {
    const a = mulberry32(77);
    const s = new Stream(77);
    for (let i = 0; i < 50; i++) expect(s.next()).toBe(a());
    const copy = new Stream(0);
    copy.state = s.state;
    expect([copy.next(), copy.next()]).toEqual([a(), a()]);
    expect(new Stream(5).below(1)).toBe(0);
  });
});

describe('land', () => {
  it('cuts the world into plots of 16 tiles, with plot (0, 0) centred on tile (0, 0)', () => {
    expect([plotOf(-9), plotOf(-8), plotOf(0), plotOf(7), plotOf(8), plotOf(23), plotOf(24)]).toEqual([
      -1, 0, 0, 0, 1, 1, 2,
    ]);
    expect([plotStart(0), plotStart(1), plotStart(-1)]).toEqual([-8, 8, -24]);
    expect(LAND.plotTiles).toBe(16);
  });

  it('sells a plot that shares a side with owned land, and nothing else', () => {
    const land = new Land();
    land.grant(0, 0);
    expect(land.forSale(1, 0)).toBe(true);
    expect(land.forSale(1, 1)).toBe(false);
    expect(land.forSale(0, 0)).toBe(false);
    expect(land.buy(1, 1)).toBe(false);
    expect(land.buy(1, 0)).toBe(true);
    expect(land.buy(1, 0)).toBe(false);
    expect([land.count, land.bought, land.forSale(1, 1)]).toEqual([2, 1, true]);
    expect(land.owns(23, 7)).toBe(true);
    expect(land.owns(24, 7)).toBe(false);
    expect(land.ownsArea(6, 0, 4, 4)).toBe(true);
    expect(land.ownsArea(22, 6, 4, 2)).toBe(false);
    land.release(1, 0);
    expect([land.count, land.bought, land.owns(10, 0)]).toEqual([1, 0, false]);
    expect([...land.plots()]).toEqual([[0, 0]]);
  });

  it('owns everything in a test city', () => {
    const land = new Land(true);
    expect([land.owns(1e6, -1e6), land.ownsArea(-50, -50, 100, 100), land.forSale(9, 9)]).toEqual([true, true, false]);
  });
});

describe('a new city', () => {
  const city = foundCity({ seed: 4242 });

  it('owns 48 by 48 tiles around the town centre, with the Town Hall in the middle', () => {
    expect(city.land.count).toBe(9);
    expect([city.land.owns(-24, -24), city.land.owns(23, 23), city.land.owns(-25, 0), city.land.owns(0, 24)]).toEqual([
      true,
      true,
      false,
      false,
    ]);
    const hall = city.world.occupant(0, -1);
    expect(hall).toBeGreaterThanOrEqual(0);
    expect(city.world.entities.def[hall]).toBe(buildingIndex('civic.town-hall'));
    expect([city.world.entities.x[hall], city.world.entities.y[hall]]).toEqual([-2, -2]);
    // It stands from the start: no pop-in.
    expect(city.world.entities.born[hall]).toBe(Number.NEGATIVE_INFINITY);
    expect(city.test).toBe(false);
  });

  it('gets a name from its seed', () => {
    expect(city.name).toBe(cityName(4242));
    expect(city.name).toMatch(/^[A-Z][a-z]+$/);
    const names = new Set(Array.from({ length: 40 }, (_, i) => cityName(i)));
    expect(names.size).toBeGreaterThan(25);
  });

  it('carries the same streams for the same seed', () => {
    expect(foundCity({ seed: 9 }).random.variants.next()).toBe(foundCity({ seed: 9 }).random.variants.next());
    expect(foundCity({ seed: 9 }).random.variants.next()).not.toBe(foundCity({ seed: 10 }).random.variants.next());
  });

  it('is a test city only when asked to be', () => {
    const t = new City({ seed: 1, test: true });
    expect([t.test, t.world.entities.count]).toEqual([true, 0]);
  });
});

describe('coming back to a city', () => {
  const HOUR = 3_600_000;
  const T0 = Date.UTC(2026, 11, 6, 12, 0, 0);
  /** A city that earns: three cottages, a second of play. */
  const earning = (): City => {
    const city = foundCity({ seed: 4242 });
    for (let i = 0; i < 3; i++)
      expect(city.world.place(buildingIndex('home.cottage'), 3 + 2 * i, 3)).toBeGreaterThan(0);
    city.advance(1000);
    expect(city.economy.income().gt(0)).toBe(true);
    return city;
  };

  it('counts no time away the first time it is played, nor between frames', () => {
    const city = earning();
    expect(city.resume(T0)).toBeNull();
    expect(city.lastPlayed).toBe(T0);
    expect(city.resume(T0 + 16)).toBeNull();
    expect(city.resume(T0 + 16 + 999)).toBeNull();
    expect(city.lastPlayed).toBe(T0 + 1015);
  });

  it('pays nothing for two hours away, then the idle share of its income, for at most seven days', () => {
    const city = earning();
    const perHour = city.economy.income().toNumber() * 3600 * ECONOMY.idle.rate;
    city.resume(T0);
    const coins = city.economy.coins;
    const short = city.resume(T0 + 90 * 60_000);
    expect(short).toMatchObject({ awayMs: 90 * 60_000, countedMs: 0 });
    expect([short?.coins.toNumber(), city.economy.coins.eq(coins)]).toEqual([0, true]);
    const back = T0 + 90 * 60_000 + 5 * HOUR;
    const long = city.resume(back);
    expect(long).toMatchObject({ awayMs: 5 * HOUR, countedMs: 3 * HOUR });
    expect(long?.coins.toNumber()).toBeCloseTo(3 * perHour, 6);
    expect(city.economy.coins.minus(coins).toNumber()).toBeCloseTo(3 * perHour, 6);
    expect(city.resume(back + 30 * 24 * HOUR)?.countedMs).toBe(7 * 24 * HOUR);
  });

  it('counts a clock that was set back as no time away', () => {
    const city = earning();
    city.resume(T0);
    expect(city.resume(T0 - 5 * HOUR)).toBeNull();
    expect(city.lastPlayed).toBe(T0 - 5 * HOUR);
  });
});

describe('edits to the ground', () => {
  it('are noted per chunk, and a world rebuilt from the noted chunks has the same ground', () => {
    const a = new World(mainland(4242));
    expect(a.editedCount).toBe(0);
    for (let x = -3; x < 20; x++) a.setCover(x, 5, coverCode('road.asphalt'));
    a.setNature(2, 30, NATURE_ROCK);
    // Find a tree and build on it: the tree goes, and that is an edit too.
    let tree: [number, number] | undefined;
    for (let y = 40; y < 200 && !tree; y++)
      for (let x = 40; x < 60 && !tree; x++) if (a.nature(x, y) > 0) tree = [x, y];
    if (!tree) throw new Error('no tree found');
    expect(a.place(buildingIndex('home.cottage'), tree[0], tree[1])).toBeGreaterThanOrEqual(0);
    const edited = [...a.editedChunks()];
    expect(edited.length).toBe(a.editedCount);
    expect(edited.length).toBeGreaterThanOrEqual(4);

    const b = new World(mainland(4242));
    for (const c of edited) b.restoreChunk(c.cx, c.cy, c.cover, c.nature);
    for (let y = -10; y < 210; y++)
      for (let x = -10; x < 70; x++) {
        expect(b.cover(x, y)).toBe(a.cover(x, y));
        expect(b.nature(x, y)).toBe(a.nature(x, y));
      }
    // Building on bare grass changes nothing that needs saving.
    const c = new World(mainland(4242));
    c.place(buildingIndex('home.cottage'), 0, 0);
    expect(c.editedCount).toBe(0);
  });

  it('restoring a saved building ignores the ground but never stacks buildings', () => {
    const w = new World(mainland(4242));
    let water: [number, number] | undefined;
    for (let y = 0; y < 200 && !water; y++)
      for (let x = -60; x < 60 && !water; x++)
        if (
          w.terr(x, y) === WATER &&
          w.terr(x + 1, y) === WATER &&
          w.terr(x, y + 1) === WATER &&
          w.terr(x + 1, y + 1) === WATER
        )
          water = [x, y];
    if (!water) throw new Error('no water found');
    const cottage = buildingIndex('home.cottage');
    expect(w.place(cottage, water[0], water[1])).toBe(-1);
    const id = w.restore(cottage, water[0], water[1], 3, 0);
    expect(id).toBeGreaterThanOrEqual(0);
    expect([w.entities.variant[id], w.entities.born[id]]).toEqual([3, Number.NEGATIVE_INFINITY]);
    expect(w.restore(cottage, water[0] + 1, water[1], 0, 0)).toBe(-1);
  });
});

describe('entity table', () => {
  it('keeps the condition of every entity, also when it grows', () => {
    const t = new EntityTable(1);
    t.add(0, 0, 0, 0, 0, 3);
    for (let i = 0; i < 10; i++) t.add(0, i, i, 0, 0);
    expect([t.cond[0], t.cond[5]]).toEqual([3, 0]);
  });
});

describe('content', () => {
  it('names every building in the string table', () => {
    for (const def of BUILDINGS) expect(en, def.id).toHaveProperty([`building.${def.id}`]);
  });
});
