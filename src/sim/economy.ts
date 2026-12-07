// The economy of one city (docs/ECONOMY.md, docs/ARCHITECTURE.md section 5).
//
// Output of a building = base × type multiplier × local multiplier × global multiplier. The economy never adds up
// buildings one by one: for each type it keeps how many there are and the sum of their local multipliers, and a
// tick multiplies those sums. A building's local multiplier depends on its spot (a road beside it, decorations and
// residents nearby). When something is placed or removed, only the buildings within reach of it are looked at
// again, through the world's listener, so the cost of a change is the size of its neighbourhood and the cost of a
// tick is the number of building types.
import { D, type Decimal, ZERO } from '../core/decimal';
import { hash2, type Stream } from '../core/rng';
import { BUILDINGS, type BuildingDef, produces } from '../data/buildings';
import { ROAD_BONUS } from '../data/covers';
import { ECONOMY } from '../data/economy';
import { type RankDef, rankDef } from '../data/ranks';
import { UPGRADES, type UpgradeDef, upgradeDef } from '../data/upgrades';
import { PointGrid } from './auras';
import { Modifiers } from './modifiers';
import { Scheduler, type Timer } from './scheduler';
import type { World, WorldListener } from './world/world';

const N = BUILDINGS.length;
const BUILDING_INDEX = new Map(BUILDINGS.map((d, i) => [d.id, i]));
const TPS = ECONOMY.ticksPerSecond;
const MS_PER_TICK = 1000 / TPS;
/** Tiles around a footprint whose decorations count for its Beauty. */
export const BEAUTY_RADIUS = 3;
/** The widest customer radius of any shop: how far a change of residents can reach. */
const CUSTOMER_REACH = Math.max(0, ...BUILDINGS.map((d) => d.customers?.radius ?? 0));
/** How far the top-left tile of a shop with customers can lie from its far edge: its widest footprint, less one. */
const SHOP_SPAN = Math.max(0, ...BUILDINGS.map((d) => (d.customers ? Math.max(d.fw, d.fh) - 1 : 0)));
/** Input within this long counts as being at the game: bubbles appear only then. */
const ATTENDED_MS = 3 * 60_000;
const HOUR_MS = 3_600_000;

/** How many count milestones a type has reached with `n` buildings. */
export function milestonesAt(n: number): number {
  const m = ECONOMY.milestones;
  let k = 0;
  for (const at of m.at) if (n >= at) k++;
  const last = m.at[m.at.length - 1] as number;
  if (n > last) k += Math.floor((n - last) / m.every);
  return k;
}

/** The count of the next milestone above `n`. */
export function nextMilestone(n: number): number {
  const m = ECONOMY.milestones;
  for (const at of m.at) if (n < at) return at;
  const last = m.at[m.at.length - 1] as number;
  return last + (Math.floor((n - last) / m.every) + 1) * m.every;
}

/** The Beauty bonus for so many Beauty points: the first decorations count most, the total stays below the cap. */
export const beautyBonus = (points: number): number =>
  points <= 0 ? 0 : ECONOMY.beauty.cap * (1 - Math.exp(-points / ECONOMY.beauty.scale));

/** What a building's own spot gives it. Each is a bonus: 0.25 is +25%. */
export interface LocalTerms {
  road: number;
  beauty: number;
  /** Beauty points around it, before the diminishing curve. */
  beautyPoints: number;
  customers: number;
  /** Residents within the shop's reach. */
  residents: number;
}

export interface Bubble {
  readonly key: number;
  readonly entity: number;
  readonly value: Decimal;
  /** World time it appeared, in milliseconds. */
  readonly born: number;
}

/** What happened in the economy that the interface may want to show. */
export type EconomyEvent =
  | { readonly kind: 'pop' | 'burst'; readonly entity: number; readonly coins: Decimal }
  | { readonly kind: 'harvest'; readonly entity: number; readonly food: Decimal }
  | { readonly kind: 'milestone'; readonly def: number; readonly count: number; readonly entity: number }
  | { readonly kind: 'upgrade'; readonly upgrade: string }
  | { readonly kind: 'rank'; readonly rank: number };

