// The development page of milestone M1: the prototype's sprite sheet, every sprite by id, and the interface kit.
// It is the first thing on the preview URL and the place to inspect art until the game has its own sprite sheet.
import type { Art } from '../art/registry';
import { type StringKey, t } from '../data/strings';
import { el } from './dom';
import { itemAt, layoutSheet, paintSheet, type SheetItem, type SheetLayout } from './sheet/contact';
import { referenceGroups, registryGroups } from './sheet/groups';
import { UI_SCALE } from './theme';

const ZOOMS = [2, 3, 4] as const;
type Zoom = (typeof ZOOMS)[number];

interface State {
  zoom: Zoom;
  night: boolean;
}

/** `?zoom=3&night=1` opens the page in that state, for screenshots and tests. */
function stateFromUrl(): State {
  const q = new URLSearchParams(location.search);
  const zoom = ZOOMS.find((z) => String(z) === q.get('zoom')) ?? 2;
  return { zoom, night: q.get('night') === '1' };
}

function button(label: string, opts: { class?: string; down?: boolean; disabled?: boolean; onclick?: () => void }) {
  return el(
    'button',
    {
      class: `btn ${opts.class ?? ''} ${opts.down ? 'is-down' : ''}`,
      type: 'button',
      disabled: opts.disabled,
      onclick: opts.onclick,
    },
    el('span', {}, label),
  );
}

/** A painted sheet with its group titles laid over it as real text. */
function sheetView(id: string, layout: SheetLayout, art: Art, state: State, night: boolean): HTMLElement {
  const canvas = paintSheet(layout, state.zoom, { night, SPR: art.SPR });
  canvas.id = id;
  const view = el('div', { class: `sheet ${night ? 'is-night' : ''}` }, canvas);
  for (const { title, y } of layout.titles)
    view.append(
      el('div', { class: 'sheet-title', style: `left:${6 * state.zoom}px;top:${(y + 8) * state.zoom - 17}px` }, title),
    );
  return view;
}

function describe(item: SheetItem | undefined): string {
  if (!item?.id) return t('registry.hover.none');
  const parts = [item.id, t('registry.hover.size', { w: item.w, h: item.h })];
  const s = item.sprite;
  if (s?.fw && s.fh) parts.push(t('registry.hover.footprint', { fw: s.fw, fh: s.fh }));
  if (s?.emv || s?.emp) parts.push(t('registry.hover.night'));
  return parts.join('  ·  ');
}

function bar(label: StringKey, kind: string, filled: number, total: number): HTMLElement[] {
  // The fill snaps to whole segments: 12 CSS px each at 2×.
  const seg = 6 * UI_SCALE;
  return [
    el('span', {}, t(label)),
    el(
      'span',
      { class: `bar ${kind}`, style: `width:${total * seg + 4}px` },
      el('i', { style: `width:${filled * seg}px` }),
    ),
  ];
}

function kit(art: Art): HTMLElement {
  const { SPR } = art;
  const iconStrip = el('div', { class: 'icons' });
  for (const s of Object.values(SPR.mini)) iconStrip.append(s.p.canvas(2));
  for (const s of Object.values(SPR.bubble)) iconStrip.append(s.p.canvas(2));
  for (const s of Object.values(SPR.icon)) iconStrip.append(s.p.canvas(3));
  for (const s of Object.values(SPR.icon)) iconStrip.append(s.p.canvas(2));

  const swatch = (cls: string, key: StringKey): HTMLElement => el('span', { class: cls }, t(key));

  return el(
    'section',
    { class: 'panel', id: 'kit' },
    el('h2', {}, t('kit.title')),
    el('p', { class: 'dim' }, t('kit.note')),
    el(
      'div',
      { class: 'kit' },
      el(
        'div',
        { class: 'stack' },
        el('h3', {}, t('kit.panels')),
        el(
          'div',
          { class: 'row top' },
          el(
            'div',
            { class: 'panel' },
            el('h2', {}, t('kit.panel.standard')),
            el('p', {}, t('kit.panel.standard.body')),
          ),
          el('div', { class: 'panel gold' }, el('h2', {}, t('kit.panel.gold')), el('p', {}, t('kit.panel.gold.body'))),
        ),
        el('h3', {}, t('kit.buttons')),
        el(
          'div',
          { class: 'row' },
          button(t('kit.button.default'), {}),
          button(t('kit.button.primary'), { class: 'gold' }),
          button(t('kit.button.confirm'), { class: 'teal' }),
          button(t('kit.button.destructive'), { class: 'red' }),
          button(t('kit.button.disabled'), { disabled: true }),
        ),
        el('p', { class: 'dim' }, t('kit.buttons.hint')),
      ),
      el(
        'div',
        { class: 'stack' },
        el('h3', {}, t('kit.bars')),
        el(
          'div',
          { class: 'bars' },
          ...bar('kit.bar.rank', 'gold', 13, 18),
          ...bar('kit.bar.happiness', 'teal', 15, 18),
          ...bar('kit.bar.power', 'blue', 18, 18),
          ...bar('kit.bar.risk', 'red', 4, 18),
        ),
        el('h3', {}, t('kit.type')),
        el('p', { class: 'display' }, t('kit.type.display')),
        el(
          'div',
          { class: 'swatches' },
          swatch('', 'kit.type.text'),
          swatch('title', 'kit.type.title'),
          swatch('dim', 'kit.type.secondary'),
          swatch('accent', 'kit.type.accent'),
          swatch('good', 'kit.type.good'),
          swatch('bad', 'kit.type.bad'),
          swatch('info', 'kit.type.info'),
        ),
      ),
    ),
    el('h3', { style: 'margin-top:12px' }, t('kit.icons')),
    iconStrip,
  );
}

