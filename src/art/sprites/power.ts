// Power: the wind turbine, a static tower plus rotor frames.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { PAL, ST } from '../palette';
import { Pix } from '../pix';
import { bspr, type Sprite, spr } from '../sprite';

// ── wind turbine: static tower + 12 rotor frames ──────────────────────────────────────
export function turbineBase(): Sprite {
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
export function rotor(angle: number): Sprite {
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
