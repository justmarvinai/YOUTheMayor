// The stored sample save of format version 1: a small town written by the game as it was when version 1 was
// current (milestone M3). Every later build must still load it, through whatever migrations come. Saves never
// break. It was written by the test of its time; this game writes version 2, so it can never be written again.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hash2 } from '../../../src/core/rng';
import { buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { gunzip, packInPlace } from '../../../src/save/compress';
import { decodeDoc } from '../../../src/save/format';
import { v1to2 } from '../../../src/save/migrate';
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
    expect([eco.coins.toString(), eco.earned.toString(), eco.food.toString(), eco.rank, eco.upgrades.size]).toEqual([
      '60',
      '0',
      '0',
      1,
      0,
    ]);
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
