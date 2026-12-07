// The services of milestone M6 (docs/CONTENT.md section 4): the Park, the Playground with its swing, the School, the
// Clinic, the Bus Stop and the Water Tower. Each brings a need to the homes around it. New art, drawn with the art
// bible's recipe (section 7) and its helpers; not part of the prototype.
import { hash2 } from '../../core/rng';
import { door, plasterWall, slab, stoneBase, win } from '../helpers';
import { GL, PAL, type Ramp, ST, WD } from '../palette';
import { Pix } from '../pix';
import { bspr, type Sprite } from '../sprite';
import { clumps, gardenTree } from './decor';
import { partShadow } from './props';

/** Frames of the playground's swing. */
export const SWING_FRAMES = 4;

/** Tiny deep openings and the deep shade inside an open belfry (art bible section 4, special colours). */
const HOLE = '#231d33';
const DEEP = '#3d3656';

// ── shared pieces ─────────────────────────────────────────────────────────────────────

/** The colours of a lawn's edging: its lit top, its shaded right side, the top of its front, the front face. */
type Edging = readonly [lit: string, shade: string, front: string, face: string];

/**
 * A lawn in a low edging, the ground of a park or a playground. Its grass is the meadow's light tone, mown in
 * stripes where `mown`; the edging is lit along the top and left, shaded on the right, and shows a front face along
 * the bottom; along the top and left it throws a line of shade on the grass.
 */
function lawn(p: Pix, x: number, y: number, w: number, h: number, E: Edging, mown: boolean): void {
  const G = PAL.grass;
  for (let i = 0; i < w; i++) p.vl(x + i, y, h, mown && ((i + 1) >> 2) & 1 ? G[4] : G[3]);
  p.hl(x + 1, y + 1, w - 2, G[2]); p.vl(x + 1, y + 1, h - 3, G[2]);
  p.hl(x, y, w, E[0]); p.vl(x, y, h - 1, E[0]); p.vl(x + w - 1, y + 1, h - 2, E[1]);
  p.hl(x, y + h - 2, w, E[2]); p.hl(x, y + h - 1, w, E[3]);
}

/**
 * Gravel over the boxes [x, y, w, h], in the colours of the gravel paths: in shade under the grass along its north
 * and west edges, catching the light along its south and east ones, with a few lit stones.
 */
function gravel(p: Pix, boxes: readonly (readonly [number, number, number, number])[]): void {
  const G = PAL.lime;
  const on = (x: number, y: number): boolean => boxes.some(([bx, by, bw, bh]) => x >= bx && x < bx + bw && y >= by && y < by + bh);
  for (const [bx, by, bw, bh] of boxes) for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) {
    let c: string = G[2];
    if (!on(x, y - 1) || !on(x - 1, y)) c = G[1];
    else if (!on(x, y + 1) || !on(x + 1, y)) c = G[3];
    else if (hash2(x, y, 23) < 0.12) c = G[3];
    p.px(x, y, c);
  }
}

/** A flower seen from above: a plus of petals round a centre, lit at the top-left (as on the decorations' beds). */
function bloom(p: Pix, x: number, y: number, F: Ramp, centre: string): void {
  p.px(x, y - 1, F[4]); p.px(x - 1, y, F[4]); p.px(x + 1, y, F[3]); p.px(x, y + 1, F[2]);
  p.px(x, y, centre);
}

/** A round flower bed on a lawn: dark soil, leaves in clumps, three flowers. */
function bed(p: Pix, cx: number, cy: number, F: Ramp, centre: string, seed: number): void {
  p.ell(cx + 0.5, cy + 0.6, 4.4, 2.6, PAL.grass[1]);
  p.ell(cx, cy, 4.2, 2.4, PAL.soil[1]);
  clumps(p, PAL.leaf, [[cx - 1.6, cy - 0.4, 2.2, 1.6], [cx + 1.8, cy - 0.6, 2.2, 1.6], [cx, cy + 0.8, 2.4, 1.3]], seed);
  bloom(p, cx - 2, cy - 1, F, centre); bloom(p, cx + 2, cy - 1, F, centre); bloom(p, cx, cy + 1, F, centre);
}

/**
 * A bench facing the viewer, `w` wide and 8 rows deep: two slats of backrest, the seat with its lit edge, iron
 * ends and legs, and its shade on the ground under the seat (the decoration's bench, smaller).
 */
function seat(p: Pix, x: number, y: number, w: number, R: Ramp, ground: string): void {
  const M = PAL.metal;
  p.hl(x + 1, y + 7, w - 1, ground);
  p.hl(x + 1, y, w - 2, R[4]); p.hl(x + 1, y + 1, w - 2, R[2]);
  p.hl(x, y + 3, w, R[5] ?? R[4]); p.hl(x, y + 4, w, R[3]); p.hl(x, y + 5, w, R[1]);
  for (const e of [x, x + w - 1]) { p.vl(e, y, 3, M[2]); p.px(e, y, M[4]); p.vl(e, y + 6, 2, M[1]); }
}

/** A clipped hedge running across, `w` wide: a lit top two rows deep, its front face below, ragged at the foot. */
function hedge(p: Pix, x: number, y: number, w: number, seed: number): void {
  const L = PAL.leaf;
  p.hl(x, y, w, L[4]); p.hl(x, y + 1, w, L[3]); p.hl(x, y + 2, w, L[2]);
  for (let i = 0; i < w; i++) {
    if (hash2(x + i, y, seed) < 0.18) p.px(x + i, y, L[5]);
    if (hash2(x + i, y + 1, seed) < 0.12) p.px(x + i, y + 1, L[4]);
    p.px(x + i, y + 3, (x + i) % 2 ? L[1] : L[2]);
  }
  p.px(x + w - 1, y, L[3]); p.px(x + w - 1, y + 1, L[2]);
}

