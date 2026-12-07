// The first production chain (milestone M6): the Lumber Camp fells Wood and the Sawmill saws it into Planks. New
// art, drawn with the art bible's recipe (section 7) and its helpers; not part of the prototype.
import { hash2 } from '../../core/rng';
import { door, gableRoof, slab, stoneBase, win } from '../helpers';
import { GL, PAL, WD } from '../palette';
import { Pix } from '../pix';
import { bspr, type Sprite, spr } from '../sprite';
import { partShadow, post } from './props';

/** The deep shade inside an open building (art bible section 4, special colours): its darkest part, then the rest. */
const DEEP = ['#2b2540', '#3d3656'] as const;

/** The cut end of a log facing the viewer, 5×5 or 7×7: pale wood with its rings, in bark lit at the top-left. */
export function logEnd(p: Pix, x: number, y: number, big = false): void {
  const rows = big
    ? ['  ttt  ', ' tLLLt ', 'tLLOLLd', 'tLOhOLd', 'tLLOLLd', ' dLLLd ', '  ddd  ']
    : [' ttt ', 'tOLOd', 'tLhLd', 'tOLOd', ' ddd '];
  p.map(rows, { t: WD[3], L: WD[5], O: WD[4], h: WD[3], d: WD[1] }, x, y);
}

/** A log lying away from the viewer: its bark runs `len` rows back from its cut end at (x, y), lit on the left. */
export function log(p: Pix, x: number, y: number, len: number, seed: number, big = false): void {
  const bark = big ? [WD[2], WD[3], WD[4], WD[3], WD[3], WD[2], WD[1]] : [WD[2], WD[4], WD[3], WD[2], WD[1]];
  const w = bark.length, top = big ? 2 : 1;
  for (let j = 1; j <= len; j++) for (let i = 0; i < w; i++) {
    if (j === len && (i === 0 || i === w - 1)) continue;
    const furrow = i > 0 && i < w - 1 && hash2(x + i, y - j, seed) < 0.16;
    p.px(x + i, y + top - j, furrow ? (bark[i] === WD[4] ? WD[2] : WD[1]) : (bark[i] as string));
  }
  logEnd(p, x, y, big);
}

