// Decorations (docs/CONTENT.md section 7): small things with flat prices that add Beauty around them. One
// function per kind, with colours and shapes as arguments (docs/ART_PIPELINE.md section 4). New art in the style
// of the art bible. Each is exactly as wide as its footprint and stands on its bottom edge (rule 8); as a small
// object it casts an ellipse shadow at its foot (section 8) instead of a building's swept one.
import { hash2 } from '../../core/rng';
import { LEAF2, PAL, type Ramp, ST, WD } from '../palette';
import { Pix } from '../pix';
import { type Sprite, spr } from '../sprite';
import { flagFrame } from './civic';
import { fitMini, footShadow } from './props';

/** Outline ink for foliage (art bible section 4). */
const LEAF_INK = '#141c2e';

/** Finish a decoration: its footprint, its anchor on the footprint's bottom edge and its foot shadow. */
function deco(p: Pix, fw: number, fh: number, sh: readonly [number, number, number, number] | null, extra = {}): Sprite {
  return spr(p, { fw, fh, ax: 0, ay: fh * 16 - p.h, shp: sh ? footShadow(sh[0], sh[1], sh[2], sh[3]) : null, ...extra });
}

/** Foliage: overlapping clumps, each shaded from the top-left with four tones and a few sparkles (section 8). */
export function clumps(p: Pix, L: Ramp, blobs: readonly (readonly [number, number, number, number])[], seed: number): void {
  for (const [bx, by, rx, ry] of blobs)
    for (let y = Math.floor(by - ry); y <= Math.ceil(by + ry); y++)
      for (let x = Math.floor(bx - rx); x <= Math.ceil(bx + rx); x++) {
        const a = (x - bx) / rx, c = (y - by) / ry;
        if (a * a + c * c > 1) continue;
        const n = a * -0.55 + c * -0.8;
        let t = n > 0.58 ? 4 : n > 0.12 ? 3 : n > -0.5 ? 2 : 1;
        if (t === 4 && hash2(x, y, seed) < 0.22) t = 5;
        p.px(x, y, L[t] as string);
      }
}

/** A flower seen from above: a five-pixel plus in the petal colour around a contrasting centre. */
export function bloom(p: Pix, x: number, y: number, F: Ramp, centre: string): void {
  p.px(x, y - 1, F[4] as string); p.px(x - 1, y, F[4] as string); p.px(x + 1, y, F[3] as string); p.px(x, y + 1, F[2] as string);
  p.px(x, y, centre);
}

// ── trees ─────────────────────────────────────────────────────────────────────────────
// A garden tree, smaller than the wild ones so that it fits its tile: a trunk and five clumps. Looks: green,
// dark green, blossom, autumn, fruit (the same set as the wild trees).
export function gardenTree(L: Ramp, dots?: readonly string[]): Sprite {
  const p = new Pix(16, 22);
  p.rect(7, 14, 2, 7, WD[1]); p.vl(7, 14, 7, WD[2]); p.px(6, 20, WD[1]); p.px(9, 20, WD[0]);
  clumps(p, L, [[7.5, 8, 6.2, 5.6], [8, 4.6, 4.2, 3.4], [4.4, 10, 3.4, 3], [10.8, 10, 3.4, 3], [7.5, 11.6, 3.6, 2.6]], 7);
  p.rect(7, 14, 2, 1, WD[0]);
  if (dots) for (let i = 0; i < 10; i++) {
    const x = 2 + Math.floor(hash2(i, 1, 33) * 12), y = 2 + Math.floor(hash2(i, 2, 33) * 11);
    if (p.has(x, y)) p.px(x, y, dots[i % dots.length] as string);
  }
  p.outline(0.5, LEAF_INK);
  return deco(p, 1, 1, [7.5, 14, 6, 2]);
}