/** A clipped hedge running back, `h` long and three wide: its top lit on the left, shaded on the right. */
function hedgeSide(p: Pix, x: number, y: number, h: number): void {
  const L = PAL.leaf;
  p.vl(x, y, h, L[4]); p.vl(x + 1, y, h, L[3]); p.vl(x + 2, y, h, L[2]);
  for (let j = 0; j < h; j++) if (hash2(x, y + j, 9) < 0.2) p.px(x + (j % 2), y + j, j % 3 ? L[5] : L[4]);
}

// ── park ──────────────────────────────────────────────────────────────────────────────
// Feature: a square of lawn inside a clipped hedge, with a round pond, a tree, and a gravel path from the gate to
// a bench. 2×2, 32×40, 8 rows above the footprint (flat class): only the tree stands up. Grass and hedge, lime
// gravel, water and stone; a wooden bench; flowers as the accent. Night: the lamp by the bench is always lit.
// Nothing moves. Details: a duck and two ducklings on the pond, a water lily in flower, flower beds by the path.
export function park(): Sprite {
  const p = new Pix(32, 40), W = PAL.water, L = PAL.leaf, G = PAL.grass, M = PAL.metal;
  lawn(p, 1, 8, 30, 31, [G[4], G[2], G[3], G[1]], true);
  // the hedge round it, open at the gate in the middle of the front
  hedge(p, 1, 8, 30, 3);
  hedgeSide(p, 1, 10, 26); hedgeSide(p, 28, 10, 26);
  hedge(p, 1, 35, 12, 4); hedge(p, 19, 35, 12, 5);
  // the shade of the tree that stands at the back on the right
  p.ell(24.5, 21, 4.6, 1.6, G[2]);
  // the pond: a stone rim round the water, its far side in the rim's shade, a lily in flower
  p.ell(9.5, 16.8, 5.6, 4, ST[2]);
  p.ell(9.5, 16, 5.6, 4, ST[4]); p.ell(9.1, 15.6, 5, 3.4, ST[5]);
  p.ell(9.5, 16.2, 4.4, 2.8, W[1]); p.ell(9.5, 16.7, 4.1, 2.3, W[2]); p.ell(10.3, 17.3, 2.8, 1.5, W[3]);
  p.px(6, 18, W[4]); p.px(7, 18, W[4]); p.px(12, 18, W[5]);
  p.ell(6.2, 15.4, 1.5, 0.8, L[3]); p.px(5, 15, L[4]); p.px(6, 15, PAL.pink[4]);
  // the duck, and her two ducklings behind her
  p.map([
    '   hB',
    'bbhh ',
    ' bbs ',
  ], { h: PAL.white[4], B: PAL.autumn[3], b: PAL.white[3], s: PAL.white[1] }, 9, 14);
  p.px(12, 14, '#2a2238');
  p.px(7, 17, PAL.mustard[4]); p.px(5, 17, PAL.mustard[4]);
  // the gravel path from the gate to the bench, a flower bed each side of it
  gravel(p, [[14, 29, 4, 10]]);
  bed(p, 8, 31, PAL.pink, PAL.mustard[4], 3);
  bed(p, 23, 31, PAL.red, PAL.mustard[4], 4);
  // the bench at the end of the path, the lamp beside it, its lantern always lit
  seat(p, 12, 21, 8, WD, G[1]);
  p.vl(26, 24, 6, M[2]); p.px(26, 29, M[1]); p.hl(26, 30, 2, G[1]);
  p.hl(25, 21, 3, M[1]); p.hl(25, 22, 3, PAL.warm[4]); p.hl(25, 23, 3, PAL.warm[2]);
  p.em.push([25, 22, 3, 2, PAL.warm[5]]);
  p.outline(0.4);
  // the tree, outlined as foliage, over the hedge at the back
  p.blit(gardenTree(PAL.leaf).p, 16, 0);
  return bspr(p, 2, 2, 2);
}

// ── playground ────────────────────────────────────────────────────────────────────────
// Feature: a blue swing frame and a yellow slide on a patch of lawn. 2×2, 32×38, 6 rows above the footprint (flat
// class): only the swing's beam stands above it. Frame blue, slide mustard, timber and sand; a red ladybird as the
// accent. Moves: the swing goes to and fro (frames: back, middle, forward, middle), the whole sprite redrawn each
// frame like the Fountain's. Night: nothing lit. Details: a sandcastle with a flag in the sandpit and a bucket by
// it, a ladybird on a spring for the little ones.

/** The swing's place in each frame: -1 back, 0 hanging, 1 forward. */
const SWING_AT = [-1, 0, 1, 0] as const;

