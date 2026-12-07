// The title screen of milestone M4, a stand-in for the one of milestone M11 (docs/UI_UX.md section 7): the game's
// name in pixel letters over the city, and Continue or New City. Behind it the city waits: it is not played and
// nothing is saved until the player chooses, so its time away runs on from when it was really played last.
import { PAL } from '../art/palette';
import { Pix } from '../art/pix';
import { t } from '../data/strings';
import { type SaveSummary, SLOTS } from '../save/slots';
import { el } from './dom';
import { rankName } from './hud/model';
import { played, sure } from './savepanel';
import type { Saving } from './saving';

export interface TitleHost {
  readonly saving: Saving;
  /** Start playing the city on screen. */
  play(): void;
}

/** The pixel font at the size where one font pixel is one canvas pixel. */
const FONT = `${56 / 3}px "Jersey 10"`;
/** The largest share of the screen's width the name may take. */
const LOGO_WIDTH = 0.7;

/**
 * Text as pixel art: the pixel font's letters filled from the gold ramp, lit from the top, outlined in plum, with
 * a hard shadow to the bottom-right (docs/UI_UX.md section 7). One canvas pixel is one art pixel.
 */
export function logo(text: string): HTMLCanvasElement {
  const probe = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
  probe.font = FONT;
  const m = probe.measureText(text);
  const ascent = Math.ceil(m.actualBoundingBoxAscent);
  // Two pixels of margin all round: one for the outline, one for the shadow.
  const w = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + 4;
  const h = ascent + Math.ceil(m.actualBoundingBoxDescent) + 4;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  g.font = FONT;
  g.fillStyle = '#fff';
  g.fillText(text, 2 + Math.ceil(m.actualBoundingBoxLeft), 2 + ascent);
  const alpha = g.getImageData(0, 0, w, h).data;
  const on = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < w && y < h && (alpha[(y * w + x) * 4 + 3] as number) >= 128;

  let top = h;
  let bottom = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (on(x, y)) {
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
  const gold = PAL.gold;
  const face = new Pix(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue;
      const f = (y - top) / Math.max(1, bottom - top);
      face.px(x, y, !on(x, y - 1) ? gold[5] : f < 0.45 ? gold[4] : f < 0.8 ? gold[3] : gold[2]);
    }
  face.outline(0.34, PAL.purple[0]);
  const art = new Pix(w + 1, h + 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (face.has(x, y)) art.px(x + 1, y + 1, PAL.ink);
  art.blit(face, 0, 0);
  return art.canvas();
}

export class TitleScreen {
  readonly element: HTMLElement;
  private readonly host: TitleHost;
  private readonly name = el('div', { class: 'title-name' });
  private readonly menu = el('div', { class: 'panel title-menu' });
  private art: HTMLCanvasElement | null = null;
  private readonly fit = (): void => this.size();

  constructor(host: TitleHost) {
    this.host = host;
    this.element = el('div', { class: 'title-screen' }, this.name, this.menu);
    this.draw();
    // The letters come from the pixel font: draw them again once it is in, if it was not yet.
    if (!document.fonts.check(FONT)) void document.fonts.load(FONT).then(() => this.draw());
    window.addEventListener('resize', this.fit);
    this.main();
  }

  /** Take the title screen away. */
  close(): void {
    window.removeEventListener('resize', this.fit);
    this.element.remove();
  }

  private draw(): void {
    this.art = logo(t('app.title'));
    this.art.setAttribute('role', 'img');
    this.art.setAttribute('aria-label', t('app.title'));
    this.name.replaceChildren(this.art);
    this.size();
  }

  /** The name as large as fits, in whole screen pixels per art pixel. */
  private size(): void {
    const c = this.art;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const n = Math.max(2, Math.min(12, Math.floor((window.innerWidth * dpr * LOGO_WIDTH) / c.width)));
    c.style.width = `${(c.width * n) / dpr}px`;
    c.style.height = `${(c.height * n) / dpr}px`;
  }

  private button(label: string, onclick: () => void, cls = ''): HTMLButtonElement {
    return el('button', { class: `btn tall title-btn ${cls}`, type: 'button', onclick }, el('span', {}, label));
  }

  /** Continue (when a city came out of a slot) and New City, and why the page does not save, if it does not. */
  private main(): void {
    const s = this.host.saving;
    const parts: HTMLElement[] = [];
    let first: HTMLButtonElement | null = null;
    if (s.loaded) {
      const summary = s.list()[s.slot - 1];
      first = this.button(t('title.continue'), () => this.host.play(), 'gold');
      parts.push(first);
      if (summary) parts.push(el('div', { class: 'dim title-line' }, cityLine(summary)));
    }
    // The way into the game is gold: Continue when there is a city to go back to, else New City.
    const fresh = this.button(t('title.new'), () => void this.newCity(), first ? '' : 'gold');
    parts.push(fresh);
    if (s.notice) parts.push(el('div', { class: 'bad title-line' }, s.notice));
    if (s.off === 'storage' || s.off === 'tab')
      parts.push(el('div', { class: 'dim title-line' }, t(`save.off.${s.off}`)));
    this.menu.replaceChildren(...parts);
    (first ?? fresh).focus();
  }

  /** A new city: the one on screen if it is new, else in the first empty slot, else in a slot the player picks. */
  private async newCity(): Promise<void> {
    const s = this.host.saving;
    if (!s.loaded) {
      this.host.play();
      return;
    }
    const slot = s.canWrite ? s.list().indexOf(null) + 1 : 0;
    if (s.canWrite && !slot) {
      this.choose();
      return;
    }
    await s.fresh(slot);
    this.host.play();
  }

  /** Every slot holds a city: which one makes way? Each asks once more before it is replaced. */
  private choose(): void {
    const s = this.host.saving;
    const list = s.list();
    const rows = list.map((summary, i) => {
      const city = summary?.city ?? '';
      return sure(
        t('title.slot', { slot: i + 1, city, rank: rankName(summary?.rank ?? 1) }),
        t('title.sure', { city }),
        () => true,
        () => void s.fresh(i + 1).then(() => this.host.play()),
      );
    });
    for (const b of rows) b.classList.add('tall', 'title-btn');
    const back = this.button(t('title.back'), () => this.main());
    this.menu.replaceChildren(
      el('h2', {}, t('title.full', { count: SLOTS })),
      el('div', { class: 'dim title-line' }, t('title.full.which')),
      ...rows,
      back,
    );
    back.focus();
  }
}

/** "Fernfield, a Village. 2 h 5 min played." */
const cityLine = (s: SaveSummary): string =>
  t('title.continue.city', { city: s.city, rank: rankName(s.rank ?? 1), played: played(s.playMs) });
