// What the player does to a city: place, paint roads and paths, bulldoze, move, evolve a home, buy land. Each action
// checks the rules, changes the world and returns a record of what it changed; that record is all undo needs. The
// interface asks the same rule functions before a click (the ghost), so every rule lives here and only here.
//
// Everything costs coins and everything taken away gives its price back (docs/ECONOMY.md section 2): a building
// refunds exactly what the last one of its type cost, a road or path its flat price, an evolved home its fee and its
// way there as well. A building of a higher tier also costs materials, and gives them back the same way. Moving is
// free. So building and removing again is always neutral, and undo puts the coins and the materials back too.

import { D, type Decimal, ZERO } from '../core/decimal';
import { CHUNK_TILES } from '../core/units';
import { BUILDINGS, type BuildingDef, EVOLVES_TO } from '../data/buildings';
import { COVER_NONE, coverDef } from '../data/covers';
import { RANKS } from '../data/ranks';
import type { City } from './city';
import { addBills, type Bill, negate } from './economy';
import { COND_NORMAL } from './world/entities';
import { NATURE_NONE, WATER } from './world/terrain';
import type { World } from './world/world';

/** Why an action cannot be done. The interface turns it into a message. */
export type Problem =
  | 'land'
  | 'water'
  | 'blocked'
  | 'permanent'
  | 'not-for-sale'
  | 'nothing'
  | 'coins'
  | 'materials'
  | 'locked'
  | 'needs'
  | 'shore';

/** A building as an action found it or left it. */
export interface Placed {
  readonly def: number;
  readonly x: number;
  readonly y: number;
  readonly variant: number;
  readonly cond: number;
}

/** A tile's ground before an action changed it. */
export interface TileBefore {
  readonly x: number;
  readonly y: number;
  readonly cover: number;
  readonly nature: number;
}

/** Everything one action changed. */
export interface Change {
  readonly tiles: readonly TileBefore[];
  readonly removed: readonly Placed[];
  readonly added: readonly Placed[];
  readonly plots: readonly (readonly [px: number, py: number])[];
  /** Coins the action took; negative when it gave coins back. */
  readonly paid: Decimal;
  /** Materials it took from the stockpile; negative amounts when it gave them back. */
  readonly stock: Bill;
}

const change = (c: Partial<Change>): Change => ({
  tiles: [],
  removed: [],
  added: [],
  plots: [],
  paid: ZERO,
  stock: [],
  ...c,
});

export const isProblem = (r: Change | Problem): r is Problem => typeof r === 'string';

// ── rules ────────────────────────────────────────────────────────────────────────────────

/**
 * Why nothing can be built on this tile, or null if it is free: owned, dry, and without a building, road or path.
 * Trees and rocks do not count; building clears them. `moving` is a building being moved, which is not in the way.
 */
export function buildProblem(city: City, tx: number, ty: number, moving = -1): Problem | null {
  const w = city.world;
  if (!city.land.owns(tx, ty)) return 'land';
  if (w.terr(tx, ty) === WATER) return 'water';
  const o = w.occupant(tx, ty);
  if ((o >= 0 && o !== moving) || w.cover(tx, ty) !== COVER_NONE) return 'blocked';
  return null;
}

/** Why a building cannot stand with its top-left tile here, or null if it can. */
export function placeProblem(city: City, def: BuildingDef, tx: number, ty: number, moving = -1): Problem | null {
  if (!city.land.ownsArea(tx, ty, def.fw, def.fh)) return 'land';
  let blocked = false;
  for (let j = 0; j < def.fh; j++)
    for (let i = 0; i < def.fw; i++) {
      const p = buildProblem(city, tx + i, ty + j, moving);
      if (p === 'water') return 'water';
      if (p) blocked = true;
    }
  if (blocked) return 'blocked';
  if (def.site === 'shore' && !byWater(city.world, tx, ty, def.fw, def.fh)) return 'shore';
  return null;
}

