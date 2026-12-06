// Industry: farm fields and the workshop.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { hash2 } from '../../core/rng';
import { brickWall, stoneBase, win } from '../helpers';
import { GL, PAL, type Ramp, ST, WD } from '../palette';
import { Pix } from '../pix';
import { bspr, type Sprite } from '../sprite';

export interface Crop {
  /** Stable key, used in sprite ids and string keys. */
  id: string;
  ramp: Ramp;
  /** Grain grows as a dense field of ears; gourds grow as leaves with fruit between them. */
  style: 'grain' | 'gourd';
}

// ── farm field: 4 growth stages × 3 crops ─────────────────────────────────────────────
export const CROPS: readonly Crop[] = [
  { id: 'wheat', ramp: PAL.mustard, style: 'grain' },
  { id: 'pumpkins', ramp: PAL.autumn, style: 'gourd' },
  { id: 'lavender', ramp: PAL.purple, style: 'grain' },
];
export function farm(crop: number, stage: number): Sprite {
  const p = new Pix(48, 42), S = PAL.soil, L = PAL.leaf, C = CROPS[crop].ramp, oy = 8;
  p.rect(2, oy + 2, 44, 29, S[2]);
  for (let j = 0; j < 29; j++) for (let i = 0; i < 44; i++) { const r = hash2(i, j, 71); if (r < 0.04) p.px(2 + i, oy + 2 + j, S[3]); else if (r > 0.975) p.px(2 + i, oy + 2 + j, S[1]); }
  for (let k = 0; k < 5; k++) {
    const base = oy + 5 + k * 5;
    p.hl(3, base + 1, 42, S[1]); p.hl(3, base + 2, 42, S[3]);
    if (stage === 1) for (let x = 4; x < 45; x += 3) { p.px(x, base, L[4]); if (hash2(x, k, 3) < 0.5) p.px(x + 1, base - 1, L[5]); }
    if (stage === 2) for (let x = 4; x < 45; x += 3) { p.px(x, base, L[2]); p.px(x, base - 1, L[4]); p.px(x + 1, base, L[3]); if (hash2(x, k, 4) < 0.5) p.px(x - 1, base - 1, L[5]); }
    if (stage === 3) {
      if (CROPS[crop].style === 'grain') {
        for (let x = 3; x < 45; x++) {
          const o = x & 1, tall = hash2(x, k, 5) < 0.3 ? 1 : 0;
          p.px(x, base, crop === 2 ? L[2] : C[1]); p.px(x, base - 1, crop === 2 ? L[3] : C[2]); p.px(x, base - 2, o ? C[3] : C[2]);
          p.px(x, base - 3, o ? C[5] : C[4]); if (tall) p.px(x, base - 4, C[5]);
        }
      } else {
        for (let x = 3; x < 45; x++) { p.px(x, base, L[2]); p.px(x, base - 1, hash2(x, k, 6) < 0.6 ? L[3] : L[4]); if (hash2(x, k, 8) < 0.3) p.px(x, base - 2, L[4]); }
        for (let x = 5 + (k & 1) * 3; x < 43; x += 7) { p.rect(x, base - 2, 3, 3, C[2]); p.rect(x, base - 2, 2, 2, C[3]); p.px(x, base - 2, C[4]); p.px(x + 1, base - 3, L[1]); }
      }
    }
  }
  // fence
  const post = (x: number, y: number): void => { p.rect(x, y, 2, 4, WD[3]); p.px(x, y, WD[5]); p.px(x + 1, y + 3, WD[1]); };
  p.hl(1, oy + 1, 46, WD[4]); p.hl(1, oy + 2, 46, WD[2]);
  p.vl(1, oy + 2, 30, WD[4]); p.vl(2, oy + 3, 29, WD[2]); p.vl(46, oy + 2, 30, WD[2]); p.vl(45, oy + 3, 29, WD[3]);
  p.hl(1, oy + 31, 46, WD[4]); p.hl(1, oy + 32, 46, WD[2]);
  for (const x of [1, 12, 23, 34, 45]) { post(x, oy - 1); post(x, oy + 29); }
  p.clr(19, oy + 31, 3, 2);                                                  // gate gap
  // scarecrow
  p.vl(40, 11, 6, WD[1]);
  p.rect(39, 7, 3, 4, PAL.red[2]); p.hl(36, 8, 9, PAL.red[3]); p.px(35, 8, PAL.mustard[4]); p.px(45, 8, PAL.mustard[4]); p.px(35, 9, PAL.mustard[3]); p.px(45, 9, PAL.mustard[3]);
  p.rect(39, 4, 3, 3, PAL.plaster[3]); p.px(39, 5, '#2a2238'); p.px(41, 5, '#2a2238');
  p.hl(37, 3, 7, PAL.mustard[3]); p.rect(39, 1, 3, 2, PAL.mustard[4]); p.hl(39, 2, 3, PAL.red[2]);
  p.outline(0.4);
  return bspr(p, 3, 2, 0);
}

