// The miniatures of the homes a Cottage evolves into (milestone M6): the Townhouse, the Apartments and the Glass
// Tower, each drawn again at 24×24 in its first look (art bible section 14). The cottage has the reference's own.
// New art, with the reference's helpers; not part of the prototype.
import { brickWall, gableRoof, glassWall, stoneBase } from '../helpers';
import { GL, PAL, ST, WD } from '../palette';
import { Pix } from '../pix';

// ── townhouse ─────────────────────────────────────────────────────────────────────────
// Feature: the steep front gable over two floors. Slate roof, brick wall, white window frames, a teal door under
// its canopy, the chimney on the right slope.
function townhouseMini(): Pix {
  const p = new Pix(24, 24), R = PAL.slate, B = PAL.brick, D = PAL.teal, F = PAL.plaster[4];
  brickWall(p, 4, 7, 16, 13, B, 1);
  p.hl(4, 16, 16, B[3]);                                                 // string course
  stoneBase(p, 4, 20, 16);
  const rise = gableRoof(p, 2, 21, 1, 6, R, { fascia: [PAL.plaster[2], PAL.plaster[4]] });
  for (let x = 4; x <= 19; x++) { const y0 = 1 + rise(x) + 7; p.px(x, y0, B[0]); p.px(x, y0 + 1, B[1]); }
  p.rect(10, 10, 4, 3, F); p.rect(11, 11, 2, 1, GL[2]); p.px(11, 11, GL[4]);   // attic
  for (const x of [5, 15]) for (const y of [13, 17]) { p.rect(x, y, 4, 3, F); p.rect(x + 1, y + 1, 2, 1, GL[3]); p.px(x + 1, y + 1, GL[4]); }
  p.rect(10, 16, 4, 4, WD[0]); p.rect(11, 17, 2, 3, D[2]); p.vl(11, 17, 3, D[3]); p.px(12, 18, PAL.gold[4]);
  p.rect(9, 15, 6, 1, D[3]); p.hl(9, 15, 6, D[4]);                      // canopy
  p.rect(16, 2, 3, 4, B[2]); p.vl(18, 2, 4, B[1]); p.hl(15, 1, 5, ST[5]);   // chimney
  p.outline();
  return p;
}

// ── apartments ────────────────────────────────────────────────────────────────────────
// Feature: a tall block with a flat roof and its water tank, rows of windows with balconies, the striped awning of
// the shop below.
function apartmentsMini(): Pix {
  const p = new Pix(24, 24), C = PAL.plaster, A = PAL.teal, M = PAL.metal, W = PAL.white;
  // roof deck: parapet, the deck, the stair hut, the water tank
  p.rect(3, 1, 18, 5, ST[4]); p.hl(3, 1, 18, ST[6]); p.vl(3, 1, 5, ST[5]); p.vl(20, 1, 5, ST[3]);
  p.rect(4, 2, 16, 3, ST[2]); p.hl(4, 2, 16, ST[1]);
  p.rect(5, 2, 4, 3, C[2]); p.hl(5, 2, 4, ST[5]); p.px(6, 4, A[1]); p.px(7, 4, A[1]);
  p.ell(15.5, 3, 2.6, 1.6, M[2]); p.ell(15, 2.6, 1.8, 1, M[3]); p.px(14, 2, M[5]);
  // facade: lit top and left, shaded right; three floors of windows, a balcony under each middle one
  p.rect(3, 6, 18, 12, C[2]); p.hl(3, 6, 18, C[4]); p.hl(3, 7, 18, C[1]); p.vl(3, 7, 11, C[3]); p.rect(19, 7, 2, 11, C[1]);
  for (const y of [9, 12, 15]) {
    for (const x of [5, 16]) { p.hl(x, y - 1, 2, C[0]); p.rect(x, y, 2, 2, GL[2]); p.px(x, y, GL[4]); }
    p.hl(10, y - 1, 4, C[0]); p.rect(10, y, 4, 2, GL[2]); p.hl(10, y, 3, GL[3]); p.px(10, y, GL[4]);
    p.hl(9, y + 1, 6, M[3]); p.px(9, y, M[3]); p.px(14, y, M[3]);           // balcony
  }
  // the shop: striped awning, the shop window and its glass door
  for (let x = 3; x < 21; x++) { const s = ((x - 3) >> 1) % 2; p.px(x, 17, s ? W[4] : A[4]); p.px(x, 18, s ? W[2] : A[2]); }
  p.rect(3, 19, 18, 3, C[0]); p.rect(5, 19, 4, 2, GL[3]); p.rect(15, 19, 4, 2, GL[3]); p.px(5, 19, GL[4]); p.px(15, 19, GL[4]);
  p.rect(10, 19, 4, 3, A[1]); p.rect(11, 19, 2, 3, GL[4]);
  p.hl(3, 22, 18, ST[4]);
  p.outline();
  return p;
}

// ── glass tower ───────────────────────────────────────────────────────────────────────
// Feature: a slim glass shaft on a wider glass base, a mast with the red beacon on top.
function glassTowerMini(): Pix {
  const p = new Pix(24, 24), G = PAL.glass, A = PAL.teal, M = PAL.metal;
  // mast and beacon, the roof of the shaft
  p.vl(11, 2, 2, M[4]); p.vl(12, 2, 2, M[1]); p.px(11, 1, '#ff5a5a');
  p.rect(8, 4, 8, 2, M[3]); p.hl(8, 4, 8, M[5]); p.px(15, 5, M[1]);
  // the shaft
  glassWall(p, 8, 6, 8, 9, G, 3, 4);
  p.hl(8, 6, 8, A[4]);
  // the terrace on the base, with planters at its corners
  p.rect(4, 15, 16, 2, M[3]); p.hl(4, 15, 16, M[5]); p.hl(4, 16, 16, M[1]);
  p.rect(4, 14, 3, 2, PAL.leaf[3]); p.px(4, 14, PAL.leaf[5]); p.rect(17, 14, 3, 2, PAL.leaf[3]); p.px(17, 14, PAL.leaf[5]);
  // the base and the lobby
  glassWall(p, 4, 17, 16, 3, G, 4, 15);
  p.hl(4, 17, 16, A[4]);
  p.rect(4, 20, 16, 2, M[1]); p.hl(5, 20, 4, GL[3]); p.hl(15, 20, 4, GL[3]); p.rect(10, 20, 4, 2, GL[4]);
  p.hl(4, 22, 16, ST[4]);
  p.outline();
  return p;
}

/** The miniatures of the homes above the cottage, by name (`mini.<name>`). */
export function tierMinis(): [string, Pix][] {
  return [
    ['townhouse', townhouseMini()],
    ['apartments', apartmentsMini()],
    ['glass-tower', glassTowerMini()],
  ];
}
