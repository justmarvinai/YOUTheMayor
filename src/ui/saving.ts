// The page's saves: which slot the city on screen belongs to, saving it every thirty seconds and when the page is
// hidden or closed, and the slot operations of the save panel (play, new city, export, import, delete).
//
// Slot operations and saves run one after another, so a save never meets a switch half done. The save written
// while the page is hidden or closes skips that queue: it has to start before the page is gone.
//
// A page whose address asks for a particular city (`?seed`, `?stress`) never touches the saves, so links for
// screenshots and tests cannot replace a player's city.
//
// Nothing is written while the city on screen waits behind the title screen: it is not being played, and a new
// city is not kept until the player starts it.

import { t } from '../data/strings';
import { chooseFile, downloadFile } from '../platform/files';
import { holdLock } from '../platform/lock';
import { openIndexedDb } from '../platform/storage';
import type { ReadCareer } from '../save/codec';
import { type Packer, packInPlace, packInWorker } from '../save/compress';
import { SaveError } from '../save/format';
import { type Loaded, packCareer, SaveSlots, type SaveSummary, SLOTS, summarise, unpackCareer } from '../save/slots';
import { type Career, currentCity, newCareer } from '../sim/career';
import { type City, foundCity } from '../sim/city';
import type { Tone } from './tools';

const DATABASE = 'mayor-madness';
const LOCK = 'mayor-madness.saves';
/** How long a page waits for the lock of a page that is closing (a reload), before it decides another tab has it. */
const LOCK_WAIT_MS = 3000;
/** docs/ARCHITECTURE.md section 7. */
const AUTOSAVE_MS = 30_000;
/** What a save file is called, for the file picker. */
export const SAVE_FILE = '.mayor';

/** What the saves need from the page. */
export interface SavingHost {
  /** Put a city on screen. False if this browser cannot draw it. */
  show(city: City): boolean;
  /** The city on screen: the career's own, or a test city. */
  shown(): City | undefined;
  /** Whether the city on screen is being played: false while the title screen is up. */
  playing(): boolean;
  /** Write into a city what only the page knows (where the camera is), just before it is saved. */
  store(city: City): void;
  /** The seed of a new city. */
  seed(): number;
  say(text: string, tone: Tone): void;
  /** Something about the saves changed. */
  changed(): void;
}

/** Why the page does not save: no storage in this browser, another tab has the saves, or the address chose a city. */
export type Off = 'storage' | 'tab' | 'address';

/** The text for a save that could not be read. */
function readProblem(e: unknown): string {
  return t(e instanceof SaveError ? (`save.error.${e.problem}` as const) : 'save.error.damaged');
}

/** The text for a save that could not be written. */
function writeProblem(e: unknown): string {
  return t(e instanceof DOMException && e.name === 'QuotaExceededError' ? 'save.error.full' : 'save.error.write');
}

const lostText = (count: number): string => (count === 1 ? t('save.lost.one') : t('save.lost', { count }));

const fileName = (city: string): string =>
  t('save.file', {
    // A name read from a file may hold anything; keep letters, digits, spaces and dashes.
    city: city.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || t('save.file.city'),
    date: new Date().toISOString().slice(0, 10),
  });

export class Saving {
  /** The career being played, or null on a page whose address chose its city. */
  career: Career | null = null;
  /** Its slot, from 1 to SLOTS, or 0 when it has none. */
  slot = 0;
  off: Off | null = null;
  /** When the career was last saved, in milliseconds since 1970; 0 if never. */
  savedAt = 0;
  /** Why the last save failed, or empty. */
  failed = '';
  /** Something the player must read when the save panel opens, or empty. */
  notice = '';
  /** Whether the career came out of a slot when the page started, rather than being founded then. */
  loaded = false;

  private readonly host: SavingHost;
  private slots: SaveSlots | null = null;
  private packer: Packer = packInPlace;
  private writable = false;
  private queue: Promise<void> = Promise.resolve();
  private closing: Promise<void> = Promise.resolve();
  /** The time played when the last save of a hiding or closing page was written: one is enough. */
  private quickAt = -1;

  constructor(host: SavingHost) {
    this.host = host;
  }