// ── workshop: sawtooth factory ────────────────────────────────────────────────────────
export function workshop(broken: boolean): Sprite {
  const p = new Pix(48, 56), B = PAL.brick, M = PAL.metal, T = PAL.teal;
  brickWall(p, 2, 27, 45, 26, B, 5);
  stoneBase(p, 2, 51, 45);
  for (const x0 of [2, 17, 32]) for (let u = 0; u < 15; u++) {
    const x = x0 + u, r = u >> 1, yb = 18 - r, yf = 34 - r;
    for (let y = yb; y <= yf; y++) {
      let c = u < 2 ? M[1] : u < 4 ? M[2] : u >= 13 ? M[5] : u >= 10 ? M[4] : M[3];
      if ((y - yb) % 4 === 3 && u >= 2 && u < 13) c = M[2];
      p.px(x, y, c);
    }
    p.px(x, yb, M[5]); p.px(x, yf, M[1]); p.px(x, yf + 1, B[0]); p.px(x, yf + 2, B[1]);
  }
  // round gable windows + shop windows
  for (const x0 of [2, 17, 32]) { p.rect(x0 + 9, 31, 4, 4, B[0]); p.rect(x0 + 10, 32, 2, 2, GL[3]); p.px(x0 + 10, 32, GL[5]); p.em.push([x0 + 10, 32, 2, 2]); }
  win(p, 5, 41, 7, 5, { frame: B[0], cross: true, sill: ST[4] });
  win(p, 35, 41, 7, 5, { frame: B[0], cross: true, sill: ST[4] });
  // sliding door
  p.rect(18, 38, 13, 15, '#231d33'); p.rect(19, 39, 11, 14, T[2]);
  for (let x = 21; x < 30; x += 3) p.vl(x, 39, 14, T[1]);
  p.hl(19, 39, 11, T[4]); p.hl(19, 40, 11, T[3]); p.rect(19, 51, 11, 2, T[1]);
  p.rect(21, 42, 3, 2, GL[3]); p.rect(26, 42, 3, 2, GL[3]); p.em.push([21, 42, 3, 2], [26, 42, 3, 2]);
  p.rect(24, 46, 2, 2, PAL.gold[3]); p.px(24, 46, PAL.gold[5]);
  // pipe + crates
  p.vl(15, 32, 19, M[3]); p.vl(16, 32, 19, M[1]); p.hl(14, 36, 4, M[2]); p.hl(14, 46, 4, M[2]); p.rect(14, 40, 4, 2, PAL.red[3]); p.px(14, 40, PAL.red[4]);
  p.rect(41, 47, 5, 5, WD[3]); p.hl(41, 47, 5, WD[5]); p.line(41, 47, 45, 51, WD[1]); p.vl(45, 47, 5, WD[1]);
  p.rect(43, 44, 3, 3, WD[4]); p.hl(43, 44, 3, WD[5]); p.px(45, 46, WD[2]);
  // chimney stack
  p.rect(37, 3, 6, 21, B[2]); p.vl(37, 3, 21, B[3]); p.rect(41, 3, 2, 21, B[1]);
  p.rect(37, 6, 6, 2, PAL.white[3]); p.rect(41, 6, 2, 2, PAL.white[1]); p.rect(37, 10, 6, 2, PAL.white[3]); p.rect(41, 10, 2, 2, PAL.white[1]);
  p.px(39, 15, B[1]); p.px(38, 18, B[1]); p.px(40, 20, B[1]);
  p.rect(36, 1, 8, 2, ST[3]); p.hl(36, 1, 8, ST[5]); p.rect(38, 1, 4, 1, '#231d33');
  p.rect(43, 16, 2, 6, M[1]);
  p.hl(2, 53, 45, ST[4]);
  if (broken) { p.rect(21, 42, 3, 2, '#231d33'); p.rect(26, 42, 3, 2, '#231d33'); p.line(8, 41, 5, 45, B[0]); p.line(38, 41, 41, 45, B[0]); p.em = []; }
  p.outline();
  return bspr(p, 3, 2, 10, { smoke: [39, 0] });
}
