// Boats on the water (milestone M5): rowing boats, sailing boats, fishing boats and the cargo ship, each for both
// directions, with the foam they leave behind. New art, drawn with the art bible's recipe for small sprites
// (section 11). Seen from the side; the light stays at the top-left whichever way a boat goes.
import { mixHex } from '../../core/color';
import { PAL, type Ramp, WD } from '../palette';
import { Pix } from '../pix';
import { ellShadow, type Sprite, spr } from '../sprite';

/** Bitmap rows drawn for a boat going right, turned round for one going left. */
const turn = (rows: readonly string[], face: number): string[] =>
  face > 0 ? rows.slice() : rows.map((r) => [...r].reverse().join(''));

/** Mirror an x position drawn for a boat going right, in a sprite `w` wide. */
const fx = (x: number, w: number, face: number): number => (face > 0 ? x : w - 1 - x);

// ── rowing boat ───────────────────────────────────────────────────────────────────────
// Feature: a little wooden boat with a citizen at the oars. 19×14, anchored at the middle of its waterline.
// Hull: wood, the far rim and the dark inside of the boat above the near rim. Rower: a citizen's head and
// shoulders. Two frames: the oar dips behind, then ahead. Details: the pointed bow, the oar blade in the water.
export function rowingBoat(face: 1 | -1, frame: number, skin: string, hair: string, shirt: string): Sprite {
  const w = 19, h = 14, p = new Pix(w, h);
  const pal = {
    H: hair, S: skin, e: '#2a2238', s: mixHex(skin, '#5a2836', 0.25), B: shirt, a: mixHex(shirt, '#1c1830', 0.28),
    R: WD[3], d: WD[1], L: WD[4], D: WD[2], b: WD[1],
  };
  p.map(turn([
    '       HHHHH     ',
    '       HSSSH     ',
    '       SeSeS     ',
    '       sSSSs     ',
    '       aBBBa     ',
    '  RRRRRaBBBaRRRR ',
    ' RdddddaBBBadddRR',
    'LLLLLLLLLLLLLLLLL',
    ' DDDDDDDDDDDDDDD ',
    '   bbbbbbbbbbbb  ',
  ], face), pal, 1, 1);
  // The near oar, through its rowlock on the rim: the blade behind the boat, then ahead of it.
  const back = frame % 2 === 0;
  const pts: [number, number][] = back
    ? [[12, 6], [11, 7], [10, 8], [9, 9], [8, 10], [7, 11], [6, 11]]
    : [[6, 6], [7, 7], [8, 8], [9, 9], [10, 10], [11, 11], [12, 11]];
  pts.forEach(([x, y], i) => {
    p.px(fx(x, w, face), y, (i >= pts.length - 2 ? WD[4] : WD[5]) as string);
  });
  p.outline(0.3);
  return ellShadow(spr(p, { ax: 9, ay: 10, sh: [9, 10, 8, 1.5] }));
}

