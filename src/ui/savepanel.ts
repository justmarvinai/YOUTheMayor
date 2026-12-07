// The save panel of milestone M3: the three slots, with what each holds and when it was saved, and buttons to
// play, start a new city, export, import and delete. A button that would replace or delete a city asks once more.
// The title screen and the settings of milestone M11 take its place (docs/UI_UX.md sections 7 and 8).
import { type StringKey, t } from '../data/strings';
import { SLOTS } from '../save/slots';
import { el } from './dom';
import type { Saving } from './saving';

/** How long a button that asks once more waits for the second click, in milliseconds. */
const SURE_MS = 4000;

function button(label: string, onclick: () => void, cls = ''): HTMLButtonElement {
  return el('button', { class: `btn ${cls}`, type: 'button', onclick }, el('span', {}, label));
}

/** A button that asks once more before it acts, whenever `ask` says the action replaces or deletes a city. */
export function sure(label: string, question: string, ask: () => boolean, act: () => void): HTMLButtonElement {
  let armed = 0;
  const disarm = (): void => {
    window.clearTimeout(armed);
    armed = 0;
    text.textContent = label;
    b.classList.remove('red');
  };
  const b = button(label, () => {
    if (!armed && ask()) {
      text.textContent = question;
      b.classList.add('red');
      armed = window.setTimeout(disarm, SURE_MS);
      return;
    }
    disarm();
    act();
  });
  const text = b.firstElementChild as HTMLElement;
  return b;
}

/** A count with its noun: one key for exactly one, another for every other number. */
const counted = (n: number, one: StringKey, other: StringKey): string =>
  n === 1 ? t(one) : t(other, { count: n.toLocaleString('en') });

/** Time played, as the slot list says it: "25 min played", "2 h 5 min played". */
export const played = (ms: number): string => {
  const m = Math.floor(ms / 60_000);
  return m < 60 ? t('save.played.min', { m }) : t('save.played.hours', { h: Math.floor(m / 60), m: m % 60 });
};

interface Row {
  box: HTMLElement;
  tag: HTMLElement;
  what: HTMLElement;
  details: HTMLElement;
  played: HTMLElement;
  when: HTMLElement;
  play: HTMLButtonElement;
  fresh: HTMLButtonElement;
  exp: HTMLButtonElement;
  imp: HTMLButtonElement;
  del: HTMLButtonElement;
}

export class SavePanel {
  readonly element: HTMLElement;
  private readonly saving: Saving;
  /** Whether the city on screen is the career's own, not a test city. */
  private readonly onOwnCity: () => boolean;
  private readonly notice = el('div', { class: 'bad' });
  private readonly line = el('div', { class: 'dim' });
  private readonly rows: Row[];
  private readonly nowButton: HTMLButtonElement;

  constructor(saving: Saving, onOwnCity: () => boolean) {
    this.saving = saving;
    this.onOwnCity = onOwnCity;
    const filled = (slot: number): boolean => saving.list()[slot - 1] !== null;
    this.rows = Array.from({ length: SLOTS }, (_, i): Row => {
      const slot = i + 1;
      const tag = el('span', { class: 'accent' }, t('save.playing'));
      const what = el('div', {});
      const played = el('span', {});
      const when = el('span', {});
      const details = el('div', { class: 'save-slot-details dim' }, played, when);
      const play = button(t('save.play'), () => void saving.play(slot));
      const fresh = sure(
        t('save.new'),
        t('save.sure.replace'),
        () => filled(slot),
        () => void saving.fresh(slot),
      );
      const exp = button(t('save.export'), () => void saving.exportSlot(slot));
      // The file picker opens only straight from a click, so the import starts in this handler.
      const imp = sure(
        t('save.import'),
        t('save.sure.replace'),
        () => filled(slot),
        () => saving.importInto(slot),
      );
      const del = sure(
        t('save.delete'),
        t('save.sure.delete'),
        () => true,
        () => void saving.wipe(slot),
      );
      const box = el(
        'div',
        { class: 'save-slot' },
        el('div', { class: 'save-slot-head' }, el('span', { class: 'title' }, t('save.slot', { slot })), tag),
        what,
        details,
        el('div', { class: 'save-slot-actions' }, play, fresh, exp, imp, del),
      );
      return { box, tag, what, details, played, when, play, fresh, exp, imp, del };
    });
    this.nowButton = button(t('save.now'), () => void saving.saveNow());
    this.element = el(
      'div',
      { class: 'panel saves' },
      el(
        'div',
        { class: 'saves-head' },
        el('h3', {}, t('save.title')),
        button(t('save.close'), () => this.close()),
      ),
      this.notice,
      this.line,
      ...this.rows.map((r) => r.box),
      el('div', { class: 'saves-foot' }, this.nowButton),
      el('div', { class: 'dim' }, t('save.auto')),
    );
    this.element.hidden = true;
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  open(): void {
    this.element.hidden = false;
    this.sync();
  }

  /** Close the panel. A notice has been read once the panel closes. */
  close(): void {
    this.element.hidden = true;
    this.saving.notice = '';
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  /** Show the slots as they are now. */
  sync(): void {
    if (!this.isOpen) return;
    const s = this.saving;
    this.notice.textContent = s.notice;
    this.notice.hidden = !s.notice;
    this.line.textContent = s.line();
    const list = s.list();
    const write = s.canWrite;
    this.rows.forEach((r, i) => {
      const slot = i + 1;
      const summary = list[i] ?? null;
      const current = s.slot === slot;
      r.tag.hidden = !current;
      if (summary) {
        r.what.textContent = t('save.summary', {
          city: summary.city,
          buildings: counted(summary.buildings, 'save.buildings.one', 'save.buildings'),
          plots: counted(summary.plots, 'save.plots.one', 'save.plots'),
        });
        r.played.textContent = played(summary.playMs);
        r.when.textContent = summary.saved
          ? t('save.when', {
              when: new Date(summary.saved).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
            })
          : t('save.never');
      } else r.what.textContent = t('save.empty');
      r.details.hidden = !summary;
      // The slot being played can be played again only from a test city, to go back to it.
      r.play.disabled = !summary || (current && this.onOwnCity());
      r.fresh.disabled = !write;
      r.exp.disabled = !summary;
      r.imp.disabled = !write;
      r.del.disabled = !write || !summary;
    });
    this.nowButton.disabled = !write || !s.slot;
  }
}
