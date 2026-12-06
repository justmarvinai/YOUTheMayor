// Packs and unpacks saves off the main thread (compress.ts).
import { gunzip, gzip, type PackReply, type PackRequest } from './compress';

self.onmessage = async (e: MessageEvent<PackRequest>): Promise<void> => {
  const { id, op, bytes } = e.data;
  try {
    const out = op === 'gzip' ? await gzip(bytes) : await gunzip(bytes);
    postMessage({ id, bytes: out } satisfies PackReply, { transfer: [out.buffer] });
  } catch (err) {
    postMessage({ id, error: String(err) } satisfies PackReply);
  }
};
