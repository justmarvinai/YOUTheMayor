// Boats on the lakes, rivers and seas around the camera (docs/GDD.md section 7): rowing boats, sailing boats,
// fishing boats, and on open sea now and then a cargo ship. Like the citizens they are cosmetic. They come where
// there is water to sail, in proportion to it, keep a tile or more off the shore, wander, turn back where the water
// ends, and are gone once out of sight. Nothing of them is saved and their randomness is a stream of their own.
//
// They are seen from the side, so they keep to courses that run more across the screen than up it.
import { cell, mod, packXY } from '../core/grid';
import { hash2, mulberry32 } from '../core/rng';
import { CHUNK_TILES, TS } from '../core/units';
import { WATER } from '../sim/world/terrain';
import type { World } from '../sim/world/world';
import type { LifeSink, LifeView, SpriteLookup } from './life';

/** One kind of boat, as the art draws it. */
interface Kind {
  /** Sprite id of each look, with `{d}` for the direction (r or l); animation frames follow as `.f0`, `.f1`. */
  readonly looks: readonly string[];
  readonly frames: number;
  /** Animation frames per second. */
  readonly fps: number;
  /** Its foam: `fx.wake.<wake>.<d>.f<n>`. */
  readonly wake: string;
  /** Cruising speed in art pixels per second. */
  readonly speed: number;
  /** Tiles of open water it keeps on every side of itself. */
  readonly room: number;
  /** Half its length, in art pixels. */
  readonly half: number;
  /** Tiles of clear water it needs ahead to set out: big ships only come where the water is wide. */
  readonly run: number;
  /** How often it is chosen where it fits; and the most there may be of it, as a share of the boats wanted
   *  (rounded down) but never fewer than `least`. */
  readonly weight: number;
  readonly share: number;
  readonly least: number;
  /** How far it rises and sinks on the water, in art pixels. */
  readonly bob: number;
  /** Where its lights glow at night, relative to its anchor when it goes right. */
  readonly lights: readonly (readonly [number, number])[];
}

const KINDS: readonly Kind[] = [
  {
    looks: [0, 1, 2, 3].map((v) => `vehicle.boat.rowing.v${v}.{d}`),
    frames: 2,
    fps: 1.6,
    wake: 's',
    speed: 5,
    room: 1,
    half: 7,
    run: 3,
    weight: 3,
    share: 1,
    least: 1,
    bob: 1,
    lights: [],
  },
  {
    looks: ['red', 'blue', 'mustard', 'teal'].map((c) => `vehicle.boat.sail.${c}.{d}`),
    frames: 1,
    fps: 0,
    wake: 'm',
    speed: 9,
    room: 1,
    half: 8,
    run: 4,
    weight: 4,
    share: 1,
    least: 1,
    bob: 1,
    lights: [],
  },
  {
    looks: ['red', 'teal'].map((c) => `vehicle.boat.fishing.${c}.{d}`),
    frames: 1,
    fps: 0,
    wake: 'm',
    speed: 7,
    room: 2,
    half: 10,
    run: 5,
    weight: 3,
    share: 0.4,
    least: 1,
    bob: 1,
    lights: [
      [-6, -7],
      [3, -15],
    ],
  },
  {
    looks: ['vehicle.ship.cargo.{d}'],
    frames: 1,
    fps: 0,
    wake: 'l',
    speed: 6,
    room: 3,
    half: 30,
    run: 14,
    weight: 2,
    share: 1 / 12,
    least: 0,
    bob: 0,
    lights: [
      [-24, -10],
      [25, -12],
    ],
  },
];

/** Boats about for the water around the camera: this many times the square root of its tiles, so that twice the
 *  water does not bring twice the boats. The bay by the town has two, a lake filling the screen at zoom 3 about
 *  nine, the open sea at zoom 1 a dozen or so; a cargo ship comes once a dozen are wanted. */
