// Civic buildings: the fountain plaza and the town hall with its flag.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { ci } from '../../core/color';
import { gableRoof, slab, stoneBase, win } from '../helpers';
import { GL, PAL, ST, WD } from '../palette';
import { Pix } from '../pix';
import { bspr, type Sprite, spr } from '../sprite';

// ── fountain (3 frames) ───────────────────────────────────────────────────────────────
export function fountain(f: number): Sprite {
  const p = new Pix(32, 34), cx = 15.5, W = PAL.water, L = PAL.leaf;
  p.ell(cx, 18.5, 14.6, 13.6, ST[5]); p.ell(cx, 18.5, 12.4, 11.4, ST[4]); p.ell(cx, 18.5, 11.6, 10.6, ST[5]);
  for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4 + 0.39; p.px(cx + Math.cos(an) * 13.2, 18.5 + Math.sin(an) * 12.2, ST[4]); }
  for (const [bx, by, c] of [[3, 5, PAL.pink[3]], [28, 5, PAL.mustard[4]], [3, 31, PAL.mustard[4]], [28, 31, PAL.pink[3]]] as [number, number, string][]) {
    p.ell(bx, by, 2.6, 2.2, L[2]); p.ell(bx - .5, by - .6, 1.6, 1.2, L[4]); p.px(bx - 1, by - 1, c); p.px(bx + 1, by, c);
  }
  p.ell(cx, 22.4, 10.6, 7.2, ST[2]); p.ell(cx, 21.4, 10.6, 7.2, ST[3]);
  p.ell(cx, 19.4, 10.6, 7.2, ST[6]); p.ell(cx, 19.8, 9.6, 6.4, ST[4]);
  p.ell(cx, 19.6, 8.6, 5.6, W[2]); p.ell(cx, 20.3, 8.2, 5, W[3]);
  const rr = 3 + f * 1.7;
  for (let a = 0; a < 40; a++) {
    const an = a / 40 * Math.PI * 2, x = Math.round(cx + Math.cos(an) * rr * 1.5), y = Math.round(20.6 + Math.sin(an) * rr * 0.9);
    if (p.get(x, y) === ci(W[3]) && (a + f) % 3) p.px(x, y, f === 2 ? W[4] : W[5]);
  }
  p.rect(14, 13, 4, 9, ST[4]); p.vl(14, 13, 9, ST[6]); p.vl(17, 13, 9, ST[2]);
  p.ell(cx, 13, 5, 2.4, ST[3]); p.ell(cx, 12.4, 5, 2.2, ST[6]); p.ell(cx, 12.5, 3.8, 1.3, W[4]);
  p.vl(15, 7 + (f % 2), 5, W[5]); p.vl(16, 8 - (f % 2), 4, W[4]); p.px(14, 8 + f % 2, W[5]); p.px(17, 7 + (f + 1) % 2, W[5]);
  for (let y = 13; y < 20; y++) { if ((y + f) % 3) { p.px(10, y, W[5]); p.px(21, y, W[5]); } if ((y + f + 1) % 3 === 0) { p.px(11, y, W[4]); p.px(20, y, W[4]); } }
  p.px(9, 20 + (f & 1), W[5]); p.px(22, 20 + ((f + 1) & 1), W[5]);
  p.outline();
  return bspr(p, 2, 2, 2);
}