export function playground(f: number): Sprite {
  const p = new Pix(32, 38), B = PAL.blue, Y = PAL.mustard, S = PAL.sand, G = PAL.grass, M = PAL.metal, R = PAL.red;
  const INK = '#2a2238';
  lawn(p, 1, 6, 30, 31, [G[4], G[2], G[3], G[1]], false);
  // the swing frame at the back on the left: an A at each end with a brace across it, the beam on top
  for (const [x, a, b] of [[3, 1, 5], [15, 13, 17]] as const) {
    p.line(x, 6, a, 21, B[3]); p.line(x, 6, b, 21, B[1]);
    p.hl(x - 1, 16, 3, B[2]);
    p.px(a + 1, 22, G[2]); p.px(b + 1, 22, G[2]);
  }
  p.rect(2, 4, 15, 2, B[3]); p.hl(2, 4, 15, B[4]); p.hl(2, 5, 15, B[1]); p.px(16, 4, B[2]);
  // the swing: high and in the beam's shade going back, low, wide and in the sun coming forward
  const at = SWING_AT[f % SWING_FRAMES] as number;
  if (at < 0) {
    p.vl(7, 6, 4, M[2]); p.vl(11, 6, 4, M[2]);
    p.hl(7, 10, 5, WD[2]); p.hl(7, 11, 5, WD[1]);
  } else if (at > 0) {
    p.vl(7, 6, 9, M[3]); p.vl(11, 6, 9, M[3]); p.vl(6, 15, 5, M[4]); p.vl(12, 15, 5, M[3]);
    p.hl(6, 20, 7, WD[5]); p.hl(6, 21, 7, WD[3]);
  } else {
    p.vl(7, 6, 10, M[3]); p.vl(11, 6, 10, M[3]);
    p.hl(7, 16, 5, WD[4]); p.hl(7, 17, 5, WD[2]);
  }
  // the sandpit at the back on the right: a timber frame round the sand, a sandcastle with a flag, a bucket
  p.rect(19, 7, 11, 9, WD[3]); p.hl(19, 7, 11, WD[4]); p.vl(19, 7, 9, WD[4]); p.vl(29, 8, 8, WD[2]); p.hl(19, 15, 11, WD[1]);
  p.rect(20, 8, 9, 6, S[2]); p.hl(20, 8, 9, S[1]); p.vl(20, 8, 6, S[1]);
  p.px(27, 13, S[3]); p.px(22, 13, S[3]);
  p.map([
    '  |f ',
    '  |  ',
    't t t',
    'TTTTd',
    'TThTd',
    'TThTd',
  ], { f: R[3], '|': WD[1], t: S[4], T: S[3], h: S[1], d: S[1] }, 21, 7);
  p.rect(27, 10, 2, 2, PAL.teal[3]); p.px(27, 10, PAL.teal[4]); p.px(28, 11, PAL.teal[1]); p.hl(27, 9, 2, M[2]);
  // the slide in front of it: a ladder up to the deck on the right, the chute down to the left on one leg
  p.vl(26, 23, 9, B[3]); p.vl(29, 23, 9, B[1]);
  for (let y = 25; y < 32; y += 3) p.hl(27, y, 2, B[2]);
  p.px(27, 32, G[2]); p.px(30, 32, G[2]);
  p.rect(20, 21, 10, 2, Y[3]); p.hl(20, 21, 10, Y[5]); p.hl(20, 22, 10, Y[1]);
  p.vl(21, 18, 3, Y[3]); p.vl(29, 18, 3, Y[1]); p.hl(21, 18, 9, Y[4]);
  for (let x = 11; x <= 19; x++) {
    const y = Math.min(28, 40 - x);
    p.px(x, y, Y[5]); p.px(x, y + 1, Y[4]); p.px(x, y + 2, Y[2]); p.px(x, y + 3, Y[0]);
    p.px(x + 1, y + 4, G[2]);
  }
  p.vl(15, 29, 3, B[2]); p.px(16, 32, G[2]);
  // a ladybird on a spring in front on the left
  p.hl(3, 33, 5, ST[3]); p.hl(4, 34, 5, G[2]);
  p.px(5, 30, M[3]); p.px(6, 30, M[1]); p.px(5, 31, M[1]); p.px(6, 31, M[3]); p.px(5, 32, M[3]); p.px(6, 32, M[1]);
  p.map([
    '   RRr  ',
    '  RkRrr ',
    'hhRRrkrr',
    'ehrkrrrd',
    '  ddddd ',
  ], { R: R[4], r: R[3], d: R[1], k: INK, h: INK, e: PAL.white[4] }, 2, 25);
  p.hl(3, 24, 3, M[3]); p.px(4, 25, M[2]);
  p.outline(0.4);
  return bspr(p, 2, 2, 2);
}

