// Building helpers: windows, doors, walls, roofs, awnings. Every building is assembled from these.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { hash2 } from '../core/rng';
import { GL, PAL, type Ramp, ST, WD } from './palette';
import type { Pix } from './pix';

export interface WinOpts {
  frame?: string;
  /** Glazing bars: a cross, or one vertical bar. */
  cross?: boolean;
  vbar?: boolean;
  /** Sill colour, or false for no sill. */
  sill?: string | false;
}

// ───────────────────────── art: buildings (3/4 top-down, light from the top-left) ─────────────────────────
export function win(p: Pix, x: number, y: number, w: number, h: number, o: WinOpts = {}): void {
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
export function door(p: Pix, x: number, y: number, w: number, h: number, D: Ramp, o: { frame?: string } = {}): void {
  p.rect(x - 1, y - 1, w + 2, h + 1, o.frame || WD[0]);
  p.rect(x, y, w, h, D[2]);
  p.vl(x, y, h, D[3]); p.vl(x + w - 1, y, h, D[1]);
  if (w >= 5) { p.rect(x + 1, y + 1, w - 2, 2, GL[3]); p.px(x + 1, y + 1, GL[4]); p.em.push([x + 1, y + 1, w - 2, 2]); p.rect(x + 1, y + 4, w - 2, h - 5, D[1]); p.hl(x + 1, y + 4, w - 2, D[2]); }
  p.px(x + w - 2, y + (h >> 1) + 1, PAL.gold[4]);
}
export function slab(p: Pix, x: number, y: number, w: number, h: number, R: Ramp, seed: number): void {           // shingled roof plane
  p.rect(x, y, w, h, R[2]);
  for (let j = 2; j < h; j += 3) p.hl(x, y + j, w, R[1]);
  for (let j = 0; j < h; j += 3) for (let i = 1 + ((j / 3) & 1) * 3; i < w - 2; i += 6)
    if (hash2(i, j, seed | 0) < 0.6) p.hl(x + i, y + j, 2, R[3]);
}
export function plasterWall(p: Pix, x: number, y: number, w: number, h: number, P: Ramp, seed?: number): void {
  p.rect(x, y, w, h, P[2]);
  p.rect(x, y, w, 2, P[1]);
  p.vl(x, y + 2, h - 2, P[3]);
  p.rect(x + w - 2, y, 2, h, P[1]);
  for (let j = 3; j < h - 1; j++) for (let i = 2; i < w - 3; i++) {
    const r = hash2(x + i, y + j, seed || 3);
    if (r < 0.03) p.hl(x + i, y + j, 2, P[3]); else if (r > 0.985) p.px(x + i, y + j, P[1]);
  }
}
export function brickWall(p: Pix, x: number, y: number, w: number, h: number, B: Ramp, seed: number): void {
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
export function stoneBase(p: Pix, x: number, y: number, w: number, S: Ramp = ST): void {
  p.hl(x, y, w, S[4]); p.hl(x, y + 1, w, S[3]);
  for (let i = 2; i < w; i += 5) p.px(x + i, y, S[3]);
  p.px(x, y, S[5]); p.rect(x + w - 2, y, 2, 2, S[2]);
}
export function chimney(p: Pix, x: number, y: number, h: number, B: Ramp = PAL.brick): void {
  p.rect(x, y + 2, 5, h - 2, B[2]); p.vl(x, y + 2, h - 2, B[3]); p.vl(x + 4, y + 2, h - 2, B[1]);
  p.px(x + 2, y + 4, B[1]); p.px(x + 1, y + 6, B[1]); p.px(x + 3, y + 7, B[1]);
  p.rect(x - 1, y, 7, 2, ST[4]); p.hl(x - 1, y, 7, ST[5]); p.px(x + 5, y + 1, ST[2]);
  p.rect(x + 1, y, 3, 1, '#231d33');
}
// Front-gabled roof: the ridge runs away from the viewer, so both planes show.
export function gableRoof(p: Pix, x0: number, x1: number, yTop: number, depth: number, R: Ramp, o: { pitch?: number; fascia?: readonly [string, string] } = {}): (x: number) => number {
  const cL = (x0 + x1 - 1) / 2, cR = cL + 1, pitch = o.pitch || 2;
  const rise = (x: number): number => Math.floor((x <= cL ? cL - x : x - cR) / pitch);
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

// Curtain wall of a glass tower: n columns of panes with a diagonal sky reflection.
export function glassWall(p: Pix, x: number, y: number, w: number, h: number, G: Ramp, n: number, phase?: number): void {
  const ch = 4;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const t = j / h;
    let k = t < 0.28 ? 3 : t < 0.68 ? 2 : 1;
    const band = (i + j * 0.5 + (phase || 0)) % 30;
    if (band > 5 && band < 11) k++; else if (band > 13 && band < 15) k++;
    p.px(x + i, y + j, G[Math.min(5, k)]);
  }
  const cols: number[] = []; for (let k = 0; k <= n; k++) cols.push(Math.round(k * (w - 1) / n));
  for (let j = ch - 1; j < h; j += ch) p.hl(x, y + j, w, G[0]);
  for (const c of cols) p.vl(x + c, y, h, G[1]);
  p.vl(x, y, h, G[4]); p.vl(x + w - 1, y, h, G[0]);
  for (let j = 0; j + ch <= h; j += ch) for (let k = 0; k < n; k++) p.em.push([x + cols[k] + 1, y + j, cols[k + 1] - cols[k] - 1, ch - 1]);
}

// Striped shop awning, alternating two ramps every 3 px.
export function awning(p: Pix, x: number, y: number, w: number, A: Ramp, B: Ramp): void {
  for (let i = 0; i < w; i++) {
    const s = ((i / 3) | 0) % 2, c = s ? B : A;
    p.px(x + i, y, c[4]); p.vl(x + i, y + 1, 3, c[3]);
    p.vl(x + i, y + 4, 3, c[2]); if (i % 3 !== 2) p.px(x + i, y + 7, c[1]);
  }
}
// A crate of fruit or vegetables on a stall.
export function produce(p: Pix, x: number, y: number, w: number, cols: readonly string[]): void {
  p.rect(x, y + 1, w, 3, WD[2]); p.hl(x, y + 1, w, WD[4]); p.vl(x + w - 1, y + 1, 3, WD[1]);
  for (let i = 0; i < w - 1; i++) { p.px(x + i, y, cols[i % cols.length]); if (i % 2 === 0) p.px(x + i, y - 1, cols[(i + 1) % cols.length]); }
}