// A garden pine: three stacked tiers, lit on the left, jagged at the bottom of each tier.
export function gardenPine(R: Ramp): Sprite {
  const p = new Pix(16, 24), cx = 7.5;
  p.rect(7, 19, 2, 4, WD[1]); p.vl(8, 19, 4, WD[0]);
  const tiers = [[11, 9, 6.4], [6, 8, 4.8], [1, 7, 3.2]] as const;
  tiers.forEach(([ty, th, hw], k) => {
    for (let j = 0; j < th; j++) {
      const w = 0.5 + (hw - 0.5) * (j / (th - 1));
      for (let x = Math.ceil(cx - w); x <= Math.floor(cx + w); x++) {
        const u = (x - cx) / hw;
        let t = u < -0.28 ? 3 : u < 0.3 ? 2 : 1;
        if (j === th - 1) { if ((x + k) % 2 === 0) continue; t = Math.max(1, t - 1); }
        if (j >= th - 3 && j < th - 1 && u > -0.1) t = Math.max(1, t - 1);
        if (u < -0.3 && j > 1 && j < th - 3 && hash2(x, ty + j, 5) < 0.3) t = 4;
        p.px(x, ty + j, R[t] as string);
      }
    }
  });
  p.px(7, 1, R[4] as string); p.px(6, 5, R[5] as string); p.px(5, 10, R[5] as string); p.px(4, 15, R[5] as string);
  p.outline(0.5, '#10182a');
  return deco(p, 1, 1, [7.5, 14, 5, 2]);
}

// ── ground ────────────────────────────────────────────────────────────────────────────
// Three toadstools, red with white spots, in a few tufts of grass.
export function mushrooms(): Sprite {
  const p = new Pix(16, 14), R = PAL.red, W = PAL.white;
  const toadstool = (x: number, y: number, r: number, h: number): void => {
    p.rect(x, y, 2, h, W[3]); p.vl(x, y, h, W[4]); p.px(x + 1, y + h - 1, W[1]);
    p.ell(x + 0.5, y - 1, r, r * 0.62, R[2]); p.ell(x, y - 1.4, r - 0.8, r * 0.42, R[3]); p.hl(x + 1 - Math.floor(r), y - 1, Math.floor(r) * 2, R[1]);
    p.px(x - 1, y - 3, W[4]); p.px(x + 2, y - 2, W[4]);
  };
  toadstool(4, 6, 3.4, 5); toadstool(11, 8, 2.8, 4); toadstool(8, 10, 2.2, 2);
  p.outline(0.4);
  return deco(p, 1, 1, [7.5, 14, 6, 1.5]);
}

// ── flowers ───────────────────────────────────────────────────────────────────────────
// A raised flower bed: a stone kerb round a patch of soil, leaves, and flowers in one colour. Looks: one per
// petal ramp; the centres are gold, or rust for yellow petals.
export function flowerBed(F: Ramp, centre: string, seed: number): Sprite {
  const p = new Pix(16, 14), L = PAL.leaf;
  p.ell(7.5, 8.6, 6.6, 3.6, ST[2]);
  p.ell(7.5, 7.6, 6.6, 3.6, ST[3]); p.ell(7, 7.2, 6, 3, ST[4]);
  p.ell(7.5, 7.6, 5.4, 2.6, PAL.soil[1]);
  clumps(p, L, [[5, 7, 2.8, 2], [10, 6.6, 3, 2], [7.5, 8.8, 3.2, 1.6], [11.8, 8.6, 1.8, 1.4], [3.4, 8.6, 1.6, 1.2]], seed);
  for (const [x, y] of [[4, 6], [6, 8], [9, 5], [11, 7], [8, 9]] as const) bloom(p, x, y, F, centre);
  p.px(12, 9, F[3] as string); p.px(3, 8, F[3] as string); p.px(10, 9, F[4] as string);
  p.outline(0.4);
  return deco(p, 1, 1, [7.5, 11.5, 6.5, 2]);
}

