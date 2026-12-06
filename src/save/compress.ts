// gzip for saves, with the browser's own CompressionStream. In the game it runs in a worker
// (compress.worker.ts), so packing even a very large city never holds up a frame; where there are no workers
// (the unit tests, in Node) it runs in place.

/** Something that packs and unpacks save bytes. */
export interface Packer {
  gzip(bytes: Uint8Array): Promise<Uint8Array>;
  gunzip(bytes: Uint8Array): Promise<Uint8Array>;
}

async function pipe(bytes: Uint8Array, through: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const stream = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(through);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export const gzip = (bytes: Uint8Array): Promise<Uint8Array> => pipe(bytes, new CompressionStream('gzip'));
export const gunzip = (bytes: Uint8Array): Promise<Uint8Array> => pipe(bytes, new DecompressionStream('gzip'));

/** Whether bytes are gzip data. */
export const isGzip = (bytes: Uint8Array): boolean => bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;

/** Packing on the calling thread. */
export const packInPlace: Packer = { gzip, gunzip };

export interface PackRequest {
  id: number;
  op: 'gzip' | 'gunzip';
  bytes: Uint8Array;
}

export type PackReply = { id: number; bytes: Uint8Array } | { id: number; error: string };

/** Packing in a worker of its own, started on first use. Falls back to packing in place where workers fail. */
export function packInWorker(): Packer {
  let worker: Worker | null | undefined;
  let next = 1;
  const waiting = new Map<number, { resolve: (b: Uint8Array) => void; reject: (e: Error) => void }>();
  const start = (): Worker | null => {
    if (worker !== undefined) return worker;
    try {
      worker = new Worker(new URL('./compress.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<PackReply>) => {
        const job = waiting.get(e.data.id);
        waiting.delete(e.data.id);
        if (!job) return;
        if ('bytes' in e.data) job.resolve(e.data.bytes);
        else job.reject(new Error(e.data.error));
      };
      worker.onerror = () => {
        for (const job of waiting.values()) job.reject(new Error('The packing worker failed'));
        waiting.clear();
      };
    } catch {
      worker = null;
    }
    return worker;
  };
  const run = (op: PackRequest['op'], bytes: Uint8Array): Promise<Uint8Array> => {
    const w = typeof Worker === 'undefined' ? null : start();
    if (!w) return op === 'gzip' ? gzip(bytes) : gunzip(bytes);
    return new Promise((resolve, reject) => {
      const id = next++;
      waiting.set(id, { resolve, reject });
      // A copy goes to the worker, so the caller may keep using its bytes.
      const copy = bytes.slice();
      w.postMessage({ id, op, bytes: copy } satisfies PackRequest, [copy.buffer]);
    });
  };
  return { gzip: (b) => run('gzip', b), gunzip: (b) => run('gunzip', b) };
}
