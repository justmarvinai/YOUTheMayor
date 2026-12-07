// The second chain and the trade of milestone M6 (docs/CONTENT.md section 3): the Quarry, the Fishing Hut, the
// Windmill with its sails, the Brickworks, the Warehouse and the Trading Post. New art, drawn with the art bible's
// recipe (section 7) and its helpers; not part of the prototype.
import { hash2 } from '../../core/rng';
import { awning, brickWall, door, gableRoof, plasterWall, produce, slab, stoneBase, win } from '../helpers';
import { GL, PAL, type Ramp, ST, WD } from '../palette';
import { Pix } from '../pix';
import { bspr, type Sprite, spr } from '../sprite';
import { barrel, crate, partShadow, post, sack } from './props';

/** Tiny deep openings: a chimney's mouth, the gap of a door (art bible section 4, special colours). */
const HOLE = '#231d33';

/** A dressed block of stone, `w` wide and `h` tall: its top two rows lit, the front with a lit left edge, the right in shade. */
function stoneBlock(p: Pix, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, 2, ST[5]); p.hl(x, y, w, ST[6]);
  p.rect(x, y + 2, w, h - 2, ST[3]); p.vl(x, y + 2, h - 2, ST[4]);
  p.vl(x + w - 1, y + 1, h - 1, ST[2]); p.hl(x + 1, y + h - 1, w - 1, ST[2]);
}

/** A wheelbarrow facing right: the handles and the tray's rim on row y, the wheel below; its load is drawn above. */
function barrow(p: Pix, x: number, y: number): void {
  p.map([
    'hh TTTTTTTTTT ',
    '  hbbbbbbbbbbd',
    '    bbbbbbbbd ',
    '    l     oo  ',
    '    l    oOOo ',
    '          oo  ',
  ], { T: WD[4], b: WD[3], d: WD[1], h: WD[2], o: WD[1], O: WD[4], l: WD[1] }, x, y);
}

// ── quarry ────────────────────────────────────────────────────────────────────────────
// Feature: a pit cut down into the ground in rounded grey terraces, and a wooden jib crane lifting a dressed block
// out of it. 3×3, 48×64, 16 rows above the footprint (low class). Rock: stone; crane, shed and barrow: wood; accent
// red (the shed's roof and the crane's pennant). Night: the shed's window and its lantern. Nothing moves.
// Details: the soil and grass at the cut's top edge, a ladder down to the second terrace, rainwater on the floor,
// blocks stacked ready by the crane, a pickaxe against the shed, a barrow heaped with rubble.

/** A terrace of a pit in plan: a rounded rectangle with half-sizes rx and ry, its ledge at a depth below the ground. */
interface Terrace { rx: number; ry: number; depth: number }

/**
 * A pit of nested terraces in the 3/4 view. For each pixel the ray from the viewer drops one row of depth for every
 * row it travels north, and the first surface it meets is painted: so the far wall of every terrace faces us as a
 * band, and the near walls hide behind the rim as they would in a real hole. `paint` gets the terrace whose ledge was
 * hit (-1 for the ground) and either `wall` with the rows below the wall's top edge, or the ledge with `edge`: 1 at a
 * lip (a deeper terrace beside it), 2 at the foot of a wall to its west (in its shadow), 3 at the foot of one to its
 * east (lit), else 0.
 */
function terracedPit(cx: number, cy: number, ts: readonly Terrace[], paint: (x: number, y: number, k: number, wall: boolean, down: number, edge: number) => void): void {
  const level = (x: number, y: number): number => {
    let k = -1;
    for (const t of ts) {
      if (((x - cx) / t.rx) ** 4 + ((y - cy) / t.ry) ** 4 < 1) k++; else break;
    }
    return k;
  };
  const outer = ts[0] as Terrace, deepest = (ts[ts.length - 1] as Terrace).depth;
  for (let ys = Math.floor(cy - outer.ry); ys <= Math.ceil(cy + outer.ry); ys++)
    for (let x = Math.floor(cx - outer.rx); x <= Math.ceil(cx + outer.rx); x++)
      for (let d = 0; d <= deepest; d++) {
        const yg = ys - d, k = level(x, yg), h = k < 0 ? 0 : (ts[k] as Terrace).depth;
        if (k < 0 && d === 0) break;
        if (d < h) continue;
        if (d > h) paint(x, ys, k, true, d - h - 1, 0);
        else {
          const lipped = level(x, yg + 1) > k || level(x - 1, yg) > k || level(x + 1, yg) > k;
          paint(x, ys, k, false, 0, lipped ? 1 : level(x - 1, yg) < k ? 2 : level(x + 1, yg) < k ? 3 : 0);
        }
        break;
      }
}

/** The quarry's pit: the opening in the ground, two terraces and the floor, centred at (19, 38). */
const PIT: readonly Terrace[] = [{ rx: 17.5, ry: 13, depth: 6 }, { rx: 12.5, ry: 9.5, depth: 10 }, { rx: 7.5, ry: 6.5, depth: 14 }];

