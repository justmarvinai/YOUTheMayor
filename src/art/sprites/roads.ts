// Roads and street furniture.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { hash2 } from '../../core/rng';
import { PAL, ST } from '../palette';
import { Pix } from '../pix';
import { type Sprite, spr } from '../sprite';

// ── roads: 16 auto-tiles from a 4-neighbour mask (N=1, E=2, S=4, W=8) ─────────────────
export function roadTile(mask: number): Sprite {
  const p = new Pix(16, 16), A = PAL.asphalt;
  const N = mask & 1, E = mask & 2, S = mask & 4, W = mask & 8;
  const walk = (x: number, y: number): boolean => {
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
      let c: string = h < 0.05 ? A[3] : h > 0.95 ? A[1] : A[2];
      if (walk(x, y - 1) || walk(x - 1, y)) c = A[0];           // kerb shadow
      p.px(x, y, c);
    }
  }
  const cnt = +!!N + +!!E + +!!S + +!!W, line = '#b9a868', zebra = '#c9cdd9';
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

export function lampPost(): Sprite {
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
  return spr(p, { ax: 3, ay: 15, emp: e, sh: [4, 14, 2, 1] });
}
