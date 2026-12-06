// Homes: the evolution line from cottage to glass tower, and their colour variants.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { hash2 } from '../../core/rng';
import { brickWall, chimney, door, gableRoof, glassWall, plasterWall, slab, stoneBase, win } from '../helpers';
import { CONCRETE, GL, MINT, PAL, type Ramp, SALMON, ST, WD } from '../palette';
import { Pix } from '../pix';
import { bspr, type Sprite } from '../sprite';

/** Colour scheme of a cottage or a townhouse. `flip` moves the chimney to the left. */
export interface HouseVariant {
  roof: Ramp;
  wall: Ramp;
  door: Ramp;
  seed: number;
  brick?: boolean;
  timber?: boolean;
  flip?: boolean;
}
export interface ApartmentVariant {
  wall: Ramp;
  accent: Ramp;
  seed: number;
}
export interface TowerVariant {
  glass: Ramp;
  accent: Ramp;
}

// ── L1 cottage ────────────────────────────────────────────────────────────────────────
export function cottage(v: HouseVariant): Sprite {
  const p = new Pix(32, 40), R = v.roof, P = v.wall, D = v.door, Wt = PAL.plaster;
  if (v.brick) brickWall(p, 3, 24, 26, 13, P, v.seed); else plasterWall(p, 3, 24, 26, 13, P, v.seed);
  if (v.timber) { p.vl(3, 24, 11, WD[2]); p.vl(28, 24, 11, WD[1]); p.hl(4, 26, 24, WD[1]); p.vl(11, 24, 2, WD[1]); p.vl(20, 24, 2, WD[1]); }
  stoneBase(p, 3, 35, 26);
  door(p, 13, 28, 6, 9, D);
  for (const x of [5, 22]) {
    win(p, x, 28, 5, 5, { cross: true, frame: v.brick ? PAL.plaster[4] : WD[1] });
    p.hl(x - 1, 34, 7, PAL.leaf[3]); p.px(x, 34, PAL.pink[3]); p.px(x + 2, 34, PAL.mustard[4]); p.px(x + 4, 34, PAL.pink[4]);
  }
  p.rect(12, 37, 8, 1, ST[5]); p.rect(11, 38, 10, 1, ST[4]);
  // roof: back slope, ridge, shingled front slope, eave
  p.rect(1, 1, 30, 7, R[3]); p.hl(1, 4, 30, R[2]); p.hl(1, 1, 30, R[4]);
  p.hl(1, 8, 30, R[5]);
  slab(p, 1, 9, 30, 14, R, v.seed);
  p.hl(1, 9, 30, R[3]); p.hl(1, 22, 30, R[1]); p.hl(1, 23, 30, R[0]);
  p.vl(1, 2, 22, Wt[4]); p.vl(30, 2, 22, Wt[2]); p.px(1, 23, Wt[2]); p.px(30, 23, Wt[1]);
  p.clr(1, 1); p.clr(30, 1);
  chimney(p, v.flip ? 5 : 22, 2, 10);
  p.rect(v.flip ? 10 : 27, 9, 2, 3, R[1]);
  p.outline();
  return bspr(p, 2, 2, 6, { smoke: [v.flip ? 7 : 24, 1] });
}

