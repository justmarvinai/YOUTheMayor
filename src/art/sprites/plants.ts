// The power plants of milestone M6 besides the Wind Turbine (docs/CONTENT.md section 5): the Hamster Wheel Station
// and the Water Wheel with their turning wheels, and the Solar Farm. New art, drawn with the art bible's recipe
// (section 7) and its helpers; not part of the prototype.
import { hash2 } from '../../core/rng';
import { door, gableRoof, stoneBase } from '../helpers';
import { GL, PAL, type Ramp, ST, WD } from '../palette';
import { Pix } from '../pix';
import { bspr, type Sprite, spr } from '../sprite';
import { partShadow, post } from './props';

/** Eyes, as on the citizens (art bible section 4, special colours). */
const EYE = '#2a2238';
/** Tiny deep openings (art bible section 4, special colours). */
const HOLE = '#231d33';

/** Distance from a pixel's centre to a point, for circles drawn on the pixel grid. */
const dist = (x: number, y: number, cx: number, cy: number): number => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

/** How much a point on a round thing faces the light from the top-left, -1 to 1. */
const facing = (dx: number, dy: number): number => (dx * -0.6 + dy * -0.8) / (Math.hypot(dx, dy) || 1);

// ── hamster wheel station ─────────────────────────────────────────────────────────────
// Feature: a giant red hamster wheel in a hamster cage's tray, with an orange hamster in a sweatband sprinting in
// it. 2×2, 32×50, 18 rows above the footprint (low class). Wheel red, tray blue with pale bedding, pole wood, stand
// and generator metal; the hamster orange and cream. Night: the bulb on the pole is always on. Moves: the wheel, a
// separate sprite of six frames on the `hub` point, with the hamster drawn in every frame so its legs, a drop of
// sweat and the wheel's rungs share the frames. Details: the water bottle on the pole, the bowl of seeds, the
// generator's gauge at full, the one light bulb all that running keeps lit.

/** Where the wheel's sprite hangs: the middle of its near rim. */
export const HAMSTER_HUB: [number, number] = [13, 26];

/** Frames of the hamster's wheel: its spokes turn a sixth of their spacing a frame, the hamster's legs alternate. */
export const HAMSTER_FRAMES = 6;

/** The hamster, running right, in two steps: legs stretched, then gathered under it. */
const HAMSTER_STEPS = [
  [
    '       pO  ',
    '    LLbbbb ',
    '  LLOOOOOO ',
    ' LOOOOOOsEO',
    'DOOOOOOOEEWn',
    'DOOOOOOWWWW ',
    ' dDOOWWWWW  ',
    '  ddwwww    ',
    'ff      ff  ',
  ],
  [
    '       pO  ',
    '    LLbbbb ',
    '  LLOOOOOO ',
    ' LOOOOOOsEO',
    'DOOOOOOOEEWn',
    'DOOOOOOWWWW ',
    ' dDOOWWWWW  ',
    '  ddwwww    ',
    '   ff ff    ',
  ],
];

function hamster(p: Pix, x: number, y: number, step: number): void {
  const A = PAL.autumn, C = PAL.plaster, K = PAL.pink;
  p.map(HAMSTER_STEPS[step & 1] as string[], {
    O: A[3], L: A[4], D: A[2], d: A[1], W: C[4], w: C[2], E: EYE, s: PAL.white[4], n: K[3], p: K[3], f: K[4], b: PAL.teal[4],
  }, x, y);
}

