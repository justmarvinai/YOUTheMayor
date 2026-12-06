import { describe, expect, it } from 'vitest';
import { atlasRect, buildAtlas } from '../../../src/art/atlas';
import { buildArt } from '../../../src/art/registry';
import { REGION_TILES, TS } from '../../../src/core/units';
import { BUILDINGS, buildingIndex } from '../../../src/data/buildings';
import { FLAG_DETAIL, FLAG_POP, INSTANCE_BYTES, InstanceList } from '../../../src/render/instances';
import { buildRegion, REACH, REACH_UP, type RegionLists } from '../../../src/render/regionbuild';
import { buildSpriteMap } from '../../../src/render/spritemap';
import { worldAtlasInputs } from '../../../src/render/worldatlas';
import { COVER_ROAD } from '../../../src/sim/world/chunk';
import { mainland } from '../../../src/sim/world/terrain';
import { World } from '../../../src/sim/world/world';

const art = buildArt();
const atlas = buildAtlas(worldAtlasInputs(art), 'bold');
const sprites = buildSpriteMap(art, atlas);
const lists = (): RegionLists => ({
  flat: new InstanceList(),
  shadows: new InstanceList(),
  objects: new InstanceList(),
  glows: new InstanceList(),
  dots: new InstanceList(),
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
    const field = w.place(buildingIndex('industry.farm-field'), 30, 20, 3, Number.NEGATIVE_INFINITY);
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
    expect(crops.entry).toBe(atlas.index.get('industry.farm-field.wheat.s3'));
    // The turbine casts a shadow and has one lit window; the field has neither.
    expect(out.shadows.count).toBe(1);
    expect(out.glows.count).toBe(1);
  });

  it('joins roads across the region border, adds lamps on straight streets and traffic dots on runs', () => {
    const w = new World(mainland(4242));
    loadRegion(w, 0, 0);
    loadRegion(w, 1, 0);
    for (let tx = 40; tx < 70; tx++) expect(w.setCover(tx, 8, COVER_ROAD)).toBe(true);
    const out = lists();
    buildRegion(w, 0, 0, sprites, out);
    const roads = read(out.flat).filter((f) => sprites.road.includes(f.entry));
    expect(roads).toHaveLength(24);
    // The last tile of this region continues into the next one: an east-west piece, not a dead end.
    const last = roads.find((r) => r.x === 63 * TS);
    expect(last?.entry).toBe(sprites.road[10]);
    expect(roads.find((r) => r.x === 40 * TS)?.entry).toBe(sprites.road[2]);
    const lamps = read(out.objects).filter((o) => o.entry === sprites.lamp.sprite);
    expect(lamps.length).toBeGreaterThanOrEqual(5);
    expect(lamps.every((l) => l.flags & FLAG_DETAIL)).toBe(true);
    // One run of 24 tiles: dots in both directions.
    expect(out.dots.count).toBe(2 * Math.round(24 / 7));
    const dirs = new Set(read(out.dots).map((d) => d.tie));
    expect([...dirs].sort()).toEqual([0, 1]);
    expect(read(out.dots).every((d) => d.sort === 24 * TS)).toBe(true);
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