// ── lumber camp ───────────────────────────────────────────────────────────────────────
// Feature: a pyramid of felled logs showing their pale cut ends, beside a little log cabin with a red roof. 3×2, 48×46, 14 rows above the footprint (low class). Roof red, walls round logs
// Night: the cabin's window and door; a lantern by the door is always on. Moves: smoke from the stovepipe.
// Details: an axe in the chopping stump, a log on the sawhorse with a cut started in it, the log ends stacked at
// the cabin's corners.
export function lumberCamp(): Sprite {
  const p = new Pix(48, 46), R = PAL.red, A = PAL.teal, M = PAL.metal;
  // the cabin's front wall: round logs three rows deep, in the eave's shade at the top
  for (let y = 14; y < 27; y++) {
    const k = (y - 14) % 3;
    p.hl(5, y, 16, y < 16 ? WD[1] : k === 0 ? WD[3] : k === 1 ? WD[2] : WD[1]);
  }
  for (let y = 18; y < 27; y += 3) for (let x = 6; x < 19; x++) if (hash2(x, y, 21) < 0.14) p.hl(x, y, 2, WD[4]);
  // the ends of the side walls' logs, stacked at both corners between the front wall's logs
  for (const x of [2, 21]) {
    p.hl(x, 14, 3, WD[1]);
    for (let y = 15; y < 27; y += 3) {
      p.hl(x, y, 3, WD[4]); p.px(x + 1, y, WD[5]);
      p.hl(x, y + 1, 3, WD[4]); p.px(x + 2, y + 1, WD[3]);
      p.hl(x, y + 2, 3, WD[1]);
    }
  }
  stoneBase(p, 2, 27, 22);
  p.hl(6, 29, 7, WD[4]); p.hl(6, 30, 7, WD[2]);
  // the door, the window, and a lantern on its bracket between them
  door(p, 7, 18, 5, 9, A);
  win(p, 15, 19, 4, 3, { frame: WD[0], vbar: true, sill: WD[4] });
  p.px(13, 18, M[2]); p.px(13, 19, PAL.warm[3]); p.px(13, 20, M[1]);
  p.em.push([13, 19, 1, 1, PAL.warm[4]]);
  // roof: back slope, ridge, shingled front slope, eave, wooden barge boards
  p.rect(1, 1, 24, 4, R[3]); p.hl(1, 1, 24, R[4]); p.hl(1, 3, 24, R[2]);
  p.hl(1, 5, 24, R[5]);
  slab(p, 1, 6, 24, 7, R, 3);
  p.hl(1, 6, 24, R[3]); p.hl(1, 12, 24, R[1]); p.hl(1, 13, 24, R[0]);
  p.vl(1, 2, 12, WD[4]); p.vl(24, 2, 12, WD[2]);
  p.clr(1, 1); p.clr(24, 1);
  // the stovepipe, and the shade it throws on the roof
  p.rect(20, 6, 2, 3, R[1]);
  p.rect(17, 3, 3, 6, M[3]); p.vl(17, 3, 6, M[4]); p.vl(19, 3, 6, M[1]);
  p.rect(16, 1, 5, 2, M[3]); p.hl(16, 1, 5, M[4]); p.px(20, 2, M[1]); p.rect(17, 1, 3, 1, '#231d33');
  // the pile: rows of big logs, each one nested between two below it
  const rows = [[26, 33, 40], [29, 36], [33]];
  rows.forEach((xs, r) => { for (const x of xs) log(p, x, 38 - r * 6, 5, 5 + r, true); });
  // the sawhorse: a log across two splayed legs, a cut started in it
  p.line(3, 38, 1, 42, WD[3]); p.line(4, 38, 2, 42, WD[1]);
  p.line(11, 38, 13, 42, WD[2]); p.line(12, 38, 14, 42, WD[1]);
  p.rect(1, 34, 14, 4, WD[3]); p.hl(1, 34, 14, WD[4]); p.hl(1, 36, 14, WD[2]); p.hl(1, 37, 14, WD[1]);
  for (let x = 2; x < 14; x++) if (hash2(x, 35, 41) < 0.25) p.px(x, 35, WD[2]);
  p.px(9, 34, WD[5]); p.px(9, 35, WD[5]); p.px(9, 36, WD[4]);
  // the chopping stump with an axe in it
  p.map([
    ' oOOOo ',
    'oOOhOOd',
    ' dOOOd ',
    'tTTTTTd',
    'tTTTTdd',
    'dd d dd',
  ], { o: WD[4], O: WD[5], h: WD[3], t: WD[4], T: WD[3], d: WD[1] }, 16, 38);
  p.line(20, 38, 23, 33, WD[4]); p.line(21, 38, 24, 33, WD[2]);
  p.rect(18, 38, 3, 2, M[3]); p.hl(18, 38, 3, M[4]); p.px(18, 38, M[5]); p.px(20, 39, M[1]);
  p.outline();
  return bspr(p, 3, 2, 0, { smoke: [18, 0], shp: partShadow(3, 2, [[2, 0, 22, 15], [26, 14, 21, 17]], 5) });
}

// ── sawmill ───────────────────────────────────────────────────────────────────────────
// Feature: a big round saw blade spinning in the open door of a barn, and a stack of fresh planks outside. 3×2,
// 48×50, 18 rows above the footprint (low class). Roof slate, walls whitewashed boards (plaster), accent red (the
// sign over the door). Night: the side windows and the round gable window; a lantern inside the door is always on.
// Moves: the blade, a separate sprite of three frames on the `hub` point. Details: the plank stack, logs waiting by
// the door, a log going into the blade and a plank coming out of it.
/** Where the blade's sprite hangs: the middle of its lower edge sits on the saw bench. */
export const SAW_HUB: [number, number] = [21, 32];

