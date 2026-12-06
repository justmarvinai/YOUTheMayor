// The stored sample save of format version 1: a small town written by the game as it was when version 1 was
// current. Every later build must still load it, through whatever migrations come; when version 2 arrives, its
// migration is tested here against this file, and a sample of version 2 joins it. Saves never break.
//
// The file was written by this test: WRITE_SAVE_FIXTURE=1 npx vitest run tests/unit/save/fixture.test.ts
// Never write it again once a later version exists.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { gunzip, packInPlace } from '../../../src/save/compress';
import { decodeDoc } from '../../../src/save/format';
import { packCareer, unpackCareer } from '../../../src/save/slots';
import { buy, lay, lStroke, place } from '../../../src/sim/actions';
import { currentCity, newCareer } from '../../../src/sim/career';
import { foundCity } from '../../../src/sim/city';

const FILE = 'tests/fixtures/saves/v1-town.mayor';
const SAVED = Date.UTC(2026, 11, 6, 12, 0, 0);

if (process.env.WRITE_SAVE_FIXTURE) {
  const ok = (r: unknown): void => {
    if (typeof r === 'string') throw new Error(r);
  };
  const city = foundCity({ seed: 4242, id: 'v1-city', created: Date.UTC(2026, 11, 6, 11, 0, 0) });
  ok(place(city, buildingIndex('home.cottage'), 3, 3, 2));
  ok(place(city, buildingIndex('home.townhouse'), 6, 3, 1));
  ok(place(city, buildingIndex('industry.farm-field'), -10, 4, 5));
  ok(lay(city, coverCode('road.asphalt'), lStroke(-4, 6, 12, 6)));
  ok(lay(city, coverCode('path.gravel'), lStroke(4, 7, 4, 12)));
  ok(buy(city, 2, 0));
  ok(place(city, buildingIndex('power.wind-turbine'), 26, 2, 0));
  city.playMs = 3_600_000;
  city.day = 0.75;
  city.view = { x: 64, y: 32, zoom: 2 };
  const bytes = await packCareer(newCareer(city, { id: 'v1-career', created: city.created }), packInPlace, SAVED);
  mkdirSync(dirname(FILE), { recursive: true });
  writeFileSync(FILE, bytes);
}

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
    expect(at(-8, 5)).toEqual([`${buildingIndex('industry.farm-field')}`, 5]);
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
});
