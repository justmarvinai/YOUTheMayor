// Where saves are kept: a small store of records by key. In the browser it is IndexedDB, because a large city
// does not fit in localStorage; the unit tests use the one in memory. The desktop version after 0.0.1 brings a
// third.

export interface KeyValueStore {
  get(key: string): Promise<unknown>;
  /**
   * Write and delete records in one transaction: either all of it happens or none. The write has started when
   * this returns, so it can be used while the page closes.
   */
  write(put: readonly (readonly [key: string, value: unknown])[], remove?: readonly string[]): Promise<void>;
}

/** A store in memory, for tests. Values are copied in and out, as IndexedDB does. */
export class MemoryStore implements KeyValueStore {
  readonly records = new Map<string, unknown>();

  async get(key: string): Promise<unknown> {
    return structuredClone(this.records.get(key));
  }

  async write(put: readonly (readonly [string, unknown])[], remove: readonly string[] = []): Promise<void> {
    const copies = put.map(([k, v]) => [k, structuredClone(v)] as const);
    for (const [k, v] of copies) this.records.set(k, v);
    for (const k of remove) this.records.delete(k);
  }
}

const RECORDS = 'records';

/** The game's IndexedDB database, or an error if this browser keeps none (some private modes, storage off). */
export function openIndexedDb(name: string): Promise<KeyValueStore> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('No IndexedDB'));
      return;
    }
    const open = indexedDB.open(name, 1);
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains(RECORDS)) open.result.createObjectStore(RECORDS);
    };
    open.onsuccess = () => resolve(new IdbStore(open.result));
    open.onerror = () => reject(open.error ?? new Error('IndexedDB did not open'));
    open.onblocked = () => reject(new Error('IndexedDB is blocked by another tab'));
  });
}

class IdbStore implements KeyValueStore {
  private readonly db: IDBDatabase;

  constructor(db: IDBDatabase) {
    this.db = db;
  }

  get(key: string): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const request = this.db.transaction(RECORDS, 'readonly').objectStore(RECORDS).get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB read failed'));
    });
  }

  write(put: readonly (readonly [string, unknown])[], remove: readonly string[] = []): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(RECORDS, 'readwrite');
      const records = tx.objectStore(RECORDS);
      for (const [key, value] of put) records.put(value, key);
      for (const key of remove) records.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write was aborted'));
      // Send it now rather than at the end of the task: the page may be closing.
      tx.commit();
    });
  }
}