// ── school ────────────────────────────────────────────────────────────────────────────
// Feature: an open belfry with a gold bell on the ridge of a red clapboard schoolhouse. 3×2, 48×58, 26 rows above
// the footprint (low class: the belfry is most of it). Roof slate, walls barn-red boards with white trim, accent
// teal (the door). Night: the tall windows and the door's light. Details: the bell, a hopscotch in coloured chalk,
// a white picket fence open at the gate, the flag in the yard, the apple on the sign over the door.
export function school(): Sprite {
  const p = new Pix(48, 58), R = PAL.slate, B = PAL.brick, Wt = PAL.white, Gd = PAL.gold, D = PAL.teal, G = PAL.grass;
  // the yard: grass, in the wall's shade along the top, a gravel path from the steps to the gate
  p.rect(2, 48, 44, 9, G[3]); p.hl(2, 48, 44, G[2]);
  gravel(p, [[20, 50, 8, 7]]);
  // the hopscotch on a paved patch, chalked in colours
  p.rect(5, 49, 13, 4, ST[4]); p.hl(5, 49, 13, ST[3]); p.vl(17, 49, 4, ST[3]);
  for (const [x, c] of [[6, PAL.pink[4]], [9, PAL.mustard[4]], [12, PAL.blue[4]]] as const) {
    p.rect(x, 50, 3, 2, c); p.px(x + 1, 50, ST[4]);
  }
  p.px(15, 50, PAL.pink[4]); p.px(15, 51, PAL.mustard[4]); p.px(16, 51, PAL.blue[4]);
  // clapboard walls, barn red: boards three rows deep, lit at the top edge, in the eave's shade at the top
  p.rect(3, 29, 42, 17, B[2]);
  for (let y = 31; y < 46; y++) if ((y - 29) % 3 === 2) p.hl(3, y, 42, B[1]); else if ((y - 29) % 3 === 0) p.hl(3, y, 42, B[3]);
  p.rect(3, 29, 42, 2, B[1]);
  p.vl(3, 29, 17, Wt[4]); p.vl(44, 29, 17, Wt[2]);
  stoneBase(p, 3, 46, 42);
  // tall windows in white frames, a pair each side of the door
  for (const x of [5, 13, 30, 38]) win(p, x, 33, 5, 7, { frame: Wt[3], cross: true, sill: Wt[4] });
  // the door, the sign over it with an apple at its end
  door(p, 21, 37, 6, 9, D);
  p.rect(19, 32, 10, 3, Wt[4]); p.hl(19, 34, 10, Wt[2]); p.vl(28, 32, 3, Wt[2]);
  for (let x = 20; x < 26; x++) if (x % 3 !== 1) p.px(x, 33, R[2]);
  p.px(26, 33, PAL.red[3]); p.px(27, 33, PAL.red[2]); p.px(26, 32, PAL.leaf[3]);
  // steps down into the yard
  p.rect(20, 48, 8, 1, ST[5]); p.rect(19, 49, 10, 1, ST[4]); p.hl(19, 50, 10, ST[2]);
  // the picket fence along the front, open at the gate in front of the door
  for (let x = 2; x < 46; x++) {
    if (x >= 19 && x <= 28) continue;
    p.px(x, 54, Wt[2]); p.px(x, 56, G[1]);
    if (x % 3 === 1) { p.vl(x, 53, 3, Wt[3]); p.px(x, 52, Wt[4]); }
  }
  // roof: back slope, ridge, shingled front slope, eave, white barge boards
  p.rect(1, 16, 46, 4, R[3]); p.hl(1, 16, 46, R[4]); p.hl(1, 18, 46, R[2]);
  p.hl(1, 20, 46, R[5]);
  slab(p, 1, 21, 46, 8, R, 7);
  p.hl(1, 21, 46, R[3]); p.hl(1, 27, 46, R[1]); p.hl(1, 28, 46, R[0]);
  p.vl(1, 17, 12, Wt[4]); p.vl(46, 17, 12, Wt[2]); p.clr(1, 16); p.clr(46, 16);
  // the belfry on the ridge: a boarded base, the open bell chamber, a pyramid roof and a gold finial
  p.rect(20, 14, 8, 7, Wt[3]); p.vl(20, 14, 7, Wt[4]); p.rect(26, 14, 2, 7, Wt[1]);
  p.hl(21, 16, 5, Wt[2]); p.hl(21, 18, 5, Wt[2]);
  p.rect(28, 21, 2, 3, R[1]);
  p.rect(19, 13, 10, 1, Wt[4]); p.px(28, 13, Wt[2]);
  p.rect(20, 8, 8, 5, DEEP); p.hl(21, 8, 6, HOLE);
  p.vl(20, 8, 5, Wt[4]); p.vl(27, 8, 5, Wt[2]); p.px(21, 8, Wt[3]); p.px(26, 8, Wt[1]);
  p.map([
    '  hh  ',
    ' oOOd ',
    ' oOOd ',
    'oOOOdd',
    '  cc  ',
  ], { h: Gd[1], o: Gd[4], O: Gd[3], d: Gd[1], c: Gd[0] }, 21, 8);
  for (let y = 2; y <= 6; y++) {
    const hw = y - 2;
    for (let x = 23 - hw; x <= 24 + hw; x++) p.px(x, y, (y - 2) % 2 ? (x <= 23 ? R[2] : R[1]) : x <= 23 ? R[3] : R[2]);
    p.px(23 - hw, y, R[4]);
  }
  p.hl(18, 7, 12, R[0]); p.hl(18, 7, 6, R[1]); p.vl(23, 2, 5, R[4]);
  p.px(23, 1, Gd[4]); p.px(24, 1, Gd[2]);
  // the flag on its pole in the yard, flying in front of the roof
  p.vl(36, 19, 32, PAL.metal[3]); p.px(36, 50, PAL.metal[1]); p.px(37, 51, G[2]); p.px(36, 18, Gd[4]);
  p.rect(37, 19, 5, 4, PAL.red[3]); p.hl(37, 19, 5, PAL.red[4]); p.hl(37, 22, 5, PAL.red[1]); p.px(41, 19, PAL.red[3]);
  p.hl(38, 20, 2, Gd[4]); p.hl(38, 21, 2, Gd[3]);
  p.outline();
  const shadow = partShadow(3, 2, [[2, 0, 44, 21]], 9);
  return bspr(p, 3, 2, 0, { shp: shadow });
}