const BOATS_PER_ROOT = 0.27;
/** How close another boat may be when one sets out: tiles clear of its ends, and tiles above or below it. */
const SPACE_X = 2;
const SPACE_Y = 2;
/** A boat bears away from another one ahead of its bow when they are this close, in art pixels, up or down. */
const DODGE_Y = TS;
const BEAR = [0.36, 0.18, 0.55];
/** Chunks whose water is remembered; past this the memory starts again, so that a long flight costs nothing. */
const REMEMBER = 65536;
/** Tiles beyond the edge of the screen where boats still sail, so they come into view and leave it. */
const MARGIN = 6;
/** The census of the water around the camera is taken again when the camera has moved this share of the screen. */
const SLACK = 0.125;
/** While some of the ground around the camera has not arrived yet, the census is taken again every few frames. */
const RECOUNT_FRAMES = 8;
/** Boats that set out in one frame, and the spots looked at for them. */
const SPAWNS_PER_FRAME = 3;
const TRIES_PER_FRAME = 24;
/** The steepest course, as rows down per column across: boats seen from the side go more across than up. */
const SLOPES = [0, 0.18, -0.18, 0.36, -0.36, 0.55, -0.55];
/** How far ahead of its bow a boat looks for the shore, in art pixels; and how fast it slows and speeds up. */
const LOOK = TS;
const ACCEL = 4;
/** Seconds between changes of course on open water. */
const WANDER = [6, 16] as const;
/** Seconds of a bob, up and down. */
const BOB_SECONDS = 2.4;

/** One boat. Boats live in a pool and are reused. */
export class Boat {
  alive = false;
  kind = 0;
  look = 0;
  x = 0;
  y = 0;
  /** 1 going right, -1 going left; and the course as rows down per column across. */
  face = 1;
  slope = 0;
  /** Speed now; it slows to a stop before it turns round. */
  v = 0;
  turning = false;
  /** Seconds to wait before looking for a way out again, when the water is too narrow both ways. */
  wait = 0;
  /** Seconds to the next change of course. */
  wander = 0;
  phase = 0;
  /** The tile its bow looked at last, packed. */
  probed = 0;
}

export class Boats {
  readonly budget = { boats: 40 };
  /** The share of the budget the performance setting allows (src/ui/quality.ts). */
  scale = 1;
  private readonly world: World;
  private readonly rng: () => number;
  private readonly boats: Boat[] = [];
  private count = 0;
  private clock = 0;
  /** Atlas entries: [kind][look][direction] is the first frame; the foam by kind and direction. */
  private readonly entries: number[][][];
  private readonly shadows: number[][][];
  private readonly wakes: number[][];
  private readonly glow: number;
  /** Water tiles per chunk, for the chunks that exist. */
  private readonly waterCount = new Map<number, number>();
  /** The census: the area it covered, the water found there, whether some ground was missing and the frames since;
   *  then the area where boats live now, and the screen. */
  private readonly censusAt = { x0: 0, y0: 0, x1: -1, y1: -1 };
  private water = 0;
  private missing = false;
  private sinceCensus = 0;
  private ax0 = 0;
  private ay0 = 0;
  private ax1 = -1;
  private ay1 = -1;
  private vx0 = 0;
  private vy0 = 0;
  private vx1 = -1;
  private vy1 = -1;
  private nByKind = KINDS.map(() => 0);

  constructor(world: World, seed: number, sprite: SpriteLookup) {
    this.world = world;
    this.rng = mulberry32(Math.floor(hash2(seed, 6, 77) * 4294967296));
    // The first frame of each look both ways, and its shadow.
    const first = (k: Kind, id: string, d: string): string => `${id.replace('{d}', d)}${k.frames > 1 ? '.f0' : ''}`;
    this.entries = KINDS.map((k) => k.looks.map((id) => ['r', 'l'].map((d) => sprite(first(k, id, d)))));
    this.shadows = KINDS.map((k) => k.looks.map((id) => ['r', 'l'].map((d) => sprite(`${first(k, id, d)}#shadow`))));
    this.wakes = KINDS.map((k) => ['r', 'l'].map((d) => sprite(`fx.wake.${k.wake}.${d}.f0`)));
    this.glow = sprite('fx.glow.s');
  }

  /** How many boats are about. */
  get boatCount(): number {
    return this.count;
  }

  /** How many boats the water around the camera calls for. */
  get wanted(): number {
    return Math.min(Math.round(this.budget.boats * this.scale), Math.round(BOATS_PER_ROOT * Math.sqrt(this.water)));
  }

  /** For tests: every boat. */
  each(fn: (b: Readonly<Boat>) => void): void {
    for (let i = 0; i < this.count; i++) fn(this.boats[i] as Boat);
  }