/** One frame of the wheel: a drum seen from the front, its far rim showing over the near one. */
export function hamsterWheel(frame: number): Sprite {
  const w = 24, h = 28, p = new Pix(w, h), R = PAL.red, M = PAL.metal, S = PAL.slate;
  const cx = 12, fy = 16, by = 12, ro = 11, ri = 9, rb = 9.5;
  const turn = (frame * Math.PI) / 18;
  // the drum: the far rim and, over the near rim, the outside of the running surface with its rungs
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x + 0.5 - cx, yy = y + 0.5, dy = yy < by ? yy - by : yy > fy ? yy - fy : 0;
    if (dx * dx + dy * dy > ro * ro) continue;
    if (dist(x, y, cx, fy) <= ro) continue;
    p.px(x, y, dist(x, y, cx, by) > ro - 1.2 ? R[2] : S[0]);
  }
  for (let k = 0; k < 12; k++) {
    const a = turn + (k * Math.PI) / 6, s = Math.sin(a);
    if (s > -0.25) continue;
    const x = Math.floor(cx + Math.cos(a) * (ro - 0.7));
    for (let y = Math.floor(by + s * (ro - 0.7)) + 1; y < fy + s * (ro - 0.7); y++) if (p.has(x, y)) p.px(x, y, M[4]);
  }
  // inside the near rim: the back plate with its spokes, and below it the floor of rungs
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (dist(x, y, cx, fy) > ri) continue;
    const db = dist(x, y, cx, by);
    if (db > rb) p.px(x, y, S[0]);
    else p.px(x, y, facing(x + 0.5 - cx, y + 0.5 - by) > 0.5 && db > rb - 2 ? S[0] : S[1]);
  }
  for (let k = 0; k < 6; k++) {
    const a = turn + (k * Math.PI) / 3;
    for (let t = 1.5; t <= rb - 0.5; t += 0.5) {
      const x = Math.round(cx - 0.5 + Math.cos(a) * t), y = Math.round(by - 0.5 + Math.sin(a) * t);
      if (dist(x, y, cx, fy) <= ri) p.px(x, y, S[3]);
    }
  }
  for (let k = 0; k < 12; k++) {
    const a = turn + (k * Math.PI) / 6, s = Math.sin(a);
    if (s < 0.25) continue;
    const x = Math.floor(cx + Math.cos(a) * (ro - 1.5));
    for (let y = Math.floor(by + s * (ro - 1.5)); y <= fy + s * (ro - 1.5); y++) if (dist(x, y, cx, fy) <= ri && dist(x, y, cx, by) > rb - 0.5) p.px(x, y, M[4]);
  }
  p.rect(cx - 1, by - 1, 2, 2, M[4]); p.px(cx - 1, by - 1, M[5]); p.px(cx, by, M[2]);
  // the hamster on the floor, its legs in step with the rungs, a drop of sweat flying off its brow
  hamster(p, cx - 6, fy - 1, frame);
  const drop = frame % 3;
  p.px(cx - 1 - 2 * drop, fy - 2 - (drop ? 1 : 0), PAL.water[4]);
  // the near rim, lit at the top-left, with bolts that turn with it
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const df = dist(x, y, cx, fy);
    if (df > ro || df <= ri) continue;
    const n = facing(x + 0.5 - cx, y + 0.5 - fy);
    p.px(x, y, df < ri + 0.9 ? (n > 0 ? R[1] : R[4]) : n > 0.45 ? R[4] : n > -0.35 ? R[3] : R[2]);
  }
  for (let k = 0; k < 6; k++) {
    const a = turn + Math.PI / 6 + (k * Math.PI) / 3;
    p.px(Math.floor(cx + Math.cos(a) * (ro - 0.8)), Math.floor(fy + Math.sin(a) * (ro - 0.8)), R[5]);
  }
  p.outline();
  return spr(p);
}

