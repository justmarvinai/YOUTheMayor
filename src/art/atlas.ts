// The sprite atlas: every world sprite at every zoom level, packed into one image for the GPU, with a table
// that says where each one is. Building it needs no browser, so tests can check it.
//
//   colour   one RGBA image: sprites (opaque or empty), shadow masks, and glows (partial alpha)
//   night    two more images with the same layout that hold only the lit pixels, one per light variant
//   table    for every entry and level: the rectangle in the atlas and the offset from the entry's anchor
import { halveRgba, LOD_LEVELS, LOD_STYLES, type LodStyle, levelSize, reduce, reduceLight } from './lod';
import type { Pix } from './pix';

export interface AtlasInput {
  id: string;
  /** Sprite pixels. */
  p?: Pix;
  /** Or an RGBA image with partial alpha (glows). */
  rgba?: { data: Uint8ClampedArray; w: number; h: number };
  /** The anchor inside the sprite: the pixel that is placed on the instance's position. */
  ax: number;
  ay: number;
  /** A mask (a shadow) is reduced without outline rules. */
  mask?: boolean;
  /** The lit pixels of the two night variants. They have the sprite's size. */
  lit?: readonly [Pix, Pix];
}

/** Numbers per table cell: x, y, w, h in the atlas, then the offset of the top-left corner from the anchor. */
export const TABLE_STRIDE = 8;
export const ATLAS_LEVELS = LOD_LEVELS + 1;

export interface Atlas {
  readonly width: number;
  readonly height: number;
  /** RGBA bytes. */
  readonly colour: Uint8Array;
  readonly night: readonly [Uint8Array, Uint8Array];
  /** `entries × ATLAS_LEVELS × TABLE_STRIDE` numbers, entry by entry, level by level. */
  readonly table: Int16Array;
  readonly entries: number;
  readonly index: ReadonlyMap<string, number>;
  /** Share of the atlas area that is used, 0 to 1. */
  readonly fill: number;
}

interface Item {
  entry: number;
  level: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
  x: number;
  y: number;
  p?: Pix;
  rgba?: Uint8ClampedArray;
  lit?: readonly [Pix, Pix];
}

const WIDTH = 1024;

export function buildAtlas(inputs: readonly AtlasInput[], style: LodStyle): Atlas {
  const modes = LOD_STYLES[style];
  const items: Item[] = [];
  const index = new Map<string, number>();

  inputs.forEach((input, entry) => {
    if (index.has(input.id)) throw new Error(`Duplicate atlas entry: ${input.id}`);
    index.set(input.id, entry);
    let rgba = input.rgba;
    for (let level = 0; level < ATLAS_LEVELS; level++) {
      if (input.p) {
        // Every level is made from the full-size sprite, so colours do not drift from level to level.
        const mode = level > 0 ? (modes[level - 1] as (typeof modes)[number]) : 'plain';
        const p = reduce(input.p, input.ax, input.ay, level, mode, input.mask);
        const at = levelSize(input.p.w, input.p.h, input.ax, input.ay, level);
        const lit = input.lit?.map((l) => reduceLight(l, p, input.ax, input.ay, level)) as [Pix, Pix] | undefined;
        items.push({ entry, level, w: p.w, h: p.h, ox: -at.ax, oy: -at.ay, x: 0, y: 0, p, lit });
      } else if (rgba) {
        if (level > 0) rgba = halveRgba(rgba.data, rgba.w, rgba.h);
        const r = Math.ceil(input.ax / (1 << level));
        items.push({ entry, level, w: rgba.w, h: rgba.h, ox: -r, oy: -r, x: 0, y: 0, rgba: rgba.data });
      }
    }
  });

  // Shelf packing: tallest first, left to right, a new shelf when the row is full.
  const order = items.filter((it) => it.w > 0 && it.h > 0).sort((a, b) => b.h - a.h || b.w - a.w);
  let x = 0;
  let y = 0;
  let shelf = 0;
  let used = 0;
  for (const it of order) {
    if (it.w > WIDTH) throw new Error('Sprite wider than the atlas');
    if (x + it.w > WIDTH) {
      x = 0;
      y += shelf;
      shelf = 0;
    }
    it.x = x;
    it.y = y;
    x += it.w;
    shelf = Math.max(shelf, it.h);
    used += it.w * it.h;
  }
  let height = 64;
  while (height < y + shelf) height *= 2;

  const colour = new Uint8Array(WIDTH * height * 4);
  const night: [Uint8Array, Uint8Array] = [new Uint8Array(WIDTH * height * 4), new Uint8Array(WIDTH * height * 4)];
  const c32 = new Uint32Array(colour.buffer);
  const n32 = [new Uint32Array(night[0].buffer), new Uint32Array(night[1].buffer)] as const;
  const table = new Int16Array(inputs.length * ATLAS_LEVELS * TABLE_STRIDE);
  for (const it of items) {
    table.set([it.x, it.y, it.w, it.h, it.ox, it.oy, 0, 0], (it.entry * ATLAS_LEVELS + it.level) * TABLE_STRIDE);
    for (let j = 0; j < it.h; j++) {
      const row = (it.y + j) * WIDTH + it.x;
      if (it.p) c32.set(it.p.d.subarray(j * it.w, (j + 1) * it.w), row);
      else if (it.rgba) colour.set(it.rgba.subarray(j * it.w * 4, (j + 1) * it.w * 4), row * 4);
      if (it.lit)
        for (let v = 0; v < 2; v++)
          (n32[v] as Uint32Array).set((it.lit[v] as Pix).d.subarray(j * it.w, (j + 1) * it.w), row);
    }
  }
  return { width: WIDTH, height, colour, night, table, entries: inputs.length, index, fill: used / (WIDTH * height) };
}

/** One cell of the table as an object. For tools and tests; the renderer reads the table in the shader. */
export function atlasRect(
  a: Atlas,
  entry: number,
  level: number,
): { x: number; y: number; w: number; h: number; ox: number; oy: number } {
  const o = (entry * ATLAS_LEVELS + level) * TABLE_STRIDE;
  const t = a.table;
  return {
    x: t[o] as number,
    y: t[o + 1] as number,
    w: t[o + 2] as number,
    h: t[o + 3] as number,
    ox: t[o + 4] as number,
    oy: t[o + 5] as number,
  };
}