  /** Sail on by `dt` seconds, bring boats out where water calls for them and take away those out of sight. */
  update(dt: number, view: LifeView): void {
    this.clock += dt;
    this.vx0 = Math.floor(view.x0 / TS);
    this.vy0 = Math.floor(view.y0 / TS);
    this.vx1 = Math.floor(view.x1 / TS);
    this.vy1 = Math.floor(view.y1 / TS);
    this.ax0 = this.vx0 - MARGIN;
    this.ay0 = this.vy0 - MARGIN;
    this.ax1 = this.vx1 + MARGIN;
    this.ay1 = this.vy1 + MARGIN;
    this.census();

    for (let i = 0; i < this.count; ) {
      const b = this.boats[i] as Boat;
      this.sail(b, dt);
      const tx = Math.floor(b.x / TS);
      const ty = Math.floor(b.y / TS);
      const reach = Math.ceil((KINDS[b.kind] as Kind).half / TS);
      if (tx + reach >= this.ax0 && tx - reach <= this.ax1 && ty >= this.ay0 && ty <= this.ay1) i++;
      else this.release(i);
    }

    // A place seen for the first time has its boats out already; later they come in from out of sight.
    const wanted = this.wanted;
    const anywhere = this.count < wanted * 0.5;
    if (dt > 0 || anywhere)
      for (let k = 0, made = 0; k < TRIES_PER_FRAME && made < SPAWNS_PER_FRAME && this.count < wanted; k++)
        if (this.spawn(anywhere)) made++;
  }

  /** Put the boats into the frame. Far out, only the boats themselves: their foam and shadows are too small to see. */
  draw(sink: LifeSink, far: boolean): void {
    for (let i = 0; i < this.count; i++) {
      const b = this.boats[i] as Boat;
      const kind = KINDS[b.kind] as Kind;
      const d = b.face > 0 ? 0 : 1;
      const x = Math.round(b.x);
      const y = Math.round(b.y);
      const bob = kind.bob ? Math.round(Math.sin((this.clock / BOB_SECONDS + b.phase) * 2 * Math.PI) * kind.bob) : 0;
      const frame = kind.frames > 1 && b.v > 0.5 ? Math.floor(this.clock * kind.fps + b.phase * 7) % kind.frames : 0;
      sink.object(x, y + bob, y, (((this.entries[b.kind] as number[][])[b.look] as number[])[d] as number) + frame);
      // The boats with lights are an even number of pixels wide with the anchor right of the middle, so the mirrored
      // picture puts each light one pixel further left.
      for (const [lx, ly] of kind.lights) sink.glow(x + (b.face > 0 ? lx : -1 - lx), y + bob + ly, this.glow, 0.45);
      if (far) continue;
      sink.shadow(x, y, ((this.shadows[b.kind] as number[][])[b.look] as number[])[d] as number);
      // Foam only while it makes way.
      if (b.v > kind.speed * 0.3)
        sink.object(x, y, y - 1, ((this.wakes[b.kind] as number[])[d] as number) + (Math.floor(this.clock * 5) % 3));
    }
  }

  // ── sailing ─────────────────────────────────────────────────────────────────────────

  private sail(b: Boat, dt: number): void {
    const kind = KINDS[b.kind] as Kind;
    // Speed up, or slow down to turn round; turn round once stopped.
    if (b.turning) {
      b.v = Math.max(0, b.v - ACCEL * dt);
      b.wait -= dt;
      if (b.v === 0 && b.wait <= 0) {
        b.face = -b.face;
        if (this.steer(b, kind)) b.turning = false;
        // The water is too narrow this way as well: lie still for a while, then try the other way again.
        else b.wait = 3;
      }
    } else b.v = Math.min(kind.speed, b.v + ACCEL * dt);
    const n = Math.hypot(1, b.slope);
    b.x += (b.face * b.v * dt) / n;
    b.y += (b.slope * b.v * dt) / n;

    b.wander -= dt;
    if (b.wander <= 0 && !b.turning) {
      b.wander = WANDER[0] + this.rng() * (WANDER[1] - WANDER[0]);
      this.steer(b, kind);
    }
    // The water ahead of the bow, looked at once for every tile it moves into.
    const ahead = kind.half + LOOK;
    const tx = Math.floor((b.x + b.face * ahead) / TS);
    const ty = Math.floor((b.y + b.slope * ahead) / TS);
    const key = packXY(tx, ty);
    if (key === b.probed || b.turning) return;
    b.probed = key;
    if (this.open(tx, ty, kind.room)) {
      // Another boat close ahead on much the same line: bear away from it, if the water there allows.
      const o = this.ahead(b, kind);
      if (o) this.steer(b, kind, o.y > b.y ? -1 : 1);
      return;
    }
    if (!this.steer(b, kind)) b.turning = true;
  }