/** How far a city is from its next rank. */
export interface RankGoal {
  readonly rank: number;
  readonly def: RankDef;
  readonly population: number;
  readonly needs: readonly { readonly building: string; readonly count: number; readonly have: number }[];
  readonly ready: boolean;
}

/** What a city earned while nobody was at it. */
export interface AwayEarnings {
  /** Time away, and the part of it that counted, in milliseconds. */
  readonly awayMs: number;
  readonly countedMs: number;
  readonly coins: Decimal;
  readonly food: Decimal;
}

export class Economy implements WorldListener {
  coins: Decimal = D(ECONOMY.startCoins);
  /** Coins earned in all, by every means. */
  earned: Decimal = ZERO;
  food: Decimal = ZERO;
  /** City Rank, counted from 1 (Hamlet). */
  rank = 1;
  readonly upgrades = new Set<string>();
  readonly mods = new Modifiers();
  readonly scheduler = new Scheduler();
  /** Per building type: how many stand, and the sum of their local multipliers. */
  readonly count = new Int32Array(N);
  readonly sumLocal = new Float64Array(N);
  /** Per entity: its local multiplier (0 for buildings that produce nothing). */
  local = new Float64Array(256);
  /** Beauty points of decorations, on their tiles. */
  readonly beauty = new PointGrid();
  /** Citizens of homes, on the middle tile of each home. */
  readonly residents = new PointGrid();
  population = 0;
  /** The share of the market stalls' Food demand met in the last tick, 0 to 1. */
  stocked = 1;
  /** World time of the player's last input. */
  lastInput = 0;
  /** Entities on screen that may get a bubble; the interface keeps this up to date. */
  visible: readonly number[] = [];
  readonly bubbles = new Map<number, Bubble>();
  /** News for the interface, oldest first. The interface takes them. */
  readonly events: EconomyEvent[] = [];

  private readonly world: World;
  private readonly random: Stream;
  private listening = true;
  private dirty = true;
  private seenMods = -1;
  private readonly typeMult: Decimal[] = Array.from({ length: N }, () => D(1));
  private global = D(1);
  private rateCoins = ZERO;
  private rateStock = ZERO;
  private foodMade = ZERO;
  private foodUse = 0;
  private nextBubble = 1;
  private readonly seen = new Set<number>();
  private readonly near: number[] = [];

  constructor(world: World, random: Stream) {
    this.world = world;
    this.random = random;
    this.scheduler.in(ECONOMY.bubbles.every * TPS, 'bubble.spawn');
  }

  // ── what things cost ─────────────────────────────────────────────────────────────────────

  /** The price of the next building of a type: base × growth ^ owned. */
  price(def: number): Decimal {
    const c = (BUILDINGS[def] as BuildingDef).cost;
    if (!c) return ZERO;
    return c.growth === 1
      ? D(c.base)
      : D(c.growth)
          .pow(this.count[def] as number)
          .times(c.base);
  }

  /** What demolishing one gives back: exactly what the last one cost. */
  refund(def: number): Decimal {
    const c = (BUILDINGS[def] as BuildingDef).cost;
    const n = this.count[def] as number;
    if (!c || n <= 0) return ZERO;
    return c.growth === 1
      ? D(c.base)
      : D(c.growth)
          .pow(n - 1)
          .times(c.base);
  }

  /** The price of the next land plot, after `bought` plots. */
  landPrice(bought: number): Decimal {
    return D(ECONOMY.land.growth).pow(bought).times(ECONOMY.land.base);
  }

  canAfford(amount: Decimal): boolean {
    return this.coins.gte(amount);
  }

  /** Take coins (negative to give them). */
  pay(amount: Decimal): void {
    this.coins = this.coins.minus(amount);
  }

  // ── multipliers ──────────────────────────────────────────────────────────────────────────

