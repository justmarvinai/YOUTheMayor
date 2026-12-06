// Build-bar minis: dedicated 24×24 miniatures, redrawn simpler rather than shrunk.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { awning, brickWall, plasterWall, produce, slab, stoneBase } from '../helpers';
import { GL, PAL, ST, WD } from '../palette';
import { Pix } from '../pix';
import { roadTile } from './roads';

export const MINI_KINDS = ['road', 'house', 'farm', 'workshop', 'market', 'fountain', 'turbine', 'bank', 'dozer'] as const;
export type MiniKind = (typeof MINI_KINDS)[number];

// ── build-bar minis (24×24) ───────────────────────────────────────────────────────────
export function mini(kind: MiniKind): Pix {
  const p = new Pix(24, 24), R = PAL.red, P = PAL.plaster, L = PAL.lime, M = PAL.metal, W = PAL.white;
  if (kind === 'house') {
    plasterWall(p, 4, 14, 16, 7, P); stoneBase(p, 4, 20, 16);
    p.rect(10, 16, 4, 6, WD[0]); p.rect(11, 17, 2, 5, PAL.teal[2]); p.px(11, 17, PAL.teal[4]);
    p.rect(5, 16, 4, 3, WD[1]); p.rect(6, 17, 2, 1, GL[3]); p.rect(15, 16, 4, 3, WD[1]); p.rect(16, 17, 2, 1, GL[3]);
    p.rect(2, 3, 20, 4, R[3]); p.hl(2, 3, 20, R[4]); p.hl(2, 7, 20, R[5]); slab(p, 2, 8, 20, 5, R, 2); p.hl(2, 13, 20, R[0]);
    p.vl(2, 4, 9, P[4]); p.vl(21, 4, 9, P[2]); p.clr(2, 3); p.clr(21, 3);
    p.rect(15, 2, 3, 6, PAL.brick[2]); p.hl(14, 1, 5, ST[5]); p.vl(17, 2, 6, PAL.brick[1]);
  } else if (kind === 'farm') {
    p.rect(2, 5, 20, 16, PAL.soil[2]);
    for (let k = 0; k < 3; k++) { const b = 10 + k * 5; p.hl(3, b + 1, 18, PAL.soil[1]); for (let x = 3; x < 21; x++) { p.px(x, b, PAL.mustard[2]); p.px(x, b - 1, x & 1 ? PAL.mustard[3] : PAL.mustard[2]); p.px(x, b - 2, x & 1 ? PAL.mustard[5] : PAL.mustard[4]); } }
    p.hl(1, 4, 22, WD[4]); p.hl(1, 5, 22, WD[2]); p.vl(1, 5, 17, WD[4]); p.vl(22, 5, 17, WD[2]); p.hl(1, 21, 22, WD[3]);
    for (const x of [1, 8, 15, 21]) { p.rect(x, 3, 2, 3, WD[3]); p.px(x, 3, WD[5]); }
  } else if (kind === 'workshop') {
    brickWall(p, 2, 13, 20, 9, PAL.brick, 2);
    for (const x0 of [2, 12]) for (let u = 0; u < 10; u++) { const r = u >> 1, x = x0 + u; for (let y = 8 - r; y <= 14 - r; y++) p.px(x, y, u < 2 ? M[2] : u > 7 ? M[5] : M[3]); p.px(x, 15 - r, PAL.brick[0]); }
    p.rect(9, 16, 6, 6, '#231d33'); p.rect(10, 17, 4, 5, PAL.teal[2]); p.hl(10, 17, 4, PAL.teal[4]);
    p.rect(4, 17, 3, 2, GL[3]); p.rect(17, 17, 3, 2, GL[3]);
    p.rect(17, 2, 3, 8, PAL.brick[2]); p.vl(19, 2, 8, PAL.brick[1]); p.hl(17, 4, 3, W[3]); p.hl(16, 1, 5, ST[4]);
  } else if (kind === 'market') {
    p.rect(3, 12, 18, 8, WD[3]); p.hl(3, 12, 18, WD[5]); p.rect(3, 17, 18, 3, WD[2]); p.vl(3, 9, 12, WD[1]); p.vl(20, 9, 12, WD[1]);
    produce(p, 5, 9, 5, [PAL.autumn[3], PAL.red[3]]); produce(p, 12, 9, 6, [PAL.leaf[4], PAL.mustard[4]]);
    awning(p, 2, 2, 20, PAL.red, W); p.hl(2, 21, 20, ST[3]);
  } else if (kind === 'fountain') {
    p.ell(11.5, 15.5, 9.6, 5.6, ST[3]); p.ell(11.5, 13.5, 9.6, 5.6, ST[6]); p.ell(11.5, 13.8, 8.2, 4.4, ST[4]); p.ell(11.5, 14, 7.4, 3.8, PAL.water[3]);
    p.hl(7, 15, 4, PAL.water[5]); p.hl(13, 13, 3, PAL.water[5]);
    p.rect(10, 8, 4, 7, ST[4]); p.vl(10, 8, 7, ST[6]); p.vl(13, 8, 7, ST[2]); p.ell(11.5, 7.5, 4, 1.6, ST[6]); p.hl(9, 7, 6, PAL.water[4]);
    p.vl(11, 2, 5, PAL.water[5]); p.vl(12, 3, 4, PAL.water[4]); p.px(10, 3, PAL.water[5]); p.px(13, 2, PAL.water[5]);
    p.vl(7, 8, 5, PAL.water[5]); p.vl(16, 8, 5, PAL.water[5]);
  } else if (kind === 'turbine') {
    for (let y = 10; y < 22; y++) { p.hl(11, y, 3, W[3]); p.px(11, y, W[4]); p.px(13, y, W[1]); }
    p.hl(9, 22, 7, ST[3]);
    for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + 0.35 + k * Math.PI * 2 / 3; for (let t = 1; t <= 9; t += 0.5) { p.px(Math.round(12 + Math.cos(a) * t - Math.sin(a) * 0.9), Math.round(10 + Math.sin(a) * t + Math.cos(a) * 0.9), W[2]); p.px(Math.round(12 + Math.cos(a) * t), Math.round(10 + Math.sin(a) * t), t > 7.5 ? R[3] : W[4]); } }
    p.rect(11, 9, 3, 3, M[3]); p.px(12, 10, M[5]);
  } else if (kind === 'bank') {
    for (let y = 3; y <= 8; y++) { const d = (y - 3) * 2; p.hl(11 - d, y, 2 + d * 2, L[3]); p.rect(11 - d, y, 2, 1, L[5]); p.rect(11 + d, y, 2, 1, L[2]); }
    p.rect(11, 5, 2, 2, PAL.gold[3]);
    p.rect(1, 9, 22, 2, L[4]); p.hl(1, 10, 22, PAL.gold[3]); p.rect(2, 11, 20, 9, '#3d3656');
    for (const x of [3, 7, 15, 19]) { p.rect(x, 11, 2, 9, L[4]); p.vl(x, 11, 9, L[5]); p.vl(x + 1, 11, 9, L[2]); }
    p.rect(10, 13, 4, 7, PAL.gold[2]); p.vl(10, 13, 7, PAL.gold[4]); p.vl(13, 13, 7, PAL.gold[1]);
    p.rect(1, 20, 22, 1, L[5]); p.rect(0, 21, 24, 1, L[3]);
    p.clr(0, 21); p.clr(23, 21);
  } else if (kind === 'road') {
    p.blit(roadTile(10).p, 4, 4); p.blit(roadTile(10).p, -12, 4); p.blit(roadTile(10).p, 20, 4);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (y < 4 || y > 19 || x < 1 || x > 22) p.clr(x, y);
  } else if (kind === 'dozer') {
    const Y = PAL.mustard;
    p.rect(8, 6, 9, 7, Y[3]); p.hl(8, 6, 9, Y[5]); p.rect(10, 8, 5, 3, GL[3]); p.px(10, 8, GL[5]); p.vl(16, 6, 7, Y[2]);
    p.rect(5, 13, 14, 4, Y[3]); p.hl(5, 13, 14, Y[4]); p.hl(5, 16, 14, Y[1]);
    p.rect(4, 17, 16, 4, M[1]); p.hl(4, 17, 16, M[3]); for (let x = 5; x < 20; x += 3) p.rect(x, 18, 2, 2, M[0]);
    p.rect(1, 11, 3, 10, M[4]); p.vl(1, 11, 10, M[5]); p.vl(3, 11, 10, M[2]); p.hl(3, 15, 3, M[2]);
    p.rect(14, 3, 2, 3, M[2]); p.px(14, 2, M[1]);
  }
  p.outline();
  return p;
}
