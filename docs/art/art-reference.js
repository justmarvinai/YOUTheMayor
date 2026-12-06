// art-reference.js
// Complete art code of the Pixelopolis prototype, kept as the canonical example for ART_INSTRUCTIONS.md.
//
// Parts 1 to 4 are self-contained: load them in a browser page, call buildArt(), and SPR holds every sprite.
// Parts 5 and 6 (terrain painter and renderer) are reference only. They read game state that is not in this
// file (G, BT, peeps, cars, parts, floaters, roadMask, spriteOf, actionOf, canPlace, costOf and the #game
// canvas), so lift the techniques from them rather than running them as they are.
//
//   Part 1: palette, random, colour helpers, the Pix pixel buffer
//   Part 2: trees, roads, lamp, people, cars, icons, bubbles, water, glow, clouds, gulls, UI frames
//   Part 3: building helpers and every building
//   Part 4: variants, night layer, shadows, the SPR registry, the sprite-sheet view
//   Part 5: terrain: height field, forests, per-pixel ground chunks
//   Part 6: renderer: layers, shadows, y-sort, particles, day and night, overlays


// ═════════════════════════════ Part 1: palette, random, colour helpers, the Pix pixel buffer ═════════════════════════════

'use strict';
// ───────────────────────── core: palette, rng, noise, pixel buffer ─────────────────────────
const TS = 16;                       // tile size in art pixels
const MAPW = 128, MAPH = 128;        // map size in tiles

// Colour ramps run dark → light and hue-shift as they go (cool shadows, warm highlights).
const PAL = {
  ink: '#1c1830', inkSoft: '#3a3558',
  grass:   ['#1d4a47', '#2a684d', '#3d874f', '#58a34f', '#7dbb54', '#a9d665'],
  water:   ['#263379', '#2b52a4', '#3075c6', '#44a0dc', '#7ccdec', '#cdf4f6'],
  sand:    ['#b08655', '#cfa76b', '#e6c88a', '#f3dfa8', '#fbf0c9'],
  stone:   ['#33364d', '#4b5069', '#6a7189', '#8f97ab', '#b8c0cf', '#dde3ea', '#f4f7f9'],
  lime:    ['#75656b', '#a39184', '#cdbda3', '#e6d9bd', '#f6eed8', '#fffaf0'],
  wood:    ['#3f2832', '#5c3a36', '#7d5239', '#a4713f', '#c9954f', '#e3bb72'],
  soil:    ['#42262f', '#5e3835', '#7c4e3b', '#9a6847', '#b78757'],
  plaster: ['#9a7d74', '#c3a48f', '#e3cbae', '#f3e5c9', '#fdf6e3'],
  white:   ['#8d92a8', '#b4b9ca', '#d7dbe6', '#eef0f5', '#ffffff'],
  brick:   ['#5a2836', '#7f363c', '#a34b43', '#c2674d', '#da8b64'],
  red:     ['#5e1f3a', '#8c2a3e', '#bf3f40', '#e0623f', '#f28f5a', '#f9bd84'],
  blue:    ['#222a5c', '#2e3f85', '#3c5fb0', '#5285d1', '#7bb0e6', '#b3d8f4'],
  teal:    ['#143f52', '#1b5f65', '#268275', '#3fa886', '#74cc9c', '#b3e8b8'],
  purple:  ['#33214f', '#4f2f78', '#7043a3', '#9562c6', '#bb8fe0', '#dfc2f2'],
  mustard: ['#6b3f1f', '#99591f', '#c98026', '#e8a935', '#f6cf5a', '#fcec9a'],
  pink:    ['#6e2a4e', '#a13a62', '#d2567c', '#ee82a0', '#f8b3c2', '#fddbe0'],
  slate:   ['#232846', '#333c63', '#465583', '#5f73a3', '#829ac2', '#adc3de'],
  glass:   ['#1b2f5e', '#27508f', '#3b7fbd', '#68b3de', '#a6e0f1', '#e4fafc'],
  gold:    ['#7a441c', '#b56a1c', '#e39a26', '#f9c846', '#ffe680', '#fff8c9'],
  metal:   ['#2f3550', '#48516f', '#677391', '#8b99b3', '#b4c1d4', '#dbe4ee'],
  leaf:    ['#163a40', '#1e5745', '#2c7748', '#47974a', '#70b54e', '#a3d35d'],
  pine:    ['#122f3d', '#174845', '#20634a', '#31814f', '#4f9f58', '#7dbf66'],
  autumn:  ['#6b2a2a', '#9c4326', '#cf6b25', '#eb9a2f', '#f7c653', '#fde68f'],
  asphalt: ['#2b2c3f', '#373a50', '#44485f', '#535871', '#676d87'],
  warm:    ['#b5651d', '#e08a2e', '#f9b84a', '#ffd66e', '#fff1b0', '#fffbe0'],
};

// ── deterministic randomness ──
function hash2(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, oct) {
  let v = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { v += a * vnoise(x * f, y * f, s + i * 17); n += a; a *= 0.5; f *= 2; }
  return v / n;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

// ── colour helpers ──
const _cc = new Map();
function ci(c) {                       // '#rrggbb' → packed ABGR (little endian RGBA)
  let v = _cc.get(c);
  if (v === undefined) {
    const n = parseInt(c.slice(1, 7), 16);
    v = (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >>> 16)) >>> 0;
    _cc.set(c, v);
  }
  return v;
}
function hexRgb(c) { const n = parseInt(c.slice(1, 7), 16); return [n >>> 16, (n >>> 8) & 255, n & 255]; }
function rgbHex(r, g, b) { return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1); }
function mixHex(a, b, t) { const A = hexRgb(a), B = hexRgb(b); return rgbHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }

// ── Pix: a tiny software pixel canvas. Every sprite in the game is drawn through this. ──
class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); this.em = []; }
  px(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = ci(c); return this; }
  get(x, y) { return (x >= 0 && y >= 0 && x < this.w && y < this.h) ? this.d[y * this.w + x] : 0; }
  has(x, y) { return this.get(x, y) !== 0; }
  clr(x, y, w = 1, h = 1) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const X = x + i, Y = y + j;
      if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = 0;
    }
    return this;
  }
  rect(x, y, w, h, c) {
    const v = ci(c); x |= 0; y |= 0;
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.d[j * this.w + i] = v;
    return this;
  }
  hl(x, y, w, c) { return this.rect(x, y, w, 1, c); }
  vl(x, y, h, c) { return this.rect(x, y, 1, h, c); }
  line(x0, y0, x1, y1, c) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
    return this;
  }
  ell(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const a = (x - cx) / rx, b = (y - cy) / ry;
        if (a * a + b * b <= 1) this.px(x, y, c);
      }
    return this;
  }
  map(rows, pal, ox = 0, oy = 0) {
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) {
      const c = pal[rows[j][i]]; if (c) this.px(ox + i, oy + j, c);
    }
    return this;
  }
  blit(src, dx, dy) {
    for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
      const v = src.d[j * src.w + i]; if (!v) continue;
      const X = dx + i, Y = dy + j;
      if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = v;
    }
    return this;
  }
  clone() { const q = new Pix(this.w, this.h); q.d.set(this.d); q.em = this.em.slice(); return q; }
  flipX() {
    const q = new Pix(this.w, this.h);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) q.d[j * this.w + (this.w - 1 - i)] = this.d[j * this.w + i];
    return q;
  }
  // Outline pass. Each outline pixel is tinted by the colours it hugs ("selective outline"),
  // so edges stay crisp but never flat black.
  outline(tint = 0.34, inkCol = PAL.ink) {
    const { w, h, d } = this, add = [];
    const [ir, ig, ib] = hexRgb(inkCol);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (d[i]) continue;
      let r = 0, g = 0, b = 0, n = 0;
      const nb = (k) => { const v = d[k]; if (v) { r += v & 255; g += (v >>> 8) & 255; b += (v >>> 16) & 255; n++; } };
      if (x > 0) nb(i - 1); if (x < w - 1) nb(i + 1); if (y > 0) nb(i - w); if (y < h - 1) nb(i + w);
      if (n) {
        r = r / n * tint * 0.55 + ir * (1 - tint); g = g / n * tint * 0.55 + ig * (1 - tint); b = b / n * tint * 0.6 + ib * (1 - tint);
        add.push(i, (0xff000000 | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0);
      }
    }
    for (let k = 0; k < add.length; k += 2) d[add[k]] = add[k + 1];
    return this;
  }
  canvas(scale = 1) {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    const g = c.getContext('2d'), id = g.createImageData(this.w, this.h);
    new Uint32Array(id.data.buffer).set(this.d); g.putImageData(id, 0, 0);
    if (scale === 1) return c;
    const s = document.createElement('canvas'); s.width = this.w * scale; s.height = this.h * scale;
    const sg = s.getContext('2d'); sg.imageSmoothingEnabled = false; sg.drawImage(c, 0, 0, s.width, s.height);
    return s;
  }
  url(scale = 1) { return this.canvas(scale).toDataURL(); }
}


// ═════════════════════════════ Part 2: trees, roads, lamp, people, cars, icons, bubbles, water, glow, clouds, gulls, UI frames ═════════════════════════════

// ───────────────────────── art: nature, roads, people, cars, icons, UI frames ─────────────────────────
const ST = PAL.stone, WD = PAL.wood, GL = PAL.glass;
const SPR = {};                                   // every finished sprite lands here
function spr(p, extra) { return Object.assign({ c: p.canvas(), w: p.w, h: p.h, p }, extra || {}); }

// ── trees ──────────────────────────────────────────────────────────────────────────────
function treeRound(L, o = {}) {
  const p = new Pix(22, 26), cx = 10.5, cy = 9.5;
  p.rect(9, 15, 4, 9, WD[1]); p.vl(9, 15, 9, WD[2]); p.vl(12, 15, 9, WD[0]);
  p.px(8, 23, WD[1]); p.px(13, 23, WD[0]); p.rect(9, 15, 4, 3, WD[0]);
  // canopy = overlapping clumps, each lit from the top-left
  const blobs = [[cx, cy, 8.2, 7.4], [cx + .5, cy - 3.5, 5.6, 4.8], [cx - 4.6, cy + 2.6, 5, 4.6], [cx + 4.8, cy + 2.8, 4.8, 4.4], [cx, cy + 4.2, 4.6, 3.6]];
  for (const b of blobs) {
    for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) {
      const a = (x - b[0]) / b[2], c = (y - b[1]) / b[3];
      if (a * a + c * c > 1) continue;
      const n = a * -0.55 + c * -0.8;
      let t = n > 0.58 ? 4 : n > 0.12 ? 3 : n > -0.5 ? 2 : 1;
      if (t === 4 && hash2(x, y, 7) < 0.22) t = 5;
      p.px(x, y, L[t]);
    }
  }
  if (o.dots) for (let i = 0; i < 16; i++) {       // blossoms / fruit
    const x = 3 + Math.floor(hash2(i, 1, 31) * 16), y = 2 + Math.floor(hash2(i, 2, 31) * 14);
    if (p.has(x, y)) p.px(x, y, o.dots[i % o.dots.length]);
  }
  p.outline(0.5, '#141c2e');
  return spr(p, { ax: 11, ay: 24, sh: [11, 23, 8, 3] });
}
function treePine(R) {
  const p = new Pix(18, 30), cx = 8.5;
  p.rect(8, 23, 2, 5, WD[1]); p.vl(9, 23, 5, WD[0]);
  const tiers = [[13, 11, 7.4], [7, 10, 5.6], [1, 9, 3.8]];
  tiers.forEach(([ty, th, hw], k) => {
    for (let j = 0; j < th; j++) {
      const w = 0.5 + (hw - 0.5) * (j / (th - 1));
      for (let x = Math.ceil(cx - w); x <= Math.floor(cx + w); x++) {
        const u = (x - cx) / hw;
        let t = u < -0.28 ? 3 : u < 0.3 ? 2 : 1;
        if (j === th - 1) { if ((x + k) % 2 === 0) continue; t = Math.max(1, t - 1); }
        if (j >= th - 3 && j < th - 1 && u > -0.1) t = Math.max(1, t - 1);
        if (u < -0.3 && j > 1 && j < th - 3 && hash2(x, ty + j, 5) < 0.3) t = 4;
        p.px(x, ty + j, R[t]);
      }
    }
  });
  p.px(8, 1, R[4]); p.px(7, 5, R[5]); p.px(6, 11, R[5]); p.px(5, 17, R[5]);
  p.outline(0.5, '#10182a');
  return spr(p, { ax: 9, ay: 28, sh: [9, 27, 7, 3] });
}
function bush(L, dots) {
  const p = new Pix(12, 10);
  for (const b of [[5.5, 5, 4.6, 3.6], [3.2, 5.8, 2.6, 2.4], [8, 5.6, 2.8, 2.6]])
    for (let y = 0; y < 10; y++) for (let x = 0; x < 12; x++) {
      const a = (x - b[0]) / b[2], c = (y - b[1]) / b[3];
      if (a * a + c * c > 1) continue;
      const n = a * -0.5 + c * -0.8;
      p.px(x, y, L[n > 0.45 ? 4 : n > 0 ? 3 : n > -0.55 ? 2 : 1]);
    }
  if (dots) { p.px(4, 4, dots); p.px(7, 6, dots); p.px(8, 3, dots); p.px(2, 6, dots); }
  p.outline(0.5, '#141c2e');
  return spr(p, { ax: 6, ay: 9, sh: [6, 8, 5, 2] });
}
function rock() {
  const p = new Pix(11, 9);
  p.ell(5, 4.6, 4.2, 3.2, ST[3]); p.ell(4.2, 3.8, 3, 2.2, ST[4]); p.hl(3, 2, 3, ST[5]); p.px(2, 3, ST[5]);
  p.hl(4, 7, 5, ST[2]); p.px(8, 6, ST[2]); p.px(6, 4, ST[2]); p.px(7, 5, ST[2]);
  p.outline(0.45);
  return spr(p, { ax: 5, ay: 8, sh: [6, 7, 4, 2] });
}