  private refresh(): void {
    if (this.mods.version !== this.seenMods) {
      this.seenMods = this.mods.version;
      for (let d = 0; d < N; d++) this.typeMult[d] = this.mods.factor(`output.${(BUILDINGS[d] as BuildingDef).id}`);
      this.global = this.mods.factor('output');
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.dirty = false;
    let coins = ZERO;
    let stock = ZERO;
    let food = ZERO;
    let use = 0;
    for (let d = 0; d < N; d++) {
      const n = this.count[d] as number;
      if (!n) continue;
      const def = BUILDINGS[d] as BuildingDef;
      const m = (this.typeMult[d] as Decimal).times(this.global).times(this.sumLocal[d] as number);
      const base = coinBase(def);
      if (base > 0) {
        const r = m.times(base);
        coins = coins.plus(r);
        if (def.stock) stock = stock.plus(r);
      }
      if (def.makes) food = food.plus(m.times(def.makes.perSecond));
      if (def.stock) use += def.stock.use * n;
    }
    this.rateCoins = coins;
    this.rateStock = stock;
    this.foodMade = food;
    this.foodUse = use;
  }

  /** The type multiplier: type upgrades and count milestones. */
  typeFactor(def: number): Decimal {
    this.refresh();
    return this.typeMult[def] as Decimal;
  }

  /** The global multiplier: City Rank, and later skills, council, policies and the rest. */
  globalFactor(): Decimal {
    this.refresh();
    return this.global;
  }

  /** Coins per second with the market stalls stocked as they are now. */
  income(): Decimal {
    this.refresh();
    return this.rateCoins.plus(this.rateStock.times(this.stocked));
  }

  /** Food made and used per second. */
  foodRates(): { made: Decimal; used: number } {
    this.refresh();
    return { made: this.foodMade, used: this.foodUse };
  }

  /** Coins per second of one building, as it stands now. */
  incomeOf(id: number): Decimal {
    const e = this.world.entities;
    if (!e.alive(id)) return ZERO;
    const d = e.def[id] as number;
    const def = BUILDINGS[d] as BuildingDef;
    const base = coinBase(def);
    if (base <= 0) return ZERO;
    const stock = def.stock ? 1 + this.stocked : 1;
    return this.typeFactor(d)
      .times(this.global)
      .times(base * (this.local[id] as number) * stock);
  }

  /** Food one field gives per growth cycle, as it stands now. */
  harvestOf(id: number): Decimal {
    const e = this.world.entities;
    if (!e.alive(id)) return ZERO;
    const d = e.def[id] as number;
    const def = BUILDINGS[d] as BuildingDef;
    if (!def.makes || !def.grow) return ZERO;
    const cycle = def.grow.frames * def.grow.stageSeconds;
    return this.typeFactor(d)
      .times(this.global)
      .times(def.makes.perSecond * cycle * (this.local[id] as number));
  }

  // ── the spot a building stands on ────────────────────────────────────────────────────────

  /** What a building's spot gives it, for its local multiplier and the breakdown on the selection card. */
  terms(def: BuildingDef, x: number, y: number): LocalTerms {
    const w = this.world;
    let road = 0;
    for (let i = 0; i < def.fw; i++) {
      road = Math.max(
        road,
        ROAD_BONUS[w.peekCover(x + i, y - 1)] ?? 0,
        ROAD_BONUS[w.peekCover(x + i, y + def.fh)] ?? 0,
      );
    }
    for (let j = 0; j < def.fh; j++) {
      road = Math.max(
        road,
        ROAD_BONUS[w.peekCover(x - 1, y + j)] ?? 0,
        ROAD_BONUS[w.peekCover(x + def.fw, y + j)] ?? 0,
      );
    }
    const R = BEAUTY_RADIUS;
    const beautyPoints = this.beauty.sum(x - R, y - R, x + def.fw - 1 + R, y + def.fh - 1 + R);
    let residents = 0;
    let customers = 0;
    const c = def.customers;
    if (c) {
      residents = this.residents.sum(x - c.radius, y - c.radius, x + def.fw - 1 + c.radius, y + def.fh - 1 + c.radius);
      customers = Math.min(c.cap, (residents / c.per) * c.step);
    }
    return { road, beauty: beautyBonus(beautyPoints), beautyPoints, customers, residents };
  }

  /** A building's local multiplier at a spot: (1 + road) × (1 + Beauty) × (1 + customers). */
  localAt(def: BuildingDef, x: number, y: number): number {
    if (!produces(def)) return 0;
    const t = this.terms(def, x, y);
    return (1 + t.road) * (1 + t.beauty) * (1 + t.customers);
  }

  private localOf(id: number): number {
    const e = this.world.entities;
    return this.localAt(BUILDINGS[e.def[id] as number] as BuildingDef, e.x[id] as number, e.y[id] as number);
  }

  /** Look at one building's spot again. */
  private recompute(id: number): void {
    const e = this.world.entities;
    if (!e.alive(id)) return;
    const d = e.def[id] as number;
    if (!produces(BUILDINGS[d] as BuildingDef)) return;
    const was = this.local[id] as number;
    const now = this.localOf(id);
    if (now === was) return;
    this.local[id] = now;
    this.sumLocal[d] = (this.sumLocal[d] as number) + now - was;
    this.dirty = true;
  }

  /** Look again at every building with a tile in a rectangle, except one. */
  private around(x0: number, y0: number, x1: number, y1: number, except: number, shopsOnly: boolean): void {
    const w = this.world;
    const e = w.entities;
    const seen = this.seen;
    seen.clear();
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const id = w.peekOccupant(x, y);
        if (id < 0 || id === except || seen.has(id)) continue;
        seen.add(id);
        if (shopsOnly && !(BUILDINGS[e.def[id] as number] as BuildingDef).customers) continue;
        this.recompute(id);
      }
  }