export function hamsterStation(): Sprite {
  const p = new Pix(32, 50), M = PAL.metal, B = PAL.blue, S = PAL.sand, Y = PAL.mustard;
  // the tray: a blue plastic rim round a floor of pale wood shavings
  p.rect(1, 27, 30, 17, S[3]);
  for (let y = 28; y < 43; y++) for (let x = 3; x < 29; x++) {
    const r = hash2(x, y, 17);
    if (r < 0.06) p.hl(x, y, 2, S[4]); else if (r < 0.1) p.px(x, y, S[2]); else if (r < 0.12) p.px(x, y, WD[4]);
  }
  p.rect(1, 26, 30, 2, B[3]); p.hl(1, 26, 30, B[4]);
  p.rect(1, 26, 2, 18, B[3]); p.rect(29, 26, 2, 18, B[1]);
  p.hl(3, 28, 26, S[2]); p.vl(3, 28, 15, S[2]);
  p.rect(1, 43, 30, 4, B[2]); p.hl(1, 43, 30, B[3]); p.hl(1, 46, 30, B[0]); p.vl(1, 43, 4, B[3]); p.vl(30, 43, 4, B[1]);
  p.clr(1, 26); p.clr(30, 26); p.clr(1, 46); p.clr(30, 46);
  // the stand: two metal legs from behind the wheel to the floor
  p.line(9, 35, 6, 40, M[3]); p.line(10, 35, 7, 40, M[1]);
  p.line(16, 35, 19, 40, M[3]); p.line(17, 35, 20, 40, M[1]);
  p.hl(5, 40, 3, M[2]); p.hl(19, 40, 3, M[2]);
  // the pole: a crossarm with the one bulb, and the bottle of water hung on it
  post(p, 27, 4, 34);
  p.hl(22, 4, 8, WD[4]); p.hl(22, 5, 8, WD[2]);
  p.vl(23, 6, 2, M[1]); p.rect(22, 8, 3, 3, PAL.warm[3]); p.px(22, 8, PAL.warm[5]); p.hl(22, 10, 3, PAL.warm[1]);
  p.em.push([22, 8, 3, 3, PAL.warm[4]]);
  p.rect(25, 17, 2, 8, GL[4]); p.rect(25, 21, 2, 4, GL[3]); p.px(25, 17, GL[5]);
  p.hl(25, 25, 2, PAL.red[3]); p.px(24, 26, M[3]); p.px(23, 27, M[4]);
  // the generator at the pole's foot: a metal box with the bolt on its front and a gauge on its lid
  p.rect(21, 33, 9, 2, M[4]); p.hl(21, 33, 9, M[5]);
  p.rect(21, 35, 9, 7, M[3]); p.vl(21, 35, 7, M[4]); p.vl(29, 33, 9, M[1]); p.hl(21, 41, 9, M[2]);
  p.map(['  g', ' g ', 'ggg', ' g ', 'g  '], { g: Y[4] }, 24, 36);
  p.rect(23, 33, 3, 2, PAL.white[4]); p.px(25, 33, PAL.red[3]); p.px(23, 34, PAL.white[2]);
  // the bowl of seeds
  p.rect(3, 39, 6, 2, PAL.red[3]); p.hl(3, 39, 6, PAL.red[4]); p.hl(4, 41, 4, PAL.red[1]);
  p.hl(4, 38, 4, S[4]); p.px(4, 38, WD[1]); p.px(6, 38, WD[1]); p.px(5, 37, S[4]); p.px(6, 37, WD[1]);
  p.outline();
  return bspr(p, 2, 2, 8, { hub: HAMSTER_HUB });
}

// ── water wheel ───────────────────────────────────────────────────────────────────────
// Feature: a big wooden paddle wheel turning in a stone millrace in front of a mill house with a red gable.
// 2×2, 32×44, 12 rows above the footprint (low class). Roof red, walls plaster in a timber frame, wheel wood,
// channel stone and water. The water stays inside the footprint: a spout on the far kerb pours it in, it runs under
// the wheel and drains through a grate at the left end, so the mill looks right on any side of the shore.
// Night: the gable's round window and the door's top light; the lantern by the door is always on. Moves: the wheel, a
// separate sprite of six frames on the `hub` point, with the water it turns in drawn over its lower part in every
// frame. Details: the spout pouring into the race, two stepping stones from the door, the lightning bolt on the gable.

/** Where the paddle wheel's sprite hangs: its axle. */
export const WATER_HUB: [number, number] = [11, 29];

/** Frames of the water wheel: its paddles turn a third of their spacing a frame. */
export const WATER_FRAMES = 6;

// The millrace in the building's rows: the far kerb, its wall in shade, the water, the near kerb; its columns.
const RACE_TOP = 30, RACE_WATER = 33, RACE_KERB = 40, RACE_X0 = 3, RACE_X1 = 23;
/** The row where the wheel stands in the water. */
const RACE_LINE = 36;
/** The column the spout pours into, clear of the wheel's paddles. */
const SPOUT = 23;

/** The millrace's water from row y0 to y1 (building rows), ripples drifting left with the flow by `shift`. */
function raceWater(p: Pix, y0: number, y1: number, oy: number, shift: number): void {
  const Q: Ramp = PAL.water;
  for (let y = y0; y < y1; y++) for (let x = RACE_X0; x <= RACE_X1; x++) {
    const u = (((x + shift) % 12) + 12) % 12;
    let c = y === RACE_WATER ? Q[2] : Q[3];
    if (y === RACE_WATER + 2 && u < 3) c = Q[4];
    if (y === RACE_WATER + 4 && (u + 7) % 12 < 2) c = Q[4];
    if (y === RACE_WATER + 6 && (u + 3) % 12 < 3) c = Q[4];
    if (x >= SPOUT - 1 && y >= RACE_LINE && y <= RACE_LINE + 1 && (x + y + shift) % 3 === 0) c = Q[5];
    p.px(x, y - oy, c);
  }
}

