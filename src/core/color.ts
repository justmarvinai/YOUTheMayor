// Colour helpers, ported unchanged from the art reference. Colours are '#rrggbb' strings everywhere in art code.
import { lerp } from './math';

const packed = new Map<string, number>();

/** '#rrggbb' to packed ABGR, which is RGBA byte order in a little-endian Uint32Array. */
export function ci(c: string): number {
  let v = packed.get(c);
  if (v === undefined) {
    const n = Number.parseInt(c.slice(1, 7), 16);
    v = (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >>> 16)) >>> 0;
    packed.set(c, v);
  }
  return v;
}

export function hexRgb(c: string): [number, number, number] {
  const n = Number.parseInt(c.slice(1, 7), 16);
  return [n >>> 16, (n >>> 8) & 255, n & 255];
}

export function rgbHex(r: number, g: number, b: number): string {
  return `#${((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1)}`;
}

/** Blend two colours. For derived tones such as a shirt's shaded side, not for inventing palette entries. */
export function mixHex(a: string, b: string, t: number): string {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return rgbHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
}