  /**
   * When a field without a planting time was sown. One just put up is sown now. One that was there already (put
   * back by undo, read from a save of before fields grew, built by a test scene) gets a time of its own within its
   * cycle, so the fields of a town do not all ripen together. Planting times are whole milliseconds, like the clock
   * the GPU counts growth with, so that the stage drawn is the stage the economy sees, even at a stage's edge.
   */
  private sown(id: number, grow: { frames: number; stageSeconds: number }): number {
    const e = this.world.entities;
    const now = Math.floor(this.world.now);
    if (Number.isFinite(e.born[id] as number)) return now;
    return now - Math.floor(hash2(e.x[id] as number, e.y[id] as number, 51) * grow.frames * grow.stageSeconds * 1000);
  }

  /** Whether the residents of home `id` count as customers of at least one shop (the rule of `terms`). */
  nearShop(id: number): boolean {
    const w = this.world;
    const e = w.entities;
    const [cx, cy] = this.centre(id, BUILDINGS[e.def[id] as number] as BuildingDef);
    const r = CUSTOMER_REACH;
    for (const s of w.entitiesInRect(cx - r - SHOP_SPAN, cy - r - SHOP_SPAN, cx + r, cy + r, this.near)) {
      const def = BUILDINGS[e.def[s] as number] as BuildingDef;
      const c = def.customers;
      if (!c) continue;
      const x = e.x[s] as number;
      const y = e.y[s] as number;
      if (
        cx >= x - c.radius &&
        cx <= x + def.fw - 1 + c.radius &&
        cy >= y - c.radius &&
        cy <= y + def.fh - 1 + c.radius
      )
        return true;
    }
    return false;
  }

  /** The tile a building's residents or Beauty count on: the middle of its footprint. */
  private centre(id: number, def: BuildingDef): [number, number] {
    const e = this.world.entities;
    return [(e.x[id] as number) + (def.fw >> 1), (e.y[id] as number) + (def.fh >> 1)];
  }

  // ── the world's news ─────────────────────────────────────────────────────────────────────

  placed(id: number): void {
    if (!this.listening) return;
    const e = this.world.entities;
    const d = e.def[id] as number;
    const def = BUILDINGS[d] as BuildingDef;
    if (def.grow && Number.isNaN(e.planted[id] as number)) e.planted[id] = this.sown(id, def.grow);
    this.addSources(id, def, 1);
    if (id >= this.local.length) {
      const bigger = new Float64Array(Math.max(id + 1, this.local.length * 2));
      bigger.set(this.local);
      this.local = bigger;
    }
    const local = this.localOf(id);
    this.local[id] = local;
    this.sumLocal[d] = (this.sumLocal[d] as number) + local;
    this.counted(d, 1, id);
  }

  removing(id: number): void {
    if (!this.listening) return;
    const e = this.world.entities;
    const d = e.def[id] as number;
    const def = BUILDINGS[d] as BuildingDef;
    this.sumLocal[d] = (this.sumLocal[d] as number) - (this.local[id] as number);
    this.local[id] = 0;
    this.addSources(id, def, -1, id);
    this.counted(d, -1);
    for (const [key, b] of this.bubbles) if (b.entity === id) this.bubbles.delete(key);
  }