// ── clinic ────────────────────────────────────────────────────────────────────────────
// Feature: a lit sign with a green cross standing on the flat roof of a white clinic. 2×2, 32×46, 14 rows above
// the footprint (low class). Walls white render under a white parapet, roof deck stone, accent teal (the cross, a
// stripe under the parapet, frames, the canopy's edge). Never a red cross: that emblem is protected. Night: the
// cross glows, the windows and the glass door light up. Details: half-drawn curtains upstairs, an AC unit on the
// roof, a ramp with a rail beside the steps, a potted plant by the door.
export function clinic(): Sprite {
  const p = new Pix(32, 46), Wt = PAL.white, T = PAL.teal, M = PAL.metal;
  // the roof deck inside its white parapet, an AC unit and a vent on it
  p.rect(1, 7, 30, 11, Wt[3]); p.hl(1, 7, 30, Wt[4]); p.vl(1, 7, 11, Wt[4]); p.vl(30, 8, 10, Wt[2]);
  p.rect(3, 9, 26, 8, ST[3]); p.hl(3, 9, 26, ST[2]); p.vl(3, 9, 8, ST[2]);
  for (let y = 10; y < 17; y++) for (let x = 4; x < 29; x++) if (hash2(x, y, 31) < 0.08) p.px(x, y, ST[4]);
  p.rect(23, 11, 5, 4, Wt[2]); p.hl(23, 11, 5, Wt[4]); p.vl(27, 12, 3, Wt[1]);
  p.rect(24, 12, 2, 2, M[1]); p.px(24, 12, M[3]); p.hl(24, 15, 5, ST[1]);
  p.rect(5, 11, 2, 3, M[3]); p.vl(5, 11, 3, M[4]); p.hl(4, 10, 4, M[2]); p.hl(6, 14, 2, ST[1]);
  // the sign on two legs at the front of the roof: a white face in a teal frame, the cross on it
  p.vl(12, 12, 3, M[3]); p.vl(18, 12, 3, M[2]); p.hl(13, 15, 8, ST[2]);
  p.rect(10, 1, 11, 11, T[1]); p.rect(11, 2, 9, 9, Wt[3]); p.hl(11, 2, 9, Wt[4]); p.vl(11, 2, 9, Wt[4]);
  p.map([
    '  LLL  ',
    '  LGG  ',
    'LLLGGLL',
    'LGGGGGG',
    'GdGGGdd',
    '  LGd  ',
    '  Gdd  ',
  ], { L: T[4], G: T[3], d: T[2] }, 12, 3);
  p.em.push([14, 3, 3, 7, T[4]], [12, 5, 7, 3, T[4]]);
  // the facade: white render under the parapet's lip, a teal stripe along its top
  plasterWall(p, 1, 18, 30, 24, Wt, 6);
  p.hl(1, 18, 30, Wt[4]); p.hl(1, 19, 30, Wt[3]); p.hl(1, 20, 30, T[3]); p.hl(1, 21, 30, Wt[1]);
  p.px(30, 18, Wt[2]); p.px(30, 19, Wt[2]); p.px(30, 20, T[2]);
  // upstairs: three windows with their curtains half drawn
  for (const [x, w] of [[4, 5], [13, 6], [23, 5]] as const) {
    win(p, x, 23, w, 4, { frame: T[2], sill: Wt[4], vbar: w === 6 });
    p.hl(x, 23, w, Wt[4]); p.px(x, 24, Wt[3]); p.px(x + w - 1, 24, Wt[3]);
  }
  // downstairs: a window each side, the glass door under its canopy
  win(p, 3, 34, 6, 4, { frame: T[2], sill: Wt[4], vbar: true });
  win(p, 24, 34, 5, 4, { frame: T[2], sill: Wt[4], vbar: true });
  p.rect(12, 33, 8, 9, T[1]); p.rect(13, 34, 6, 8, GL[2]); p.vl(13, 34, 8, GL[3]); p.px(13, 34, GL[5]);
  p.vl(16, 34, 8, T[1]); p.px(15, 38, M[4]); p.px(17, 38, M[4]);
  p.em.push([13, 34, 6, 8]);
  p.hl(10, 31, 12, Wt[4]); p.hl(10, 32, 12, T[3]); p.px(21, 32, T[2]); p.px(11, 33, Wt[1]); p.px(20, 33, Wt[1]);
  stoneBase(p, 1, 42, 30);
  p.rect(12, 42, 8, 1, ST[5]); p.rect(11, 43, 10, 1, ST[4]); p.hl(11, 44, 10, ST[2]);
  // the ramp up to the door from the left, its rail along it
  for (let x = 2; x <= 10; x++) { const y = 44 - Math.round((x - 2) / 4); p.vl(x, y, 45 - y, ST[3]); p.px(x, y, ST[5]); }
  p.line(2, 41, 10, 39, T[3]); p.vl(2, 42, 2, T[2]); p.vl(6, 41, 2, T[2]); p.vl(10, 40, 2, T[2]);
  // a potted plant on the right of the door
  p.rect(20, 39, 3, 3, PAL.brick[3]); p.hl(20, 39, 3, PAL.brick[4]); p.vl(22, 40, 2, PAL.brick[1]);
  clumps(p, PAL.leaf, [[21, 37, 2.2, 2]], 5);
  p.outline();
  return bspr(p, 2, 2, 8);
}

// ── bus stop ──────────────────────────────────────────────────────────────────────────
// Feature: a round sign on a pole at the kerb, in front of a little glass shelter with a blue roof. 1×1, 16×24, 8
// rows above the footprint (flat class). Shelter metal and glass under a blue roof, bench wood, the sign a red
// ring with a blue bar. Night: the poster, lit from behind, and the lamp under the roof. Details: the poster, a
// pigeon on the roof, the timetable on the pole.
export function busStop(): Sprite {
  const p = new Pix(16, 24), M = PAL.metal, R = PAL.red, Bl = PAL.blue, Wt = PAL.white;
  // the paved stand at the kerb
  p.rect(1, 17, 14, 6, ST[4]); p.hl(1, 17, 14, ST[5]); p.hl(1, 21, 14, ST[3]); p.hl(1, 22, 14, ST[2]);
  p.px(4, 18, ST[3]); p.px(8, 19, ST[3]); p.px(13, 18, ST[3]);
  // the shelter: the glass back with a lit poster at its left, the bench, two posts, the roof
  p.rect(2, 9, 12, 7, GL[2]); p.hl(2, 9, 12, GL[1]); p.px(8, 10, GL[4]); p.px(7, 11, GL[3]); p.px(13, 11, GL[3]);
  p.rect(2, 10, 3, 5, PAL.purple[3]); p.hl(2, 10, 3, PAL.purple[4]); p.px(3, 12, PAL.mustard[4]); p.hl(2, 14, 3, PAL.purple[2]);
  p.em.push([2, 10, 3, 5, 1]);
  p.em.push([5, 9, 8, 1, PAL.warm[4]]);
  p.hl(2, 16, 12, M[2]);
  p.hl(5, 13, 5, WD[4]); p.hl(5, 14, 5, WD[2]); p.px(5, 15, M[1]); p.px(9, 15, M[1]);
  p.vl(1, 9, 9, M[3]); p.vl(14, 9, 9, M[1]);
  p.rect(1, 4, 14, 3, Bl[3]); p.hl(1, 4, 14, Bl[4]); p.hl(1, 7, 14, Bl[2]); p.hl(1, 8, 14, Bl[1]); p.px(14, 7, Bl[1]);
  // a pigeon on the roof
  p.map([
    ' HH   ',
    'cHN   ',
    '  NBWt',
    '  bbb ',
  ], { H: M[3], c: M[4], N: PAL.teal[3], B: M[3], W: M[1], t: M[1], b: M[2] }, 1, 1);
  // the sign at the kerb: a pole with a timetable, a red ring and a blue bar
  p.vl(12, 6, 15, M[3]); p.px(12, 20, M[1]); p.px(13, 21, ST[1]);
  p.rect(11, 11, 3, 3, Wt[4]); p.hl(11, 13, 3, Wt[2]); p.px(11, 12, M[2]); p.px(13, 12, M[2]);
  p.map([
    ' rrr ',
    'rwwwr',
    'bbbbb',
    'rwwwr',
    ' rrr ',
  ], { r: R[3], w: Wt[4], b: Bl[3] }, 10, 1);
  p.outline();
  return bspr(p, 1, 1, 3);
}