export function paddleWheel(frame: number): Sprite {
  const oy = WATER_HUB[1] - 13, w = RACE_X1 + 1, h = RACE_KERB - oy, p = new Pix(w, h), c = 11.5, cy = 13.5;
  const turn = (frame * Math.PI) / 18;
  /** A point `t` from the axle at angle `a`, on the near face of the wheel or `back` rows further back. */
  const at = (a: number, t: number, back = 0): [number, number] => [Math.floor(c + Math.cos(a) * t), Math.floor(cy - back + Math.sin(a) * t)];
  // the far rim, a row higher: the wheel is as wide as its paddles are long
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = dist(x, y, c, cy - 1);
    if (d <= 7.3 && d > 5.6) p.px(x, y, WD[1]);
  }
  // the paddles: boards from the far rim to the near one, lit on top where they face the sky
  for (let k = 0; k < 12; k++) {
    const a = turn + (k * Math.PI) / 6, top = Math.sin(a) < -0.3;
    for (let b = 1; b >= 0; b--) {
      const [x0, y0] = at(a, 6.6, b), [x1, y1] = at(a, 10.2, b);
      p.line(x0, y0, x1, y1, b === 0 ? WD[3] : top ? WD[4] : WD[2]);
    }
  }
  // the near face: the inside of the wheel in its own shade, the rim lit at the top-left, the six arms, the hub
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = dist(x, y, c, cy);
    if (d > 7.3) continue;
    const n = facing(x + 0.5 - c, y + 0.5 - cy);
    p.px(x, y, d <= 5.6 ? WD[1] : n > 0.4 ? WD[4] : n > -0.4 ? WD[3] : WD[2]);
  }
  for (let k = 0; k < 6; k++) {
    const a = turn + Math.PI / 6 + (k * Math.PI) / 3, [x0, y0] = at(a, 1.6), [x1, y1] = at(a, 5.4);
    p.line(x0, y0, x1, y1, WD[3]);
  }
  p.rect(10, 12, 3, 3, PAL.metal[3]); p.px(10, 12, PAL.metal[5]); p.px(12, 14, PAL.metal[1]);
  p.outline(0.3, '#2a2c48');
  // The water the wheel turns in is drawn after the outline: it is water, not a thing (like a boat's foam). It
  // covers the whole race in front of the wheel, so its ripples drift with the frames everywhere at once.
  raceWater(p, RACE_LINE, RACE_KERB, oy, frame * 2);
  const Q: Ramp = PAL.water, line = RACE_LINE - oy;
  for (const [x, k] of [[4, 4], [5, 5], [6, 4], [16, 4], [17, 5], [18, 4]] as const) p.px(x, line, Q[k]);
  p.px(18 - (frame % 2), line - 1, Q[5]);
  return spr(p);
}