/** Whether a tile beside a footprint is water: along one of its sides, not only at a corner. */
export function byWater(w: World, tx: number, ty: number, fw: number, fh: number): boolean {
  for (let i = 0; i < fw; i++) if (w.terr(tx + i, ty - 1) === WATER || w.terr(tx + i, ty + fh) === WATER) return true;
  for (let j = 0; j < fh; j++) if (w.terr(tx - 1, ty + j) === WATER || w.terr(tx + fw, ty + j) === WATER) return true;
  return false;
}

/** Why a road or path cannot be laid on this tile, or null. A different road or path there is replaced. */
export function coverProblem(city: City, tx: number, ty: number): Problem | null {
  const w = city.world;
  if (!city.land.owns(tx, ty)) return 'land';
  if (w.terr(tx, ty) === WATER) return 'water';
  if (w.occupant(tx, ty) >= 0) return 'blocked';
  return null;
}

/** Whether the city's rank has unlocked a building, and it is one the player can buy. */
export function canBuild(city: City, def: BuildingDef): boolean {
  return def.cost !== undefined && def.rank <= city.economy.rank;
}

/** Whether something a rank opens (`land`, ...) is open in this city. Test cities have everything. */
export function opened(city: City, what: string): boolean {
  if (city.test) return true;
  return RANKS.some((r, i) => i < city.economy.rank && r.opens.includes(what));
}

/** Whether the bulldozer may take this building. The Town Hall can be moved but never demolished. */
export function canDemolish(city: City, id: number): boolean {
  const def = BUILDINGS[city.world.entities.def[id] as number];
  return city.world.entities.alive(id) && def !== undefined && !def.permanent;
}

/** A look for a new building, from the city's own random stream. */
export function pickVariant(city: City, def: BuildingDef): number {
  return city.random.variants.below(def.variants.length);
}

/** The tiles of an L-shaped stroke from (x0, y0) to (x1, y1): along the longer side first, then the other. */
export function lStroke(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const out: [number, number][] = [];
  const across = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  const cx = across ? x1 : x0;
  const cy = across ? y0 : y1;
  const leg = (ax: number, ay: number, bx: number, by: number, first: boolean): void => {
    const dx = Math.sign(bx - ax);
    const dy = Math.sign(by - ay);
    let x = ax;
    let y = ay;
    if (!first) {
      if (x === bx && y === by) return;
      x += dx;
      y += dy;
    }
    for (;;) {
      out.push([x, y]);
      if (x === bx && y === by) return;
      x += dx;
      y += dy;
    }
  };
  leg(x0, y0, cx, cy, true);
  leg(cx, cy, x1, y1, false);
  return out;
}

// ── actions ──────────────────────────────────────────────────────────────────────────────

function record(w: World, id: number): Placed {
  const e = w.entities;
  return {
    def: e.def[id] as number,
    x: e.x[id] as number,
    y: e.y[id] as number,
    variant: e.variant[id] as number,
    cond: e.cond[id] as number,
  };
}

/** The trees and rocks a footprint would clear. */
function natureUnder(w: World, def: BuildingDef, tx: number, ty: number): TileBefore[] {
  const out: TileBefore[] = [];
  for (let j = 0; j < def.fh; j++)
    for (let i = 0; i < def.fw; i++) {
      const nature = w.nature(tx + i, ty + j);
      if (nature !== NATURE_NONE) out.push({ x: tx + i, y: ty + j, cover: COVER_NONE, nature });
    }
  return out;
}

/** Put up a building with its top-left tile at (tx, ty), for the price of the next one of its type. */
export function place(city: City, defIndex: number, tx: number, ty: number, variant: number): Change | Problem {
  const def = BUILDINGS[defIndex];
  if (!def) return 'nothing';
  if (!canBuild(city, def)) return 'locked';
  const problem = placeProblem(city, def, tx, ty);
  if (problem) return problem;
  const eco = city.economy;
  const price = eco.price(defIndex);
  if (!eco.canAfford(price)) return 'coins';
  const stock = eco.materialPrice(defIndex);
  if (!eco.hasMaterials(stock)) return 'materials';
  const w = city.world;
  const tiles = natureUnder(w, def, tx, ty);
  if (w.place(defIndex, tx, ty, variant) < 0) return 'blocked';
  eco.pay(price);
  eco.spend(stock);
  return change({ tiles, added: [{ def: defIndex, x: tx, y: ty, variant, cond: COND_NORMAL }], paid: price, stock });
}

