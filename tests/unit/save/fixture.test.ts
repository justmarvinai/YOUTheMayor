// The stored sample saves, one per old version of the format: small towns written by the game as it was while
// that version was current. Every later build must still load them, through whatever migrations come. Saves never
// break. Each was written once by a test of its time; this game writes a later version, so none can be written
// again.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hash2 } from '../../../src/core/rng';
import { buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { MATERIALS } from '../../../src/data/materials';
import { gunzip, packInPlace } from '../../../src/save/compress';
import { decodeDoc } from '../../../src/save/format';
import { v1to2, v2to3, v3to4 } from '../../../src/save/migrate';
import { unpackCareer } from '../../../src/save/slots';
import { currentCity } from '../../../src/sim/career';

const FILE = 'tests/fixtures/saves/v1-town.mayor';
const SAVED = Date.UTC(2026, 11, 6, 12, 0, 0);

describe('the version 1 sample save', () => {
  it('is there, and is a version 1 save', async () => {
    expect(existsSync(FILE)).toBe(true);
    const doc = decodeDoc(await gunzip(new Uint8Array(readFileSync(FILE))));
    expect(doc.version).toBe(1);
  });

  it('loads as the town it was', async () => {
    const { career, saved, lost } = await unpackCareer(new Uint8Array(readFileSync(FILE)), packInPlace);
    expect([career.id, career.cities.length, saved, lost]).toEqual(['v1-career', 1, SAVED, 0]);
    const city = currentCity(career);
    expect([city.id, city.seed, city.name, city.theme, city.playMs, city.day]).toEqual([
      'v1-city',
      4242,
      'Fernfield',
      'classic',
      3_600_000,
      0.75,
    ]);
    expect(city.view).toEqual({ x: 64, y: 32, zoom: 2 });
    // Version 3 counts time away from when a city was last played: for an older save, when it was written.
    expect(city.lastPlayed).toBe(SAVED);
    const w = city.world;
    const at = (tx: number, ty: number): [string, number] => {
      const id = w.occupant(tx, ty);
      return id < 0 ? ['', -1] : [`${w.entities.def[id]}`, w.entities.variant[id] as number];
    };
    expect(w.entities.count).toBe(5);
    expect(at(-1, -1)).toEqual([`${buildingIndex('civic.town-hall')}`, 0]);
    expect(at(3, 3)).toEqual([`${buildingIndex('home.cottage')}`, 2]);
    expect(at(7, 4)).toEqual([`${buildingIndex('home.townhouse')}`, 1]);
    // Version 1 counted a crop's growth stages as looks: look 5 was the pumpkins at their second stage.
    expect(at(-8, 5)).toEqual([`${buildingIndex('industry.farm-field')}`, 1]);
    expect(at(27, 3)).toEqual([`${buildingIndex('power.wind-turbine')}`, 0]);
    const road = coverCode('road.asphalt');
    const path = coverCode('path.gravel');
    expect([-5, -4, 0, 12, 13].map((x) => w.cover(x, 6))).toEqual([0, road, road, road, 0]);
    expect([6, 7, 12, 13].map((y) => w.cover(4, y))).toEqual([road, path, path, 0]);
    expect([city.land.count, city.land.bought, city.land.ownsPlot(2, 0), city.land.ownsPlot(3, 0)]).toEqual([
      10,
      1,
      true,
      false,
    ]);
  });

  it('gets the economy of a new city, and its field a planting time of its own within one growth cycle', async () => {
    const { career } = await unpackCareer(new Uint8Array(readFileSync(FILE)), packInPlace);
    const city = currentCity(career);
    const eco = city.economy;
    expect([
      eco.coins.toString(),
      eco.earned.toString(),
      eco.stockpile.get('food').toString(),
      eco.rank,
      eco.upgrades.size,
    ]).toEqual(['60', '0', '0', 1, 0]);
    // A cottage and a townhouse: 4 and 12 citizens.
    expect(eco.population).toBe(16);
    expect(city.random.bubbles.state).toBe((hash2(4242, 2, 9) * 4294967296) | 0);
    expect(city.world.now).toBe(city.playMs);
    const field = city.world.occupant(-8, 5);
    const planted = city.world.entities.planted[field] as number;
    expect(planted).toBeLessThanOrEqual(city.world.now);
    expect(planted).toBeGreaterThan(city.world.now - 4 * 15_000);
    expect(eco.income().gt(0)).toBe(true);
  });

  it('migrates to version 2 without touching the document it was given', async () => {
    const doc = decodeDoc(await gunzip(new Uint8Array(readFileSync(FILE))));
    const before = structuredClone(doc);
    const next = v1to2(doc);
    expect(next.version).toBe(2);
    expect(doc).toEqual(before);
    const city = (next.data as { cities: Record<string, unknown>[] }).cities[0] as Record<string, unknown>;
    expect(city.economy).toEqual({ coins: '60', earned: '0', food: '0', rank: 1, upgrades: [] });
    const b = city.buildings as { planted: number; count: number };
    expect(next.blocks[b.planted]?.length).toBe(b.count * 8);
  });
});

// Version 2 (milestone M4): written by a test of its time with WRITE_SAVE_FIXTURE=1, as the town below.
const FILE_2 = 'tests/fixtures/saves/v2-town.mayor';
const SAVED_2 = Date.UTC(2026, 11, 7, 9, 30, 0);

describe('the version 2 sample save', () => {
  it('is there, and is a version 2 save', async () => {
    expect(existsSync(FILE_2)).toBe(true);
    const doc = decodeDoc(await gunzip(new Uint8Array(readFileSync(FILE_2))));
    expect(doc.version).toBe(2);
  });

  it('loads as the town it was, with its economy, and was last played when it was saved', async () => {
    const { career, saved, lost } = await unpackCareer(new Uint8Array(readFileSync(FILE_2)), packInPlace);
    expect([career.id, career.cities.length, saved, lost]).toEqual(['v2-career', 1, SAVED_2, 0]);
    const city = currentCity(career);
    expect([city.id, city.seed, city.name, city.playMs, city.world.now, city.day]).toEqual([
      'v2-city',
      4242,
      'Fernfield',
      7_200_000,
      7_200_000,
      0.4,
    ]);
    expect(city.view).toEqual({ x: 48, y: 40, zoom: 3 });
    expect(city.lastPlayed).toBe(SAVED_2);
    const w = city.world;
    const at = (tx: number, ty: number): [number, number] => {
      const id = w.occupant(tx, ty);
      return id < 0 ? [-1, -1] : [w.entities.def[id] as number, w.entities.variant[id] as number];
    };
    expect(w.entities.count).toBe(5);
    expect(at(-1, -1)).toEqual([buildingIndex('civic.town-hall'), 0]);
    expect(at(3, 3)).toEqual([buildingIndex('home.cottage'), 1]);
    expect(at(5, 3)).toEqual([buildingIndex('home.cottage'), 0]);
    expect(at(8, 3)).toEqual([buildingIndex('shop.market-stall'), 0]);
    expect(at(-10, 4)).toEqual([buildingIndex('industry.farm-field'), 2]);
    // The field keeps its planting time, on the clock of time played.
    expect(w.entities.planted[w.occupant(-10, 4)]).toBe(7_190_000);
    const road = coverCode('road.asphalt');
    const path = coverCode('path.gravel');
    expect([-5, -4, 12, 13].map((x) => w.cover(x, 6))).toEqual([0, road, road, 0]);
    expect([7, 10, 11].map((y) => w.cover(4, y))).toEqual([path, path, 0]);
    expect([city.land.count, city.land.bought, city.land.ownsPlot(2, 0)]).toEqual([10, 1, true]);
    const eco = city.economy;
    expect([eco.coins.toString(), eco.earned.toString(), eco.stockpile.get('food').toString(), eco.rank]).toEqual([
      '12345.5',
      '20000',
      '42.25',
      2,
    ]);
    expect([...eco.upgrades]).toEqual(['home.cottage.1']);
    expect(eco.population).toBe(8);
    expect(eco.income().gt(0)).toBe(true);
  });

  it('migrates to version 3 without touching the document it was given', async () => {
    const doc = decodeDoc(await gunzip(new Uint8Array(readFileSync(FILE_2))));
    const before = structuredClone(doc);
    const next = v2to3(doc);
    expect(next.version).toBe(3);
    expect(doc).toEqual(before);
    const city = (next.data as { cities: Record<string, unknown>[] }).cities[0] as Record<string, unknown>;
    expect(city.lastPlayed).toBe(SAVED_2);
    expect(next.blocks).toEqual(doc.blocks);
  });
});

const FILE_3 = 'tests/fixtures/saves/v3-town.mayor';
const SAVED_3 = Date.UTC(2026, 11, 7, 12, 0, 0);

describe('the version 3 sample save', () => {
  it('is there, and is a version 3 save', async () => {
    expect(existsSync(FILE_3)).toBe(true);
    const doc = decodeDoc(await gunzip(new Uint8Array(readFileSync(FILE_3))));
    expect(doc.version).toBe(3);
  });

  it('loads as the town it was, its Food now in the stockpile', async () => {
    const { career, saved, lost } = await unpackCareer(new Uint8Array(readFileSync(FILE_3)), packInPlace);
    expect([career.id, career.cities.length, saved, lost]).toEqual(['v3-career', 1, SAVED_3, 0]);
    const city = currentCity(career);
    expect([city.id, city.seed, city.name, city.playMs, city.day, city.lastPlayed]).toEqual([
      'v3-city',
      4343,
      'Juniperdale',
      7_200_000,
      0.45,
      SAVED_3,
    ]);
    expect(city.view).toEqual({ x: 52, y: 36, zoom: 3 });
    const w = city.world;
    const def = (tx: number, ty: number): number => w.entities.def[w.occupant(tx, ty)] ?? -1;
    expect(w.entities.count).toBe(6);
    expect([def(3, 3), def(5, 3), def(8, 3), def(11, 3), def(-10, 4)]).toEqual([
      buildingIndex('home.cottage'),
      buildingIndex('home.cottage'),
      buildingIndex('shop.market-stall'),
      buildingIndex('shop.bakery'),
      buildingIndex('industry.farm-field'),
    ]);
    // The field was sown when the clock of time played stood at 0, and keeps that time.
    expect(w.entities.planted[w.occupant(-10, 4)]).toBe(0);
    expect([-5, 13, 14].map((x) => w.cover(x, 6))).toEqual([coverCode('road.asphalt'), coverCode('road.asphalt'), 0]);
    expect([city.land.bought, city.land.ownsPlot(2, 0)]).toEqual([1, true]);
    const eco = city.economy;
    // Coins are stored as the decimal's own string, which need not be the shortest one.
    expect(eco.coins.toNumber()).toBeCloseTo(98765.25, 6);
    expect([eco.earned.toString(), eco.rank, [...eco.upgrades]]).toEqual(['150000', 2, ['home.cottage.1']]);
    // The Food it had is the stockpile's first material; it holds nothing else.
    expect(eco.stockpile.get('food').toString()).toBe('321.5');
    expect(MATERIALS.filter((m) => m !== 'food').every((m) => eco.stockpile.get(m).eq(0))).toBe(true);
    expect(eco.income().gt(0)).toBe(true);
  });

  it('migrates to version 4 without touching the document it was given', async () => {
    const doc = decodeDoc(await gunzip(new Uint8Array(readFileSync(FILE_3))));
    const before = structuredClone(doc);
    const next = v3to4(doc);
    expect(next.version).toBe(4);
    expect(doc).toEqual(before);
    const eco = ((next.data as { cities: Record<string, unknown>[] }).cities[0] as Record<string, unknown>)
      .economy as Record<string, unknown>;
    expect(eco.materials).toEqual({ food: '321.5' });
    expect('food' in eco).toBe(false);
    expect(next.blocks).toEqual(doc.blocks);
  });
});
