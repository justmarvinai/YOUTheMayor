// Particles on the world grid (art bible section 12): chimney smoke, the dust of a building that was just put up,
// and the dark smoke and sparks of a damaged building (trouble arrives in M7). They are squares of 1 to 3 pixels,
// drawn over the standing objects and under the grade.
//
// Nothing of them is kept. An emitter is a few numbers in the lists of its region, made when the region is built.
// A frame works out from the clock where every puff of the emitters on screen is, so a puff costs nothing before
// it is drawn and nothing is left over when the camera moves on. Each puff comes from hashes of its emitter and
// its number, so the same moment always looks the same.
import { PAL } from '../art/palette';
import { hexRgb } from '../core/color';
import { hash2 } from '../core/rng';

/** Emitter kinds: a home's chimney, a works' chimney, a building just put up, a damaged building. */
export const PUFF = 0;
export const PLUME = 1;
export const DUST = 2;
export const DARK = 3;
/**
 * Numbers per emitter in a region's list: the kind, then for a chimney its top (x, y) and a seed, and for the
 * others the bottom-left corner of the footprint (x, y), its width in pixels and the time it was put up (DUST)
 * or a seed (DARK). Positions are relative to the region's top-left corner, in art pixels.
 */
export const EMITTER = 5;
/** Numbers per box: left, top, right and bottom in world pixels, then red, green, blue and alpha from 0 to 255. */
export const BOX = 8;
/** How long a new building throws up dust, in milliseconds of world time. */
export const DUST_MS = 1100;

type Rgb = readonly [number, number, number];
const ramp = (...cs: (string | undefined)[]): Rgb[] => cs.map((c) => hexRgb(c as string));
/** Smoke goes stone[6] → [5] → [4]; dark smoke stone[1] → [2]; dust is tan; sparks go from pale to deep gold. */
const SMOKE = ramp(PAL.stone[6], PAL.stone[5], PAL.stone[4]);
const SOOT = ramp(PAL.stone[1], PAL.stone[2]);
const DUST_RGB = ramp(PAL.lime[3], PAL.lime[2]);
const SPARK = ramp(PAL.gold[5], PAL.gold[3]);
/** The breeze bends smoke to the right as it rises, in pixels per second squared. */
const WIND = 1.5;
/** Pull on a spark, in pixels per second squared. */
const FALL = 220;
/** Boxes an emitter of each kind draws at once, about: for the budget. */
const COST = [2, 34, 12, 48];

export class Particles {
  /** This frame's boxes, BOX numbers each, as the rectangle batch reads them. */
  readonly boxes: number[] = [];
  /**
   * Boxes in a frame at most, about. When the chimneys on screen would draw more, the same share of them is
   * left out every frame, chosen by a hash, so no chimney flickers.
   */
  budget = 4000;
  /** The share of the budget the performance setting allows (src/ui/quality.ts). */
  scale = 1;
  private min = 1;
  private keep = 1;
  private cost = 0;
  private x0 = 0;
  private y0 = 0;
  private x1 = 0;
  private y1 = 0;

  get count(): number {
    return this.boxes.length / BOX;
  }

  /** Start a frame: the part of the world on screen, in art pixels, and the art pixels per texel (1, or 2). */
  begin(view: { x0: number; y0: number; x1: number; y1: number }, step: number): void {
    this.boxes.length = 0;
    this.cost = 0;
    this.keep = 1;
    // At half size a single pixel is half a texel: only what is 2 pixels or more is drawn.
    this.min = step;
    // Smoke rises from below the screen and drifts in from its left.
    this.x0 = view.x0 - 16;
    this.y0 = view.y0 - 4;
    this.x1 = view.x1 + 4;
    this.y1 = view.y1 + 48;
  }

  /** Add up what the emitters of one region would draw. Every region first, then `emit` for every region. */
  measure(list: readonly number[], ox: number, oy: number): void {
    for (let i = 0; i < list.length; i += EMITTER) {
      const kind = list[i] as number;
      if (this.seen(list, i, ox, oy)) this.cost += COST[kind] as number;
    }
    const budget = this.budget * this.scale;
    this.keep = this.cost > budget ? budget / this.cost : 1;
  }

  /**
   * Draw the emitters of one region whose top-left corner is at (ox, oy) world pixels, at `time` seconds of the
   * animation clock and `now` milliseconds of world time.
   */
  emit(list: readonly number[], ox: number, oy: number, time: number, now: number): void {
    for (let i = 0; i < list.length; i += EMITTER) {
      if (!this.seen(list, i, ox, oy)) continue;
      const kind = list[i] as number;
      const x = ox + (list[i + 1] as number);
      const y = oy + (list[i + 2] as number);
      const a = list[i + 3] as number;
      const b = list[i + 4] as number;
      if (kind === DUST) this.dust(x, y, a, b, now);
      else if (kind === DARK) this.damaged(x, y, a, b, time);
      else if (this.keep >= 1 || hash2(a, 0, 40) < this.keep) this.chimney(x, y, a, time, kind === PLUME);
    }
  }

  /** Whether an emitter can show anything on screen. */
  private seen(list: readonly number[], i: number, ox: number, oy: number): boolean {
    const kind = list[i] as number;
    const x = ox + (list[i + 1] as number);
    const y = oy + (list[i + 2] as number);
    const w = kind === DUST || kind === DARK ? (list[i + 3] as number) : 0;
    return x + w >= this.x0 && x <= this.x1 && y >= this.y0 && y - 40 <= this.y1;
  }