export function quarry(): Sprite {
  const p = new Pix(48, 64), R = PAL.red, S = PAL.soil, L = PAL.leaf, M = PAL.metal, W = PAL.water, Y = PAL.sand;
  // The pit: ledges lit, their lips catching the light, the left side of each in the shadow of its wall; the far
  // walls in shadow and darker the deeper they go, soil at the top of the cut, cracks down the rock.
  const ledge = [ST[3], ST[2], ST[2]], lip = [ST[4], ST[3], ST[3]], shade = [ST[2], ST[1], ST[1]];
  const face = [ST[2], ST[1], ST[1]], crack = [ST[1], ST[0], ST[0]];
  terracedPit(19, 38, PIT, (x, y, k, wall, down, edge) => {
    if (wall) {
      const w = k + 1;
      if (w === 0 && down < 2) p.px(x, y, down === 0 ? S[1] : hash2(x, y, 62) < 0.25 ? S[3] : S[2]);
      else p.px(x, y, hash2(x, w, 61) < 0.18 && down > 0 ? (crack[w] as string) : (face[w] as string));
    } else p.px(x, y, (edge === 1 || edge === 3 ? lip[k] : edge === 2 ? shade[k] : ledge[k]) as string);
  });
  // grass hanging over the cut, rainwater on the floor, a block cut free there, a ladder down the second wall
  for (const x of [7, 25]) { p.px(x, 25, L[3]); p.px(x + 1, 25, L[4]); p.px(x + 1, 26, L[2]); }
  p.ell(16.5, 49, 3, 1.2, W[1]); p.hl(15, 49, 3, W[2]); p.px(14, 48, W[4]);
  stoneBlock(p, 21, 45, 5, 4);
  p.vl(28, 34, 7, WD[3]); p.vl(30, 34, 7, WD[1]);
  for (const y of [35, 37, 39]) p.px(29, y, WD[4]);
  // the near rim, where the ground's edge catches the light
  for (let x = 4; x <= 34; x++) if (p.has(x, 51)) p.px(x, 52, x < 8 || x > 30 ? ST[3] : ST[4]);
  // the tool shed behind the pit: plank wall under a red roof, door and window, a lantern, a pickaxe against it
  for (let x = 2; x <= 14; x++) p.vl(x, 15, 9, (x - 2) % 3 === 0 ? WD[3] : (x - 2) % 3 === 2 ? WD[1] : WD[2]);
  p.hl(2, 15, 13, WD[0]); p.hl(2, 16, 13, WD[1]);
  door(p, 4, 18, 4, 6, PAL.teal);
  win(p, 10, 18, 3, 3, { frame: WD[0], sill: WD[4] });
  p.px(9, 18, M[1]); p.px(9, 19, PAL.warm[3]); p.em.push([9, 19, 1, 1, PAL.warm[4]]);
  p.rect(1, 6, 15, 3, R[3]); p.hl(1, 6, 15, R[4]); p.hl(1, 9, 15, R[5]);
  slab(p, 1, 10, 15, 4, R, 6); p.hl(1, 10, 15, R[3]); p.hl(1, 14, 15, R[0]);
  p.vl(1, 7, 8, WD[4]); p.vl(15, 7, 8, WD[2]); p.clr(1, 6); p.clr(15, 6);
  p.vl(16, 18, 6, WD[4]); p.hl(15, 17, 4, M[3]); p.px(18, 18, M[2]); p.px(15, 17, M[5]);
  // the crane: a post on a stone foot, the jib on two braces with a counterweight, the rope, the hook and the block
  post(p, 40, 4, 39);
  p.rect(35, 43, 11, 2, WD[3]); p.hl(35, 43, 11, WD[4]); p.hl(35, 44, 11, WD[1]); p.px(45, 43, WD[2]);
  p.rect(39, 45, 4, 2, WD[2]); p.hl(39, 45, 4, WD[3]); p.hl(39, 46, 4, WD[1]);
  p.rect(18, 6, 29, 2, WD[3]); p.hl(18, 6, 29, WD[4]); p.hl(18, 7, 29, WD[1]); p.px(46, 7, WD[0]);
  for (let i = 0; i < 7; i++) { p.px(39 - i, 15 - i, WD[3]); p.px(39 - i, 16 - i, WD[1]); }
  for (let i = 0; i < 4; i++) { p.px(42 + i, 15 - i, WD[2]); p.px(42 + i, 16 - i, WD[1]); }
  p.rect(43, 8, 4, 4, ST[3]); p.hl(43, 8, 4, ST[4]); p.vl(46, 8, 4, ST[2]); p.hl(43, 11, 4, ST[2]);
  p.vl(40, 1, 3, M[3]); p.vl(41, 1, 3, M[1]); p.rect(42, 1, 4, 2, R[3]); p.hl(42, 1, 4, R[4]); p.px(45, 2, R[2]);
  p.rect(19, 8, 3, 2, M[2]); p.px(19, 8, M[4]);
  p.vl(20, 10, 16, Y[1]);
  p.px(20, 26, M[3]); p.px(19, 27, M[2]); p.px(21, 27, M[2]);
  stoneBlock(p, 17, 28, 7, 5);
  // the winch beside the post's foot, with its crank
  p.rect(42, 38, 5, 4, WD[3]); p.hl(42, 38, 5, WD[4]); p.vl(46, 38, 4, WD[1]); p.hl(42, 40, 5, Y[1]);
  p.vl(45, 35, 3, M[3]); p.px(46, 35, M[4]);
  // blocks stacked by the crane, ready to go
  stoneBlock(p, 36, 56, 6, 6); stoneBlock(p, 42, 56, 5, 6); stoneBlock(p, 39, 50, 6, 6);
  // the barrow at the front, heaped with rubble: handles, tray, wheel and leg
  p.map([
    '     s4s5s',
    '   s453s453s',
  ], { s: ST[2], 3: ST[3], 4: ST[4], 5: ST[5] }, 3, 55);
  barrow(p, 3, 57);
  p.outline();
  const shadow = partShadow(3, 3, [[1, 0, 15, 9], [36, 34, 11, 12], [38, 22, 9, 10]], 6);
  return bspr(p, 3, 3, 0, { shp: shadow });
}

