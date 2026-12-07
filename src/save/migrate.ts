// Saves never break (docs/ARCHITECTURE.md section 7). Every save carries the version of its format, and loading
// runs it through one migration per version until it is current. Each migration gets a test with a stored sample
// save of the version it starts from (tests/fixtures/saves/).
//
// A migration works on the stored document only and never reads the game's current data or constants: those
// may change later, and a migration must always do the same thing to the same save.
import { hash2 } from '../core/rng';
import { VERSION_4 } from './codec';
import { bytesOf, type SaveDoc, SaveError } from './format';

/** The version this build writes. */
export const CURRENT_VERSION = VERSION_4;

/** Turns a document of one version into the next version up. */
export type Migration = (doc: SaveDoc) => SaveDoc;

const bad = (what: string): SaveError => new SaveError('damaged', what);

/**
 * Version 1 to 2 (milestone M4): every city gets an economy (the starting coins of the time, Hamlet rank, no
 * upgrades) and its stream for bubbles; buildings get a planting time (none yet: the loader gives each field its
 * own); and a farm field's look becomes its crop, where version 1 counted the crop's four growth stages as looks.
 */
export function v1to2(doc: SaveDoc): SaveDoc {
  const blocks = [...doc.blocks];
  const data = structuredClone(doc.data) as { cities?: unknown };
  if (!Array.isArray(data.cities)) throw bad('cities');
  for (const c of data.cities as Record<string, unknown>[]) {
    if (typeof c !== 'object' || c === null) throw bad('city');
    const b = c.buildings as Record<string, unknown> | undefined;
    const random = c.random as Record<string, unknown> | undefined;
    if (!b || !random || typeof c.seed !== 'number') throw bad('city');
    const count = b.count;
    const defs = b.defs;
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || !Array.isArray(defs))
      throw bad('buildings');
    random.bubbles = (hash2(c.seed, 2, 9) * 4294967296) | 0;
    c.economy = { coins: '60', earned: '0', food: '0', rank: 1, upgrades: [] };

    const farm = defs.indexOf('industry.farm-field');
    if (farm >= 0) {
      const defAt = typeof b.def === 'number' ? blocks[b.def] : undefined;
      const lookAt = typeof b.variant === 'number' ? blocks[b.variant] : undefined;
      if (!defAt || !lookAt || defAt.length !== count * 2 || lookAt.length !== count) throw bad('buildings');
      const def = new Uint16Array(defAt.slice().buffer);
      const look = lookAt.slice();
      for (let i = 0; i < count; i++) if (def[i] === farm) look[i] = Math.floor((look[i] as number) / 4);
      blocks[b.variant as number] = look;
    }
    b.planted = blocks.push(bytesOf(new Float64Array(count).fill(Number.NaN))) - 1;
  }
  return { version: 2, data, blocks };
}

/**
 * Version 2 to 3 (milestone M4): every city learns when it was last played, for idle income. A version 2 save was
 * written while its city was played, so that is the time it was saved.
 */
export function v2to3(doc: SaveDoc): SaveDoc {
  const data = structuredClone(doc.data) as { saved?: unknown; cities?: unknown };
  if (!Array.isArray(data.cities)) throw bad('cities');
  const saved = typeof data.saved === 'number' && Number.isFinite(data.saved) && data.saved > 0 ? data.saved : 0;
  for (const c of data.cities as unknown[]) {
    if (typeof c !== 'object' || c === null) throw bad('city');
    (c as Record<string, unknown>).lastPlayed = saved;
  }
  return { version: 3, data, blocks: [...doc.blocks] };
}

/**
 * Version 3 to 4 (milestone M6): the city's Food becomes the first material of its stockpile. A save of version 3
 * knows no other material.
 */
export function v3to4(doc: SaveDoc): SaveDoc {
  const data = structuredClone(doc.data) as { cities?: unknown };
  if (!Array.isArray(data.cities)) throw bad('cities');
  for (const c of data.cities as unknown[]) {
    if (typeof c !== 'object' || c === null) throw bad('city');
    const eco = (c as Record<string, unknown>).economy;
    if (typeof eco !== 'object' || eco === null) throw bad('economy');
    const e = eco as Record<string, unknown>;
    if (typeof e.food !== 'string') throw bad('food');
    e.materials = e.food === '0' ? {} : { food: e.food };
    delete e.food;
  }
  return { version: 4, data, blocks: [...doc.blocks] };
}

/** MIGRATIONS[v] upgrades a save of version v to v + 1. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = { 1: v1to2, 2: v2to3, 3: v3to4 };

/** Bring a document up to the current version. Throws a SaveError for a save from a newer game or one too old. */
export function migrate(doc: SaveDoc, migrations = MIGRATIONS, current = CURRENT_VERSION): SaveDoc {
  if (doc.version > current) throw new SaveError('newer', `version ${doc.version}`);
  let d = doc;
  while (d.version < current) {
    const step = migrations[d.version];
    if (!step) throw new SaveError('older', `version ${d.version}`);
    const next = step(d);
    if (next.version !== d.version + 1)
      throw new Error(`The migration from version ${d.version} did not end one higher`);
    d = next;
  }
  return d;
}
