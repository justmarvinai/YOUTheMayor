// The first new buildings of the game (milestone M4): the Lemonade Stand, the Bakery, the General Store and the
// Well. New art, drawn with the art bible's recipe (section 7) and its helpers; not part of the prototype.
import { awning, chimney, door, gableRoof, plasterWall, slab, stoneBase, win } from '../helpers';
import { GL, MINT, PAL, type Ramp, ST, WD } from '../palette';
import { Pix } from '../pix';
import { bspr, type Sprite } from '../sprite';
import { barrel, crate, fitMini, post, sack } from './props';

// ── lemonade stand ────────────────────────────────────────────────────────────────────
// Feature: a big yellow parasol over a tiny counter. 1×1, 16×24, 8 rows above the footprint (flat class).
// Parasol: mustard gores alternating with a second colour; counter: wood top, white front; no wall, no windows.
// Night: a lantern under the parasol. Details: a pitcher of lemonade, a stack of cups, a lemon on the front.
// Looks: white stripes, or pink ones for pink lemonade.
export interface StandVariant { stripe: Ramp }

export function lemonadeStand(v: StandVariant): Sprite {
  const p = new Pix(16, 24), Y = PAL.mustard, S = v.stripe, W = PAL.white, M = PAL.metal, cx = 7.5;
  // counter: lit top, a yellow band, a white front with a painted lemon, a wooden foot
  p.rect(3, 13, 10, 2, WD[4]); p.hl(3, 13, 10, WD[5]); p.px(12, 14, WD[2]);
  p.hl(3, 15, 10, Y[3]); p.rect(3, 16, 10, 6, W[3]); p.vl(3, 15, 7, W[4]); p.rect(11, 15, 2, 7, W[2]); p.px(11, 15, Y[2]); p.px(12, 15, Y[2]);
  p.hl(3, 22, 10, WD[2]);
  p.rect(6, 18, 4, 2, Y[4]); p.px(6, 18, Y[5]); p.px(7, 18, Y[5]); p.px(9, 19, Y[2]); p.px(10, 17, PAL.leaf[3]);
  // the parasol's pole, then the pitcher, the cups and three lemons on the counter
  p.vl(7, 8, 5, M[4]); p.vl(8, 8, 5, M[2]);
  p.rect(4, 10, 3, 3, Y[4]); p.hl(4, 10, 3, GL[4]); p.px(4, 11, Y[5]); p.vl(6, 11, 2, Y[2]);
  p.rect(9, 10, 2, 3, W[4]); p.vl(10, 10, 3, W[2]); p.hl(9, 11, 2, W[1]);
  p.px(11, 12, Y[4]); p.px(12, 12, Y[3]); p.px(11, 11, Y[5]);
  // parasol: gores from the tip, lit on the left, a scalloped rim
  const half = [2.5, 4.5, 5.8, 6.6, 7, 7.2, 7.2];
  const gore = (x: number, hw: number): { R: Ramp; u: number } => {
    const u = (x - cx) / hw;
    return { R: Math.floor((u + 1) * 2.5) % 2 ? S : Y, u };
  };
  half.forEach((hw, j) => {
    for (let x = Math.ceil(cx - hw); x <= Math.floor(cx + hw); x++) {
      const { R, u } = gore(x, hw);
      p.px(x, 1 + j, R[j === 6 ? 1 : u < -0.45 ? 4 : u < 0.4 ? 3 : 2]);
    }
  });
  for (let x = 1; x <= 14; x++) if (x % 3 !== 0) p.px(x, 8, gore(x, 7.2).R[1]);
  // a lantern under the rim, lit at night
  p.px(13, 9, M[1]); p.px(13, 10, PAL.warm[2]); p.em.push([13, 10, 1, 1, PAL.warm[4]]);
  p.outline();
  return bspr(p, 1, 1, 3);
}

