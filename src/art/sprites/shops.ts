// Shops: the market stall and the bank.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { awning, produce } from '../helpers';
import { GL, PAL, ST, WD } from '../palette';
import { Pix } from '../pix';
import { bspr, type Sprite } from '../sprite';

// ── market ────────────────────────────────────────────────────────────────────────────
export function market(): Sprite {
  const p = new Pix(32, 40), W = PAL.white;
  p.rect(1, 10, 30, 28, ST[5]);
  for (let y = 13; y < 38; y += 4) p.hl(1, y, 30, ST[4]);
  for (let y = 10; y < 38; y++) for (let x = 1; x < 31; x++) if ((x + (((y - 10) / 4 | 0) & 1) * 3) % 6 === 0 && (y - 10) % 4 !== 3) p.px(x, y, ST[4]);
  p.hl(1, 37, 30, ST[3]); p.clr(1, 10); p.clr(30, 10); p.clr(1, 37); p.clr(30, 37);
  // back stall
  p.vl(3, 9, 12, WD[1]); p.vl(28, 9, 12, WD[1]);
  p.rect(4, 15, 24, 6, WD[3]); p.hl(4, 15, 24, WD[5]); p.hl(4, 16, 24, WD[4]); p.rect(4, 19, 24, 2, WD[2]); p.hl(3, 21, 26, ST[3]);
  for (let x = 6; x < 27; x += 7) p.vl(x, 17, 4, WD[2]);
  produce(p, 5, 11, 5, [PAL.autumn[2], PAL.autumn[3]]); produce(p, 11, 11, 5, [PAL.red[2], PAL.red[3]]);
  produce(p, 17, 11, 5, [PAL.leaf[3], PAL.leaf[4]]); produce(p, 23, 11, 4, [PAL.mustard[4], PAL.mustard[3]]);
  awning(p, 2, 2, 28, PAL.red, W);
  // front stall
  p.vl(17, 27, 8, WD[1]); p.vl(29, 27, 8, WD[1]);
  p.rect(18, 30, 11, 5, WD[3]); p.hl(18, 30, 11, WD[5]); p.rect(18, 33, 11, 2, WD[2]); p.hl(17, 35, 13, ST[3]);
  produce(p, 19, 27, 4, [PAL.purple[3], PAL.purple[4]]); produce(p, 24, 27, 4, [PAL.pink[3], PAL.white[4]]);
  awning(p, 16, 20, 14, PAL.blue, W);
  // crates, sacks, barrel
  p.rect(3, 27, 7, 6, WD[3]); p.hl(3, 27, 7, WD[5]); p.hl(3, 30, 7, WD[2]); p.vl(9, 27, 6, WD[1]); p.hl(3, 33, 8, ST[3]);
  p.rect(4, 23, 5, 4, WD[4]); p.hl(4, 23, 5, WD[5]); p.vl(8, 23, 4, WD[2]);
  p.px(5, 22, PAL.autumn[3]); p.px(6, 22, PAL.autumn[2]); p.px(7, 22, PAL.autumn[3]); p.px(6, 21, PAL.autumn[3]);
  p.rect(11, 29, 4, 6, WD[2]); p.hl(11, 29, 4, WD[4]); p.hl(11, 31, 4, PAL.metal[2]); p.hl(11, 33, 4, PAL.metal[2]); p.vl(14, 29, 6, WD[1]);
  p.outline();
  return bspr(p, 2, 2, 4);
}

// ── bank ──────────────────────────────────────────────────────────────────────────────
export function bank(): Sprite {
  const p = new Pix(48, 56), L = PAL.lime, Gd = PAL.gold, T = PAL.teal;
  p.rect(1, 1, 46, 26, L[3]); p.hl(1, 1, 46, L[5]); p.vl(1, 1, 26, L[4]); p.vl(46, 1, 26, L[1]);
  p.rect(3, 3, 42, 22, L[2]); p.hl(3, 3, 42, L[1]); p.vl(3, 3, 22, L[1]);
  p.ell(25.5, 13.4, 9.4, 6.8, L[0]);
  p.ell(23.5, 12, 9.4, 7, T[1]); p.ell(23.3, 11.4, 8.6, 6.2, T[3]); p.ell(22, 10.2, 6, 4, T[4]); p.ell(20.6, 8.8, 2.6, 1.5, T[5]);
  p.vl(23, 5, 13, T[2]); p.line(17, 7, 15, 13, T[2]); p.line(30, 7, 32, 13, T[1]);
  p.rect(23, 3, 2, 2, Gd[3]); p.px(23, 3, Gd[5]);
  // pediment
  for (let y = 17; y <= 27; y++) {
    const d = Math.floor((y - 17) * 1.75), xl = 23 - d, xr = 24 + d;
    p.px(xl - 1, y, L[1]); p.px(xr + 1, y, L[0]); p.hl(xl, y - 1, xr - xl + 1, L[1]);
    p.hl(xl, y, xr - xl + 1, L[4]);
  }
  for (let y = 17; y <= 27; y++) {
    const d = Math.floor((y - 17) * 1.75), xl = 23 - d, xr = 24 + d;
    p.rect(xl, y, 3, 1, L[5]); p.rect(xr - 2, y, 3, 1, L[5]); p.px(xr, y, L[3]);
    if (y > 19) { p.px(xl + 3, y, L[2]); p.px(xr - 3, y, L[2]); }
  }
  p.hl(22, 17, 4, L[5]); p.hl(5, 27, 38, L[2]);
  p.ell(23.5, 23.4, 2.6, 2.6, Gd[2]); p.ell(23.3, 23.1, 1.7, 1.7, Gd[3]); p.px(23, 22, Gd[5]);
  p.rect(2, 28, 44, 4, L[4]); p.hl(2, 28, 44, L[5]); p.hl(2, 30, 44, Gd[3]); p.hl(2, 31, 44, L[1]); p.rect(44, 28, 2, 4, L[2]);
  // colonnade
  p.rect(3, 32, 42, 17, '#3d3656'); p.rect(3, 32, 42, 2, '#2b2540');
  p.rect(20, 36, 8, 13, Gd[0]); p.rect(21, 37, 6, 12, Gd[2]); p.vl(21, 37, 12, Gd[4]); p.vl(26, 37, 12, Gd[1]); p.vl(24, 37, 12, Gd[1]); p.px(23, 43, Gd[5]); p.px(25, 43, Gd[5]);
  p.rect(21, 37, 6, 2, GL[3]); p.vl(24, 37, 2, Gd[1]); p.em.push([21, 37, 6, 2, 1]);
  for (const x of [8, 14, 32, 38]) { p.vl(x, 36, 10, GL[2]); p.px(x, 36, GL[4]); p.em.push([x, 36, 1, 10]); }
  for (const x of [4, 10, 16, 29, 35, 41]) {
    p.rect(x, 33, 3, 15, L[4]); p.vl(x, 33, 15, L[5]); p.vl(x + 2, 33, 15, L[2]);
    p.rect(x - 1, 32, 5, 1, L[5]); p.rect(x - 1, 48, 5, 1, L[3]);
  }
  p.rect(2, 49, 44, 2, L[4]); p.hl(2, 49, 44, L[5]); p.rect(1, 51, 46, 2, L[3]); p.hl(1, 51, 46, L[4]); p.hl(1, 53, 46, L[2]);
  p.outline();
  return bspr(p, 3, 2, 9);
}
