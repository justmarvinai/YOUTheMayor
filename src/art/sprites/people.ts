// Citizens.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { mixHex } from '../../core/color';
import { Pix } from '../pix';
import { type Sprite, spr } from '../sprite';

// ── citizens: 5×9 people, three walk frames, mixed skin / hair / shirt colours ────────
export function citizen(skin: string, hair: string, shirt: string, pants: string): Sprite[] {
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
