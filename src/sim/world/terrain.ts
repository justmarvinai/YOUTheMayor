// The shape of the land. A terrain is a handful of pure functions of position and seed, so any part of an
// endless world can be generated at any time, in any order, on any thread, and always comes out the same.
// The simulation asks it for tile classes and natural objects; the ground painter asks it for pixels.
// The method is the one of the art reference (docs/art/art-reference.js, part 5), without the map edge.
import { fbm, hash2 } from '../../core/rng';

/** Tile classes. */
export const WATER = 0;
export const SAND = 1;
export const GRASS = 2;
export type TileClass = typeof WATER | typeof SAND | typeof GRASS;

/** Height thresholds: below T_DEEP is deep water, then water, shallows, sand, and grass above T_SAND. */
export const T_DEEP = 0.385;
export const T_WATER = 0.435;
export const T_SHORE = 0.462;
export const T_SAND = 0.492;

/** Natural objects, one per tile at most. The numbers are stored in chunks and must not change. */
export const NATURE_NONE = 0;
/** 1 to 7: the seven trees of the registry, in the order of `SPR.trees`. */
export const NATURE_TREE_FIRST = 1;
export const NATURE_TREE_LAST = 7;
/** 8 to 10: the three bushes. */
export const NATURE_BUSH_FIRST = 8;
export const NATURE_BUSH_LAST = 10;
export const NATURE_ROCK = 11;

export interface Terrain {
  readonly seed: number;
  /**
   * Added to the fixed hash seeds of small details (decals, which tree stands where), so two worlds do not
   * share them. The prototype's island uses 0, which keeps it identical to the art reference.
   */
  readonly salt: number;
  /** Height at a position in tiles. Fractions are allowed; coasts are smooth curves. */
  height(tx: number, ty: number): number;
  /** Forest density field at a position in tiles, 0 to 1. */
  forest(tx: number, ty: number): number;
  /** Slow field that picks the grass tone, at a position in art pixels. */
  tone(wx: number, wy: number): number;
  /** Field that decides where flowers grow, per tile. */
  meadow(tx: number, ty: number): number;
  /** Slow field that makes pines and broadleaf trees form regions, per tile. Above 0.5 is pine country. */
  pine(tx: number, ty: number): number;
  /** Tiles around the town centre that stay free of trees and of bushes and rocks. */
  readonly clearing: { x: number; y: number; trees: number; scrub: number };
}

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Tuning of the mainland, found by looking at maps from tools/terrain-map.js.
const BASE = 0.45;
const WARP = 80;
const SEA = [0.37, 0.32] as const;
const LAKE = [0.68, 0.73] as const;
const RIVER = [0.03, 0.011] as const;

/**
 * An endless mainland: meadows and forests, cut by rivers, dotted with lakes, with a sea now and then.
 * The town centre is tile (0, 0). Around it the land is guaranteed, with a bay to the south-west and a pond
 * to the north-east, where the prototype had them.
 */
