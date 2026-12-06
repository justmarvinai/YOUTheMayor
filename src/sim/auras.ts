// Aura grids (docs/ARCHITECTURE.md section 3): per chunk, a number for every tile. A source (a decoration's Beauty,
// a home's residents) adds its value on one tile; a building asks for the sum over its footprint widened by a
// radius. Only chunks that hold something take memory, and a question costs the size of the window, never the size
// of the city.
import { cell, mod, packXY } from '../core/grid';
import { CHUNK_TILES } from '../core/units';

const AREA = CHUNK_TILES * CHUNK_TILES;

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