  covered(tx: number, ty: number): void {
    if (!this.listening) return;
    const w = this.world;
    for (const [x, y] of [
      [tx, ty - 1],
      [tx + 1, ty],
      [tx, ty + 1],
      [tx - 1, ty],
    ] as const) {
      const id = w.peekOccupant(x, y);
      if (id >= 0) this.recompute(id);
    }
  }

  /** Add (sign 1) or take away (sign -1) what a building gives its neighbours, and tell those neighbours. */
  private addSources(id: number, def: BuildingDef, sign: 1 | -1, except = -1): void {
    if (def.home) {
      const [cx, cy] = this.centre(id, def);
      this.population += sign * def.home.citizens;
      this.residents.add(cx, cy, sign * def.home.citizens);
      const r = CUSTOMER_REACH;
      if (r > 0) this.around(cx - r, cy - r, cx + r, cy + r, except, true);
    }
    if (def.beauty) {
      const [cx, cy] = this.centre(id, def);
      this.beauty.add(cx, cy, sign * def.beauty.points);
      const r = BEAUTY_RADIUS;
      this.around(cx - r, cy - r, cx + r, cy + r, except, false);
    }
  }

  /** A type's count changed, by building `id` coming or going: its count milestones may have too. */
  private counted(d: number, by: 1 | -1, id = -1): void {
    const before = this.count[d] as number;
    const after = before + by;
    this.count[d] = after;
    if (after === 0) this.sumLocal[d] = 0;
    this.dirty = true;
    const k = milestonesAt(after);
    if (k !== milestonesAt(before)) {
      this.setMilestones(d, k);
      if (by > 0) this.events.push({ kind: 'milestone', def: d, count: after, entity: id });
    }
  }

  private setMilestones(d: number, k: number): void {
    const def = BUILDINGS[d] as BuildingDef;
    this.mods.set(
      `milestone:${def.id}`,
      k > 0 ? [{ stat: `output.${def.id}`, op: 'mul', value: ECONOMY.milestones.factor ** k }] : [],
    );
  }

  /** Stop listening, while a save is put back building by building. `rebuild` starts again. */
  suspend(): void {
    this.listening = false;
  }

  /** Work everything out from scratch: after loading, once. Costs one pass over the city. */
  rebuild(): void {
    this.listening = true;
    this.count.fill(0);
    this.sumLocal.fill(0);
    this.beauty.clear();
    this.residents.clear();
    this.population = 0;
    const e = this.world.entities;
    if (this.local.length < e.span) this.local = new Float64Array(Math.max(256, e.span));
    else this.local.fill(0);
    for (let id = 0; id < e.span; id++) {
      if (!e.alive(id)) continue;
      const d = e.def[id] as number;
      const def = BUILDINGS[d] as BuildingDef;
      this.count[d] = (this.count[d] as number) + 1;
      const [cx, cy] = this.centre(id, def);
      if (def.home) {
        this.population += def.home.citizens;
        this.residents.add(cx, cy, def.home.citizens);
      }
      if (def.beauty) this.beauty.add(cx, cy, def.beauty.points);
      if (def.grow && Number.isNaN(e.planted[id] as number)) e.planted[id] = this.sown(id, def.grow);
    }
    for (let id = 0; id < e.span; id++) {
      if (!e.alive(id)) continue;
      const local = this.localOf(id);
      this.local[id] = local;
      const d = e.def[id] as number;
      this.sumLocal[d] = (this.sumLocal[d] as number) + local;
    }
    for (let d = 0; d < N; d++) this.setMilestones(d, milestonesAt(this.count[d] as number));
    this.bubbles.clear();
    this.dirty = true;
    // How well the stalls are stocked is not saved: work it out as the next tick would, without using any Food.
    this.refresh();
    const need = this.foodUse / TPS;
    this.stocked = need > 0 ? Math.min(1, this.food.plus(this.foodMade.div(TPS)).div(need).toNumber()) : 1;
  }

  // ── rank and upgrades ────────────────────────────────────────────────────────────────────