// ── water tower ───────────────────────────────────────────────────────────────────────
// Feature: a round wooden tank under a pointed red roof, high on splayed steel legs with cross bracing. 2×2, 32×66,
// 34 rows above the footprint (mid class). Tank wood with iron hoops, roof red, legs and ladder metal. Night: the
// red beacon on the finial. Details: the ladder up the riser to the catwalk round the tank, a drop of water
// painted on the staves.
export function waterTower(): Sprite {
  const p = new Pix(32, 66), R = PAL.red, M = PAL.metal, W = PAL.water, cx = 15.5;
  // the bracing between the legs, behind the riser: an X in the upper bay, a strut lower down
  p.line(8, 39, 23, 47, M[2]); p.line(23, 39, 8, 47, M[1]);
  p.hl(5, 51, 22, M[2]);
  // the riser pipe down the middle, the ladder up its right side, on a concrete foot
  p.rect(12, 37, 4, 21, M[3]); p.vl(12, 37, 21, M[4]); p.vl(15, 37, 21, M[1]);
  p.vl(16, 37, 21, M[2]); p.vl(19, 37, 21, M[1]);
  for (let y = 38; y < 58; y += 3) p.hl(17, y, 2, M[4]);
  p.rect(10, 58, 12, 2, ST[4]); p.hl(10, 58, 12, ST[5]); p.hl(10, 59, 12, ST[2]);
  // the legs, splayed, each on its footing
  for (const [x0, x1] of [[7, 3], [24, 28]] as const) { p.line(x0, 37, x1, 60, M[3]); p.line(x0 + 1, 37, x1 + 1, 60, M[1]); }
  for (const x of [2, 27]) { p.rect(x, 60, 4, 2, ST[4]); p.hl(x, 60, 4, ST[5]); p.hl(x, 61, 4, ST[2]); }
  // the catwalk round the foot of the tank
  p.ell(cx, 35.4, 14.5, 3, M[1]); p.ell(cx, 34.8, 14.5, 2.8, M[3]); p.ell(cx - 0.5, 34.4, 13.6, 2.2, M[4]);
  // the tank: staves lit on the left, iron hoops that follow its curve
  const r = 11.5;
  for (let x = 4; x <= 27; x++) {
    const u = (x - cx) / r, bulge = Math.round(2.6 * Math.sqrt(Math.max(0, 1 - u * u)));
    const k = (x - 4) % 3;
    const c = u < -0.75 ? WD[4] : u > 0.7 ? WD[1] : k === 2 ? WD[2] : u < -0.2 ? WD[4] : WD[3];
    p.vl(x, 17, 15 + bulge, c);
    for (const h of [24, 29]) p.px(x, h + bulge, u < -0.3 ? M[3] : M[1]);
  }
  // the painted drop
  p.map([
    '  b  ',
    ' bbb ',
    'bbBbb',
    'bBbbb',
    ' bbb ',
  ], { b: W[3], B: W[5] }, 13, 23);
  // the railing of the catwalk, in front of the tank
  p.hl(1, 31, 30, M[4]); for (let x = 2; x < 30; x += 4) p.vl(x, 32, 3, M[2]);
  // the roof: a cone over the tank, lit on the left, in courses of shingles, its rim curving round the front
  for (let y = 5; y <= 21; y++) {
    const hw = Math.min(14, (y - 5) * 0.97);
    for (let x = Math.ceil(cx - hw - 0.5); x <= Math.floor(cx + hw + 0.5); x++) {
      const eave = 19 + Math.round(1.6 * Math.sqrt(Math.max(0, 1 - ((x - cx) / 14.5) ** 2)));
      if (y > eave) continue;
      const u = (x - cx) / Math.max(1, hw);
      const sh = u < -0.75 ? 3 : u < -0.15 ? 4 : u < 0.45 ? 3 : u < 0.85 ? 2 : 1;
      p.px(x, y, y === eave ? R[1] : R[(y - 5) % 3 === 2 ? sh - 1 : sh] as string);
      if (y === eave && x >= 4 && x <= 27) p.px(x, y + 1, WD[1]);
    }
  }
  p.vl(15, 2, 3, M[3]); p.vl(16, 2, 3, M[1]);
  p.px(15, 1, '#ff5a5a'); p.px(16, 1, '#ff5a5a'); p.em.push([15, 1, 2, 1, '#ff7a6a']);
  p.outline();
  const shadow = partShadow(2, 2, [[2, 26, 4, 2], [27, 26, 4, 2], [10, 24, 12, 2], [6, 6, 20, 12]], 10);
  return bspr(p, 2, 2, 0, { shp: shadow });
}

/** The sprites of this file by id: the buildings, then the frames of their animations in a row. */
export function servicesSprites(): [string, Sprite][] {
  return [
    ['civic.park', park()],
    ...Array.from({ length: SWING_FRAMES }, (_, k): [string, Sprite] => [`civic.playground.f${k}`, playground(k)]),
    ['civic.school', school()],
    ['civic.clinic', clinic()],
    ['civic.bus-stop', busStop()],
    ['civic.water-tower', waterTower()],
  ];
}

// ── build-bar minis (24×24), redrawn simpler ─────────────────────────────────────────