export function sawmill(): Sprite {
  const p = new Pix(48, 50), R = PAL.slate, P = PAL.plaster, A = PAL.red, M = PAL.metal;
  const rise = (x: number): number => Math.floor((x <= 23 ? 23 - x : x - 24) / 2);
  // board-and-batten walls under the gable, whitewashed, in the eave's shade at the top
  for (let x = 3; x <= 44; x++) {
    const top = rise(x) + 10, k = (x - 3) % 4;
    p.vl(x, top, 42 - top, k === 0 ? P[3] : k === 3 ? P[1] : P[2]);
    p.px(x, top, P[0]); p.px(x, top + 1, P[1]);
  }
  p.vl(3, 20, 22, P[4]); p.rect(43, 20, 2, 22, P[1]);
  stoneBase(p, 3, 42, 42);
  // the open door: the dark inside and its back wall's boards
  p.rect(11, 22, 26, 20, DEEP[1]);
  for (let x = 14; x < 36; x += 4) p.vl(x, 25, 17, DEEP[0]);
  p.rect(11, 22, 26, 3, DEEP[0]);
  p.px(33, 22, M[1]); p.px(33, 23, PAL.warm[3]); p.px(33, 24, M[0]);
  p.em.push([33, 23, 1, 1, PAL.warm[4]]);
  // the saw bench across the door: a log going in on the left, a plank coming out on the right
  p.rect(12, 33, 24, 2, WD[4]); p.hl(12, 33, 24, WD[5]);
  p.rect(12, 35, 24, 2, WD[2]); p.hl(12, 36, 24, WD[1]);
  for (const x of [13, 33]) { p.vl(x, 37, 5, WD[2]); p.vl(x + 1, 37, 5, WD[1]); }
  p.rect(11, 29, 3, 4, WD[3]); p.hl(11, 29, 3, WD[4]); p.hl(11, 32, 3, WD[1]);
  p.rect(30, 31, 6, 2, WD[5]); p.hl(30, 32, 6, WD[4]);
  // the frame of the door: a beam with the red sign of the mill, a post each side
  p.rect(10, 20, 28, 2, WD[2]); p.hl(10, 20, 28, WD[4]); p.hl(10, 21, 28, WD[1]);
  post(p, 9, 22, 20); post(p, 37, 22, 20);
  p.rect(17, 15, 14, 4, A[2]); p.hl(17, 15, 14, A[3]); p.vl(30, 15, 4, A[1]); p.hl(17, 18, 14, A[1]);
  for (let x = 19; x < 29; x++) if (x % 4 !== 2) p.px(x, 16, P[4]);
  for (let x = 19; x < 29; x++) if (x % 3 !== 0) p.px(x, 17, A[4]);
  // windows: one each side of the door, a round one in the gable
  win(p, 5, 27, 3, 4, { frame: WD[1], sill: P[4] });
  win(p, 40, 27, 3, 4, { frame: WD[1], sill: P[4] });
  p.rect(22, 10, 4, 4, WD[1]); p.rect(23, 11, 2, 2, GL[3]); p.px(23, 11, GL[5]); p.em.push([23, 11, 2, 2]);
  gableRoof(p, 1, 46, 1, 8, R, { fascia: [P[2], P[4]] });
  // logs waiting by the door
  log(p, 1, 44, 4, 3); log(p, 6, 44, 4, 4); log(p, 3, 40, 4, 5);
  // the plank stack: the top boards seen from above, then the layers' edges on their spacers
  p.rect(32, 37, 15, 3, WD[5]); p.hl(32, 38, 15, WD[4]); p.hl(32, 37, 15, PAL.sand[3]);
  for (let k = 0; k < 4; k++) {
    const y = 40 + k * 2;
    p.hl(32, y, 15, k & 1 ? WD[4] : WD[5]); p.hl(32, y + 1, 15, WD[1]);
    for (const x of [33, 39, 45]) p.px(x, y + 1, WD[3]);
  }
  p.vl(46, 37, 11, WD[2]);
  p.outline();
  const shadow = partShadow(3, 2, [[3, 0, 42, 26], [32, 19, 15, 11], [1, 22, 10, 8]], 7);
  return bspr(p, 3, 2, 0, { hub: SAW_HUB, shp: shadow });
}

/** Frames of the saw blade. Its axle is under the bench, so only the top of it shows above. */
export const SAW_FRAMES = 3;