  /** The next City Rank and how far the city is from it, or null at the top. */
  nextRank(): RankGoal | null {
    const def = rankDef(this.rank + 1);
    if (!def) return null;
    const needs = def.needs.map((n) => ({ ...n, have: this.count[BUILDING_INDEX.get(n.building) ?? -1] ?? 0 }));
    const ready = this.population >= def.population && needs.every((n) => n.have >= n.count);
    return { rank: this.rank + 1, def, population: this.population, needs, ready };
  }

  /** Rise to the next rank, if the city has everything it needs. True if it did. */
  claimRank(): boolean {
    if (!this.nextRank()?.ready) return false;
    this.setRank(this.rank + 1);
    this.events.push({ kind: 'rank', rank: this.rank });
    return true;
  }

  setRank(rank: number): void {
    this.rank = rank;
    this.mods.set('rank', rank > 1 ? [{ stat: 'output', op: 'mul', value: ECONOMY.rankFactor ** (rank - 1) }] : []);
  }

  /** Apply an upgrade the city owns (bought now, or read from a save). */
  applyUpgrade(u: UpgradeDef): void {
    this.upgrades.add(u.id);
    this.mods.set(`upgrade:${u.id}`, [{ stat: `output.${u.building}`, op: 'mul', value: u.factor }]);
  }

  /** The upgrades on offer: for each type, its next tier, once the city owns enough of that type. */
  offered(): UpgradeDef[] {
    const out: UpgradeDef[] = [];
    for (const u of UPGRADES) {
      if (this.upgrades.has(u.id)) continue;
      if (u.tier > 1 && !this.upgrades.has(`${u.building}.${u.tier - 1}`)) continue;
      const d = BUILDING_INDEX.get(u.building) ?? -1;
      if (d < 0 || (this.count[d] as number) < u.own) continue;
      out.push(u);
    }
    return out;
  }

  /** Buy an upgrade on offer. Returns why not, or null when it is bought. */
  buyUpgrade(id: string): 'coins' | 'nothing' | null {
    const u = upgradeDef(id);
    if (!u || !this.offered().some((o) => o.id === id)) return 'nothing';
    const cost = D(u.cost);
    if (!this.canAfford(cost)) return 'coins';
    this.pay(cost);
    this.applyUpgrade(u);
    this.events.push({ kind: 'upgrade', upgrade: id });
    return null;
  }

  // ── time ─────────────────────────────────────────────────────────────────────────────────

  /** The player did something. */
  attend(now: number): void {
    this.lastInput = now;
  }

  /** Whether the player is at the game. */
  attended(now: number): boolean {
    return now - this.lastInput < ATTENDED_MS;
  }

  /** The share of income an open game earns now: all of it, until 2 hours pass without input. */
  private share(now: number): number {
    return now - this.lastInput > ECONOMY.idle.graceHours * HOUR_MS ? ECONOMY.idle.rate : 1;
  }

  /** One tick of the simulation: a tenth of a second at the game. */
  tick(): void {
    this.refresh();
    const dt = this.share(this.world.now) / TPS;
    const gain = this.feed(dt);
    this.coins = this.coins.plus(gain);
    this.earned = this.earned.plus(gain);
    this.scheduler.advance(this.scheduler.tick + 1, (t) => this.fire(t));
  }

  /**
   * Let `seconds` of full income pass for Food: the fields' harvest joins the store, the market stalls take what
   * they need while it lasts. Sets how well they were stocked and returns the coins earned. One tick or a whole
   * absence comes out the same, because a stall's takings grow in step with the Food it sold.
   */
  private feed(seconds: number): Decimal {
    const have = this.food.plus(this.foodMade.times(seconds));
    const need = this.foodUse * seconds;
    this.stocked = need > 0 ? Math.min(1, have.div(need).toNumber()) : 1;
    this.food = have.minus(need * this.stocked).max(0);
    return this.rateCoins.plus(this.rateStock.times(this.stocked)).times(seconds);
  }

