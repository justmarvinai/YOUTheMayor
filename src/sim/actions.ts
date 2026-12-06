// What the player does to a city: place, paint roads and paths, bulldoze, move, buy land. Each action checks the
// rules, changes the world and returns a record of what it changed; that record is all undo needs. The interface
// asks the same rule functions before a click (the ghost), so every rule lives here and only here.
//
// Building is free in this milestone. Costs and the full refund on demolish arrive with the economy (M4).

import { CHUNK_TILES } from '../core/units';
import { BUILDINGS, type BuildingDef } from '../data/buildings';
import { COVER_NONE } from '../data/covers';
import type { City } from './city';
import { COND_NORMAL } from './world/entities';
import { NATURE_NONE, WATER } from './world/terrain';
import type { World } from './world/world';

/** Why an action cannot be done. The interface turns it into a message. */
export type Problem = 'land' | 'water' | 'blocked' | 'permanent' | 'not-for-sale' | 'nothing';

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
}

const change = (c: Partial<Change>): Change => ({ tiles: [], removed: [], added: [], plots: [], ...c });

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
  return blocked ? 'blocked' : null;
}

/** Why a road or path cannot be laid on this tile, or null. A different road or path there is replaced. */
export function coverProblem(city: City, tx: number, ty: number): Problem | null {
  const w = city.world;
  if (!city.land.owns(tx, ty)) return 'land';
  if (w.terr(tx, ty) === WATER) return 'water';
  if (w.occupant(tx, ty) >= 0) return 'blocked';
  return null;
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

/** Put up a building with its top-left tile at (tx, ty). */
export function place(city: City, defIndex: number, tx: number, ty: number, variant: number): Change | Problem {
  const def = BUILDINGS[defIndex];
  if (!def) return 'nothing';
  const problem = placeProblem(city, def, tx, ty);
  if (problem) return problem;
  const w = city.world;
  const tiles = natureUnder(w, def, tx, ty);
  if (w.place(defIndex, tx, ty, variant) < 0) return 'blocked';
  return change({ tiles, added: [{ def: defIndex, x: tx, y: ty, variant, cond: COND_NORMAL }] });
}

/**
 * Lay a road or path (a cover code) on these tiles. Tiles where it cannot go are left out; if none could take
 * it, the first reason is returned.
 */
export function lay(city: City, code: number, tiles: Iterable<readonly [number, number]>): Change | Problem {
  const w = city.world;
  const before: TileBefore[] = [];
  let problem: Problem | null = null;
  for (const [x, y] of tiles) {
    const p = coverProblem(city, x, y);
    if (p) {
      problem ??= p;
      continue;
    }
    const cover = w.cover(x, y);
    if (cover === code) continue;
    before.push({ x, y, cover, nature: w.nature(x, y) });
    w.setCover(x, y, code);
  }
  return before.length ? change({ tiles: before }) : (problem ?? 'nothing');
}

/** Take away the top thing on a tile: a building, else the road or path, else the tree or rock. */
export function bulldoze(city: City, tx: number, ty: number): Change | Problem {
  if (!city.land.owns(tx, ty)) return 'land';
  const w = city.world;
  const id = w.occupant(tx, ty);
  if (id >= 0) {
    if (!canDemolish(city, id)) return 'permanent';
    const removed = record(w, id);
    w.remove(id);
    return change({ removed: [removed] });
  }
  const cover = w.cover(tx, ty);
  const nature = w.nature(tx, ty);
  if (cover === COVER_NONE && nature === NATURE_NONE) return 'nothing';
  if (cover !== COVER_NONE) w.setCover(tx, ty, COVER_NONE);
  else w.setNature(tx, ty, NATURE_NONE);
  return change({ tiles: [{ x: tx, y: ty, cover, nature }] });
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
  for (const id of ids) {
    removed.push(record(w, id));
    w.remove(id);
  }
  for (const [x, y] of covered) {
    tiles.push({ x, y, cover: w.cover(x, y), nature: NATURE_NONE });
    w.setCover(x, y, COVER_NONE);
  }
  if (!removed.length && !covered.length && !protectedOnly)
    for (const [x, y] of wild) {
      tiles.push({ x, y, cover: COVER_NONE, nature: w.nature(x, y) });
      w.setNature(x, y, NATURE_NONE);
    }
  if (removed.length || tiles.length) return change({ tiles, removed });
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
  w.remove(id);
  const tiles = natureUnder(w, def, tx, ty);
  if (w.place(before.def, tx, ty, look, w.now, before.cond) < 0) {
    // The rules above said it fits; if the world disagrees, the building must not be lost on the way.
    w.restore(before.def, before.x, before.y, before.variant, before.cond);
    return 'blocked';
  }
  return change({ tiles, removed: [before], added: [{ ...before, x: tx, y: ty, variant: look }] });
}

/** Buy a plot of land next to the city's land. Free until the economy arrives. */
export function buy(city: City, px: number, py: number): Change | Problem {
  if (city.land.ownsPlot(px, py)) return 'nothing';
  if (!city.land.buy(px, py)) return 'not-for-sale';
  return change({ plots: [[px, py]] });
}

/**
 * Put back what an action changed. Undo runs newest first, so the world is as the action left it; if a building
 * the action added is gone or changed, nothing is touched and the result is false.
 */
export function undo(city: City, ch: Change): boolean {
  const w = city.world;
  const e = w.entities;
  const added: number[] = [];
  for (const a of ch.added) {
    const id = w.occupant(a.x, a.y);
    if (id < 0 || e.def[id] !== a.def || e.x[id] !== a.x || e.y[id] !== a.y) return false;
    added.push(id);
  }
  for (const id of added) w.remove(id);
  for (let i = ch.tiles.length - 1; i >= 0; i--) {
    const t = ch.tiles[i] as TileBefore;
    w.restoreTile(t.x, t.y, t.cover, t.nature);
  }
  for (const r of ch.removed) w.restore(r.def, r.x, r.y, r.variant, r.cond);
  for (const [px, py] of ch.plots) city.land.release(px, py);
  return true;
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

  /** Undo the newest action. False if there is none, or it can no longer be undone (it is dropped then). */
  undo(city: City): boolean {
    const c = this.list.pop();
    return c ? undo(city, c) : false;
  }

  clear(): void {
    this.list.length = 0;
  }
}
