// Vehicles.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { GL, PAL, type Ramp, ST } from '../palette';
import { Pix } from '../pix';
import { type Sprite, spr } from '../sprite';

/** One car in its four views: driving right, left, down (toward the viewer) and up. */
export interface CarSet {
  r: Sprite;
  l: Sprite;
  d: Sprite;
  u: Sprite;
}

// ── cars: side view (flipped for the other way), front and back ───────────────────────
export function carSprites(B: Ramp): CarSet {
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
