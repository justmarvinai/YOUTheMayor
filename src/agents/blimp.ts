// The blimp (docs/GDD.md section 6, "The blimp"): every few minutes of play it drifts across the screen, high over
// the city, its shadow sliding over the roofs. It cannot be clicked yet; from milestone M9 it brings a gift, and
// that milestone decides when it comes. Cosmetic until then: nothing of it is saved, and its randomness is a stream
// of its own.
import { hash2, mulberry32 } from '../core/rng';
import type { LifeSink, LifeView, SpriteLookup } from './life';

/** Seconds of play before the first crossing, and between one crossing and the next. */
const FIRST = [40, 80] as const;
const BETWEEN = [150, 300] as const;
/** Art pixels per second, and the steepest drift up or down per pixel across. */
const SPEED = 11;
const DRIFT = 0.12;
/** Half its length, in art pixels. */
const HALF = 26;
/** Where its shadow falls on the ground, from its middle: far below and a little right, for it flies high. */
const SHADOW_DX = 16;
const SHADOW_DY = 60;
/** Propeller frames per second; the beacon flashes for FLASH seconds once every BLINK seconds. */
const PROP_FPS = 14;
const PROP_FRAMES = 3;
const BLINK = 1.4;
const FLASH = 0.2;
/** The lit gondola and the beacon, from its middle, for each way it flies (right, left). */
const WINDOWS = [
  [7, 11],
  [-6, 11],
] as const;
const BEACON = [1, -9] as const;

export class Blimp {
  /** Whether it is up now; where its middle is, in art pixels; which way it flies, and its drift. */
  up = false;
  x = 0;
  y = 0;
  face = 1;
  slope = 0;
  /** Seconds to the next crossing, while none is up. */
  due: number;
  /** How many crossings there have been: for tests. */
  crossings = 0;
  private clock = 0;
  private readonly rng: () => number;
  private readonly frames: readonly [number, number];
  private readonly shadow: number;
  private readonly glow: number;
  private readonly beacon: number;

  constructor(seed: number, sprite: SpriteLookup) {
    this.rng = mulberry32(Math.floor(hash2(seed, 7, 77) * 4294967296));
    this.frames = [sprite('sky.blimp.r.f0'), sprite('sky.blimp.l.f0')];
    this.shadow = sprite('sky.blimp#shadow');
    this.glow = sprite('fx.glow.s');
    this.beacon = sprite('fx.glow.red');
    this.due = FIRST[0] + this.rng() * (FIRST[1] - FIRST[0]);
  }

  /** Fly on by `dt` seconds of play; set out when it is time, and land once out of sight. */
  update(dt: number, view: LifeView): void {
    this.clock += dt;
    if (!this.up) {
      this.due -= dt;
      if (this.due <= 0) this.launch(view);
      return;
    }
    const n = Math.hypot(1, this.slope);
    this.x += (this.face * SPEED * dt) / n;
    this.y += (this.slope * SPEED * dt) / n;
    const w = view.x1 - view.x0;
    const h = view.y1 - view.y0;
    // Gone once it is past the far edge, or when the camera has gone far away from it.
    const past = this.face > 0 ? this.x - HALF > view.x1 + 8 : this.x + HALF < view.x0 - 8;
    const lost =
      this.x < view.x0 - 2 * w - HALF ||
      this.x > view.x1 + 2 * w + HALF ||
      this.y < view.y0 - 2 * h ||
      this.y > view.y1 + 2 * h;
    if (past || lost) {
      this.up = false;
      this.due = BETWEEN[0] + this.rng() * (BETWEEN[1] - BETWEEN[0]);
    }
  }

  /** Set out now, from just beyond the left or the right edge of the view, high in its upper half. */
  launch(view: LifeView): void {
    const r = this.rng;
    this.face = r() < 0.5 ? 1 : -1;
    this.slope = (r() * 2 - 1) * DRIFT;
    this.x = this.face > 0 ? view.x0 - HALF - 8 : view.x1 + HALF + 8;
    this.y = view.y0 + (view.y1 - view.y0) * (0.15 + 0.35 * r());
    this.up = true;
    this.crossings++;
  }

  /** Put it into the sky of the frame: its shadow, itself, and its lights for the night. */
  draw(sink: LifeSink): void {
    if (!this.up) return;
    const x = Math.round(this.x);
    const y = Math.round(this.y);
    const d = this.face > 0 ? 0 : 1;
    sink.shadow(x + SHADOW_DX, y + SHADOW_DY, this.shadow);
    sink.object(x, y, y, (this.frames[d] as number) + (Math.floor(this.clock * PROP_FPS) % PROP_FRAMES));
    const [wx, wy] = WINDOWS[d] as readonly [number, number];
    sink.glow(x + wx, y + wy, this.glow, 0.55);
    if (this.clock % BLINK < FLASH) sink.glow(x + BEACON[0], y + BEACON[1], this.beacon, 0.9);
  }
}
