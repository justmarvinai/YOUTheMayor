// The game's feel (docs/UI_UX.md section 6; art bible sections 12 and 13): bonus bubbles over buildings, a wheat
// bubble over a ripe field and an arrow over a home that can evolve, numbers that float up where something was
// earned, coins flying to the counter, sparkles for a count milestone and an evolved home, and confetti and
// fireworks for a new City Rank.
//
// It draws on two 2D canvases of its own, never on the world's: `canvas` lies over the city and under the HUD,
// for what belongs to a place in the city; `top` lies over everything, for coins on their way to the counter and
// confetti over the whole screen. Neither takes the pointer: the page asks `claim` whether a press hit a bubble.
//
// A frame looks at a handful of things: the bubbles (a few), a few dozen fields and a few homes on screen, the
// numbers in the air. Everything here is for show, so it may use Math.random().
import { PAL, type Ramp } from '../art/palette';
import type { Art } from '../art/registry';
import type { Sprite } from '../art/sprite';
import { type Decimal, ZERO } from '../core/decimal';
import { TS } from '../core/units';
import { BUILDINGS, type BuildingDef, EVOLVES_TO } from '../data/buildings';
import { ECONOMY } from '../data/economy';
import { MATERIAL_DEFS } from '../data/materials';
import { COVER_NEEDS } from '../data/needs';
import { t } from '../data/strings';
import { type Camera, worldToScreen } from '../render/camera';
import { evolveProblem } from '../sim/actions';
import type { City } from '../sim/city';
import type { EconomyEvent } from '../sim/economy';
import { fmt, small } from './fmt';
import { rampOf } from './lenses';
import { UI_SCALE } from './theme';

/** How long a number floats, in milliseconds, and how far it rises, in bubble pixels. */
const FLOAT_MS = 1200;
const FLOAT_RISE = 16;
/** Numbers in the air at once: the oldest give way. */
const FLOAT_MAX = 24;
/**
 * Homes on screen over which a need's icon rises when a building brings it to them: enough to show the reach, few
 * enough to stay a glance. With more on screen, every so many of them.
 */
const REACHED_MAX = 12;
/** A popped bubble's number starts at the bubble, this many bubble pixels above its tip. */
const BUBBLE_LIFT = 8;
/** Fields on screen that are watched for ripeness, and wheat bubbles shown at once. */
const FIELDS_MAX = 64;
const WHEAT_MAX = 6;
/**
 * Homes on screen that are looked at, once a second, for one that can evolve now, and arrows shown at once: a
 * few are an invitation, more would be clutter (the card of any home says the same).
 */
const HOMES_SCANNED = 256;
const UP_MAX = 4;
/** Coins that fly from a popped bubble, how long each flies and how far apart they leave, in milliseconds. */
const COINS_PER_POP = 6;
/** Coins in the shower of a return after time away. */
const COINS_PER_SHOWER = 16;
const COIN_MS = 620;
const COIN_STAGGER = 45;
/** Confetti pieces for a new rank, and fireworks over the Town Hall. */
const CONFETTI = 260;
const ROCKETS = 10;
const SPARKS_PER_ROCKET = 48;
/** Confetti is never drawn smaller than this many CSS pixels per art pixel, so it reads as confetti over the city. */
const CONFETTI_SCALE = 3;

const CONFETTI_COLOURS = [
  PAL.gold[3],
  PAL.pink[3],
  PAL.teal[4],
  PAL.blue[4],
  PAL.red[4],
  PAL.purple[4],
  PAL.leaf[5],
  PAL.warm[3],
] as const;
const FIREWORK_RAMPS: readonly Ramp[] = [PAL.gold, PAL.pink, PAL.teal, PAL.blue, PAL.purple, PAL.red, PAL.leaf];

export interface JuiceHost {
  readonly art: Art;
  readonly camera: Camera;
  city(): City;
  /** Canvas pixels per CSS pixel. */
  ratio(): number;
  /** The middle of the coin counter in CSS pixels from the page's top-left corner, or null when it is not shown. */
  counter(): [number, number] | null;
  /** A coin reached the counter. */
  landed(): void;
  /** The arrow over a home was pressed: evolve the home. */
  evolve(id: number): void;
}

/** A bubble on screen as it was drawn last, in canvas pixels: a coin bubble's key, a ripe field, or a home. */
interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  bubble: number;
  field: number;
  home: number;
}

