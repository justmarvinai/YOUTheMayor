// Hands the code-drawn UI art to CSS. Section 14 of the art bible: frames and buttons are generated with the
// same toolkit as the world and passed to CSS as data URLs, at 2 CSS px per art pixel.
import type { Art } from '../art/registry';

/** CSS pixels per art pixel for interface art. An integer; the window size will choose it later. */
export const UI_SCALE = 2;

export function applyTheme(art: Art, root: HTMLElement = document.documentElement): void {
  const { ui, mini } = art.SPR;
  const set = (name: string, url: string): void => root.style.setProperty(name, `url(${url})`);

  set('--p9', ui.panel.p.url(UI_SCALE));
  set('--p9-gold', ui.panelGold.p.url(UI_SCALE));
  for (const [name, b] of Object.entries(ui.button)) {
    set(`--btn-${name}`, b.up.p.url(UI_SCALE));
    set(`--btn-${name}-down`, b.down.p.url(UI_SCALE));
  }
  for (const [name, s] of Object.entries(ui.bar)) set(`--bar-${name}`, s.p.url(UI_SCALE));
  set('--slot', ui.slot.up.p.url(UI_SCALE));
  set('--slot-hover', ui.slot.hover.p.url(UI_SCALE));
  set('--slot-selected', ui.slot.selected.p.url(UI_SCALE));
  // The game look of milestone M6: tall buttons, ribbons, the medal, the card's turf, count plates and number plates.
  for (const [name, b] of Object.entries(ui.tall)) {
    set(`--tall-${name}`, b.up.p.url(UI_SCALE));
    set(`--tall-${name}-down`, b.down.p.url(UI_SCALE));
  }
  for (const [name, r] of Object.entries(ui.ribbon)) set(`--ribbon-${name}`, r.p.url(UI_SCALE));
  set('--medal', ui.medal.p.url(UI_SCALE));
  set('--plinth', ui.plinth.p.url(UI_SCALE));
  for (const [name, b] of Object.entries(ui.badge)) set(`--badge-${name}`, b.p.url(UI_SCALE));
  set('--pill', ui.pill.p.url(UI_SCALE));

  // The favicon is drawn by code as well: the build-bar miniature of a house.
  let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!icon) {
    icon = document.createElement('link');
    icon.rel = 'icon';
    document.head.append(icon);
  }
  icon.type = 'image/png';
  icon.href = mini.house.p.url(4);
}