  /** A chimney's smoke: a small puff now and then from a home, a thick one every 0.2 s from a works. */
  private chimney(x: number, y: number, seed: number, time: number, plume: boolean): void {
    const period = plume ? 0.2 : 0.8 + 0.7 * hash2(seed, 0, 41);
    const life = plume ? 2.8 : 2;
    const phase = hash2(seed, 1, 41) * period;
    for (let k = Math.floor((time - phase) / period); ; k--) {
      const age = time - (k * period + phase);
      if (age >= life) break;
      const q = age / life;
      const vx = (hash2(seed, k, 42) - 0.5) * 4;
      const vy = -8 - 5 * hash2(seed, k, 43);
      const x0 = plume ? x + Math.round(hash2(seed, k, 44) * 2 - 1) : x;
      const size = plume ? (q < 0.15 ? 2 : q < 0.75 ? 3 : 2) : q < 0.2 ? 1 : q < 0.7 ? 2 : 1;
      const colour = SMOKE[q < 0.3 ? 0 : q < 0.65 ? 1 : 2] as Rgb;
      this.square(x0 + vx * age + 0.5 * WIND * age * age, y + vy * age, size, colour, smokeAlpha(q));
    }
  }

  /** The dust a building throws up along its front as it is put up: tan puffs that fly out, rise and shrink. */
  private dust(left: number, bottom: number, w: number, born: number, now: number): void {
    const t = (now - born) / 1000;
    if (!(t >= 0 && t * 1000 < DUST_MS)) return;
    const seed = (hash2(left, bottom, Math.floor(born)) * 0x7fffffff) | 0;
    const n = 6 + Math.round(w / 5);
    const mid = left + w / 2;
    for (let i = 0; i < n; i++) {
      const h = (salt: number): number => hash2(seed, i, salt);
      const age = t - 0.1 * h(50);
      const life = 0.55 + 0.4 * h(51);
      if (age < 0 || age >= life) continue;
      const q = age / life;
      const x = left + 1 + h(52) * (w - 2);
      // Thrown out from the middle, slowed by the air.
      const far = (1 - Math.exp(-4 * age)) / 4;
      const out = (x < mid ? -1 : 1) * (12 + 18 * h(53));
      const up = 6 + 10 * h(51);
      const colour = DUST_RGB[q < 0.5 ? 0 : 1] as Rgb;
      this.square(x + out * far, bottom - 1 - 3 * h(54) - up * far, q < 0.5 ? 2 : 1, colour, 0.9 * (1 - q));
    }
  }

  /** A damaged building: thick dark smoke from its middle, and sparks that jump and fall. */
  private damaged(left: number, bottom: number, w: number, seed: number, time: number): void {
    const period = 0.16;
    const life = 2.2;
    const spark = 0.5;
    const phase = hash2(seed, 1, 45) * period;
    for (let k = Math.floor((time - phase) / period); ; k--) {
      const age = time - (k * period + phase);
      if (age >= life) break;
      const h = (salt: number): number => hash2(seed, k, salt);
      const q = age / life;
      const x = left + w * (0.42 + 0.2 * h(46));
      const size = q < 0.15 ? 2 : q < 0.75 ? 3 : 2;
      const colour = SOOT[q < 0.4 ? 0 : 1] as Rgb;
      this.square(x + (h(47) - 0.5) * 6 * age, bottom - 8 - (10 + 6 * h(48)) * age, size, colour, smokeAlpha(q));
      // Half of the puffs come with a spark.
      if (age < spark && h(49) < 0.5) {
        const s = age / spark;
        const sx = left + w * (1 / 6 + h(50) * (2 / 3)) + (h(51) - 0.5) * 50 * age;
        const sy = bottom - 12 + 10 * h(52) - (30 + 30 * h(53)) * age + 0.5 * FALL * age * age;
        this.square(sx, sy, 1, SPARK[s < 0.5 ? 0 : 1] as Rgb, 1 - s);
      }
    }
  }

  /** A square of 1 or 2 pixels from its top-left corner, or a plus shape of 3 around its middle. */
  private square(x: number, y: number, size: number, c: Rgb, alpha: number): void {
    if (size < this.min) return;
    const px = Math.round(x);
    const py = Math.round(y);
    const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
    if (size === 3 && this.min === 1) {
      // Three boxes that do not overlap, so the middle is no denser than the arms.
      this.box(px - 1, py, px + 2, py + 1, c, a);
      this.box(px, py - 1, px + 1, py, c, a);
      this.box(px, py + 1, px + 1, py + 2, c, a);
    } else if (size === 3) this.box(px - 1, py - 1, px + 2, py + 2, c, a);
    else this.box(px, py, px + size, py + size, c, a);
  }

  private box(x0: number, y0: number, x1: number, y1: number, c: Rgb, a: number): void {
    this.boxes.push(x0, y0, x1, y1, c[0], c[1], c[2], a);
  }
}

/** Smoke is at 0.8 and fades out over the last 45% of its life. */
function smokeAlpha(q: number): number {
  return q < 0.55 ? 0.8 : 0.8 * (1 - (q - 0.55) / 0.45);
}