// ── well ──────────────────────────────────────────────────────────────────────────────
// Feature: a little peaked roof on two posts over a round stone ring. 1×1, 16×24, 8 rows above the footprint.
// Roof: the variant's ramp; ring: stone; posts, axle and bucket: wood. Nothing lit, nothing moves.
// Details: a bucket on the rope, the crank, moss between the stones. Looks: red or slate roof.
export interface WellVariant { roof: Ramp }

export function well(v: WellVariant): Sprite {
  const p = new Pix(16, 24), R = v.roof, M = PAL.metal, cx = 7.5;
  // the stone ring: shaded bottom curve, the wall with its courses, the rim (its far side in the roof's shade), the shaft
  p.ell(cx, 19.6, 6.5, 2.8, ST[2]);
  p.rect(1, 15, 14, 5, ST[3]);
  for (const y of [17, 20]) p.hl(1, y, 14, ST[2]);
  for (let y = 15; y < 21; y++) for (let x = 2; x < 13; x++) if (y !== 17 && y !== 20 && (x + (y > 17 ? 2 : 0)) % 4 === 0) p.px(x, y, ST[2]);
  p.hl(3, 18, 3, ST[4]); p.hl(9, 21, 3, ST[4]); p.hl(10, 18, 2, ST[4]);
  p.vl(1, 15, 5, ST[4]); p.rect(13, 15, 2, 5, ST[2]);
  p.ell(cx, 13.5, 6.5, 3, ST[3]); p.ell(cx - 0.3, 13.4, 6, 2.6, ST[4]); p.hl(9, 16, 4, ST[5]);
  p.ell(cx, 13.8, 4.6, 2, '#231d33'); p.hl(5, 12, 6, ST[1]); p.hl(8, 15, 3, PAL.water[1]);
  p.hl(4, 11, 8, ST[2]);
  p.px(12, 19, PAL.leaf[3]); p.px(11, 19, PAL.leaf[2]); p.px(3, 21, PAL.leaf[2]);
  // posts on the rim, the dark underside of the roof between them, the axle with its rope, the crank
  p.rect(4, 5, 8, 3, '#231d33');
  post(p, 2, 5, 11); post(p, 12, 5, 11);
  p.hl(4, 8, 8, WD[3]); p.hl(4, 9, 8, WD[1]);
  p.rect(7, 8, 3, 2, PAL.sand[1]); p.px(7, 8, PAL.sand[2]); p.px(9, 9, WD[2]);
  p.vl(14, 8, 3, M[2]); p.px(14, 8, M[4]); p.px(14, 11, M[1]);
  p.vl(8, 10, 4, PAL.sand[1]);
  // the bucket, set down on the rim left of the rope: a lit rim, an iron hoop, narrower at the foot
  p.map([
    ' hh ',
    'TTTT',
    'lbbd',
    'HHHg',
    ' bd ',
  ], { h: M[1], T: WD[5], l: WD[4], b: WD[3], d: WD[1], H: M[3], g: M[1] }, 4, 12);
  // roof
  gableRoof(p, 1, 14, 1, 4, R, { pitch: 1.4 });
  p.outline();
  return bspr(p, 1, 1, 3);
}

// ── bakery ────────────────────────────────────────────────────────────────────────────
// Feature: a gold pretzel hanging on a bracket, over a wide shop window that glows warm all night. 2×2, 32×42,
// 10 rows above the footprint (low class). Roof, wall and accent (awning, door) from the variant; gold for the
// pretzel. Night: the shop window is always lit. Smoke from the chimney. Details: loaves in the window, flour
// sacks by the door, the pretzel. Looks: slate roof with red accents, red roof with teal accents.
export interface BakeryVariant { roof: Ramp; wall: Ramp; accent: Ramp; seed: number }

