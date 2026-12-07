// The world of one city: endless terrain in chunks, the entities standing on it, and a note of what changed where.
// Nothing here knows about drawing. The renderer reads tiles and entities per region and compares revision
// numbers to learn that a region must be rebuilt, so nothing ever scans the whole city.
//
// Everything the player changes on the ground (roads, felled or planted trees) is written into the chunk's own
// arrays, and the chunk is noted as edited. A save stores the edited chunks and the entities; every other chunk
// comes back from the seed exactly as it was.

import { cell, mod, packXY } from '../../core/grid';
import { CHUNK_TILES, REGION_TILES } from '../../core/units';
import { BUILDINGS, type BuildingDef } from '../../data/buildings';
import { COVER_NONE, coverJoins } from '../../data/covers';
import { type Chunk, type ChunkTiles, generateTiles, makeChunk } from './chunk';
import { COND_NORMAL, EntityTable } from './entities';
import { NATURE_NONE, type Terrain, WATER } from './terrain';

/**
 * Whoever keeps numbers about what stands where (the economy) hears of every change here, so it never has to scan
 * the city to find out.
 */
export interface WorldListener {
  /** A building now stands on its tiles. */
  placed(id: number): void;
  /** A building is about to be taken away. It still stands on its tiles. */
  removing(id: number): void;
  /** The road or path on a tile changed. */
  covered(tx: number, ty: number): void;
  /**
   * What grows on the tiles of a rectangle (corners included) changed: a tree was felled or planted back, or a
   * road or a building cleared it. Told after the tiles changed, and after `placed` when a building cleared them.
   */
  grown(x0: number, y0: number, x1: number, y1: number): void;
}

export class World {
  readonly terrain: Terrain;
  /**
   * Told of every building placed or removed and every change of cover or of what grows on a tile. Restoring a
   * saved chunk is not told.
   */
  listener: WorldListener | null = null;
  readonly entities = new EntityTable();
  /** World time in milliseconds. Whoever runs the world advances it. */
  now = 0;
  private readonly chunks = new Map<number, Chunk>();
  private readonly revs = new Map<number, number>();
  private readonly byRegion = new Map<number, number[]>();
  /** Chunks whose ground the player has changed, by key. */
  private readonly edited = new Set<number>();

  constructor(terrain: Terrain) {
    this.terrain = terrain;
  }

  /** How many chunks exist so far. */
  get chunkCount(): number {
    return this.chunks.size;
  }

  // ── chunks ────────────────────────────────────────────────────────────────────────────

  /** The chunk at chunk coordinates, generated now if it does not exist yet. */
  chunk(cx: number, cy: number): Chunk {
    const key = packXY(cx, cy);
    let c = this.chunks.get(key);
    if (!c) {
      c = makeChunk(cx, cy, generateTiles(this.terrain, cx, cy));
      this.chunks.set(key, c);
    }
    return c;
  }

  /** The chunk if it exists already. */
  peek(cx: number, cy: number): Chunk | undefined {
    return this.chunks.get(packXY(cx, cy));
  }

  /** The chunks whose ground the player has changed: what a save must store besides the entities. */
  *editedChunks(): Generator<Chunk> {
    for (const key of this.edited) {
      const c = this.chunks.get(key);
      if (c) yield c;
    }
  }

  /** How many chunks hold changes. */
  get editedCount(): number {
    return this.edited.size;
  }

  /**
   * Put a saved chunk back: its terrain comes from the seed, its ground cover and nature from the save. Run this
   * before the entities are restored.
   */
  restoreChunk(cx: number, cy: number, cover: Uint8Array, nature: Uint8Array): void {
    const c = this.chunk(cx, cy);
    c.cover.set(cover);
    c.nature.set(nature);
    this.edited.add(packXY(cx, cy));
    const x = cx * CHUNK_TILES;
    const y = cy * CHUNK_TILES;
    // Auto-tiles at the border depend on this chunk, and they may lie in the neighbouring regions.
    for (const [tx, ty] of [
      [x, y],
      [x - 1, y],
      [x, y - 1],
      [x + CHUNK_TILES, y],
      [x, y + CHUNK_TILES],
    ] as const)
      this.touch(tx, ty);
  }

  /** Take over tiles that were generated elsewhere (a worker). Ignored if the chunk exists: it may hold changes. */
  adopt(cx: number, cy: number, tiles: ChunkTiles): void {
    const key = packXY(cx, cy);
    if (!this.chunks.has(key)) this.chunks.set(key, makeChunk(cx, cy, tiles));
  }

