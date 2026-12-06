// Paths: narrow ways for people, auto-tiled like the roads from a 4-neighbour mask (N=1, E=2, S=4, W=8).
// A path is worn into the ground, so the sprite holds only the path and the ground shows around it: the edge
// under the grass on the north and west is in shade, the far edge on the south and east catches the light.
import { hash2 } from '../../core/rng';
import { PAL, ST } from '../palette';
import { Pix } from '../pix';
import { type Sprite, spr } from '../sprite';

/** The band a path takes across its tile: columns (or rows) LO to HI. */
const LO = 4, HI = 11;

export function gravelPath(mask: number): Sprite {
  const p = new Pix(16, 16), G = PAL.lime;
  const N = mask & 1, E = mask & 2, S = mask & 4, W = mask & 8;
  const band = (v: number): boolean => v >= LO && v <= HI;
  // A closed corner of the middle square is rounded off; two open sides meeting get a filled inner corner.
  const round = (dx: number, dy: number, open: number): boolean => !open && dx + dy < 2;
  const inside = (x: number, y: number): boolean => {
    if (band(x) && band(y))
      return !(round(x - LO, y - LO, N | W) || round(HI - x, y - LO, N | E) || round(x - LO, HI - y, S | W) || round(HI - x, HI - y, S | E));
    if (band(x)) return y < LO ? !!N : !!S;
    if (band(y)) return x < LO ? !!W : !!E;
    if (y === LO - 1 && x === LO - 1) return !!(N && W);
    if (y === LO - 1 && x === HI + 1) return !!(N && E);
    if (y === HI + 1 && x === LO - 1) return !!(S && W);
    if (y === HI + 1 && x === HI + 1) return !!(S && E);
    return false;
  };
  // Beyond the tile's edge, a joined side carries on as the neighbour's band.
  const on = (x: number, y: number): boolean => {
    if (x >= 0 && y >= 0 && x <= 15 && y <= 15) return inside(x, y);
    if (y < 0) return !!N && band(x);
    if (y > 15) return !!S && band(x);
    if (x < 0) return !!W && band(y);
    return !!E && band(y);
  };
  const edge = (x: number, y: number): boolean => !on(x, y - 1) || !on(x - 1, y) || !on(x, y + 1) || !on(x + 1, y);

  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (!on(x, y)) continue;
    let c: string = G[2] as string;
    if (!on(x, y - 1) || !on(x - 1, y)) c = G[1] as string;           // under the grass lip
    else if (!on(x, y + 1) || !on(x + 1, y)) c = G[3] as string;      // the far edge in the light
    p.px(x, y, c);
  }
  // Gravel: single light and dark grains, and now and then a grey stone, lit on its left.
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (!on(x, y) || edge(x, y)) continue;
    const h = hash2(x, y, mask + 60);
    if (h < 0.04) p.px(x, y, G[3] as string);
    else if (h > 0.96) p.px(x, y, G[1] as string);
  }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (!on(x, y) || edge(x, y) || !on(x + 1, y) || edge(x + 1, y) || hash2(x, y, mask + 61) > 0.008) continue;
    p.px(x, y, ST[4] as string);
    p.px(x + 1, y, ST[3] as string);
  }
  return spr(p);
}