export function mainland(seed: number): Terrain {
  const s = seed | 0;
  return {
    seed: s,
    salt: s,
    clearing: { x: 0, y: 0, trees: 9, scrub: 5 },
    height(tx, ty) {
      // Rolling ground, the same field as the prototype's island, lifted a little so that it stays dry by itself.
      let h = fbm(tx / 30 + 11.3, ty / 30 + 4.7, s, 3) * 0.62 + BASE;

      // Water is carved into it, but not next to the town: the first plots must be buildable, and the first
      // hours of a city should not be spent walking around a sea. Rivers come closest, then lakes, then seas.
      const d = Math.hypot(tx, ty);
      if (d > 30) {
        // The water fields are read at a bent position. Without that, coasts follow the noise grid and lakes
        // come out with straight sides.
        const wx = tx + WARP * (fbm(tx / 130 + 17.1, ty / 130 + 63.4, s + 404, 2) - 0.5);
        const wy = ty + WARP * (fbm(tx / 130 + 81.9, ty / 130 + 29.6, s + 505, 2) - 0.5);
        // Seas: the low end of a very slow field.
        const sea = smooth(SEA[0], SEA[1], fbm(wx / 420 + 71.7, wy / 420 + 13.1, s + 101, 3)) * smooth(170, 380, d);
        // Lakes: the peaks of a medium field.
        const lake = smooth(LAKE[0], LAKE[1], fbm(wx / 85 + 5.9, wy / 85 + 47.3, s + 202, 2)) * smooth(45, 110, d);
        // Rivers: the line where a slow field crosses its middle value. Such lines never end; they wander
        // across the land and run into lakes and seas.
        const bend = Math.abs(fbm(wx / 240 + 91.3, wy / 240 + 37.9, s + 303, 2) - 0.5);
        const river = smooth(RIVER[0], RIVER[1], bend) * smooth(30, 70, d);
        // Each pulls the ground towards its own bed instead of subtracting a fixed amount, so a river is a
        // river on a hill as well as in a hollow.
        h -= Math.max(0, h - 0.3) * Math.max(sea, lake * 0.86);
        h -= Math.max(0, h - 0.405) * river;
      }

      // The town's own landmarks: a low hill under the centre, a bay and a pond.
      h += 0.15 * Math.exp(-(tx * tx + ty * ty) / 144);
      const bx = (tx + 19) / 8.5;
      const by = (ty - 15) / 7;
      h -= 0.34 * Math.exp(-(bx * bx + by * by));
      const px = (tx - 27) / 5;
      const py = (ty + 21) / 6.5;
      h -= 0.26 * Math.exp(-(px * px + py * py));
      return h;
    },
    forest: (tx, ty) => fbm(tx / 10, ty / 10, s + 50, 2),
    tone: (wx, wy) => fbm(wx / 100 + 3.1, wy / 100 + 8.2, s + 7, 2),
    meadow: (tx, ty) => fbm(tx / 7, ty / 7, s + 33, 2),
    pine: (tx, ty) => fbm(tx / 24, ty / 24, s + 90, 2),
  };
}

// The eight points on a tile's edge that are checked for sand, as in the reference.
const EDGE = [0, 0, 1, 0, 0, 1, 1, 1, 0.5, 0, 0.5, 1, 0, 0.5, 1, 0.5];

/** The class of one tile. A tile is water if its centre is under water, and sand if any of its edge is beach. */
export function tileClass(t: Terrain, tx: number, ty: number): TileClass {
  const c = t.height(tx + 0.5, ty + 0.5);
  if (c < T_SHORE) return WATER;
  let mn = c;
  for (let i = 0; i < EDGE.length; i += 2)
    mn = Math.min(mn, t.height(tx + (EDGE[i] as number), ty + (EDGE[i + 1] as number)));
  return mn < T_SAND + 0.003 ? SAND : GRASS;
}

/**
 * What grows on a grass tile by itself: a tree, a bush, a rock or nothing. Forests come from the forest field;
 * the kind of tree from the pine field, with a few percent of blossom, autumn and fruit trees as accents.
 */
export function natureAt(t: Terrain, tx: number, ty: number): number {
  const d = Math.hypot(tx - t.clearing.x, ty - t.clearing.y);
  const f = t.forest(tx, ty);
  const r = hash2(tx, ty, 77 + t.salt);
  const dens = d < t.clearing.trees ? 0 : f > 0.6 ? 0.82 : f > 0.545 ? 0.4 : 0.03;
  if (r < dens) {
    const k = hash2(tx, ty, 78 + t.salt);
    if (k < 0.035) return 5;
    if (k < 0.07) return 6;
    if (k < 0.1) return 7;
    if (t.pine(tx, ty) > 0.5) return k < 0.75 ? 3 : 1;
    return k < 0.55 ? 1 : k < 0.9 ? 2 : 4;
  }
  if (r < dens + 0.035 && d > t.clearing.scrub)
    return hash2(tx, ty, 79 + t.salt) < 0.2 ? NATURE_ROCK : NATURE_BUSH_FIRST + ((hash2(tx, ty, 80 + t.salt) * 3) | 0);
  return NATURE_NONE;
}