/** The flat price of a tile's cover, 0 for bare ground. */
const coverPrice = (code: number): number => coverDef(code)?.price ?? 0;

/**
 * Lay a road or path (a cover code) on these tiles, in order, at its flat price per tile; a different road or path
 * on a tile is replaced and its price given back. Tiles where it cannot go are left out, and it stops where the
 * coins run out. If no tile could take it, the first reason is returned.
 */
export function lay(city: City, code: number, tiles: Iterable<readonly [number, number]>): Change | Problem {
  const def = coverDef(code);
  if (!def) return 'nothing';
  if (def.rank > city.economy.rank) return 'locked';
  const w = city.world;
  const eco = city.economy;
  const before: TileBefore[] = [];
  let problem: Problem | null = null;
  let paid = ZERO;
  for (const [x, y] of tiles) {
    const p = coverProblem(city, x, y);
    if (p) {
      problem ??= p;
      continue;
    }
    const cover = w.cover(x, y);
    if (cover === code) continue;
    const cost = D(def.price - coverPrice(cover));
    if (!eco.canAfford(cost)) {
      problem ??= 'coins';
      break;
    }
    before.push({ x, y, cover, nature: w.nature(x, y) });
    w.setCover(x, y, code);
    eco.pay(cost);
    paid = paid.plus(cost);
  }
  return before.length ? change({ tiles: before, paid }) : (problem ?? 'nothing');
}

/** Take away the top thing on a tile: a building, else the road or path, else the tree or rock. */
export function bulldoze(city: City, tx: number, ty: number): Change | Problem {
  if (!city.land.owns(tx, ty)) return 'land';
  const w = city.world;
  const eco = city.economy;
  const id = w.occupant(tx, ty);
  if (id >= 0) {
    if (!canDemolish(city, id)) return 'permanent';
    const removed = record(w, id);
    const refund = eco.refund(removed.def);
    const stock = negate(eco.materialRefund(removed.def));
    w.remove(id);
    eco.pay(refund.neg());
    eco.spend(stock);
    return change({ removed: [removed], paid: refund.neg(), stock });
  }
  const cover = w.cover(tx, ty);
  const nature = w.nature(tx, ty);
  if (cover === COVER_NONE && nature === NATURE_NONE) return 'nothing';
  let paid = ZERO;
  if (cover !== COVER_NONE) {
    w.setCover(tx, ty, COVER_NONE);
    paid = D(-coverPrice(cover));
    eco.pay(paid);
  } else w.setNature(tx, ty, NATURE_NONE);
  return change({ tiles: [{ x: tx, y: ty, cover, nature }], paid });
}

/**
 * Clear a rectangle of tiles (corners included, in any order). It takes every building that has a tile inside,
 * and the roads and paths. Trees and rocks go only when there is nothing built in the rectangle, so clearing a
 * street never fells the forest behind it. Only chunks that exist are looked at: the others hold nothing built,
 * and the player has not seen them.
 */