// ── L2 townhouse ──────────────────────────────────────────────────────────────────────
export function townhouse(v: HouseVariant): Sprite {
  const p = new Pix(32, 50), R = v.roof, B = v.wall, D = v.door, F = PAL.plaster[4];
  if (v.brick) brickWall(p, 3, 20, 26, 27, B, v.seed); else plasterWall(p, 3, 20, 26, 27, B, v.seed);
  p.hl(3, 36, 26, B[1]); p.hl(3, 35, 26, B[3]);                          // string course
  stoneBase(p, 3, 45, 26);
  const rise = gableRoof(p, 1, 30, 1, 19, R, { fascia: [PAL.plaster[2], PAL.plaster[4]] });
  for (let x = 3; x <= 28; x++) { const y0 = 1 + rise(x) + 20; p.px(x, y0, B[0]); p.px(x, y0 + 1, B[1]); }
  p.rect(14, 23, 4, 4, F); p.rect(15, 24, 2, 2, GL[2]); p.px(15, 24, GL[4]); p.em.push([15, 24, 2, 2]);   // attic
  for (const x of [7, 20]) {
    win(p, x, 30, 5, 4, { frame: F, vbar: true });
    p.rect(x - 3, 29, 2, 6, D[2]); p.vl(x - 3, 29, 6, D[3]); p.rect(x + 6, 29, 2, 6, D[2]); p.vl(x + 7, 29, 6, D[1]);
  }
  win(p, 5, 39, 5, 4, { frame: F, cross: true }); win(p, 22, 39, 5, 4, { frame: F, cross: true });
  door(p, 13, 38, 6, 9, D);
  p.rect(11, 35, 10, 2, D[3]); p.hl(11, 35, 10, D[4]); p.hl(11, 37, 10, D[1]); p.px(11, 37, B[1]); p.px(20, 37, B[1]);   // canopy
  p.rect(12, 47, 8, 1, ST[5]); p.rect(11, 48, 10, 1, ST[4]);
  chimney(p, v.flip ? 5 : 22, 3, 9);
  p.outline();
  return bspr(p, 2, 2, 9, { smoke: [v.flip ? 7 : 24, 2] });
}

// ── L3 apartment block ────────────────────────────────────────────────────────────────
export function apartment(v: ApartmentVariant): Sprite {
  const p = new Pix(32, 62), C = v.wall, A = v.accent, M = PAL.metal;
  // roof deck with parapet
  p.rect(1, 1, 30, 17, ST[4]); p.hl(1, 1, 30, ST[6]); p.vl(1, 1, 17, ST[5]); p.vl(30, 1, 17, ST[3]); p.hl(1, 17, 30, ST[3]);
  p.rect(3, 3, 26, 13, ST[2]); p.hl(3, 3, 26, ST[1]); p.vl(3, 3, 13, ST[1]);
  for (let i = 0; i < 14; i++) p.px(5 + (hash2(i, 1, v.seed) * 23 | 0), 5 + (hash2(i, 2, v.seed) * 10 | 0), ST[3]);
  // stair hut
  p.rect(13, 6, 2, 8, ST[1]);
  p.rect(5, 5, 8, 9, C[2]); p.rect(5, 5, 8, 3, ST[5]); p.hl(5, 5, 8, ST[6]); p.hl(5, 8, 8, C[0]); p.rect(8, 10, 3, 4, A[1]); p.vl(8, 10, 4, A[2]); p.vl(12, 9, 5, C[1]);
  // water tank
  p.ell(24, 10.4, 4, 2.4, ST[1]);
  p.ell(22.5, 8, 4.2, 3.8, M[2]); p.ell(22.2, 7.4, 3.4, 2.8, M[3]); p.ell(21.4, 6.6, 1.8, 1.2, M[5]); p.hl(19, 10, 7, M[1]);
  // AC unit
  p.rect(16, 12, 5, 3, PAL.white[2]); p.hl(16, 12, 5, PAL.white[4]); p.rect(17, 13, 3, 1, M[1]); p.px(18, 13, M[3]);
  // facade
  p.rect(1, 18, 30, 41, C[2]); p.hl(1, 18, 30, C[4]); p.hl(1, 19, 30, C[1]); p.vl(1, 19, 40, C[3]); p.rect(29, 19, 2, 40, C[1]);
  for (let f = 0; f < 3; f++) {
    const y = 20 + f * 10;
    p.hl(2, y + 9, 27, C[1]);
    win(p, 4, y + 2, 5, 5, { frame: C[0], sill: C[4], vbar: true });
    win(p, 23, y + 2, 5, 5, { frame: C[0], sill: C[4], vbar: true });
    win(p, 13, y + 1, 6, 6, { frame: C[0], sill: false, vbar: true });
    p.rect(11, y + 7, 10, 2, M[1]); p.hl(11, y + 6, 10, M[3]);                  // balcony
    for (let x = 11; x < 21; x += 3) p.px(x, y + 7, M[3]);
    p.px(12, y + 5, PAL.leaf[3]); p.px(19, y + 5, f % 2 ? PAL.pink[3] : PAL.leaf[4]);
  }
  // ground floor shops
  p.rect(1, 50, 30, 9, C[0]);
  win(p, 3, 53, 7, 5, { frame: A[1], sill: false }); win(p, 22, 53, 7, 5, { frame: A[1], sill: false });
  p.rect(12, 52, 8, 7, A[1]); p.rect(13, 53, 3, 6, GL[3]); p.rect(16, 53, 3, 6, GL[2]); p.px(13, 53, GL[5]); p.px(15, 56, PAL.gold[4]); p.px(16, 56, PAL.gold[4]);
  p.em.push([13, 53, 6, 6]);
  for (let x = 1; x < 31; x++) { const s = ((x - 1) / 3 | 0) % 2; p.px(x, 49, s ? PAL.white[4] : A[4]); p.px(x, 50, s ? PAL.white[3] : A[3]); p.px(x, 51, s ? PAL.white[1] : A[1]); }
  p.hl(1, 59, 30, ST[5]); p.hl(1, 60, 30, ST[3]);
  p.outline();
  return bspr(p, 2, 2, 13);
}

