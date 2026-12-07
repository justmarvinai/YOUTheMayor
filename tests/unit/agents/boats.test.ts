import { describe, expect, it } from 'vitest';
import { type Boat, Boats } from '../../../src/agents/boats';
import type { LifeSink, LifeView } from '../../../src/agents/life';
import { CHUNK_TILES, TS } from '../../../src/core/units';
import { mainland, WATER } from '../../../src/sim/world/terrain';
import { World } from '../../../src/sim/world/world';

const CARGO = 3;
const FISHING = 2;
const sprite = (): number => 0;

/** A view `w` × `h` tiles around a tile, in art pixels. */
function view(tx: number, ty: number, w = 60, h = 40): LifeView {
  return { x0: (tx - w / 2) * TS, y0: (ty - h / 2) * TS, x1: (tx + w / 2) * TS, y1: (ty + h / 2) * TS };
}

/** The land of seed 4242 with its ground made for the view and well around it, as the game has it once seen. */
function world(...views: LifeView[]): World {
  const w = new World(mainland(4242));
  const c = CHUNK_TILES * TS;
  for (const v of views)
    for (let cy = Math.floor(v.y0 / c) - 2; cy <= Math.floor(v.y1 / c) + 2; cy++)
      for (let cx = Math.floor(v.x0 / c) - 2; cx <= Math.floor(v.x1 / c) + 2; cx++) w.chunk(cx, cy);
  return w;
}

/** Run for some seconds at 30 frames a second, calling `check` on every frame. */
function run(boats: Boats, v: LifeView, seconds: number, check?: () => void): void {
  for (let i = 0; i < seconds * 30; i++) {
    boats.update(1 / 30, v);
    check?.();
  }
}

function list(boats: Boats): Boat[] {
  const out: Boat[] = [];
  boats.each((b) => out.push({ ...b } as Boat));
  return out;
}

/** The open sea east of the land, and the little bay by the town. */
const SEA = view(400, -30);
const BAY = view(-19, 15, 40, 26);

