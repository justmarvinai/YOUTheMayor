// The stress city: a large synthetic town for testing the renderer and, later, the simulation at scale.
// It is laid out like a real one would be (a street grid, towers in the middle, cottages and fields at the edge)
// and written into the world through the same calls the player's actions use.

import { mulberry32 } from '../../core/rng';
import { BUILDINGS, type BuildingDef, buildingIndex } from '../../data/buildings';
import { coverCode } from '../../data/covers';
import type { World } from './world';

// A city block: 12×8 tiles of lots with a street on every side.
const PITCH_X = 13;
const PITCH_Y = 9;
/** Roughly how many buildings end up in one block on dry land. */
const PER_BLOCK = 19;

type Mix = readonly (readonly [id: string, weight: number])[];

// What is built where, from the centre (0) to the edge (1) of the town.
const RINGS: readonly (readonly [until: number, mix: Mix])[] = [
  [
    0.12,
    [
      ['home.glass-tower', 55],
      ['home.apartments', 25],
      ['shop.bank', 8],
      ['shop.market-stall', 4],
      ['civic.fountain', 4],
      ['home.townhouse', 4],
    ],
  ],
  [
    0.35,
    [
      ['home.apartments', 45],
      ['home.townhouse', 25],
      ['home.glass-tower', 10],
      ['shop.market-stall', 6],
      ['industry.workshop', 6],
      ['shop.bank', 4],
      ['civic.fountain', 4],
    ],
  ],
  [
    0.7,
    [
      ['home.townhouse', 40],
      ['home.cottage', 30],
      ['home.apartments', 8],
      ['industry.workshop', 8],
      ['shop.market-stall', 5],
      ['civic.fountain', 3],
      ['power.wind-turbine', 3],
      ['industry.farm-field', 3],
    ],
  ],
  [
    Number.POSITIVE_INFINITY,
    [
      ['home.cottage', 55],
      ['industry.farm-field', 20],
      ['home.townhouse', 10],
      ['power.wind-turbine', 7],
      ['industry.workshop', 5],
      ['shop.market-stall', 3],
    ],
  ],
];

interface Picker {
  total: number;
  defs: number[];
  weights: number[];
}

const pickers: Picker[] = RINGS.map(([, mix]) => ({
  total: mix.reduce((sum, [, w]) => sum + w, 0),
  defs: mix.map(([id]) => buildingIndex(id)),
  weights: mix.map(([, w]) => w),
}));

function pick(p: Picker, r: number): number {
  let v = r * p.total;
  for (let i = 0; i < p.defs.length; i++) {
    v -= p.weights[i] as number;
    if (v < 0) return p.defs[i] as number;
  }
  return p.defs[0] as number;
}

/**
 * Build a town of `target` buildings around tile (0, 0). The work is done block by block; after each block the
 * generator yields the number of buildings so far, so the caller can spread it over frames. The buildings are
 * given a birth time in the distant past, so they do not all pop in at once.
 */
export function* stressCity(world: World, target: number, seed = 1): Generator<number, number> {
  const rand = mulberry32(seed);
  const hall = buildingIndex('civic.town-hall');
  const road = coverCode('road.asphalt');
  const cottage = buildingIndex('home.cottage');
  // Radius of the town in blocks, if all of it were dry land.
  const radius = Math.sqrt(target / PER_BLOCK / Math.PI);
  let placed = 0;

  const put = (def: number, tx: number, ty: number): boolean => {
    const variants = (BUILDINGS[def] as BuildingDef).variants.length;
    const id = world.place(def, tx, ty, (rand() * variants) | 0, Number.NEGATIVE_INFINITY);
    if (id >= 0) placed++;
    return id >= 0;
  };

  const unit = Math.sqrt(PITCH_X * PITCH_Y);
  for (let shell = 0; placed < target; shell++) {
    // Shells are rings of equal distance, so the town grows as a disc and not as a square. Blocks are wider
    // than tall, so a ring reaches further in block rows than in block columns.
    const reachX = Math.ceil(((shell + 1) * unit) / PITCH_X);
    const reachY = Math.ceil(((shell + 1) * unit) / PITCH_Y);
    for (let by = -reachY; by <= reachY && placed < target; by++)
      for (let bx = -reachX; bx <= reachX && placed < target; bx++) {
        const dist = Math.hypot(bx * PITCH_X, by * PITCH_Y) / unit;
        if (Math.floor(dist) !== shell) continue;
        const x0 = bx * PITCH_X;
        const y0 = by * PITCH_Y;
        for (let i = 0; i <= PITCH_X; i++) {
          world.setCover(x0 + i, y0, road);
          world.setCover(x0 + i, y0 + PITCH_Y, road);
        }
        for (let j = 1; j < PITCH_Y; j++) {
          world.setCover(x0, y0 + j, road);
          world.setCover(x0 + PITCH_X, y0 + j, road);
        }
        if (bx === 0 && by === 0) {
          // The town hall, with an open square in front of it.
          put(hall, x0 + 5, y0 + 1);
          yield placed;
          continue;
        }

        const ring = RINGS.findIndex(([until]) => dist / Math.max(1, radius) < until);
        const picker = pickers[ring] as Picker;
        for (let row = 1; row < PITCH_Y && placed < target; row += 2) {
          let x = 1;
          while (x < PITCH_X && placed < target) {
            // Now and then a lot stays empty, so the town has yards and the trees that stood there.
            if (rand() < 0.08) {
              x += 1 + ((rand() * 2) | 0);
              continue;
            }
            const def = pick(picker, rand());
            const fw = (BUILDINGS[def] as BuildingDef).fw;
            if (x + fw <= PITCH_X && put(def, x0 + x, y0 + row)) x += fw;
            // The last lot of a row may be too narrow for the building that was drawn: a cottage fits.
            else if (x + 2 <= PITCH_X && put(cottage, x0 + x, y0 + row)) x += 2;
            else x++;
          }
        }
        yield placed;
      }
  }
  return placed;
}

/** Build the whole stress city at once. For tests and tools; a page should step the generator instead. */
export function buildStressCity(world: World, target: number, seed = 1): number {
  const run = stressCity(world, target, seed);
  for (;;) {
    const step = run.next();
    if (step.done) return step.value;
  }
}