  /**
   * Time the game was closed or hidden, as one closed-form step (docs/ECONOMY.md section 9): nothing for the
   * first 2 hours, then the idle rate of the active income, for at most 7 days. Nothing else happens.
   */
  away(ms: number): AwayEarnings {
    const idle = ECONOMY.idle;
    const counted = Math.max(0, Math.min(ms - idle.graceHours * HOUR_MS, idle.maxDays * 24 * HOUR_MS));
    if (counted <= 0) return { awayMs: ms, countedMs: 0, coins: ZERO, food: ZERO };
    this.refresh();
    const before = this.food;
    const coins = this.feed((counted / 1000) * idle.rate);
    this.coins = this.coins.plus(coins);
    this.earned = this.earned.plus(coins);
    return { awayMs: ms, countedMs: counted, coins, food: this.food.minus(before).max(0) };
  }

  // ── bubbles and harvests ─────────────────────────────────────────────────────────────────

  private fire(t: Timer): void {
    if (t.kind === 'bubble.spawn') {
      this.scheduler.in(ECONOMY.bubbles.every * TPS, 'bubble.spawn');
      this.spawn();
    } else if (t.kind === 'bubble.burst') {
      const b = this.bubbles.get(t.a);
      if (!b) return;
      this.bubbles.delete(t.a);
      const coins = b.value.times(ECONOMY.bubbles.burst);
      this.coins = this.coins.plus(coins);
      this.earned = this.earned.plus(coins);
      this.events.push({ kind: 'burst', entity: b.entity, coins });
    }
  }

  /** Put a bubble over a building on screen, if the player is here and there is room. */
  spawn(): Bubble | null {
    const now = this.world.now;
    if (!this.attended(now) || this.bubbles.size >= ECONOMY.bubbles.cap || !this.visible.length) return null;
    const taken = new Set<number>();
    for (const b of this.bubbles.values()) taken.add(b.entity);
    const pool = this.visible.filter((id) => !taken.has(id) && this.incomeOf(id).gt(0));
    if (!pool.length) return null;
    const entity = pool[this.random.below(pool.length)] as number;
    const value = this.incomeOf(entity).times(ECONOMY.bubbles.seconds);
    const b: Bubble = { key: this.nextBubble++, entity, value, born: now };
    this.bubbles.set(b.key, b);
    this.scheduler.in(ECONOMY.bubbles.life * TPS, 'bubble.burst', b.key);
    return b;
  }

  /** Pop a bubble: its whole value. Returns the coins, or null if it is gone. */
  pop(key: number): Decimal | null {
    const b = this.bubbles.get(key);
    if (!b) return null;
    this.bubbles.delete(key);
    this.coins = this.coins.plus(b.value);
    this.earned = this.earned.plus(b.value);
    this.events.push({ kind: 'pop', entity: b.entity, coins: b.value });
    return b.value;
  }

  /** The growth stage of a crop, 0 to frames − 1, and whether it is ripe. */
  stage(id: number): { stage: number; ripe: boolean } {
    const e = this.world.entities;
    const def = BUILDINGS[e.def[id] as number] as BuildingDef;
    if (!e.alive(id) || !def.grow) return { stage: 0, ripe: false };
    const stage = growthStage(def.grow, this.world.now - (e.planted[id] as number));
    return { stage, ripe: stage === def.grow.frames - 1 };
  }

  /**
   * Harvest a ripe field by hand: the harvest of a whole cycle comes on top of what it made by itself, so it gives
   * twice as much that cycle, and it is planted again at once. Returns the extra Food, or null if it is not ripe.
   */
  harvest(id: number): Decimal | null {
    if (!this.stage(id).ripe) return null;
    const food = this.harvestOf(id).times(ECONOMY.handHarvest - 1);
    this.food = this.food.plus(food);
    this.world.entities.planted[id] = Math.floor(this.world.now);
    this.world.redraw(id);
    this.events.push({ kind: 'harvest', entity: id, food });
    return food;
  }

  /** Milliseconds per simulation tick. */
  static readonly TICK_MS = MS_PER_TICK;
}

/** Coins per second of one building of a type, before any multiplier. */
export const coinBase = (def: BuildingDef): number => (def.home ? def.home.citizens * def.home.rent : (def.coins ?? 0));

/** The stage of a crop planted `ageMs` ago. The renderer draws the same stage from the same numbers. */
export function growthStage(grow: { frames: number; stageSeconds: number }, ageMs: number): number {
  const stages = Math.floor(Math.max(0, ageMs) / 1000 / grow.stageSeconds);
  return stages % grow.frames;
}
