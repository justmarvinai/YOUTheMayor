// Small versions of sprites for far zoom. At level n every block of 2ⁿ×2ⁿ pixels becomes one pixel, chosen from
// the block's own colours, so the result stays inside the palette and stays crisp. Scaling in the GPU cannot do
// that; it would either blur or drop rows at random.
//
// Where the block grid starts matters: a building must reduce the same way wherever it stands. So the grid is
// tied to the sprite's anchor (the point that is placed on the map), not to the sprite's corner.
import { mod } from '../core/grid';
import { Pix } from './pix';

/**
 * How the dark outline of a sprite is treated.
 *   outline  it wins, so the small sprite has a full outline again (bold, like a tiny icon)
 *   drop     it is left out and only the body remains (clean and light, like a model)
 *   plain    it is counted like any other colour
 */
export type ReduceMode = 'outline' | 'drop' | 'plain';

/** The two looks the owner chooses between for far zoom, as one mode per level from 1 to LOD_LEVELS. */
export const LOD_STYLES = {
  bold: ['outline', 'plain', 'plain', 'plain'],
  clean: ['drop', 'drop', 'drop', 'drop'],
} as const satisfies Record<string, readonly ReduceMode[]>;
export type LodStyle = keyof typeof LOD_STYLES;

/** Number of reduced levels. Level 0 is the sprite as drawn; level n shows 2ⁿ art pixels per pixel. */
export const LOD_LEVELS = 4;

/** A block becomes a pixel when at least this share of it is filled. */
const COVER = 0.4;
/** A block is lit at night when at least this share of it is light. Lights are small; a far town must still glitter. */
const LIT = 0.1;

// Perceived brightness of a packed ABGR colour, for breaking ties.
const luma = (c: number): number => (c & 255) * 0.299 + ((c >>> 8) & 255) * 0.587 + ((c >>> 16) & 255) * 0.114;

/** Size and anchor of a sprite at a level. */
export function levelSize(
  w: number,
  h: number,
  ax: number,
  ay: number,
  level: number,
): { w: number; h: number; ax: number; ay: number; px: number; py: number } {
  const b = 1 << level;
  // Emptiness added on the left and top so that the anchor falls on a block boundary.
  const px = mod(-ax, b);
  const py = mod(-ay, b);
  return { w: Math.ceil((w + px) / b), h: Math.ceil((h + py) / b), ax: (ax + px) / b, ay: (ay + py) / b, px, py };
}

// Votes for the colours of one block. Blocks have at most 256 pixels and usually three or four colours.
const voteCol: number[] = [];
const voteN: number[] = [];
function winner(count: number): number {
  let best = 0;
  let bn = 0;
  let bl = 1e9;
  for (let k = 0; k < count; k++) {
    const n = voteN[k] as number;
    const l = luma(voteCol[k] as number);
    // Ties go to the darker colour: it keeps windows and doors, which are what makes a tiny house a house.
    if (n > bn || (n === bn && l < bl)) {
      bn = n;
      bl = l;
      best = voteCol[k] as number;
    }
  }
  return best;
}
function vote(count: number, c: number): number {
  for (let k = 0; k < count; k++)
    if (voteCol[k] === c) {
      (voteN[k] as number)++;
      return count;
    }
  voteCol[count] = c;
  voteN[count] = 1;
  return count + 1;
}

/**
 * A sprite at a level. (ax, ay) is its anchor in its own pixels; the anchor of the result is `levelSize(...)`.
 * `mask` is for shadows and other shapes without an outline: half the block must be filled, nothing more.
 */
export function reduce(p: Pix, ax: number, ay: number, level: number, mode: ReduceMode, mask = false): Pix {
  if (level === 0) return p;
  const b = 1 << level;
  const size = levelSize(p.w, p.h, ax, ay, level);
  const q = new Pix(size.w, size.h);
  const need = Math.ceil(b * b * (mask ? 0.5 : COVER));
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      let filled = 0;
      let colours = 0;
      let rimBest = 0;
      let rimLuma = 1e9;
      let body = 0;
      for (let j = 0; j < b; j++)
        for (let i = 0; i < b; i++) {
          const sx = x * b - size.px + i;
          const sy = y * b - size.py + j;
          const c = p.get(sx, sy);
          if (!c) continue;
          filled++;
          // A rim pixel touches emptiness. After `outline()` those are exactly the outline pixels.
          const rim = !mask && (!p.has(sx - 1, sy) || !p.has(sx + 1, sy) || !p.has(sx, sy - 1) || !p.has(sx, sy + 1));
          if (rim) {
            if (luma(c) < rimLuma) {
              rimLuma = luma(c);
              rimBest = c;
            }
            if (mode !== 'plain') continue;
          }
          body++;
          colours = vote(colours, c);
        }
      if (filled < need) continue;
      if (mode === 'outline' && rimBest) q.d[y * q.w + x] = rimBest;
      else if (body > 0) q.d[y * q.w + x] = winner(colours);
    }
  return q;
}

/** The night-light pixels of a sprite at a level. `body` is the sprite at that level; light never falls outside it. */
export function reduceLight(light: Pix, body: Pix, ax: number, ay: number, level: number): Pix {
  if (level === 0) return light;
  const b = 1 << level;
  const size = levelSize(light.w, light.h, ax, ay, level);
  const q = new Pix(body.w, body.h);
  const need = Math.max(1, Math.round(b * b * LIT));
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      if (!body.d[y * q.w + x]) continue;
      let lit = 0;
      let colours = 0;
      for (let j = 0; j < b; j++)
        for (let i = 0; i < b; i++) {
          const c = light.get(x * b - size.px + i, y * b - size.py + j);
          if (!c) continue;
          lit++;
          colours = vote(colours, c);
        }
      if (lit >= need) q.d[y * q.w + x] = winner(colours);
    }
  return q;
}

/** Halve an RGBA image with partial alpha (a glow) by averaging. Odd sizes are padded with emptiness. */
export function halveRgba(
  data: Uint8ClampedArray,
  w: number,
  h: number,
): { data: Uint8ClampedArray<ArrayBuffer>; w: number; h: number } {
  const nw = (w + 1) >> 1;
  const nh = (h + 1) >> 1;
  const out = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++)
    for (let x = 0; x < nw; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 2; i++) {
          const sx = x * 2 + i;
          const sy = y * 2 + j;
          if (sx >= w || sy >= h) continue;
          const o = (sy * w + sx) * 4;
          const al = data[o + 3] as number;
          r += (data[o] as number) * al;
          g += (data[o + 1] as number) * al;
          b += (data[o + 2] as number) * al;
          a += al;
        }
      const o = (y * nw + x) * 4;
      if (a > 0) {
        out[o] = r / a;
        out[o + 1] = g / a;
        out[o + 2] = b / a;
        out[o + 3] = a / 4;
      }
    }
  return { data: out, w: nw, h: nh };
}
