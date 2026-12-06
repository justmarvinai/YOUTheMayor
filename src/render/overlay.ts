// What the interface draws over the world: placement ghosts, tile tints, brackets around a selection, the land
// overlay. The interface writes it in world art pixels whenever something changes; the renderer draws it last,
// over the graded scene and the night lights, so it reads the same by day and by night.
import { hexRgb } from '../core/color';
import { TS } from '../core/units';

/** Numbers per rectangle: left, top, right, bottom in art pixels, then red, green, blue, alpha as bytes. */
export const RECT_STRIDE = 8;
/** Numbers per ghost: what (building definition or cover code), look or auto-tile mask, tile x, tile y, opacity. */
export const GHOST_STRIDE = 5;

const colours = new Map<string, readonly [number, number, number]>();
function rgbOf(hex: string): readonly [number, number, number] {
  let c = colours.get(hex);
  if (!c) {
    c = hexRgb(hex);
    colours.set(hex, c);
  }
  return c;
}

export class Overlay {
  /** Translucent fills, drawn first. */
  readonly fills: number[] = [];
  /** Thin lines and brackets, drawn last, over the ghosts. */
  readonly lines: number[] = [];
  /** Ghost buildings. */
  readonly buildings: number[] = [];
  /** Ghost roads and paths. */
  readonly covers: number[] = [];
  /** Grows with every change, so the renderer knows when to send the overlay to the GPU again. */
  version = 0;

  get empty(): boolean {
    return !this.fills.length && !this.lines.length && !this.buildings.length && !this.covers.length;
  }

  clear(): void {
    if (this.empty) return;
    this.fills.length = this.lines.length = this.buildings.length = this.covers.length = 0;
    this.version++;
  }

  /** A translucent fill over a box of art pixels (right and bottom edges excluded). */
  fill(x0: number, y0: number, x1: number, y1: number, colour: string, alpha: number): void {
    const [r, g, b] = rgbOf(colour);
    this.fills.push(x0, y0, x1, y1, r, g, b, Math.round(alpha * 255));
    this.version++;
  }

  /** A translucent fill over whole tiles. */
  fillTiles(tx: number, ty: number, w: number, h: number, colour: string, alpha: number): void {
    this.fill(tx * TS, ty * TS, (tx + w) * TS, (ty + h) * TS, colour, alpha);
  }

  /** An opaque box of art pixels in the top layer. */
  line(x0: number, y0: number, x1: number, y1: number, colour: string): void {
    const [r, g, b] = rgbOf(colour);
    this.lines.push(x0, y0, x1, y1, r, g, b, 255);
    this.version++;
  }

  /** Corner brackets around a box of art pixels: arms 5 long and 1 thick, as in the prototype. */
  brackets(x0: number, y0: number, x1: number, y1: number, colour: string): void {
    for (const [cx, cy, sx, sy] of [
      [x0, y0, 1, 1],
      [x1, y0, -1, 1],
      [x0, y1, 1, -1],
      [x1, y1, -1, -1],
    ] as const) {
      const ax = sx > 0 ? cx : cx - 5;
      const ay = sy > 0 ? cy : cy - 1;
      this.line(ax, ay, ax + 5, ay + 1, colour);
      const bx = sx > 0 ? cx : cx - 1;
      const by = sy > 0 ? cy : cy - 5;
      this.line(bx, by, bx + 1, by + 5, colour);
    }
  }

  /** A see-through building with its top-left footprint tile at (tx, ty). */
  building(def: number, variant: number, tx: number, ty: number, alpha: number): void {
    this.buildings.push(def, variant, tx, ty, alpha);
    this.version++;
  }

  /** A see-through road or path piece. */
  cover(code: number, mask: number, tx: number, ty: number, alpha: number): void {
    this.covers.push(code, mask, tx, ty, alpha);
    this.version++;
  }
}