// ── sailing boat ──────────────────────────────────────────────────────────────────────
// Feature: a white hull under a tall white sail with a coloured band. 20×20, anchored at the middle of its
// waterline. Sails: white, lit at the top-left, shaded by the mast; a jib in front. Hull: white with a stripe in the
// look's colour, a wooden deck. Details: the pennant on the mast, the boom, the band on the sail.
export function sailBoat(face: 1 | -1, look: Ramp): Sprite {
  const w = 20, h = 20, p = new Pix(w, h), W = PAL.white;
  const pal = { F: look[3], m: WD[1], k: WD[2], d: WD[3], L: W[4], H: W[3], C: look[3], h: W[1] };
  p.map(turn([
    '         F        ',
    '         mFF      ',
    '         m        ',
    '         m        ',
    '         m        ',
    '         m        ',
    '         m        ',
    '         m        ',
    '         m        ',
    '         m        ',
    '         m        ',
    '   kkkkkkm        ',
    '  dddddddmddddd   ',
    ' LLLLLLLLLLLLLLLLL',
    '  HCCCCCCCCCCCCCH ',
    '   hhhhhhhhhhhhh  ',
  ], face), pal, 1, 1);
  // The sails as rows [y, x0, x1] drawn for a boat going right: the mainsail behind the mast, the jib before it.
  // Their tones are given on screen, so the left edge is lit and the right edge shaded whichever way it goes.
  const main = [[3, 9, 9], [4, 8, 9], [5, 8, 9], [6, 7, 9], [7, 7, 9], [8, 6, 9], [9, 6, 9], [10, 5, 9], [11, 5, 9]];
  const jib = [[4, 11, 11], [5, 11, 11], [6, 11, 12], [7, 11, 12], [8, 11, 13], [9, 11, 13], [10, 11, 14], [11, 11, 15], [12, 11, 16]];
  const sail = (rows: number[][], band: boolean): void =>
    rows.forEach(([y, a, b], j) => {
      const l = Math.min(fx(a as number, w, face), fx(b as number, w, face)), r = Math.max(fx(a as number, w, face), fx(b as number, w, face));
      for (let x = l; x <= r; x++) {
        const shade = x === r && r > l;
        if (band && j === rows.length - 1) p.px(x, y as number, look[shade ? 2 : 3] as string);
        else p.px(x, y as number, W[x === l || j < 2 ? 4 : shade ? 2 : 3] as string);
      }
    });
  sail(main, true);
  sail(jib, false);
  p.outline(0.3);
  return ellShadow(spr(p, { ax: 10, ay: 16, sh: [10, 16, 8, 1.5] }));
}

/** A flat plane on screen: lit top and left, shaded right. Given as drawn for a boat going right. */
function plane(p: Pix, face: number, x: number, y: number, w: number, h: number, R: Ramp, base = 3): void {
  const l = Math.min(fx(x, p.w, face), fx(x + w - 1, p.w, face));
  p.rect(l, y, w, h, R[base] as string);
  p.vl(l, y, h, R[base + 1] as string);
  p.vl(l + w - 1, y, h, R[base - 1] as string);
  p.hl(l, y, w - 1, R[base + 1] as string);
}

/** A hull seen from the side: a light rim, the side in the hull's ramp, a darker keel line; the bow rakes forward. */
function hull(p: Pix, face: number, x: number, y: number, len: number, R: Ramp, rim: string): void {
  const rows: [number, number, string][] = [
    [x, x + len - 1, rim],
    [x + 1, x + len - 2, R[3] as string],
    [x + 1, x + len - 3, R[2] as string],
    [x + 2, x + len - 5, R[1] as string],
  ];
  rows.forEach(([a, b, c], j) => {
    const l = Math.min(fx(a, p.w, face), fx(b, p.w, face));
    p.hl(l, y + j, Math.abs(b - a) + 1, c);
  });
}

