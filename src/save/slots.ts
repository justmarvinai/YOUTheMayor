// Three save slots in the browser, and in each the last three saves of its career, so that one bad write never
// costs a city: loading takes the newest save that reads and falls back to the one before. A small index record
// says which slot was played last and what each kept save holds, so the slot list unpacks nothing. A save and the
// index are written in one transaction.
//
// Saves are packed with gzip. A save written while the page closes is stored unpacked, because there is no time
// to wait for the worker; loading tells the two apart by their first bytes.

import type { KeyValueStore } from '../platform/storage';
import { type Career, currentCity } from '../sim/career';
import { type ReadCareer, readCareer, writeCareer } from './codec';
import { isGzip, type Packer } from './compress';
import { decodeDoc, encodeDoc, isContainer, SaveError } from './format';
import { CURRENT_VERSION, migrate } from './migrate';

export const SLOTS = 3;
/** Saves kept per slot. */
export const KEPT = 3;

/** What the slot list shows of a save, without unpacking it. */
export interface SaveSummary {
  /** When it was written, in milliseconds since 1970. */
  saved: number;
  version: number;
  career: string;
  city: string;
  buildings: number;
  plots: number;
  playMs: number;
  /** City Rank and citizens. Saves from before milestone M4 have none. */
  rank?: number;
  population?: number;
}

interface Meta {
  /** The slot played last, from 1 to SLOTS, or 0 before the first save. */
  last: number;
  /** For each slot (index 0 is slot 1), its kept saves by position in the ring; null where there is none. */
  slots: (SaveSummary | null)[][];
}

export interface Loaded extends ReadCareer {
  summary: SaveSummary;
  /** 0 if the newest save was loaded; 1 or 2 if it could not be read and an older one was. */
  older: number;
}

const META = 'meta';
const bodyKey = (slot: number, at: number): string => `slot${slot}.${at}`;
const emptyRing = (): (SaveSummary | null)[] => new Array(KEPT).fill(null);

/** Turn a career into the bytes of a save file. */
export async function packCareer(career: Career, packer: Packer, now = Date.now()): Promise<Uint8Array> {
  return packer.gzip(encodeDoc(writeCareer(career, now)));
}

/** Read a save file or a stored save: unpack, check, migrate, build the career. Throws a SaveError. */
export async function unpackCareer(bytes: Uint8Array, packer: Packer): Promise<ReadCareer> {
  let raw = bytes;
  if (isGzip(bytes)) {
    try {
      raw = await packer.gunzip(bytes);
    } catch {
      throw new SaveError('damaged', 'packing');
    }
  } else if (!isContainer(bytes)) throw new SaveError('not-a-save');
  return readCareer(migrate(decodeDoc(raw)));
}

/** What the slot list shows of a career, saved at a given time. */
export function summarise(career: Career, saved: number): SaveSummary {
  const city = currentCity(career);
  return {
    saved,
    version: CURRENT_VERSION,
    career: career.id,
    city: city.name,
    buildings: city.world.entities.count,
    plots: city.land.count,
    playMs: city.playMs,
    rank: city.economy.rank,
    population: city.economy.population,
  };
}

/** Positions in a ring, newest save first. */
function newestFirst(ring: readonly (SaveSummary | null)[]): { at: number; summary: SaveSummary }[] {
  const kept: { at: number; summary: SaveSummary }[] = [];
  ring.forEach((summary, at) => {
    if (summary) kept.push({ at, summary });
  });
  return kept.sort((a, b) => b.summary.saved - a.summary.saved);
}

function isSummary(v: unknown): v is SaveSummary {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.saved === 'number' &&
    typeof s.version === 'number' &&
    typeof s.career === 'string' &&
    typeof s.city === 'string' &&
    typeof s.buildings === 'number' &&
    typeof s.plots === 'number' &&
    typeof s.playMs === 'number'
  );
}

function readMeta(v: unknown): Meta | null {
  if (typeof v !== 'object' || v === null) return null;
  const m = v as Record<string, unknown>;
  if (typeof m.last !== 'number' || !Array.isArray(m.slots) || m.slots.length !== SLOTS) return null;
  const slots = m.slots.map((ring) =>
    Array.isArray(ring) && ring.length === KEPT ? ring.map((s) => (isSummary(s) ? s : null)) : emptyRing(),
  );
  return { last: m.last, slots };
}

export class SaveSlots {
  private readonly store: KeyValueStore;
  private readonly packer: Packer;
  private meta: Meta;
  /** Every save takes a ticket when it starts; a slow one that finishes after a newer one is not written. */
  private issued = 0;
  private landed = 0;

  private constructor(store: KeyValueStore, packer: Packer, meta: Meta) {
    this.store = store;
    this.packer = packer;
    this.meta = meta;
  }