// ── roads: 16 auto-tiles from a 4-neighbour mask (N=1, E=2, S=4, W=8) ─────────────────
function roadTile(mask) {
  const p = new Pix(16, 16), A = PAL.asphalt;
  const N = mask & 1, E = mask & 2, S = mask & 4, W = mask & 8;
  const walk = (x, y) => {
    if (x < 0 || y < 0 || x > 15 || y > 15) return false;
    const l = x < 3, r = x > 12, t = y < 3, b = y > 12;
    return (l && !W) || (r && !E) || (t && !N) || (b && !S) || ((l || r) && (t || b));
  };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (walk(x, y)) {
      const kerb = !walk(x + 1, y) && x < 15 || !walk(x - 1, y) && x > 0 || !walk(x, y + 1) && y < 15 || !walk(x, y - 1) && y > 0;
      const horiz = (y < 3 || y > 12) && !(x < 3 || x > 12);
      const joint = horiz ? x % 4 === 1 : y % 4 === 1;
      p.px(x, y, kerb ? ST[3] : joint ? ST[4] : ST[5]);
    } else {
      const h = hash2(x, y, mask + 40);
      let c = h < 0.05 ? A[3] : h > 0.95 ? A[1] : A[2];
      if (walk(x, y - 1) || walk(x - 1, y)) c = A[0];           // kerb shadow
      p.px(x, y, c);
    }
  }
  const cnt = !!N + !!E + !!S + !!W, line = '#b9a868', zebra = '#c9cdd9';
  if (mask === 5 || mask === 1 || mask === 4) for (let y = 0; y < 16; y++) if (y % 8 >= 2 && y % 8 <= 5) p.rect(7, y, 2, 1, line);
  if (mask === 10 || mask === 2 || mask === 8) for (let x = 0; x < 16; x++) if (x % 8 >= 2 && x % 8 <= 5) p.rect(x, 7, 1, 2, line);
  if (cnt >= 3) {
    for (const x of [4, 5, 7, 8, 10, 11]) { if (N) p.rect(x, 0, 1, 3, zebra); if (S) p.rect(x, 13, 1, 3, zebra); }
    for (const y of [4, 5, 7, 8, 10, 11]) { if (W) p.rect(0, y, 3, 1, zebra); if (E) p.rect(13, y, 3, 1, zebra); }
  }
  // round the outer asphalt corners by one pixel
  if (!N && !W) p.px(3, 3, ST[3]); if (!N && !E) p.px(12, 3, ST[3]);
  if (!S && !W) p.px(3, 12, ST[3]); if (!S && !E) p.px(12, 12, ST[3]);
  return spr(p);
}

function lampPost() {
  const p = new Pix(7, 16), M = PAL.metal;
  p.map([
    ' kkk ',
    'kYYYk',
    ' yyy ',
    '  M  ', '  M  ', '  M  ', '  M  ', '  M  ', '  M  ', '  M  ', '  M  ', '  M  ',
    ' mMm ',
  ], { k: M[1], Y: PAL.warm[4], y: PAL.warm[2], M: M[2], m: M[1] }, 1, 1);
  p.outline(0.3);
  const e = new Pix(7, 16); e.rect(2, 2, 3, 1, PAL.warm[5]); e.rect(2, 3, 3, 1, PAL.warm[4]);
  return spr(p, { ax: 3, ay: 15, em: e.canvas(), sh: [4, 14, 2, 1] });
}

// ── citizens: 5×9 people, three walk frames, mixed skin / hair / shirt colours ────────
function citizen(skin, hair, shirt, pants) {
  const pal = { H: hair, S: skin, e: '#2a2238', B: shirt, a: mixHex(shirt, '#1c1830', 0.28), P: pants, s: mixHex(skin, '#5a2836', 0.25) };
  const head = ['HHHHH', 'HSSSH', 'SeSeS', 'sSSSs'], body = ['aBBBa', 'aBBBa', 'SBBBS'];
  const legs = [[' P P ', ' P P '], [' P P ', ' P   '], [' P P ', '   P ']];
  return legs.map((lg) => {
    const p = new Pix(7, 12);
    p.map(head.concat(body, lg), pal, 1, 2);
    p.outline(0.25);
    return spr(p, { ax: 3, ay: 11 });
  });
}

// ── cars: side view (flipped for the other way), front and back ───────────────────────
function carSprites(B) {
  const pal = { L: B[4], B: B[3], D: B[2], d: B[1], G: GL[1], g: GL[3], W: B[5] || B[4], k: '#1c1830', t: ST[2], h: PAL.warm[4], r: '#e0443f', c: ST[5] };
  const side = new Pix(15, 10).map([
    '   LLLLLL    ',
    '  LgGWWWgL   ',
    ' LLgGWWWgGLL ',
    'BBBBBBBBBBBBh',
    'cDDDDDDDDDDDD',
    ' kkt     kkt ',
  ], pal, 1, 2).outline(0.3);
  const down = new Pix(9, 12).map([
    ' LLLLL ',
    'BWWWWWB',
    'BWWWWWB',
    'BgggggB',
    'BGGGGGB',
    'BLLLLLB',
    'BBBBBBB',
    'hDDDDDh',
    'kDcccDk',
  ], pal, 1, 1).outline(0.3);
  const up = new Pix(9, 12).map([
    ' LLLLL ',
    'BLLLLLB',
    'BgggggB',
    'BGGGGGB',
    'BWWWWWB',
    'BWWWWWB',
    'BBBBBBB',
    'rDDDDDr',
    'kDdddDk',
  ], pal, 1, 1).outline(0.3);
  return { r: spr(side, { ax: 7, ay: 8 }), l: spr(side.flipX(), { ax: 7, ay: 8 }), d: spr(down, { ax: 4, ay: 10 }), u: spr(up, { ax: 4, ay: 10 }) };
}

// ── small icons (used in the world and in the HUD) ────────────────────────────────────
const ICON_MAPS = {
  coin: [
    '  oooo  ',
    ' oyyYYo ',
    'oyYYYYDo',
    'oyYdDYDo',
    'oYYdDYDo',
    'oYYYYDDo',
    ' oYDDDo ',
    '  oooo  '],
  pop: [
    '  HHHH  ',
    ' HHHHHH ',
    ' HSSSSH ',
    ' SeSSeS ',
    '  SSSS  ',
    ' BBBBBB ',
    'BBBBBBBB',
    'BbBBBBbB'],
  wheat: [
    '   Yy   ',
    '  yYYy  ',
    '  YyyY  ',
    '  yYYy  ',
    '  YyyY  ',
    '   Gg   ',
    '   G    ',
    '   G    '],
  wrench: [
    '     MM ',
    '    M  m',
    '    Mm m',
    '   MMMm ',
    '  MMm   ',
    ' MMm    ',
    'MMm     ',
    'Mm      '],
  wind: [
    '   ww   ',
    '     w  ',
    'wwwwww  ',
    '        ',
    'wwwwwww ',
    '       w',
    '     ww ',
    '        '],
  vault: [
    '  dddd  ',
    '   dd   ',
    '  GGGG  ',
    ' GYyYYG ',
    'GYYdDYYG',
    'GYYdDYYG',
    'GYYYYYYG',
    ' GGGGGG '],
  up: [
    '   aa   ',
    '  aAAa  ',
    ' aAAAAa ',
    'aaaAAaaa',
    '  aAAa  ',
    '  aAAa  ',
    '  aAAa  ',
    '  aaaa  '],
  lock: [
    '  mmmm  ',
    ' m    m ',
    ' m    m ',
    'oooooooo',
    'oYYYYYYo',
    'oYYddYYo',
    'oYYYYYYo',
    'oooooooo'],
  bolt: [
    '    yy  ',
    '   yY   ',
    '  yYY   ',
    ' yYYYYy ',
    '   YYy  ',
    '   Yy   ',
    '  Yy    ',
    '  y     '],
  star: [
    '   yy   ',
    '   YY   ',
    'yYYYYYYy',
    ' YYYYYY ',
    '  YYYY  ',
    ' YYDDYY ',
    ' YD  DY ',
    '        '],
  x: [
    'rr    rr',
    'rRr  rRr',
    ' rRrrRr ',
    '  rRRr  ',
    '  rRRr  ',
    ' rRrrRr ',
    'rRr  rRr',
    'rr    rr'],
  heart: [
    ' rr  rr ',
    'rRRrrRRr',
    'rRRRRRRr',
    'rRRRRRRr',
    ' rRRRRr ',
    '  rRRr  ',
    '   rr   ',
    '        '],
};
const ICON_PAL = {
  o: PAL.gold[0], Y: PAL.gold[3], y: PAL.gold[5], D: PAL.gold[2], d: PAL.gold[1], G: PAL.gold[1], g: PAL.grass[3],
  H: PAL.wood[1], S: '#f3c9a5', e: '#2a2238', B: PAL.blue[3], b: PAL.blue[2],
  M: PAL.metal[4], m: PAL.metal[2], w: PAL.water[4], a: PAL.teal[1], A: PAL.teal[4], r: PAL.red[1], R: PAL.red[3],
};
function icon(name, outline) {
  const p = new Pix(10, 10).map(ICON_MAPS[name], ICON_PAL, 1, 1);
  if (outline) p.outline(0.2);
  return p;
}

// Action bubble shown above a building that wants a click.
function bubble(iconName, bg, rim) {
  const p = new Pix(16, 18);
  p.rect(2, 1, 12, 12, bg); p.rect(1, 2, 14, 10, bg);
  p.hl(2, 1, 12, '#ffffff'); p.vl(1, 2, 10, '#ffffff');
  p.hl(2, 12, 12, rim); p.vl(14, 2, 10, rim);
  p.rect(7, 13, 3, 1, bg); p.px(8, 14, bg); p.px(9, 13, rim);
  p.blit(new Pix(8, 8).map(ICON_MAPS[iconName], ICON_PAL), 4, 3);
  p.outline(0.15);
  return spr(p, { ax: 8, ay: 17 });
}

// ── water sparkle, glow, particles ────────────────────────────────────────────────────
function waveFrames() {
  const W = PAL.water;
  return [[2, W[4]], [4, W[4]], [6, W[5]], [4, W[4]], [2, W[3]]].map(([len, c]) => {
    const p = new Pix(8, 2); p.hl(4 - (len >> 1), 0, len, c); if (len > 3) p.hl(5 - (len >> 1), 1, len - 3, W[3]);
    return p.canvas();
  });
}
function glowSprite(r, col) {
  const s = r * 2 + 1, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d'), id = g.createImageData(s, s), [cr, cg, cb] = hexRgb(col);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const d = Math.hypot(x - r, y - r) / r, k = (y * s + x) * 4;
    let a = d > 1 ? 0 : d > 0.78 ? 0.10 : d > 0.55 ? 0.22 : d > 0.32 ? 0.38 : 0.58;   // stepped, never blurry
    if (a && d > 0.3 && ((x + y) & 1) && d > 0.74) a *= 0.5;
    id.data[k] = cr; id.data[k + 1] = cg; id.data[k + 2] = cb; id.data[k + 3] = a * 255;
  }
  g.putImageData(id, 0, 0);
  return c;
}

// Drifting cloud shadows and a few gulls: cheap atmosphere over the whole map.
function cloudShadow(seed) {
  const r = mulberry32(seed), p = new Pix(150, 84);
  for (let i = 0; i < 7; i++) p.ell(30 + r() * 90, 26 + r() * 32, 18 + r() * 22, 11 + r() * 13, '#10142e');
  return p.canvas();
}
function birdFrames() {
  const pal = { W: '#ffffff', w: '#dde3ea', k: '#3a3558' };
  return [['w   w', ' w w ', '  W  '], ['     ', 'ww ww', '  W  '], ['     ', ' wWw ', 'w   w'], ['     ', 'ww ww', '  W  ']]
    .map(rows => new Pix(5, 3).map(rows, pal).canvas());
}

// ── UI frames: nine-slice panels and buttons, drawn here and handed to CSS ────────────
function frame9(cols) {            // cols: [outline, light, mid, dark, inner, fill]
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, cols[0]);
  p.rect(1, 1, 14, 14, cols[2]); p.hl(1, 1, 14, cols[1]); p.vl(1, 1, 14, cols[1]); p.hl(1, 14, 14, cols[3]); p.vl(14, 1, 14, cols[3]);
  p.rect(2, 2, 12, 12, cols[2]);
  p.rect(3, 3, 10, 10, cols[4]);
  p.rect(4, 4, 8, 8, cols[5]);
  for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]]) p.clr(x, y);
  for (const [x, y] of [[1, 1], [14, 1], [1, 14], [14, 14]]) p.px(x, y, cols[0]);
  return p;
}
function button9(R, pressed) {      // R: 6-step ramp
  const p = new Pix(12, 13), ink = '#15121f';
  const top = pressed ? 2 : 0;
  p.rect(0, top, 12, 13 - top, ink);
  p.rect(1, top + 1, 10, 11 - top, pressed ? R[2] : R[3]);
  if (!pressed) { p.hl(1, 1, 10, R[5]); p.hl(1, 2, 10, R[4]); p.rect(1, 9, 10, 3, R[1]); p.hl(1, 9, 10, R[2]); }
  else { p.hl(1, 3, 10, R[1]); p.hl(1, 11, 10, R[1]); }
  for (const [x, y] of [[0, top], [11, top], [0, 12], [11, 12]]) p.clr(x, y);
  return p;
}
function barSegment(R) {            // one tick of the tier progress bar
  const p = new Pix(6, 8);
  p.rect(0, 0, 5, 8, R[3]); p.hl(0, 0, 5, R[5]); p.hl(0, 1, 5, R[4]); p.rect(0, 6, 5, 2, R[2]); p.px(0, 0, R[4]); p.px(4, 7, R[1]);
  return p;
}


// ═════════════════════════════ Part 3: building helpers and every building ═════════════════════════════