// ── fishing boat ──────────────────────────────────────────────────────────────────────
// Feature: a stubby painted boat with a white wheelhouse at the stern and a net hung from a mast. 24×18,
// anchored at the middle of its waterline. Hull: the look's ramp under a white rim; wheelhouse: white with a
// slate roof and one window, lit at night. Details: the net with its floats, a red-and-white buoy, the mast light.
export function fishingBoat(face: 1 | -1, look: Ramp): Sprite {
  const w = 24, h = 18, p = new Pix(w, h), W = PAL.white, S = PAL.slate, Q = PAL.stone;
  // Deck, wheelhouse and roof.
  const deck = Math.min(fx(3, w, face), fx(20, w, face));
  p.hl(deck, 12, 18, WD[3] as string);
  plane(p, face, 3, 7, 6, 5, W, 3);
  plane(p, face, 2, 6, 8, 1, S, 3);
  const wx = Math.min(fx(5, w, face), fx(6, w, face));
  p.px(wx, 8, PAL.glass[3] as string); p.px(wx + 1, 8, PAL.glass[2] as string);
  p.px(wx, 9, PAL.glass[2] as string); p.px(wx + 1, 9, PAL.glass[1] as string);
  p.em.push([wx, 8, 2, 2, 1]);
  // The mast with its light, the boom, and the net hanging from it with yellow floats.
  p.vl(fx(15, w, face), 2, 10, WD[1] as string);
  p.px(fx(15, w, face), 1, PAL.warm[3] as string);
  p.em.push([fx(15, w, face), 1, 1, 1, PAL.warm[4] as string]);
  for (let i = 12; i <= 18; i++) p.px(fx(i, w, face), 3, WD[2] as string);
  for (let y = 4; y <= 9; y++)
    for (let i = 16; i <= 18; i++) p.px(fx(i, w, face), y, Q[(i + y) % 2 === 0 ? 4 : 3] as string);
  p.px(fx(17, w, face), 10, PAL.mustard[4] as string); p.px(fx(18, w, face), 9, PAL.mustard[4] as string);
  // The buoy on the deck by the wheelhouse.
  p.px(fx(11, w, face), 10, PAL.red[3] as string); p.px(fx(11, w, face), 11, W[4] as string);
  hull(p, face, 1, 13, 22, look, W[4] as string);
  p.outline(0.3);
  return ellShadow(spr(p, { ax: 12, ay: 16, sh: [12, 16, 10, 1.5] }));
}

// ── cargo ship ────────────────────────────────────────────────────────────────────────
// Feature: a long dark hull stacked with coloured containers, the bridge at the stern. 64×22, anchored at the
// middle of its waterline. Hull: slate with a white deck line and a red band at the waterline; containers: in
// the roof ramps; bridge: white with two rows of windows, lit at night. Details: the funnel with its black top,
// the raised bow with a mast light, a gap in the stacks.
export function cargoShip(face: 1 | -1): Sprite {
  const w = 64, h = 22, p = new Pix(w, h), W = PAL.white, S = PAL.slate, R = PAL.red;
  // Containers in two tiers, a few missing.
  const ramps = [PAL.red, PAL.blue, PAL.mustard, PAL.teal, PAL.white, PAL.slate, PAL.red, PAL.teal];
  for (let tier = 0; tier < 2; tier++)
    for (let i = 0; i < 8; i++) {
      if (tier === 1 && (i === 2 || i === 6 || i === 7)) continue;
      const R2 = ramps[(i * 3 + tier * 5) % ramps.length] as Ramp;
      plane(p, face, 16 + i * 5, 12 - tier * 3, 5, 3, R2, 2);
    }
  // The bridge at the stern, its funnel and its windows.
  plane(p, face, 4, 6, 10, 9, W, 3);
  plane(p, face, 3, 5, 12, 1, S, 3);
  for (const y of [8, 11])
    for (let i = 0; i < 4; i++) {
      const x = Math.min(fx(5 + i * 2, w, face), fx(6 + i * 2, w, face));
      p.px(x, y, PAL.glass[3] as string);
      p.em.push([x, y, 1, 1]);
    }
  plane(p, face, 6, 1, 4, 4, R, 3);
  const fl = Math.min(fx(6, w, face), fx(9, w, face));
  p.hl(fl, 1, 4, PAL.inkSoft);
  // The raised bow with its mast and light.
  plane(p, face, 54, 13, 7, 2, W, 2);
  p.vl(fx(57, w, face), 8, 5, S[1] as string);
  p.px(fx(57, w, face), 7, PAL.warm[4] as string);
  p.em.push([fx(57, w, face), 7, 1, 1, '#fff3c4']);
  // The hull: a white deck line, a dark side, the red band at the waterline.
  const rows: [number, number, string][] = [
    [1, 62, W[3] as string],
    [1, 61, S[2] as string],
    [1, 60, S[2] as string],
    [2, 59, S[1] as string],
    [3, 57, R[2] as string],
  ];
  rows.forEach(([a, b, c], j) => {
    p.hl(Math.min(fx(a, w, face), fx(b, w, face)), 15 + j, b - a + 1, c);
  });
  p.vl(Math.min(fx(1, w, face), fx(62, w, face)) === 1 ? 1 : w - 2, 16, 2, S[3] as string);
  p.outline(0.3);
  return ellShadow(spr(p, { ax: 32, ay: 19, sh: [32, 19, 29, 1.6] }));
}