// A planter: a wooden trough of red geraniums (look 0), or a stone urn of lavender (look 1).
export function planter(look: 0 | 1): Sprite {
  const p = new Pix(16, 18), L = PAL.leaf;
  if (look === 0) {
    p.rect(2, 11, 12, 5, WD[3]); p.hl(2, 11, 12, WD[5]); p.hl(2, 12, 12, WD[4]); p.hl(2, 14, 12, WD[2]);
    p.vl(2, 12, 4, WD[4]); p.vl(13, 11, 5, WD[1]); p.px(3, 16, WD[1]); p.px(12, 16, WD[0]);
    clumps(p, L, [[5, 9, 3.2, 2.6], [10.5, 9, 3.2, 2.6], [7.8, 7.6, 3, 2.4]], 9);
    for (const [x, y] of [[4, 8], [8, 6], [11, 8], [6, 10], [12, 10]] as const) bloom(p, x, y, PAL.red, PAL.red[5] as string);
  } else {
    const S = PAL.lime, V = PAL.purple;
    p.rect(6, 14, 4, 2, S[2]); p.vl(6, 14, 2, S[4]); p.rect(5, 16, 6, 1, S[3]);
    p.ell(7.5, 11.5, 4.6, 3, S[2]); p.ell(7, 11, 4, 2.4, S[3]); p.hl(4, 10, 3, S[4]);
    p.ell(7.5, 9.2, 4.6, 1.4, S[5]); p.ell(7.5, 9.3, 3.6, 0.9, PAL.soil[1]);
    for (const x of [4, 6, 8, 10, 11, 5, 9]) {
      const top = 2 + Math.floor(hash2(x, 3, 17) * 3);
      p.vl(x, top + 2, 9 - top - 1, L[2] as string);
      p.vl(x, top, 3, V[3] as string); p.px(x, top, V[4] as string); p.px(x, top + 2, V[2] as string);
    }
  }
  p.outline(0.4);
  return deco(p, 1, 1, [7.5, 14.5, 6, 1.5]);
}

// Topiary in a terracotta pot: a clipped ball (look 0) or cone (look 1).
export function topiary(look: 0 | 1): Sprite {
  const p = new Pix(16, 22), L = PAL.leaf, T = PAL.brick;
  p.rect(5, 16, 6, 4, T[2]); p.vl(5, 16, 4, T[4]); p.vl(10, 16, 4, T[1]); p.hl(6, 20, 4, T[1]);
  p.rect(4, 15, 8, 2, T[3]); p.hl(4, 15, 8, T[4]); p.px(11, 16, T[1]);
  p.vl(7, 12, 3, WD[1]); p.vl(8, 12, 3, WD[0]);
  if (look === 0) clumps(p, L, [[7.5, 7.5, 5.6, 5.4]], 11);
  else for (let y = 1; y <= 13; y++) {
    const hw = 0.6 + (y - 1) * 0.42;
    for (let x = Math.ceil(7.5 - hw); x <= Math.floor(7.5 + hw); x++) {
      const u = (x - 7.5) / hw;
      p.px(x, y, (u < -0.4 ? L[4] : u < 0.35 ? L[3] : L[2]) as string);
    }
    if (y === 13) for (let x = 3; x <= 12; x++) p.px(x, y, L[1] as string);
  }
  p.outline(0.5, LEAF_INK);
  return deco(p, 1, 1, [7.5, 13.5, 5, 1.5]);
}

// ── park ──────────────────────────────────────────────────────────────────────────────
// A park bench facing the viewer: two slats of backrest, the seat, iron ends. Looks: plain wood, green, white.
export function bench(R: Ramp): Sprite {
  const p = new Pix(16, 15), M = PAL.metal, hi = (R[5] ?? R[4]) as string;
  p.hl(2, 2, 12, hi); p.hl(2, 3, 12, R[3] as string); p.px(13, 3, R[1] as string);
  p.hl(2, 5, 12, R[4] as string); p.hl(2, 6, 12, R[2] as string); p.px(13, 6, R[1] as string);
  p.rect(1, 8, 14, 2, R[4] as string); p.hl(1, 8, 14, hi); p.hl(1, 10, 14, R[1] as string); p.px(14, 9, R[2] as string);
  for (const x of [1, 14]) { p.vl(x, 2, 6, M[2]); p.px(x, 2, M[4]); p.vl(x, 11, 3, M[1]); }
  p.vl(3, 11, 3, M[1]); p.vl(12, 11, 3, M[1]);
  p.outline(0.3);
  return deco(p, 1, 1, [7.5, 13.5, 6.5, 1.5]);
}