  static async open(store: KeyValueStore, packer: Packer): Promise<SaveSlots> {
    const meta = readMeta(await store.get(META)) ?? (await rebuild(store, packer));
    return new SaveSlots(store, packer, meta);
  }

  /** The slot played last, or 0. */
  get last(): number {
    return this.meta.last;
  }

  /** The newest save of every slot, or null for an empty one. Index 0 is slot 1. */
  list(): (SaveSummary | null)[] {
    return this.meta.slots.map((ring) => newestFirst(ring)[0]?.summary ?? null);
  }

  /**
   * Save a career into a slot as the newest of its kept saves; the oldest gives way. With `quick` it is stored
   * unpacked and the write starts before this returns: for a page that is closing.
   */
  async save(slot: number, career: Career, quick = false): Promise<SaveSummary> {
    const ticket = ++this.issued;
    const now = Date.now();
    const bytes = encodeDoc(writeCareer(career, now));
    const summary = summarise(career, now);
    const body = quick ? bytes : await this.packer.gzip(bytes);
    if (ticket < this.landed) return summary;
    this.landed = ticket;
    const meta: Meta = { last: slot, slots: this.meta.slots.map((ring) => [...ring]) };
    const ring = meta.slots[slot - 1];
    if (!ring) throw new Error(`No slot ${slot}`);
    const free = ring.indexOf(null);
    const oldest = newestFirst(ring).at(-1)?.at ?? 0;
    const at = free >= 0 ? free : oldest;
    ring[at] = summary;
    this.meta = meta;
    try {
      await this.store.write([
        [bodyKey(slot, at), body],
        [META, meta],
      ]);
    } catch (e) {
      this.meta = readMeta(await this.store.get(META).catch(() => null)) ?? this.meta;
      throw e;
    }
    return summary;
  }

  /**
   * Load the newest save of a slot that can be read, or null for an empty slot. Throws if none can be read, or
   * if the slot holds a save from a newer version of the game: then it must not be played, or the older saves
   * would soon replace the newer ones.
   */
  async load(slot: number): Promise<Loaded | null> {
    const kept = newestFirst(this.meta.slots[slot - 1] ?? []);
    if (kept.length === 0) return null;
    if (kept.some((k) => k.summary.version > CURRENT_VERSION)) throw new SaveError('newer');
    // Only saves of the career the newest one belongs to: a slot that was given another city must never fall
    // back to the city it held before.
    const career = kept[0]?.summary.career;
    let first: unknown;
    for (const [older, { at, summary }] of kept.filter((k) => k.summary.career === career).entries()) {
      try {
        const body = await this.store.get(bodyKey(slot, at));
        if (!(body instanceof Uint8Array)) throw new SaveError('damaged', 'missing');
        return { ...(await unpackCareer(body, this.packer)), summary, older };
      } catch (e) {
        first ??= e;
      }
    }
    throw first;
  }

  /** The newest save of a slot as the bytes of a save file, or null for an empty slot. */
  async file(slot: number): Promise<Uint8Array | null> {
    const newest = newestFirst(this.meta.slots[slot - 1] ?? [])[0];
    if (!newest) return null;
    const body = await this.store.get(bodyKey(slot, newest.at));
    if (!(body instanceof Uint8Array)) throw new SaveError('damaged', 'missing');
    return isGzip(body) ? body : this.packer.gzip(body);
  }

  /** Delete every save of a slot. A save into it that is still under way is dropped. */
  async wipe(slot: number): Promise<void> {
    this.landed = ++this.issued;
    const meta: Meta = { last: this.meta.last, slots: this.meta.slots.map((ring) => [...ring]) };
    meta.slots[slot - 1] = emptyRing();
    this.meta = meta;
    await this.store.write(
      [[META, meta]],
      Array.from({ length: KEPT }, (_, at) => bodyKey(slot, at)),
    );
  }
}

/** Without an index (the first start, or an index that was damaged), look at every place a save may be. */
async function rebuild(store: KeyValueStore, packer: Packer): Promise<Meta> {
  const meta: Meta = { last: 0, slots: Array.from({ length: SLOTS }, emptyRing) };
  let newest = 0;
  for (let slot = 1; slot <= SLOTS; slot++)
    for (let at = 0; at < KEPT; at++) {
      const body = await store.get(bodyKey(slot, at)).catch(() => undefined);
      if (!(body instanceof Uint8Array)) continue;
      try {
        const { career, saved } = await unpackCareer(body, packer);
        (meta.slots[slot - 1] as (SaveSummary | null)[])[at] = summarise(career, saved);
        if (saved > newest) {
          newest = saved;
          meta.last = slot;
        }
      } catch {
        // Unreadable: it stays out of the index, and the next save into its place replaces it.
      }
    }
  return meta;
}
