// The ways of the cosmetic agents (docs/ARCHITECTURE.md section 5): which tiles people and cars may move between,
// where on a tile a lane or a pavement runs, and where a building's door is. It reads the world's tiles when
// asked, so it is never out of date and keeps nothing of its own; agents only ask about tiles near the camera.
import { cell, mod } from '../core/grid';
import { CHUNK_TILES, TS } from '../core/units';
import { BUILDINGS, type BuildingDef } from '../data/buildings';
import { COVER_NONE, COVERS, coverJoins } from '../data/covers';
import { NATURE_NONE, WATER } from '../sim/world/terrain';
import type { World } from '../sim/world/world';

/** The four directions in the order of the auto-tile mask bits: north, east, south, west. */
export const DX: readonly number[] = [0, 1, 0, -1];
export const DY: readonly number[] = [-1, 0, 1, 0];
/** The direction that goes back the way it came. */
export const back = (d: number): number => (d + 2) & 3;

/** How something moves. People walk along roads, tracks and paths; cars drive on roads. */
export const WALK = 0;
export const DRIVE = 1;
/**
 * People in a place without ways (a new hamlet) stroll across open ground: dry tiles where nothing stands or
 * grows. Ways count as open ground.
 */
export const STROLL = 2;
export type Mode = typeof WALK | typeof DRIVE | typeof STROLL;

/** Distance of a car's lane from the middle of the road, in pixels: traffic keeps to the right. */
export const LANE = 2.5;
/** Where a stroller walks, from the middle of a tile. */
const STROLL_WALK = 2;

/** Where people walk, by cover code, and whether cars drive there. Index 0 is bare ground. */
const WALKS = Float64Array.from([0, ...COVERS.map((d) => d.walk)]);
const TRAFFIC = Uint8Array.from([0, ...COVERS.map((d) => (d.traffic ? 1 : 0))]);

/**
 * A door: the tile in front of it, the direction from that tile into the building, and where on that edge it is,
 * in pixels to the right of the middle as seen going in.
 */
export interface Door {
  tx: number;
  ty: number;
  d: number;
  o: number;
}

export class RoadGraph {
  constructor(private readonly world: World) {}

  /** The cover code of a tile, 0 for bare ground. Never makes a chunk. */
  way(tx: number, ty: number): number {
    return this.world.peekCover(tx, ty);
  }

  /** Whether something moving in `mode` may stand on a tile. */
  passable(tx: number, ty: number, mode: Mode): boolean {
    if (mode === STROLL) return this.open(tx, ty);
    const c = this.way(tx, ty);
    return mode === DRIVE ? TRAFFIC[c] === 1 : c !== COVER_NONE;
  }

  /**
   * The sides on which something moving in `mode` can go on from a tile: a bit per direction, N=1, E=2, S=4,
   * W=8. Cars follow the joins of the road. People also step between ways that only one of them joins (a path
   * that runs into a road leads onto its pavement), and strollers go wherever the ground is open.
   */
  links(tx: number, ty: number, mode: Mode): number {
    let m = 0;
    if (mode === STROLL) {
      if (!this.open(tx, ty)) return 0;
      for (let d = 0; d < 4; d++) if (this.open(tx + (DX[d] as number), ty + (DY[d] as number))) m |= 1 << d;
      return m;
    }
    const c = this.way(tx, ty);
    if (c === COVER_NONE || (mode === DRIVE && TRAFFIC[c] !== 1)) return 0;
    for (let d = 0; d < 4; d++) {
      const n = this.way(tx + (DX[d] as number), ty + (DY[d] as number));
      if (n === COVER_NONE) continue;
      if (mode === DRIVE ? TRAFFIC[n] === 1 && coverJoins(c, n) : coverJoins(c, n) || coverJoins(n, c)) m |= 1 << d;
    }
    return m;
  }

  /**
   * How far to the right of the middle line something keeps on the edge between two neighbouring tiles, in
   * pixels: a lane for cars, and for people the narrower of the two ways (on a road its pavement).
   */
  edge(ax: number, ay: number, bx: number, by: number, mode: Mode): number {
    if (mode === DRIVE) return LANE;
    if (mode === STROLL) return STROLL_WALK;
    return Math.min(WALKS[this.way(ax, ay)] as number, WALKS[this.way(bx, by)] as number);
  }

