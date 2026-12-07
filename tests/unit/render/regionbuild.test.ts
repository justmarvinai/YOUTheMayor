import { describe, expect, it } from 'vitest';
import { atlasRect, buildAtlas } from '../../../src/art/atlas';
import { buildArt } from '../../../src/art/registry';
import { REGION_TILES, TS } from '../../../src/core/units';
import { BUILDINGS, buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { FLAG_DETAIL, FLAG_GROW, FLAG_POP, INSTANCE_BYTES, InstanceList } from '../../../src/render/instances';
import { DUST, EMITTER, PLUME, PUFF } from '../../../src/render/particles';
import { buildRegion, REACH, REACH_UP, type RegionLists } from '../../../src/render/regionbuild';
import { buildSpriteMap } from '../../../src/render/spritemap';
import { worldAtlasInputs } from '../../../src/render/worldatlas';
import { growthStage } from '../../../src/sim/economy';
import { mainland } from '../../../src/sim/world/terrain';
import { World } from '../../../src/sim/world/world';

const ROAD = coverCode('road.asphalt');
const PATH = coverCode('path.gravel');
const art = buildArt();
const atlas = buildAtlas(worldAtlasInputs(art));
const sprites = buildSpriteMap(art, atlas);
const lists = (): RegionLists => ({
  flat: new InstanceList(),
  shadows: new InstanceList(),
  objects: new InstanceList(),
  glows: new InstanceList(),
  dots: new InstanceList(),
  emitters: [],
});

/** The instances of a list as plain objects. */
function read(list: InstanceList) {
  const bytes = list.bytes();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return Array.from({ length: list.count }, (_, i) => {
    const o = i * INSTANCE_BYTES;
    return {
      x: view.getInt16(o, true),
      y: view.getInt16(o + 2, true),
      sort: view.getInt16(o + 4, true),
      tie: view.getInt16(o + 6, true),
      entry: view.getUint16(o + 8, true),
      flags: view.getUint16(o + 10, true),
      frames: view.getUint8(o + 12),
      cycle: view.getUint8(o + 13),
      birth: view.getUint32(o + 16, true),
    };
  });
}

function loadRegion(w: World, rx: number, ry: number): void {
  for (let j = -1; j <= 4; j++) for (let i = -1; i <= 4; i++) w.chunk(rx * 4 + i, ry * 4 + j);
}

describe('region builder', () => {
  it('draws every tree of the region once, with a shadow each', () => {
    const w = new World(mainland(4242));
    loadRegion(w, 0, 0);
    let trees = 0;
    for (let ty = 0; ty < REGION_TILES; ty++) for (let tx = 0; tx < REGION_TILES; tx++) if (w.nature(tx, ty)) trees++;
    const out = lists();
    buildRegion(w, 0, 0, sprites, out);
    expect(trees).toBeGreaterThan(50);
    expect(out.objects.count).toBe(trees);
    expect(out.shadows.count).toBe(trees);
    // Their shadows are details: hidden at zoom 1, as in the prototype.
    expect(read(out.shadows).every((s) => s.flags & FLAG_DETAIL)).toBe(true);
    // Anchors stay inside the region, so they fit the 16-bit instance format.
    for (const o of read(out.objects)) {
      expect(o.x).toBeGreaterThanOrEqual(0);
      expect(o.x).toBeLessThan(REGION_TILES * TS);
      expect(o.sort).toBe(o.y);
    }
  });

  it('builds a building with shadow, moving part, lights and pop-in, sorted by the bottom of its footprint', () => {
    const w = new World(mainland(4242));
    loadRegion(w, 0, 0);
    for (let ty = 0; ty < REGION_TILES; ty++) for (let tx = 0; tx < REGION_TILES; tx++) w.setNature(tx, ty, 0);
    w.now = 5000;
    const turbine = w.place(buildingIndex('power.wind-turbine'), 10, 20);
    const field = w.place(buildingIndex('industry.farm-field'), 30, 20, 1, Number.NEGATIVE_INFINITY);
    // Sown 100 seconds ago: one whole cycle of four 15-second stages, and 40 seconds into the next.
    w.entities.planted[field] = w.now - 100_000;
    expect(turbine).toBe(0);
    expect(field).toBe(1);
    const out = lists();
    buildRegion(w, 0, 0, sprites, out);
    const objects = read(out.objects);
    expect(objects).toHaveLength(3);
    const [base, rotor, crops] = objects as [(typeof objects)[0], (typeof objects)[0], (typeof objects)[0]];
    expect([base.x, base.y, base.sort]).toEqual([10 * TS, 20 * TS, 22 * TS]);
    expect(base.flags & FLAG_POP).toBe(FLAG_POP);
    expect(base.birth).toBe(5000);
    // The rotor sorts directly after its tower and plays twelve frames.
    expect(rotor.sort).toBe(base.sort);
    expect(rotor.tie).toBe(base.tie + 1);
    expect(rotor.frames).toBe(12);
    expect(rotor.entry).toBe(atlas.index.get('power.wind-turbine.rotor.f00'));
    // A field lies flat: it sorts six pixels earlier, and one placed long ago does not pop in.
    expect(crops.sort).toBe(22 * TS - 6);
    expect(crops.flags & FLAG_POP).toBe(0);
    // Its look is its crop. The GPU adds the growth stage, from the planting time, to the crop's first sprite;
    // the time goes in as the latest one with the same place in the cycle, here 40 seconds ago.
    expect(crops.flags & FLAG_GROW).toBe(FLAG_GROW);
    expect(crops.entry).toBe(atlas.index.get('industry.farm-field.pumpkins.s0'));
    expect([crops.frames, crops.cycle]).toEqual([4, 15]);
    expect(crops.birth).toBe((w.now - 40_000) >>> 0);
    for (let i = 0; i < 4; i++) expect(atlas.index.get(`industry.farm-field.pumpkins.s${i}`)).toBe(crops.entry + i);
    // The sprite shader's sum, in 32-bit whole numbers, gives the stage the simulation gives, at any later time.
    for (const later of [0, 4_999, 5_000, 20_000, 35_000, 3_600_000, 4_000_000_000]) {
      const now = w.now + later;
      const gpu = Math.floor((((now >>> 0) - crops.birth) >>> 0) / (crops.cycle * 1000)) % crops.frames;
      expect(gpu, `${later} ms later`).toBe(growthStage({ frames: 4, stageSeconds: 15 }, now - (w.now - 100_000)));
    }
    // The turbine casts a shadow and has one lit window; the field has neither.
    expect(out.shadows.count).toBe(1);
    expect(out.glows.count).toBe(1);
  });

  it('makes a smoke emitter at every chimney, and dust for a building put up a moment ago', () => {
    const w = new World(mainland(4242));
    loadRegion(w, 0, 0);
    for (let ty = 0; ty < REGION_TILES; ty++) for (let tx = 0; tx < REGION_TILES; tx++) w.setNature(tx, ty, 0);
    w.now = 9000;
    // A cottage put up long ago (look 1 has its chimney on the left), a works just now, a tower without a chimney.
    w.place(buildingIndex('home.cottage'), 4, 6, 1, Number.NEGATIVE_INFINITY);
    w.place(buildingIndex('industry.workshop'), 20, 6, 0, 8600);
    w.place(buildingIndex('home.glass-tower'), 30, 6, 0, Number.NEGATIVE_INFINITY);
    const out = lists();
    buildRegion(w, 0, 0, sprites, out);
    const e = out.emitters;
    expect(e).toHaveLength(3 * EMITTER);
    const cottage = art.sprites.get('home.cottage.v1');
    const works = art.sprites.get('industry.workshop');
    // The chimney's place in the sprite, from the footprint's corner (the sprite stands up from its bottom edge).
    const top = (s: typeof cottage, fh: number): [number, number] => [
      s?.smoke?.[0] ?? 0,
      (s?.smoke?.[1] ?? 0) + fh * TS - (s?.h ?? 0),
    ];
    expect(e.slice(0, 3)).toEqual([PUFF, 4 * TS + top(cottage, 2)[0], 6 * TS + top(cottage, 2)[1]]);
    expect(e.slice(5, 8)).toEqual([PLUME, 20 * TS + top(works, 2)[0], 6 * TS + top(works, 2)[1]]);
    // The works was put up 0.4 s ago: dust along its front edge, 3 tiles wide.
    expect(e.slice(10, 15)).toEqual([DUST, 20 * TS, 8 * TS, 3 * TS, 8600]);
    // Chimneys get different seeds.
    expect(e[3]).not.toBe(e[8]);
  });

  it('joins roads across the region border, adds lamps on straight streets and traffic dots on runs', () => {
    const w = new World(mainland(4242));
    loadRegion(w, 0, 0);
    loadRegion(w, 1, 0);
    for (let tx = 40; tx < 70; tx++) expect(w.setCover(tx, 8, ROAD)).toBe(true);
    const out = lists();
    buildRegion(w, 0, 0, sprites, out);
    const tiles = sprites.cover[ROAD] as number[];
    const roads = read(out.flat).filter((f) => tiles.includes(f.entry));
    expect(roads).toHaveLength(24);
    // The last tile of this region continues into the next one: an east-west piece, not a dead end.
    const last = roads.find((r) => r.x === 63 * TS);
    expect(last?.entry).toBe(tiles[10]);
    expect(roads.find((r) => r.x === 40 * TS)?.entry).toBe(tiles[2]);
    const lamps = read(out.objects).filter((o) => o.entry === sprites.lamp.sprite);
    expect(lamps.length).toBeGreaterThanOrEqual(5);
    expect(lamps.every((l) => l.flags & FLAG_DETAIL)).toBe(true);
    // One run of 24 tiles: dots in both directions.
    expect(out.dots.count).toBe(2 * Math.round(24 / 7));
    const dirs = new Set(read(out.dots).map((d) => d.tie));
    expect([...dirs].sort()).toEqual([0, 1]);
    expect(read(out.dots).every((d) => d.sort === 24 * TS)).toBe(true);
  });

  it('runs a path into a road, while the road keeps its pavement; no lamps and no cars on a path', () => {
    const w = new World(mainland(4242));
    loadRegion(w, 0, 0);
    for (let tx = 10; tx < 30; tx++) w.setCover(tx, 8, ROAD);
    for (let ty = 9; ty < 30; ty++) expect(w.setCover(20, ty, PATH)).toBe(true);
    for (let tx = 21; tx < 40; tx++) w.setCover(tx, 20, PATH);
    expect(w.coverMask(20, 9)).toBe(1 | 4);
    expect(w.coverMask(20, 8)).toBe(2 | 8);
    expect(w.coverMask(20, 20)).toBe(1 | 2 | 4);
    const out = lists();
    buildRegion(w, 0, 0, sprites, out);
    const flat = read(out.flat);
    const paths = sprites.cover[PATH] as number[];
    const at = (tx: number, ty: number) => flat.find((f) => f.x === tx * TS && f.y === ty * TS)?.entry;
    expect(at(20, 9)).toBe(paths[5]);
    expect(at(20, 8)).toBe((sprites.cover[ROAD] as number[])[10]);
    expect(at(20, 29)).toBe(paths[1]);
    expect(at(39, 20)).toBe(paths[8]);
    expect(flat.filter((f) => paths.includes(f.entry))).toHaveLength(21 + 19);
    // Lamps and traffic belong to the road alone: its 20 tiles give at most 5 lamps and one run of dots.
    const lamps = read(out.objects).filter((o) => o.entry === sprites.lamp.sprite);
    expect(lamps.every((l) => l.y < 10 * TS)).toBe(true);
    expect(read(out.dots).every((d) => d.y < 9 * TS)).toBe(true);
  });

  it('puts sparkle on about a fifth of the water tiles', () => {
    const w = new World(mainland(4242));
    // The bay south-west of the town lies in region (-1, 0).
    loadRegion(w, -1, 0);
    let water = 0;
    for (let ty = 0; ty < REGION_TILES; ty++)
      for (let tx = -REGION_TILES; tx < 0; tx++) if (w.terr(tx, ty) === 0) water++;
    const out = lists();
    buildRegion(w, -1, 0, sprites, out);
    const waves = read(out.flat).filter((f) => f.entry === sprites.wave);
    expect(water).toBeGreaterThan(100);
    expect(waves.length / water).toBeGreaterThan(0.15);
    expect(waves.length / water).toBeLessThan(0.3);
    expect(waves.every((v) => v.frames === 5 && v.flags & FLAG_DETAIL)).toBe(true);
  });

  it('nothing reaches further out of its region than the renderer looks', () => {
    // Every look of every building in each corner of a region, where it overhangs the most.
    const edge = REGION_TILES * TS;
    const corners = [
      [0, 0],
      [REGION_TILES - 1, 0],
      [0, REGION_TILES - 1],
      [REGION_TILES - 1, REGION_TILES - 1],
    ] as const;
    const w = new World(mainland(4242));
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) loadRegion(w, i, j);
    for (const [tx, ty] of corners)
      for (let y = ty; y < ty + 8; y++) for (let x = tx; x < tx + 8; x++) w.setNature(x, y, 0);
    for (let ty = 0; ty < REGION_TILES; ty++) for (let tx = 0; tx < REGION_TILES; tx++) w.setNature(tx, ty, 0);
    let checked = 0;
    BUILDINGS.forEach((def, index) => {
      for (let variant = 0; variant < def.variants.length; variant++)
        for (const [tx, ty] of corners) {
          const where = `${def.id} look ${variant} at ${tx},${ty}`;
          const id = w.place(index, tx, ty, variant, Number.NEGATIVE_INFINITY);
          expect(id, where).toBeGreaterThanOrEqual(0);
          const out = lists();
          buildRegion(w, 0, 0, sprites, out);
          for (const list of [out.flat, out.shadows, out.objects, out.glows])
            for (const it of read(list))
              for (let frame = 0; frame < Math.max(1, it.frames); frame++) {
                const r = atlasRect(atlas, it.entry + frame, 0);
                expect(it.x + r.ox, where).toBeGreaterThanOrEqual(-REACH);
                expect(it.y + r.oy, where).toBeGreaterThanOrEqual(-REACH_UP);
                expect(it.x + r.ox + r.w, where).toBeLessThanOrEqual(edge + REACH);
                expect(it.y + r.oy + r.h, where).toBeLessThanOrEqual(edge + REACH);
                checked++;
              }
          w.remove(id);
        }
    });
    expect(checked).toBeGreaterThan(BUILDINGS.length * 4);
  });
});
