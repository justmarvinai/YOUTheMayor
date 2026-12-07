// A swatch of the overlay legend (./legend.ts): a square of an overlay's colour as it lies over the city, drawn with
// Pix like the rest of the interface's art. A building's colour lies over a little stone block lit from the top
// left, as the renderer lays it (the tint's colour at the lightness of each pixel); a colour of the ground lies over
// grass under the veil. A striped colour has its stripes on every fourth diagonal, running up to the right as in the
// world, and the ground's edge, if it has one, lies one pixel inside the square.
import { PAL } from '../../art/palette';
import { Pix } from '../../art/pix';
import { hexRgb, mixHex, rgbHex } from '../../core/color';
import type { LensTint } from '../../render/lens';
import { GREY, VEIL } from '../lenses';
import type { Swatch } from './legend';

/** The swatch's side in art pixels, inside its outline. */
const SIDE = 8;
const lightness = (c: string): number => {
  const [r, g, b] = hexRgb(c);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};
const greyed = (c: string): string => {
  const l = Math.round(lightness(c) * 255);
  return mixHex(c, rgbHex(l, l, l), GREY);
};
const GROUND = mixHex(greyed(PAL.grass[3] as string), PAL.ink, VEIL);
const LIT = PAL.stone[4] as string;
const BODY = PAL.stone[3] as string;
const SHADE = PAL.stone[2] as string;

const opacity = (k: LensTint): number => Math.min(1, Math.max(0, k.alpha));

/** A tint over a building's pixel, as the renderer lays it: its colour, or its stripes', at the pixel's lightness. */
function overBuilding(base: string, k: LensTint, stripe: boolean): string {
  const f = 0.45 + lightness(base);
  const [r, g, b] = hexRgb(stripe && k.stripe ? k.stripe : k.colour);
  const tinted = rgbHex(Math.min(255, r * f), Math.min(255, g * f), Math.min(255, b * f));
  return mixHex(base, tinted, opacity(k));
}

export function swatch(s: Swatch): Pix {
  const p = new Pix(SIDE + 2, SIDE + 2);
  const last = SIDE - 1;
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const stripe = ((x + y) & 3) === 0;
      const rim = x === 0 || y === 0 || x === last || y === last;
      if (s.ground) {
        const k = s.edge && rim ? s.edge : s.tint;
        p.px(x + 1, y + 1, mixHex(GROUND, stripe && k.stripe ? k.stripe : k.colour, opacity(k)));
      } else {
        const base = x === 0 || y === 0 ? LIT : x === last || y === last ? SHADE : BODY;
        p.px(x + 1, y + 1, overBuilding(base, s.tint, stripe));
      }
    }
  return p.outline(0.2);
}

/** A name for a swatch, the same for equal swatches: the HUD keeps one picture per name. */
export const swatchKey = (s: Swatch): string => {
  const k = (t: LensTint | undefined): string => (t ? `${t.colour}/${t.alpha}/${t.stripe ?? ''}` : '');
  return `${s.ground ? 'g' : 'b'}:${k(s.tint)}:${k(s.edge)}`;
};