interface Floater {
  /** The world point it rises from, in art pixels. */
  wx: number;
  wy: number;
  lift: number;
  text: string;
  colour: string;
  icon: string | null;
  born: number;
}

/** A coin on its way to the counter: a curve in canvas pixels, and its share of the coins. */
interface Coin {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  born: number;
  ms: number;
  share: Decimal;
}

/** A piece of confetti, in canvas pixels. */
interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  sway: number;
  born: number;
  life: number;
  colour: string;
}

/**
 * A spark of a firework or a sparkle, around a world point, in effect pixels: an effect pixel is as large as an art
 * pixel of the world, and never smaller than the interface's, so a celebration is seen at any zoom.
 */
interface Spark {
  wx: number;
  wy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  ramp: Ramp;
  /** Speed kept after a second, 0 to 1. */
  drag: number;
  fall: number;
  /** Starts two pixels wide. */
  big: boolean;
  /** When it twinkles out instead of fading, and its own beat for that. */
  twinkle: number;
}

interface Rocket {
  wx: number;
  wy: number;
  x: number;
  y: number;
  top: number;
  at: number;
  ramp: Ramp;
}

export class Juice {
  /** Over the city, under the HUD. */
  readonly canvas: HTMLCanvasElement;
  /** Over everything. */
  readonly top: HTMLCanvasElement;
  /** Coins earned that are still on their way to the counter. The counter shows them when they land. */
  held: Decimal = ZERO;

  private readonly host: JuiceHost;
  private readonly g: CanvasRenderingContext2D;
  private readonly gTop: CanvasRenderingContext2D;
  private readonly floaters: Floater[] = [];
  private readonly coins: Coin[] = [];
  private readonly confetti: Piece[] = [];
  private readonly sparks: Spark[] = [];
  private readonly rockets: Rocket[] = [];
  /** The bubbles drawn last frame, the front one last. */
  private rects: Hit[] = [];
  private readonly fields: number[] = [];
  /** Homes on screen that could evolve at the last look. */
  private readonly homes: number[] = [];
  private fieldsAt = Number.NEGATIVE_INFINITY;
  private last = 0;
  private drawn = false;
  private drawnTop = false;
  private readonly texts = new Map<string, HTMLCanvasElement>();
  private fontReady = false;
  private readonly colour: { coins: string; food: string; plain: string; title: string };

  constructor(host: JuiceHost) {
    this.host = host;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'fx-canvas';
    this.top = document.createElement('canvas');
    this.top.className = 'fx-canvas fx-top';
    this.g = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.gTop = this.top.getContext('2d') as CanvasRenderingContext2D;
    // The interface's own colours, so a number in the city reads like the same number in the HUD.
    const css = getComputedStyle(document.documentElement);
    const v = (name: string, fallback: string): string => css.getPropertyValue(name).trim() || fallback;
    this.colour = {
      coins: v('--accent', PAL.gold[3]),
      food: v('--good', PAL.leaf[5]),
      plain: v('--text', PAL.plaster[4]),
      title: v('--title', PAL.gold[5]),
    };
    // Text measured before the pixel font is in falls back to another face: such text is drawn but not kept.
    const font = `${56 / 3}px "Jersey 10"`;
    this.fontReady = document.fonts.check(font);
    if (!this.fontReady)
      void document.fonts.load(font).then(() => {
        this.fontReady = true;
      });
  }

  /** Coins on their way to the counter. */
  get inFlight(): number {
    return this.coins.length;
  }

  /** The bubbles on screen, in canvas pixels, for tests. */
  get bubbles(): readonly Readonly<Hit>[] {
    return this.rects;
  }

  /** Everything ends at once: coins land, numbers and confetti go. For another city, or a page coming back. */
  reset(): void {
    this.finish();
    this.floaters.length = 0;
    this.confetti.length = 0;
    this.sparks.length = 0;
    this.rockets.length = 0;
    this.rects = [];
    this.fields.length = 0;
    this.homes.length = 0;
    this.fieldsAt = Number.NEGATIVE_INFINITY;
  }

  /** Every coin in the air lands now. */
  finish(): void {
    if (!this.coins.length) return;
    this.coins.length = 0;
    this.held = ZERO;
    this.host.landed();
  }

  // ── the pointer ────────────────────────────────────────────────────────────────────────