// A picnic table: the top seen from above, the near bench in front of it, splayed legs.
export function picnicTable(): Sprite {
  const p = new Pix(16, 17);
  p.hl(2, 1, 12, WD[4]); p.hl(2, 2, 12, WD[2]);
  p.rect(2, 4, 12, 5, WD[4]); p.hl(2, 4, 12, WD[5]); p.hl(2, 6, 12, WD[3]); p.hl(2, 8, 12, WD[3]);
  p.vl(2, 5, 3, WD[5]); p.vl(13, 4, 5, WD[2]); p.hl(2, 9, 12, WD[1]);
  for (const x of [3, 11]) { p.vl(x, 10, 2, WD[1]); p.vl(x + 1, 10, 2, WD[0]); }
  p.rect(1, 12, 14, 2, WD[4]); p.hl(1, 12, 14, WD[5]); p.hl(1, 13, 14, WD[2]); p.vl(14, 12, 2, WD[1]);
  for (const x of [2, 13]) p.vl(x, 14, 2, WD[1]);
  p.outline(0.3);
  return deco(p, 1, 1, [7.5, 13.5, 7, 2]);
}

// A bird bath: a stone bowl of water on a pedestal, with a small bird on its rim.
export function birdBath(): Sprite {
  const p = new Pix(16, 18), W = PAL.water;
  p.ell(7.5, 15, 3.6, 1.4, ST[2]); p.ell(7.3, 14.6, 3.2, 1, ST[3]);
  p.rect(6, 8, 4, 7, ST[3]); p.vl(6, 8, 7, ST[5]); p.vl(9, 8, 7, ST[2]);
  p.ell(7.5, 7.4, 6.4, 2.8, ST[2]); p.ell(7.5, 6.6, 6.4, 2.6, ST[5]); p.ell(7.5, 6.8, 5, 1.7, W[2]);
  p.hl(5, 6, 3, W[4]); p.px(9, 7, W[5]);
  p.map([
    ' hh  ',
    'Bhbbt',
    '  bb ',
  ], { h: PAL.wood[3], B: PAL.mustard[3], b: PAL.wood[2], t: PAL.wood[1] }, 10, 2);
  p.px(11, 2, '#2a2238'); p.px(12, 4, PAL.sand[3]);
  p.outline(0.4);
  return deco(p, 1, 1, [7.5, 14.5, 4, 1.5]);
}

// A sundial: a gold dial plate and its gnomon on a stone pedestal.
export function sundial(): Sprite {
  const p = new Pix(16, 16), G = PAL.gold;
  p.ell(7.5, 13.4, 4.6, 1.6, ST[2]); p.rect(3, 12, 10, 1, ST[3]);
  p.rect(5, 7, 6, 6, ST[3]); p.vl(5, 7, 6, ST[5]); p.vl(10, 7, 6, ST[2]); p.hl(5, 9, 6, ST[2]);
  p.ell(7.5, 5.6, 5.4, 2.4, ST[2]); p.ell(7.5, 5, 5.4, 2.2, ST[5]);
  p.ell(7.5, 5, 4, 1.4, G[3]); p.hl(5, 4, 3, G[4]);
  for (const [x, y] of [[4, 5], [11, 5], [6, 6], [9, 6]] as const) p.px(x, y, G[1]);
  p.px(7, 2, G[1]); p.hl(7, 3, 2, G[1]); p.hl(7, 4, 3, G[1]); p.px(7, 3, G[4]);
  p.hl(10, 5, 2, G[2]);
  p.outline(0.4);
  return deco(p, 1, 1, [7.5, 13.5, 5, 1.5]);
}

