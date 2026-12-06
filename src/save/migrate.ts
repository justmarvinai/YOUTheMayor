// Saves never break (docs/ARCHITECTURE.md section 7). Every save carries the version of its format, and loading
// runs it through one migration per version until it is current. Each migration gets a test with a stored sample
// save of the version it starts from (tests/fixtures/saves/).
import { VERSION_1 } from './codec';
import { type SaveDoc, SaveError } from './format';

/** The version this build writes. */
export const CURRENT_VERSION = VERSION_1;

/** Turns a document of one version into the next version up. */
export type Migration = (doc: SaveDoc) => SaveDoc;

/** MIGRATIONS[v] upgrades a save of version v to v + 1. There are none yet: version 1 is the first. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {};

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
