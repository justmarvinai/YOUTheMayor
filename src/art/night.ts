// The night layer: lit windows only, built from the light rectangles a sprite registered in `p.em`.
// Ported unchanged from the art reference (docs/art/art-reference.js, part 4).
import { ci } from '../core/color';
import { hash2 } from '../core/rng';
import { PAL, type Ramp } from './palette';
import { Pix } from './pix';
import { Emissive, type Sprite } from './sprite';

// Glass colours and the warm colour each one becomes when the light is on.
const GLASS_SET = new Map<number, number>();
for (const ramp of [PAL.glass, PAL.teal, PAL.purple] as Ramp[])
  ramp.forEach((c, i) => {
    if (!GLASS_SET.has(ci(c))) GLASS_SET.set(ci(c), ci(PAL.warm[i] as string));
  });

/** One night variant: about `frac` of the ordinary windows are lit, chosen by hash from `seed`. */
export function emissive(p: Pix, seed: number, frac: number): Emissive {
  const q = new Pix(p.w, p.h);
  const pts: [number, number][] = [];
  for (const [x, y, w, h, opt] of p.em) {
    if (opt === undefined && hash2(x * 7 + y * 3, seed, 91) > frac) continue;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        if (typeof opt === 'string') {
          q.px(x + i, y + j, opt);
          continue;
        }
        const m = GLASS_SET.get(p.get(x + i, y + j));
        if (m) q.d[(y + j) * q.w + x + i] = m;
      }
    pts.push([x + w / 2, y + h / 2]);
  }
  return new Emissive(q, pts);
}

/** Give a sprite its two night variants, so neighbours differ. */
export function lit(s: Sprite): Sprite {
  if (s.p.em.length) s.emv = [emissive(s.p, 1, 0.62), emissive(s.p, 2, 0.62)];
  return s;
}
