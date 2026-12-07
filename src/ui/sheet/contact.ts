// Contact sheets: sprites laid out in rows on the grass colour, by day or by night. Sprites are always judged
// on the ground colour, never on white. The layout is ported from spriteSheet() in docs/art/art-reference.js
// (part 4), and the night lighting follows the renderer in part 6, so a sheet shows what the game will show.
import { PAL } from '../../art/palette';
import type { SpriteSet } from '../../art/registry';
import type { Sprite } from '../../art/sprite';
import { hash2 } from '../../core/rng';

/** One thing on a sheet. `sprite` is set for real sprites and adds night lighting. */
export interface SheetItem {
  id?: string;
  w: number;
  h: number;
  canvas(): HTMLCanvasElement;
  sprite?: Sprite;
  /** Opacity on the sheet. Only for shadow masks, which the game never draws solid. */
  alpha?: number;
}

export interface SheetGroup {
  title?: string;
  items: SheetItem[];
}

export interface PlacedItem {
  item: SheetItem;
  x: number;
  y: number;
}

/** A finished layout, in art pixels. */
export interface SheetLayout {
  w: number;
  h: number;
  placed: PlacedItem[];
  titles: { title: string; y: number }[];
}

export const itemOf = (s: Sprite, id?: string): SheetItem => ({ id, w: s.w, h: s.h, canvas: () => s.c, sprite: s });

const PAD = 6;

/** Flow the groups into rows of at most `W` art pixels. A group title takes a line of its own. */
export function layoutSheet(groups: readonly SheetGroup[], W = 420): SheetLayout {
  let y = PAD;
  const placed: PlacedItem[] = [];
  const titles: SheetLayout['titles'] = [];
  for (const group of groups) {
    if (group.title) {
      titles.push({ title: group.title, y });
      y += 12;
    }
    let x = PAD;
    let rowH = 0;
    for (const item of group.items) {
      if (x + item.w > W - PAD) {
        x = PAD;
        y += rowH + PAD;
        rowH = 0;
      }
      placed.push({ item, x, y });
      x += item.w + PAD;
      rowH = Math.max(rowH, item.h);
    }
    y += rowH + PAD + 4;
  }
  return { w: W, h: y, placed, titles };
}

/** The night grade of the reference renderer at full night. */
const NIGHT_TINT = '#5a66b8';

export interface PaintOptions {
  night?: boolean;
  /** What the sprites stand on: grass (the default), or water for boats. */
  ground?: 'grass' | 'water';
  /** Needed for night glows. */
  SPR?: SpriteSet;
}

/** Paint a layout at an integer scale. */
export function paintSheet(layout: SheetLayout, scale: number, opts: PaintOptions = {}): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = layout.w * scale;
  c.height = layout.h * scale;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.imageSmoothingEnabled = false;
  const ground = opts.ground === 'water' ? PAL.water : PAL.grass;
  g.fillStyle = ground[opts.ground === 'water' ? 2 : 3] as string;
  g.fillRect(0, 0, c.width, c.height);
  for (let j = 0; j < layout.h; j += 4)
    for (let i = ((j / 4) & 1) * 4; i < layout.w; i += 8)
      if (hash2(i, j, 3) < 0.2) {
        g.fillStyle = ground[opts.ground === 'water' ? 3 : 4] as string;
        g.fillRect(i * scale, j * scale, scale * 2, scale);
      }
  for (const { y } of layout.titles) {
    g.fillStyle = PAL.grass[0];
    g.fillRect(PAD * scale, (y + 8) * scale, (layout.w - PAD * 2) * scale, scale);
  }
  for (const { item, x, y } of layout.placed) {
    g.globalAlpha = item.alpha ?? 1;
    g.drawImage(item.canvas(), x * scale, y * scale, item.w * scale, item.h * scale);
  }
  g.globalAlpha = 1;
  if (opts.night) paintNight(g, layout, scale, opts.SPR);
  return c;
}

// Night, in the order of the renderer contract: grade everything, then lit windows, then additive glows.
function paintNight(g: CanvasRenderingContext2D, layout: SheetLayout, z: number, SPR: SpriteSet | undefined): void {
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = NIGHT_TINT;
  g.fillRect(0, 0, layout.w * z, layout.h * z);
  g.globalCompositeOperation = 'source-over';

  const lights = layout.placed.filter(({ item }) => item.sprite?.emv || item.sprite?.emp);
  for (const { item, x, y } of lights) {
    const s = item.sprite as Sprite;
    const light = s.emv ? s.emv[0].c : (s.em as HTMLCanvasElement);
    g.drawImage(light, x * z, y * z, s.w * z, s.h * z);
  }
  if (!SPR) return;

  g.globalCompositeOperation = 'lighter';
  for (const { item, x, y } of lights) {
    const s = item.sprite as Sprite;
    if (s.emv) {
      const e = s.emv[0];
      const many = e.pts.length > 9;
      g.globalAlpha = many ? 0.34 : 0.5;
      if (many) {
        // A tower has too many windows for one glow each: three big ones down its height instead.
        for (let q = 0; q < 3; q++)
          g.drawImage(SPR.glow.l.c, (x + s.w / 2 - 22) * z, (y + s.h * (0.3 + q * 0.26) - 22) * z, 45 * z, 45 * z);
      } else {
        for (const [px, py] of e.pts)
          g.drawImage(SPR.glow.s.c, (x + Math.round(px) - 7) * z, (y + Math.round(py) - 7) * z, 15 * z, 15 * z);
      }
    } else {
      g.globalAlpha = 0.7;
      g.drawImage(SPR.glow.m.c, (x + 3 - 13) * z, (y + 4 - 13) * z, 27 * z, 27 * z);
    }
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
}

/** The item under a point given in art pixels, if any. The last one painted wins, as on screen. */
export function itemAt(layout: SheetLayout, ax: number, ay: number): SheetItem | undefined {
  for (let i = layout.placed.length - 1; i >= 0; i--) {
    const { item, x, y } = layout.placed[i] as PlacedItem;
    if (ax >= x && ay >= y && ax < x + item.w && ay < y + item.h) return item;
  }
  return undefined;
}
