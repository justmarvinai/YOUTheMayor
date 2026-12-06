// The temporary build bar of milestone M3: plain buttons for the roads, every building and the tools, and a
// status line above them that says what the tool in hand does, what just happened, or why a click did nothing.
// A selected building gets its buttons there too. The real build bar, with mini icons, prices and counts, comes
// with the economy in M4 (docs/UI_UX.md section 3).
import { BUILDINGS, type BuildingDef } from '../data/buildings';
import { COVERS, coverCode } from '../data/covers';
import { type StringKey, t } from '../data/strings';
import { canDemolish } from '../sim/actions';
import type { City } from '../sim/city';
import { el } from './dom';
import type { Tone, Tool, Tools } from './tools';

/** How long news of something done, or of a problem, stays before the hint comes back, in milliseconds. */
const NEWS_MS = 3500;

function button(label: string, onclick: () => void, title?: string): HTMLButtonElement {
  return el('button', { class: 'btn', type: 'button', title, onclick }, el('span', {}, label));
}

export class BuildBar {
  /** The status line and the bar, stacked, for the bottom of the screen. */
  readonly element: HTMLElement;
  private readonly tools: Tools;
  private readonly city: () => City;
  private readonly picks: { tool: Tool; button: HTMLButtonElement }[] = [];
  private readonly undoButton: HTMLButtonElement;
  private readonly text = el('span', { class: 'status-text' });
  private readonly actions = el('span', { class: 'status-actions' });
  private readonly lookButton: HTMLButtonElement;
  private readonly demolishButton: HTMLButtonElement;
  private hint = '';
  private timer = 0;

  constructor(tools: Tools, city: () => City) {
    this.tools = tools;
    this.city = city;
    const pick = (tool: Tool, label: string, title?: string): HTMLButtonElement => {
      const b = button(label, () => tools.toggle(tool), title);
      this.picks.push({ tool, button: b });
      return b;
    };
    /** The name of a key's action, with the key, for a tooltip. */
    const keyed = (name: StringKey, key: StringKey): string => t('tool.key', { name: t(name), key: t(key) });
    const group = (name: StringKey, ...buttons: HTMLElement[]): HTMLElement =>
      el('div', { class: 'bar-group' }, el('span', { class: 'bar-label dim' }, t(name)), ...buttons);

    const roads = COVERS.map((d) => pick({ kind: 'cover', code: coverCode(d.id) }, t(`cover.${d.id}` as StringKey)));
    // Every building but those a city has once from the start and keeps (the Town Hall).
    const buildings = BUILDINGS.flatMap((d, i) =>
      d.permanent ? [] : [pick({ kind: 'build', def: i }, t(`building.${d.id}` as StringKey))],
    );
    this.undoButton = button(t('tool.undo'), () => tools.undo(), keyed('tool.undo', 'key.undo'));
    const bar = el(
      'div',
      { class: 'panel buildbar' },
      el(
        'div',
        { class: 'bar-row' },
        group('bar.roads', ...roads),
        group(
          'bar.tools',
          pick({ kind: 'bulldoze' }, t('tool.bulldoze'), keyed('tool.bulldoze', 'key.bulldoze')),
          pick({ kind: 'move' }, t('tool.move'), keyed('tool.move', 'key.move')),
          pick({ kind: 'land' }, t('tool.land')),
          this.undoButton,
        ),
      ),
      el('div', { class: 'bar-row' }, group('bar.buildings', ...buildings)),
    );

    this.lookButton = button(t('select.look'), () => tools.rotate(), keyed('select.look', 'key.look'));
    this.demolishButton = button(
      t('select.demolish'),
      () => tools.demolishSelected(),
      keyed('select.demolish', 'key.demolish'),
    );
    this.actions.append(
      this.lookButton,
      button(t('select.move'), () => tools.lift(tools.selected), keyed('select.move', 'key.move')),
      this.demolishButton,
    );
    const status = el('div', { class: 'panel status' }, this.text, this.actions);
    this.element = el('div', { class: 'hud-bottom' }, status, bar);
    this.sync();
  }

  /** Show the tool in hand, the selection and what can be undone as they are now. */
  sync(): void {
    const tools = this.tools;
    for (const { tool, button } of this.picks) button.classList.toggle('is-down', tools.same(tool));
    this.undoButton.disabled = tools.history.size === 0;
    const id = tools.selected;
    this.actions.hidden = true;
    if (id < 0 || tools.holding >= 0) return;
    const city = this.city();
    if (!city.world.entities.alive(id)) return;
    this.actions.hidden = false;
    const def = BUILDINGS[city.world.entities.def[id] as number] as BuildingDef;
    this.lookButton.hidden = def.variants.length < 2;
    this.demolishButton.disabled = !canDemolish(city, id);
  }

  /** A line for the status bar. A hint stays; news and problems give way to the hint again after a while. */
  say(text: string, tone: Tone): void {
    window.clearTimeout(this.timer);
    if (tone === 'hint') this.hint = text;
    else this.timer = window.setTimeout(() => this.show(this.hint, 'hint'), NEWS_MS);
    this.show(text, tone);
  }

  private show(text: string, tone: Tone): void {
    this.text.textContent = text;
    this.text.className = `status-text${tone === 'problem' ? ' bad' : tone === 'done' ? ' good' : ''}`;
  }
}