export function waterWheel(): Sprite {
  const p = new Pix(32, 44), R = PAL.red, P = PAL.plaster, A = PAL.teal, M = PAL.metal, Q: Ramp = PAL.water;
  // the mill house: plaster in a timber frame under a red front gable, on a stone base
  const rise = (x: number): number => Math.floor((x <= 18 ? 18 - x : x - 19) / 2);
  for (let x = 9; x <= 28; x++) {
    const top = rise(x) + 11;
    p.vl(x, top, 28 - top, P[2]);
    p.px(x, top, P[0]); p.px(x, top + 1, P[1]);
  }
  p.vl(9, 16, 12, WD[3]); p.vl(28, 16, 12, WD[1]); p.vl(27, 16, 12, P[1]);
  p.hl(9, 19, 20, WD[2]); p.vl(21, 19, 9, WD[2]);
  stoneBase(p, 9, 28, 20);
  // the round window in the gable, the bolt that says what the mill makes now
  p.rect(16, 12, 6, 5, WD[1]); p.px(16, 12, P[0]); p.px(21, 12, P[0]); p.px(16, 16, P[2]); p.px(21, 16, P[2]);
  p.rect(17, 13, 4, 3, GL[2]); p.hl(17, 13, 3, GL[3]); p.px(17, 13, GL[4]); p.px(20, 15, GL[1]);
  p.em.push([17, 13, 4, 3]);
  // the door, its lantern
  door(p, 23, 20, 5, 8, A);
  p.px(22, 21, M[1]); p.px(22, 22, PAL.warm[3]); p.px(22, 23, M[1]);
  p.em.push([22, 22, 1, 1, PAL.warm[4]]);
  gableRoof(p, 7, 30, 2, 8, R, { fascia: [P[2], P[4]] });
  p.map(['  g', ' g ', 'ggg', ' g ', 'g  '], { g: PAL.mustard[4] }, 23, 14);
  // the millrace: the far kerb and its wall in shade, the water, the near kerb, the grate at the left end
  p.rect(1, RACE_TOP, RACE_X1 + 2, 2, ST[4]); p.hl(1, RACE_TOP, RACE_X1 + 2, ST[5]);
  p.rect(RACE_X0, RACE_TOP + 2, RACE_X1 - RACE_X0 + 1, 1, ST[2]);
  raceWater(p, RACE_WATER, RACE_KERB, 0, 0);
  p.rect(1, RACE_TOP + 2, 2, RACE_KERB - RACE_TOP - 2, ST[4]); p.vl(1, RACE_TOP, RACE_KERB - RACE_TOP, ST[5]);
  p.rect(RACE_X1 + 1, RACE_TOP + 2, 2, RACE_KERB - RACE_TOP - 2, ST[4]);
  p.rect(1, RACE_KERB, RACE_X1 + 2, 2, ST[4]); p.hl(1, RACE_KERB, RACE_X1 + 2, ST[5]); p.hl(1, RACE_KERB + 2, RACE_X1 + 2, ST[2]);
  p.vl(RACE_X1 + 2, RACE_TOP + 1, RACE_KERB - RACE_TOP, ST[3]);
  for (let x = 4; x < RACE_X1; x += 5) p.px(x, RACE_KERB + 1, ST[3]);
  p.vl(3, 34, 4, HOLE); p.px(3, 35, ST[2]);
  // the spout on the far kerb, pouring into the race
  p.rect(SPOUT - 1, RACE_TOP - 1, 3, 3, M[3]); p.hl(SPOUT - 1, RACE_TOP - 1, 3, M[4]); p.px(SPOUT, RACE_TOP, HOLE);
  p.vl(SPOUT, RACE_TOP + 1, 3, Q[4]); p.vl(SPOUT, RACE_TOP + 2, 2, Q[5]);
  // two stepping stones down from the door
  for (const [x, y] of [[27, 32], [27, 37]]) {
    p.hl(x + 1, y, 2, ST[5]); p.hl(x, y + 1, 4, ST[4]); p.px(x, y + 1, ST[5]); p.px(x + 3, y + 1, ST[3]); p.hl(x + 1, y + 2, 2, ST[2]);
  }
  p.outline();
  return bspr(p, 2, 2, 7, { hub: WATER_HUB });
}

// ── solar farm ────────────────────────────────────────────────────────────────────────
// Feature: three rows of blue panels tilted toward the sun on metal legs, their top edges catching the light.
// 3×2, 48×42, 10 rows above the footprint (flat class). Panels blue with glass highlights, frames and legs metal,
// the inverter white. Night: the inverter's little green light. Nothing moves. Details: a black-faced sheep in the
// corner the front row leaves free, the bolt on the inverter, a glint of sun on the back row.

/**
 * A row of tilted solar panels `w` wide and `h` rows of face: cells in a grid, lighter toward the top where the face
 * meets the sky, a diagonal gleam, the lit top edge, the frame, and under its front edge the shade the row casts on
 * the ground, with the legs standing in it.
 */
function panelRow(p: Pix, x: number, y: number, w: number, h: number, gleam = 0): void {
  const B: Ramp = PAL.blue, M = PAL.metal, top = h >> 1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const g = (i + j * 2 + gleam) % 26;
    let c = B[j < top ? 2 : 1];
    if (g < 4 || g === 6) c = B[j < top ? 3 : 2];
    if (i % 4 === 0 || j === top) c = B[j < top ? 4 : 3];
    p.px(x + i, y + j, c);
  }
  // the modules' frames: a gap every 12 cells, the lit top edge, the sides
  for (let i = 12; i < w - 2; i += 12) p.vl(x + i, y, h, M[2]);
  p.hl(x, y, w, GL[4]); p.px(x, y, GL[5]); p.vl(x, y + 1, h - 1, M[4]);
  p.vl(x + w - 1, y + 1, h - 1, M[2]);
  p.hl(x, y + h, w, M[3]); p.px(x + w - 1, y + h, M[1]);
  p.rect(x + 1, y + h + 1, w - 2, 2, PAL.grass[1]);
  for (let i = 2; i < w - 1; i += 6) { p.vl(x + i, y + h + 1, 2, M[3]); p.px(x + i + 1, y + h + 1, M[1]); }
}