// ── fishing hut ───────────────────────────────────────────────────────────────────────
// Feature: a red board hut with a white-trimmed gable and a porthole, on its own little cove: a jetty runs out over
// the water to a moored rowing boat. 2×2, 32×46, 14 rows above the footprint (low class). Roof slate, walls red
// boards, accent teal (the door, the boat's band); white trim. It stands on any shore, so it brings its own water:
// the cove fills the front of its footprint and the jetty never ends on dry land. Night: the porthole, the window and
// the door's glass; the lantern by the jetty is always on. Moves: smoke from the smokehouse chimney.
// Details: a gull on the mooring post, a life ring on the wall, a net hung to dry with its floats.
export function fishingHut(): Sprite {
  const p = new Pix(32, 46), R = PAL.slate, B = PAL.red, A = PAL.teal, Wt = PAL.white, W = PAL.water, Y = PAL.sand, M = PAL.metal;
  // the cove: sand along the shore and down its sides, foam where the water meets it, shallows, deeper water in front
  p.rect(1, 29, 30, 4, Y[2]); p.hl(1, 32, 30, Y[1]);
  for (let x = 2; x < 30; x++) if (hash2(x, 30, 71) < 0.12) p.px(x, 30, Y[3]); else if (hash2(x, 31, 71) < 0.08) p.px(x, 31, Y[1]);
  for (let y = 33; y <= 44; y++) for (let x = 1; x <= 30; x++) {
    const side = Math.min(x - 1, 30 - x), low = 44 - y;
    if (side + low < 3) continue;
    p.px(x, y, side === 0 && y < 40 ? Y[1] : y === 33 || side === 0 ? W[5] : y === 34 || side === 1 ? W[4] : y < 38 ? W[3] : W[2]);
  }
  for (const [x, y, n] of [[4, 38, 3], [22, 43, 3], [27, 40, 2]] as const) p.hl(x, y, n, W[4]);
  // the drying rack: two posts and a bar; the net hangs over it in front of both posts, in two drooping folds,
  // the cork floats strung along the bar
  post(p, 21, 10, 18); post(p, 28, 10, 18);
  p.hl(19, 10, 12, WD[4]); p.hl(19, 11, 12, WD[2]);
  const hem = [17, 19, 21, 22, 22, 21, 19, 20, 22, 23, 21];
  for (let x = 20; x <= 30; x++) {
    const foot = hem[x - 20] as number, fold = (x - 20) % 5;
    for (let y = 12; y <= foot; y++) {
      const cord = (x + y) % 3 === 0 || (x - y + 30) % 3 === 0;
      p.px(x, y, cord ? (fold === 1 ? A[4] : fold === 4 ? A[2] : A[3]) : fold === 4 ? A[0] : A[1]);
    }
  }
  for (let x = 20; x <= 30; x += 2) p.px(x, 11, x % 4 ? PAL.mustard[4] : B[3]);
  // the hut: red boards under the eave's shade, a stone foot, then the gable roof with its white barge boards
  const rise = (x: number): number => Math.floor((x <= 10 ? 10 - x : x - 11) / 1.4);
  for (let x = 3; x <= 18; x++) {
    const top = rise(x) + 9, k = (x - 3) % 4;
    p.vl(x, top, 27 - top, k === 0 ? B[3] : k === 3 ? B[1] : B[2]);
    p.px(x, top, B[0]); p.px(x, top + 1, B[1]);
  }
  p.vl(3, 15, 12, B[4]); p.rect(17, 14, 2, 13, B[1]);
  stoneBase(p, 3, 27, 16);
  // the porthole in the gable, the door, a little window, the life ring
  p.rect(9, 11, 4, 4, Wt[3]); p.px(9, 11, B[2]); p.px(12, 11, B[2]); p.px(9, 14, B[2]); p.px(12, 14, B[2]);
  p.rect(10, 12, 2, 2, GL[2]); p.px(10, 12, GL[4]); p.px(11, 13, GL[1]); p.em.push([10, 12, 2, 2]);
  door(p, 9, 19, 5, 8, A);
  win(p, 4, 20, 3, 3, { frame: Wt[3], sill: Wt[4] });
  p.map([
    ' rw ',
    'r  w',
    'w  r',
    ' wr ',
  ], { r: B[3], w: Wt[4] }, 15, 19);
  gableRoof(p, 1, 20, 2, 6, R, { pitch: 1.4, fascia: [Wt[2], Wt[4]] });
  // the smokehouse chimney on the left slope, and the shade it throws on the roof
  p.vl(7, 4, 4, R[1]); p.vl(8, 5, 2, R[1]);
  p.rect(4, 3, 3, 5, ST[3]); p.vl(4, 3, 5, ST[4]); p.vl(6, 3, 5, ST[2]); p.px(5, 5, ST[2]);
  p.rect(3, 1, 5, 2, ST[4]); p.hl(3, 1, 5, ST[5]); p.px(7, 2, ST[2]); p.rect(4, 1, 3, 1, HOLE);
  // the deck along the front of the hut, and the jetty out over the water on its posts
  p.rect(2, 29, 18, 2, WD[3]); p.hl(2, 29, 18, WD[4]); p.hl(2, 30, 18, WD[2]);
  for (let y = 31; y <= 39; y++) p.hl(9, y, 6, y % 3 === 0 ? WD[2] : y % 3 === 1 ? WD[4] : WD[3]);
  p.vl(9, 31, 9, WD[4]); p.vl(14, 31, 9, WD[2]);
  p.rect(9, 40, 6, 2, WD[2]); p.hl(9, 41, 6, WD[1]);
  for (const x of [9, 14]) { p.px(x, 42, WD[1]); p.px(x, 43, W[4]); }
  // the lantern on its post at the jetty's corner
  p.vl(8, 33, 9, WD[1]); p.px(8, 32, M[1]); p.px(8, 31, PAL.warm[3]); p.px(8, 30, M[2]);
  p.em.push([8, 31, 1, 1, PAL.warm[4]]);
  // the mooring post at the jetty's end, a gull standing on it
  post(p, 15, 36, 6); p.px(15, 42, W[4]);
  p.map([
    ' hh    ',
    'yeh    ',
    ' hwwgk ',
    '  wwgg ',
    '  l l  ',
  ], { h: Wt[4], y: PAL.mustard[4], e: '#2a2238', w: Wt[3], g: Wt[1], k: M[1], l: PAL.autumn[3] }, 14, 31);
  // the rowing boat moored to the post: the bow raised, the dark inside with two seats, the near rim lit, the teal
  // band, the hull curving up to the stem; its shadow on the water, the rope to the post
  p.map([
    '             dR ',
    ' RRRRRRRRRRRRRR ',
    'RfSffffffSffffR ',
    'RiSiiiiiiSiiiR  ',
    'LLLLLLLLLLLLLL  ',
    'TTTTTTTTTTTTT   ',
    ' DDDDDDDDDDD    ',
    '   sssssssss    ',
  ], { R: WD[3], d: WD[1], f: WD[2], i: WD[1], S: WD[4], L: WD[5], T: A[3], D: WD[2], s: W[1] }, 16, 34);
  p.outline();
  return bspr(p, 2, 2, 0, { smoke: [5, 1], shp: partShadow(2, 2, [[2, 0, 18, 14], [20, 0, 11, 12]], 4) });
}

// ── windmill ──────────────────────────────────────────────────────────────────────────
// Feature: a whitewashed tower mill under a red cap, its four lattice sails turning. 2×2, 32×66, 34 rows above the
// footprint (mid class). Tower: lime; cap and shutters: red; gallery, door and sail frames: wood; sail cloth:
// white. Night: the windows and the door's glass; the lantern by the door is always on. Moves: the sails, an
// attachment on `hub`. Details: the gallery round the tower with its railing and braces, flour sacks by the door, a
// spare millstone leaning on the tower, a gilt knob on the cap.

/** The middle of a frame of the sails: the frames are 31×31, centred on the windmill's hub. */
const SAIL_C = 15;

/**
 * A ring round a cylinder in the 3/4 view: the rows of its front (+1) or back (-1) edge for each column, the edge
 * bending down at the middle as a ring seen from above does.
 */
function ringEdge(cx: number, cy: number, rx: number, ry: number, side: 1 | -1, x: number): number {
  const t = (x - cx) / rx;
  return cy + side * Math.round(ry * Math.sqrt(Math.max(0, 1 - t * t)));
}

/** The shade of a cylinder lit from the top-left at a column, u from -1 (left edge) to 1 (right edge). */
function cylShade(R: Ramp, u: number, lit: number): string {
  return (u < -0.72 ? R[lit - 1] : u < -0.15 ? R[lit] : u < 0.35 ? R[lit - 1] : u < 0.75 ? R[lit - 2] : R[lit - 3]) as string;
}

