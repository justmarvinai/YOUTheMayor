// A chunk: the tiles of one 16×16 square of the world. Chunks are generated from the terrain the first time
// something looks at them and then kept, with the player's changes written into the same arrays.
import { CHUNK_TILES } from '../../core/units';
import { GRASS, natureAt, SAND, T_SAND, T_SHORE, type Terrain, WATER } from './terrain';

export const CHUNK_AREA = CHUNK_TILES * CHUNK_TILES;

/** Ground cover is what the player has laid on a tile: a code from src/data/covers.ts, or 0 for none. */
export { COVER_NONE } from '../../data/covers';

export interface Chunk {
  readonly cx: number;
  readonly cy: number;
  /** Tile class per tile: WATER, SAND or GRASS. */
  readonly terr: Uint8Array;
  /** Natural object per tile: a NATURE_ code, 0 for none. */
  readonly nature: Uint8Array;
  /** Ground cover per tile: a cover code (src/data/covers.ts), 0 for none. */
  readonly cover: Uint8Array;
  /** The entity standing on the tile, as its id plus one, or 0. */
  readonly occ: Int32Array;
}

/** The generated part of a chunk. Small enough to be made in a worker and sent across. */
export interface ChunkTiles {
  terr: Uint8Array;
  nature: Uint8Array;
}

// Heights are needed at every tile's centre and at eight points on its edge. Neighbouring tiles share those
// points, so they are taken once from a lattice with half-tile spacing.
const LATTICE = CHUNK_TILES * 2 + 1;
const heights = new Float64Array(LATTICE * LATTICE);

/** Generate the tiles of chunk (cx, cy). The result is the same as asking `tileClass` and `natureAt` per tile. */
export function generateTiles(t: Terrain, cx: number, cy: number): ChunkTiles {
  const x0 = cx * CHUNK_TILES;
  const y0 = cy * CHUNK_TILES;
  for (let j = 0; j < LATTICE; j++)
    for (let i = 0; i < LATTICE; i++) heights[j * LATTICE + i] = t.height(x0 + i / 2, y0 + j / 2);

  const terr = new Uint8Array(CHUNK_AREA);
  const nature = new Uint8Array(CHUNK_AREA);
  for (let ty = 0; ty < CHUNK_TILES; ty++)
    for (let tx = 0; tx < CHUNK_TILES; tx++) {
      const o = ty * 2 * LATTICE + tx * 2;
      const centre = heights[o + LATTICE + 1] as number;
      let cls = WATER;
      if (centre >= T_SHORE) {
        let mn = centre;
        for (let j = 0; j < 3; j++)
          for (let i = 0; i < 3; i++) {
            const h = heights[o + j * LATTICE + i] as number;
            if (h < mn) mn = h;
          }
        cls = mn < T_SAND + 0.003 ? SAND : GRASS;
      }
      const k = ty * CHUNK_TILES + tx;
      terr[k] = cls;
      if (cls === GRASS) nature[k] = natureAt(t, x0 + tx, y0 + ty);
    }
  return { terr, nature };
}

export function makeChunk(cx: number, cy: number, tiles: ChunkTiles): Chunk {
  return {
    cx,
    cy,
    terr: tiles.terr,
    nature: tiles.nature,
    cover: new Uint8Array(CHUNK_AREA),
    occ: new Int32Array(CHUNK_AREA),
  };
}