/** A sheep with a dark face and a white eye, facing left, 10×5. */
function sheep(p: Pix, x: number, y: number): void {
  const W = PAL.white;
  p.map([
    '    wWWWw ',
    ' fFFWWwWWw',
    'FsFwWWWWWd',
    ' F  wwwdd ',
    '    l   l ',
  ], { w: W[3], W: W[4], d: W[2], F: ST[1], f: ST[2], s: W[4], l: ST[1] }, x, y);
}

export function solarFarm(): Sprite {
  const p = new Pix(48, 42), W = PAL.white;
  panelRow(p, 2, 3, 44, 7, 0);
  panelRow(p, 2, 17, 36, 7, 9);
  panelRow(p, 14, 31, 32, 7, 17);
  // the inverter at the end of the middle row, its bolt and its little green light
  p.rect(40, 19, 6, 2, W[4]); p.rect(40, 21, 6, 6, W[3]); p.vl(40, 21, 6, W[4]); p.vl(45, 19, 8, W[1]);
  p.map([' g', 'gg', 'g '], { g: PAL.mustard[3] }, 41, 22);
  p.hl(41, 26, 4, W[1]);
  p.px(44, 22, PAL.teal[4]); p.em.push([44, 22, 1, 1, PAL.teal[5]]);
  // a glint of sun on the back row
  p.px(33, 4, W[4]); p.px(32, 4, GL[5]); p.px(34, 4, GL[5]); p.px(33, 3, GL[5]); p.px(33, 5, GL[5]);
  // the sheep that keeps the grass short, in the corner the front row leaves free
  sheep(p, 1, 34);
  p.outline();
  const parts: [number, number, number, number][] = [[2, -7, 44, 10], [2, 7, 36, 10], [14, 21, 32, 10], [40, 9, 6, 8], [1, 24, 10, 5]];
  return bspr(p, 3, 2, 0, { shp: partShadow(3, 2, parts, 4) });
}

// ── build-bar minis (24×24, art bible section 14) ─────────────────────────────────────────
// Drawn again, simpler, with the same pieces: the red wheel with its hamster standing in the tray, the bulb on its
// pole; the paddle wheel in its water before the red gable; two rows of panels and the inverter.

function hamsterMini(): Pix {
  const p = new Pix(24, 24), R = PAL.red, S = PAL.slate, B = PAL.blue, A = PAL.autumn, cx = 10.5, cy = 10.5;
  // the tray: bedding behind its blue front
  p.rect(1, 16, 22, 3, PAL.sand[3]); p.hl(1, 16, 22, PAL.sand[4]);
  p.rect(1, 19, 22, 3, B[2]); p.hl(1, 19, 22, B[3]); p.hl(1, 21, 22, B[0]); p.vl(22, 19, 3, B[1]);
  // the pole with its bulb
  p.vl(21, 4, 12, WD[3]); p.vl(22, 4, 12, WD[1]);
  p.rect(20, 1, 3, 3, PAL.warm[3]); p.px(20, 1, PAL.warm[5]); p.hl(20, 3, 3, PAL.warm[1]);
  // the wheel: the back plate with its spokes inside the red rim
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const d = dist(x, y, cx, cy);
    if (d > 9.6) continue;
    const n = facing(x + 0.5 - cx, y + 0.5 - cy);
    p.px(x, y, d <= 7.6 ? S[1] : n > 0.45 ? R[4] : n > -0.35 ? R[3] : R[2]);
  }
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (k * Math.PI) / 3;
    p.line(10, 10, Math.floor(cx + Math.cos(a) * 7), Math.floor(cy + Math.sin(a) * 7), S[3]);
  }
  p.px(10, 10, PAL.metal[4]);
  // the hamster running on the floor of the wheel
  p.map([
    '     pO  ',
    '  LLbbbb ',
    ' LOOOOsEO',
    'DOOOOOEEn',
    ' dOOWWWW ',
    ' f    f  ',
  ], { O: A[3], L: A[4], D: A[2], d: A[1], W: PAL.plaster[4], E: EYE, s: PAL.white[4], n: PAL.pink[3], p: PAL.pink[3], f: PAL.pink[4], b: PAL.teal[4] }, 6, 11);
  p.outline();
  return p;
}

