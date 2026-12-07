// Stand-in art for buildings whose sprites are being drawn (milestone M6, ranks 2 to 4): a plain block of the right
// footprint, so the data and the game can be tried before the art is done. Nothing uses it once the art is in.
import type { Ramp } from '../palette';
import { PAL } from '../palette';
import { Pix } from '../pix';
import { bspr, type Sprite, type SpriteFields, spr } from '../sprite';

/** A block `rise` pixels taller than its footprint: wall, roof and a door, outlined. */
export function stub(fw: number, fh: number, rise: number, roof: Ramp, extra?: SpriteFields): Sprite {
  const w = fw * 16, h = fh * 16 + rise;
  const p = new Pix(w, h);
  p.rect(1, Math.floor(h / 3), w - 2, h - Math.floor(h / 3) - 1, PAL.plaster[2]);
  p.rect(1, 1, w - 2, Math.floor(h / 3), roof[3] as string);
  p.rect(Math.floor(w / 2) - 2, h - 8, 4, 7, PAL.wood[1]);
  p.outline();
  return bspr(p, fw, fh, 0, extra);
}

/** A spinning part: a cross of `size` pixels turned a little each frame. */
export function stubSpin(size: number, frame: number, frames: number, ramp: Ramp): Sprite {
  const p = new Pix(size, size), c = (size - 1) / 2, a = (frame / frames) * Math.PI;
  for (let t = -c + 1; t <= c - 1; t += 0.5)
    for (const b of [a, a + Math.PI / 2]) p.px(Math.round(c + Math.cos(b) * t), Math.round(c + Math.sin(b) * t), ramp[3] as string);
  p.outline();
  return spr(p);
}

/** A 24×24 miniature: the block again, small. */
export function stubMini(roof: Ramp): Pix {
  const p = new Pix(24, 24);
  p.rect(3, 9, 18, 13, PAL.plaster[2]);
  p.rect(2, 3, 20, 7, roof[3] as string);
  p.outline();
  return p;
}
