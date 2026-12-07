// Props new to this game that several sprites share (docs/ART_PIPELINE.md section 4): barrels, crates, sacks,
// a wooden post, and the ground shadow of a small object on its footprint.
// New art, in the style of the art bible; not part of the prototype's reference code.
import { PAL, type Ramp, WD } from '../palette';
import { Pix } from '../pix';
import { SHADOW_INK } from '../sprite';

/** A wooden barrel, 5×7: the lid seen from above, two iron hoops, lit on the left. */
export function barrel(p: Pix, x: number, y: number): void {
  const M = PAL.metal;
  p.map([
    ' TTT ',
    'TsssT',
    'hHHHg',
    'lbbbd',
    'lbbbd',
    'hHHHg',
    ' lbd ',
  ], { T: WD[4], s: WD[2], h: M[4], H: M[3], g: M[1], l: WD[4], b: WD[3], d: WD[1] }, x, y);
}

/** A wooden crate: a lit lid two rows deep, then the front with one plank line, shaded on the right. */
export function crate(p: Pix, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, 2, WD[4]); p.hl(x, y, w, WD[5]);
  p.rect(x, y + 2, w, h - 2, WD[3]); p.hl(x, y + 2, w, WD[2]);
  p.hl(x, y + 2 + ((h - 2) >> 1), w, WD[2]);
  p.vl(x, y + 3, h - 3, WD[4]); p.vl(x + w - 1, y, h, WD[1]);
}

/** A sack of flour or grain, 4×5, tied at the top. */
export function sack(p: Pix, x: number, y: number, R: Ramp = PAL.white): void {
  p.map([
    ' tt ',
    'lbbd',
    'lbbd',
    'bbbd',
    ' bd ',
  ], { t: R[1], l: R[4], b: R[3], d: R[1] }, x, y);
}

/** A square wooden post, 2 wide: lit on the left, shaded on the right. */
export function post(p: Pix, x: number, y: number, h: number): void {
  p.vl(x, y, h, WD[3]); p.vl(x + 1, y, h, WD[1]);
}

/**
 * The ground shadow of a small object, in footprint pixels: an ellipse at its foot, shifted 1 px right (art bible
 * section 8). Buildings draw their shadow from the footprint's top-left corner, so the buffer starts there.
 */
export function footShadow(cx: number, cy: number, rx: number, ry: number): Pix {
  const p = new Pix(Math.ceil(cx + 1 + rx) + 1, Math.ceil(cy + ry) + 1);
  p.ell(cx + 1, cy, rx, ry, SHADOW_INK);
  return p;
}

/**
 * The ground shadow of a building made of separate parts (a hut, a pile, a shed): each part's footprint, given as
 * [x, y, w, h] in footprint pixels, swept toward the bottom-right as `sweepShadow` sweeps a whole footprint, so open
 * ground between the parts stays in the sun.
 */
export function partShadow(fw: number, fh: number, parts: readonly (readonly [number, number, number, number])[], len: number): Pix {
  const p = new Pix(fw * 16 + len, fh * 16 + Math.ceil(len / 2));
  for (const [x, y, w, h] of parts) for (let i = 0; i <= len; i++)
    p.rect(x + i, y + Math.floor(h * 0.45) + (i >> 1), w, Math.ceil(h * 0.55), SHADOW_INK);
  return p;
}

/** A sprite small enough to be its own build-bar miniature, standing at the bottom middle of 24×24. */
export function fitMini(s: Pix): Pix {
  const p = new Pix(24, 24);
  p.blit(s, (24 - s.w) >> 1, 24 - s.h);
  return p;
}