export function bakery(v: BakeryVariant): Sprite {
  const p = new Pix(32, 42), R = v.roof, P = v.wall, A = v.accent, Wt = PAL.plaster, Gd = PAL.gold, Y = PAL.mustard;
  plasterWall(p, 3, 20, 26, 19, P, v.seed);
  stoneBase(p, 3, 37, 26);
  // the shop window: glass lit from the top-left, two shelves of bread
  p.rect(3, 28, 14, 9, WD[1]);
  p.rect(4, 29, 12, 7, GL[2]);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 12; i++) { if (i + j < 5) p.px(4 + i, 29 + j, GL[3]); else if (i + j > 13) p.px(4 + i, 29 + j, GL[1]); }
  p.px(4, 29, GL[4]);
  p.em.push([4, 29, 12, 7, 1]);
  p.hl(4, 32, 12, WD[2]); p.hl(4, 35, 12, WD[2]);
  for (const x of [5, 9, 13]) { p.rect(x, 30, 3, 2, Y[3]); p.hl(x, 30, 3, Y[4]); p.px(x + 2, 31, WD[3]); }
  for (const x of [5, 9, 13]) { p.rect(x, 34, 2, 1, WD[4]); p.px(x + 2, 34, WD[3]); }
  p.hl(2, 37, 16, Wt[4]);
  awning(p, 2, 21, 16, A, PAL.white);
  // the door, and the pretzel on its iron bracket above it
  door(p, 20, 30, 6, 9, A);
  p.hl(19, 21, 10, WD[0]); p.px(28, 20, WD[0]); p.px(28, 22, WD[0]);
  p.px(20, 22, ST[2]); p.px(27, 22, ST[2]);
  p.map([
    ' oo  oo ',
    'o  oo  o',
    'o  oo  o',
    ' oo  oo ',
    '  oooo  ',
  ], { o: Gd[2] }, 20, 23);
  for (const [x, y] of [[21, 23], [20, 24], [23, 24], [24, 24], [25, 23]]) p.px(x, y, Gd[4]);
  for (const [x, y] of [[27, 25], [26, 26], [25, 27], [24, 25]]) p.px(x, y, Gd[1]);
  // a flour sack beside the door, the step in front of it
  sack(p, 26, 35);
  p.rect(20, 39, 6, 1, ST[5]); p.rect(19, 40, 8, 1, ST[4]);
  // roof: back slope, ridge, shingled front slope, eave, barge boards
  p.rect(1, 1, 30, 6, R[3]); p.hl(1, 3, 30, R[2]); p.hl(1, 1, 30, R[4]);
  p.hl(1, 7, 30, R[5]);
  slab(p, 1, 8, 30, 11, R, v.seed);
  p.hl(1, 8, 30, R[3]); p.hl(1, 18, 30, R[1]); p.hl(1, 19, 30, R[0]);
  p.vl(1, 2, 18, Wt[4]); p.vl(30, 2, 18, Wt[2]); p.px(1, 19, Wt[2]); p.px(30, 19, Wt[1]);
  p.clr(1, 1); p.clr(30, 1);
  chimney(p, 5, 1, 9);
  p.rect(10, 8, 2, 3, R[1]);
  p.outline();
  return bspr(p, 2, 2, 7, { smoke: [7, 0] });
}

// ── general store ─────────────────────────────────────────────────────────────────────
// Feature: a deep porch with barrels and crates, under a sign board hanging from the eave. 2×2, 32×46, 14 rows
// above the footprint (low class). Roof (also the porch roof), clapboard wall and accent (sign, door) from the
// variant; wood for the porch. Night: the windows. Details: barrels, crates and a sack on the porch, the sign.
// Looks: red roof on mint boards, slate roof on cream boards.
export interface StoreVariant { roof: Ramp; wall: Ramp; accent: Ramp }