// ───────────────────────── art: buildings (3/4 top-down, light from the top-left) ─────────────────────────
function win(p, x, y, w, h, o = {}) {
  const F = o.frame || WD[1];
  p.rect(x - 1, y - 1, w + 2, h + 2, F);
  p.rect(x, y, w, h, GL[2]);
  const m = Math.min(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (i + j < m - 1) p.px(x + i, y + j, GL[3]);
    else if (i + j > w + h - 3) p.px(x + i, y + j, GL[1]);
  }
  p.px(x, y, GL[4]);
  if (o.cross) { p.vl(x + (w >> 1), y, h, F); p.hl(x, y + (h >> 1), w, F); }
  if (o.vbar) p.vl(x + (w >> 1), y, h, F);
  if (o.sill !== false) p.hl(x - 1, y + h + 1, w + 2, o.sill || PAL.plaster[4]);
  p.em.push([x, y, w, h]);
}
function door(p, x, y, w, h, D, o = {}) {
  p.rect(x - 1, y - 1, w + 2, h + 1, o.frame || WD[0]);
  p.rect(x, y, w, h, D[2]);
  p.vl(x, y, h, D[3]); p.vl(x + w - 1, y, h, D[1]);
  if (w >= 5) { p.rect(x + 1, y + 1, w - 2, 2, GL[3]); p.px(x + 1, y + 1, GL[4]); p.em.push([x + 1, y + 1, w - 2, 2]); p.rect(x + 1, y + 4, w - 2, h - 5, D[1]); p.hl(x + 1, y + 4, w - 2, D[2]); }
  p.px(x + w - 2, y + (h >> 1) + 1, PAL.gold[4]);
}
function slab(p, x, y, w, h, R, seed) {           // shingled roof plane
  p.rect(x, y, w, h, R[2]);
  for (let j = 2; j < h; j += 3) p.hl(x, y + j, w, R[1]);
  for (let j = 0; j < h; j += 3) for (let i = 1 + ((j / 3) & 1) * 3; i < w - 2; i += 6)
    if (hash2(i, j, seed | 0) < 0.6) p.hl(x + i, y + j, 2, R[3]);
}
function plasterWall(p, x, y, w, h, P, seed) {
  p.rect(x, y, w, h, P[2]);
  p.rect(x, y, w, 2, P[1]);
  p.vl(x, y + 2, h - 2, P[3]);
  p.rect(x + w - 2, y, 2, h, P[1]);
  for (let j = 3; j < h - 1; j++) for (let i = 2; i < w - 3; i++) {
    const r = hash2(x + i, y + j, seed || 3);
    if (r < 0.03) p.hl(x + i, y + j, 2, P[3]); else if (r > 0.985) p.px(x + i, y + j, P[1]);
  }
}
function brickWall(p, x, y, w, h, B, seed) {
  p.rect(x, y, w, h, B[2]);
  for (let j = 0; j < h; j++) {
    const row = (j / 3) | 0;
    if (j % 3 === 2) { for (let i = 0; i < w; i++) if (hash2((i / 5) | 0, row, seed || 9) < 0.5) p.px(x + i, y + j, B[1]); }
    else for (let i = (row & 1) ? 2 : 0; i < w; i += 4) if (hash2(i, row, 11) < 0.3) p.px(x + i, y + j, B[1]);
  }
  for (let j = 0; j + 1 < h; j += 3) for (let i = ((j / 3) & 1) * 2; i + 3 <= w; i += 4)
    if (hash2(i, j, 13 + (seed | 0)) < 0.13) p.rect(x + i, y + j, 3, 2, B[3]);
  p.rect(x, y, w, 2, B[1]); p.rect(x + w - 2, y, 2, h, B[1]); p.vl(x, y + 2, h - 2, B[3]);
}
function stoneBase(p, x, y, w, S = ST) {
  p.hl(x, y, w, S[4]); p.hl(x, y + 1, w, S[3]);
  for (let i = 2; i < w; i += 5) p.px(x + i, y, S[3]);
  p.px(x, y, S[5]); p.rect(x + w - 2, y, 2, 2, S[2]);
}
function chimney(p, x, y, h, B = PAL.brick) {
  p.rect(x, y + 2, 5, h - 2, B[2]); p.vl(x, y + 2, h - 2, B[3]); p.vl(x + 4, y + 2, h - 2, B[1]);
  p.px(x + 2, y + 4, B[1]); p.px(x + 1, y + 6, B[1]); p.px(x + 3, y + 7, B[1]);
  p.rect(x - 1, y, 7, 2, ST[4]); p.hl(x - 1, y, 7, ST[5]); p.px(x + 5, y + 1, ST[2]);
  p.rect(x + 1, y, 3, 1, '#231d33');
}
// Front-gabled roof: the ridge runs away from the viewer, so both planes show.
function gableRoof(p, x0, x1, yTop, depth, R, o = {}) {
  const cL = (x0 + x1 - 1) / 2, cR = cL + 1, pitch = o.pitch || 2;
  const rise = (x) => Math.floor((x <= cL ? cL - x : x - cR) / pitch);
  for (let x = x0; x <= x1; x++) {
    const left = x <= cL, d = left ? cL - x : x - cR, yt = yTop + rise(x), yb = yt + depth - 1;
    for (let y = yt; y <= yb; y++) p.px(x, y, d % 3 === 2 ? (left ? R[2] : R[1]) : (left ? R[3] : R[2]));
    p.px(x, yt, left ? R[4] : R[3]);
    p.px(x, yb - 1, left ? R[2] : R[1]); p.px(x, yb, R[0]);
    if (o.fascia) p.px(x, yb + 1, o.fascia[left ? 1 : 0]);
  }
  for (let y = yTop; y < yTop + depth - 1; y++) { p.px(cL, y, R[5]); p.px(cR, y, R[4]); }
  const e = yTop + rise(x0);
  for (let y = e; y < e + depth; y++) { p.px(x0, y, R[4]); p.px(x1, y, R[0]); }
  return rise;
}
// Ground shadow: the footprint swept toward the bottom-right.
function sweepShadow(w, h, len, inset = 2) {
  const c = document.createElement('canvas'); c.width = w + len; c.height = h + Math.ceil(len / 2);
  const g = c.getContext('2d'); g.fillStyle = '#10142e';
  for (let i = 0; i <= len; i++) g.fillRect(inset + i, Math.floor(h * 0.45) + (i >> 1), w - inset * 2, Math.ceil(h * 0.55));
  return c;
}
function bspr(p, fw, fh, shLen, extra) {
  return spr(p, Object.assign({ fw, fh, ax: ((fw * TS - p.w) / 2) | 0, ay: fh * TS - p.h, shc: shLen ? sweepShadow(fw * TS, fh * TS, shLen) : null }, extra || {}));
}

