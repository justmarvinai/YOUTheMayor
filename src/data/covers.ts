// Ground covers: roads and paths. A cover is laid tile by tile and drawn with 16 auto-tiles chosen by which of
// its four neighbours it joins. Systems read these records and never name a cover.

export interface CoverDef {
  readonly id: string;
  /** The City Rank that unlocks it. */
  readonly rank: number;
  /** Sprite id prefix of the 16 auto-tiles: `${tiles}00` to `${tiles}15`, by the mask N=1, E=2, S=4, W=8. */
  readonly tiles: string;
  /** The covers it runs into on a shared side. A road joins only roads, so it keeps its pavement next to a path. */
  readonly joins: readonly string[];
  /** Street lamps stand along its straight stretches. */
  readonly lamps?: boolean;
  /** Cars drive on it. */
  readonly traffic?: boolean;
  /**
   * Where people walk on it, in pixels from the middle line, on both sides: on a road the pavements, on a track
   * the wheel ruts, on a path its middle.
   */
  readonly walk: number;
  /** Coins per tile, flat (docs/ECONOMY.md section 2: roads are never taxed). */
  readonly price: number;
  /** The road bonus of a building whose footprint it touches (docs/ECONOMY.md section 3). */
  readonly road: number;
  /** The 24×24 miniature for the build bar: the name of a `mini.*` sprite. */
  readonly mini?: string;
}

/**
 * The code a chunk stores for a cover is its index here plus one; 0 is bare ground. Saves keep a table of ids
 * beside the codes, so adding or reordering entries never breaks one.
 */
export const COVERS: readonly CoverDef[] = [
  {
    id: 'road.asphalt',
    rank: 1,
    tiles: 'road.asphalt.m',
    joins: ['road.asphalt'],
    lamps: true,
    traffic: true,
    walk: 6,
    price: 4,
    road: 0.25,
    mini: 'road',
  },
  {
    id: 'road.dirt',
    rank: 1,
    tiles: 'road.dirt.m',
    joins: ['road.dirt', 'road.asphalt', 'path.gravel'],
    walk: 3,
    price: 1,
    road: 0.1,
    mini: 'dirt',
  },
  {
    id: 'path.gravel',
    rank: 2,
    tiles: 'path.gravel.m',
    joins: ['path.gravel', 'road.asphalt', 'road.dirt'],
    walk: 2,
    price: 2,
    road: 0,
    mini: 'gravel',
  },
];

/** Bare ground. */
export const COVER_NONE = 0;

const codes = new Map(COVERS.map((d, i) => [d.id, i + 1]));

/** The code a chunk stores for a cover. */
export function coverCode(id: string): number {
  const c = codes.get(id);
  if (c === undefined) throw new Error(`Unknown cover: ${id}`);
  return c;
}

/** The definition behind a code, or undefined for bare ground and unknown codes. */
export function coverDef(code: number): CoverDef | undefined {
  return COVERS[code - 1];
}

const K = COVERS.length + 1;
const JOIN = new Uint8Array(K * K);
COVERS.forEach((d, i) => {
  for (const other of d.joins) JOIN[(i + 1) * K + coverCode(other)] = 1;
});

/** True if a tile of cover `a` runs into a neighbouring tile of cover `b`. Bare ground joins nothing. */
export function coverJoins(a: number, b: number): boolean {
  return a > 0 && a < K && b < K && JOIN[a * K + b] === 1;
}

/** The road bonus a cover code gives: indexed by code, 0 for bare ground. */
export const ROAD_BONUS: Float64Array = Float64Array.from([0, ...COVERS.map((d) => d.road)]);