/** One frame of the saw blade: the teeth and the slots of the disc turn a third of their spacing from frame to frame. */
export function sawBlade(frame: number): Sprite {
  const p = new Pix(19, 10), M = PAL.metal, cx = 9, cy = 9, r = 7.4;
  const turn = (-frame * Math.PI) / 9;
  for (let y = 1; y < 10; y++) for (let x = 1; x < 18; x++) {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    if (d > r + 0.4) continue;
    p.px(x, y, d > r - 1 ? M[3] : dx + dy < -8 ? M[5] : M[4]);
  }
  for (let k = 0; k < 6; k++) {
    const a = turn + (k * Math.PI) / 3;
    for (let t = 3; t <= 5.5; t += 0.5) {
      const x = Math.round(cx + Math.cos(a) * t), y = Math.round(cy + Math.sin(a) * t);
      if (y < 9) p.px(x, y, M[2]);
    }
  }
  for (let k = 0; k < 24; k++) {
    const a = turn + (k * Math.PI) / 12;
    const x = Math.round(cx + Math.cos(a) * (r + 1)), y = Math.round(cy + Math.sin(a) * (r + 1));
    if (y >= 1 && y < 10 && x >= 1 && x < 18) p.px(x, y, y < 4 ? M[5] : M[4]);
  }
  p.rect(8, 8, 3, 2, M[2]); p.px(8, 8, M[3]); p.px(10, 9, M[1]);
  p.outline(0.3, '#2a2c48');
  return spr(p);
}

// ── build-bar minis (24×24, art bible section 14) ─────────────────────────────────────────
// Drawn again, simpler, with the same pieces: the camp's red roof behind its log pile; the mill's gable over the
// blade in its door.

function lumberCampMini(): Pix {
  const p = new Pix(24, 24), R = PAL.red;
  // the cabin: log wall, door, red roof, stovepipe
  for (let y = 10; y < 19; y++) p.hl(2, y, 11, y < 11 ? WD[1] : (y - 11) % 3 === 0 ? WD[3] : (y - 11) % 3 === 1 ? WD[2] : WD[1]);
  door(p, 4, 13, 3, 6, PAL.teal);
  p.rect(1, 2, 13, 4, R[3]); p.hl(1, 2, 13, R[4]); p.hl(1, 5, 13, R[5]); slab(p, 1, 6, 13, 3, R, 2); p.hl(1, 9, 13, R[0]);
  p.clr(1, 2); p.clr(13, 2);
  p.rect(9, 0, 2, 5, PAL.metal[3]); p.px(9, 0, PAL.metal[4]); p.px(10, 1, PAL.metal[1]);
  // the pile: two big logs and one in the fork between them
  log(p, 9, 16, 3, 3, true); log(p, 16, 16, 3, 4, true); log(p, 13, 10, 3, 5, true);
  p.outline();
  return p;
}

function sawmillMini(): Pix {
  const p = new Pix(24, 24), R = PAL.slate, P = PAL.plaster, M = PAL.metal;
  const rise = (x: number): number => Math.floor((x <= 11 ? 11 - x : x - 12) / 2);
  for (let x = 2; x <= 21; x++) { const top = rise(x) + 6; p.vl(x, top, 21 - top, (x - 2) % 3 === 0 ? P[3] : P[2]); p.px(x, top, P[1]); }
  p.rect(20, 12, 2, 9, P[1]);
  p.rect(5, 12, 14, 9, DEEP[1]); p.hl(5, 12, 14, DEEP[0]);
  // the blade's top over the bench
  p.ell(11.5, 19, 5.6, 5.6, M[3]); p.ell(11.5, 19, 4.4, 4.4, M[4]); p.hl(9, 15, 2, M[5]); p.px(8, 16, M[5]);
  for (const [x, y] of [[6, 15], [9, 13], [14, 13], [17, 15], [5, 18], [18, 18]]) p.px(x, y, M[5]);
  p.px(11, 16, M[2]); p.px(12, 16, M[2]); p.px(9, 17, M[2]); p.px(14, 17, M[2]); p.rect(11, 18, 2, 1, M[1]);
  p.rect(5, 19, 14, 2, WD[4]); p.hl(5, 19, 14, WD[5]);
  p.rect(4, 11, 16, 1, WD[2]);
  gableRoof(p, 1, 22, 1, 4, R, { fascia: [P[2], P[4]] });
  stoneBase(p, 2, 21, 20);
  p.outline();
  return p;
}

/** The miniatures of this file's buildings, by name (`mini.<name>`). */
export function chainMinis(): [string, Pix][] {
  return [
    ['lumber-camp', lumberCampMini()],
    ['sawmill', sawmillMini()],
  ];
}