// ── L1 cottage ────────────────────────────────────────────────────────────────────────
function cottage(v) {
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
function townhouse(v) {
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
function apartment(v) {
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
function glassWall(p, x, y, w, h, G, n, phase) {
  const ch = 4;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const t = j / h;
    let k = t < 0.28 ? 3 : t < 0.68 ? 2 : 1;
    const band = (i + j * 0.5 + (phase || 0)) % 30;
    if (band > 5 && band < 11) k++; else if (band > 13 && band < 15) k++;
    p.px(x + i, y + j, G[Math.min(5, k)]);
  }
  const cols = []; for (let k = 0; k <= n; k++) cols.push(Math.round(k * (w - 1) / n));
  for (let j = ch - 1; j < h; j += ch) p.hl(x, y + j, w, G[0]);
  for (const c of cols) p.vl(x + c, y, h, G[1]);
  p.vl(x, y, h, G[4]); p.vl(x + w - 1, y, h, G[0]);
  for (let j = 0; j + ch <= h; j += ch) for (let k = 0; k < n; k++) p.em.push([x + cols[k] + 1, y + j, cols[k + 1] - cols[k] - 1, ch - 1]);
}
function tower(v) {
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

// ── farm field: 4 growth stages × 3 crops ─────────────────────────────────────────────
const CROPS = [
  { name: 'Wheat', ramp: PAL.mustard, style: 'grain' },
  { name: 'Pumpkins', ramp: PAL.autumn, style: 'gourd' },
  { name: 'Lavender', ramp: PAL.purple, style: 'grain' },
];
function farm(crop, stage) {
  const p = new Pix(48, 42), S = PAL.soil, L = PAL.leaf, C = CROPS[crop].ramp, oy = 8;
  p.rect(2, oy + 2, 44, 29, S[2]);
  for (let j = 0; j < 29; j++) for (let i = 0; i < 44; i++) { const r = hash2(i, j, 71); if (r < 0.04) p.px(2 + i, oy + 2 + j, S[3]); else if (r > 0.975) p.px(2 + i, oy + 2 + j, S[1]); }
  for (let k = 0; k < 5; k++) {
    const base = oy + 5 + k * 5;
    p.hl(3, base + 1, 42, S[1]); p.hl(3, base + 2, 42, S[3]);
    if (stage === 1) for (let x = 4; x < 45; x += 3) { p.px(x, base, L[4]); if (hash2(x, k, 3) < 0.5) p.px(x + 1, base - 1, L[5]); }
    if (stage === 2) for (let x = 4; x < 45; x += 3) { p.px(x, base, L[2]); p.px(x, base - 1, L[4]); p.px(x + 1, base, L[3]); if (hash2(x, k, 4) < 0.5) p.px(x - 1, base - 1, L[5]); }
    if (stage === 3) {
      if (CROPS[crop].style === 'grain') {
        for (let x = 3; x < 45; x++) {
          const o = x & 1, tall = hash2(x, k, 5) < 0.3 ? 1 : 0;
          p.px(x, base, crop === 2 ? L[2] : C[1]); p.px(x, base - 1, crop === 2 ? L[3] : C[2]); p.px(x, base - 2, o ? C[3] : C[2]);
          p.px(x, base - 3, o ? C[5] : C[4]); if (tall) p.px(x, base - 4, C[5]);
        }
      } else {
        for (let x = 3; x < 45; x++) { p.px(x, base, L[2]); p.px(x, base - 1, hash2(x, k, 6) < 0.6 ? L[3] : L[4]); if (hash2(x, k, 8) < 0.3) p.px(x, base - 2, L[4]); }
        for (let x = 5 + (k & 1) * 3; x < 43; x += 7) { p.rect(x, base - 2, 3, 3, C[2]); p.rect(x, base - 2, 2, 2, C[3]); p.px(x, base - 2, C[4]); p.px(x + 1, base - 3, L[1]); }
      }
    }
  }
  // fence
  const post = (x, y) => { p.rect(x, y, 2, 4, WD[3]); p.px(x, y, WD[5]); p.px(x + 1, y + 3, WD[1]); };
  p.hl(1, oy + 1, 46, WD[4]); p.hl(1, oy + 2, 46, WD[2]);
  p.vl(1, oy + 2, 30, WD[4]); p.vl(2, oy + 3, 29, WD[2]); p.vl(46, oy + 2, 30, WD[2]); p.vl(45, oy + 3, 29, WD[3]);
  p.hl(1, oy + 31, 46, WD[4]); p.hl(1, oy + 32, 46, WD[2]);
  for (const x of [1, 12, 23, 34, 45]) { post(x, oy - 1); post(x, oy + 29); }
  p.clr(19, oy + 31, 3, 2);                                                  // gate gap
  // scarecrow
  p.vl(40, 11, 6, WD[1]);
  p.rect(39, 7, 3, 4, PAL.red[2]); p.hl(36, 8, 9, PAL.red[3]); p.px(35, 8, PAL.mustard[4]); p.px(45, 8, PAL.mustard[4]); p.px(35, 9, PAL.mustard[3]); p.px(45, 9, PAL.mustard[3]);
  p.rect(39, 4, 3, 3, PAL.plaster[3]); p.px(39, 5, '#2a2238'); p.px(41, 5, '#2a2238');
  p.hl(37, 3, 7, PAL.mustard[3]); p.rect(39, 1, 3, 2, PAL.mustard[4]); p.hl(39, 2, 3, PAL.red[2]);
  p.outline(0.4);
  return bspr(p, 3, 2, 0);
}

// ── workshop: sawtooth factory ────────────────────────────────────────────────────────
function workshop(broken) {
  const p = new Pix(48, 56), B = PAL.brick, M = PAL.metal, T = PAL.teal;
  brickWall(p, 2, 27, 45, 26, B, 5);
  stoneBase(p, 2, 51, 45);
  for (const x0 of [2, 17, 32]) for (let u = 0; u < 15; u++) {
    const x = x0 + u, r = u >> 1, yb = 18 - r, yf = 34 - r;
    for (let y = yb; y <= yf; y++) {
      let c = u < 2 ? M[1] : u < 4 ? M[2] : u >= 13 ? M[5] : u >= 10 ? M[4] : M[3];
      if ((y - yb) % 4 === 3 && u >= 2 && u < 13) c = M[2];
      p.px(x, y, c);
    }
    p.px(x, yb, M[5]); p.px(x, yf, M[1]); p.px(x, yf + 1, B[0]); p.px(x, yf + 2, B[1]);
  }
  // round gable windows + shop windows
  for (const x0 of [2, 17, 32]) { p.rect(x0 + 9, 31, 4, 4, B[0]); p.rect(x0 + 10, 32, 2, 2, GL[3]); p.px(x0 + 10, 32, GL[5]); p.em.push([x0 + 10, 32, 2, 2]); }
  win(p, 5, 41, 7, 5, { frame: B[0], cross: true, sill: ST[4] });
  win(p, 35, 41, 7, 5, { frame: B[0], cross: true, sill: ST[4] });
  // sliding door
  p.rect(18, 38, 13, 15, '#231d33'); p.rect(19, 39, 11, 14, T[2]);
  for (let x = 21; x < 30; x += 3) p.vl(x, 39, 14, T[1]);
  p.hl(19, 39, 11, T[4]); p.hl(19, 40, 11, T[3]); p.rect(19, 51, 11, 2, T[1]);
  p.rect(21, 42, 3, 2, GL[3]); p.rect(26, 42, 3, 2, GL[3]); p.em.push([21, 42, 3, 2], [26, 42, 3, 2]);
  p.rect(24, 46, 2, 2, PAL.gold[3]); p.px(24, 46, PAL.gold[5]);
  // pipe + crates
  p.vl(15, 32, 19, M[3]); p.vl(16, 32, 19, M[1]); p.hl(14, 36, 4, M[2]); p.hl(14, 46, 4, M[2]); p.rect(14, 40, 4, 2, PAL.red[3]); p.px(14, 40, PAL.red[4]);
  p.rect(41, 47, 5, 5, WD[3]); p.hl(41, 47, 5, WD[5]); p.line(41, 47, 45, 51, WD[1]); p.vl(45, 47, 5, WD[1]);
  p.rect(43, 44, 3, 3, WD[4]); p.hl(43, 44, 3, WD[5]); p.px(45, 46, WD[2]);
  // chimney stack
  p.rect(37, 3, 6, 21, B[2]); p.vl(37, 3, 21, B[3]); p.rect(41, 3, 2, 21, B[1]);
  p.rect(37, 6, 6, 2, PAL.white[3]); p.rect(41, 6, 2, 2, PAL.white[1]); p.rect(37, 10, 6, 2, PAL.white[3]); p.rect(41, 10, 2, 2, PAL.white[1]);
  p.px(39, 15, B[1]); p.px(38, 18, B[1]); p.px(40, 20, B[1]);
  p.rect(36, 1, 8, 2, ST[3]); p.hl(36, 1, 8, ST[5]); p.rect(38, 1, 4, 1, '#231d33');
  p.rect(43, 16, 2, 6, M[1]);
  p.hl(2, 53, 45, ST[4]);
  if (broken) { p.rect(21, 42, 3, 2, '#231d33'); p.rect(26, 42, 3, 2, '#231d33'); p.line(8, 41, 5, 45, B[0]); p.line(38, 41, 41, 45, B[0]); p.em = []; }
  p.outline();
  return bspr(p, 3, 2, 10, { smoke: [39, 0] });
}

// ── market ────────────────────────────────────────────────────────────────────────────
function awning(p, x, y, w, A, B) {
  for (let i = 0; i < w; i++) {
    const s = ((i / 3) | 0) % 2, c = s ? B : A;
    p.px(x + i, y, c[4]); p.vl(x + i, y + 1, 3, c[3]);
    p.vl(x + i, y + 4, 3, c[2]); if (i % 3 !== 2) p.px(x + i, y + 7, c[1]);
  }
}
function produce(p, x, y, w, cols) {
  p.rect(x, y + 1, w, 3, WD[2]); p.hl(x, y + 1, w, WD[4]); p.vl(x + w - 1, y + 1, 3, WD[1]);
  for (let i = 0; i < w - 1; i++) { p.px(x + i, y, cols[i % cols.length]); if (i % 2 === 0) p.px(x + i, y - 1, cols[(i + 1) % cols.length]); }
}
function market() {
  const p = new Pix(32, 40), W = PAL.white;
  p.rect(1, 10, 30, 28, ST[5]);
  for (let y = 13; y < 38; y += 4) p.hl(1, y, 30, ST[4]);
  for (let y = 10; y < 38; y++) for (let x = 1; x < 31; x++) if ((x + (((y - 10) / 4 | 0) & 1) * 3) % 6 === 0 && (y - 10) % 4 !== 3) p.px(x, y, ST[4]);
  p.hl(1, 37, 30, ST[3]); p.clr(1, 10); p.clr(30, 10); p.clr(1, 37); p.clr(30, 37);
  // back stall
  p.vl(3, 9, 12, WD[1]); p.vl(28, 9, 12, WD[1]);
  p.rect(4, 15, 24, 6, WD[3]); p.hl(4, 15, 24, WD[5]); p.hl(4, 16, 24, WD[4]); p.rect(4, 19, 24, 2, WD[2]); p.hl(3, 21, 26, ST[3]);
  for (let x = 6; x < 27; x += 7) p.vl(x, 17, 4, WD[2]);
  produce(p, 5, 11, 5, [PAL.autumn[2], PAL.autumn[3]]); produce(p, 11, 11, 5, [PAL.red[2], PAL.red[3]]);
  produce(p, 17, 11, 5, [PAL.leaf[3], PAL.leaf[4]]); produce(p, 23, 11, 4, [PAL.mustard[4], PAL.mustard[3]]);
  awning(p, 2, 2, 28, PAL.red, W);
  // front stall
  p.vl(17, 27, 8, WD[1]); p.vl(29, 27, 8, WD[1]);
  p.rect(18, 30, 11, 5, WD[3]); p.hl(18, 30, 11, WD[5]); p.rect(18, 33, 11, 2, WD[2]); p.hl(17, 35, 13, ST[3]);
  produce(p, 19, 27, 4, [PAL.purple[3], PAL.purple[4]]); produce(p, 24, 27, 4, [PAL.pink[3], PAL.white[4]]);
  awning(p, 16, 20, 14, PAL.blue, W);
  // crates, sacks, barrel
  p.rect(3, 27, 7, 6, WD[3]); p.hl(3, 27, 7, WD[5]); p.hl(3, 30, 7, WD[2]); p.vl(9, 27, 6, WD[1]); p.hl(3, 33, 8, ST[3]);
  p.rect(4, 23, 5, 4, WD[4]); p.hl(4, 23, 5, WD[5]); p.vl(8, 23, 4, WD[2]);
  p.px(5, 22, PAL.autumn[3]); p.px(6, 22, PAL.autumn[2]); p.px(7, 22, PAL.autumn[3]); p.px(6, 21, PAL.autumn[3]);
  p.rect(11, 29, 4, 6, WD[2]); p.hl(11, 29, 4, WD[4]); p.hl(11, 31, 4, PAL.metal[2]); p.hl(11, 33, 4, PAL.metal[2]); p.vl(14, 29, 6, WD[1]);
  p.outline();
  return bspr(p, 2, 2, 4);
}

// ── fountain (3 frames) ───────────────────────────────────────────────────────────────
function fountain(f) {
  const p = new Pix(32, 34), cx = 15.5, W = PAL.water, L = PAL.leaf;
  p.ell(cx, 18.5, 14.6, 13.6, ST[5]); p.ell(cx, 18.5, 12.4, 11.4, ST[4]); p.ell(cx, 18.5, 11.6, 10.6, ST[5]);
  for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4 + 0.39; p.px(cx + Math.cos(an) * 13.2, 18.5 + Math.sin(an) * 12.2, ST[4]); }
  for (const [bx, by, c] of [[3, 5, PAL.pink[3]], [28, 5, PAL.mustard[4]], [3, 31, PAL.mustard[4]], [28, 31, PAL.pink[3]]]) {
    p.ell(bx, by, 2.6, 2.2, L[2]); p.ell(bx - .5, by - .6, 1.6, 1.2, L[4]); p.px(bx - 1, by - 1, c); p.px(bx + 1, by, c);
  }
  p.ell(cx, 22.4, 10.6, 7.2, ST[2]); p.ell(cx, 21.4, 10.6, 7.2, ST[3]);
  p.ell(cx, 19.4, 10.6, 7.2, ST[6]); p.ell(cx, 19.8, 9.6, 6.4, ST[4]);
  p.ell(cx, 19.6, 8.6, 5.6, W[2]); p.ell(cx, 20.3, 8.2, 5, W[3]);
  const rr = 3 + f * 1.7;
  for (let a = 0; a < 40; a++) {
    const an = a / 40 * Math.PI * 2, x = Math.round(cx + Math.cos(an) * rr * 1.5), y = Math.round(20.6 + Math.sin(an) * rr * 0.9);
    if (p.get(x, y) === ci(W[3]) && (a + f) % 3) p.px(x, y, f === 2 ? W[4] : W[5]);
  }
  p.rect(14, 13, 4, 9, ST[4]); p.vl(14, 13, 9, ST[6]); p.vl(17, 13, 9, ST[2]);
  p.ell(cx, 13, 5, 2.4, ST[3]); p.ell(cx, 12.4, 5, 2.2, ST[6]); p.ell(cx, 12.5, 3.8, 1.3, W[4]);
  p.vl(15, 7 + (f % 2), 5, W[5]); p.vl(16, 8 - (f % 2), 4, W[4]); p.px(14, 8 + f % 2, W[5]); p.px(17, 7 + (f + 1) % 2, W[5]);
  for (let y = 13; y < 20; y++) { if ((y + f) % 3) { p.px(10, y, W[5]); p.px(21, y, W[5]); } if ((y + f + 1) % 3 === 0) { p.px(11, y, W[4]); p.px(20, y, W[4]); } }
  p.px(9, 20 + (f & 1), W[5]); p.px(22, 20 + ((f + 1) & 1), W[5]);
  p.outline();
  return bspr(p, 2, 2, 2);
}

// ── wind turbine: static tower + 12 rotor frames ──────────────────────────────────────
function turbineBase() {
  const p = new Pix(32, 64), W = PAL.white, M = PAL.metal, T = PAL.teal;
  p.rect(6, 47, 20, 15, ST[4]); p.hl(6, 47, 20, ST[5]); p.hl(6, 61, 20, ST[3]);
  for (let x = 10; x < 26; x += 5) p.vl(x, 48, 13, ST[3]);
  p.clr(6, 47); p.clr(25, 47); p.clr(6, 61); p.clr(25, 61);
  p.rect(19, 51, 5, 6, T[2]); p.hl(19, 51, 5, T[4]); p.vl(23, 51, 6, T[1]); p.px(21, 54, PAL.gold[4]); p.hl(19, 57, 6, ST[2]);
  for (let y = 15; y <= 57; y++) { p.hl(14, y, 3, W[3]); p.px(14, y, W[4]); p.px(16, y, W[1]); }
  p.rect(13, 54, 5, 4, W[3]); p.vl(13, 54, 4, W[4]); p.vl(17, 54, 4, W[1]); p.px(15, 56, M[1]); p.px(15, 57, M[1]); p.hl(12, 58, 8, ST[2]);
  p.hl(14, 30, 3, PAL.red[3]); p.hl(14, 31, 3, PAL.red[3]); p.px(16, 30, PAL.red[1]); p.px(16, 31, PAL.red[1]);
  p.rect(12, 10, 7, 6, W[3]); p.hl(12, 10, 7, W[4]); p.hl(12, 15, 7, W[1]); p.vl(18, 10, 6, W[1]); p.vl(12, 11, 4, W[4]);
  p.px(15, 9, '#ff5a5a'); p.em.push([15, 9, 1, 1, '#ff7a6a']);
  p.outline();
  return bspr(p, 2, 2, 3, { hub: [15, 13] });
}
function rotor(angle) {
  const p = new Pix(33, 33), W = PAL.white, c = 16;
  for (let k = 0; k < 3; k++) {
    const a = angle + k * Math.PI * 2 / 3, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    for (let t = 2; t <= 14.5; t += 0.5) {
      const x = c + dx * t, y = c + dy * t;
      if (t < 10.5) p.px(Math.round(x + nx * 0.9), Math.round(y + ny * 0.9), W[2]);
      p.px(Math.round(x), Math.round(y), t > 12 ? PAL.red[3] : W[4]);
    }
  }
  p.rect(c - 1, c - 1, 3, 3, PAL.metal[3]); p.px(c, c, PAL.metal[5]); p.px(c - 1, c - 1, PAL.metal[4]);
  p.outline(0.3, '#2a2c48');
  return spr(p);
}

// ── bank ──────────────────────────────────────────────────────────────────────────────
function bank() {
  const p = new Pix(48, 56), L = PAL.lime, Gd = PAL.gold, T = PAL.teal;
  p.rect(1, 1, 46, 26, L[3]); p.hl(1, 1, 46, L[5]); p.vl(1, 1, 26, L[4]); p.vl(46, 1, 26, L[1]);
  p.rect(3, 3, 42, 22, L[2]); p.hl(3, 3, 42, L[1]); p.vl(3, 3, 22, L[1]);
  p.ell(25.5, 13.4, 9.4, 6.8, L[0]);
  p.ell(23.5, 12, 9.4, 7, T[1]); p.ell(23.3, 11.4, 8.6, 6.2, T[3]); p.ell(22, 10.2, 6, 4, T[4]); p.ell(20.6, 8.8, 2.6, 1.5, T[5]);
  p.vl(23, 5, 13, T[2]); p.line(17, 7, 15, 13, T[2]); p.line(30, 7, 32, 13, T[1]);
  p.rect(23, 3, 2, 2, Gd[3]); p.px(23, 3, Gd[5]);
  // pediment
  for (let y = 17; y <= 27; y++) {
    const d = Math.floor((y - 17) * 1.75), xl = 23 - d, xr = 24 + d;
    p.px(xl - 1, y, L[1]); p.px(xr + 1, y, L[0]); p.hl(xl, y - 1, xr - xl + 1, L[1]);
    p.hl(xl, y, xr - xl + 1, L[4]);
  }
  for (let y = 17; y <= 27; y++) {
    const d = Math.floor((y - 17) * 1.75), xl = 23 - d, xr = 24 + d;
    p.rect(xl, y, 3, 1, L[5]); p.rect(xr - 2, y, 3, 1, L[5]); p.px(xr, y, L[3]);
    if (y > 19) { p.px(xl + 3, y, L[2]); p.px(xr - 3, y, L[2]); }
  }
  p.hl(22, 17, 4, L[5]); p.hl(5, 27, 38, L[2]);
  p.ell(23.5, 23.4, 2.6, 2.6, Gd[2]); p.ell(23.3, 23.1, 1.7, 1.7, Gd[3]); p.px(23, 22, Gd[5]);
  p.rect(2, 28, 44, 4, L[4]); p.hl(2, 28, 44, L[5]); p.hl(2, 30, 44, Gd[3]); p.hl(2, 31, 44, L[1]); p.rect(44, 28, 2, 4, L[2]);
  // colonnade
  p.rect(3, 32, 42, 17, '#3d3656'); p.rect(3, 32, 42, 2, '#2b2540');
  p.rect(20, 36, 8, 13, Gd[0]); p.rect(21, 37, 6, 12, Gd[2]); p.vl(21, 37, 12, Gd[4]); p.vl(26, 37, 12, Gd[1]); p.vl(24, 37, 12, Gd[1]); p.px(23, 43, Gd[5]); p.px(25, 43, Gd[5]);
  p.rect(21, 37, 6, 2, GL[3]); p.vl(24, 37, 2, Gd[1]); p.em.push([21, 37, 6, 2, 1]);
  for (const x of [8, 14, 32, 38]) { p.vl(x, 36, 10, GL[2]); p.px(x, 36, GL[4]); p.em.push([x, 36, 1, 10]); }
  for (const x of [4, 10, 16, 29, 35, 41]) {
    p.rect(x, 33, 3, 15, L[4]); p.vl(x, 33, 15, L[5]); p.vl(x + 2, 33, 15, L[2]);
    p.rect(x - 1, 32, 5, 1, L[5]); p.rect(x - 1, 48, 5, 1, L[3]);
  }
  p.rect(2, 49, 44, 2, L[4]); p.hl(2, 49, 44, L[5]); p.rect(1, 51, 46, 2, L[3]); p.hl(1, 51, 46, L[4]); p.hl(1, 53, 46, L[2]);
  p.outline();
  return bspr(p, 3, 2, 9);
}

// ── town hall ─────────────────────────────────────────────────────────────────────────
function townHall() {
  const p = new Pix(64, 88), R = PAL.slate, L = PAL.lime, Gd = PAL.gold, D = PAL.red;
  // main walls
  p.rect(3, 55, 58, 27, L[3]); p.rect(3, 55, 58, 2, L[1]); p.vl(3, 57, 25, L[4]); p.rect(59, 55, 2, 27, L[2]);
  p.hl(3, 67, 58, L[5]); p.hl(3, 68, 58, L[1]);
  stoneBase(p, 3, 80, 58);
  for (const x of [6, 13, 47, 54]) {
    p.rect(x - 1, 59, 6, 8, L[1]); p.rect(x, 60, 4, 6, GL[2]); p.hl(x + 1, 59, 2, GL[2]); p.px(x, 60, GL[4]); p.px(x + 1, 61, GL[3]); p.vl(x + 2, 60, 6, L[1]); p.em.push([x, 60, 4, 6]);
    p.hl(x - 1, 66, 6, L[5]);
    win(p, x, 71, 4, 6, { frame: L[1], sill: L[5], vbar: true });
  }
  // main roof
  p.rect(1, 33, 62, 6, R[3]); p.hl(1, 33, 62, R[4]); p.hl(1, 36, 62, R[2]);
  p.hl(1, 39, 62, R[5]);
  slab(p, 1, 40, 62, 14, R, 21); p.hl(1, 40, 62, R[3]); p.hl(1, 53, 62, R[1]); p.hl(1, 54, 62, R[0]);
  p.vl(1, 34, 21, L[5]); p.vl(62, 34, 21, L[2]); p.clr(1, 33); p.clr(62, 33);
  for (const x of [9, 51]) {                                                     // dormers
    p.rect(x, 43, 5, 6, L[3]); p.rect(x + 1, 45, 3, 3, GL[2]); p.px(x + 1, 45, GL[4]); p.em.push([x + 1, 45, 3, 3]);
    p.hl(x - 1, 43, 7, R[4]); p.hl(x, 42, 5, R[4]); p.hl(x - 1, 44, 7, R[0]); p.rect(x + 5, 45, 1, 4, R[1]);
  }
  // clock tower
  p.rect(25, 21, 14, 20, L[3]); p.vl(25, 21, 20, L[5]); p.rect(37, 21, 2, 20, L[2]); p.rect(25, 21, 14, 2, L[1]);
  p.ell(31.5, 28.5, 4.6, 4.6, Gd[1]); p.ell(31.5, 28.5, 3.9, 3.9, Gd[3]); p.ell(31.5, 28.5, 3, 3, PAL.white[4]);
  p.vl(31, 26, 3, '#231d33'); p.hl(32, 28, 2, '#231d33'); p.px(31, 28, D[2]);
  p.rect(29, 35, 6, 5, L[0]); p.hl(30, 34, 4, L[0]); p.hl(29, 36, 6, L[2]); p.hl(29, 38, 6, L[2]);
  for (let y = 11; y <= 19; y++) {
    const hw = y - 11;
    for (let x = 31 - hw; x <= 32 + hw; x++) p.px(x, y, x <= 31 ? ((y - 11) % 3 === 2 ? R[2] : R[3]) : ((y - 11) % 3 === 2 ? R[0] : R[1]));
    p.px(31 - hw, y, R[4]);
  }
  p.vl(31, 11, 9, R[5]); p.hl(23, 20, 18, R[0]); p.hl(23, 19, 18, R[2]); p.hl(23, 19, 9, R[3]);
  p.vl(31, 2, 9, PAL.metal[4]); p.px(31, 1, Gd[4]); p.px(32, 10, Gd[3]); p.px(30, 10, Gd[4]);
  // centre gable
  p.rect(22, 51, 20, 31, L[4]); p.vl(22, 51, 31, L[5]); p.rect(40, 51, 2, 31, L[2]);
  stoneBase(p, 22, 80, 20);
  const rise = gableRoof(p, 20, 43, 37, 14, R, { fascia: [L[2], L[5]] });
  for (let x = 22; x <= 41; x++) { const y0 = 37 + rise(x) + 15; p.px(x, y0, L[1]); p.px(x, y0 + 1, L[2]); }
  p.ell(31.5, 56.5, 2.6, 2.6, Gd[1]); p.ell(31.5, 56.5, 1.8, 1.8, Gd[3]); p.px(31, 56, Gd[5]);
  // balcony door + railing
  p.rect(28, 60, 8, 7, L[1]); p.rect(29, 61, 6, 6, GL[2]); p.hl(30, 60, 4, GL[2]); p.rect(29, 61, 2, 2, GL[4]); p.vl(31, 60, 7, L[1]); p.vl(32, 60, 7, L[1]); p.em.push([29, 61, 6, 6]);
  p.rect(25, 67, 14, 1, L[5]); p.rect(25, 68, 14, 2, L[2]); for (let x = 26; x < 39; x += 2) p.px(x, 68, L[5]);
  // entrance
  p.rect(27, 71, 10, 11, WD[0]); p.hl(28, 70, 8, WD[0]);
  p.rect(28, 72, 8, 10, D[2]); p.hl(29, 71, 6, D[2]); p.vl(28, 72, 10, D[3]); p.vl(35, 72, 10, D[1]); p.vl(31, 71, 11, D[1]); p.vl(32, 71, 11, D[3]);
  p.px(30, 77, Gd[4]); p.px(33, 77, Gd[4]); p.hl(29, 72, 2, Gd[3]); p.hl(33, 72, 2, Gd[3]);
  for (const x of [24, 38]) { p.rect(x, 70, 2, 12, L[5]); p.vl(x + 1, 70, 12, L[2]); p.hl(x - 1, 70, 4, L[5]); }
  p.px(23, 74, PAL.warm[4]); p.px(40, 74, PAL.warm[4]); p.em.push([23, 74, 1, 1, PAL.warm[5]], [40, 74, 1, 1, PAL.warm[5]]);
  // steps
  p.rect(22, 82, 20, 2, L[5]); p.hl(22, 83, 20, L[3]); p.rect(20, 84, 24, 2, L[4]); p.hl(20, 85, 24, L[2]); p.hl(19, 86, 26, L[2]);
  p.outline();
  return bspr(p, 4, 3, 12, { flag: [32, 2] });
}
function flagFrame(f) {
  const p = new Pix(12, 10), D = PAL.red;
  for (let x = 0; x < 9; x++) {
    const o = Math.round(Math.sin((x * 0.8) - f * 1.57) * (x / 8) * 1.3);
    p.vl(1 + x, 2 + o, 5, D[3]); p.px(1 + x, 2 + o, D[4]); p.px(1 + x, 6 + o, D[2]);
    if (x > 1 && x < 6) p.px(1 + x, 4 + o, PAL.gold[4]);
  }
  p.outline(0.3);
  return spr(p);
}

// ── build-bar minis (24×24) ───────────────────────────────────────────────────────────
function mini(kind) {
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


// ═════════════════════════════ Part 4: variants, night layer, shadows, the SPR registry, the sprite-sheet view ═════════════════════════════

// ───────────────────────── art: assemble every sprite once at boot ─────────────────────────
const SALMON = ['#70323f', '#a85355', '#d27e6d', '#ebab90', '#f8d2b8'];
const MINT = ['#2a5559', '#4a8778', '#80ba9c', '#b3d9b8', '#def1d5'];
const CONCRETE = ['#4b4a63', '#77768f', '#a7a8b9', '#cfd0da', '#eeeef2'];
const HOUSE_VARIANTS = {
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
const GLASS_SET = new Map();
for (const ramp of [PAL.glass, PAL.teal, PAL.purple]) ramp.forEach((c, i) => { if (!GLASS_SET.has(ci(c))) GLASS_SET.set(ci(c), ci(PAL.warm[i])); });

// Night layer: lit windows only. Two variants per sprite so neighbours differ.
function emissive(p, seed, frac) {
  const q = new Pix(p.w, p.h), pts = [];
  for (const [x, y, w, h, opt] of p.em) {
    if (opt === undefined && hash2(x * 7 + y * 3, seed, 91) > frac) continue;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (typeof opt === 'string') { q.px(x + i, y + j, opt); continue; }
      const m = GLASS_SET.get(p.get(x + i, y + j)); if (m) q.d[(y + j) * q.w + x + i] = m;
    }
    pts.push([x + w / 2, y + h / 2]);
  }
  return { c: q.canvas(), pts };
}
function lit(s) {
  if (s.p.em.length) s.emv = [emissive(s.p, 1, 0.62), emissive(s.p, 2, 0.62)];
  return s;
}
function ellShadow(s) {
  if (!s.sh) return s;
  const [cx, cy, rx, ry] = s.sh, p = new Pix(rx * 2 + 4, ry * 2 + 2);
  p.ell(rx + 1.5, ry + 0.5, rx + 1.5, ry, '#10142e');
  s.shc = p.canvas(); s.shx = cx - rx - s.ax + 1; s.shy = cy - ry - s.ay;
  return s;
}

function buildArt() {
  const LEAF2 = ['#143a45', '#1a5a4e', '#268052', '#3fa056', '#6cc05c', '#a6dc6c'];
  SPR.trees = [
    treeRound(PAL.leaf), treeRound(LEAF2), treePine(PAL.pine), treePine(PAL.pine),
    treeRound(PAL.pink, { dots: [PAL.pink[5], '#ffffff'] }), treeRound(PAL.autumn), treeRound(PAL.leaf, { dots: [PAL.red[3], PAL.red[4]] }),
  ].map(ellShadow);
  SPR.bush = [bush(PAL.leaf), bush(LEAF2, PAL.pink[3]), bush(PAL.leaf, PAL.mustard[4])].map(ellShadow);
  SPR.rock = ellShadow(rock());
  SPR.road = []; for (let m = 0; m < 16; m++) SPR.road.push(roadTile(m));
  SPR.lamp = ellShadow(lampPost());

  const skins = ['#f6d2b0', '#e8b58c', '#c98d67', '#99613f'], hairs = ['#3a2a36', '#6b4337', '#c9954f', '#f0d38a', '#8c2a3e', '#d9dce8', '#232846'];
  const shirts = [PAL.red[3], PAL.blue[3], PAL.teal[3], PAL.mustard[3], PAL.purple[3], PAL.pink[3], PAL.white[3], PAL.leaf[4], PAL.autumn[2], PAL.slate[4]];
  const pants = [PAL.blue[1], PAL.inkSoft, PAL.wood[1], PAL.metal[1], PAL.slate[2]];
  SPR.people = [];
  for (let i = 0; i < 20; i++) SPR.people.push(citizen(skins[i % 4], hairs[(i * 3 + 1) % 7], shirts[i % 10], pants[(i * 2) % 5]));
  SPR.cars = [PAL.red, PAL.blue, PAL.mustard, PAL.teal, PAL.white.concat('#ffffff'), PAL.purple, PAL.slate].map(carSprites);

  SPR.house = {};
  SPR.house[1] = HOUSE_VARIANTS[1].map(v => lit(cottage(v)));
  SPR.house[2] = HOUSE_VARIANTS[2].map(v => lit(townhouse(v)));
  SPR.house[3] = HOUSE_VARIANTS[3].map(v => lit(apartment(v)));
  SPR.house[4] = HOUSE_VARIANTS[4].map(v => lit(tower(v)));
  SPR.farm = CROPS.map((_, c) => [0, 1, 2, 3].map(s => farm(c, s)));
  SPR.workshop = lit(workshop(false)); SPR.workshopBroken = workshop(true);
  SPR.market = market();
  SPR.fountain = [0, 1, 2].map(fountain);
  SPR.turbine = lit(turbineBase());
  SPR.rotor = []; for (let i = 0; i < 12; i++) SPR.rotor.push(rotor(i * Math.PI * 2 / 36 - Math.PI / 2));
  SPR.bank = lit(bank());
  SPR.hall = lit(townHall());
  SPR.flag = [0, 1, 2, 3].map(flagFrame);

  SPR.bubble = {
    coin: bubble('coin', '#fff8e6', '#e6cf9c'), wheat: bubble('wheat', '#f1fbe4', '#bfe0a0'),
    wrench: bubble('wrench', '#ffd9d2', '#e08a80'), wrench2: bubble('wrench', '#ff8a78', '#c2453f'),
    wind: bubble('wind', '#e8f6ff', '#a9cfe8'), vault: bubble('vault', '#fff3c4', '#f0c860'),
  };
  SPR.icon = {}; for (const k in ICON_MAPS) SPR.icon[k] = spr(icon(k, true));
  SPR.wave = waveFrames();
  SPR.cloud = [11, 23, 37].map(cloudShadow); SPR.bird = birdFrames();
  SPR.glow = { s: glowSprite(7, '#ffd27a'), m: glowSprite(13, '#ffcf70'), l: glowSprite(22, '#ffc868'), red: glowSprite(5, '#ff6a5a') };
  SPR.mini = {}; for (const k of ['road', 'house', 'farm', 'workshop', 'market', 'fountain', 'turbine', 'bank', 'dozer']) SPR.mini[k] = mini(k);
}

// A contact sheet of everything above. Opened from the HUD so the art can be inspected.
function spriteSheet(scale, W = 420) {
  const groups = [
    ['Homes grow in four steps', [...SPR.house[1], ...SPR.house[2]]],
    ['', [...SPR.house[3], ...SPR.house[4]]],
    ['Civic and industry', [SPR.hall, SPR.bank, SPR.workshop, SPR.workshopBroken, SPR.market, ...SPR.fountain, SPR.turbine]],
    ['Farm stages and crops', [...SPR.farm[0], ...SPR.farm[1].slice(3), ...SPR.farm[2].slice(3)]],
    ['Nature, streets, people, traffic', [...SPR.trees, ...SPR.bush, SPR.rock, SPR.lamp, ...SPR.road.filter((_, i) => [5, 10, 15, 6, 7, 3].includes(i)),
      ...SPR.people.slice(0, 10).map(f => f[0]), ...SPR.cars.slice(0, 5).flatMap(c => [c.r, c.d, c.u]),
      ...Object.values(SPR.bubble), ...Object.values(SPR.icon)]],
  ];
  const pad = 6; let y = pad; const place = [];
  for (const [title, list] of groups) {
    if (title) { place.push({ title, y }); y += 12; }
    let x = pad, rowH = 0;
    for (const s of list) {
      if (x + s.w > W - pad) { x = pad; y += rowH + pad; rowH = 0; }
      place.push({ s, x, y }); x += s.w + pad; rowH = Math.max(rowH, s.h);
    }
    y += rowH + pad + 4;
  }
  const c = document.createElement('canvas'); c.width = W * scale; c.height = y * scale;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.fillStyle = PAL.grass[3]; g.fillRect(0, 0, c.width, c.height);
  for (let j = 0; j < y; j += 4) for (let i = (j / 4 & 1) * 4; i < W; i += 8) if (hash2(i, j, 3) < 0.2) { g.fillStyle = PAL.grass[4]; g.fillRect(i * scale, j * scale, scale * 2, scale); }
  let rowBase = 0;
  for (const pl of place) {
    if (pl.title) { g.fillStyle = PAL.grass[0]; g.fillRect(pad * scale, (pl.y + 8) * scale, (W - pad * 2) * scale, scale); pl.px = [pad * scale, (pl.y + 6) * scale]; continue; }
    g.drawImage(pl.s.c, pl.x * scale, pl.y * scale, pl.s.w * scale, pl.s.h * scale);
  }
  return { c, titles: place.filter(p => p.title) };
}


// ═════════════════════════════ Part 5: terrain: height field, forests, per-pixel ground chunks ═════════════════════════════

// ───────────────────────── world: terrain, forests, ground chunks ─────────────────────────
const SEED = 4242;
const T_DEEP = 0.385, T_WATER = 0.435, T_SHORE = 0.462, T_SAND = 0.492;
const WATER = 0, SAND = 1, GRASS = 2;
const terr = new Uint8Array(MAPW * MAPH);       // WATER / SAND / GRASS per tile
const tree = new Uint8Array(MAPW * MAPH);       // 0 = none, 1..7 tree kinds, 8..10 bushes, 11 rock
const road = new Uint8Array(MAPW * MAPH);
const occ = new Int32Array(MAPW * MAPH);        // building id per tile
const idx = (x, y) => y * MAPW + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < MAPW && y < MAPH;

function heightAt(tx, ty) {
  const nx = tx / MAPW * 2 - 1, ny = ty / MAPH * 2 - 1;
  const r = Math.pow(Math.pow(Math.abs(nx), 2.6) + Math.pow(Math.abs(ny), 2.6), 1 / 2.6);
  let h = fbm(tx / 30 + 11.3, ty / 30 + 4.7, SEED, 3) * 0.62 + 0.43 - 0.5 * Math.pow(r, 2.4);
  const cx = (tx - MAPW / 2) / 12, cy = (ty - MAPH / 2) / 12; h += 0.15 * Math.exp(-(cx * cx + cy * cy));
  const lx = (tx - (MAPW / 2 - 19)) / 8.5, ly = (ty - (MAPH / 2 + 15)) / 7; h -= 0.34 * Math.exp(-(lx * lx + ly * ly));   // a bay by the old town
  const px = (tx - (MAPW / 2 + 27)) / 5, py = (ty - (MAPH / 2 - 21)) / 6.5; h -= 0.26 * Math.exp(-(px * px + py * py));   // a pond out east
  return h;
}
const forestAt = (tx, ty) => fbm(tx / 10, ty / 10, SEED + 50, 2);

function genTerrain() {
  for (let ty = 0; ty < MAPH; ty++) for (let tx = 0; tx < MAPW; tx++) {
    const c = heightAt(tx + .5, ty + .5);
    let mn = c;
    for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1], [.5, 0], [.5, 1], [0, .5], [1, .5]]) mn = Math.min(mn, heightAt(tx + ox, ty + oy));
    terr[idx(tx, ty)] = c < T_SHORE ? WATER : mn < T_SAND + 0.003 ? SAND : GRASS;
  }
  for (let ty = 1; ty < MAPH - 1; ty++) for (let tx = 1; tx < MAPW - 1; tx++) {
    const i = idx(tx, ty); if (terr[i] !== GRASS) continue;
    const d = Math.hypot(tx - MAPW / 2, ty - MAPH / 2), f = forestAt(tx, ty), r = hash2(tx, ty, 77);
    const dens = d < 9 ? 0 : f > 0.6 ? 0.82 : f > 0.545 ? 0.4 : 0.03;
    if (r < dens) {
      const k = hash2(tx, ty, 78), piney = fbm(tx / 24, ty / 24, SEED + 90, 2) > 0.5;
      tree[i] = k < 0.035 ? 5 : k < 0.07 ? 6 : k < 0.1 ? 7 : piney ? (k < 0.75 ? 3 : 1) : (k < 0.55 ? 1 : k < 0.9 ? 2 : 4);
    } else if (r < dens + 0.035 && d > 5) tree[i] = hash2(tx, ty, 79) < 0.2 ? 11 : 8 + (hash2(tx, ty, 80) * 3 | 0);
  }
  const cx = MAPW >> 1, cy = MAPH >> 1;                                   // a few hand-placed trees around the old town
  for (const [x, y, k] of [[cx + 3, cy - 3, 1], [cx + 4, cy - 2, 5], [cx - 5, cy - 2, 2], [cx - 6, cy - 4, 1], [cx + 8, cy + 2, 7], [cx - 9, cy + 4, 3], [cx - 10, cy + 3, 3], [cx + 9, cy - 2, 2], [cx + 6, cy - 4, 4], [cx - 5, cy + 3, 9], [cx + 8, cy - 3, 10]])
    if (terr[idx(x, y)] === GRASS) tree[idx(x, y)] = k;
}