function parkMini(): Pix {
  const p = new Pix(24, 24), G = PAL.grass, L = PAL.leaf, W = PAL.water;
  // the hedge round the lawn, open at the gate, and the lawn inside it
  p.rect(1, 8, 22, 14, L[2]); p.hl(1, 8, 22, L[4]); p.hl(1, 9, 22, L[3]); p.vl(1, 8, 14, L[4]); p.vl(2, 9, 12, L[3]);
  p.vl(22, 9, 13, L[1]); p.hl(1, 21, 22, L[1]);
  p.rect(3, 10, 18, 10, G[4]); p.hl(3, 10, 18, G[2]); p.vl(3, 10, 10, G[2]);
  for (let x = 5; x < 21; x += 4) p.vl(x, 11, 9, G[3]);
  // the pond with its duck
  p.ell(6, 14, 3.4, 2.4, ST[2]); p.ell(6, 13.6, 3.4, 2.4, ST[4]); p.ell(6.1, 13.8, 2.4, 1.5, W[2]); p.hl(5, 15, 3, W[3]);
  p.px(6, 13, PAL.white[4]); p.px(7, 13, PAL.white[3]); p.px(5, 13, PAL.mustard[4]);
  // the path from the gate to the bench, flowers each side
  p.rect(10, 16, 4, 6, PAL.lime[2]); p.vl(10, 16, 6, PAL.lime[1]); p.vl(13, 16, 6, PAL.lime[3]);
  p.hl(10, 13, 5, WD[4]); p.hl(10, 14, 5, WD[2]); p.px(10, 15, PAL.metal[1]); p.px(14, 15, PAL.metal[1]);
  for (const [x, y, c] of [[5, 18, PAL.pink[4]], [7, 17, PAL.mustard[4]], [16, 18, PAL.red[3]], [18, 17, PAL.pink[4]], [17, 16, PAL.mustard[4]]] as const) p.px(x, y, c);
  // the tree at the back on the right
  p.rect(17, 9, 2, 4, WD[1]); p.px(17, 9, WD[2]); p.hl(18, 13, 2, G[1]);
  p.ell(17.5, 5.5, 4.6, 4.2, L[2]); p.ell(17, 5, 4, 3.6, L[3]); p.ell(16.2, 4, 2.6, 2.2, L[4]); p.px(15, 3, L[5]); p.px(17, 3, L[5]);
  p.outline();
  return p;
}

function playgroundMini(): Pix {
  const p = new Pix(24, 24), G = PAL.grass, B = PAL.blue, Y = PAL.mustard, M = PAL.metal;
  // the lawn
  p.rect(1, 5, 22, 17, G[3]); p.hl(1, 5, 22, G[4]); p.vl(1, 5, 17, G[4]); p.vl(22, 6, 16, G[2]); p.hl(1, 21, 22, G[1]);
  // the swing frame and its swing
  for (const [x, a, b] of [[3, 1, 5], [11, 9, 13]] as const) { p.line(x, 5, a, 14, B[3]); p.line(x, 5, b, 14, B[1]); }
  p.rect(2, 3, 11, 2, B[3]); p.hl(2, 3, 11, B[4]); p.hl(2, 4, 11, B[1]);
  p.vl(6, 5, 6, M[3]); p.vl(8, 5, 6, M[3]); p.hl(5, 11, 5, WD[4]); p.hl(5, 12, 5, WD[2]);
  // the slide: the ladder on the right, the chute down to the left
  p.vl(19, 12, 8, B[3]); p.vl(21, 12, 8, B[1]); for (let y = 13; y < 20; y += 2) p.px(20, y, B[2]);
  p.hl(15, 11, 7, Y[5]); p.hl(15, 12, 7, Y[2]); p.vl(15, 8, 3, Y[3]); p.vl(21, 8, 3, Y[1]); p.hl(15, 8, 7, Y[4]);
  for (let x = 8; x <= 14; x++) { const y = Math.min(18, 25 - x); p.px(x, y, Y[5]); p.px(x, y + 1, Y[4]); p.px(x, y + 2, Y[1]); }
  // the ladybird on its spring
  p.hl(3, 17, 3, PAL.red[4]); p.hl(2, 18, 5, PAL.red[3]); p.px(3, 18, '#2a2238'); p.px(5, 17, '#2a2238'); p.px(1, 18, '#2a2238');
  p.vl(4, 19, 2, M[2]);
  p.outline();
  return p;
}

function schoolMini(): Pix {
  const p = new Pix(24, 24), R = PAL.slate, B = PAL.brick, Wt = PAL.white, Gd = PAL.gold;
  // the belfry: its roof, the gold bell in the open chamber, the boarded base on the ridge
  for (let y = 1; y <= 3; y++) { const hw = y - 1; p.hl(11 - hw, y, 2 + hw * 2, R[2]); p.hl(11 - hw, y, 1 + hw, R[3]); }
  p.hl(8, 4, 8, R[0]);
  p.rect(9, 5, 6, 3, DEEP); p.vl(9, 5, 3, Wt[4]); p.vl(14, 5, 3, Wt[2]);
  p.rect(11, 5, 2, 2, Gd[3]); p.px(11, 5, Gd[4]); p.hl(10, 7, 4, Gd[2]);
  p.rect(9, 8, 6, 2, Wt[3]); p.px(14, 8, Wt[1]); p.px(14, 9, Wt[1]);
  // the slate roof
  p.rect(1, 10, 22, 4, R[2]); p.hl(1, 10, 22, R[4]); p.hl(1, 11, 22, R[3]); p.hl(1, 13, 22, R[0]);
  for (let x = 3; x < 21; x += 4) p.px(x, 12, R[1]);
  p.rect(9, 10, 6, 1, Wt[3]);
  // the red clapboard wall, a white window each side, the teal door under its sign
  p.rect(2, 14, 20, 7, B[2]); p.hl(2, 14, 20, B[1]); p.hl(2, 16, 20, B[3]); p.hl(2, 18, 20, B[1]); p.hl(2, 19, 20, B[3]);
  p.vl(2, 14, 7, Wt[4]); p.vl(21, 14, 7, Wt[2]);
  for (const x of [4, 16]) { p.rect(x, 15, 4, 4, Wt[3]); p.rect(x + 1, 16, 2, 2, GL[3]); p.px(x + 1, 16, GL[4]); p.px(x + 2, 17, GL[2]); }
  p.rect(10, 15, 4, 1, Wt[4]); p.px(13, 15, PAL.red[3]);
  p.rect(10, 16, 4, 5, PAL.teal[1]); p.rect(11, 17, 2, 4, PAL.teal[2]); p.px(11, 17, PAL.teal[4]);
  stoneBase(p, 2, 21, 20);
  p.outline();
  return p;
}