export function generalStore(v: StoreVariant): Sprite {
  const p = new Pix(32, 46), R = v.roof, P = v.wall, A = v.accent, Wt = PAL.plaster;
  // clapboard wall: boards three rows deep, lit at their top edge
  p.rect(3, 15, 26, 25, P[2]);
  for (let y = 15; y < 40; y++) if ((y - 15) % 3 === 2) p.hl(3, y, 26, P[1]); else if ((y - 15) % 3 === 0) p.hl(3, y, 26, P[3]);
  p.rect(3, 15, 26, 2, P[1]); p.vl(3, 17, 23, P[3]); p.rect(27, 15, 2, 25, P[1]);
  // the sign board hanging from the eave
  p.px(9, 15, ST[2]); p.px(22, 15, ST[2]);
  p.rect(7, 16, 18, 6, WD[0]);
  p.rect(8, 17, 16, 4, A[3]); p.hl(8, 17, 16, A[4]); p.vl(23, 17, 4, A[2]);
  for (let x = 10; x < 22; x++) if (x % 4 !== 1) p.px(x, 19, A[0]);
  // porch roof
  p.rect(1, 23, 30, 4, R[3]); p.hl(1, 23, 30, R[4]);
  for (let x = 2; x < 29; x += 4) p.hl(x, 25, 2, R[4]);
  p.hl(1, 26, 30, R[1]); p.hl(1, 27, 30, R[0]);
  for (let y = 28; y < 40; y++) for (let x = 3; x < 29; x++) p.px(x, y, (y - 15) % 3 === 2 ? P[0] : (y - 15) % 3 === 0 ? P[2] : P[1]);
  p.rect(3, 28, 26, 2, P[0]);
  // windows and door under the porch
  win(p, 6, 31, 5, 4, { frame: WD[1], vbar: true, sill: false });
  win(p, 21, 31, 5, 4, { frame: WD[1], vbar: true, sill: false });
  door(p, 13, 31, 6, 9, A);
  // posts and the deck
  post(p, 3, 28, 12); post(p, 27, 28, 12);
  p.rect(2, 40, 28, 3, WD[3]); p.hl(2, 40, 28, WD[4]); p.hl(2, 42, 28, WD[2]); p.vl(29, 40, 3, WD[1]);
  for (let x = 5; x < 29; x += 6) p.px(x, 41, WD[2]);
  // barrels, crates and a sack
  barrel(p, 5, 34); barrel(p, 9, 35);
  crate(p, 21, 35, 6, 5); crate(p, 22, 31, 4, 4);
  // steps
  p.rect(13, 43, 6, 1, WD[4]); p.rect(12, 44, 8, 1, WD[3]);
  // roof: back slope, ridge, shingled front slope, eave, barge boards
  p.rect(1, 1, 30, 5, R[3]); p.hl(1, 3, 30, R[2]); p.hl(1, 1, 30, R[4]);
  p.hl(1, 6, 30, R[5]);
  slab(p, 1, 7, 30, 7, R, 5);
  p.hl(1, 7, 30, R[3]); p.hl(1, 13, 30, R[1]); p.hl(1, 14, 30, R[0]);
  p.vl(1, 2, 13, Wt[4]); p.vl(30, 2, 13, Wt[2]);
  p.clr(1, 1); p.clr(30, 1);
  p.outline();
  return bspr(p, 2, 2, 8);
}

// ── build-bar minis (24×24, art bible section 14) ─────────────────────────────────────────
// The stand and the well are a tile wide and 24 rows tall, so their first look is their own miniature. The Bakery
// and the General Store are drawn again, simpler, with the same helpers: roof, wall, the one feature.

