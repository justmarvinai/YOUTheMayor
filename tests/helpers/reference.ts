// Runs the art reference (docs/art/art-reference.js, parts 1 to 5) as it is, outside a browser, so tests can
// compare the TypeScript port with it. The reference only uses the DOM to copy finished pixels into canvases,
// so a small stand-in canvas that keeps those pixels is enough.
import { readFileSync } from 'node:fs';

/** A stand-in for a canvas: it only remembers the RGBA bytes written to it. */
export class FakeCanvas {
  width = 0;
  height = 0;
  private bytes: Uint8ClampedArray | undefined;

  /** RGBA bytes, row by row. Allocated on first use because the reference sets the size after creating. */
  get data(): Uint8ClampedArray {
    if (!this.bytes) this.bytes = new Uint8ClampedArray(this.width * this.height * 4);
    return this.bytes;
  }

  getContext(): FakeContext {
    return new FakeContext(this);
  }
}

class FakeContext {
  fillStyle = '#000000';
  imageSmoothingEnabled = true;
  private readonly cv: FakeCanvas;

  constructor(cv: FakeCanvas) {
    this.cv = cv;
  }

  createImageData(w: number, h: number): { width: number; height: number; data: Uint8ClampedArray } {
    return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  }

  putImageData(id: { data: Uint8ClampedArray }, x: number, y: number): void {
    if (x !== 0 || y !== 0 || id.data.length !== this.cv.data.length) throw new Error('unexpected putImageData');
    this.cv.data.set(id.data);
  }

  /** Opaque fill, clipped to the canvas, as a real canvas does for whole-pixel rectangles. */
  fillRect(x: number, y: number, w: number, h: number): void {
    const n = Number.parseInt(this.fillStyle.slice(1), 16);
    const { width, height, data } = this.cv;
    for (let j = Math.max(0, y); j < Math.min(height, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(width, x + w); i++) {
        const k = (j * width + i) * 4;
        data[k] = n >>> 16;
        data[k + 1] = (n >>> 8) & 255;
        data[k + 2] = n & 255;
        data[k + 3] = 255;
      }
  }
}

export interface RefPix {
  w: number;
  h: number;
  d: Uint32Array;
  em: unknown[];
}

export interface RefSprite {
  c: FakeCanvas;
  w: number;
  h: number;
  p: RefPix;
  fw?: number;
  fh?: number;
  ax?: number;
  ay?: number;
  sh?: number[];
  shc?: FakeCanvas | null;
  shx?: number;
  shy?: number;
  em?: FakeCanvas;
  emv?: { c: FakeCanvas; pts: number[][] }[];
  smoke?: number[];
  hub?: number[];
  flag?: number[];
}

// biome-ignore lint/suspicious/noExplicitAny: the reference Pix class is untyped; tests call its own methods on it
type RefPixClass = new (w: number, h: number) => any;

export interface Reference {
  // biome-ignore lint/suspicious/noExplicitAny: the reference is untyped JavaScript and its registry is a loose bag
  SPR: any;
  PAL: Record<string, string | string[]>;
  buildArt(): void;
  hash2(x: number, y: number, s: number): number;
  mulberry32(a: number): () => number;
  vnoise(x: number, y: number, s: number): number;
  fbm(x: number, y: number, s: number, oct: number): number;
  ci(c: string): number;
  hexRgb(c: string): number[];
  rgbHex(r: number, g: number, b: number): string;
  mixHex(a: string, b: string, t: number): string;
  frame9(cols: readonly string[]): RefPix;
  button9(R: readonly string[], pressed?: boolean): RefPix;
  barSegment(R: readonly string[]): RefPix;
  Pix: RefPixClass;
  /** Part 5: the prototype's terrain. */
  heightAt(tx: number, ty: number): number;
  forestAt(tx: number, ty: number): number;
  genTerrain(): void;
  /** Tile classes and natural objects of the 128×128 map, filled by genTerrain(). */
  terr: Uint8Array;
  tree: Uint8Array;
  renderChunk(cx: number, cy: number): FakeCanvas;
}

const EXPORTS = [
  'SPR',
  'PAL',
  'buildArt',
  'hash2',
  'mulberry32',
  'vnoise',
  'fbm',
  'ci',
  'hexRgb',
  'rgbHex',
  'mixHex',
  'frame9',
  'button9',
  'barSegment',
  'Pix',
  'heightAt',
  'forestAt',
  'genTerrain',
  'terr',
  'tree',
  'renderChunk',
];

let cached: Reference | undefined;

/** Load the reference and build its sprites. The result is cached for the whole test run. */
export function loadReference(): Reference {
  if (cached) return cached;
  const file = new URL('../../docs/art/art-reference.js', import.meta.url);
  const text = readFileSync(file, 'utf8');
  // Part 6 (the renderer) needs the prototype's page and game state, so stop before it.
  const cut = text.indexOf('Part 6: renderer', text.indexOf("'use strict'"));
  if (cut < 0) throw new Error('Could not find the start of part 6 in the art reference');
  const parts1to5 = text.slice(0, text.lastIndexOf('\n', cut));
  const document = { createElement: (): FakeCanvas => new FakeCanvas() };
  const run = new Function('document', `${parts1to5}\n;return { ${EXPORTS.join(', ')} };`) as (
    doc: typeof document,
  ) => Reference;
  const ref = run(document);
  ref.buildArt();
  cached = ref;
  return ref;
}

/** View a Pix buffer's packed pixels as RGBA bytes, to compare with a canvas. */
export function bytesOf(d: Uint32Array): Uint8ClampedArray {
  return new Uint8ClampedArray(d.buffer, d.byteOffset, d.byteLength);
}