// Ground is painted per pixel from the height field, so coasts are smooth curves
// rather than tile stair-steps. Chunks are rendered lazily and cached.
const CH = 256, chunks = new Map();
let chunkBudget = 0;
function groundChunk(cx, cy) {
  const key = cx * 1000 + cy;
  let c = chunks.get(key);
  if (!c && chunkBudget > 0) { chunkBudget--; c = renderChunk(cx, cy); chunks.set(key, c); }
  return c;
}
function renderChunk(cx, cy) {
  const B = 2, N = CH + B * 2, S = 4, GN = CH / S + 3;
  const gh = new Float32Array(GN * GN), gt = new Float32Array(GN * GN), gf = new Float32Array(GN * GN);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const wx = cx * CH + (i - 1) * S, wy = cy * CH + (j - 1) * S;
    gh[j * GN + i] = heightAt(wx / TS, wy / TS);
    gt[j * GN + i] = fbm(wx / 100 + 3.1, wy / 100 + 8.2, SEED + 7, 2);
    gf[j * GN + i] = forestAt(wx / TS, wy / TS);
  }
  const samp = (a, x, y) => {
    const fx = x / S + 1, fy = y / S + 1, xi = fx | 0, yi = fy | 0, u = fx - xi, v = fy - yi, k = yi * GN + xi;
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + GN] * (1 - u) + a[k + GN + 1] * u) * v;
  };
  const cls = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = samp(gh, i - B, j - B);
    cls[j * N + i] = h < T_DEEP ? 0 : h < T_WATER ? 1 : h < T_SHORE ? 2 : h < T_SAND ? 3 : 4;
  }
  const G = PAL.grass.map(ci), W = PAL.water.map(ci), Sd = PAL.sand.map(ci);
  const img = new Uint32Array(CH * CH), tone = new Uint8Array(CH * CH);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
    const k = (y + B) * N + x + B, c = cls[k], wx = cx * CH + x, wy = cy * CH + y;
    const up = cls[k - N], dn = cls[k + N], lf = cls[k - 1], rt = cls[k + 1];
    let col;
    if (c === 0) col = W[1];
    else if (c === 1) col = (up === 0 || lf === 0) ? W[2] : W[2];
    else if (c === 2) {
      col = W[3];
      if (up >= 3 || dn >= 3 || lf >= 3 || rt >= 3) col = W[5];
      else if (cls[k - 2 * N] >= 3 || cls[k + 2 * N] >= 3 || cls[k - 2] >= 3 || cls[k + 2] >= 3) col = W[4];
    } else if (c === 3) {
      const r = hash2(wx, wy, 21);
      col = r < 0.035 ? Sd[3] : r > 0.985 ? Sd[1] : Sd[2];
      if (up <= 2 || dn <= 2 || lf <= 2 || rt <= 2) col = Sd[1];
      else if (up === 4 || cls[k - 2 * N] === 4) col = Sd[1];
    } else {
      const t = samp(gt, x, y), f = samp(gf, x, y);
      let tn = t > 0.57 ? 4 : t < 0.43 ? 2 : 3;
      if (f > 0.6 && tn > 2) tn--;
      if (dn < 4 || cls[k + 2 * N] < 4) tn = 1;
      else if (up < 4) tn = Math.min(5, tn + 1);
      tone[y * CH + x] = tn; col = G[tn];
    }
    img[y * CH + x] = col;
  }
  // small decals: grass tufts, flowers, pebbles
  const put = (x, y, v) => { if (x >= 0 && y >= 0 && x < CH && y < CH) img[y * CH + x] = v; };
  const tn = (x, y) => (x >= 0 && y >= 0 && x < CH && y < CH) ? tone[y * CH + x] : 0;
  const FL = [ci('#fdf6e3'), ci(PAL.mustard[4]), ci(PAL.pink[3]), ci(PAL.blue[4]), ci(PAL.red[3])];
  for (let ty = 0; ty < CH / TS; ty++) for (let tx = 0; tx < CH / TS; tx++) {
    const gx = cx * (CH / TS) + tx, gy = cy * (CH / TS) + ty;
    const meadow = fbm(gx / 7, gy / 7, SEED + 33, 2);
    for (let n = 0; n < 4; n++) {
      const x = tx * TS + (hash2(gx, gy, 100 + n) * 14 | 0), y = ty * TS + 2 + (hash2(gx, gy, 110 + n) * 13 | 0), t0 = tn(x, y), r = hash2(gx, gy, 120 + n);
      if (t0 < 2 || tn(x + 2, y) !== t0 || tn(x + 1, y - 1) !== t0 || tn(x, y + 1) !== t0) continue;
      if (meadow > 0.58 && r < 0.6) {
        const fc = FL[(hash2(gx >> 1, gy >> 1, 130) * 5 + n * 0.6) % 5 | 0];
        if (r < 0.2 && tn(x - 1, y) === t0 && tn(x + 1, y) === t0) { put(x - 1, y, fc); put(x + 1, y, fc); put(x, y - 1, fc); put(x, y + 1, fc); put(x, y, FL[1] === fc ? FL[4] : FL[1]); put(x, y + 2, G[t0 - 1]); }
        else { put(x, y, fc); put(x, y + 1, G[t0 - 1]); }
      }
      else if (r < 0.45) { put(x, y, G[t0 + 1]); put(x + 1, y - 1, G[t0 + 1]); put(x + 2, y, G[t0 + 1]); }
      else if (r < 0.7) { put(x, y, G[t0 - 1]); put(x + 1, y, G[t0 - 1]); put(x + 1, y - 1, G[t0 + 1 > 5 ? 5 : t0 + 1]); }
    }
  }
  const c = document.createElement('canvas'); c.width = c.height = CH;
  const g = c.getContext('2d'), id = g.createImageData(CH, CH);
  new Uint32Array(id.data.buffer).set(img); g.putImageData(id, 0, 0);
  return c;
}