// ── L4 glass tower ────────────────────────────────────────────────────────────────────
export function tower(v: TowerVariant): Sprite {
  const hU = 20, hL = 28, yU = 25, yT = yU + hU, yL = yT + 4, yB = yL + hL, H = yB + 12;
  const p = new Pix(32, H), G = v.glass, M = PAL.metal, A = v.accent;
  // mast
  p.vl(15, 2, 12, M[4]); p.vl(16, 5, 9, M[1]); p.hl(14, 6, 4, M[2]); p.hl(14, 10, 4, M[2]);
  p.px(15, 1, '#ff5a5a'); p.em.push([15, 1, 1, 1, '#ff7a6a']);
  // upper roof with helipad
  p.rect(5, 13, 22, 12, M[3]); p.hl(5, 13, 22, M[5]); p.vl(5, 13, 12, M[4]); p.vl(26, 13, 12, M[2]); p.hl(5, 24, 22, M[1]);
  p.rect(7, 15, 18, 8, M[1]); p.hl(7, 15, 18, M[0]); p.vl(7, 15, 8, M[0]);
  p.ell(14.5, 19, 4.6, 3.2, PAL.mustard[4]); p.ell(14.5, 19, 3.6, 2.3, M[1]);
  p.vl(13, 18, 3, PAL.white[4]); p.vl(16, 18, 3, PAL.white[4]); p.hl(13, 19, 4, PAL.white[4]);
  p.rect(21, 16, 3, 4, PAL.white[2]); p.hl(21, 16, 3, PAL.white[4]); p.vl(24, 17, 4, M[0]);
  // upper block
  glassWall(p, 5, yU, 22, hU, G, 4, 4);
  p.hl(5, yU, 22, A[4]); p.em.push([5, yU, 22, 1, A[5]]);
  // terrace ring with planters
  p.rect(1, yT - 12, 4, 16, M[3]); p.rect(27, yT - 12, 4, 16, M[3]); p.rect(1, yT, 30, 4, M[3]);
  p.hl(1, yT - 12, 4, M[5]); p.hl(27, yT - 12, 4, M[5]); p.vl(1, yT - 11, 15, M[4]); p.vl(30, yT - 12, 16, M[2]); p.hl(1, yT + 3, 30, M[1]);
  p.rect(2, yT - 9, 2, 8, PAL.leaf[2]); p.px(2, yT - 9, PAL.leaf[4]); p.px(2, yT - 6, PAL.leaf[4]); p.px(3, yT - 3, PAL.leaf[4]); p.px(3, yT - 8, PAL.pink[3]);
  p.rect(28, yT - 9, 2, 8, PAL.leaf[2]); p.px(28, yT - 8, PAL.leaf[4]); p.px(29, yT - 5, PAL.leaf[4]); p.px(28, yT - 2, PAL.mustard[4]);
  p.rect(6, yT + 1, 5, 2, PAL.leaf[3]); p.px(7, yT + 1, PAL.leaf[5]); p.rect(21, yT + 1, 5, 2, PAL.leaf[3]); p.px(23, yT + 1, PAL.leaf[5]); p.rect(14, yT + 1, 4, 2, PAL.water[3]); p.px(14, yT + 1, PAL.water[5]);
  // lower block
  glassWall(p, 1, yL, 30, hL, G, 6, 15);
  p.hl(1, yL, 30, A[4]); p.em.push([1, yL, 30, 1, A[5]]);
  // lobby
  p.rect(1, yB, 30, 9, M[1]); p.hl(1, yB, 30, M[3]);
  p.rect(3, yB + 2, 8, 6, GL[3]); p.rect(21, yB + 2, 8, 6, GL[3]); p.hl(3, yB + 2, 8, GL[4]); p.hl(21, yB + 2, 8, GL[4]); p.vl(7, yB + 2, 6, M[1]); p.vl(25, yB + 2, 6, M[1]);
  p.rect(12, yB + 1, 8, 8, M[0]); p.rect(13, yB + 2, 3, 7, GL[4]); p.rect(16, yB + 2, 3, 7, GL[3]); p.px(13, yB + 2, GL[5]);
  p.em.push([3, yB + 2, 8, 6, 1], [21, yB + 2, 8, 6, 1], [13, yB + 2, 6, 7, 1]);
  p.rect(9, yB - 2, 14, 2, A[3]); p.hl(9, yB - 2, 14, A[5]); p.hl(9, yB, 14, M[0]);
  p.hl(1, yB + 9, 30, ST[5]); p.hl(1, yB + 10, 30, ST[3]);
  p.outline();
  return bspr(p, 2, 2, 18);
}

