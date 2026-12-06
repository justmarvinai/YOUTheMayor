/** Tile size in art pixels. Everything in the world sits on this grid. */
export const TS = 16;

/** A chunk is the unit of terrain painting and tile storage: 16×16 tiles, 256×256 art pixels. */
export const CHUNK_TILES = 16;
export const CHUNK_PX = CHUNK_TILES * TS;

/** A region is the unit of render batches and far-zoom impostors: 4×4 chunks, 64×64 tiles, 1024×1024 art pixels. */
export const REGION_CHUNKS = 4;
export const REGION_TILES = REGION_CHUNKS * CHUNK_TILES;
export const REGION_PX = REGION_TILES * TS;