export function mountDevPage(root: HTMLElement, art: Art, info: { artMs: number }): void {
  const state = stateFromUrl();
  const reference = layoutSheet(referenceGroups(art.SPR));
  const registry = layoutSheet(registryGroups(art));

  const render = (): void => {
    const readout = el('p', { class: 'readout accent', id: 'readout' }, describe(undefined));
    const registryView = sheetView('sheet-registry', registry, art, state, state.night);
    registryView.addEventListener('mousemove', (e) => {
      const box = (registryView.firstElementChild as HTMLCanvasElement).getBoundingClientRect();
      readout.textContent = describe(
        itemAt(registry, (e.clientX - box.left) / state.zoom, (e.clientY - box.top) / state.zoom),
      );
    });
    registryView.addEventListener('mouseleave', () => {
      readout.textContent = describe(undefined);
    });

    const set = (change: Partial<State>): void => {
      Object.assign(state, change);
      render();
    };
    const zoomButtons = (): HTMLElement =>
      el(
        'div',
        { class: 'row' },
        el('span', { class: 'dim' }, t('dev.zoom')),
        ...ZOOMS.map((z) =>
          button(t('dev.zoom.option', { n: z }), { down: state.zoom === z, onclick: () => set({ zoom: z }) }),
        ),
      );

    root.replaceChildren(
      el(
        'main',
        { class: 'dev' },
        el(
          'header',
          { class: 'panel gold dev-head' },
          el(
            'div',
            {},
            el('h1', {}, t('app.title')),
            el('p', { class: 'accent' }, `${t('dev.build', { version: __APP_VERSION__ })}  ·  ${t('dev.milestone')}`),
            el('p', {}, t('dev.intro')),
            el('p', {}, el('a', { class: 'hud-link', href: './' }, t('dev.world'))),
          ),
          el(
            'p',
            { class: 'dim', id: 'stats' },
            t('dev.stats', { sprites: art.sprites.size + art.glows.size, ms: Math.round(info.artMs) }),
          ),
        ),
        el(
          'section',
          { class: 'panel' },
          el('div', { class: 'row spread' }, el('h2', {}, t('sheet.title')), zoomButtons()),
          el('p', { class: 'dim' }, t('sheet.note')),
          sheetView('sheet-reference', reference, art, state, false),
        ),
        el(
          'section',
          { class: 'panel' },
          el(
            'div',
            { class: 'row spread' },
            el('h2', {}, t('registry.title')),
            el(
              'div',
              { class: 'row' },
              el('span', { class: 'dim' }, t('dev.time')),
              button(t('dev.day'), { down: !state.night, onclick: () => set({ night: false }) }),
              button(t('dev.night'), { down: state.night, onclick: () => set({ night: true }) }),
              zoomButtons(),
            ),
          ),
          el('p', { class: 'dim' }, t('registry.note')),
          readout,
          registryView,
        ),
        kit(art),
      ),
    );
  };
  render();
}