// ═════════════════════════════ Part 6: renderer: layers, shadows, y-sort, particles, day and night, overlays ═════════════════════════════

// ───────────────────────── render: camera, layers, lighting ─────────────────────────
const cv = document.getElementById('game');
const ctx = cv.getContext('2d', { alpha: false });
const shadowCv = document.createElement('canvas'), sctx = shadowCv.getContext('2d');
const cam = { x: MAPW * TS / 2, y: MAPH * TS / 2 - 4, z: 3 };
const view = { ox: 0, oy: 0, x0: 0, y0: 0, x1: 0, y1: 0 };
const hover = { sx: -1, sy: -1, wx: 0, wy: 0, on: false };
const ZOOMS = [1, 2, 3, 4, 5, 6, 8];
let VW = 2, VH = 2, DPR = 1, bubbleRects = [], firstFrames = 3;
const WAVE_T = 0.9;

function resize() {
  DPR = Math.max(1, window.devicePixelRatio || 1);
  const w = Math.max(2, Math.round(cv.clientWidth * DPR)), h = Math.max(2, Math.round(cv.clientHeight * DPR));
  if (w !== VW || h !== VH) { VW = w; VH = h; cv.width = w; cv.height = h; shadowCv.width = w; shadowCv.height = h; }
}
function clampCam() { cam.x = clamp(cam.x, 40, MAPW * TS - 40); cam.y = clamp(cam.y, 40, MAPH * TS - 40); }
function screenToWorld(sx, sy) { return [(sx * DPR - view.ox) / cam.z, (sy * DPR - view.oy) / cam.z]; }
onScreen = (wx, wy) => wx > view.x0 - 24 && wx < view.x1 + 24 && wy > view.y0 - 24 && wy < view.y1 + 40;