export function bulldozeArea(city: City, ax: number, ay: number, bx: number, by: number): Change | Problem {
  const x0 = Math.min(ax, bx);
  const x1 = Math.max(ax, bx);
  const y0 = Math.min(ay, by);
  const y1 = Math.max(ay, by);
  const w = city.world;
  const land = city.land;
  const ids = new Set<number>();
  const covered: [number, number][] = [];
  const wild: [number, number][] = [];
  let protectedOnly = false;
  const cx0 = Math.floor(x0 / CHUNK_TILES);
  const cy0 = Math.floor(y0 / CHUNK_TILES);
  for (let cy = cy0; cy <= Math.floor(y1 / CHUNK_TILES); cy++)
    for (let cx = cx0; cx <= Math.floor(x1 / CHUNK_TILES); cx++) {
      const c = w.peek(cx, cy);
      if (!c) continue;
      const tx0 = Math.max(x0, cx * CHUNK_TILES);
      const ty0 = Math.max(y0, cy * CHUNK_TILES);
      const tx1 = Math.min(x1, cx * CHUNK_TILES + CHUNK_TILES - 1);
      const ty1 = Math.min(y1, cy * CHUNK_TILES + CHUNK_TILES - 1);
      for (let ty = ty0; ty <= ty1; ty++)
        for (let tx = tx0; tx <= tx1; tx++) {
          if (!land.owns(tx, ty)) continue;
          const k = (ty - cy * CHUNK_TILES) * CHUNK_TILES + (tx - cx * CHUNK_TILES);
          const id = (c.occ[k] as number) - 1;
          if (id >= 0) {
            if (canDemolish(city, id)) ids.add(id);
            else protectedOnly = true;
          } else if (c.cover[k] !== COVER_NONE) covered.push([tx, ty]);
          else if (c.nature[k] !== NATURE_NONE) wild.push([tx, ty]);
        }
    }

  const removed: Placed[] = [];
  const tiles: TileBefore[] = [];
  const eco = city.economy;
  let refund = ZERO;
  let stock: Bill = [];
  for (const id of ids) {
    const r = record(w, id);
    removed.push(r);
    refund = refund.plus(eco.refund(r.def));
    stock = addBills(stock, negate(eco.materialRefund(r.def)));
    w.remove(id);
  }
  eco.spend(stock);
  for (const [x, y] of covered) {
    const cover = w.cover(x, y);
    tiles.push({ x, y, cover, nature: NATURE_NONE });
    refund = refund.plus(coverPrice(cover));
    w.setCover(x, y, COVER_NONE);
  }
  eco.pay(refund.neg());
  if (!removed.length && !covered.length && !protectedOnly)
    for (const [x, y] of wild) {
      tiles.push({ x, y, cover: COVER_NONE, nature: w.nature(x, y) });
      w.setNature(x, y, NATURE_NONE);
    }
  if (removed.length || tiles.length) return change({ tiles, removed, paid: refund.neg(), stock });
  return protectedOnly ? 'permanent' : 'nothing';
}

/** Move a building so its top-left tile is (tx, ty), optionally with another look. */
export function move(city: City, id: number, tx: number, ty: number, variant?: number): Change | Problem {
  const w = city.world;
  const e = w.entities;
  if (!e.alive(id)) return 'nothing';
  const before = record(w, id);
  const look = variant ?? before.variant;
  if (tx === before.x && ty === before.y && look === before.variant) return 'nothing';
  const def = BUILDINGS[before.def] as BuildingDef;
  const problem = placeProblem(city, def, tx, ty, id);
  if (problem) return problem;
  return city.economy.together(() => {
    w.remove(id);
    const tiles = natureUnder(w, def, tx, ty);
    if (w.place(before.def, tx, ty, look, w.now, before.cond) < 0) {
      // The rules above said it fits; if the world disagrees, the building must not be lost on the way.
      w.restore(before.def, before.x, before.y, before.variant, before.cond);
      return 'blocked';
    }
    return change({ tiles, removed: [before], added: [{ ...before, x: tx, y: ty, variant: look }] });
  });
}

/**
 * Why a home cannot evolve into its next tier now, or null if it can (docs/GDD.md section 6.6): there is no next
 * tier, the City Rank has not unlocked it, too few of the home's needs are met, or the fee is not there.
 */
export function evolveProblem(city: City, id: number): Problem | null {
  const e = city.world.entities;
  if (!e.alive(id)) return 'nothing';
  const to = EVOLVES_TO[e.def[id] as number] as number;
  const def = BUILDINGS[to];
  if (!def?.evolve) return 'nothing';
  const eco = city.economy;
  if (def.rank > eco.rank) return 'locked';
  if (eco.needsMet(id) < def.evolve.needs) return 'needs';
  if (!eco.canAfford(eco.evolveFee(to))) return 'coins';
  if (!eco.hasMaterials(eco.evolveBill(to))) return 'materials';
  return null;
}

/**
 * Evolve a home in place into its next tier, for the fee of the next one of that tier: it keeps its spot and gets a
 * look of the new tier. Homes never evolve back; only undo, right after, takes the fee back.
 */