function bakeryMini(): Pix {
  const p = new Pix(24, 24), R = PAL.slate, P = PAL.plaster, A = PAL.red, W = PAL.white, Gd = PAL.gold;
  // side-gabled slate roof, as the cottage's miniature, and the chimney
  p.rect(2, 2, 20, 4, R[3]); p.hl(2, 2, 20, R[4]); p.hl(2, 6, 20, R[5]); slab(p, 2, 7, 20, 5, R, 2); p.hl(2, 12, 20, R[0]);
  p.vl(2, 3, 9, P[4]); p.vl(21, 3, 9, P[2]); p.clr(2, 2); p.clr(21, 2);
  p.hl(4, 1, 5, ST[5]); p.rect(5, 2, 3, 5, PAL.brick[2]); p.vl(7, 2, 5, PAL.brick[1]);
  plasterWall(p, 3, 13, 18, 7, P); stoneBase(p, 3, 20, 18);
  // the shop window with loaves, under a striped awning
  p.rect(4, 16, 8, 4, WD[1]); p.rect(5, 16, 6, 3, GL[2]); p.hl(5, 16, 4, GL[3]); p.px(5, 16, GL[4]);
  p.hl(5, 18, 2, Gd[3]); p.hl(8, 18, 2, Gd[3]); p.px(5, 18, Gd[4]); p.px(8, 18, Gd[4]); p.px(7, 17, Gd[2]); p.px(10, 17, Gd[2]);
  for (let i = 0; i < 10; i++) {
    const c = ((i / 2) | 0) % 2 ? W : A;
    p.px(3 + i, 13, c[4]); p.px(3 + i, 14, c[3]); if (i % 2 === 0) p.px(3 + i, 15, c[2]);
  }
  door(p, 14, 15, 3, 6, A);
  // the gold pretzel on its bracket
  p.hl(18, 13, 3, ST[1]);
  p.map([
    ' hh hh ',
    'g  g  g',
    'g  g  g',
    ' dgggd ',
  ], { h: Gd[4], g: Gd[3], d: Gd[1] }, 16, 14);
  p.outline();
  return p;
}

function storeMini(): Pix {
  const p = new Pix(24, 24), R = PAL.red, Wl = MINT, A = PAL.mustard, M = PAL.metal;
  // roof
  p.rect(2, 2, 20, 3, R[3]); p.hl(2, 2, 20, R[4]); p.hl(2, 5, 20, R[5]); slab(p, 2, 6, 20, 4, R, 3); p.hl(2, 10, 20, R[0]);
  p.vl(2, 3, 7, Wl[4]); p.vl(21, 3, 7, Wl[2]); p.clr(2, 2); p.clr(21, 2);
  // clapboard wall; the part under the porch roof in its shade
  for (let y = 11; y < 21; y++) p.hl(3, y, 18, (y - 11) % 3 === 2 ? Wl[1 + (y > 15 ? 0 : 1)] : Wl[y > 15 ? 2 : 3]);
  p.vl(3, 11, 5, Wl[4]); p.vl(20, 11, 10, Wl[1]);
  // the sign board, the porch roof, the door, a window
  p.rect(5, 11, 14, 3, WD[1]); p.rect(6, 11, 12, 2, A[3]); p.hl(6, 11, 12, A[4]);
  for (let i = 7; i < 17; i++) if (i % 3 !== 0) p.px(i, 12, A[0]);
  p.rect(2, 14, 20, 2, R[2]); p.hl(2, 14, 20, R[3]); p.hl(2, 15, 20, R[1]);
  door(p, 10, 17, 4, 5, A);
  p.rect(15, 17, 4, 3, WD[1]); p.rect(16, 17, 2, 2, GL[3]); p.px(16, 17, GL[4]);
  // posts, barrels on the porch, the deck
  p.vl(3, 16, 5, WD[3]); p.vl(20, 16, 5, WD[2]);
  for (const x of [4, 7]) { p.rect(x, 18, 3, 3, WD[3]); p.hl(x, 17, 3, WD[4]); p.hl(x, 19, 3, M[2]); p.vl(x + 2, 18, 3, WD[1]); }
  p.hl(2, 21, 20, WD[3]); p.hl(2, 22, 20, WD[1]); p.hl(2, 21, 1, WD[4]);
  p.outline();
  return p;
}

/** The miniatures of this file's buildings, by name (`mini.<name>`). */
export function villageMinis(): [string, Pix][] {
  return [
    ['lemonade', fitMini(lemonadeStand({ stripe: PAL.white }).p)],
    ['bakery', bakeryMini()],
    ['store', storeMini()],
    ['well', fitMini(well({ roof: PAL.red }).p)],
  ];
}