describe('boats', () => {
  it('come out on open water, as many as it calls for, and never sail onto land', () => {
    const w = world(SEA);
    const boats = new Boats(w, 5, sprite);
    boats.update(1 / 30, SEA);
    const wanted = boats.wanted;
    // Water a square root brings: some, but far from one for every patch of it.
    expect(wanted).toBeGreaterThanOrEqual(10);
    expect(wanted).toBeLessThanOrEqual(25);
    let most = 0;
    run(boats, SEA, 300, () => {
      expect(boats.boatCount).toBeLessThanOrEqual(wanted);
      most = Math.max(most, boats.boatCount);
      boats.each((b) => {
        expect(w.terr(Math.floor(b.x / TS), Math.floor(b.y / TS))).toBe(WATER);
      });
    });
    expect(most).toBe(wanted);
  });

  it('keep to the share of the budget the performance setting allows', () => {
    const boats = new Boats(world(SEA), 5, sprite);
    boats.update(1 / 30, SEA);
    expect(boats.wanted).toBeGreaterThanOrEqual(10);
    boats.budget.boats = 16;
    boats.scale = 0.5;
    expect(boats.wanted).toBe(8);
    let most = 0;
    run(boats, SEA, 120, () => {
      most = Math.max(most, boats.boatCount);
    });
    expect(most).toBe(8);
  });

  it('keep big ships for wide water, and to a share of the boats', () => {
    const w = world(SEA, BAY);
    const sea = new Boats(w, 6, sprite);
    run(sea, SEA, 120, () => {
      const n = [0, 0, 0, 0];
      sea.each((b) => {
        n[b.kind] = (n[b.kind] as number) + 1;
      });
      expect(n[CARGO]).toBeLessThanOrEqual(Math.floor(sea.wanted / 12));
      expect(n[FISHING]).toBeLessThanOrEqual(Math.max(1, Math.floor(sea.wanted * 0.4)));
    });
    const bay = new Boats(w, 6, sprite);
    run(bay, BAY, 120, () => {
      bay.each((b) => {
        expect(b.kind).not.toBe(CARGO);
      });
    });
    // The bay is small: a boat or two.
    expect(bay.wanted).toBeGreaterThanOrEqual(1);
    expect(bay.wanted).toBeLessThanOrEqual(3);
    expect(bay.boatCount).toBeGreaterThanOrEqual(1);
  });

  it('set out with room around them', () => {
    const w = world(SEA);
    const boats = new Boats(w, 7, sprite);
    run(boats, SEA, 1);
    const all = list(boats);
    expect(all.length).toBeGreaterThan(5);
    // A second of sailing moves a boat at most 9 pixels along and 5 up or down.
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i] as Boat;
        const b = all[j] as Boat;
        const close = Math.abs(a.x - b.x) < 2 * TS && Math.abs(a.y - b.y) < 2 * TS - 10;
        expect(close).toBe(false);
      }
  });

  it('are gone once the camera leaves the water, and none come on dry land', () => {
    const land = view(20, -200, 40, 26);
    const w = world(SEA, land);
    // Dry land as far as boats would look.
    for (let y = land.y0 / TS - 6; y <= land.y1 / TS + 6; y++)
      for (let x = land.x0 / TS - 6; x <= land.x1 / TS + 6; x++) expect(w.terr(x, y)).not.toBe(WATER);
    const boats = new Boats(w, 8, sprite);
    run(boats, SEA, 5);
    expect(boats.boatCount).toBeGreaterThan(0);
    boats.update(1 / 30, land);
    expect(boats.boatCount).toBe(0);
    run(boats, land, 10);
    expect(boats.wanted).toBe(0);
    expect(boats.boatCount).toBe(0);
  });

  it('are all out at once on water seen for the first time; later ones come in from out of sight', () => {
    const w = world(SEA);
    const boats = new Boats(w, 9, sprite);
    run(boats, SEA, 1);
    expect(boats.boatCount).toBeGreaterThanOrEqual(boats.wanted * 0.5);
    const vx0 = Math.floor(SEA.x0 / TS);
    const vy0 = Math.floor(SEA.y0 / TS);
    const vx1 = Math.floor(SEA.x1 / TS);
    const vy1 = Math.floor(SEA.y1 / TS);
    // A boat that has just set out is one not seen before, or one taken from the pool that has jumped.
    const last = new Map<Readonly<Boat>, [number, number]>();
    boats.each((b) => last.set(b, [b.x, b.y]));
    let fresh = 0;
    for (let i = 0; i < 30 * 240; i++) {
      const before = boats.boatCount;
      boats.update(1 / 30, SEA);
      boats.each((b) => {
        const at = last.get(b);
        last.set(b, [b.x, b.y]);
        if (at && Math.abs(at[0] - b.x) < 2 && Math.abs(at[1] - b.y) < 2) return;
        const tx = Math.floor(b.x / TS);
        const ty = Math.floor(b.y / TS);
        // Out of sight, unless the water had been emptied.
        if (before >= boats.wanted * 0.5 + 3) expect(tx < vx0 || tx > vx1 || ty < vy0 || ty > vy1).toBe(true);
        fresh++;
      });
    }
    expect(fresh).toBeGreaterThan(0);
  });

  it('count the water again once the ground has arrived, even while play is stopped', () => {
    const w = new World(mainland(4242));
    const boats = new Boats(w, 10, sprite);
    for (let i = 0; i < 20; i++) boats.update(0, SEA);
    expect(boats.wanted).toBe(0);
    // The ground arrives, as the game's workers deliver it.
    const c = CHUNK_TILES * TS;
    for (let cy = Math.floor(SEA.y0 / c) - 2; cy <= Math.floor(SEA.y1 / c) + 2; cy++)
      for (let cx = Math.floor(SEA.x0 / c) - 2; cx <= Math.floor(SEA.x1 / c) + 2; cx++) w.chunk(cx, cy);
    for (let i = 0; i < 20; i++) boats.update(0, SEA);
    expect(boats.wanted).toBeGreaterThanOrEqual(10);
    // With play stopped, the water seen for the first time still has its boats out.
    expect(boats.boatCount).toBeGreaterThanOrEqual(boats.wanted * 0.5);
  });

  it('are the same with the same seed', () => {
    const a = new Boats(world(SEA), 11, sprite);
    const b = new Boats(world(SEA), 11, sprite);
    run(a, SEA, 30);
    run(b, SEA, 30);
    expect(list(a)).toEqual(list(b));
  });

  it('draw themselves; far out without their foam and shadows', () => {
    const w = world(SEA);
    const boats = new Boats(w, 12, sprite);
    run(boats, SEA, 3);
    const n = { object: 0, shadow: 0, glow: 0 };
    const sink: LifeSink = {
      object: () => n.object++,
      shadow: () => n.shadow++,
      glow: () => n.glow++,
    };
    boats.draw(sink, false);
    expect(n.shadow).toBe(boats.boatCount);
    expect(n.object).toBeGreaterThan(boats.boatCount);
    const near = { ...n };
    n.object = 0;
    n.shadow = 0;
    n.glow = 0;
    boats.draw(sink, true);
    expect(n.object).toBe(boats.boatCount);
    expect(n.shadow).toBe(0);
    expect(n.glow).toBe(near.glow);
  });
});
