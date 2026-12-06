import { describe, expect, it } from 'vitest';
import { buildArt } from '../../../src/art/registry';
import type { Sprite } from '../../../src/art/sprite';
import { TS } from '../../../src/core/units';
import { BUILDINGS, buildingIndex } from '../../../src/data/buildings';
import { Overlay, RECT_STRIDE } from '../../../src/render/overlay';
import { pickBuilding } from '../../../src/render/pick';
import { mainland } from '../../../src/sim/world/terrain';
import { World } from '../../../src/sim/world/world';

const art = buildArt();
const sprite = (id: string): Sprite => {
  const s = art.sprites.get(id);
  if (!s) throw new Error(id);
  return s;
};

/** A world with the ground made, so the test does not depend on what grows where. */
function world(): World {
  const w = new World(mainland(4242));
  for (let y = -8; y < 24; y++) for (let x = -8; x < 40; x++) w.setNature(x, y, 0);
  return w;
}

describe('picking a building', () => {
  it('hits its footprint and its drawn pixels above it, not the empty corners of its sprite', () => {
    const w = world();
    const cottage = buildingIndex('home.cottage');
    const id = w.place(cottage, 2, 2);
    const s = sprite('home.cottage.v0');
    const top = 2 * TS + (s.ay ?? 0);
    expect(top).toBeLessThan(2 * TS);
    expect(pickBuilding(w, art, 2 * TS + 1, 3 * TS + 15)).toBe(id);
    expect(pickBuilding(w, art, 2 * TS - 1, 3 * TS)).toBe(-1);
    // A drawn pixel of the roof above the footprint, and an empty pixel in the sprite's top-left corner.
    let roof: [number, number] | undefined;
    for (let y = 0; y < -(s.ay ?? 0) && !roof; y++)
      for (let x = 0; x < s.w && !roof; x++) if (s.p.has(x, y)) roof = [x, y];
    if (!roof) throw new Error('no roof pixel');
    expect(pickBuilding(w, art, 2 * TS + roof[0] + 0.5, top + roof[1] + 0.5)).toBe(id);
    expect(s.p.has(0, 0)).toBe(false);
    expect(pickBuilding(w, art, 2 * TS + 0.5, top + 0.5)).toBe(-1);
  });

  it('gives the building in front when sprites overlap', () => {
    const w = world();
    const tower = w.place(buildingIndex('home.glass-tower'), 4, 0);
    const cottage = w.place(buildingIndex('home.cottage'), 4, 2);
    // The cottage's roof reaches up into the tower's footprint.
    const s = sprite('home.cottage.v0');
    let hit: [number, number] | undefined;
    for (let y = 0; y < -(s.ay ?? 0) && !hit; y++)
      for (let x = 0; x < s.w && !hit; x++) if (s.p.has(x, y)) hit = [x, y];
    if (!hit) throw new Error('no roof pixel');
    const wx = 4 * TS + hit[0] + 0.5;
    const wy = 2 * TS + (s.ay ?? 0) + hit[1] + 0.5;
    expect(wy).toBeLessThan(2 * TS);
    expect(pickBuilding(w, art, wx, wy)).toBe(cottage);
    expect(pickBuilding(w, art, 4 * TS + 1, 1)).toBe(tower);
  });

  it('counts a moving part, such as a rotor blade, as part of its building', () => {
    const w = world();
    const def = BUILDINGS[buildingIndex('power.wind-turbine')];
    if (!def?.attach?.[0]) throw new Error('no turbine');
    const id = w.place(buildingIndex('power.wind-turbine'), 20, 10);
    const base = sprite('power.wind-turbine');
    const rotor = sprite(def.attach[0].sprite);
    const hub = base.hub as [number, number];
    const left = 20 * TS + (base.ax ?? 0) + hub[0] + def.attach[0].dx;
    const top = 10 * TS + (base.ay ?? 0) + hub[1] + def.attach[0].dy;
    // A rotor pixel that is neither on the tower nor on the footprint.
    let blade: [number, number] | undefined;
    for (let y = 0; y < rotor.h && !blade; y++)
      for (let x = 0; x < rotor.w && !blade; x++) {
        if (!rotor.p.has(x, y)) continue;
        const bx = left + x - 20 * TS - (base.ax ?? 0);
        const by = top + y - 10 * TS - (base.ay ?? 0);
        const onTower = bx >= 0 && by >= 0 && bx < base.w && by < base.h && base.p.has(bx, by);
        const onFoot = left + x >= 20 * TS && left + x < 22 * TS && top + y >= 10 * TS && top + y < 12 * TS;
        if (!onTower && !onFoot) blade = [left + x + 0.5, top + y + 0.5];
      }
    if (!blade) throw new Error('no free blade pixel');
    expect(pickBuilding(w, art, blade[0], blade[1])).toBe(id);
  });

  it('never makes chunks it has not got', () => {
    const w = new World(mainland(4242));
    const before = w.chunkCount;
    expect(pickBuilding(w, art, 5000, 5000)).toBe(-1);
    expect(w.chunkCount).toBe(before);
  });
});

describe('the overlay', () => {
  it('draws brackets as eight thin boxes around the corners and counts every change', () => {
    const o = new Overlay();
    expect(o.empty).toBe(true);
    const v = o.version;
    o.brackets(0, 0, 32, 16, '#fff8c9');
    expect(o.lines.length).toBe(8 * RECT_STRIDE);
    const boxes = Array.from({ length: 8 }, (_, i) => o.lines.slice(i * RECT_STRIDE, i * RECT_STRIDE + 4));
    expect(boxes[0]).toEqual([0, 0, 5, 1]);
    expect(boxes[1]).toEqual([0, 0, 1, 5]);
    expect(boxes[7]).toEqual([31, 11, 32, 16]);
    expect(o.lines.slice(4, 8)).toEqual([0xff, 0xf8, 0xc9, 255]);
    o.fillTiles(1, 2, 2, 1, '#e0443f', 0.4);
    expect(o.fills).toEqual([16, 32, 48, 48, 0xe0, 0x44, 0x3f, 102]);
    expect(o.version).toBeGreaterThan(v);
    o.clear();
    expect(o.empty).toBe(true);
  });
});