// ── town hall ─────────────────────────────────────────────────────────────────────────
export function townHall(): Sprite {
  const p = new Pix(64, 88), R = PAL.slate, L = PAL.lime, Gd = PAL.gold, D = PAL.red;
  // main walls
  p.rect(3, 55, 58, 27, L[3]); p.rect(3, 55, 58, 2, L[1]); p.vl(3, 57, 25, L[4]); p.rect(59, 55, 2, 27, L[2]);
  p.hl(3, 67, 58, L[5]); p.hl(3, 68, 58, L[1]);
  stoneBase(p, 3, 80, 58);
  for (const x of [6, 13, 47, 54]) {
    p.rect(x - 1, 59, 6, 8, L[1]); p.rect(x, 60, 4, 6, GL[2]); p.hl(x + 1, 59, 2, GL[2]); p.px(x, 60, GL[4]); p.px(x + 1, 61, GL[3]); p.vl(x + 2, 60, 6, L[1]); p.em.push([x, 60, 4, 6]);
    p.hl(x - 1, 66, 6, L[5]);
    win(p, x, 71, 4, 6, { frame: L[1], sill: L[5], vbar: true });
  }
  // main roof
  p.rect(1, 33, 62, 6, R[3]); p.hl(1, 33, 62, R[4]); p.hl(1, 36, 62, R[2]);
  p.hl(1, 39, 62, R[5]);
  slab(p, 1, 40, 62, 14, R, 21); p.hl(1, 40, 62, R[3]); p.hl(1, 53, 62, R[1]); p.hl(1, 54, 62, R[0]);
  p.vl(1, 34, 21, L[5]); p.vl(62, 34, 21, L[2]); p.clr(1, 33); p.clr(62, 33);
  for (const x of [9, 51]) {                                                     // dormers
    p.rect(x, 43, 5, 6, L[3]); p.rect(x + 1, 45, 3, 3, GL[2]); p.px(x + 1, 45, GL[4]); p.em.push([x + 1, 45, 3, 3]);
    p.hl(x - 1, 43, 7, R[4]); p.hl(x, 42, 5, R[4]); p.hl(x - 1, 44, 7, R[0]); p.rect(x + 5, 45, 1, 4, R[1]);
  }
  // clock tower
  p.rect(25, 21, 14, 20, L[3]); p.vl(25, 21, 20, L[5]); p.rect(37, 21, 2, 20, L[2]); p.rect(25, 21, 14, 2, L[1]);
  p.ell(31.5, 28.5, 4.6, 4.6, Gd[1]); p.ell(31.5, 28.5, 3.9, 3.9, Gd[3]); p.ell(31.5, 28.5, 3, 3, PAL.white[4]);
  p.vl(31, 26, 3, '#231d33'); p.hl(32, 28, 2, '#231d33'); p.px(31, 28, D[2]);
  p.rect(29, 35, 6, 5, L[0]); p.hl(30, 34, 4, L[0]); p.hl(29, 36, 6, L[2]); p.hl(29, 38, 6, L[2]);
  for (let y = 11; y <= 19; y++) {
    const hw = y - 11;
    for (let x = 31 - hw; x <= 32 + hw; x++) p.px(x, y, x <= 31 ? ((y - 11) % 3 === 2 ? R[2] : R[3]) : ((y - 11) % 3 === 2 ? R[0] : R[1]));
    p.px(31 - hw, y, R[4]);
  }
  p.vl(31, 11, 9, R[5]); p.hl(23, 20, 18, R[0]); p.hl(23, 19, 18, R[2]); p.hl(23, 19, 9, R[3]);
  p.vl(31, 2, 9, PAL.metal[4]); p.px(31, 1, Gd[4]); p.px(32, 10, Gd[3]); p.px(30, 10, Gd[4]);
  // centre gable
  p.rect(22, 51, 20, 31, L[4]); p.vl(22, 51, 31, L[5]); p.rect(40, 51, 2, 31, L[2]);
  stoneBase(p, 22, 80, 20);
  const rise = gableRoof(p, 20, 43, 37, 14, R, { fascia: [L[2], L[5]] });
  for (let x = 22; x <= 41; x++) { const y0 = 37 + rise(x) + 15; p.px(x, y0, L[1]); p.px(x, y0 + 1, L[2]); }
  p.ell(31.5, 56.5, 2.6, 2.6, Gd[1]); p.ell(31.5, 56.5, 1.8, 1.8, Gd[3]); p.px(31, 56, Gd[5]);
  // balcony door + railing
  p.rect(28, 60, 8, 7, L[1]); p.rect(29, 61, 6, 6, GL[2]); p.hl(30, 60, 4, GL[2]); p.rect(29, 61, 2, 2, GL[4]); p.vl(31, 60, 7, L[1]); p.vl(32, 60, 7, L[1]); p.em.push([29, 61, 6, 6]);
  p.rect(25, 67, 14, 1, L[5]); p.rect(25, 68, 14, 2, L[2]); for (let x = 26; x < 39; x += 2) p.px(x, 68, L[5]);
  // entrance
  p.rect(27, 71, 10, 11, WD[0]); p.hl(28, 70, 8, WD[0]);
  p.rect(28, 72, 8, 10, D[2]); p.hl(29, 71, 6, D[2]); p.vl(28, 72, 10, D[3]); p.vl(35, 72, 10, D[1]); p.vl(31, 71, 11, D[1]); p.vl(32, 71, 11, D[3]);
  p.px(30, 77, Gd[4]); p.px(33, 77, Gd[4]); p.hl(29, 72, 2, Gd[3]); p.hl(33, 72, 2, Gd[3]);
  for (const x of [24, 38]) { p.rect(x, 70, 2, 12, L[5]); p.vl(x + 1, 70, 12, L[2]); p.hl(x - 1, 70, 4, L[5]); }
  p.px(23, 74, PAL.warm[4]); p.px(40, 74, PAL.warm[4]); p.em.push([23, 74, 1, 1, PAL.warm[5]], [40, 74, 1, 1, PAL.warm[5]]);
  // steps
  p.rect(22, 82, 20, 2, L[5]); p.hl(22, 83, 20, L[3]); p.rect(20, 84, 24, 2, L[4]); p.hl(20, 85, 24, L[2]); p.hl(19, 86, 26, L[2]);
  p.outline();
  return bspr(p, 4, 3, 12, { flag: [32, 2] });
}
export function flagFrame(f: number): Sprite {
  const p = new Pix(12, 10), D = PAL.red;
  for (let x = 0; x < 9; x++) {
    const o = Math.round(Math.sin((x * 0.8) - f * 1.57) * (x / 8) * 1.3);
    p.vl(1 + x, 2 + o, 5, D[3]); p.px(1 + x, 2 + o, D[4]); p.px(1 + x, 6 + o, D[2]);
    if (x > 1 && x < 6) p.px(1 + x, 4 + o, PAL.gold[4]);
  }
  p.outline(0.3);
  return spr(p);
}
