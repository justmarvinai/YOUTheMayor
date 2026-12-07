// The thought of the citizen the mayor clicked: a small panel with their name and what they think, over their head,
// with a trail of two puffs down to it. Where the HUD leaves no room above them, it hangs below them instead. It lies
// over the city and under the HUD and never takes the pointer, so the next click goes to the city as usual. The
// frame loop moves it with the citizen; the page decides who it is.
import type { Art } from '../art/registry';
import type { Sprite } from '../art/sprite';
import { el } from './dom';
import { UI_SCALE } from './theme';

/** Space kept free between the panel and the edges of the window, in CSS pixels. */
const MARGIN = 8;
/** Room between the citizen, the puffs and the panel, in art pixels. */
const GAP = 1;
/** How far right of the small puff the big one sits, in art pixels: the trail leans. */
const LEAN = 3;

/** Where a citizen is on screen, in CSS pixels: the middle of the figure, the top of its head and its feet. */
export interface Figure {
  x: number;
  head: number;
  feet: number;
}

export class ThoughtBubble {
  /** Lies over the whole window, under the HUD. */
  readonly element: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly name: HTMLElement;
  private readonly text: HTMLElement;
  private readonly big: HTMLImageElement;
  private readonly small: HTMLImageElement;
  private shown = false;
  /** Where it was put last, so that a still bubble costs no style changes. */
  private at = '';

  constructor(art: Art) {
    const { big, small } = art.SPR.ui.thought;
    this.big = puff(big);
    this.small = puff(small);
    this.name = el('h3', {});
    this.text = el('div', {});
    this.panel = el('div', { class: 'panel thought' }, this.name, this.text);
    this.panel.setAttribute('role', 'status');
    this.element = el('div', { class: 'thought-layer' }, this.panel, this.big, this.small);
    this.element.hidden = true;
  }

  get open(): boolean {
    return this.shown;
  }

  /** Show a citizen's name and thought. It appears where the next `place` puts it. */
  show(name: string, text: string): void {
    this.name.textContent = name;
    this.text.textContent = text;
    this.shown = true;
    this.at = '';
    this.element.hidden = true;
  }

  hide(): void {
    this.shown = false;
    this.element.hidden = true;
  }

  /**
   * Put it by a citizen, in a window `vw` × `vh` CSS pixels whose band from `top` to `bottom` is free of the HUD:
   * over the head, or below the feet if the panel would not fit above. Hidden while the citizen is out of sight.
   */
  place(f: Figure, vw: number, vh: number, top: number, bottom: number): void {
    if (!this.shown) return;
    if (f.x < 0 || f.x > vw || f.feet < 0 || f.head > vh) {
      this.element.hidden = true;
      this.at = '';
      return;
    }
    const at = `${Math.round(f.x)},${Math.round(f.head)},${Math.round(f.feet)},${vw},${top},${bottom}`;
    if (at === this.at) return;
    this.at = at;
    this.element.hidden = false;
    const s = UI_SCALE;
    const sw = this.small.width;
    const sh = this.small.height;
    const bw = this.big.width;
    const bh = this.big.height;
    const w = this.panel.offsetWidth;
    const h = this.panel.offsetHeight;
    const sx = Math.round(f.x - sw / 2);
    const bx = sx + LEAN * s;
    const trail = sh + bh + 2 * GAP * s;
    // Above the head if the panel fits under the top of the band there, else below the feet.
    const up = Math.round(f.head) - trail - GAP * s - h >= top || Math.round(f.feet) + trail + GAP * s + h > bottom;
    let sy: number;
    let by: number;
    let py: number;
    if (up) {
      sy = Math.round(f.head) - GAP * s - sh;
      by = sy - GAP * s - bh;
      py = by - GAP * s - h;
    } else {
      sy = Math.round(f.feet) + GAP * s;
      by = sy + sh + GAP * s;
      py = by + bh + GAP * s;
    }
    const px = Math.max(MARGIN, Math.min(vw - MARGIN - w, Math.round(bx + bw / 2 - w / 2)));
    move(this.small, sx, sy);
    move(this.big, bx, by);
    move(this.panel, px, py);
  }
}

function puff(s: Sprite): HTMLImageElement {
  const img = el('img', { class: 'thought-puff' });
  img.src = s.p.url(UI_SCALE);
  img.width = s.p.w * UI_SCALE;
  img.height = s.p.h * UI_SCALE;
  img.alt = '';
  return img;
}

function move(e: HTMLElement, x: number, y: number): void {
  e.style.left = `${x}px`;
  e.style.top = `${y}px`;
}