  /**
   * A route from a tile to the nearest tile that `goal` accepts, found breadth first over at most `limit` tiles:
   * the directions of its steps, or null if there is none that close. The start itself counts.
   */
  route(sx: number, sy: number, mode: Mode, limit: number, goal: (tx: number, ty: number) => boolean): number[] | null {
    if (goal(sx, sy)) return [];
    // Tiles are keyed relative to the start, so the keys stay small whatever the world coordinates.
    const R = 1024;
    const key = (x: number, y: number): number => (y - sy + R) * 2 * R + (x - sx + R);
    const from = new Map<number, number>([[key(sx, sy), -1]]);
    const qx = [sx];
    const qy = [sy];
    for (let i = 0; i < qx.length && from.size < limit; i++) {
      const x = qx[i] as number;
      const y = qy[i] as number;
      const m = this.links(x, y, mode);
      for (let d = 0; d < 4; d++) {
        if (!(m & (1 << d))) continue;
        const nx = x + (DX[d] as number);
        const ny = y + (DY[d] as number);
        if (Math.abs(nx - sx) >= R || Math.abs(ny - sy) >= R) continue;
        const k = key(nx, ny);
        if (from.has(k)) continue;
        from.set(k, d);
        if (goal(nx, ny)) {
          const steps: number[] = [];
          let cx = nx;
          let cy = ny;
          for (let s = d; s >= 0; s = from.get(key(cx, cy)) as number) {
            steps.push(s);
            cx -= DX[s] as number;
            cy -= DY[s] as number;
          }
          return steps.reverse();
        }
        qx.push(nx);
        qy.push(ny);
      }
    }
    return null;
  }

  /**
   * The door of a building for something moving in `mode`: the middle of its front (bottom) edge if that tile is
   * passable, else another tile along the front, then the sides, then the back. False if no tile around the
   * footprint is passable.
   */
  door(id: number, mode: Mode, out: Door): boolean {
    const e = this.world.entities;
    const def = BUILDINGS[e.def[id] as number] as BuildingDef;
    const x = e.x[id] as number;
    const y = e.y[id] as number;
    const mid = x + (def.fw >> 1);
    // The front, from the middle outwards. On an even front the middle is the line between two tiles: the door
    // is there, at the left edge of the tile right of it.
    for (let k = 0; k < def.fw; k++) {
      const tx = mid + (k & 1 ? -((k + 1) >> 1) : k >> 1);
      if (tx >= x && tx < x + def.fw && this.passable(tx, y + def.fh, mode))
        return set(out, tx, y + def.fh, 0, tx === mid && !(def.fw & 1) ? -TS / 2 : 0);
    }
    for (let j = def.fh - 1; j >= 0; j--) {
      if (this.passable(x - 1, y + j, mode)) return set(out, x - 1, y + j, 1, 0);
      if (this.passable(x + def.fw, y + j, mode)) return set(out, x + def.fw, y + j, 3, 0);
    }
    for (let i = 0; i < def.fw; i++) if (this.passable(x + i, y - 1, mode)) return set(out, x + i, y - 1, 2, 0);
    return false;
  }

  /** Dry ground where nothing stands or grows, in a chunk that exists. */
  private open(tx: number, ty: number): boolean {
    const c = this.world.peek(cell(tx, CHUNK_TILES), cell(ty, CHUNK_TILES));
    if (!c) return false;
    const k = mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES);
    return c.terr[k] !== WATER && c.occ[k] === 0 && c.nature[k] === NATURE_NONE;
  }
}

function set(out: Door, tx: number, ty: number, d: number, o: number): true {
  out.tx = tx;
  out.ty = ty;
  out.d = d;
  out.o = o;
  return true;
}

/**
 * The way across one tile, as a line of points in the tile's own pixels (0 to 16): in from side `din` (the
 * direction of travel when entering), out towards `dout`, keeping `oin` and `oout` pixels to the right of the
 * travel direction at the two edges. Turning goes through the corner where the two lines meet, so a right turn
 * is tight and a left turn wide; turning back goes round two corners. Writes x, y pairs; returns how many points.
 */
export function crossing(din: number, dout: number, oin: number, oout: number, out: number[]): number {
  const h = TS / 2;
  // The right-hand side of a direction is the next one clockwise.
  const rx = (d: number): number => DX[(d + 1) & 3] as number;
  const ry = (d: number): number => DY[(d + 1) & 3] as number;
  const fx = DX[din] as number;
  const fy = DY[din] as number;
  let n = 0;
  const point = (x: number, y: number): void => {
    out[n * 2] = x;
    out[n * 2 + 1] = y;
    n++;
  };
  point(h - fx * h + rx(din) * oin, h - fy * h + ry(din) * oin);
  if (dout === back(din)) {
    // Round the end: on along the way in, across, and back along the way out.
    const reach = Math.min(h - 1, Math.max(1, Math.abs(oin), Math.abs(oout)));
    point(h + fx * reach + rx(din) * oin, h + fy * reach + ry(din) * oin);
    point(h + fx * reach + rx(dout) * oout, h + fy * reach + ry(dout) * oout);
  } else if (dout !== din) {
    point(h + rx(din) * oin + rx(dout) * oout, h + ry(din) * oin + ry(dout) * oout);
  }
  point(h + (DX[dout] as number) * h + rx(dout) * oout, h + (DY[dout] as number) * h + ry(dout) * oout);
  return n;
}