// A statue of a pigeon, in bronze gone green, on a stone plinth with a gold plaque.
export function pigeonStatue(): Sprite {
  const p = new Pix(16, 24), L = PAL.lime, T = PAL.teal;
  p.rect(2, 20, 12, 2, L[2]); p.hl(2, 20, 12, L[4]); p.vl(13, 20, 2, L[1]);
  p.rect(3, 12, 10, 8, L[3]); p.hl(3, 12, 10, L[5]); p.hl(3, 13, 10, L[4]); p.vl(3, 14, 6, L[4]); p.rect(11, 14, 2, 6, L[2]);
  p.rect(6, 15, 4, 3, PAL.gold[2]); p.hl(6, 15, 4, PAL.gold[4]); p.hl(7, 16, 2, PAL.gold[1]);
  p.map([
    '  hhh      ',
    ' hHHhe     ',
    'bhHhh      ',
    '  hcCbbb   ',
    '  cCCbbbbt ',
    '  ccbbbbbtt',
    '   cbbbbdt ',
    '    dbbdd  ',
    '    f  f   ',
  ], { h: T[3], H: T[4], e: '#2a2238', b: T[2], c: T[3], C: T[4], d: T[1], t: T[1], f: T[0] }, 2, 3);
  p.px(2, 5, PAL.gold[3]);
  p.outline();
  return deco(p, 1, 1, [7.5, 14, 6.5, 1.5]);
}

// A duck pond, 2×2: a stone rim round the water, lily pads, reeds at the back, one duck.
export function duckPond(): Sprite {
  const p = new Pix(32, 32), W = PAL.water, L = PAL.leaf, cx = 15.5;
  p.ell(cx, 17, 14.6, 12.4, ST[2]);
  p.ell(cx, 16, 14.6, 12.4, ST[4]); p.ell(cx - 0.5, 15.5, 14, 11.6, ST[5]);
  p.ell(cx, 16.4, 12.6, 10.4, W[1]); p.ell(cx, 17, 12.2, 9.6, W[2]); p.ell(cx + 1, 18, 10, 7.4, W[3]);
  for (const [x, y, n] of [[8, 19, 4], [20, 24, 3], [18, 12, 2]] as const) p.hl(x, y, n, W[4]);
  p.px(9, 18, W[5]); p.px(21, 23, W[5]);
  for (const [x, y] of [[7, 13], [22, 20]] as const) {
    p.ell(x, y, 2.6, 1.6, L[3]); p.hl(x - 2, y - 1, 2, L[4]); p.px(x + 1, y, L[2]); p.px(x, y, W[2]);
  }
  p.px(8, 12, PAL.pink[4]); p.px(9, 12, PAL.pink[3]);
  for (const [x, h] of [[23, 9], [25, 11], [26, 8], [24, 7]] as const) {
    p.vl(x, 13 - h + 1, h, L[x % 2 ? 2 : 3]); p.vl(x, 13 - h + 1, 2, WD[x % 2 ? 1 : 2]);
  }
  p.map([
    '   hh  ',
    '  hheB ',
    'bbhh   ',
    'bbbbb  ',
    ' bbbs  ',
  ], { h: PAL.white[4], e: '#2a2238', B: PAL.autumn[3], b: PAL.white[3], s: PAL.white[1] }, 11, 14);
  p.hl(10, 19, 7, W[4]);
  p.outline(0.4);
  return deco(p, 2, 2, null);
}

// ── village ───────────────────────────────────────────────────────────────────────────
// A red pillar box with a dome cap and a slot.
export function postBox(): Sprite {
  const p = new Pix(16, 20), R = PAL.red;
  p.rect(5, 6, 6, 11, R[3]); p.vl(5, 6, 11, R[4]); p.rect(9, 6, 2, 11, R[1]); p.vl(8, 6, 11, R[2]);
  p.ell(7.5, 5, 3.2, 2.2, R[2]); p.ell(7, 4.4, 2.6, 1.6, R[4]); p.px(6, 3, R[5]);
  p.hl(5, 7, 6, R[1]); p.rect(6, 9, 4, 1, '#231d33'); p.rect(6, 11, 4, 2, PAL.gold[3]); p.px(9, 12, PAL.gold[1]);
  p.rect(4, 17, 8, 1, ST[3]); p.hl(4, 17, 8, ST[4]);
  p.outline();
  return deco(p, 1, 1, [7.5, 13.5, 4, 1.5]);
}