  /** True when all 16 chunks of a region exist. */
  regionLoaded(rx: number, ry: number): boolean {
    const n = REGION_TILES / CHUNK_TILES;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) if (!this.chunks.has(packXY(rx * n + i, ry * n + j))) return false;
    return true;
  }

  // ── tiles ─────────────────────────────────────────────────────────────────────────────

  private at(tx: number, ty: number): Chunk {
    return this.chunk(cell(tx, CHUNK_TILES), cell(ty, CHUNK_TILES));
  }

  terr(tx: number, ty: number): number {
    return this.at(tx, ty).terr[mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES)] as number;
  }

  nature(tx: number, ty: number): number {
    return this.at(tx, ty).nature[mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES)] as number;
  }

  /**
   * How many tiles of a rectangle (corners included) hold a natural object with a code from `first` to `last`: the
   * trees near a lumber camp, the trees and bushes that make a spot pretty. Reads each chunk once.
   */
  countNature(x0: number, y0: number, x1: number, y1: number, first: number, last: number): number {
    let n = 0;
    for (let cy = cell(y0, CHUNK_TILES); cy <= cell(y1, CHUNK_TILES); cy++)
      for (let cx = cell(x0, CHUNK_TILES); cx <= cell(x1, CHUNK_TILES); cx++) {
        const a = this.chunk(cx, cy).nature;
        const ox = cx * CHUNK_TILES;
        const oy = cy * CHUNK_TILES;
        const i0 = Math.max(x0, ox) - ox;
        const i1 = Math.min(x1, ox + CHUNK_TILES - 1) - ox;
        for (let j = Math.max(y0, oy) - oy; j <= Math.min(y1, oy + CHUNK_TILES - 1) - oy; j++)
          for (let i = i0; i <= i1; i++) {
            const code = a[j * CHUNK_TILES + i] as number;
            if (code >= first && code <= last) n++;
          }
      }
    return n;
  }

  /**
   * What grows on each of the `w` by `h` tiles from (x0, y0), into `out` row by row; tiles of chunks that do not
   * exist yet are left as they are. For the overlays, which want whole regions at once without making chunks.
   */
  natureRect(x0: number, y0: number, w: number, h: number, out: Uint8Array): void {
    const x1 = x0 + w - 1;
    const y1 = y0 + h - 1;
    for (let cy = cell(y0, CHUNK_TILES); cy <= cell(y1, CHUNK_TILES); cy++)
      for (let cx = cell(x0, CHUNK_TILES); cx <= cell(x1, CHUNK_TILES); cx++) {
        const a = this.peek(cx, cy)?.nature;
        if (!a) continue;
        const ox = cx * CHUNK_TILES;
        const oy = cy * CHUNK_TILES;
        const i0 = Math.max(x0, ox) - ox;
        const i1 = Math.min(x1, ox + CHUNK_TILES - 1) - ox;
        for (let j = Math.max(y0, oy) - oy; j <= Math.min(y1, oy + CHUNK_TILES - 1) - oy; j++) {
          const row = (oy + j - y0) * w + ox - x0;
          for (let i = i0; i <= i1; i++) out[row + i] = a[j * CHUNK_TILES + i] as number;
        }
      }
  }

  cover(tx: number, ty: number): number {
    return this.at(tx, ty).cover[mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES)] as number;
  }

  /** The entity on a tile, or -1. */
  occupant(tx: number, ty: number): number {
    return (this.at(tx, ty).occ[mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES)] as number) - 1;
  }

  /** The entity on a tile, or -1, without making the chunk: a chunk that does not exist yet holds nothing. */
  peekOccupant(tx: number, ty: number): number {
    const c = this.chunks.get(packXY(cell(tx, CHUNK_TILES), cell(ty, CHUNK_TILES)));
    return c ? (c.occ[mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES)] as number) - 1 : -1;
  }

  /** The cover of a tile without making the chunk: a chunk that does not exist yet has no roads. */
  peekCover(tx: number, ty: number): number {
    const c = this.chunks.get(packXY(cell(tx, CHUNK_TILES), cell(ty, CHUNK_TILES)));
    return c ? (c.cover[mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES)] as number) : COVER_NONE;
  }

  /** The sides on which a tile's cover runs into its neighbours' (N=1, E=2, S=4, W=8): its auto-tile. */
  coverMask(tx: number, ty: number): number {
    const c = this.cover(tx, ty);
    return (
      (coverJoins(c, this.cover(tx, ty - 1)) ? 1 : 0) |
      (coverJoins(c, this.cover(tx + 1, ty)) ? 2 : 0) |
      (coverJoins(c, this.cover(tx, ty + 1)) ? 4 : 0) |
      (coverJoins(c, this.cover(tx - 1, ty)) ? 8 : 0)
    );
  }

  /** Plant, fell or change the natural object on a tile. */
  setNature(tx: number, ty: number, code: number): void {
    const c = this.at(tx, ty);
    const k = mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES);
    if (c.nature[k] === code) return;
    c.nature[k] = code;
    this.edited.add(packXY(c.cx, c.cy));
    this.touch(tx, ty);
    this.listener?.grown(tx, ty, tx, ty);
  }

  /** True if a road or path may be laid here: dry, free ground. */
  canPave(tx: number, ty: number): boolean {
    return this.terr(tx, ty) !== WATER && this.occupant(tx, ty) < 0;
  }

  /** Lay or lift ground cover. Laying it clears what grew there. Returns false if the tile is not free. */
  setCover(tx: number, ty: number, cover: number): boolean {
    if (cover !== COVER_NONE && !this.canPave(tx, ty)) return false;
    const c = this.at(tx, ty);
    const k = mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES);
    if (c.cover[k] === cover) return true;
    c.cover[k] = cover;
    const felled = cover !== COVER_NONE && c.nature[k] !== NATURE_NONE;
    if (felled) c.nature[k] = NATURE_NONE;
    this.edited.add(packXY(c.cx, c.cy));
    // The four neighbours change their auto-tile too, and they may lie in another region.
    this.touch(tx, ty);
    this.touch(tx - 1, ty);
    this.touch(tx + 1, ty);
    this.touch(tx, ty - 1);
    this.touch(tx, ty + 1);
    this.listener?.covered(tx, ty);
    if (felled) this.listener?.grown(tx, ty, tx, ty);
    return true;
  }

  /**
   * Put a tile's cover and nature back as they were before an action. Nothing is checked: undo restores a state
   * that was valid, after taking away what the action added.
   */
  restoreTile(tx: number, ty: number, cover: number, nature: number): void {
    const c = this.at(tx, ty);
    const k = mod(ty, CHUNK_TILES) * CHUNK_TILES + mod(tx, CHUNK_TILES);
    if (c.cover[k] === cover && c.nature[k] === nature) return;
    const covered = c.cover[k] !== cover;
    const grown = c.nature[k] !== nature;
    c.cover[k] = cover;
    c.nature[k] = nature;
    this.edited.add(packXY(c.cx, c.cy));
    this.touch(tx, ty);
    this.touch(tx - 1, ty);
    this.touch(tx + 1, ty);
    this.touch(tx, ty - 1);
    this.touch(tx, ty + 1);
    if (covered) this.listener?.covered(tx, ty);
    if (grown) this.listener?.grown(tx, ty, tx, ty);
  }

  // ── entities ──────────────────────────────────────────────────────────────────────────

  /** True if the footprint is dry, uncovered and unoccupied. Trees do not block: building clears them. */
  canPlace(def: BuildingDef, tx: number, ty: number): boolean {
    for (let j = 0; j < def.fh; j++)
      for (let i = 0; i < def.fw; i++) {
        const c = this.at(tx + i, ty + j);
        const k = mod(ty + j, CHUNK_TILES) * CHUNK_TILES + mod(tx + i, CHUNK_TILES);
        if (c.terr[k] === WATER || c.cover[k] !== COVER_NONE || c.occ[k] !== 0) return false;
      }
    return true;
  }

  /** Put a building with its top-left footprint tile at (tx, ty). Returns its id, or -1 if it does not fit. */
  place(defIndex: number, tx: number, ty: number, variant = 0, born = this.now, cond = COND_NORMAL): number {
    const def = BUILDINGS[defIndex];
    if (!def || !this.canPlace(def, tx, ty)) return -1;
    return this.put(defIndex, def, tx, ty, variant, born, cond);
  }

  /**
   * Put a saved building back. The ground is not checked (the save was valid when it was written, and a building
   * must never be lost to a later change of the terrain); only another building in the way stops it. It does not
   * pop in. Returns its id, or -1.
   */
  restore(defIndex: number, tx: number, ty: number, variant: number, cond: number): number {
    const def = BUILDINGS[defIndex];
    if (!def) return -1;
    for (let j = 0; j < def.fh; j++) for (let i = 0; i < def.fw; i++) if (this.occupant(tx + i, ty + j) >= 0) return -1;
    return this.put(defIndex, def, tx, ty, variant, Number.NEGATIVE_INFINITY, cond);
  }

  private put(
    defIndex: number,
    def: BuildingDef,
    tx: number,
    ty: number,
    variant: number,
    born: number,
    cond: number,
  ): number {
    const id = this.entities.add(defIndex, tx, ty, variant, born, cond);
    let cleared = false;
    for (let j = 0; j < def.fh; j++)
      for (let i = 0; i < def.fw; i++) {
        const c = this.at(tx + i, ty + j);
        const k = mod(ty + j, CHUNK_TILES) * CHUNK_TILES + mod(tx + i, CHUNK_TILES);
        c.occ[k] = id + 1;
        // Building clears what grew there. That is a change to the ground, which a save must keep.
        if (c.nature[k] !== NATURE_NONE) {
          c.nature[k] = NATURE_NONE;
          this.edited.add(packXY(c.cx, c.cy));
          cleared = true;
        }
        this.touch(tx + i, ty + j);
      }
    const key = packXY(cell(tx, REGION_TILES), cell(ty, REGION_TILES));
    const list = this.byRegion.get(key);
    if (list) list.push(id);
    else this.byRegion.set(key, [id]);
    this.listener?.placed(id);
    if (cleared) this.listener?.grown(tx, ty, tx + def.fw - 1, ty + def.fh - 1);
    return id;
  }

  remove(id: number): void {
    const e = this.entities;
    if (!e.alive(id)) return;
    this.listener?.removing(id);
    const def = BUILDINGS[e.def[id] as number] as BuildingDef;
    const tx = e.x[id] as number;
    const ty = e.y[id] as number;
    for (let j = 0; j < def.fh; j++)
      for (let i = 0; i < def.fw; i++) {
        const c = this.at(tx + i, ty + j);
        c.occ[mod(ty + j, CHUNK_TILES) * CHUNK_TILES + mod(tx + i, CHUNK_TILES)] = 0;
        this.touch(tx + i, ty + j);
      }
    const list = this.byRegion.get(packXY(cell(tx, REGION_TILES), cell(ty, REGION_TILES)));
    if (list) {
      const at = list.indexOf(id);
      if (at >= 0) {
        list[at] = list[list.length - 1] as number;
        list.pop();
      }
    }
    e.remove(id);
  }

  /** Draw a building again: something about its look changed (a field was replanted). */
  redraw(id: number): void {
    const e = this.entities;
    if (!e.alive(id)) return;
    const def = BUILDINGS[e.def[id] as number] as BuildingDef;
    const x = e.x[id] as number;
    const y = e.y[id] as number;
    this.touch(x, y);
    this.touch(x + def.fw - 1, y + def.fh - 1);
  }

  /**
   * Buildings with their top-left tile in a rectangle of tiles (corners included), into `out`, at most `max`.
   * Costs the regions the rectangle touches, so keep it to what is on screen.
   */
  entitiesInRect(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    out: number[],
    max = Number.POSITIVE_INFINITY,
  ): number[] {
    out.length = 0;
    const e = this.entities;
    for (let ry = cell(y0, REGION_TILES); ry <= cell(y1, REGION_TILES); ry++)
      for (let rx = cell(x0, REGION_TILES); rx <= cell(x1, REGION_TILES); rx++)
        for (const id of this.entitiesIn(rx, ry)) {
          const x = e.x[id] as number;
          const y = e.y[id] as number;
          if (x < x0 || x > x1 || y < y0 || y > y1) continue;
          out.push(id);
          if (out.length >= max) return out;
        }
    return out;
  }

  /** The entities whose top-left tile lies in a region. Do not change the list. */
  entitiesIn(rx: number, ry: number): readonly number[] {
    return this.byRegion.get(packXY(rx, ry)) ?? NONE;
  }

  // ── change tracking ───────────────────────────────────────────────────────────────────

  /** A number that grows whenever something visible changes in the region. */
  revision(rx: number, ry: number): number {
    return this.revs.get(packXY(rx, ry)) ?? 0;
  }

  private touch(tx: number, ty: number): void {
    const key = packXY(cell(tx, REGION_TILES), cell(ty, REGION_TILES));
    this.revs.set(key, (this.revs.get(key) ?? 0) + 1);
  }
}

const NONE: readonly number[] = [];
