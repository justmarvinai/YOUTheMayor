import { describe, expect, it } from 'vitest';
import { PAL } from '../../../src/art/palette';
import { buildArt } from '../../../src/art/registry';
import { hexRgb } from '../../../src/core/color';
import { BUILDINGS } from '../../../src/data/buildings';
import { BOX, DARK, DUST, DUST_MS, EMITTER, Particles, PLUME, PUFF } from '../../../src/render/particles';

const VIEW = { x0: -500, y0: -500, x1: 500, y1: 500 };

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  rgb: string;
  a: number;
}

function boxes(p: Particles): Box[] {
  const out: Box[] = [];
  for (let i = 0; i < p.boxes.length; i += BOX) {
    const b = p.boxes.slice(i, i + BOX) as number[];
    out.push({
      x: b[0] as number,
      y: b[1] as number,
      w: (b[2] as number) - (b[0] as number),
      h: (b[3] as number) - (b[1] as number),
      rgb: (b.slice(4, 7) as number[]).join(','),
      a: b[7] as number,
    });
  }
  return out;
}

/** What one list of emitters draws at `time` seconds (and `now` milliseconds of world time). */
function draw(list: number[], time: number, now = 0, step = 1, budget = 4000, scale = 1): Box[] {
  const p = new Particles();
  p.budget = budget;
  p.scale = scale;
  p.begin(VIEW, step);
  p.measure(list, 0, 0);
  p.emit(list, 0, 0, time, now);
  return boxes(p);
}

const rgb = (...cs: (string | undefined)[]): string[] => cs.map((c) => hexRgb(c as string).join(','));

describe('particles', () => {
  it('chimney smoke: a puff every 0.8 to 1.5 s from a home, 1 → 2 → 1 pixels, stone colours, rising and drifting right', () => {
    const smoke = rgb(PAL.stone[6], PAL.stone[5], PAL.stone[4]);
    let most = 0;
    let drift = 0;
    let seen = 0;
    for (let f = 0; f < 600; f++) {
      const out = draw([PUFF, 100, 50, 12345, 0], 100 + f / 30);
      // Puffs live 2 s and come at least 0.8 s apart: never more than three at once.
      most = Math.max(most, out.length);
      for (const b of out) {
        expect([1, 2]).toContain(b.w);
        expect(b.h).toBe(b.w);
        expect(smoke).toContain(b.rgb);
        expect(b.a).toBeLessThanOrEqual(204);
        expect(b.y).toBeLessThanOrEqual(50);
        expect(b.y).toBeGreaterThan(50 - 2 * 13 - 2);
        drift += b.x - 100;
        seen++;
      }
    }
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(3);
    expect(drift / seen).toBeGreaterThan(0.5);
  });

  it('a works makes a thick plume: a puff every 0.2 s, up to a 3-pixel plus', () => {
    const out = draw([PLUME, 0, 0, 777, 0], 50);
    // 2.8 s of puffs, every 0.2 s: 14, most of them plus shapes of three boxes.
    expect(out.length).toBeGreaterThan(25);
    const plus = out.filter((b) => b.w === 3 && b.h === 1);
    // The middle 60% of a puff's life is a plus: about 8 of the 14.
    expect(plus.length).toBeGreaterThanOrEqual(7);
    for (const b of out) expect(b.w * b.h).toBeLessThanOrEqual(4);
  });

  it('dust: tan squares along the front of a new building that shrink from 2 to 1 pixels and are gone in about a second', () => {
    const tan = rgb(PAL.lime[3], PAL.lime[2]);
    const list = [DUST, 64, 160, 32, 5000];
    expect(draw(list, 0, 4999)).toHaveLength(0);
    const early = draw(list, 0, 5100);
    expect(early.length).toBeGreaterThan(5);
    for (const b of early) {
      expect(tan).toContain(b.rgb);
      expect(b.y).toBeLessThan(160);
      expect(b.y).toBeGreaterThan(140);
    }
    expect(early.some((b) => b.w === 2)).toBe(true);
    const late = draw(list, 0, 5000 + 850);
    for (const b of late) expect(b.w).toBe(1);
    expect(draw(list, 0, 5000 + DUST_MS)).toHaveLength(0);
  });

  it('a damaged building smokes dark and throws gold sparks', () => {
    const soot = rgb(PAL.stone[1], PAL.stone[2]);
    const spark = rgb(PAL.gold[5], PAL.gold[3]);
    let sparks = 0;
    for (let f = 0; f < 60; f++)
      for (const b of draw([DARK, 0, 100, 48, 99], 20 + f / 30)) {
        if (spark.includes(b.rgb)) {
          expect(b.w).toBe(1);
          sparks++;
        } else expect(soot).toContain(b.rgb);
      }
    expect(sparks).toBeGreaterThan(10);
  });

  it('at half size only draws what is at least 2 pixels, and shows the same at the same moment', () => {
    const list = [PUFF, 0, 0, 1, 0, PLUME, 40, 0, 2, 0];
    for (const b of draw(list, 33, 0, 2)) expect(b.w).toBeGreaterThanOrEqual(2);
    expect(draw(list, 12.5)).toEqual(draw(list, 12.5));
  });

  it('keeps to the budget by leaving out the same chimneys every frame', () => {
    const list: number[] = [];
    for (let i = 0; i < 300; i++) list.push(PLUME, (i % 20) * 40 - 400, Math.floor(i / 20) * 40 - 300, i * 7919, 0);
    expect(list.length).toBe(300 * EMITTER);
    const full = draw(list, 10, 0, 1, 1e9).length;
    const some = draw(list, 10, 0, 1, 2000);
    expect(full).toBeGreaterThan(8000);
    expect(some.length).toBeLessThan(2600);
    expect(some.length).toBeGreaterThan(1400);
    // A moment later the same chimneys smoke: every puff's chimney column is one of the kept ones.
    const columns = (out: Box[]): Set<number> => new Set(out.map((b) => Math.round((b.x + 400) / 40)));
    const a = columns(some);
    for (const c of columns(draw(list, 10.5, 0, 1, 2000))) expect(a.has(c) || a.has(c - 1)).toBe(true);
    // The performance setting scales the budget.
    expect(draw(list, 10, 0, 1, 4000, 0.5)).toEqual(some);
  });
});

describe('chimneys in the data', () => {
  it('every look of a building that smokes has a chimney, and every chimney smokes', () => {
    const art = buildArt();
    for (const def of BUILDINGS)
      for (const id of def.variants) {
        const s = art.sprites.get(id);
        expect(s, id).toBeDefined();
        expect(Boolean(s?.smoke), `${id} has a chimney`).toBe(Boolean(def.smoke));
      }
  });
});