  /** A press at a canvas point: pops the bubble there, if there is one. True if it did. */
  claim(sx: number, sy: number): boolean {
    const hit = this.hit(sx, sy);
    if (!hit) return false;
    const eco = this.host.city().economy;
    if (hit.bubble >= 0) eco.pop(hit.bubble);
    else if (hit.field >= 0) eco.harvest(hit.field);
    else this.host.evolve(hit.home);
    // Gone until the next frame draws what is left, so a second press cannot pop it again.
    this.rects = this.rects.filter((r) => r !== hit);
    return true;
  }

  /** Whether a canvas point is over a bubble. */
  hits(sx: number, sy: number): boolean {
    return this.hit(sx, sy) !== null;
  }

  private hit(sx: number, sy: number): Hit | null {
    for (let i = this.rects.length - 1; i >= 0; i--) {
      const r = this.rects[i] as Hit;
      if (sx >= r.x && sy >= r.y && sx < r.x + r.w && sy < r.y + r.h) return r;
    }
    return null;
  }

  // ── what happened ──────────────────────────────────────────────────────────────────────

  /** Show something the economy did. */
  event(city: City, e: EconomyEvent): void {
    if (e.kind === 'pop' || e.kind === 'burst') {
      const at = this.anchor(city, e.entity);
      if (!at) return;
      const pop = e.kind === 'pop';
      const text = t('number.gain', { value: small(e.coins) });
      this.float(at, BUBBLE_LIFT, text, pop ? this.colour.coins : this.colour.plain, 'icon.coin');
      if (pop) this.fly(at, e.coins);
    } else if (e.kind === 'harvest') {
      const at = this.anchor(city, e.entity);
      if (at)
        this.float(
          at,
          0,
          t('number.gain', { value: small(e.amount) }),
          this.colour.food,
          `icon.${MATERIAL_DEFS[e.material].icon}`,
        );
    } else if (e.kind === 'milestone') {
      const at = this.anchor(city, e.entity);
      if (!at) return;
      this.float(at, 0, t('number.times', { value: ECONOMY.milestones.factor }), this.colour.title, null);
      this.sparkle(at[0], at[1], PAL.gold, 16, 22);
    } else if (e.kind === 'evolve') {
      // The new tier pops in with its dust (the renderer's own); its new citizens rise over it in teal sparkles.
      const at = this.anchor(city, e.entity);
      if (!at) return;
      const gain = (BUILDINGS[e.to]?.home?.citizens ?? 0) - (BUILDINGS[e.from]?.home?.citizens ?? 0);
      this.float(at, 0, t('number.gain', { value: fmt(gain) }), this.colour.food, 'icon.pop');
      this.sparkle(at[0], at[1], PAL.teal, 20, 26);
    } else if (e.kind === 'reached') {
      // A building that brings a need: the need's icon rises over the homes on screen that have it now, with a few
      // sparkles in its colour, so placing a School visibly changes the homes around it.
      const need = COVER_NEEDS.find((_, k) => e.needs & (1 << k));
      if (!need) return;
      const seen: [number, number][] = [];
      for (const id of e.homes) {
        const at = this.anchor(city, id);
        if (at && this.onScreen(at)) seen.push(at);
      }
      const step = Math.max(1, seen.length / REACHED_MAX);
      for (let i = 0; i < seen.length && i / step < REACHED_MAX; i += step) {
        const at = seen[Math.floor(i)] as [number, number];
        this.float(at, 0, '', this.colour.plain, `icon.${need.icon}`);
        this.sparkle(at[0], at[1], rampOf(need), 6, 16);
      }
    }
  }

  /** Whether a world point is on the effects' canvas. */
  private onScreen(at: [number, number]): boolean {
    const cv = this.canvas;
    const [sx, sy] = worldToScreen(this.host.camera, cv.width, cv.height, at[0], at[1]);
    return sx >= 0 && sy >= 0 && sx < cv.width && sy < cv.height;
  }

