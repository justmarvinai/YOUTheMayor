// Pix: a tiny software pixel canvas. Every sprite in the game is drawn through this.
// Ported unchanged from the art reference (docs/art/art-reference.js, part 1). The pixel maths must not change:
// tests/unit/art/reference-parity.test.ts compares every sprite with the reference, pixel for pixel.
import { ci, hexRgb } from '../core/color';
import { PAL } from './palette';

/**
 * A light rectangle for the night layer.
 * `[x, y, w, h]` is a window that may be lit, `[x, y, w, h, 1]` is always lit,
 * `[x, y, w, h, '#hex']` is a solid coloured light.
 */
export type EmRect = [x: number, y: number, w: number, h: number, opt?: 1 | string];

export class Pix {
  readonly w: number;
  readonly h: number;
  /** Packed ABGR pixels, row by row. 0 is empty; everything else is fully opaque. */
  readonly d: Uint32Array;
  /** Light rectangles registered while drawing. Every window must be in here. */
  em: EmRect[] = [];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.d = new Uint32Array(w * h);
  }

  px(x: number, y: number, c: string): this {
    const X = x | 0;
    const Y = y | 0;
    if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = ci(c);
    return this;
  }

  get(x: number, y: number): number {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? (this.d[y * this.w + x] as number) : 0;
  }

  has(x: number, y: number): boolean {
    return this.get(x, y) !== 0;
  }

  clr(x: number, y: number, w = 1, h = 1): this {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const X = x + i;
        const Y = y + j;
        if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = 0;
      }
    return this;
  }

  rect(x: number, y: number, w: number, h: number, c: string): this {
    const v = ci(c);
    const X = x | 0;
    const Y = y | 0;
    for (let j = Math.max(0, Y); j < Math.min(this.h, Y + h); j++)
      for (let i = Math.max(0, X); i < Math.min(this.w, X + w); i++) this.d[j * this.w + i] = v;
    return this;
  }

  hl(x: number, y: number, w: number, c: string): this {
    return this.rect(x, y, w, 1, c);
  }

  vl(x: number, y: number, h: number, c: string): this {
    return this.rect(x, y, 1, h, c);
  }

  /** Bresenham line. Use sparingly; prefer lines with a regular step. */
  line(x0: number, y0: number, x1: number, y1: number, c: string): this {
    let X0 = x0 | 0;
    let Y0 = y0 | 0;
    const X1 = x1 | 0;
    const Y1 = y1 | 0;
    const dx = Math.abs(X1 - X0);
    const dy = -Math.abs(Y1 - Y0);
    const sx = X0 < X1 ? 1 : -1;
    const sy = Y0 < Y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.px(X0, Y0, c);
      if (X0 === X1 && Y0 === Y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) {
        e += dy;
        X0 += sx;
      }
      if (e2 <= dx) {
        e += dx;
        Y0 += sy;
      }
    }
    return this;
  }

  /** Filled ellipse. Half-pixel centres are normal. */
  ell(cx: number, cy: number, rx: number, ry: number, c: string): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const a = (x - cx) / rx;
        const b = (y - cy) / ry;
        if (a * a + b * b <= 1) this.px(x, y, c);
      }
    return this;
  }

  /** Stamp a string bitmap. Each character is looked up in `pal`; unknown characters and spaces are transparent. */
  map(rows: readonly string[], pal: Readonly<Record<string, string | undefined>>, ox = 0, oy = 0): this {
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j] as string;
      for (let i = 0; i < row.length; i++) {
        const c = pal[row[i] as string];
        if (c) this.px(ox + i, oy + j, c);
      }
    }
    return this;
  }

  /** Copy another Pix on top. Empty pixels of the source leave this one untouched. */
  blit(src: Pix, dx: number, dy: number): this {
    for (let j = 0; j < src.h; j++)
      for (let i = 0; i < src.w; i++) {
        const v = src.d[j * src.w + i];
        if (!v) continue;
        const X = dx + i;
        const Y = dy + j;
        if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = v;
      }
    return this;
  }

  clone(): Pix {
    const q = new Pix(this.w, this.h);
    q.d.set(this.d);
    q.em = this.em.slice();
    return q;
  }

  flipX(): Pix {
    const q = new Pix(this.w, this.h);
    for (let j = 0; j < this.h; j++)
      for (let i = 0; i < this.w; i++) q.d[j * this.w + (this.w - 1 - i)] = this.d[j * this.w + i] as number;
    return q;
  }

  /**
   * Outline pass. Each outline pixel is tinted by the colours it hugs ("selective outline"),
   * so edges stay crisp but never flat black. Call it once, last.
   */
  outline(tint = 0.34, inkCol: string = PAL.ink): this {
    const { w, h, d } = this;
    const add: number[] = [];
    const [ir, ig, ib] = hexRgb(inkCol);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (d[i]) continue;
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        const nb = (k: number): void => {
          const v = d[k] as number;
          if (v) {
            r += v & 255;
            g += (v >>> 8) & 255;
            b += (v >>> 16) & 255;
            n++;
          }
        };
        if (x > 0) nb(i - 1);
        if (x < w - 1) nb(i + 1);
        if (y > 0) nb(i - w);
        if (y < h - 1) nb(i + w);
        if (n) {
          r = (r / n) * tint * 0.55 + ir * (1 - tint);
          g = (g / n) * tint * 0.55 + ig * (1 - tint);
          b = (b / n) * tint * 0.6 + ib * (1 - tint);
          add.push(i, (0xff000000 | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0);
        }
      }
    for (let k = 0; k < add.length; k += 2) d[add[k] as number] = add[k + 1] as number;
    return this;
  }

  /** Export to a canvas. Browser only; sprite generation itself never touches the DOM. */
  canvas(scale = 1): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const id = g.createImageData(this.w, this.h);
    new Uint32Array(id.data.buffer).set(this.d);
    g.putImageData(id, 0, 0);
    if (scale === 1) return c;
    const s = document.createElement('canvas');
    s.width = this.w * scale;
    s.height = this.h * scale;
    const sg = s.getContext('2d') as CanvasRenderingContext2D;
    sg.imageSmoothingEnabled = false;
    sg.drawImage(c, 0, 0, s.width, s.height);
    return s;
  }

  /** Export to a data URL, for CSS. Browser only. */
  url(scale = 1): string {
    return this.canvas(scale).toDataURL();
  }
}