function clinicMini(): Pix {
  const p = new Pix(24, 24), Wt = PAL.white, T = PAL.teal;
  // the roof deck behind its white parapet
  p.rect(1, 6, 22, 6, Wt[3]); p.hl(1, 6, 22, Wt[4]); p.rect(3, 7, 18, 3, ST[3]); p.hl(3, 7, 18, ST[2]);
  // the sign with its green cross
  p.rect(7, 1, 10, 9, T[1]); p.rect(8, 2, 8, 7, Wt[3]); p.hl(8, 2, 8, Wt[4]);
  p.rect(11, 3, 2, 5, T[3]); p.rect(9, 4, 6, 3, T[3]); p.hl(9, 4, 2, T[4]); p.hl(11, 3, 2, T[4]); p.hl(13, 4, 2, T[4]);
  // the white facade with its teal stripe, windows, the glass door under its canopy
  p.rect(1, 11, 22, 10, Wt[2]); p.hl(1, 11, 22, Wt[4]); p.hl(1, 12, 22, T[3]); p.vl(1, 13, 8, Wt[3]); p.vl(22, 11, 10, Wt[1]);
  for (const x of [3, 17]) { p.rect(x, 14, 4, 4, T[2]); p.rect(x + 1, 15, 2, 2, GL[3]); p.px(x + 1, 15, GL[4]); }
  p.hl(8, 14, 8, Wt[4]); p.hl(8, 15, 8, T[3]);
  p.rect(9, 16, 6, 5, T[1]); p.rect(10, 17, 4, 4, GL[2]); p.vl(10, 17, 4, GL[3]); p.vl(12, 17, 4, T[1]);
  stoneBase(p, 1, 21, 22);
  p.outline();
  return p;
}

function busStopMini(): Pix {
  const p = new Pix(24, 24), M = PAL.metal, Bl = PAL.blue, R = PAL.red, Wt = PAL.white;
  // the paved stand
  p.rect(1, 18, 22, 4, ST[4]); p.hl(1, 18, 22, ST[5]); p.hl(1, 21, 22, ST[2]);
  // the shelter: blue roof, the glass back with a lit poster, the bench, two posts
  p.rect(2, 10, 12, 8, GL[2]); p.hl(2, 10, 12, GL[1]); p.px(9, 11, GL[4]);
  p.rect(3, 11, 3, 5, PAL.purple[3]); p.hl(3, 11, 3, PAL.purple[4]);
  p.hl(7, 14, 6, WD[4]); p.hl(7, 15, 6, WD[2]);
  p.vl(1, 9, 9, M[3]); p.vl(14, 9, 9, M[1]);
  p.rect(1, 6, 14, 3, Bl[3]); p.hl(1, 6, 14, Bl[4]); p.hl(1, 8, 14, Bl[1]);
  // the sign on its pole at the kerb: a red ring with a blue bar
  p.vl(19, 8, 13, M[3]); p.px(19, 20, M[1]);
  p.map([
    '  rrr  ',
    ' rwwwr ',
    'rwwwwwr',
    'bbbbbbb',
    'rwwwwwr',
    ' rwwwr ',
    '  rrr  ',
  ], { r: R[3], w: Wt[4], b: Bl[3] }, 16, 1);
  p.outline();
  return p;
}

function waterTowerMini(): Pix {
  const p = new Pix(24, 24), R = PAL.red, M = PAL.metal;
  // the legs, their bracing and the riser, on footings
  p.line(5, 16, 9, 20, M[2]); p.line(18, 16, 14, 20, M[1]);
  p.rect(11, 15, 2, 6, M[3]); p.px(12, 15, M[1]);
  for (const [x0, x1] of [[6, 3], [17, 20]] as const) { p.line(x0, 15, x1, 20, M[3]); p.line(x0 + 1, 15, x1 + 1, 20, M[1]); }
  p.hl(2, 21, 4, ST[4]); p.hl(18, 21, 4, ST[4]); p.hl(10, 21, 4, ST[3]);
  // the tank, its hoop and catwalk
  for (let x = 4; x <= 19; x++) {
    const u = (x - 11.5) / 7.5, b = Math.round(1.5 * Math.sqrt(Math.max(0, 1 - u * u)));
    p.vl(x, 5, 8 + b, u < -0.6 ? WD[4] : u > 0.6 ? WD[1] : x % 3 === 0 ? WD[2] : WD[3]);
    p.px(x, 10 + b, u < -0.3 ? M[3] : M[1]);
  }
  p.rect(10, 8, 3, 2, PAL.water[3]); p.px(10, 8, PAL.water[5]);
  p.hl(2, 14, 20, M[4]); p.hl(2, 15, 20, M[2]);
  // the cone roof and its beacon
  for (let y = 2; y <= 7; y++) {
    const hw = Math.min(9.5, (y - 1) * 1.75);
    for (let x = Math.ceil(11.5 - hw); x <= Math.floor(11.5 + hw); x++) p.px(x, y, y === 7 ? R[1] : x < 8 ? R[3] : x < 12 ? R[4] : R[2]);
  }
  p.px(11, 1, '#ff5a5a'); p.px(12, 1, '#ff5a5a');
  p.outline();
  return p;
}

/** The miniatures of this file's buildings, by name (`mini.<name>`). */
export function servicesMinis(): [string, Pix][] {
  return [
    ['park', parkMini()],
    ['playground', playgroundMini()],
    ['school', schoolMini()],
    ['clinic', clinicMini()],
    ['bus-stop', busStopMini()],
    ['water-tower', waterTowerMini()],
  ];
}