// A flag pole on a stone foot. The flag is the Town Hall's, hung at the `flag` point and waving.
export function flagPole(): Sprite {
  const p = new Pix(16, 34), M = PAL.metal;
  p.rect(1, 29, 7, 3, ST[3]); p.hl(1, 29, 7, ST[5]); p.hl(1, 31, 7, ST[2]); p.vl(7, 29, 3, ST[2]);
  p.vl(3, 3, 26, M[4]); p.vl(4, 3, 26, M[2]);
  p.rect(3, 1, 2, 2, PAL.gold[3]); p.px(3, 1, PAL.gold[5]);
  p.outline();
  return deco(p, 1, 1, [4.5, 14.5, 4.5, 1.5], { flag: [4, 3] });
}

// Square bales of hay, one on top of another, tied with twine.
export function hayBales(): Sprite {
  const p = new Pix(16, 16), Y = PAL.mustard;
  const bale = (x: number, y: number, w: number, h: number): void => {
    p.rect(x, y, w, 2, Y[4]); p.hl(x, y, w, Y[5]);
    p.rect(x, y + 2, w, h - 2, Y[3]); p.vl(x, y + 2, h - 2, Y[4]); p.vl(x + w - 1, y, h, Y[2]);
    for (let j = y + 2; j < y + h; j++) for (let i = x + 1; i < x + w - 2; i++) {
      const r = hash2(i, j, 3);
      if (r < 0.07) p.hl(i, j, 2, Y[2]); else if (r > 0.95) p.hl(i, j, 2, Y[4]);
    }
    for (let i = x + 1; i < x + w - 1; i += 3) p.px(i, y + 1, Y[3]);
    for (const tx of [x + 2, x + w - 3]) { p.vl(tx, y, h, WD[2]); p.px(tx, y, WD[3]); }
  };
  bale(1, 7, 14, 7); bale(4, 2, 9, 6);
  p.outline(0.4);
  return deco(p, 1, 1, [7.5, 13, 7, 2]);
}

// A scarecrow: a straw hat, a sack face, a patched shirt on a cross of wood, straw at the cuffs.
export function scarecrow(): Sprite {
  const p = new Pix(16, 26), S = PAL.blue, Y = PAL.mustard;
  p.vl(7, 9, 15, WD[2]); p.vl(8, 9, 15, WD[1]);
  p.rect(2, 10, 12, 2, WD[3]); p.hl(2, 10, 12, WD[4]);
  p.rect(3, 9, 10, 4, S[3]); p.hl(3, 9, 10, S[4]); p.rect(5, 13, 6, 5, S[3]); p.vl(5, 13, 5, S[4]); p.vl(10, 9, 9, S[1]);
  p.rect(6, 14, 2, 2, PAL.red[3]); p.px(6, 14, PAL.red[4]);
  for (const [x, y] of [[1, 10], [1, 11], [14, 10], [14, 12], [6, 18], [9, 18], [7, 19]] as const) p.px(x, y, Y[4]);
  p.rect(6, 4, 4, 4, PAL.sand[2]); p.vl(6, 4, 4, PAL.sand[3]); p.vl(9, 4, 4, PAL.sand[1]);
  p.px(7, 5, '#2a2238'); p.px(9, 5, '#2a2238'); p.hl(7, 7, 2, PAL.soil[1]);
  p.rect(3, 3, 10, 1, Y[2]); p.hl(3, 3, 3, Y[4]); p.rect(5, 1, 6, 2, Y[3]); p.hl(5, 1, 6, Y[5]); p.px(10, 2, Y[1]);
  p.outline(0.3);
  return deco(p, 1, 1, [7.5, 14, 3.5, 1.5]);
}

