// The prototype's island, as a Terrain: the height field of the art reference with its 128×128 tile map,
// its island falloff, bay and pond. Only tests use it, to prove the ground painter against the reference.
import { fbm } from '../../src/core/rng';
import type { Terrain } from '../../src/sim/world/terrain';

export const PROTOTYPE_SEED = 4242;
export const PROTOTYPE_MAP = 128;

export function prototypeIsland(): Terrain {
  const SEED = PROTOTYPE_SEED;
  const MAPW = PROTOTYPE_MAP;
  const MAPH = PROTOTYPE_MAP;
  return {
    seed: SEED,
    salt: 0,
    clearing: { x: MAPW / 2, y: MAPH / 2, trees: 9, scrub: 5 },
    height(tx, ty) {
      const nx = (tx / MAPW) * 2 - 1;
      const ny = (ty / MAPH) * 2 - 1;
      const r = (Math.abs(nx) ** 2.6 + Math.abs(ny) ** 2.6) ** (1 / 2.6);
      let h = fbm(tx / 30 + 11.3, ty / 30 + 4.7, SEED, 3) * 0.62 + 0.43 - 0.5 * r ** 2.4;
      const cx = (tx - MAPW / 2) / 12;
      const cy = (ty - MAPH / 2) / 12;
      h += 0.15 * Math.exp(-(cx * cx + cy * cy));
      const lx = (tx - (MAPW / 2 - 19)) / 8.5;
      const ly = (ty - (MAPH / 2 + 15)) / 7;
      h -= 0.34 * Math.exp(-(lx * lx + ly * ly));
      const px = (tx - (MAPW / 2 + 27)) / 5;
      const py = (ty - (MAPH / 2 - 21)) / 6.5;
      h -= 0.26 * Math.exp(-(px * px + py * py));
      return h;
    },
    forest: (tx, ty) => fbm(tx / 10, ty / 10, SEED + 50, 2),
    tone: (wx, wy) => fbm(wx / 100 + 3.1, wy / 100 + 8.2, SEED + 7, 2),
    meadow: (tx, ty) => fbm(tx / 7, ty / 7, SEED + 33, 2),
    pine: (tx, ty) => fbm(tx / 24, ty / 24, SEED + 90, 2),
  };
}
