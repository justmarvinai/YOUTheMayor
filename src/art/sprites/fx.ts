// Effects: water sparkle and the stepped glows for night lights.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
// One deliberate difference: the reference returned canvases; here the functions return pixel buffers.
import { hexRgb } from '../../core/color';
import { PAL } from '../palette';
import { Pix } from '../pix';

/**
 * A light glow. Unlike sprites it has partial alpha, in a few hard steps (never a blur), and is drawn additively.
 * `data` is RGBA, row by row.
 */
export class Glow {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  private cv: HTMLCanvasElement | undefined;

  constructor(size: number, data: Uint8ClampedArray<ArrayBuffer>) {
    this.w = size;
    this.h = size;
    this.data = data;
  }

  /** The glow as a canvas. Browser only. */
  get c(): HTMLCanvasElement {
    if (!this.cv) {
      this.cv = document.createElement('canvas');
      this.cv.width = this.w;
      this.cv.height = this.h;
      (this.cv.getContext('2d') as CanvasRenderingContext2D).putImageData(new ImageData(this.data, this.w, this.h), 0, 0);
    }
    return this.cv;
  }
}

// ── water sparkle, glow, particles ────────────────────────────────────────────────────
export function waveFrames(): Pix[] {
  const W = PAL.water;
  return ([[2, W[4]], [4, W[4]], [6, W[5]], [4, W[4]], [2, W[3]]] as [number, string][]).map(([len, c]) => {
    const p = new Pix(8, 2); p.hl(4 - (len >> 1), 0, len, c); if (len > 3) p.hl(5 - (len >> 1), 1, len - 3, W[3]);
    return p;
  });
}
export function glowSprite(r: number, col: string): Glow {
  const s = r * 2 + 1, data = new Uint8ClampedArray(s * s * 4), [cr, cg, cb] = hexRgb(col);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const d = Math.hypot(x - r, y - r) / r, k = (y * s + x) * 4;
    let a = d > 1 ? 0 : d > 0.78 ? 0.10 : d > 0.55 ? 0.22 : d > 0.32 ? 0.38 : 0.58;   // stepped, never blurry
    if (a && d > 0.3 && ((x + y) & 1) && d > 0.74) a *= 0.5;
    data[k] = cr; data[k + 1] = cg; data[k + 2] = cb; data[k + 3] = a * 255;
  }
  return new Glow(s, data);
}
