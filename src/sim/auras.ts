// Aura grids (docs/ARCHITECTURE.md section 3): per chunk, a number for every tile. Only chunks that hold something
// take memory, and a question costs the size of the window, never the size of the city.
//
// A point grid keeps values on single tiles: a source (a decoration's Beauty, a home's residents) adds its value on
// one tile, and a building asks for the sum over its footprint widened by a radius. A cover grid keeps, for every
// tile, how many sources reach it: a Well stamps its footprint widened by its radius, and a home asks whether any of
// its own tiles is reached.
import { cell, mod, packXY } from '../core/grid';
import { CHUNK_TILES } from '../core/units';

const AREA = CHUNK_TILES * CHUNK_TILES;

/**
 * Add the values of a rectangle of tiles, `w` by `h` from (x0, y0), to `out`, row by row: one look-up per chunk, for
 * the overlays, which want whole regions at once.
 */
function addRect(
  chunks: ReadonlyMap<number, ArrayLike<number>>,
  x0: number,
  y0: number,
  w: number,
  h: number,
  out: { [i: number]: number },
): void {
  const x1 = x0 + w - 1;
  const y1 = y0 + h - 1;
  for (let cy = cell(y0, CHUNK_TILES); cy <= cell(y1, CHUNK_TILES); cy++)
    for (let cx = cell(x0, CHUNK_TILES); cx <= cell(x1, CHUNK_TILES); cx++) {
      const a = chunks.get(packXY(cx, cy));
      if (!a) continue;
      const ox = cx * CHUNK_TILES;
      const oy = cy * CHUNK_TILES;
      const i0 = Math.max(x0, ox) - ox;
      const i1 = Math.min(x1, ox + CHUNK_TILES - 1) - ox;
      for (let j = Math.max(y0, oy) - oy; j <= Math.min(y1, oy + CHUNK_TILES - 1) - oy; j++) {
        const row = (oy + j - y0) * w + ox - x0;
        for (let i = i0; i <= i1; i++) out[row + i] = (out[row + i] as number) + (a[j * CHUNK_TILES + i] as number);
      }
    }
}

export class PointGrid {
  private readonly chunks = new Map<number, Float64Array>();

  /** Add `v` on a tile (negative to take it away again). */
  add(tx: number, ty: number, v: number): void {
    const key = packXY(cell(tx, CHUNK_TILES), cell(ty, CHUNK_TILES));
    let a = this.chunks.get(key);
    if (!a) {
      a = new Float64Array(AREA);
      this.chunks.set(key, a);
    }
    a[mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES)] += v;
  }

  /** The value on one tile. */
  at(tx: number, ty: number): number {
    const a = this.chunks.get(packXY(cell(tx, CHUNK_TILES), cell(ty, CHUNK_TILES)));
    return a ? (a[mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES)] as number) : 0;
  }

  /** Add the values of the `w` by `h` tiles from (x0, y0) to `out`, row by row. */
  addRect(x0: number, y0: number, w: number, h: number, out: Float64Array): void {
    addRect(this.chunks, x0, y0, w, h, out);
  }

  /** The sum over a rectangle of tiles, corners included. */
  sum(x0: number, y0: number, x1: number, y1: number): number {
    let s = 0;
    for (let cy = cell(y0, CHUNK_TILES); cy <= cell(y1, CHUNK_TILES); cy++)
      for (let cx = cell(x0, CHUNK_TILES); cx <= cell(x1, CHUNK_TILES); cx++) {
        const a = this.chunks.get(packXY(cx, cy));
        if (!a) continue;
        const ox = cx * CHUNK_TILES;
        const oy = cy * CHUNK_TILES;
        const i0 = Math.max(x0, ox) - ox;
        const i1 = Math.min(x1, ox + CHUNK_TILES - 1) - ox;
        for (let j = Math.max(y0, oy) - oy; j <= Math.min(y1, oy + CHUNK_TILES - 1) - oy; j++)
          for (let i = i0; i <= i1; i++) s += a[j * CHUNK_TILES + i] as number;
      }
    // Adding and taking away the same whole numbers is exact; this only guards against drift from fractions.
    return Math.abs(s) < 1e-9 ? 0 : s;
  }

  clear(): void {
    this.chunks.clear();
  }

  /** Chunks that hold memory, for the debug panel and tests. */
  get chunkCount(): number {
    return this.chunks.size;
  }
}

/** For one cover need: on every tile, how many buildings that serve it reach that tile. */
export class CoverGrid {
  private readonly chunks = new Map<number, Int32Array>();

  /** Add `v` (1 for a source that comes, -1 for one that goes) on every tile of a rectangle, corners included. */
  stamp(x0: number, y0: number, x1: number, y1: number, v: number): void {
    for (let cy = cell(y0, CHUNK_TILES); cy <= cell(y1, CHUNK_TILES); cy++)
      for (let cx = cell(x0, CHUNK_TILES); cx <= cell(x1, CHUNK_TILES); cx++) {
        const key = packXY(cx, cy);
        let a = this.chunks.get(key);
        if (!a) {
          a = new Int32Array(AREA);
          this.chunks.set(key, a);
        }
        const ox = cx * CHUNK_TILES;
        const oy = cy * CHUNK_TILES;
        const i0 = Math.max(x0, ox) - ox;
        const i1 = Math.min(x1, ox + CHUNK_TILES - 1) - ox;
        for (let j = Math.max(y0, oy) - oy; j <= Math.min(y1, oy + CHUNK_TILES - 1) - oy; j++)
          for (let i = i0; i <= i1; i++) a[j * CHUNK_TILES + i] += v;
      }
  }

  /** How many sources reach one tile. */
  at(tx: number, ty: number): number {
    const a = this.chunks.get(packXY(cell(tx, CHUNK_TILES), cell(ty, CHUNK_TILES)));
    return a ? (a[mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES)] as number) : 0;
  }

  /** Add, for each of the `w` by `h` tiles from (x0, y0), how many sources reach it to `out`, row by row. */
  addRect(x0: number, y0: number, w: number, h: number, out: Int32Array): void {
    addRect(this.chunks, x0, y0, w, h, out);
  }

  /** Whether some source reaches at least one tile of a rectangle. */
  any(x0: number, y0: number, x1: number, y1: number): boolean {
    for (let cy = cell(y0, CHUNK_TILES); cy <= cell(y1, CHUNK_TILES); cy++)
      for (let cx = cell(x0, CHUNK_TILES); cx <= cell(x1, CHUNK_TILES); cx++) {
        const a = this.chunks.get(packXY(cx, cy));
        if (!a) continue;
        const ox = cx * CHUNK_TILES;
        const oy = cy * CHUNK_TILES;
        const i0 = Math.max(x0, ox) - ox;
        const i1 = Math.min(x1, ox + CHUNK_TILES - 1) - ox;
        for (let j = Math.max(y0, oy) - oy; j <= Math.min(y1, oy + CHUNK_TILES - 1) - oy; j++)
          for (let i = i0; i <= i1; i++) if ((a[j * CHUNK_TILES + i] as number) > 0) return true;
      }
    return false;
  }

  clear(): void {
    this.chunks.clear();
  }

  /** Chunks that hold memory, for the debug panel and tests. */
  get chunkCount(): number {
    return this.chunks.size;
  }
}