  /**
   * Open the saves and give the city to show first: the one played last, or a new one in the first empty slot.
   * With `given` (a city the address asked for), the saves are not opened at all.
   */
  async start(given: City | null): Promise<City> {
    this.listen();
    if (given) {
      this.off = 'address';
      return given;
    }
    try {
      this.packer = packInWorker();
      this.slots = await SaveSlots.open(await openIndexedDb(DATABASE), this.packer);
    } catch {
      this.off = 'storage';
      return this.found(0);
    }
    this.writable = await holdLock(LOCK, LOCK_WAIT_MS);
    if (!this.writable) this.off = 'tab';
    const list = this.slots.list();
    // The slot played last; if it was emptied since, the one saved most recently.
    let last = list[this.slots.last - 1] ? this.slots.last : 0;
    if (!last) {
      let newest = 0;
      list.forEach((s, i) => {
        if (s && s.saved > newest) {
          newest = s.saved;
          last = i + 1;
        }
      });
    }
    if (last) {
      try {
        const loaded = await this.slots.load(last);
        if (loaded) {
          this.loaded = true;
          return this.enter(last, loaded);
        }
      } catch (e) {
        this.notice = t('save.error.load', { slot: last, why: readProblem(e) });
      }
    }
    const city = this.found(this.writable ? list.indexOf(null) + 1 : 0);
    void this.save();
    return city;
  }

  /** Whether this page writes saves at all. */
  get canWrite(): boolean {
    return this.slots !== null && this.writable;
  }

  /** What each slot holds; the slot being played as it is now, not as it was at its last save. */
  list(): (SaveSummary | null)[] {
    const list = this.slots?.list() ?? new Array<SaveSummary | null>(SLOTS).fill(null);
    if (this.career && this.slot) list[this.slot - 1] = summarise(this.career, this.savedAt);
    return list;
  }

  /** One line for the city panel: whether this city is kept, and since when. */
  /** Whether the city on screen is not being saved for a reason the player should see: the line says why. */
  get warns(): boolean {
    return (this.off !== null && this.off !== 'address') || (!this.off && !this.slot) || this.failed !== '';
  }

  line(): string {
    if (this.off) return t(`save.off.${this.off}`);
    if (!this.slot) return t('save.off.full');
    if (this.failed) return t('save.failed', { why: this.failed });
    if (!this.savedAt) return t('save.never');
    return t('save.at', { time: new Date(this.savedAt).toLocaleTimeString(undefined, { timeStyle: 'short' }) });
  }

  /** Save now, after whatever is under way. */
  save(): Promise<void> {
    return this.run(() => this.write(false));
  }

  /** Save now, and say how it went. */
  async saveNow(): Promise<void> {
    await this.save();
    this.host.say(
      this.failed ? t('save.failed', { why: this.failed }) : t('save.done'),
      this.failed ? 'problem' : 'done',
    );
  }

  /** Resolves when no save and no slot operation is under way. */
  async idle(): Promise<void> {
    let queue: Promise<void>;
    do {
      queue = this.queue;
      await Promise.all([queue, this.closing]);
    } while (queue !== this.queue);
  }

  /** Play a slot. For the slot being played: back to its city, if a test city is on screen. */
  play(slot: number): Promise<void> {
    return this.run(async () => {
      if (this.career && slot === this.slot) {
        const city = currentCity(this.career);
        if (this.host.shown() !== city) this.host.show(city);
        return;
      }
      let loaded: Loaded | null = null;
      try {
        loaded = (await this.slots?.load(slot)) ?? null;
      } catch (e) {
        this.host.say(t('save.error.load', { slot, why: readProblem(e) }), 'problem');
        return;
      }
      if (!loaded) return;
      await this.write(false);
      this.enter(slot, loaded);
      this.host.show(currentCity(loaded.career));
      this.report(loaded, t('save.loaded', { city: currentCity(loaded.career).name }));
    });
  }

  /** Found a new city in a slot, in place of whatever it held; in slot 0, a city that is not saved. */
  fresh(slot: number): Promise<void> {
    return this.run(async () => {
      if (slot && !this.canWrite) return;
      if (slot !== this.slot) await this.write(false);
      this.host.show(this.found(slot));
      await this.write(false);
      this.host.say(t('save.founded', { city: currentCity(this.career as Career).name }), 'done');
    });
  }

  /** Delete every save of a slot. Deleting the slot being played starts a new city in it. */
  wipe(slot: number): Promise<void> {
    return this.run(async () => {
      if (!this.canWrite) return;
      try {
        await this.slots?.wipe(slot);
      } catch (e) {
        this.host.say(t('save.failed', { why: writeProblem(e) }), 'problem');
        return;
      }
      if (slot === this.slot) {
        this.host.show(this.found(slot));
        await this.write(false);
      } else if (this.career && !this.slot) {
        // A city that found no empty slot gets the one just freed.
        this.slot = slot;
        await this.write(false);
      }
      this.host.say(t('save.deleted', { slot }), 'done');
    });
  }