  /** A new City Rank: confetti over the screen and fireworks over the Town Hall, if there is one. */
  celebrate(city: City, hall: number): void {
    const now = performance.now();
    const w = this.top.width;
    const h = this.top.height;
    const k = this.host.ratio();
    for (let i = 0; i < CONFETTI; i++)
      this.confetti.push({
        x: Math.random() * w,
        y: -Math.random() * h * 0.3 - 8 * k,
        vx: (Math.random() - 0.5) * 70 * k,
        vy: (30 + Math.random() * 70) * k,
        phase: Math.random() * Math.PI * 2,
        sway: 2 + Math.random() * 2.5,
        born: now + Math.random() * 1200,
        life: 3600 + Math.random() * 1600,
        colour: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length] as string,
      });
    const at = this.anchor(city, hall, 0);
    if (!at) return;
    const spread = this.widthOf(city, hall) * 0.8;
    for (let i = 0; i < ROCKETS; i++)
      this.rockets.push({
        wx: at[0],
        wy: at[1],
        x: (Math.random() - 0.5) * spread,
        y: 0,
        top: -(22 + Math.random() * 18),
        at: now + 500 + i * 340 + Math.random() * 200,
        ramp: FIREWORK_RAMPS[i % FIREWORK_RAMPS.length] as Ramp,
      });
  }

  private float(at: [number, number], lift: number, text: string, colour: string, icon: string | null): void {
    if (this.floaters.length >= FLOAT_MAX) this.floaters.shift();
    this.floaters.push({ wx: at[0], wy: at[1], lift, text, colour, icon, born: performance.now() });
  }

  /** Coins from a bubble at world point `at` to the counter. */
  private fly(at: [number, number], coins: Decimal): void {
    const cv = this.canvas;
    const bz = this.bubbleScale(this.host.ratio());
    const [sx, sy] = worldToScreen(this.host.camera, cv.width, cv.height, at[0], at[1]);
    this.launch(sx, sy - 7 * bz, 6 * bz, 6 * bz, coins, COINS_PER_POP);
  }

  /** Coins earned while the player was away fly to the counter from around a point on screen, in CSS pixels. */
  shower(x: number, y: number, coins: Decimal): void {
    const k = this.host.ratio();
    this.launch(x * k, y * k, 260 * k, 40 * k, coins, COINS_PER_SHOWER);
  }

  /** Send `count` coins to the counter from around (x, y) in canvas pixels; the counter shows them as they land. */
  private launch(x: number, y: number, spreadX: number, spreadY: number, coins: Decimal, count: number): void {
    const k = this.host.ratio();
    const share = coins.div(count);
    const now = performance.now();
    this.held = this.held.plus(coins);
    for (let i = 0; i < count; i++) {
      const x0 = x + (Math.random() - 0.5) * spreadX;
      const y0 = y + (Math.random() - 0.5) * spreadY;
      this.coins.push({
        x0,
        y0,
        // The curve first throws the coin up and a little aside, then pulls it in to the counter.
        cx: x0 + (Math.random() - 0.5) * 140 * k,
        cy: y0 - (30 + Math.random() * 60) * k,
        born: now + i * COIN_STAGGER,
        ms: COIN_MS + Math.random() * 140,
        share,
      });
    }
  }

  /** A ring of sparks around a world point. */
  private sparkle(wx: number, wy: number, ramp: Ramp, count: number, speed: number): void {
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const v = speed * (0.75 + Math.random() * 0.4);
      this.sparks.push({
        wx,
        wy,
        x: 0,
        y: -4,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        born: now,
        life: 700 + Math.random() * 400,
        ramp,
        drag: 0.25,
        fall: 10,
        big: true,
        twinkle: -1,
      });
    }
  }

  // ── where things are ───────────────────────────────────────────────────────────────────

  private sprite(def: BuildingDef, variant: number): Sprite | undefined {
    return this.host.art.sprites.get(def.variants[variant % def.variants.length] as string);
  }

  /**
   * The world point above a building where its bubble's tip goes: the middle of its sprite, a little below the
   * top (well into a flat field), as in the art reference. `into` overrides how far below the top.
   */
  private anchor(city: City, id: number, into?: number): [number, number] | null {
    const e = city.world.entities;
    if (id < 0 || !e.alive(id)) return null;
    const def = BUILDINGS[e.def[id] as number] as BuildingDef;
    const s = this.sprite(def, e.variant[id] as number);
    const w = s?.w ?? def.fw * TS;
    return [
      (e.x[id] as number) * TS + (s?.ax ?? 0) + w / 2,
      (e.y[id] as number) * TS + (s?.ay ?? 0) + (into ?? (def.flat ? 14 : 4)),
    ];
  }

  private widthOf(city: City, id: number): number {
    const e = city.world.entities;
    const def = BUILDINGS[e.def[id] as number] as BuildingDef;
    return this.sprite(def, e.variant[id] as number)?.w ?? def.fw * TS;
  }

  /** Canvas pixels per bubble pixel: the world's zoom, never below the interface's 2 CSS pixels. */
  private bubbleScale(k: number): number {
    return Math.max(this.host.camera.zoom, Math.round(UI_SCALE * k));
  }

  // ── drawing ────────────────────────────────────────────────────────────────────────────

  /** Draw a frame. `w` and `h` are the world canvas's size in canvas pixels; `now` is the frame's time. */
  frame(now: number, w: number, h: number): void {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    for (const c of [this.canvas, this.top])
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
        this.drawn = this.drawnTop = true;
      }
    this.drawWorld(now, dt);
    this.drawTop(now, dt);
  }

  private drawWorld(now: number, dt: number): void {
    const city = this.host.city();
    const eco = city.economy;
    const e = city.world.entities;
    const g = this.g;
    const cam = this.host.camera;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const k = this.host.ratio();
    const bz = this.bubbleScale(k);

    // The fields on screen, and the homes that could evolve, looked for once a second among the buildings the
    // economy was told are on screen.
    if (now - this.fieldsAt > 1000) {
      this.fieldsAt = now;
      this.fields.length = 0;
      this.homes.length = 0;
      let homes = 0;
      for (const id of eco.visible) {
        const d = e.def[id] as number;
        if ((BUILDINGS[d] as BuildingDef).grow) {
          if (this.fields.length < FIELDS_MAX) this.fields.push(id);
        } else if ((EVOLVES_TO[d] as number) >= 0 && homes < HOMES_SCANNED && this.homes.length < UP_MAX) {
          homes++;
          if (evolveProblem(city, id) === null) this.homes.push(id);
        }
        if (this.fields.length >= FIELDS_MAX && (homes >= HOMES_SCANNED || this.homes.length >= UP_MAX)) break;
      }
    }
    const shown: [wx: number, wy: number, bubble: number, field: number, home: number][] = [];
    for (const b of eco.bubbles.values()) {
      const at = this.anchor(city, b.entity);
      if (at) shown.push([at[0], at[1], b.key, -1, -1]);
    }
    let wheat = 0;
    for (const id of this.fields) {
      if (wheat >= WHEAT_MAX) break;
      if (!e.alive(id) || !eco.stage(id).ripe) continue;
      const at = this.anchor(city, id);
      if (!at) continue;
      shown.push([at[0], at[1], -1, id, -1]);
      wheat++;
    }
    // A home's arrow goes as soon as it cannot evolve any more, and gives way to a coin bubble over the same home.
    for (const id of this.homes) {
      if (!e.alive(id) || (EVOLVES_TO[e.def[id] as number] as number) < 0 || evolveProblem(city, id) !== null) continue;
      let covered = false;
      for (const b of eco.bubbles.values()) if (b.entity === id) covered = true;
      const at = covered ? null : this.anchor(city, id);
      if (at) shown.push([at[0], at[1], -1, -1, id]);
    }

    this.updateSparks(now, dt);
    while (this.floaters.length && now - (this.floaters[0] as Floater).born > FLOAT_MS) this.floaters.shift();
    const busy = shown.length > 0 || this.floaters.length > 0 || this.sparks.length > 0 || this.rockets.length > 0;
    this.rects = [];
    if (!busy && !this.drawn) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, W, H);
    this.drawn = busy;
    if (!busy) return;
    g.imageSmoothingEnabled = false;

    // Sparks and rockets, in effect pixels around their world point.
    for (const s of this.sparks) {
      const q = (now - s.born) / s.life;
      if (q < 0) continue;
      const [ax, ay] = worldToScreen(cam, W, H, s.wx, s.wy);
      // A firework spark dies twinkling, on and off on a beat of its own; the others fade.
      if (s.twinkle >= 0) {
        if (q > 0.55 && (Math.floor((now - s.born) / 70) + s.twinkle) & 1) continue;
      } else g.globalAlpha = q < 0.6 ? 1 : 1 - (q - 0.6) / 0.4;
      g.fillStyle = (q < 0.1 ? s.ramp[5] : q < 0.35 ? s.ramp[4] : q < 0.65 ? s.ramp[3] : s.ramp[2]) as string;
      // Two pixels while it is fresh, then one, like the smoke puffs of the art bible.
      const size = s.big && q < 0.3 ? 2 : 1;
      g.fillRect(Math.round(ax) + Math.round(s.x) * bz, Math.round(ay) + Math.round(s.y) * bz, size * bz, size * bz);
    }
    g.globalAlpha = 1;
    for (const r of this.rockets) {
      if (now < r.at) continue;
      const [ax, ay] = worldToScreen(cam, W, H, r.wx, r.wy);
      g.fillStyle = PAL.gold[5];
      g.fillRect(Math.round(ax) + Math.round(r.x) * bz, Math.round(ay) + Math.round(r.y) * bz, bz, bz);
    }

    // Bubbles, the lower ones in front. The bob is whole pixels, as the art bible asks.
    shown.sort((a, b) => a[1] - b[1]);
    const t = now / 1000;
    const coin = this.host.art.sprites.get('bubble.coin');
    const grain = this.host.art.sprites.get('bubble.wheat');
    const up = this.host.art.sprites.get('bubble.up');
    for (const [wx, wy, key, field, home] of shown) {
      const s = key >= 0 ? coin : field >= 0 ? grain : up;
      if (!s) continue;
      const [sx, sy] = worldToScreen(cam, W, H, wx, wy);
      const bob = Math.round(Math.sin(t * 3.2 + (key >= 0 ? key : field >= 0 ? field : home) * 1.7) * 1.4);
      const x = Math.round(sx - 8 * bz);
      const y = Math.round(sy) + (bob - 14) * bz;
      g.drawImage(s.c, x, y, s.w * bz, s.h * bz);
      this.rects.push({ x: x - 4 * bz, y: y - 4 * bz, w: (s.w + 8) * bz, h: (s.h + 8) * bz, bubble: key, field, home });
    }

    // Numbers, with the pixel font at 1, 2 or 3 of the interface's pixels by zoom.
    const zc = cam.zoom / k;
    const fz = Math.max(1, Math.round(k * (zc <= 1 ? 1 : zc <= 3 ? 2 : 3)));
    for (const f of this.floaters) {
      const q = (now - f.born) / FLOAT_MS;
      const rise = (1 - (1 - q) ** 3) * FLOAT_RISE + f.lift;
      const [sx, sy] = worldToScreen(cam, W, H, f.wx, f.wy);
      // An icon alone (a need brought to a home) has no number beside it, and is drawn at the bubbles' scale: at the
      // number's size it was lost beside the houses it rose over.
      const c = f.text ? this.text(f.text, f.colour, fz) : null;
      const cw = c?.width ?? 0;
      const icon = f.icon ? this.host.art.sprites.get(f.icon) : undefined;
      const iz = c ? fz : bz;
      const iw = icon ? (c ? 11 : 10) * iz : 0;
      const x = Math.round(sx - (cw + iw) / 2);
      const y = Math.round(sy - rise * bz) - 10 * iz;
      if (x > W || y > H || x + cw + iw < 0 || y + 15 * iz < 0) continue;
      g.globalAlpha = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3;
      if (icon) g.drawImage(icon.c, x, y + 3 * iz, 10 * iz, 10 * iz);
      if (c) g.drawImage(c, x + iw, y);
    }
    g.globalAlpha = 1;
  }

  private updateSparks(now: number, dt: number): void {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i] as Rocket;
      if (now < r.at) continue;
      r.y -= 80 * dt;
      // A short trail of falling sparks behind it.
      if (Math.random() < 0.7)
        this.sparks.push({
          wx: r.wx,
          wy: r.wy,
          x: r.x,
          y: r.y + 1,
          vx: 0,
          vy: 6,
          born: now,
          life: 260,
          ramp: PAL.gold,
          drag: 1,
          fall: 0,
          big: false,
          twinkle: -1,
        });
      if (r.y > r.top) continue;
      this.rockets.splice(i, 1);
      // A full burst: two of three sparks make the shell in the rocket's colour, the rest fill it in gold.
      const top = 58 + Math.random() * 12;
      for (let j = 0; j < SPARKS_PER_ROCKET; j++) {
        const shell = j % 3 !== 0;
        const a = Math.random() * Math.PI * 2;
        const v = top * (shell ? 0.85 + Math.random() * 0.15 : 0.3 + Math.random() * 0.5);
        this.sparks.push({
          wx: r.wx,
          wy: r.wy,
          x: r.x,
          y: r.y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          born: now,
          life: 1300 + Math.random() * 600,
          ramp: shell ? r.ramp : PAL.gold,
          drag: 0.3,
          fall: 12,
          big: shell,
          twinkle: j & 1,
        });
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i] as Spark;
      if (now - s.born > s.life) {
        this.sparks[i] = this.sparks[this.sparks.length - 1] as Spark;
        this.sparks.pop();
        continue;
      }
      const keep = s.drag ** dt;
      s.vx *= keep;
      s.vy = s.vy * keep + s.fall * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
  }

  private drawTop(now: number, dt: number): void {
    const g = this.gTop;
    const W = this.top.width;
    const H = this.top.height;
    const k = this.host.ratio();
    const p = Math.round(UI_SCALE * k);
    const pc = Math.max(this.host.camera.zoom, Math.round(CONFETTI_SCALE * k));
    const busy = this.coins.length > 0 || this.confetti.length > 0;
    if (!busy && !this.drawnTop) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, W, H);
    this.drawnTop = busy;
    if (!busy) return;
    g.imageSmoothingEnabled = false;
    const snap = (v: number): number => Math.round(v / p) * p;

    // Confetti: 2 pixels tall, 1 and 2 wide in turn as it flutters (art bible section 12).
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i] as Piece;
      const age = now - c.born;
      if (age < 0) continue;
      if (age > c.life || c.y > H + 4 * pc) {
        this.confetti[i] = this.confetti[this.confetti.length - 1] as Piece;
        this.confetti.pop();
        continue;
      }
      c.vy = Math.min(c.vy + 40 * k * dt, 150 * k);
      c.x += (c.vx + Math.sin((age / 1000) * c.sway + c.phase) * 45 * k) * dt;
      c.y += c.vy * dt;
      const q = age / c.life;
      g.globalAlpha = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3;
      g.fillStyle = c.colour;
      g.fillRect(
        Math.round(c.x / pc) * pc,
        Math.round(c.y / pc) * pc,
        (Math.floor((age / 1000) * 12) & 1 ? 2 : 1) * pc,
        2 * pc,
      );
    }
    g.globalAlpha = 1;

    // Coins on their way to the counter.
    const icon = this.host.art.sprites.get('icon.coin');
    const end = this.host.counter();
    const x1 = end ? end[0] * k : W / 2;
    const y1 = end ? end[1] * k : 0;
    let landed = false;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i] as Coin;
      const q = (now - c.born) / c.ms;
      if (q < 0) continue;
      if (q >= 1) {
        this.coins.splice(i, 1);
        this.held = this.coins.length ? this.held.minus(c.share).max(0) : ZERO;
        landed = true;
        continue;
      }
      // Slow out of the bubble, fast into the counter.
      const u = q * q;
      const x = (1 - u) * (1 - u) * c.x0 + 2 * (1 - u) * u * c.cx + u * u * x1;
      const y = (1 - u) * (1 - u) * c.y0 + 2 * (1 - u) * u * c.cy + u * u * y1;
      if (icon) g.drawImage(icon.c, snap(x - 5 * p), snap(y - 5 * p), icon.w * p, icon.h * p);
    }
    if (landed) this.host.landed();
  }

  /** Outlined pixel text, as the art reference draws it, made once per text, colour and size. */
  private text(text: string, colour: string, fz: number): HTMLCanvasElement {
    const key = `${fz}|${colour}|${text}`;
    let c = this.texts.get(key);
    if (c) return c;
    if (this.texts.size > 300) this.texts.clear();
    const font = `${(56 / 3) * fz}px "Jersey 10", monospace`;
    this.g.font = font;
    const w = Math.ceil(this.g.measureText(text).width / fz) * fz + 4 * fz;
    c = document.createElement('canvas');
    c.width = w;
    c.height = 15 * fz;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.font = font;
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'miter';
    g.miterLimit = 3;
    g.lineWidth = 2 * fz;
    g.strokeStyle = PAL.ink;
    g.strokeText(text, 2 * fz, 12 * fz);
    g.fillStyle = PAL.ink;
    g.fillText(text, 2 * fz, 13 * fz);
    g.fillStyle = colour;
    g.fillText(text, 2 * fz, 12 * fz);
    if (this.fontReady) this.texts.set(key, c);
    return c;
  }
}
