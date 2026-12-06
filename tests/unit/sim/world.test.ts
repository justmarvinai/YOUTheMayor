import { describe, expect, it } from 'vitest';
import { buildArt } from '../../../src/art/registry';
import { REGION_TILES } from '../../../src/core/units';
import { BUILDINGS, buildingIndex } from '../../../src/data/buildings';
import { COVER_NONE, coverCode } from '../../../src/data/covers';
import { generateTiles } from '../../../src/sim/world/chunk';
import { EntityTable } from '../../../src/sim/world/entities';
import { buildStressCity } from '../../../src/sim/world/stress';
import { GRASS, mainland, natureAt, tileClass, WATER } from '../../../src/sim/world/terrain';
import { World } from '../../../src/sim/world/world';

const ROAD = coverCode('road.asphalt');

describe('building definitions', () => {
  it('name sprites that exist and agree with their footprints', () => {
    const { sprites } = buildArt();
    for (const def of BUILDINGS) {
      for (const id of def.variants) {
        const s = sprites.get(id);
        expect(s, id).toBeDefined();
        expect([s?.fw, s?.fh], id).toEqual([def.fw, def.fh]);
      }
      for (const a of def.attach ?? []) {
        expect(sprites.get(a.sprite), a.sprite).toBeDefined();
        for (const id of def.variants) expect(sprites.get(id)?.[a.point], `${id} ${a.point}`).toBeDefined();
      }
    }
  });
});

describe('chunks', () => {
  it('generate the same tiles as asking the terrain tile by tile', () => {
    const land = mainland(4242);
    for (const [cx, cy] of [
      [0, 0],
      [-3, 2],
      [7, -9],
      [40, 33],
    ] as const) {
      const tiles = generateTiles(land, cx, cy);
      for (let ty = 0; ty < 16; ty++)
        for (let tx = 0; tx < 16; tx++) {
          const cls = tileClass(land, cx * 16 + tx, cy * 16 + ty);
          expect(tiles.terr[ty * 16 + tx]).toBe(cls);
          expect(tiles.nature[ty * 16 + tx]).toBe(cls === GRASS ? natureAt(land, cx * 16 + tx, cy * 16 + ty) : 0);
        }
    }
  });
});

describe('entity table', () => {
  it('reuses the rows of removed entities and grows without losing data', () => {
    const t = new EntityTable(2);
    const ids = [0, 1, 2, 3, 4].map((i) => t.add(i, i * 10, -i, i, 5));
    expect(ids).toEqual([0, 1, 2, 3, 4]);
    expect([t.def[4], t.x[4], t.y[4]]).toEqual([4, 40, -4]);
    t.remove(2);
    expect(t.alive(2)).toBe(false);
    expect(t.count).toBe(4);
    expect(t.add(9, 0, 0, 0, 0)).toBe(2);
    expect(t.span).toBe(5);
  });
});

describe('world', () => {
  const dry = (w: World): [number, number] => {
    for (let tx = 0; tx < 40; tx++) if (w.canPlace(BUILDINGS[0] as (typeof BUILDINGS)[number], tx, 0)) return [tx, 0];
    throw new Error('no dry land near the town centre');
  };

  it('places and removes buildings, clears trees under them and refuses occupied or wet ground', () => {
    const w = new World(mainland(4242));
    const cottage = buildingIndex('home.cottage');
    const [tx, ty] = dry(w);
    const before = w.revision(0, 0);
    w.setNature(tx, ty, 1);
    const id = w.place(cottage, tx, ty, 2);
    expect(id).toBe(0);
    expect(w.occupant(tx + 1, ty + 1)).toBe(id);
    expect(w.nature(tx, ty)).toBe(0);
    expect(w.place(cottage, tx + 1, ty + 1)).toBe(-1);
    expect(w.entitiesIn(0, 0)).toEqual([id]);
    expect(w.revision(0, 0)).toBeGreaterThan(before);
    w.remove(id);
    expect(w.occupant(tx, ty)).toBe(-1);
    expect(w.entitiesIn(0, 0)).toEqual([]);
    expect(w.entities.count).toBe(0);

    // The bay south-west of the town is water.
    expect(w.terr(-19, 15)).toBe(WATER);
    expect(w.place(cottage, -19, 15)).toBe(-1);
    expect(w.setCover(-19, 15, ROAD)).toBe(false);
  });

  it('joins road pieces and tells the neighbouring region when a road reaches its border', () => {
    const w = new World(mainland(4242));
    const y = 3;
    expect(w.setCover(REGION_TILES - 1, y, ROAD)).toBe(true);
    const neighbour = w.revision(1, 0);
    expect(w.setCover(REGION_TILES, y, ROAD)).toBe(true);
    expect(w.coverMask(REGION_TILES - 1, y)).toBe(2);
    expect(w.coverMask(REGION_TILES, y)).toBe(8);
    expect(w.revision(1, 0)).toBeGreaterThan(neighbour);
    w.setCover(REGION_TILES, y, COVER_NONE);
    expect(w.coverMask(REGION_TILES - 1, y)).toBe(0);
  });

  it('works the same at negative coordinates', () => {
    const w = new World(mainland(4242));
    const def = buildingIndex('industry.workshop');
    let id = -1;
    for (let ty = -130; id < 0 && ty > -160; ty -= 3)
      for (let tx = -120; id < 0 && tx > -160; tx--) id = w.place(def, tx, ty);
    expect(id).toBeGreaterThanOrEqual(0);
    const x = w.entities.x[id] as number;
    const y = w.entities.y[id] as number;
    expect(w.occupant(x + 2, y + 1)).toBe(id);
    expect(w.occupant(x + 3, y + 1)).toBe(-1);
    expect(w.entitiesIn(Math.floor(x / REGION_TILES), Math.floor(y / REGION_TILES))).toEqual([id]);
  });

  it('builds a stress city of the requested size, the same every time', () => {
    const a = new World(mainland(4242));
    const b = new World(mainland(4242));
    expect(buildStressCity(a, 1500)).toBe(1500);
    expect(buildStressCity(b, 1500)).toBe(1500);
    expect(a.entities.count).toBe(1500);
    expect(Array.from(a.entities.x.subarray(0, 1500))).toEqual(Array.from(b.entities.x.subarray(0, 1500)));
    expect(Array.from(a.entities.def.subarray(0, 1500))).toEqual(Array.from(b.entities.def.subarray(0, 1500)));
    // Every footprint tile points back at its building, so nothing overlaps.
    for (let id = 0; id < 1500; id++) {
      const def = BUILDINGS[a.entities.def[id] as number] as (typeof BUILDINGS)[number];
      const x = a.entities.x[id] as number;
      const y = a.entities.y[id] as number;
      expect(a.occupant(x + def.fw - 1, y + def.fh - 1)).toBe(id);
      expect(a.cover(x, y)).toBe(COVER_NONE);
    }
    expect(a.occupant(5, 1)).toBeGreaterThanOrEqual(0);
  });
});