// ── foam ──────────────────────────────────────────────────────────────────────────────
// What a boat leaves on the water: a splash at the bow and two lines of foam that open out behind the stern,
// broken into dashes that run backwards over three frames. No outline: it is water, not a thing.
export const WAKE_FRAMES = 3;

/** Foam for a boat `len` pixels long at the waterline, anchored at the middle of its waterline. */
export function wake(len: number, face: 1 | -1, frame: number): Sprite {
  const trail = Math.round(len * 0.9), w = len + trail + 4, h = 9, p = new Pix(w, h), Q = PAL.water;
  const stern = face > 0 ? trail + 1 : w - trail - 2;
  const bow = face > 0 ? stern + len : stern - len;
  const mid = 4;
  // The splash at the bow, the bright foam along the hull.
  p.px(bow + face, mid, Q[5] as string); p.px(bow, mid + 1, Q[5] as string); p.px(bow - face, mid + 1, Q[4] as string);
  // Two arms behind the stern, one up and one down, broken into dashes that move back as the frames go.
  for (let i = 0; i < trail; i++) {
    const x = stern - face * i;
    const spread = Math.floor(i / 3);
    if ((i + frame) % 3 === 2) continue;
    const c = (i < trail * 0.45 ? Q[5] : Q[4]) as string;
    p.px(x, mid + 1 + spread, c);
    if (spread > 0) p.px(x, mid - spread, c);
  }
  return spr(p, { ax: Math.round((stern + bow) / 2), ay: mid });
}

// ── the set ───────────────────────────────────────────────────────────────────────────

/** The colours of a citizen at the oars. */
export interface Rower {
  skin: string;
  hair: string;
  shirt: string;
}

/** Sail bands and hull stripes of the sailing boats. */
const SAILS: readonly (readonly [string, Ramp])[] = [
  ['red', PAL.red],
  ['blue', PAL.blue],
  ['mustard', PAL.mustard],
  ['teal', PAL.teal],
];
/** Hull colours of the fishing boats. */
const FISHERS: readonly (readonly [string, Ramp])[] = [
  ['red', PAL.red],
  ['teal', PAL.teal],
];
/** Foam for the small boats, the middling ones and the ship: their length at the waterline. */
export const WAKES: readonly (readonly [string, number])[] = [
  ['s', 13],
  ['m', 19],
  ['l', 58],
];
const DIRS = [
  ['r', 1],
  ['l', -1],
] as const;

/** Every boat and its foam with its id, frames of one animation one after the other. */
export function boatSprites(rowers: readonly Rower[]): [string, Sprite][] {
  const out: [string, Sprite][] = [];
  rowers.forEach((r, i) => {
    for (const [d, f] of DIRS)
      for (let k = 0; k < 2; k++) out.push([`vehicle.boat.rowing.v${i}.${d}.f${k}`, rowingBoat(f, k, r.skin, r.hair, r.shirt)]);
  });
  for (const [name, ramp] of SAILS) for (const [d, f] of DIRS) out.push([`vehicle.boat.sail.${name}.${d}`, sailBoat(f, ramp)]);
  for (const [name, ramp] of FISHERS) for (const [d, f] of DIRS) out.push([`vehicle.boat.fishing.${name}.${d}`, fishingBoat(f, ramp)]);
  for (const [d, f] of DIRS) out.push([`vehicle.ship.cargo.${d}`, cargoShip(f)]);
  for (const [size, len] of WAKES)
    for (const [d, f] of DIRS) for (let k = 0; k < WAKE_FRAMES; k++) out.push([`fx.wake.${size}.${d}.f${k}`, wake(len, f, k)]);
  return out;
}
