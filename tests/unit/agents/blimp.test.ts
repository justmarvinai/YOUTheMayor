import { describe, expect, it } from 'vitest';
import { Blimp } from '../../../src/agents/blimp';
import type { LifeSink, LifeView } from '../../../src/agents/life';

/** Entries by sprite id, so that a test can tell what was drawn. */
const IDS = ['sky.blimp.r.f0', 'sky.blimp.l.f0', 'sky.blimp#shadow', 'fx.glow.s', 'fx.glow.red'];
const sprite = (id: string): number => IDS.indexOf(id) * 10;
const VIEW: LifeView = { x0: -400, y0: -250, x1: 400, y1: 250 };

/** Fly for some seconds at 30 frames a second; the seconds until it was up, and until it was down again. */
function fly(b: Blimp, seconds: number, v: LifeView = VIEW): { up: number; down: number } {
  let up = -1;
  let down = -1;
  for (let i = 0; i < seconds * 30; i++) {
    const was = b.up;
    b.update(1 / 30, v);
    if (!was && b.up && up < 0) up = i / 30;
    if (was && !b.up && down < 0) down = i / 30;
  }
  return { up, down };
}

describe('the blimp', () => {
  it('comes for the first time after a minute or so of play', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const b = new Blimp(seed, sprite);
      expect(b.due).toBeGreaterThanOrEqual(40);
      expect(b.due).toBeLessThanOrEqual(80);
      const { up } = fly(b, 90);
      expect(up).toBeCloseTo(new Blimp(seed, sprite).due, 0);
      expect(b.crossings).toBe(1);
    }
  });

  it('sets out just beyond an edge, high on the screen, and crosses to the other side', () => {
    for (const seed of [6, 7, 8, 9, 10, 11]) {
      const b = new Blimp(seed, sprite);
      b.due = 0;
      b.update(1 / 30, VIEW);
      expect(b.up).toBe(true);
      // Out of sight on the side it comes from, heading in.
      if (b.face > 0) expect(b.x).toBeLessThan(VIEW.x0);
      else expect(b.x).toBeGreaterThan(VIEW.x1);
      expect(b.y).toBeGreaterThan(VIEW.y0);
      expect(b.y).toBeLessThan((VIEW.y0 + VIEW.y1) / 2);
      const from = b.face;
      let xs = b.x;
      let crossed = 0;
      for (let i = 0; i < 30 * 200 && b.up; i++) {
        b.update(1 / 30, VIEW);
        if (b.up) expect((b.x - xs) * from).toBeGreaterThan(0);
        xs = b.x;
        crossed = i / 30;
      }
      expect(b.up).toBe(false);
      // Some 900 pixels at 11 a second.
      expect(crossed).toBeGreaterThan(70);
      expect(crossed).toBeLessThan(100);
      // It ends past the far edge, and the next one is a few minutes away.
      if (from > 0) expect(b.x).toBeGreaterThan(VIEW.x1);
      else expect(b.x).toBeLessThan(VIEW.x0);
      expect(b.due).toBeGreaterThanOrEqual(150);
      expect(b.due).toBeLessThanOrEqual(300);
    }
  });

  it('is gone when the camera goes far away from it', () => {
    const b = new Blimp(12, sprite);
    b.due = 0;
    b.update(1 / 30, VIEW);
    expect(b.up).toBe(true);
    const away: LifeView = { x0: 10000, y0: 10000, x1: 10800, y1: 10500 };
    b.update(1 / 30, away);
    expect(b.up).toBe(false);
    expect(b.due).toBeGreaterThanOrEqual(150);
  });

  it('draws its shadow far below, itself with a turning propeller, its windows, and a flashing beacon', () => {
    const b = new Blimp(13, sprite);
    b.due = 0;
    b.update(1 / 30, VIEW);
    const drawn: { shadow: number[]; object: number[]; glow: number[] } = { shadow: [], object: [], glow: [] };
    const sink: LifeSink = {
      object: (_x, y, sort, s) => {
        drawn.object.push(s);
        expect(sort).toBe(y);
      },
      shadow: (_x, y, s) => {
        drawn.shadow.push(s);
        expect(y).toBeGreaterThan(b.y + 40);
      },
      glow: (_x, _y, s) => drawn.glow.push(s),
    };
    const frames = new Set<number>();
    let flashes = 0;
    for (let i = 0; i < 60; i++) {
      drawn.shadow = [];
      drawn.object = [];
      drawn.glow = [];
      b.draw(sink);
      expect(drawn.shadow).toEqual([sprite('sky.blimp#shadow')]);
      expect(drawn.object.length).toBe(1);
      frames.add(drawn.object[0] as number);
      if (drawn.glow.includes(sprite('fx.glow.red'))) flashes++;
      expect(drawn.glow).toContain(sprite('fx.glow.s'));
      b.update(1 / 30, VIEW);
    }
    // Three propeller frames after the first frame of its direction; the beacon is on now and then, not always.
    const first = sprite(b.face > 0 ? 'sky.blimp.r.f0' : 'sky.blimp.l.f0');
    expect([...frames].sort()).toEqual([first, first + 1, first + 2]);
    expect(flashes).toBeGreaterThan(0);
    expect(flashes).toBeLessThan(30);
  });

  it('is the same with the same seed, and draws nothing while it is not up', () => {
    const a = new Blimp(14, sprite);
    const b = new Blimp(14, sprite);
    fly(a, 400);
    fly(b, 400);
    expect([a.up, a.x, a.y, a.face, a.due, a.crossings]).toEqual([b.up, b.x, b.y, b.face, b.due, b.crossings]);
    const idle = new Blimp(15, sprite);
    let calls = 0;
    idle.draw({ object: () => calls++, shadow: () => calls++, glow: () => calls++ });
    expect(calls).toBe(0);
  });
});