export function evolve(city: City, id: number): Change | Problem {
  const problem = evolveProblem(city, id);
  if (problem) return problem;
  const w = city.world;
  const eco = city.economy;
  const to = EVOLVES_TO[w.entities.def[id] as number] as number;
  const def = BUILDINGS[to] as BuildingDef;
  const fee = eco.evolveFee(to);
  const stock = eco.evolveBill(to);
  const before = record(w, id);
  const variant = pickVariant(city, def);
  w.remove(id);
  const at = w.place(to, before.x, before.y, variant, w.now, before.cond);
  if (at < 0) {
    // Every tier has the same footprint, so it fits; if the world disagrees, the home must not be lost.
    w.restore(before.def, before.x, before.y, before.variant, before.cond);
    return 'blocked';
  }
  eco.pay(fee);
  eco.spend(stock);
  eco.events.push({ kind: 'evolve', entity: at, from: before.def, to });
  return change({
    removed: [before],
    added: [{ def: to, x: before.x, y: before.y, variant, cond: before.cond }],
    paid: fee,
    stock,
  });
}

/** Buy a plot of land next to the city's land. Each plot costs more than the one before. */
export function buy(city: City, px: number, py: number): Change | Problem {
  if (!opened(city, 'land')) return 'locked';
  if (city.land.ownsPlot(px, py)) return 'nothing';
  if (!city.land.forSale(px, py)) return 'not-for-sale';
  const eco = city.economy;
  const price = eco.landPrice(city.land.bought);
  if (!eco.canAfford(price)) return 'coins';
  city.land.buy(px, py);
  eco.pay(price);
  return change({ plots: [[px, py]], paid: price });
}

/** Why an undo could not be done: what the action added has changed since, or a refund was spent. */
export type UndoProblem = 'stale' | 'coins' | 'materials';

/**
 * Put back what an action changed, coins and materials included. Undo runs newest first, so the world is as the
 * action left it; if a building the action added is gone or changed, or the coins or materials a demolition gave
 * back have been spent, nothing is touched and the reason is returned.
 */
export function undo(city: City, ch: Change): UndoProblem | null {
  const w = city.world;
  const e = w.entities;
  const added: number[] = [];
  for (const a of ch.added) {
    const id = w.occupant(a.x, a.y);
    if (id < 0 || e.def[id] !== a.def || e.x[id] !== a.x || e.y[id] !== a.y) return 'stale';
    added.push(id);
  }
  if (ch.paid.lt(0) && !city.economy.canAfford(ch.paid.neg())) return 'coins';
  const back = negate(ch.stock);
  if (!city.economy.hasMaterials(back)) return 'materials';
  city.economy.together(() => {
    for (const id of added) w.remove(id);
    for (let i = ch.tiles.length - 1; i >= 0; i--) {
      const t = ch.tiles[i] as TileBefore;
      w.restoreTile(t.x, t.y, t.cover, t.nature);
    }
    for (const r of ch.removed) w.restore(r.def, r.x, r.y, r.variant, r.cond);
  });
  for (const [px, py] of ch.plots) city.land.release(px, py);
  city.economy.pay(ch.paid.neg());
  city.economy.spend(back);
  return null;
}

/** The last actions, newest last. Lives as long as the session; it is not saved. */
export class History {
  private readonly list: Change[] = [];
  readonly limit: number;

  constructor(limit = 100) {
    this.limit = limit;
  }

  get size(): number {
    return this.list.length;
  }

  push(c: Change): void {
    this.list.push(c);
    if (this.list.length > this.limit) this.list.shift();
  }

  /**
   * Undo the newest action. 'none' if there is none. An action that can no longer be undone is dropped; one that
   * needs coins or materials the city does not have stays, so it can be undone later.
   */
  undo(city: City): UndoProblem | 'none' | null {
    const c = this.list.pop();
    if (!c) return 'none';
    const r = undo(city, c);
    if (r === 'coins' || r === 'materials') this.list.push(c);
    return r;
  }

  clear(): void {
    this.list.length = 0;
  }
}
