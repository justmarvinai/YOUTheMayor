// Nature: trees, bushes and rocks.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { hash2 } from '../../core/rng';
import { type Ramp, ST, WD } from '../palette';
import { Pix } from '../pix';
import { type Sprite, spr } from '../sprite';

// ── trees ──────────────────────────────────────────────────────────────────────────────
export function treeRound(L: Ramp, o: { dots?: readonly string[] } = {}): Sprite {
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
export function treePine(R: Ramp): Sprite {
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
export function bush(L: Ramp, dots?: string): Sprite {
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
export function rock(): Sprite {
  const p = new Pix(11, 9);
  p.ell(5, 4.6, 4.2, 3.2, ST[3]); p.ell(4.2, 3.8, 3, 2.2, ST[4]); p.hl(3, 2, 3, ST[5]); p.px(2, 3, ST[5]);
  p.hl(4, 7, 5, ST[2]); p.px(8, 6, ST[2]); p.px(6, 4, ST[2]); p.px(7, 5, ST[2]);
  p.outline(0.45);
  return spr(p, { ax: 5, ay: 8, sh: [6, 7, 4, 2] });
}