// A straw beehive, its rings lit from the top-left, on a little wooden stand, with two bees out.
export function beehive(): Sprite {
  const p = new Pix(16, 20), Y = PAL.mustard;
  p.rect(2, 13, 12, 2, WD[4]); p.hl(2, 13, 12, WD[5]); p.hl(2, 15, 12, WD[1]);
  for (const x of [3, 12]) p.vl(x, 15, 3, WD[1]);
  for (let y = 2; y <= 12; y++) {
    const hw = Math.min(5.6, 1.6 + Math.sqrt(y - 1) * 1.7);
    for (let x = Math.ceil(7.5 - hw); x <= Math.floor(7.5 + hw); x++) {
      const u = (x - 7.5) / hw;
      let t = u < -0.4 ? 4 : u < 0.4 ? 3 : 2;
      if ((y - 2) % 3 === 2) t--;
      p.px(x, y, Y[t] as string);
    }
  }
  p.rect(6, 10, 3, 2, '#231d33');
  p.px(12, 4, '#2a2238'); p.px(13, 4, Y[4]); p.px(2, 7, '#2a2238'); p.px(1, 7, Y[4]);
  p.outline(0.4);
  return deco(p, 1, 1, [7.5, 14.5, 6, 1.5]);
}

// A hand cart heaped with hay: one big wheel, the handles to the left.
export function handCart(): Sprite {
  const p = new Pix(16, 16), Y = PAL.mustard;
  p.line(1, 6, 4, 8, WD[2]); p.px(1, 6, WD[4]);
  p.ell(8.5, 5.4, 5.6, 3.6, Y[2]); p.ell(8, 4.8, 5, 3, Y[3]); p.ell(7, 4, 3, 1.8, Y[4]);
  for (const [x, y] of [[5, 5], [9, 3], [11, 6], [7, 7]] as const) p.hl(x, y, 2, Y[2]);
  p.px(6, 3, Y[5]); p.px(13, 4, Y[3]); p.px(3, 6, Y[4]);
  p.rect(4, 7, 10, 4, WD[3]); p.hl(4, 7, 10, WD[5]); p.hl(4, 9, 10, WD[2]); p.vl(13, 7, 4, WD[1]); p.vl(4, 8, 3, WD[4]);
  p.vl(5, 11, 3, WD[1]);
  p.ell(10, 11.5, 3.4, 3.4, WD[1]); p.ell(10, 11.5, 2.4, 2.4, WD[3]);
  p.hl(8, 11, 5, WD[1]); p.vl(10, 9, 5, WD[1]); p.px(10, 11, WD[0]); p.px(9, 10, WD[4]);
  p.outline(0.3);
  return deco(p, 1, 1, [9, 14, 6, 1.5]);
}

/** A wild object (a bush, a rock) made placeable: centred on its tile, standing on the tile's bottom edge. */
export function onTile(src: Pix, rx: number, ry: number): Sprite {
  const p = new Pix(16, src.h);
  p.blit(src, (16 - src.w) >> 1, 0);
  return deco(p, 1, 1, [7.5, 14, rx, ry]);
}

/** Every decoration sprite by id, in the order of the sheet. Bushes and the rock reuse the wild ones' pixels. */
export function decorSprites(wild: { bush: readonly Pix[]; rock: Pix }): [string, Sprite][] {
  const out: [string, Sprite][] = [];
  const looks = (id: string, list: Sprite[]): void => list.forEach((s, i) => { out.push([`${id}.v${i}`, s]); });
  looks('decor.tree', [
    gardenTree(PAL.leaf),
    gardenTree(LEAF2),
    gardenTree(PAL.pink, [PAL.pink[5] as string, '#ffffff']),
    gardenTree(PAL.autumn),
    gardenTree(PAL.leaf, [PAL.red[3] as string, PAL.red[4] as string]),
  ]);
  out.push(['decor.pine', gardenPine(PAL.pine)]);
  looks('decor.bush', wild.bush.map((b) => onTile(b, 5, 1.5)));
  out.push(['decor.rock', onTile(wild.rock, 4.5, 1.5)]);
  out.push(['decor.mushrooms', mushrooms()]);
  looks('decor.flower-bed', [
    flowerBed(PAL.red, PAL.mustard[4] as string, 1),
    flowerBed(PAL.mustard, PAL.autumn[2] as string, 2),
    flowerBed(PAL.purple, PAL.mustard[4] as string, 3),
    flowerBed(PAL.pink, PAL.mustard[4] as string, 4),
    flowerBed(PAL.white, PAL.mustard[4] as string, 5),
  ]);
  looks('decor.planter', [planter(0), planter(1)]);
  looks('decor.topiary', [topiary(0), topiary(1)]);
  looks('decor.bench', [bench(WD), bench(PAL.teal), bench(PAL.white)]);
  out.push(['decor.picnic-table', picnicTable()]);
  out.push(['decor.bird-bath', birdBath()]);
  out.push(['decor.sundial', sundial()]);
  out.push(['decor.pigeon-statue', pigeonStatue()]);
  out.push(['decor.duck-pond', duckPond()]);
  out.push(['decor.post-box', postBox()]);
  out.push(['decor.flag-pole', flagPole()]);
  out.push(['decor.hay-bales', hayBales()]);
  out.push(['decor.scarecrow', scarecrow()]);
  out.push(['decor.beehive', beehive()]);
  out.push(['decor.hand-cart', handCart()]);
  return out;
}

