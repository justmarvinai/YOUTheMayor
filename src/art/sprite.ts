// The sprite record and the small functions that finish a sprite: anchors, footprints and ground shadows.
// Ported from the art reference (docs/art/art-reference.js, parts 2 to 4). One deliberate difference: the
// reference made a canvas for every sprite at once. Here the Pix buffer is the source of truth (the renderer
// packs buffers into GPU atlases), and canvases are only made on demand for the interface and the sprite sheet.
import { TS } from '../core/units';
import { Pix } from './pix';

const canvases = new WeakMap<Pix, HTMLCanvasElement>();

/** The canvas for a Pix, made on first use and then reused. Browser only. */
export function canvasOf(p: Pix): HTMLCanvasElement {
  let c = canvases.get(p);
  if (!c) {
    c = p.canvas();
    canvases.set(p, c);
  }
  return c;
}

/** One night-light variant of a sprite: the lit pixels, and the centres of the lit windows for glows. */
export class Emissive {
  readonly p: Pix;
  readonly pts: [number, number][];

  constructor(p: Pix, pts: [number, number][]) {
    this.p = p;
    this.pts = pts;
  }

  get c(): HTMLCanvasElement {
    return canvasOf(this.p);
  }
}

/** The optional fields of a sprite record. Section 6 of the art bible explains each one. */
export interface SpriteFields {
  /** Footprint in tiles (buildings). */
  fw?: number;
  fh?: number;
  /**
   * Buildings: the offset to add to the footprint's top-left corner.
   * Free objects (trees, people, cars, lamps): the anchor point inside the sprite, usually the feet.
   */
  ax?: number;
  ay?: number;
  /** Free objects: the ground-shadow ellipse as [cx, cy, rx, ry] in sprite pixels. `ellShadow` turns it into pixels. */
  sh?: [number, number, number, number];
  /** Ground-shadow pixels. Buildings draw them at the footprint origin, free objects at (x + shx, y + shy). */
  shp?: Pix | null;
  shx?: number;
  shy?: number;
  /** The sprite's own light pixels (the street lamp's lantern). */
  emp?: Pix;
  /** Two night-light variants, so neighbouring buildings differ. */
  emv?: [Emissive, Emissive];
  /** Attachment points in sprite pixels. */
  smoke?: [number, number];
  hub?: [number, number];
  flag?: [number, number];
}

export interface Sprite extends SpriteFields {}
// biome-ignore lint/suspicious/noUnsafeDeclarationMerging: the interface only adds optional fields, so none can be left unset
export class Sprite {
  /** The pixels. Kept for pixel-accurate click tests, the night layer and atlas packing. */
  readonly p: Pix;
  readonly w: number;
  readonly h: number;

  constructor(p: Pix, extra?: SpriteFields) {
    this.p = p;
    this.w = p.w;
    this.h = p.h;
    if (extra) Object.assign(this, extra);
  }

  /** The sprite as a canvas. Browser only. */
  get c(): HTMLCanvasElement {
    return canvasOf(this.p);
  }

  /** The ground shadow as a canvas, or null. Browser only. */
  get shc(): HTMLCanvasElement | null {
    return this.shp ? canvasOf(this.shp) : null;
  }

  /** The sprite's own light as a canvas, if it has one. Browser only. */
  get em(): HTMLCanvasElement | undefined {
    return this.emp ? canvasOf(this.emp) : undefined;
  }
}

export function spr(p: Pix, extra?: SpriteFields): Sprite {
  return new Sprite(p, extra);
}

/** The colour ground shadows are drawn in. The renderer composites the whole shadow layer once at 27%. */
export const SHADOW_INK = '#10142e';

/** Ground shadow of a building: the footprint swept toward the bottom-right. */
export function sweepShadow(w: number, h: number, len: number, inset = 2): Pix {
  const p = new Pix(w + len, h + Math.ceil(len / 2));
  for (let i = 0; i <= len; i++)
    p.rect(inset + i, Math.floor(h * 0.45) + (i >> 1), w - inset * 2, Math.ceil(h * 0.55), SHADOW_INK);
  return p;
}

/** Finish a building: footprint, anchor offsets (centred, sitting on the footprint's bottom edge) and shadow. */
export function bspr(p: Pix, fw: number, fh: number, shLen: number, extra?: SpriteFields): Sprite {
  return spr(p, {
    fw,
    fh,
    ax: ((fw * TS - p.w) / 2) | 0,
    ay: fh * TS - p.h,
    shp: shLen ? sweepShadow(fw * TS, fh * TS, shLen) : null,
    ...extra,
  });
}

/** Finish a free object: turn its `sh` ellipse into shadow pixels and offsets. */
export function ellShadow(s: Sprite): Sprite {
  if (!s.sh) return s;
  const [cx, cy, rx, ry] = s.sh;
  const p = new Pix(rx * 2 + 4, ry * 2 + 2);
  p.ell(rx + 1.5, ry + 0.5, rx + 1.5, ry, SHADOW_INK);
  s.shp = p;
  s.shx = cx - rx - (s.ax as number) + 1;
  s.shy = cy - ry - (s.ay as number);
  return s;
}
