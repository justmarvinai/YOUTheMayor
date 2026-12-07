// How much moves in the city: the automatic performance setting (docs/UI_UX.md section 8). People, traffic, boats
// and smoke are the part of a frame the game can do with less of, so their budgets follow the machine: a level is a
// share of the full budgets, and it steps down when they slow the game and up again when there is room.
//
// It watches two numbers: how long a frame takes, and how much of that the things that move take on the main
// thread. A step down needs both: under 50 frames a second, and what moves taking 15% of the frame or more. Where
// the frame is slow for another reason (a large screen on a weak graphics chip, a display that shows 30 frames a
// second, a machine without a graphics card), fewer people would change nothing, so they stay. A step down is
// undone once one level up would take under 10% of the frame, or leave it under 17 ms. Every change waits 15
// seconds for the last one to show: people over a new budget are not taken away but go in at their doors as their
// trips end, and new ones come out as fast as trips start.

/** The levels: shares of the full budgets of people, traffic, boats and smoke. The first is the full budgets. */
export const QUALITY_LEVELS: readonly number[] = [1, 0.7, 0.5, 0.35];

/** A frame slower than this (50 frames a second) is slow; one faster than FAST_MS leaves room. */
const SLOW_MS = 20;
const FAST_MS = 17;
/** What moves is a real part of a slow frame from this share of it, and a small part under LIGHT. */
const HEAVY = 0.15;
const LIGHT = 0.1;
/** Seconds the frames must ask for a step before it is taken, down and up. */
const DOWN_S = 2;
const UP_S = 5;
/** Seconds a change has to show before the next one; and the first seconds, while the city loads. */
const SETTLE_S = 15;
const WARM_S = 5;
/** The two numbers are smoothed over about a second. */
const SMOOTH_S = 1;
/** A longer gap is a page that was hidden or a hitch, not the pace of the game: not counted. */
const HITCH_MS = 250;

export class Quality {
  /** Whether the level follows the frames; not when it was fixed (by a test, and from M11 by the Settings screen). */
  readonly auto: boolean;
  private index: number;
  private frame = 0;
  private moving = 0;
  private counted = false;
  private wait = WARM_S;
  private down = 0;
  private up = 0;

  /** Automatic, or fixed at the level whose share is nearest `fixed`. */
  constructor(fixed?: number) {
    this.auto = fixed === undefined;
    this.index = this.auto ? 0 : nearest(fixed as number);
  }

  /** The level, an index into QUALITY_LEVELS. */
  get level(): number {
    return this.index;
  }

  /** The share of the full budgets at this level. */
  get share(): number {
    return QUALITY_LEVELS[this.index] as number;
  }

  /** The smoothed frame time and the part of it spent on what moves, in milliseconds. */
  get frameMs(): number {
    return this.frame;
  }

  get movingMs(): number {
    return this.moving;
  }

  /**
   * Count a frame: the time since the last one, and the main-thread time spent in it on what moves, both in
   * milliseconds. Returns whether the level changed.
   */
  count(ms: number, moving: number): boolean {
    if (!(ms > 0 && ms <= HITCH_MS)) return false;
    if (this.counted) {
      const a = 1 - Math.exp(-ms / (1000 * SMOOTH_S));
      this.frame += a * (ms - this.frame);
      this.moving += a * (moving - this.moving);
    } else {
      this.frame = ms;
      this.moving = moving;
      this.counted = true;
    }
    if (!this.auto) return false;
    const dt = ms / 1000;
    if (this.wait > 0) {
      this.wait -= dt;
      return false;
    }
    const f = this.frame;
    const m = this.moving;
    const crowded = this.index < QUALITY_LEVELS.length - 1 && f > SLOW_MS && m >= HEAVY * f;
    let roomy = false;
    if (this.index > 0) {
      // One level up, what moves would cost this much more and the frame would take about that much longer: no
      // less, and more than it would where the graphics chip, not the main thread, sets the pace.
      const more = m * ((QUALITY_LEVELS[this.index - 1] as number) / this.share - 1);
      roomy = m + more <= LIGHT * (f + more) || f + more <= FAST_MS;
    }
    this.down = crowded ? this.down + dt : 0;
    this.up = roomy ? this.up + dt : 0;
    if (this.down >= DOWN_S) return this.step(1);
    if (this.up >= UP_S) return this.step(-1);
    return false;
  }

  private step(by: number): boolean {
    this.index += by;
    this.down = 0;
    this.up = 0;
    this.wait = SETTLE_S;
    return true;
  }
}

/** The level whose share is nearest `share`. */
function nearest(share: number): number {
  let best = 0;
  for (let i = 1; i < QUALITY_LEVELS.length; i++)
    if (Math.abs((QUALITY_LEVELS[i] as number) - share) < Math.abs((QUALITY_LEVELS[best] as number) - share)) best = i;
  return best;
}

/**
 * The setting an address asks for: `quality=auto`, or a share such as `quality=0.5` for a fixed level. Without it
 * the game is automatic; a test page (`test=1`) keeps the full budgets, so what it counts does not depend on the
 * machine it runs on.
 */
export function qualityFrom(value: string | null, testing: boolean): Quality {
  if (value === 'auto') return new Quality();
  const share = value ? Number(value) : Number.NaN;
  if (Number.isFinite(share)) return new Quality(share);
  return testing ? new Quality(1) : new Quality();
}
