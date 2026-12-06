// UI frames: nine-slice panels and buttons and the progress-bar segment, drawn here and handed to CSS.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import type { Ramp } from '../palette';
import { Pix } from '../pix';

export function frame9(cols: readonly string[]): Pix {            // cols: [outline, light, mid, dark, inner, fill]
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
export function button9(R: Ramp, pressed?: boolean): Pix {      // R: 6-step ramp
  const p = new Pix(12, 13), ink = '#15121f';
  const top = pressed ? 2 : 0;
  p.rect(0, top, 12, 13 - top, ink);
  p.rect(1, top + 1, 10, 11 - top, pressed ? R[2] : R[3]);
  if (!pressed) { p.hl(1, 1, 10, R[5]); p.hl(1, 2, 10, R[4]); p.rect(1, 9, 10, 3, R[1]); p.hl(1, 9, 10, R[2]); }
  else { p.hl(1, 3, 10, R[1]); p.hl(1, 11, 10, R[1]); }
  for (const [x, y] of [[0, top], [11, top], [0, 12], [11, 12]]) p.clr(x, y);
  return p;
}
export function barSegment(R: Ramp): Pix {            // one tick of the tier progress bar
  const p = new Pix(6, 8);
  p.rect(0, 0, 5, 8, R[3]); p.hl(0, 0, 5, R[5]); p.hl(0, 1, 5, R[4]); p.rect(0, 6, 5, 2, R[2]); p.px(0, 0, R[4]); p.px(4, 7, R[1]);
  return p;
}