// ── build-bar minis (24×24, art bible section 14) ─────────────────────────────────────────
// A decoration is small enough to be its own miniature: its first look, standing at the bottom middle. The duck
// pond and the flag pole do not fit and are drawn again, smaller.

function duckPondMini(): Pix {
  const p = new Pix(24, 24), W = PAL.water, L = PAL.leaf, cx = 11.5;
  p.ell(cx, 14, 10.6, 8.4, ST[2]);
  p.ell(cx, 13, 10.6, 8.4, ST[4]); p.ell(cx - 0.5, 12.6, 10, 7.8, ST[5]);
  p.ell(cx, 13.4, 9, 6.8, W[1]); p.ell(cx, 13.9, 8.6, 6.2, W[2]); p.ell(cx + 1, 14.6, 7, 4.6, W[3]);
  p.hl(5, 15, 3, W[4]); p.hl(13, 19, 3, W[4]); p.px(6, 14, W[5]);
  p.ell(5.5, 11, 2, 1.2, L[3]); p.hl(4, 10, 2, L[4]); p.px(6, 11, L[2]);
  p.px(6, 10, PAL.pink[4]);
  for (const [x, h] of [[17, 7], [18, 9], [19, 6]] as const) {
    p.vl(x, 12 - h + 1, h, L[x % 2 ? 2 : 3]); p.vl(x, 12 - h + 1, 2, WD[x % 2 ? 1 : 2]);
  }
  p.map([
    '   hh  ',
    '  hheB ',
    'bbhh   ',
    'bbbbb  ',
    ' bbbs  ',
  ], { h: PAL.white[4], e: '#2a2238', B: PAL.autumn[3], b: PAL.white[3], s: PAL.white[1] }, 8, 10);
  p.hl(7, 15, 7, W[4]);
  p.outline(0.4);
  return p;
}

function flagPoleMini(): Pix {
  const p = new Pix(24, 24), M = PAL.metal;
  p.rect(3, 19, 7, 3, ST[3]); p.hl(3, 19, 7, ST[5]); p.hl(3, 21, 7, ST[2]); p.vl(9, 19, 3, ST[2]);
  p.vl(5, 3, 16, M[4]); p.vl(6, 3, 16, M[2]);
  p.rect(5, 1, 2, 2, PAL.gold[3]); p.px(5, 1, PAL.gold[5]);
  p.outline();
  // the Town Hall's flag, as the pole flies it (at its flag point, one row up)
  p.blit(flagFrame(0).p, 6, 2);
  return p;
}

/** The miniature of each kind of decoration, by name (`mini.decor.<kind>`), from the list of decoration sprites. */
export function decorMinis(list: readonly [string, Sprite][]): [string, Pix][] {
  const out: [string, Pix][] = [];
  for (const [id, s] of list) {
    const kind = id.replace(/\.v\d+$/, '');
    if (out.some(([k]) => k === kind)) continue;
    out.push([kind, kind === 'decor.duck-pond' ? duckPondMini() : kind === 'decor.flag-pole' ? flagPoleMini() : fitMini(s.p)]);
  }
  return out;
}