export function windmill(): Sprite {
  const p = new Pix(32, 66), L = PAL.lime, R = PAL.red, M = PAL.metal, Y = PAL.sand, cx = 15;
  const hw = (y: number): number => Math.round(6 + ((y - 16) * 3.6) / 39);
  // the trodden ground in front of the door
  p.ell(15.5, 60, 8, 3.2, Y[1]); p.ell(15, 59.5, 6, 2.2, Y[2]);
  for (let x = 9; x <= 22; x++) if (hash2(x, 61, 81) < 0.2) p.px(x, 61, Y[0]);
  // the back of the gallery and its railing, seen past the tower's sides
  for (let x = cx - 13; x <= cx + 13; x++) {
    const yb = ringEdge(cx, 31, 13.5, 3, -1, x);
    for (let y = yb; y <= 31; y++) p.px(x, y, WD[2]);
    p.px(x, yb - 3, WD[3]); p.vl(x, yb - 2, 2, (x - cx) % 4 === 0 ? WD[2] : WD[1]);
  }
  // the tower: whitewashed, round, tapering; a few specks of stone through the lime
  for (let y = 16; y <= 55; y++) {
    const h = hw(y);
    for (let x = cx - h; x <= cx + h; x++) {
      const u = (x - cx) / (h + 0.5), r = hash2(x, y, 83);
      p.px(x, y, r < 0.035 && u > -0.72 ? cylShade(L, u + 0.5, 4) : cylShade(L, u, 4));
    }
  }
  // the stone plinth at its foot, its courses bending round the tower
  for (let x = cx - 11; x <= cx + 11; x++) {
    const top = ringEdge(cx, 51, 11.5, 2, 1, x), bot = ringEdge(cx, 54, 11.5, 2, 1, x), u = (x - cx) / 11.5;
    for (let y = top; y <= bot; y++) p.px(x, y, y === top ? ST[5] : (x * 3 + y * 2) % 7 === 0 ? ST[2] : cylShade(ST, u, 4));
  }
  // the cap: a red dome of shingles on a dark curb, a gilt knob on top
  p.rect(cx - 8, 15, 17, 2, WD[1]); p.hl(cx - 8, 15, 17, WD[2]); p.px(cx - 8, 15, WD[3]);
  const capW = [2, 4, 5, 6, 7, 7, 8, 8, 8, 8, 8];
  capW.forEach((h, i) => {
    const y = 4 + i;
    for (let x = cx - h; x <= cx + h; x++) {
      const u = (x - cx) / (h + 0.5);
      p.px(x, y, i < 2 && u < 0.3 ? R[4] : i > 1 && Math.abs(((u * 2.2 + 10) % 1) - 0.5) > 0.38 ? cylShade(R, u + 0.45, 4) : cylShade(R, u, 4));
    }
  });
  p.hl(cx - 8, 14, 17, R[1]); p.px(cx - 8, 14, R[2]);
  p.px(cx, 2, PAL.gold[4]); p.px(cx, 3, PAL.gold[2]); p.px(cx - 1, 3, PAL.gold[3]); p.px(cx + 1, 3, PAL.gold[1]);
  // the windshaft's end, where the sails turn
  p.rect(cx - 2, 11, 5, 4, WD[0]); p.hl(cx - 1, 11, 3, WD[1]);
  // a window high up behind the sails, and one with red shutters under the gallery
  win(p, cx, 21, 2, 3, { frame: L[1], sill: false });
  win(p, cx - 1, 38, 3, 4, { frame: L[1], sill: L[5] });
  for (const x of [cx - 4, cx + 3]) { p.rect(x, 37, 2, 6, R[3]); p.vl(x, 37, 6, R[4]); p.px(x + 1, 39, R[1]); p.px(x + 1, 41, R[1]); }
  // the front of the gallery: its deck in front of the tower, the edge of the boards, the railing and two braces
  for (let x = cx - 13; x <= cx + 13; x++) {
    const yf = ringEdge(cx, 31, 13.5, 3, 1, x), inside = Math.abs(x - cx) <= 7;
    const from = inside ? ringEdge(cx, 31, 7.5, 1.7, 1, x) : ringEdge(cx, 31, 13.5, 3, -1, x);
    for (let y = from; y < yf; y++) p.px(x, y, WD[3]);
    p.px(x, yf, WD[4]); p.px(x, yf + 1, WD[1]);
    p.px(x, yf - 3, WD[4]);
    if ((x - cx) % 4 === 0 || Math.abs(x - cx) === 13) p.vl(x, yf - 2, 2, WD[2]);
  }
  for (let i = 0; i < 4; i++) { p.px(cx - 11 + i, 34 + i, WD[2]); p.px(cx + 11 - i, 34 + i, WD[1]); }
  // the door under a stone arch, two steps down to the path, the lantern beside it
  p.hl(cx - 2, 44, 5, ST[4]); p.px(cx - 3, 45, ST[4]); p.px(cx + 3, 45, ST[3]);
  door(p, cx - 2, 47, 5, 9, WD, { frame: ST[2] });
  p.clr(cx - 3, 46); p.clr(cx + 3, 46); p.px(cx - 3, 46, ST[4]); p.px(cx + 3, 46, ST[3]);
  p.rect(cx - 3, 56, 7, 1, ST[4]); p.px(cx + 3, 56, ST[3]);
  p.rect(cx - 4, 57, 9, 1, ST[3]); p.hl(cx - 4, 57, 9, ST[4]); p.px(cx + 4, 57, ST[2]);
  p.px(cx + 4, 47, M[1]); p.px(cx + 5, 47, M[2]); p.px(cx + 5, 48, PAL.warm[3]); p.px(cx + 5, 49, M[1]);
  p.em.push([cx + 5, 48, 1, 1, PAL.warm[4]]);
  // flour sacks by the door, stamped with an ear of wheat
  sack(p, 3, 57, L); sack(p, 7, 58, L); sack(p, 5, 53, L);
  for (const [x, y] of [[4, 59], [8, 60], [6, 55]] as const) p.px(x, y, PAL.mustard[3]);
  // a spare millstone leaning on the tower: its face, the eye in the middle, the furrows
  p.ell(25, 55, 3.5, 3.5, ST[3]);
  p.px(23, 53, ST[4]); p.px(24, 52, ST[4]); p.px(22, 54, ST[4]); p.px(25, 52, ST[4]);
  p.px(27, 57, ST[2]); p.px(28, 56, ST[2]); p.px(26, 58, ST[2]);
  p.px(24, 55, ST[2]); p.px(26, 54, ST[2]); p.px(25, 57, ST[2]);
  p.px(25, 55, HOLE);
  p.outline();
  return bspr(p, 2, 2, 0, { hub: [cx, 13], shp: partShadow(2, 2, [[4, 6, 23, 16]], 11) });
}

/**
 * One frame of the windmill's sails, `k` of SAIL_FRAMES steps through a quarter turn: they turn anticlockwise and
 * the four arms look alike, so a quarter turn loops. Each arm is a stock with a lattice on its trailing side, cloth
 * spread over it; every pixel is tested against every arm afresh for each angle, so the lines stay one pixel wide.
 */
export function sails(k: number): Sprite {
  const p = new Pix(31, 31), c = SAIL_C, Wt = PAL.white, M = PAL.metal;
  for (let arm = 0; arm < 4; arm++) {
    const a = (k / SAIL_FRAMES + arm) * (Math.PI / 2), cu = Math.cos(a), su = -Math.sin(a);
    // every pixel against this arm: u along it from the hub, v across it toward the trailing side
    for (let y = 0; y < 31; y++) for (let x = 0; x < 31; x++) {
      const u = (x - c) * cu + (y - c) * su, v = -(x - c) * su + (y - c) * cu;
      if (u < -0.5 || u > 13.9) continue;
      let col: string | null = null;
      if (Math.abs(v) < 0.6) col = WD[4];
      else if (u < 3.5) continue;
      else if (v >= 3.6 && v < 4.6) col = WD[2];
      else if (v > 0 && v < 3.6) col = [4, 7.2, 10.4, 13.4].some((b) => Math.abs(u - b) < 0.5) ? WD[3] : Wt[3];
      if (col) p.px(x, y, col);
    }
  }
  // the iron boss on the end of the windshaft
  p.rect(c - 2, c - 2, 5, 5, M[2]); p.hl(c - 1, c - 2, 3, M[4]); p.vl(c - 2, c - 1, 3, M[4]);
  p.hl(c - 1, c + 2, 3, M[1]); p.vl(c + 2, c - 1, 3, M[1]);
  p.clr(c - 2, c - 2); p.clr(c + 2, c - 2); p.clr(c - 2, c + 2); p.clr(c + 2, c + 2);
  p.px(c, c, M[0]); p.px(c - 1, c - 1, M[5]);
  p.outline(0.3, '#2a2c48');
  return spr(p);
}

