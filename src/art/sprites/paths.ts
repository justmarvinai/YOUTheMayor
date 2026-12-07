// Paths and tracks: ways worn into the ground, auto-tiled like the roads from a 4-neighbour mask (N=1, E=2, S=4,
// W=8). The sprite holds only the way and the ground shows around it: the edge under the grass on the north and
// west is in shade, the far edge on the south and east catches the light.
import { hash2 } from '../../core/rng';
import { PAL, ST } from '../palette';
import { Pix } from '../pix';
import { type Sprite, spr } from '../sprite';

/** The band a path takes across its tile: columns (or rows) LO to HI. */
const LO = 4, HI = 11;

/**
 * The shape of a way across its tile, as a test for any pixel (beyond the tile's edge a joined side carries on as
 * the neighbour's band): the band from lo to hi along each joined side, the closed corners of the middle square
 * rounded off by r pixels, and the inner corner between two joined sides filled by as many.
 */
function bandShape(mask: number, lo: number, hi: number, r: number): (x: number, y: number) => boolean {
  const N = mask & 1, E = mask & 2, S = mask & 4, W = mask & 8;
  const band = (v: number): boolean => v >= lo && v <= hi;
  const round = (dx: number, dy: number, open: number): boolean => !open && dx + dy <= r;
  const fill = (dx: number, dy: number, open: boolean): boolean => open && dx + dy < r;
  const inside = (x: number, y: number): boolean => {
    if (band(x) && band(y))
      return !(round(x - lo, y - lo, N | W) || round(hi - x, y - lo, N | E) || round(x - lo, hi - y, S | W) || round(hi - x, hi - y, S | E));
    if (band(x)) return y < lo ? !!N : !!S;
    if (band(y)) return x < lo ? !!W : !!E;
    if (y < lo) return x < lo ? fill(lo - 1 - x, lo - 1 - y, !!(N && W)) : fill(x - hi - 1, lo - 1 - y, !!(N && E));
    return x < lo ? fill(lo - 1 - x, y - hi - 1, !!(S && W)) : fill(x - hi - 1, y - hi - 1, !!(S && E));
  };
  return (x: number, y: number): boolean => {
    if (x >= 0 && y >= 0 && x <= 15 && y <= 15) return inside(x, y);
    if (y < 0) return !!N && band(x);
    if (y > 15) return !!S && band(x);
    if (x < 0) return !!W && band(y);
    return !!E && band(y);
  };
}

export function gravelPath(mask: number): Sprite {
  const p = new Pix(16, 16), G = PAL.lime;
  const on = bandShape(mask, LO, HI, 1);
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

// ── dirt track ────────────────────────────────────────────────────────────────────────
// The cheapest way, worn by carts: a wide band of bare earth (lighter than a ploughed field), two wheel ruts that
// keep two pixels inside its edge and so turn with every bend, a strip of grass tufts between them, a few pebbles.
const DIRT_LO = 2, DIRT_HI = 13;

export function dirtTrack(mask: number): Sprite {
  const p = new Pix(16, 16), S = PAL.soil, G = PAL.grass;
  const on = bandShape(mask, DIRT_LO, DIRT_HI, 2);
  // How far in from the edge: 1 on the edge itself, at most 4.
  const depth = (x: number, y: number): number => {
    for (let d = 1; d < 4; d++)
      for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if ((i === -d || i === d || j === -d || j === d) && !on(x + i, y + j)) return d;
    return 4;
  };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (!on(x, y)) continue;
    const d = depth(x, y);
    let c: string = S[3] as string;
    if (d === 1 && (!on(x, y - 1) || !on(x - 1, y))) c = S[2] as string;        // under the grass lip
    else if (d === 1) c = S[4] as string;                                       // the far edge in the light
    else if (d === 3) c = S[2] as string;                                       // a wheel rut
    else if (d === 4 && hash2(x, y, mask + 70) < 0.1) c = G[hash2(x, y, mask + 71) < 0.5 ? 3 : 4] as string;   // grass between the ruts
    else if (d === 2 && hash2(x, y, mask + 72) < 0.06) c = S[2] as string;     // a darker grain
    p.px(x, y, c);
  }
  // now and then a pebble, lit on its left
  for (let y = 0; y < 16; y++) for (let x = 0; x < 15; x++) {
    if (depth(x, y) !== 2 || depth(x + 1, y) !== 2 || hash2(x, y, mask + 73) > 0.02) continue;
    p.px(x, y, ST[4] as string);
    p.px(x + 1, y, ST[3] as string);
  }
  return spr(p);
}

/** The build-bar miniature of a way: three of its tiles running across, as the road's miniature. */
export function wayMini(tile: (mask: number) => Sprite): Pix {
  const p = new Pix(24, 24), t = tile(10).p;
  p.blit(t, -12, 4); p.blit(t, 4, 4); p.blit(t, 20, 4);
  for (let y = 0; y < 24; y++) { p.clr(0, y); p.clr(23, y); }
  p.outline();
  return p;
}