function waterWheelMini(): Pix {
  const p = new Pix(24, 24), R = PAL.red, P = PAL.plaster, Q: Ramp = PAL.water, cx = 8.5, cy = 13.5;
  // the mill house: its gable wall with the round window, the door, the red roof
  const rise = (x: number): number => Math.floor((x <= 15 ? 15 - x : x - 16) / 2);
  for (let x = 11; x <= 20; x++) { const top = rise(x) + 7; p.vl(x, top, 17 - top, P[2]); p.px(x, top, P[1]); }
  p.vl(20, 9, 8, P[1]);
  p.rect(14, 8, 4, 4, WD[1]); for (const [x, y] of [[14, 8], [17, 8], [14, 11], [17, 11]] as const) p.px(x, y, P[2]);
  p.rect(15, 9, 2, 2, GL[2]); p.px(15, 9, GL[4]);
  door(p, 17, 13, 3, 4, PAL.teal);
  gableRoof(p, 10, 21, 2, 4, R, { fascia: [P[2], P[4]] });
  stoneBase(p, 11, 17, 10);
  // the paddle wheel: twelve paddles round the rim, the arms in its shaded middle
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    p.line(Math.floor(cx + Math.cos(a) * 5), Math.floor(cy + Math.sin(a) * 5), Math.floor(cx + Math.cos(a) * 7.3), Math.floor(cy + Math.sin(a) * 7.3), WD[3]);
  }
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const d = dist(x, y, cx, cy);
    if (d > 5.3) continue;
    const n = facing(x + 0.5 - cx, y + 0.5 - cy);
    p.px(x, y, d <= 3.8 ? WD[1] : n > 0.4 ? WD[4] : n > -0.4 ? WD[3] : WD[2]);
  }
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (k * Math.PI) / 3;
    p.line(8, 13, Math.floor(cx + Math.cos(a) * 3.5), Math.floor(cy + Math.sin(a) * 3.5), WD[3]);
  }
  p.px(8, 13, PAL.metal[4]);
  // the water it turns in, and the near kerb
  for (let y = 18; y < 21; y++) for (let x = 1; x < 23; x++) p.px(x, y, y === 19 && (x + 2) % 7 < 2 ? Q[4] : Q[3]);
  for (const x of [1, 2, 14, 15]) p.px(x, 18, Q[5]);
  p.rect(1, 21, 22, 2, ST[4]); p.hl(1, 21, 22, ST[5]); p.hl(1, 22, 22, ST[2]);
  p.outline();
  return p;
}

function solarMini(): Pix {
  const p = new Pix(24, 24), W = PAL.white;
  panelRow(p, 1, 5, 22, 5, 3);
  panelRow(p, 1, 14, 16, 5, 11);
  // the inverter beside the front row, its light and its bolt
  p.rect(18, 14, 5, 2, W[4]); p.rect(18, 16, 5, 5, W[3]); p.vl(18, 16, 5, W[4]); p.vl(22, 14, 7, W[1]);
  p.map([' g', 'gg', 'g '], { g: PAL.mustard[3] }, 19, 17);
  p.px(21, 17, PAL.teal[4]);
  p.px(9, 6, W[4]); p.px(8, 6, GL[5]); p.px(10, 6, GL[5]); p.px(9, 5, GL[5]); p.px(9, 7, GL[5]);
  p.outline();
  return p;
}

/** The sprites of this file by id: the buildings, then the frames of their moving parts in a row. */
export function plantsSprites(): [string, Sprite][] {
  return [
    ['power.hamster-wheel', hamsterStation()],
    ...Array.from({ length: HAMSTER_FRAMES }, (_, k): [string, Sprite] => [`power.hamster-wheel.wheel.f${k}`, hamsterWheel(k)]),
    ['power.water-wheel', waterWheel()],
    ...Array.from({ length: WATER_FRAMES }, (_, k): [string, Sprite] => [`power.water-wheel.wheel.f${k}`, paddleWheel(k)]),
    ['power.solar-farm', solarFarm()],
  ];
}

/** The miniatures of this file's buildings, by name (`mini.<name>`). */
export function plantsMinis(): [string, Pix][] {
  return [
    ['hamster-wheel', hamsterMini()],
    ['water-wheel', waterWheelMini()],
    ['solar-farm', solarMini()],
  ];
}