  /** Another boat a little way ahead of the bow on much the same line, if there is one. */
  private ahead(b: Boat, kind: Kind): Boat | null {
    for (let i = 0; i < this.count; i++) {
      const o = this.boats[i] as Boat;
      const gap = (o.x - b.x) * b.face;
      if (
        o !== b &&
        gap > 0 &&
        gap < kind.half + (KINDS[o.kind] as Kind).half + 2 * TS &&
        Math.abs(o.y - b.y) < DODGE_Y
      )
        return o;
    }
    return null;
  }

  /** Choose a clear course the same way round, as straight as can be; or, with `away`, one that bears up (-1) or
   *  down (1). False when none is clear. */
  private steer(b: Boat, kind: Kind, away = 0): boolean {
    if (away !== 0) {
      for (const s of BEAR)
        if (this.clear(b.x, b.y, b.face, s * away, kind, 3)) {
          b.slope = s * away;
          return true;
        }
      return false;
    }
    const start = Math.floor(this.rng() * 3);
    for (let i = 0; i < SLOPES.length; i++) {
      // The nearest courses first, in a random order among the first three.
      const s = SLOPES[i < 3 ? (start + i) % 3 : i] as number;
      if (this.clear(b.x, b.y, b.face, s, kind, 3)) {
        b.slope = s;
        b.probed = 0;
        return true;
      }
    }
    return false;
  }

  /** Whether `tiles` tiles ahead of the bow along a course are open water. */
  private clear(x: number, y: number, face: number, slope: number, kind: Kind, tiles: number): boolean {
    const n = Math.hypot(1, slope);
    for (let k = 0; k <= tiles; k++) {
      const d = kind.half + LOOK + k * TS;
      if (!this.open(Math.floor((x + (face * d) / n) / TS), Math.floor((y + (slope * d) / n) / TS), kind.room))
        return false;
    }
    return true;
  }

  // ── where the water is ──────────────────────────────────────────────────────────────