  /** Let the player pick a save file, then put it into a slot and play it. Call it while handling a click. */
  importInto(slot: number): void {
    if (!this.canWrite) return;
    // The file picker opens outside the queue: if the browser never says the player cancelled, nothing waits.
    void chooseFile(SAVE_FILE).then((file) => {
      if (file) void this.run(() => this.take(slot, file.bytes));
    });
  }

  /** Download a slot as a save file. The slot being played is taken as it is now. */
  exportSlot(slot: number): Promise<void> {
    return this.run(async () => {
      let bytes: Uint8Array | null = null;
      let name = '';
      try {
        if (this.career && slot === this.slot) {
          const city = currentCity(this.career);
          if (this.host.shown() === city) this.host.store(city);
          bytes = await packCareer(this.career, this.packer);
          name = city.name;
        } else if (this.slots) {
          bytes = await this.slots.file(slot);
          name = this.slots.list()[slot - 1]?.city ?? '';
        }
      } catch (e) {
        this.host.say(t('save.error.export', { why: readProblem(e) }), 'problem');
        return;
      }
      if (!bytes) return;
      const file = fileName(name);
      downloadFile(file, bytes);
      this.host.say(t('save.exported', { file }), 'done');
    });
  }

  // ── inside ──

  private run(op: () => Promise<void>): Promise<void> {
    // Every operation reports its own problems to the player; what reaches this catch is a mistake in the code.
    const next = this.queue
      .then(op)
      .catch((e: unknown) => console.error(e))
      .finally(() => this.host.changed());
    this.queue = next;
    return next;
  }

  /** A new city, with a career of its own, in a slot (0 for none). The caller shows it. */
  private found(slot: number): City {
    const city = foundCity({ seed: this.host.seed() });
    this.career = newCareer(city);
    this.slot = slot;
    this.savedAt = 0;
    this.failed = '';
    this.quickAt = -1;
    return city;
  }

  /** Make a loaded career the one being played. The caller shows its city. */
  private enter(slot: number, loaded: Loaded): City {
    this.career = loaded.career;
    this.slot = slot;
    this.savedAt = loaded.saved;
    this.failed = '';
    this.quickAt = -1;
    if (loaded.older) this.notice = t('save.fallback', { slot });
    if (loaded.lost) this.notice = lostText(loaded.lost);
    return currentCity(loaded.career);
  }

  /** Say what happened, unless something went wrong while loading: that is said louder. */
  private report(read: ReadCareer & { older?: number }, done: string): void {
    if (read.older || read.lost) this.host.say(this.notice, 'problem');
    else this.host.say(done, 'done');
  }

  /** Read a save file into a slot and play it. */
  private async take(slot: number, bytes: Uint8Array): Promise<void> {
    let read: ReadCareer;
    try {
      read = await unpackCareer(bytes, this.packer);
    } catch (e) {
      this.host.say(t('save.error.import', { why: readProblem(e) }), 'problem');
      return;
    }
    if (slot !== this.slot) await this.write(false);
    this.career = read.career;
    this.slot = slot;
    this.savedAt = 0;
    this.failed = '';
    this.quickAt = -1;
    this.notice = read.lost ? lostText(read.lost) : '';
    this.host.show(currentCity(read.career));
    await this.write(false);
    this.report(read, t('save.imported', { city: currentCity(read.career).name }));
  }

  /** Write the career into its slot, if this page saves. A failure is remembered and shown, never thrown. */
  private async write(quick: boolean): Promise<void> {
    const { career, slot, slots } = this;
    if (!career || !slot || !slots || !this.writable || !this.host.playing()) return;
    const city = currentCity(career);
    if (this.host.shown() === city) this.host.store(city);
    try {
      const summary = await slots.save(slot, career, quick);
      if (this.career === career) {
        this.savedAt = summary.saved;
        this.failed = '';
      }
    } catch (e) {
      this.quickAt = -1;
      if (this.career === career) this.failed = writeProblem(e);
    }
  }

  /** The page is being hidden or closed: save at once, unpacked, past the queue. */
  private quick(): void {
    if (!this.career || !this.slot || !this.canWrite || !this.host.playing()) return;
    // Hiding and then closing come one after the other, with nothing played in between: one save covers both.
    const played = currentCity(this.career).playMs;
    if (played === this.quickAt) return;
    this.quickAt = played;
    this.closing = this.write(true).finally(() => this.host.changed());
  }

  private listen(): void {
    window.setInterval(() => {
      if (!document.hidden) void this.save();
    }, AUTOSAVE_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.quick();
    });
    window.addEventListener('pagehide', () => this.quick());
  }
}
