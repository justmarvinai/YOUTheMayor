// Sky life: drifting cloud shadows and gulls, cheap atmosphere over the whole map.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
// One deliberate difference: the reference returned canvases; here the functions return pixel buffers.
import { mulberry32 } from '../../core/rng';
import { Pix } from '../pix';
import { SHADOW_INK } from '../sprite';

export function cloudShadow(seed: number): Pix {
  const r = mulberry32(seed), p = new Pix(150, 84);
  for (let i = 0; i < 7; i++) p.ell(30 + r() * 90, 26 + r() * 32, 18 + r() * 22, 11 + r() * 13, SHADOW_INK);
  return p;
}
export function birdFrames(): Pix[] {
  const pal = { W: '#ffffff', w: '#dde3ea', k: '#3a3558' };
  return [['w   w', ' w w ', '  W  '], ['     ', 'ww ww', '  W  '], ['     ', ' wWw ', 'w   w'], ['     ', 'ww ww', '  W  ']]
    .map(rows => new Pix(5, 3).map(rows, pal));
}