// ── brickworks ────────────────────────────────────────────────────────────────────────
// Feature: two brick bottle kilns side by side, the taller one smoking, fire glowing in their mouths, and stacks of
// fresh bricks in the yard. 3×2, 48×66, 34 rows above the footprint: the kilns' bodies are low class, their necks
// rise into mid class. Brick: the kilns and the stacks; iron: the bands round the kilns; accent: the fire. Night: the
// kiln mouths glow (always). Moves: smoke from the taller kiln.
// Details: iron bands round the kilns, soot at their tops, a coal heap with a shovel in it, a barrow loaded with
// bricks, a white cat asleep on the warm stack.

/**
 * A bottle kiln of brick: a round body standing on row `base`, its shoulder curving in from row `body` to the neck at
 * row `neck`, the neck rising to its lip at row `top`. Courses of brick bend round it and soot darkens the top of the
 * neck; the mouth is drawn after.
 */
function bottleKiln(p: Pix, cx: number, base: number, body: number, neck: number, top: number, hb: number, hn: number): void {
  const B = PAL.brick;
  for (let y = top + 2; y <= base; y++) {
    const t = Math.min(1, Math.max(0, (y - neck) / (body - neck))), h = hn + (hb - hn) * t * t * (3 - 2 * t);
    for (let x = Math.round(cx - h); x <= Math.round(cx + h); x++) {
      const u = (x - cx) / (h + 0.5), foot = base - 2 + Math.round(2 * Math.sqrt(Math.max(0, 1 - u * u)));
      if (y > foot) continue;
      const row = (y - top) % 3, joint = row === 2 || (x + 2 * (Math.floor((y - top) / 3) % 2)) % 4 === 0;
      const dark = (joint ? 0.45 : 0) + (y < top + 6 && hash2(x, y, 93) < (top + 6 - y) / 5 ? 0.45 : 0);
      p.px(x, y, cylShade(B, u > -0.72 ? Math.min(1, u + dark) : u, 4));
    }
  }
  // the lip round the top, and the dark opening inside it
  for (let x = Math.round(cx - hn - 1); x <= Math.round(cx + hn + 1); x++) {
    const u = (x - cx) / (hn + 1.5);
    p.px(x, top, Math.abs(x - cx) < hn ? HOLE : B[3]); p.px(x, top + 1, cylShade(B, u, 4));
  }
}

/** An iron band round a kiln at row y, bending round it like the courses. */
function kilnBand(p: Pix, cx: number, y: number, h: number): void {
  const M = PAL.metal;
  for (let x = Math.round(cx - h); x <= Math.round(cx + h); x++) {
    const u = (x - cx) / (h + 0.5);
    p.px(x, y + Math.round(1.5 * Math.sqrt(Math.max(0, 1 - u * u))), u < -0.2 ? M[3] : u < 0.5 ? M[2] : M[1]);
  }
}

/** A kiln's arched mouth, fire glowing at the back of it, the ring of the arch in pale brick. Lit always at night. */
function kilnMouth(p: Pix, cx: number, y: number, h: number): void {
  const B = PAL.brick, F = PAL.autumn;
  p.rect(cx - 3, y + 1, 7, h, B[4]); p.hl(cx - 2, y, 5, B[4]);
  p.rect(cx - 2, y + 2, 5, h - 1, HOLE); p.hl(cx - 1, y + 1, 3, HOLE);
  p.hl(cx - 2, y + h - 1, 5, F[3]); p.hl(cx - 1, y + h - 2, 3, F[2]); p.px(cx, y + h - 3, F[1]);
  p.px(cx - 1, y + h - 1, F[4]); p.px(cx + 1, y + h - 2, F[3]);
  p.em.push([cx - 2, y + h - 2, 5, 2, F[4]]);
}

/** A stack of fired bricks on a pallet: the top course seen from above, the front in bond, the right side in shade. */
function brickStack(p: Pix, x: number, y: number, w: number, h: number): void {
  const B = PAL.brick;
  p.rect(x, y, w, 2, B[4]);
  for (let i = 1; i < w; i += 3) p.px(x + i, y + 1, B[3]);
  for (let j = 2; j < h; j++) for (let i = 0; i < w; i++) {
    const joint = j % 2 === 1 ? false : (i + (j % 4 === 0 ? 0 : 2)) % 4 === 0;
    p.px(x + i, y + j, i === w - 1 ? B[1] : joint ? B[2] : j % 2 === 1 ? B[2] : B[3]);
  }
  p.hl(x, y + h, w, WD[3]); p.px(x + 1, y + h + 1, WD[1]); p.px(x + w - 2, y + h + 1, WD[1]); p.px(x + (w >> 1), y + h + 1, WD[1]);
}

export function brickworks(): Sprite {
  const p = new Pix(48, 66), B = PAL.brick, M = PAL.metal, Y = PAL.sand;
  // the yard: trodden clay in front of the kilns
  p.ell(24, 56, 22, 8, Y[1]); p.ell(26, 57, 16, 5.5, Y[2]);
  for (let x = 4; x < 46; x++) if (hash2(x, 57, 91) < 0.1) p.px(x, 55 + (x % 4), Y[0]);
  // the kilns: the tall one on the left smoking, the short one on the right; their bands and mouths
  bottleKiln(p, 33, 47, 38, 27, 13, 8.5, 2.5);
  for (const y of [33, 40]) kilnBand(p, 33, y, y > 36 ? 8.5 : 5.5);
  kilnMouth(p, 33, 40, 7);
  bottleKiln(p, 13, 49, 38, 24, 1, 10.5, 3);
  for (const y of [28, 36, 43]) kilnBand(p, 13, y, y > 37 ? 10.5 : y > 30 ? 8.2 : 3.6);
  kilnMouth(p, 13, 41, 8);
  // the coal heap by the big kiln's mouth, a shovel stuck in it
  p.ell(6.5, 59, 5.5, 3.2, M[0]); p.ell(5.5, 58, 3.5, 2, M[1]);
  for (const [x, y] of [[4, 57], [7, 58], [3, 59], [9, 60]] as const) p.px(x, y, M[3]);
  p.line(10, 53, 8, 58, WD[3]); p.hl(9, 52, 3, WD[2]); p.px(7, 59, M[3]); p.px(8, 59, M[2]);
  // stacks of bricks waiting to go, and a barrow loaded with more
  brickStack(p, 28, 50, 9, 7); brickStack(p, 37, 53, 9, 7);
  p.map([
    '     4343',
    '   34343434',
  ], { 3: B[3], 4: B[4] }, 15, 56);
  barrow(p, 13, 58);
  // a white cat asleep on the warm stack
  p.map([
    'e e   ',
    'HHBBBb',
    'hHBBBt',
  ], { e: PAL.white[1], H: PAL.white[4], h: PAL.white[3], B: PAL.white[3], b: PAL.white[1], t: PAL.white[2] }, 39, 50);
  p.outline();
  return bspr(p, 3, 2, 0, { smoke: [13, 1], shp: partShadow(3, 2, [[2, 4, 22, 12], [24, 6, 18, 10], [21, 12, 20, 12]], 9) });
}