  private isWater(tx: number, ty: number): boolean {
    const c = this.world.peek(cell(tx, CHUNK_TILES), cell(ty, CHUNK_TILES));
    return c !== undefined && c.terr[mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES)] === WATER;
  }

  /** The tile and every tile within `r` of it are water. */
  private open(tx: number, ty: number, r: number): boolean {
    for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) if (!this.isWater(x, y)) return false;
    return true;
  }

  /** Count the water around the camera again when the camera has moved on, chunk by chunk. */
  private census(): void {
    const c = this.censusAt;
    const slack = Math.ceil((this.vx1 - this.vx0) * SLACK);
    this.sinceCensus++;
    if (
      this.ax0 >= c.x0 - slack &&
      this.ay0 >= c.y0 - slack &&
      this.ax1 <= c.x1 + slack &&
      this.ay1 <= c.y1 + slack &&
      Math.abs(this.ax1 - this.ax0 - (c.x1 - c.x0)) <= slack &&
      // The ground arrives a little later than the camera: count again once it is all there. Water never changes.
      !(this.missing && this.sinceCensus >= RECOUNT_FRAMES)
    )
      return;
    this.sinceCensus = 0;
    c.x0 = this.ax0;
    c.y0 = this.ay0;
    c.x1 = this.ax1;
    c.y1 = this.ay1;
    if (this.waterCount.size > REMEMBER) this.waterCount.clear();
    // A chunk the area only partly covers counts with the share of it that is covered.
    let water = 0;
    let missing = false;
    for (let cy = cell(c.y0, CHUNK_TILES); cy <= cell(c.y1, CHUNK_TILES); cy++) {
      const y0 = cy * CHUNK_TILES;
      const h = Math.min(c.y1, y0 + CHUNK_TILES - 1) - Math.max(c.y0, y0) + 1;
      for (let cx = cell(c.x0, CHUNK_TILES); cx <= cell(c.x1, CHUNK_TILES); cx++) {
        const key = packXY(cx, cy);
        let n = this.waterCount.get(key);
        if (n === undefined) {
          const chunk = this.world.peek(cx, cy);
          if (!chunk) {
            missing = true;
            continue;
          }
          n = 0;
          for (const t of chunk.terr) if (t === WATER) n++;
          this.waterCount.set(key, n);
        }
        const x0 = cx * CHUNK_TILES;
        const w = Math.min(c.x1, x0 + CHUNK_TILES - 1) - Math.max(c.x0, x0) + 1;
        water += (n * w * h) / (CHUNK_TILES * CHUNK_TILES);
      }
    }
    this.water = Math.round(water);
    this.missing = missing;
  }

  // ── the pool ────────────────────────────────────────────────────────────────────────

  /** Put a boat on a spot of open water in the area: anywhere, or only out of sight. True if one set out. */
  private spawn(anywhere: boolean): boolean {
    const r = this.rng;
    let tx: number;
    let ty: number;
    if (anywhere) {
      tx = this.ax0 + Math.floor(r() * (this.ax1 - this.ax0 + 1));
      ty = this.ay0 + Math.floor(r() * (this.ay1 - this.ay0 + 1));
    } else {
      // A point in the band around the screen, each side as likely as its length.
      const w = this.ax1 - this.ax0 + 1;
      const h = this.vy1 - this.vy0 + 1;
      const u = r() * (2 * w + 2 * h) * MARGIN;
      const k = Math.floor(r() * MARGIN);
      if (u < w * MARGIN * 2) {
        tx = this.ax0 + Math.floor(r() * w);
        ty = u < w * MARGIN ? this.ay0 + k : this.vy1 + 1 + k;
      } else {
        ty = this.vy0 + Math.floor(r() * h);
        tx = u < (2 * w + h) * MARGIN ? this.ax0 + k : this.vx1 + 1 + k;
      }
    }
    if (!this.open(tx, ty, 1)) return false;
    // A kind that fits here and is not too many already, by weight.
    const wanted = Math.max(1, this.wanted);
    let total = 0;
    const fits = KINDS.map((k, i) => {
      const ok =
        (this.nByKind[i] as number) < Math.max(k.least, Math.floor(k.share * wanted)) && this.open(tx, ty, k.room);
      if (ok) total += k.weight;
      return ok;
    });
    if (total === 0) return false;
    let pick = r() * total;
    let kind = 0;
    for (let i = 0; i < KINDS.length; i++) {
      if (!fits[i]) continue;
      kind = i;
      pick -= (KINDS[i] as Kind).weight;
      if (pick < 0) break;
    }
    const kd = KINDS[kind] as Kind;
    const x = tx * TS + TS / 2;
    const y = ty * TS + TS / 2;
    if (!this.roomy(x, y, kd)) return false;
    // Out of sight it heads for the screen if it can; with the stern on open water and a clear run ahead.
    let face = anywhere ? (r() < 0.5 ? 1 : -1) : tx < (this.vx0 + this.vx1) / 2 ? 1 : -1;
    const ok = (f: number): boolean =>
      this.open(Math.floor((x - f * kd.half) / TS), ty, kd.room) && this.clear(x, y, f, 0, kd, kd.run);
    if (!ok(face)) {
      face = -face;
      if (!ok(face)) return false;
    }
    const b = this.take();
    b.kind = kind;
    b.look = Math.floor(r() * kd.looks.length);
    b.x = x;
    b.y = y;
    b.face = face;
    b.slope = 0;
    b.v = kd.speed * (0.6 + 0.4 * r());
    b.turning = false;
    b.wait = 0;
    b.wander = WANDER[0] + r() * (WANDER[1] - WANDER[0]);
    b.phase = r();
    b.probed = 0;
    this.nByKind[kind] = (this.nByKind[kind] as number) + 1;
    return true;
  }

  /** No other boat close by: a couple of tiles clear of either end, and a couple above and below. */
  private roomy(x: number, y: number, kind: Kind): boolean {
    for (let i = 0; i < this.count; i++) {
      const o = this.boats[i] as Boat;
      if (
        Math.abs(o.x - x) < kind.half + (KINDS[o.kind] as Kind).half + SPACE_X * TS &&
        Math.abs(o.y - y) < SPACE_Y * TS
      )
        return false;
    }
    return true;
  }

  private take(): Boat {
    let b = this.boats[this.count];
    if (!b) {
      b = new Boat();
      this.boats.push(b);
    }
    b.alive = true;
    this.count++;
    return b;
  }

  private release(i: number): void {
    const b = this.boats[i] as Boat;
    b.alive = false;
    this.nByKind[b.kind] = (this.nByKind[b.kind] as number) - 1;
    const last = this.count - 1;
    this.boats[i] = this.boats[last] as Boat;
    this.boats[last] = b;
    this.count--;
  }
}