// Variants are picked per instance from a position hash, never at random, so the city looks the same after a reload.
export const HOUSE_VARIANTS: { 1: HouseVariant[]; 2: HouseVariant[]; 3: ApartmentVariant[]; 4: TowerVariant[] } = {
  1: [
    { roof: PAL.red, wall: PAL.plaster, door: PAL.teal, seed: 1 },
    { roof: PAL.slate, wall: PAL.plaster, door: PAL.red, timber: true, seed: 2, flip: true },
    { roof: PAL.teal, wall: PAL.plaster, door: PAL.mustard, seed: 3 },
    { roof: PAL.mustard, wall: PAL.brick, door: PAL.blue, brick: true, seed: 4, flip: true },
    { roof: PAL.purple, wall: PAL.plaster, door: PAL.pink, timber: true, seed: 5 },
  ],
  2: [
    { roof: PAL.slate, wall: PAL.brick, door: PAL.teal, brick: true, seed: 1 },
    { roof: PAL.red, wall: PAL.plaster, door: PAL.blue, seed: 2, flip: true },
    { roof: PAL.teal, wall: PAL.brick, door: PAL.mustard, brick: true, seed: 3, flip: true },
    { roof: PAL.purple, wall: PAL.plaster, door: PAL.red, seed: 4 },
  ],
  3: [
    { wall: PAL.plaster, accent: PAL.teal, seed: 1 },
    { wall: SALMON, accent: PAL.blue, seed: 2 },
    { wall: MINT, accent: PAL.red, seed: 3 },
    { wall: CONCRETE, accent: PAL.mustard, seed: 4 },
  ],
  4: [
    { glass: PAL.glass, accent: PAL.teal },
    { glass: PAL.teal, accent: PAL.mustard },
    { glass: PAL.purple, accent: PAL.pink },
  ],
};