// ── warehouse ─────────────────────────────────────────────────────────────────────────
// Feature: a brick warehouse under a curved roof of corrugated iron, its arched end to the street, the big sliding
// door rolled half open on the dark hall, and a loading dock in front piled with crates. 3×2, 48×46, 14 rows above
// the footprint (low class). Walls: brick; roof: metal; door: teal with white braces; dock: stone; crates, barrel:
// wood. Night: the fanlight and the two side windows; the lamp by the door is always on. Nothing moves.
// Details: a ventilator on the roof's crown with a pigeon on it, a fanlight over the door, crates and a barrel on the
// dock.
export function warehouse(): Sprite {
  const p = new Pix(48, 46), B = PAL.brick, M = PAL.metal, A = PAL.teal, Wt = PAL.white, cx = 23.5;
  const arch = (x: number): number => 25 - Math.round(9 * Math.sqrt(Math.max(0, 1 - ((x - cx) / 22.5) ** 2)));
  // the arched end wall, in brick, the shade of the roof's edge along its top
  brickWall(p, 2, 16, 44, 20, B, 7);
  for (let x = 2; x <= 45; x++) { p.px(x, arch(x) + 1, B[0]); p.px(x, arch(x) + 2, B[1]); }
  // the roof: corrugated iron curving over the hall, lit on its left and along its crown, a pale trim on its edge
  for (let x = 1; x <= 46; x++) {
    const yf = arch(x), u = (x - cx) / 23, k = u < -0.7 ? 3 : u < -0.15 ? 4 : u < 0.3 ? 3 : u < 0.7 ? 2 : 1;
    for (let y = yf - 14; y <= yf; y++) p.px(x, y, M[x % 3 === 0 ? k - 1 : k] as string);
    p.px(x, yf, M[5]); p.px(x, yf - 14, M[k - 1] as string);
  }
  // the ventilator on the crown, a pigeon perched on its cap
  p.rect(22, 5, 4, 4, M[1]); p.vl(22, 5, 4, M[2]); p.hl(22, 8, 4, M[0]);
  p.rect(21, 3, 6, 2, M[4]); p.hl(21, 3, 6, M[5]); p.hl(21, 4, 6, M[2]); p.px(26, 4, M[1]);
  p.map([
    ' hb  ',
    'ywbbt',
  ], { h: M[4], b: M[3], w: Wt[3], y: PAL.mustard[4], t: M[1] }, 22, 1);
  // the fanlight over the door, under the shade of the roof's edge
  p.map([
    ' gGgGgg ',
    'gGgwwgGg',
    'gwgggGwg',
  ], { g: GL[2], G: GL[3], w: Wt[2] }, 20, 18);
  p.em.push([20, 18, 8, 3]);
  // the doorway: the dark hall with a crate inside, the track over it, the door rolled halfway across
  p.rect(17, 22, 14, 14, HOLE);
  p.rect(18, 30, 5, 6, '#2b2540'); p.hl(18, 30, 5, '#3d3656');
  p.vl(16, 22, 14, B[0]); p.hl(16, 21, 26, M[1]);
  for (let x = 25; x <= 37; x++) {
    const k = (x - 25) % 3;
    p.vl(x, 22, 14, x === 25 ? A[3] : x === 37 ? A[1] : k === 2 ? A[1] : A[2]);
  }
  p.hl(25, 22, 13, A[3]); p.hl(25, 24, 13, Wt[3]); p.hl(25, 33, 13, Wt[2]);
  p.line(26, 32, 36, 25, Wt[3]);
  p.px(27, 21, M[4]); p.px(35, 21, M[4]); p.px(31, 29, M[1]);
  // the windows either side, under brick arches
  for (const x of [9, 41]) {
    win(p, x, 27, 3, 3, { frame: B[0], sill: ST[4], vbar: true });
    p.hl(x - 1, 25, 5, B[3]); p.hl(x, 24, 3, B[3]);
  }
  // the lamp by the door, always lit
  p.px(14, 23, M[1]); p.px(14, 24, PAL.warm[3]); p.px(13, 22, M[1]); p.px(14, 22, M[2]);
  p.em.push([14, 24, 1, 1, PAL.warm[4]]);
  // the loading dock: its stone top, the face with its timber bumpers, steps down at its right end
  p.rect(1, 36, 46, 3, ST[4]); p.hl(1, 36, 46, ST[5]);
  p.rect(1, 39, 40, 4, ST[2]); p.hl(1, 39, 40, ST[3]); p.hl(1, 42, 40, ST[1]);
  for (const x of [6, 18, 30]) { p.rect(x, 39, 2, 3, WD[2]); p.px(x, 39, WD[3]); }
  p.rect(41, 39, 6, 2, ST[4]); p.hl(41, 39, 6, ST[5]); p.rect(41, 41, 6, 2, ST[3]); p.hl(41, 41, 6, ST[4]); p.vl(46, 39, 4, ST[2]);
  // crates piled at the left, the top one pushed back askew; a barrel by the doorway
  crate(p, 2, 30, 7, 7); crate(p, 9, 32, 5, 5); crate(p, 2, 25, 5, 5);
  barrel(p, 13, 30);
  // two sacks under the right window
  sack(p, 39, 32, PAL.plaster); sack(p, 42, 33, PAL.plaster);
  p.outline();
  return bspr(p, 3, 2, 7);
}

// ── trading post ──────────────────────────────────────────────────────────────────────
// Feature: a half-timbered shop with its counter open under a striped awning, a sign with a golden balance hanging
// on an iron bracket, and goods from far away piled out front. 2×2, 32×52, 20 rows above the footprint (low class).
// Roof: slate; walls: plaster in dark timber; awning: teal and white; accent: gold (the sign). Night: the door's
// glass; the lantern under the awning is always on. Nothing moves.
// Details: a parrot on the sign's bracket, baskets of spices in three colours, jars on the shelves behind the
// counter, a pennant on the roof.

/** A round basket heaped with something: the woven rim and body, the heap of `G` on top. */
function basket(p: Pix, x: number, y: number, G: Ramp): void {
  p.map([
    ' hhh ',
    'hHhhd',
    'rrrrr',
    'wWwwd',
    ' wwd ',
  ], { h: G[3], H: G[4], d: G[1], r: WD[4], w: WD[3], W: WD[4] }, x, y);
}