// time of day → tint colour and "how much night"
const SKY = [[0, '#ffd9c2'], [0.06, '#ffffff'], [0.58, '#ffffff'], [0.66, '#ffc79e'], [0.72, '#b58ad0'], [0.78, '#5a66b8'], [0.93, '#5a66b8'], [0.97, '#a989c9'], [1, '#ffd9c2']];
function skyTint(d) {
  for (let i = 1; i < SKY.length; i++) if (d <= SKY[i][0]) return mixHex(SKY[i - 1][1], SKY[i][1], (d - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]));
  return '#ffffff';
}
function nightAmt(d) { return d < 0.66 ? 0 : d < 0.78 ? (d - 0.66) / 0.12 : d < 0.93 ? 1 : (1 - d) / 0.07; }

// pooled draw list, y-sorted every frame
const DL = []; let dln = 0;
function dpush(y, s, sx, sy, b, k) {
  let o = DL[dln]; if (!o) o = DL[dln] = {};
  dln++; o.y = y; o.s = s; o.sx = sx; o.sy = sy; o.b = b; o.k = k;
}

// outlined pixel text, cached per string
const textCache = new Map();
function textSprite(txt, col, fz) {
  const key = txt + col + fz; let c = textCache.get(key);
  if (c) return c;
  if (textCache.size > 300) textCache.clear();
  const fs = 56 / 3 * fz, font = fs + 'px "Jersey 10", monospace';
  ctx.save(); ctx.font = font; const w = Math.ceil(ctx.measureText(txt).width / fz) * fz + 4 * fz; ctx.restore();
  c = document.createElement('canvas'); c.width = w; c.height = 15 * fz;
  const g = c.getContext('2d'); g.font = font; g.textBaseline = 'alphabetic';
  g.lineJoin = 'miter'; g.miterLimit = 3; g.lineWidth = 2 * fz; g.strokeStyle = '#1c1830';
  g.strokeText(txt, 2 * fz, 12 * fz); g.fillStyle = '#1c1830'; g.fillText(txt, 2 * fz, 13 * fz);
  g.fillStyle = col; g.fillText(txt, 2 * fz, 12 * fz);
  textCache.set(key, c);
  return c;
}

function render(dt) {
  const z = cam.z;
  const ox = Math.round(VW / 2 - cam.x * z), oy = Math.round(VH / 2 - cam.y * z);
  view.ox = ox; view.oy = oy; view.x0 = -ox / z; view.y0 = -oy / z; view.x1 = (VW - ox) / z; view.y1 = (VH - oy) / z;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = PAL.water[1]; ctx.fillRect(0, 0, VW, VH);
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, VW, VH); sctx.imageSmoothingEnabled = false; sctx.fillStyle = '#10142e';
  const night = nightAmt(G.day);

  // ground
  chunkBudget = firstFrames > 0 ? 99 : 2; if (firstFrames > 0) firstFrames--;
  const nCh = MAPW * TS / CH;
  for (let cy = Math.max(0, Math.floor(view.y0 / CH)); cy <= Math.min(nCh - 1, Math.floor(view.y1 / CH)); cy++)
    for (let cx = Math.max(0, Math.floor(view.x0 / CH)); cx <= Math.min(nCh - 1, Math.floor(view.x1 / CH)); cx++) {
      const c = groundChunk(cx, cy);
      if (c) ctx.drawImage(c, ox + cx * CH * z, oy + cy * CH * z, CH * z, CH * z);
    }

  const tx0 = Math.max(0, Math.floor(view.x0 / TS) - 3), tx1 = Math.min(MAPW - 1, Math.floor(view.x1 / TS) + 3);
  const ty0 = Math.max(0, Math.floor(view.y0 / TS) - 2), ty1 = Math.min(MAPH - 1, Math.floor(view.y1 / TS) + 3);
  dln = 0;
  // water sparkle, roads, trees, lamps
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const k = ty * MAPW + tx;
    if (terr[k] === WATER) {
      const h = hash2(tx, ty, 9);
      if (h < 0.22 && z > 1) {
        const f = Math.floor((G.t * WAVE_T + h * 40) % 7);
        if (f < 5) ctx.drawImage(SPR.wave[f], ox + (tx * TS + ((h * 977) % 8 | 0)) * z, oy + (ty * TS + ((h * 331) % 13 | 0)) * z, 8 * z, 2 * z);
      }
      continue;
    }
    if (road[k]) {
      const m = roadMask(tx, ty);
      ctx.drawImage(SPR.road[m].c, ox + tx * TS * z, oy + ty * TS * z, TS * z, TS * z);
      if ((m === 5 || m === 10) && (tx * 3 + ty * 5) % 4 === 0 && z > 1) {
        const s = SPR.lamp, lx = m === 5 ? tx * TS + 1 : tx * TS + 8, ly = m === 5 ? ty * TS + 9 : ty * TS + 2;
        dpush(ly, s, lx - s.ax, ly - s.ay, null, 'lamp');
        sctx.drawImage(s.shc, ox + (lx + s.shx) * z, oy + (ly + s.shy) * z, s.shc.width * z, s.shc.height * z);
      }
      continue;
    }
    const t = tree[k];
    if (t) {
      const s = t <= 7 ? SPR.trees[t - 1] : t <= 10 ? SPR.bush[t - 8] : SPR.rock;
      const wx = tx * TS + 8 + ((hash2(tx, ty, 14) * 7 | 0) - 3), wy = ty * TS + 13 + (hash2(tx, ty, 15) * 3 | 0);
      dpush(wy, s, wx - s.ax, wy - s.ay, null, 't');
      if (z > 1) sctx.drawImage(s.shc, ox + (wx + s.shx) * z, oy + (wy + s.shy) * z, s.shc.width * z, s.shc.height * z);
    }
  }
  // buildings
  for (const b of G.blds) {
    const d = BT[b.type], s = spriteOf(b), wx = b.x * TS + s.ax, wy = b.y * TS + s.ay;
    if (wx > view.x1 + 30 || wx + s.w < view.x0 - 30 || wy > view.y1 + 16 || (b.y + d.fh) * TS < view.y0 - 16) continue;
    dpush((b.y + d.fh) * TS - (b.type === 'farm' ? 6 : 0), s, wx, wy, b, 'b');
    if (s.shc) sctx.drawImage(s.shc, ox + b.x * TS * z, oy + b.y * TS * z, s.shc.width * z, s.shc.height * z);
    if (z > 1) emitFx(b, s, wx, wy, dt);
  }
  // townsfolk and traffic
  for (const w of peeps) {
    if (!onScreen(w.x, w.y)) continue;
    const fr = SPR.people[w.spr][w.stuck ? 0 : 1 + (Math.floor(G.t * 7 + w.ph) & 1)];
    dpush(w.y + 1, fr, Math.round(w.x) - fr.ax, Math.round(w.y) - fr.ay, w, 'p');
    sctx.fillRect(ox + (Math.round(w.x) - 2) * z, oy + (Math.round(w.y) - 1) * z, 5 * z, 2 * z);
  }
  for (const w of cars) {
    if (!onScreen(w.x, w.y)) continue;
    const set = SPR.cars[w.spr], fr = w.dir === 0 ? set.u : w.dir === 1 ? set.r : w.dir === 2 ? set.d : set.l;
    dpush(w.y + 2, fr, Math.round(w.x) - fr.ax, Math.round(w.y) - fr.ay, w, 'c');
    sctx.fillRect(ox + (Math.round(w.x) - fr.ax + 2) * z, oy + (Math.round(w.y) - 2) * z, (fr.w - 2) * z, 4 * z);
  }
  // shadows in one pass, so overlaps never double-darken
  ctx.globalAlpha = 0.27 * (1 - night * 0.45); ctx.drawImage(shadowCv, 0, 0); ctx.globalAlpha = 1;

  // y-sorted objects
  DL.length = dln; DL.sort((a, b) => a.y - b.y || a.sx - b.sx);
  for (let i = 0; i < dln; i++) {
    const o = DL[i], s = o.s, sx = ox + o.sx * z, sy = oy + o.sy * z;
    if (o.k !== 'b') { ctx.drawImage(s.c, sx, sy, s.w * z, s.h * z); continue; }
    const b = o.b, age = G.t - b.born, w = s.w * z, h = s.h * z;
    if (age < 0.4) {                                  // pop-in when placed or upgraded
      const k = age / 0.4 - 1, e = 1 + 2.70158 * k * k * k + 1.70158 * k * k, nh = Math.round(h * (0.55 + 0.45 * e)), nw = Math.round(w * (1.12 - 0.12 * e));
      ctx.drawImage(s.c, sx + ((w - nw) >> 1), sy + h - nh, nw, nh);
    } else ctx.drawImage(s.c, sx, sy, w, h);
    if (b.type === 'turbine') { const r = SPR.rotor[Math.floor(b.rot || 0) % 12]; ctx.drawImage(r.c, sx + (s.hub[0] - 16) * z, sy + (s.hub[1] - 16) * z, 33 * z, 33 * z); }
    else if (b.type === 'hall') { const f = SPR.flag[Math.floor(G.t * 6) % 4]; ctx.drawImage(f.c, sx + s.flag[0] * z, sy + (s.flag[1] - 1) * z, f.w * z, f.h * z); }
  }

  // particles
  for (const p of parts) {
    const k = p.t / p.life, px = ox + Math.round(p.x) * z, py = oy + Math.round(p.y) * z;
    if (p.kind === 'smoke') {
      ctx.globalAlpha = k < 0.55 ? 0.8 : 0.8 * (1 - (k - 0.55) / 0.45);
      ctx.fillStyle = p.dark ? (k < 0.4 ? '#4b5069' : '#6a7189') : (k < 0.3 ? '#f4f7f9' : k < 0.65 ? '#dde3ea' : '#b8c0cf');
      const sz = p.big ? (k < 0.15 ? 2 : k < 0.75 ? 3 : 2) : (k < 0.2 ? 1 : k < 0.7 ? 2 : 1);
      if (sz === 3) { ctx.fillRect(px - z, py, 3 * z, z); ctx.fillRect(px, py - z, z, 3 * z); }
      else ctx.fillRect(px, py, sz * z, sz * z);
    } else if (p.kind === 'dust') { ctx.globalAlpha = 0.9 * (1 - k); ctx.fillStyle = k < 0.5 ? '#e6d9bd' : '#cdbda3'; const sz = k < 0.5 ? 2 : 1; ctx.fillRect(px, py, sz * z, sz * z); }
    else if (p.kind === 'coin') { ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; ctx.fillStyle = '#b56a1c'; ctx.fillRect(px - z, py - z, 4 * z, 4 * z); ctx.fillStyle = '#f9c846'; ctx.fillRect(px, py, 2 * z, 2 * z); ctx.fillStyle = '#fff8c9'; ctx.fillRect(px, py, z, z); }
    else if (p.kind === 'conf') { ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; ctx.fillStyle = p.col; ctx.fillRect(px, py, (Math.floor(p.t * 12) & 1 ? 2 : 1) * z, 2 * z); }
    else { ctx.globalAlpha = 1 - k; ctx.fillStyle = k < 0.5 ? '#fff8c9' : '#f9c846'; ctx.fillRect(px, py, z, z); }
  }
  ctx.globalAlpha = 1;

  // sky life: cloud shadows slide over everything, gulls cross the map
  if (night < 0.9) {
    const span = MAPW * TS + 500, hgt = MAPH * TS;
    ctx.globalAlpha = 0.085 * (1 - night);
    for (let i = 0; i < 8; i++) {
      const c = SPR.cloud[i % 3], wx = Math.round((i * 613 + G.t * (4 + (i % 3) * 1.6)) % span) - 250, wy = Math.round((i * 397 + Math.sin(i * 2.1) * 90 + hgt) % hgt) - 30;
      if (wx > view.x1 || wx + 150 < view.x0 || wy > view.y1 || wy + 84 < view.y0) continue;
      ctx.drawImage(c, ox + wx * z, oy + wy * z, 150 * z, 84 * z);
    }
    ctx.globalAlpha = 1 - night;
    for (let f = 0; f < 5; f++) {
      const bx = (f * 911 + G.t * (26 + f * 3)) % span - 250, by = (f * 523 + hgt - G.t * (5 + f)) % hgt;
      if (bx > view.x1 + 40 || bx < view.x0 - 40 || by > view.y1 + 40 || by < view.y0 - 60) continue;
      for (let k = 0; k < 3 + (f % 3); k++) {
        const x = Math.round(bx - k * 7 - (k % 2) * 3), y = Math.round(by + (k % 2 ? k * 4 : -k * 3) + Math.sin(G.t * 1.3 + k) * 1.5);
        ctx.fillStyle = 'rgba(16,20,46,0.22)'; ctx.fillRect(ox + (x + 4) * z, oy + (y + 22) * z, 3 * z, z);
        ctx.drawImage(SPR.bird[Math.floor(G.t * 7 + k * 1.3 + f) & 3], ox + x * z, oy + y * z, 5 * z, 3 * z);
      }
    }
    ctx.globalAlpha = 1;
  }

  // day / night grade, then everything that glows
  const tint = skyTint(G.day);
  if (tint !== '#ffffff') { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = tint; ctx.fillRect(0, 0, VW, VH); ctx.globalCompositeOperation = 'source-over'; }
  if (night > 0.02) {
    ctx.globalAlpha = night;
    for (let i = 0; i < dln; i++) {
      const o = DL[i], s = o.s;
      if (o.k === 'b' && s.emv) { const e = s.emv[o.b.id & 1]; ctx.drawImage(e.c, ox + o.sx * z, oy + o.sy * z, s.w * z, s.h * z); }
      else if (o.k === 'lamp') ctx.drawImage(s.em, ox + o.sx * z, oy + o.sy * z, s.w * z, s.h * z);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < dln; i++) {
      const o = DL[i], s = o.s;
      if (o.k === 'b' && s.emv) {
        const e = s.emv[o.b.id & 1], many = e.pts.length > 9;
        ctx.globalAlpha = night * (many ? 0.34 : 0.5);
        if (many) { const g = SPR.glow.l; for (let q = 0; q < 3; q++) ctx.drawImage(g, ox + (o.sx + s.w / 2 - 22) * z, oy + (o.sy + s.h * (0.3 + q * 0.26) - 22) * z, 45 * z, 45 * z); }
        else { const g = SPR.glow.s; for (const [px, py] of e.pts) ctx.drawImage(g, ox + (o.sx + Math.round(px) - 7) * z, oy + (o.sy + Math.round(py) - 7) * z, 15 * z, 15 * z); }
      } else if (o.k === 'lamp') { ctx.globalAlpha = night * 0.7; ctx.drawImage(SPR.glow.m, ox + (o.sx + 3 - 13) * z, oy + (o.sy + 4 - 13) * z, 27 * z, 27 * z); }
      else if (o.k === 'c') {
        const [dx, dy] = DIRS[o.b.dir]; ctx.globalAlpha = night * 0.6;
        ctx.drawImage(SPR.glow.s, ox + (Math.round(o.b.x) + dx * 8 - 7) * z, oy + (Math.round(o.b.y) - 3 + dy * 7 - 7) * z, 15 * z, 15 * z);
      }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  drawOverlays(z, ox, oy);
}

// chimney smoke, sparks on broken workshops, gust streaks
function emitFx(b, s, wx, wy, dt) {
  if (s.smoke && !b.broken) {
    b.sm = (b.sm || Math.random()) - dt;
    if (b.sm <= 0) {
      const big = b.type === 'workshop';
      b.sm = big ? (b.oc > 0 ? 0.1 : 0.2) : 0.8 + Math.random() * 0.7;
      parts.push({ x: wx + s.smoke[0] + (big ? Math.random() * 2 - 1 : 0), y: wy + s.smoke[1], vx: (Math.random() - .5) * 4, vy: -8 - Math.random() * 5, t: 0, life: big ? 2.8 : 2, kind: 'smoke', big, g: 0 });
    }
  }
  if (b.broken) {
    b.sm = (b.sm || 0) - dt;
    if (b.sm <= 0) {
      b.sm = 0.16;
      parts.push({ x: wx + 20 + Math.random() * 10, y: wy + 40, vx: (Math.random() - .5) * 6, vy: -10 - Math.random() * 6, t: 0, life: 2.2, kind: 'smoke', big: true, dark: true, g: 0 });
      if (Math.random() < 0.5) parts.push({ x: wx + 8 + Math.random() * 32, y: wy + 36 + Math.random() * 10, vx: (Math.random() - .5) * 50, vy: -30 - Math.random() * 30, t: 0, life: 0.5, kind: 'spark', g: 220 });
    }
  }
  if (b.type === 'turbine' && b.gust > 0 && Math.random() < dt * 14) parts.push({ x: wx + Math.random() * 30, y: wy + Math.random() * 28, vx: 50 + Math.random() * 30, vy: 0, t: 0, life: 0.35, kind: 'spark', g: 0 });
  if (b.oc > 0 && Math.random() < dt * 6) parts.push({ x: wx + Math.random() * s.w, y: wy + 10 + Math.random() * 30, vx: 0, vy: -20, t: 0, life: 0.5, kind: 'spark', g: 0 });
}

// selection, placement ghost, bubbles, floating numbers
function tileRect(x, y, w, h, z, ox, oy, col, a) {
  ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(ox + x * TS * z, oy + y * TS * z, w * TS * z, h * TS * z); ctx.globalAlpha = 1;
}
function brackets(x0, y0, x1, y1, z, ox, oy, col) {
  const L = 5 * z, t = z; ctx.fillStyle = col;
  for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
    const px = ox + cx * z, py = oy + cy * z;
    ctx.fillRect(sx > 0 ? px : px - L, sy > 0 ? py : py - t, L, t);
    ctx.fillRect(sx > 0 ? px : px - t, sy > 0 ? py : py - L, t, L);
  }
}
function ghostTile() {
  const d = BT[G.tool]; return [Math.floor(hover.wx / TS - (d.fw - 1) / 2), Math.floor(hover.wy / TS - (d.fh - 1) / 2)];
}
function drawOverlays(z, ox, oy) {
  const pulse = Math.round(Math.sin(G.t * 5) * 0.5 + 0.5);
  if (G.sel) {
    const b = G.sel, d = BT[b.type];
    if (d.radius) { const r = d.radius; tileRect(b.x - r, b.y - r, d.fw + r * 2, d.fh + r * 2, z, ox, oy, '#7ccdec', 0.14); brackets((b.x - r) * TS, (b.y - r) * TS, (b.x + d.fw + r) * TS, (b.y + d.fh + r) * TS, z, ox, oy, '#cdf4f6'); }
    brackets(b.x * TS - 2 - pulse, b.y * TS - 2 - pulse, (b.x + d.fw) * TS + 2 + pulse, (b.y + d.fh) * TS + 2 + pulse, z, ox, oy, '#1c1830');
    brackets(b.x * TS - 1 - pulse, b.y * TS - 1 - pulse, (b.x + d.fw) * TS + 1 + pulse, (b.y + d.fh) * TS + 1 + pulse, z, ox, oy, '#fff8c9');
  }
  if (G.tool && hover.on) {
    if (G.tool === 'dozer') {
      const tx = Math.floor(hover.wx / TS), ty = Math.floor(hover.wy / TS), b = pickBuilding(hover.wx, hover.wy);
      if (b && b.type !== 'hall') { const d = BT[b.type]; tileRect(b.x, b.y, d.fw, d.fh, z, ox, oy, '#e0443f', 0.4); brackets(b.x * TS - 1, b.y * TS - 1, (b.x + d.fw) * TS + 1, (b.y + d.fh) * TS + 1, z, ox, oy, '#ff8a78'); }
      else if (inMap(tx, ty)) { tileRect(tx, ty, 1, 1, z, ox, oy, '#e0443f', road[idx(tx, ty)] || tree[idx(tx, ty)] ? 0.45 : 0.15); }
    } else {
      const d = BT[G.tool], [gx, gy] = ghostTile(), ok = canPlace(G.tool, gx, gy) && G.coins >= costOf(G.tool);
      if (d.radius && ok) { const r = d.radius; tileRect(gx - r, gy - r, d.fw + r * 2, d.fh + r * 2, z, ox, oy, '#7ccdec', 0.16); brackets((gx - r) * TS, (gy - r) * TS, (gx + d.fw + r) * TS, (gy + d.fh + r) * TS, z, ox, oy, '#cdf4f6'); }
      tileRect(gx, gy, d.fw, d.fh, z, ox, oy, ok ? '#a6f0c0' : '#e0443f', 0.42);
      const s = G.tool === 'road' ? SPR.road[inMap(gx, gy) ? roadMask(gx, gy) : 0] : G.tool === 'house' ? SPR.house[1][0] : G.tool === 'farm' ? SPR.farm[0][1] : G.tool === 'fountain' ? SPR.fountain[0] : SPR[G.tool];
      ctx.globalAlpha = ok ? 0.8 : 0.4;
      const ax = s.ax !== undefined && G.tool !== 'road' ? s.ax : 0, ay = s.ay !== undefined && G.tool !== 'road' ? s.ay : 0;
      ctx.drawImage(s.c, ox + (gx * TS + ax) * z, oy + (gy * TS + ay) * z, s.w * z, s.h * z);
      if (G.tool === 'turbine') ctx.drawImage(SPR.rotor[0].c, ox + (gx * TS + ax + s.hub[0] - 16) * z, oy + (gy * TS + ay + s.hub[1] - 16) * z, 33 * z, 33 * z);
      ctx.globalAlpha = 1;
      brackets(gx * TS - 1, gy * TS - 1, (gx + d.fw) * TS + 1, (gy + d.fh) * TS + 1, z, ox, oy, ok ? '#eafff0' : '#ff8a78');
    }
  }
  // action bubbles
  bubbleRects.length = 0;
  const bz = Math.max(2, z);
  for (let i = 0; i < dln; i++) {
    const o = DL[i]; if (o.k !== 'b') continue;
    const a = actionOf(o.b); if (!a) continue;
    const s = o.s, name = a === 'wrench' && (G.t * 2.5 | 0) & 1 ? 'wrench2' : a, bs = SPR.bubble[name];
    const bob = Math.round(Math.sin(G.t * 3.2 + o.b.id * 1.7) * 1.4);
    const bx = ox + Math.round((o.sx + s.w / 2) * z - 8 * bz), by = oy + (o.sy + (o.b.type === 'farm' ? 14 : 4) + bob) * z - 14 * bz;
    ctx.drawImage(bs.c, bx, by, bs.w * bz, bs.h * bz);
    bubbleRects.push({ b: o.b, x: bx - 4 * bz, y: by - 4 * bz, w: (bs.w + 8) * bz, h: (bs.h + 8) * bz });
  }
  // floating numbers
  const fz = z <= 1 ? 1 : z <= 3 ? 2 : 3;
  for (const f of floaters) {
    if (!onScreen(f.x, f.y)) continue;
    const k = f.t / f.life, rise = (1 - Math.pow(1 - k, 3)) * 16, c = textSprite(f.txt, f.col, fz);
    const iw = f.icon ? 11 * fz : 0, x = ox + Math.round(f.x * z - (c.width + iw) / 2), y = oy + Math.round((f.y - rise) * z) - 10 * fz;
    ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    if (f.icon) { const ic = SPR.icon[f.icon]; ctx.drawImage(ic.c, x, y + 3 * fz, 10 * fz, 10 * fz); }
    ctx.drawImage(c, x + iw, y);
  }
  ctx.globalAlpha = 1;
}