export function tradingPost(): Sprite {
  const p = new Pix(32, 52), R = PAL.slate, P = PAL.plaster, A = PAL.teal, Wt = PAL.white, Gd = PAL.gold, Y = PAL.sand, K = PAL.metal[1] as string;
  // the trodden ground in front of the counter
  p.ell(15.5, 45, 14, 5, Y[1]); p.ell(15, 44.5, 11, 3.5, Y[2]);
  // the walls: plaster panels in a frame of dark timber, braces in the corners
  plasterWall(p, 3, 18, 26, 21, P, 5);
  for (const x of [3, 17, 27]) { p.vl(x, 18, 21, WD[1]); p.vl(x + 1, 18, 21, x === 3 ? WD[2] : WD[0]); }
  p.hl(3, 18, 26, WD[0]); p.hl(3, 19, 26, WD[1]); p.hl(3, 27, 26, WD[1]);
  p.line(5, 26, 10, 20, WD[1]); p.line(25, 26, 20, 20, WD[1]);
  stoneBase(p, 3, 38, 26);
  // the roof: the back slope, the ridge, the shingled front slope over a dark eave
  p.rect(2, 4, 28, 3, R[3]); p.hl(2, 4, 28, R[4]); p.hl(2, 6, 28, R[5]);
  slab(p, 2, 7, 28, 9, R, 8); p.hl(2, 7, 28, R[3]); p.hl(2, 16, 28, R[1]); p.hl(2, 17, 28, R[0]);
  p.vl(2, 5, 12, R[4]); p.vl(29, 5, 12, R[1]); p.clr(2, 4); p.clr(29, 4);
  // a pennant flying from the roof's end
  p.vl(5, 2, 4, PAL.metal[3]); p.px(5, 1, PAL.metal[4]);
  p.hl(6, 2, 4, PAL.red[3]); p.hl(6, 3, 3, PAL.red[2]); p.px(6, 4, PAL.red[2]); p.px(6, 2, PAL.red[4]);
  // the shop: shelves of jars in the dark behind the counter, the counter itself, a crate of fruit on it
  p.rect(5, 28, 12, 7, '#2b2540');
  p.hl(5, 30, 12, WD[1]); p.hl(5, 33, 12, WD[1]);
  for (let x = 6; x < 16; x += 2) {
    p.px(x, 29, [Gd[3], A[3], PAL.red[3], Wt[3], PAL.mustard[3]][(x >> 1) % 5] as string);
    p.px(x + 1, 32, [PAL.red[3], Gd[4], A[4], PAL.autumn[3], Wt[2]][(x >> 1) % 5] as string);
  }
  p.rect(4, 34, 14, 1, WD[4]); p.rect(4, 35, 14, 3, WD[2]); p.hl(4, 36, 14, WD[1]); p.vl(17, 34, 4, WD[1]);
  produce(p, 6, 32, 5, [PAL.red[3], PAL.autumn[4], PAL.red[4]]);
  // the striped awning over the counter, a lantern hanging under it
  awning(p, 3, 20, 15, A, Wt);
  p.px(13, 28, K); p.px(13, 29, PAL.warm[3]); p.em.push([13, 29, 1, 1, PAL.warm[4]]);
  // the door
  door(p, 20, 28, 5, 10, A);
  // the sign: an iron bracket out from the corner, the board hanging from it with a golden balance painted on
  p.hl(23, 21, 8, K); p.px(30, 20, K); p.px(29, 22, K);
  p.px(25, 22, K); p.px(29, 22, K);
  p.rect(24, 23, 7, 8, WD[1]); p.hl(24, 23, 7, WD[3]); p.vl(24, 24, 7, WD[2]); p.vl(30, 24, 7, WD[0]); p.hl(25, 30, 5, WD[0]);
  p.map([
    '  k  ',
    'ggggg',
    'g g g',
    'GG GG',
    '  g  ',
    ' ggg ',
  ], { k: Gd[5], g: Gd[3], G: Gd[4] }, 25, 24);
  // the parrot on the bracket, come in with the goods
  p.map([
    ' rr ',
    'yer ',
    ' rbb',
    ' rb ',
    '  t ',
  ], { r: PAL.red[3], y: PAL.mustard[4], e: '#2a2238', b: PAL.blue[3], t: PAL.blue[2] }, 26, 16);
  // goods out front: crates of tea, sacks of grain, a barrel, baskets of spices
  crate(p, 1, 40, 6, 6); crate(p, 2, 36, 4, 4);
  sack(p, 7, 42, P); sack(p, 10, 43, P);
  barrel(p, 25, 40);
  basket(p, 14, 42, PAL.mustard); basket(p, 19, 43, PAL.red); basket(p, 16, 46, PAL.autumn);
  p.outline();
  return bspr(p, 2, 2, 5);
}

// ── miniatures ────────────────────────────────────────────────────────────────────────
// The build bar's 24×24 pictures, drawn again with fewer and bigger parts: each keeps its building's one feature.

/** The quarry's pit in the miniature: the opening and one terrace. */
const MINI_PIT: readonly Terrace[] = [{ rx: 9, ry: 6, depth: 4 }, { rx: 6, ry: 4, depth: 7 }];

function quarryMini(): Pix {
  const p = new Pix(24, 24), R = PAL.red, G = PAL.grass, top: number[] = [], bot: number[] = [];
  terracedPit(10, 15, MINI_PIT, (x, y, k, wall, down, edge) => {
    top[x] = Math.min(top[x] ?? y, y); bot[x] = Math.max(bot[x] ?? y, y);
    if (wall) p.px(x, y, k < 0 && down < 2 ? PAL.soil[down + 1] : k < 0 ? ST[2] : ST[1]);
    else p.px(x, y, edge === 1 ? ST[4] : k === 0 ? ST[3] : ST[1]);
  });
  // turf on the ground round the cut, the near rim catching the light, rainwater on the floor
  top.forEach((y, x) => { if (y !== undefined) p.px(x, y - 1, G[4]); });
  bot.forEach((y, x) => { if (y !== undefined) { p.px(x, y + 1, ST[4]); p.px(x, y + 2, G[4]); } });
  p.hl(8, 18, 3, PAL.water[2]);
  // the crane: its post, the jib, the pennant, the rope and the block it lifts
  post(p, 19, 3, 17);
  p.rect(6, 3, 16, 2, WD[3]); p.hl(6, 3, 16, WD[4]); p.hl(6, 4, 16, WD[1]);
  p.px(18, 6, WD[3]); p.px(17, 5, WD[3]); p.px(21, 6, WD[2]); p.px(22, 5, WD[2]);
  p.rect(20, 1, 3, 1, R[3]); p.px(19, 1, PAL.metal[3]); p.px(19, 2, PAL.metal[3]);
  p.vl(8, 5, 4, PAL.sand[1]);
  stoneBlock(p, 6, 9, 5, 4);
  stoneBlock(p, 16, 18, 6, 5);
  p.outline();
  return p;
}

function fishingHutMini(): Pix {
  const p = new Pix(24, 24), B = PAL.red, Wt = PAL.white, W = PAL.water, A = PAL.teal;
  // the cove across the front
  p.rect(1, 17, 22, 6, W[3]); p.hl(1, 17, 22, W[5]); p.hl(1, 18, 22, W[4]); p.hl(1, 22, 22, W[2]);
  // the hut: red boards, a white gable trim, the door and the porthole
  const rise = (x: number): number => Math.floor((x <= 8 ? 8 - x : x - 9) / 1.4);
  for (let x = 2; x <= 15; x++) {
    const top = rise(x) + 6;
    p.vl(x, top, 17 - top, (x - 2) % 3 === 0 ? B[3] : B[2]); p.px(x, top, B[0]);
  }
  p.rect(14, 9, 2, 8, B[1]);
  gableRoof(p, 1, 16, 1, 4, PAL.slate, { pitch: 1.4, fascia: [Wt[2], Wt[4]] });
  door(p, 7, 11, 3, 6, A);
  p.px(8, 8, Wt[3]); p.px(9, 8, GL[3]);
  // the jetty and the boat
  p.rect(5, 17, 4, 5, WD[3]); p.hl(5, 19, 4, WD[2]); p.vl(8, 17, 5, WD[1]);
  p.map([
    '           dR',
    'RRRRRRRRRRRR ',
    'LLLLLLLLLLLL ',
    ' TTTTTTTTTT  ',
  ], { R: WD[3], d: WD[1], L: WD[5], T: A[3] }, 10, 17);
  p.outline();
  return p;
}

function windmillMini(): Pix {
  const p = new Pix(24, 24), L = PAL.lime, R = PAL.red, Wt = PAL.white;
  // the tower, its gallery and door, the cap
  for (let y = 10; y <= 21; y++) {
    const h = y < 13 ? 3 : y < 18 ? 4 : 5;
    for (let x = 12 - h; x <= 12 + h; x++) p.px(x, y, cylShade(L, (x - 12) / (h + 0.5), 4));
  }
  p.rect(11, 17, 3, 5, WD[2]); p.vl(11, 17, 5, WD[3]); p.vl(13, 17, 5, WD[1]);
  p.rect(7, 13, 11, 1, WD[3]); p.hl(7, 14, 11, WD[1]);
  [2, 4, 5, 5].forEach((h, i) => { for (let x = 12 - h; x <= 12 + h; x++) p.px(x, 5 + i, cylShade(R, (x - 12) / (h + 0.5), 4)); });
  // the sails, crossed, cloth on the trailing side of each stock
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    for (let t = 3; t <= 7; t++) { p.px(12 + sx * t - sy, 9 + sy * t, Wt[3]); p.px(12 + sx * t, 9 + sy * t + sx, Wt[3]); }
    for (let t = 1; t <= 7; t++) p.px(12 + sx * t, 9 + sy * t, WD[4]);
  }
  p.rect(11, 8, 3, 3, PAL.metal[2]); p.px(11, 8, PAL.metal[4]); p.px(12, 9, PAL.metal[0]);
  p.outline(0.3);
  return p;
}

function brickworksMini(): Pix {
  const p = new Pix(24, 24);
  bottleKiln(p, 16, 20, 15, 10, 5, 5.5, 1.6);
  kilnMouth(p, 16, 15, 5);
  bottleKiln(p, 7, 21, 15, 9, 1, 6, 2);
  kilnMouth(p, 7, 15, 6);
  p.em.length = 0;
  p.outline();
  return p;
}

function warehouseMini(): Pix {
  const p = new Pix(24, 24), B = PAL.brick, M = PAL.metal, A = PAL.teal, cx = 11.5;
  const arch = (x: number): number => 13 - Math.round(5 * Math.sqrt(Math.max(0, 1 - ((x - cx) / 10.5) ** 2)));
  brickWall(p, 2, 8, 20, 11, B, 3);
  for (let x = 1; x <= 22; x++) {
    const yf = arch(x), u = (x - cx) / 11, k = u < -0.15 ? 4 : u < 0.4 ? 3 : 2;
    for (let y = yf - 6; y <= yf; y++) p.px(x, y, M[x % 3 === 0 ? k - 1 : k] as string);
    p.px(x, yf, M[5]); if (x > 1 && x < 22) p.px(x, yf + 1, B[0]);
  }
  p.rect(8, 12, 8, 7, HOLE);
  for (let x = 12; x <= 18; x++) p.vl(x, 12, 7, x === 12 ? A[3] : x === 18 ? A[1] : A[2]);
  p.line(13, 17, 17, 13, PAL.white[3]); p.hl(7, 11, 12, M[1]);
  p.rect(1, 19, 22, 2, ST[4]); p.hl(1, 19, 22, ST[5]); p.rect(1, 21, 22, 1, ST[2]);
  crate(p, 3, 14, 4, 5);
  p.outline();
  return p;
}

function tradingPostMini(): Pix {
  const p = new Pix(24, 24), R = PAL.slate, Gd = PAL.gold;
  plasterWall(p, 2, 10, 18, 11, PAL.plaster, 2);
  p.vl(2, 10, 11, WD[1]); p.vl(19, 10, 11, WD[1]); p.hl(2, 10, 18, WD[0]);
  p.rect(1, 3, 20, 2, R[3]); p.hl(1, 3, 20, R[4]); slab(p, 1, 5, 20, 4, R, 3); p.hl(1, 9, 20, R[0]);
  p.clr(1, 3); p.clr(20, 3);
  p.vl(3, 1, 3, PAL.metal[3]); p.hl(4, 1, 3, PAL.red[3]); p.px(4, 2, PAL.red[2]);
  p.rect(3, 15, 9, 4, '#2b2540'); p.px(4, 16, Gd[3]); p.px(6, 16, PAL.red[3]); p.px(8, 16, PAL.teal[3]); p.px(10, 16, Gd[4]);
  p.hl(3, 18, 9, WD[4]); p.rect(3, 19, 9, 2, WD[2]);
  awning(p, 2, 11, 11, PAL.teal, PAL.white);
  p.rect(14, 15, 3, 6, PAL.teal[2]); p.vl(14, 15, 6, PAL.teal[3]);
  // the sign with its balance, out on its bracket
  p.hl(17, 11, 6, PAL.metal[1]);
  p.rect(17, 12, 6, 6, WD[1]); p.hl(17, 12, 6, WD[3]);
  p.hl(18, 14, 4, Gd[3]); p.vl(20, 13, 4, Gd[4]); p.px(18, 15, Gd[4]); p.px(21, 15, Gd[4]); p.hl(19, 16, 3, Gd[3]);
  basket(p, 17, 18, PAL.mustard);
  p.outline();
  return p;
}

/** Frames of the windmill's sails: a quarter turn, which loops as the four arms look alike. */
export const SAIL_FRAMES = 8;

/** The sprites of this file by id: the buildings, then the frames of their moving parts in a row. */
export function worksSprites(): [string, Sprite][] {
  return [
    ['industry.quarry', quarry()],
    ['industry.fishing-hut', fishingHut()],
    ['industry.windmill', windmill()],
    ...Array.from({ length: SAIL_FRAMES }, (_, k): [string, Sprite] => [
      `industry.windmill.sails.f${k}`,
      sails(k),
    ]),
    ['industry.brickworks', brickworks()],
    ['industry.warehouse', warehouse()],
    ['industry.trading-post', tradingPost()],
  ];
}

/** The miniatures of this file's buildings, by name (`mini.<name>`). */
export function worksMinis(): [string, Pix][] {
  return [
    ['quarry', quarryMini()],
    ['fishing-hut', fishingHutMini()],
    ['windmill', windmillMini()],
    ['brickworks', brickworksMini()],
    ['warehouse', warehouseMini()],
    ['trading-post', tradingPostMini()],
  ];
}