// topmost building under a world point (uses real sprite pixels, so towers pick correctly)
function pickBuilding(wx, wy) {
  let best = null, by = -1;
  for (const b of G.blds) {
    const d = BT[b.type], s = spriteOf(b), lx = Math.floor(wx - b.x * TS - s.ax), ly = Math.floor(wy - b.y * TS - s.ay);
    if (lx < 0 || ly < 0 || lx >= s.w || ly >= s.h) continue;
    const inFoot = wx >= b.x * TS && wx < (b.x + d.fw) * TS && wy >= b.y * TS && wy < (b.y + d.fh) * TS;
    if (!inFoot && !s.p.has(lx, ly)) continue;
    const base = (b.y + d.fh) * TS; if (base > by) { by = base; best = b; }
  }
  return best;
}

// ── minimap and the day dial ──
const MINI_COL = { house: '#f28f5a', farm: '#e8a935', workshop: '#a34b43', market: '#ee82a0', fountain: '#7ccdec', turbine: '#f4f7f9', bank: '#f9c846', hall: '#ffffff' };
function drawMinimap(c) {
  const g = c.getContext('2d'), id = g.createImageData(MAPW, MAPH), d = new Uint32Array(id.data.buffer);
  const Gc = PAL.grass.map(ci), col = {}; for (const k in MINI_COL) col[k] = ci(MINI_COL[k]);
  for (let i = 0; i < d.length; i++) {
    const t = terr[i];
    d[i] = road[i] ? ci('#9aa3b5') : occ[i] ? col[G.byId.get(occ[i]).type] : t === WATER ? ci(PAL.water[2]) : t === SAND ? ci(PAL.sand[2]) : tree[i] && tree[i] < 8 ? Gc[1] : Gc[3];
  }
  g.putImageData(id, 0, 0);
}
function drawDial(c) {
  const p = new Pix(46, 20), d = G.day, n = nightAmt(d);
  const top = mixHex(mixHex('#7bb0e6', '#ffb38a', clamp(1 - Math.abs(d - 0.66) / 0.08, 0, 1) * 0.8 + clamp(1 - d / 0.06, 0, 1) * 0.6), '#232846', n);
  const low = mixHex(mixHex('#b3d8f4', '#ffd9a8', clamp(1 - Math.abs(d - 0.66) / 0.09, 0, 1) + clamp(1 - d / 0.07, 0, 1) * 0.8), '#3c3f78', n);
  p.rect(0, 0, 46, 9, top); p.rect(0, 9, 46, 11, low); p.rect(0, 7, 46, 2, mixHex(top, low, 0.5));
  if (n > 0.3) for (let i = 0; i < 12; i++) p.px(2 + (hash2(i, 3, 8) * 42 | 0), 1 + (hash2(i, 4, 8) * 11 | 0), i % 3 ? '#b3d8f4' : '#ffffff');
  const sunT = d / 0.72, moonT = ((d - 0.72 + 1) % 1) / 0.28;
  if (d < 0.74) { const x = 3 + sunT * 40, y = 15 - Math.sin(sunT * Math.PI) * 12; p.ell(x, y, 3.2, 3.2, '#ffe680'); p.ell(x - .5, y - .5, 1.8, 1.8, '#fff8c9'); }
  if (d > 0.7 || d < 0.02) { const x = 3 + moonT * 40, y = 15 - Math.sin(moonT * Math.PI) * 11; p.ell(x, y, 2.8, 2.8, '#e4fafc'); p.ell(x + 1.4, y - 0.8, 2, 2, top); }
  const sk = mixHex('#3d874f', '#1b2444', n * 0.85), bl = mixHex('#465583', '#151a36', n * 0.8);
  p.rect(0, 17, 46, 3, sk);
  for (const [x, w, h] of [[3, 4, 4], [8, 3, 7], [12, 5, 5], [19, 4, 10], [24, 3, 6], [28, 5, 8], [35, 3, 4], [39, 5, 6]]) { p.rect(x, 18 - h, w, h, bl); if (n > 0.4) { p.px(x + 1, 18 - h + 2, '#ffd66e'); if (h > 5) p.px(x + w - 2, 18 - h + 4, '#ffd66e'); } }
  const g = c.getContext('2d'); g.putImageData(new ImageData(new Uint8ClampedArray(p.d.buffer), 46, 20), 0, 0);
}
