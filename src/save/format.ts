// The save container: one career as bytes. A small fixed header names the format and its version, compact JSON
// holds everything small, and binary blocks hold what grows with the city (buildings, land, changed ground).
// Every block starts at a multiple of 8 bytes, so it can be read in place as typed arrays.
//
//   0    "MMSV"
//   4    version of the save format, u32
//   8    length of the JSON in bytes, u32
//   12   number of blocks, u32
//   16   block table: start and length of each block in bytes, u32 pairs, from the start of the container
//   ..   the JSON, UTF-8
//   ..   the blocks
//
// Numbers are little-endian, as on every machine the game runs on. Storage and export compress the whole
// container with gzip (compress.ts); a save written while the page closes is stored as it is.

/** "MMSV" as a little-endian u32. */
const MAGIC = 0x56534d4d;
const HEAD = 16;

/** What a save file or a stored save holds, before it becomes a career again. */
export interface SaveDoc {
  /** The version of the save format the document is in. */
  version: number;
  /** Everything small, as plain data. Its shape belongs to the version. */
  data: unknown;
  /** The binary blocks that `data` refers to by index. */
  blocks: Uint8Array[];
}

/** Why a save could not be read. Each reason has a line in the string table (`save.error.*`). */
export type SaveProblem = 'not-a-save' | 'damaged' | 'newer' | 'older';

export class SaveError extends Error {
  readonly problem: SaveProblem;

  constructor(problem: SaveProblem, detail = '') {
    super(detail ? `${problem}: ${detail}` : problem);
    this.problem = problem;
  }
}

const align = (n: number): number => Math.ceil(n / 8) * 8;

/** Whether the bytes start like a save container. */
export function isContainer(bytes: Uint8Array): boolean {
  return bytes.length >= HEAD && new DataView(bytes.buffer, bytes.byteOffset, HEAD).getUint32(0, true) === MAGIC;
}

export function encodeDoc(doc: SaveDoc): Uint8Array {
  const json = new TextEncoder().encode(JSON.stringify(doc.data));
  const table = HEAD + doc.blocks.length * 8;
  let at = align(table + json.length);
  const starts = doc.blocks.map((b) => {
    const start = at;
    at = align(at + b.length);
    return start;
  });
  const out = new Uint8Array(at);
  const view = new DataView(out.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, doc.version, true);
  view.setUint32(8, json.length, true);
  view.setUint32(12, doc.blocks.length, true);
  doc.blocks.forEach((b, i) => {
    view.setUint32(HEAD + i * 8, starts[i] as number, true);
    view.setUint32(HEAD + i * 8 + 4, b.length, true);
    out.set(b, starts[i]);
  });
  out.set(json, table);
  return out;
}

/** Read a container. Throws a SaveError if the bytes are not one or are cut short. */
export function decodeDoc(bytes: Uint8Array): SaveDoc {
  if (!isContainer(bytes)) throw new SaveError('not-a-save');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint32(4, true);
  const jsonLength = view.getUint32(8, true);
  const count = view.getUint32(12, true);
  const table = HEAD + count * 8;
  if (table + jsonLength > bytes.length) throw new SaveError('damaged', 'header');
  const blocks: Uint8Array[] = [];
  for (let i = 0; i < count; i++) {
    const start = view.getUint32(HEAD + i * 8, true);
    const length = view.getUint32(HEAD + i * 8 + 4, true);
    if (start < table + jsonLength || start + length > bytes.length) throw new SaveError('damaged', `block ${i}`);
    blocks.push(bytes.subarray(start, start + length));
  }
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(table, table + jsonLength)));
  } catch {
    throw new SaveError('damaged', 'data');
  }
  return { version, data, blocks };
}

/** The bytes of a typed array, without copying. */
export function bytesOf(a: ArrayBufferView): Uint8Array {
  return new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
}

type Typed = Float64Array | Int32Array | Uint16Array | Uint8Array;
type TypedClass<T extends Typed> = {
  new (buffer: ArrayBuffer, offset: number, length: number): T;
  BYTES_PER_ELEMENT: number;
};

/**
 * A block as a typed array of exactly `count` elements. Copies when the block does not sit at a multiple of the
 * element size in its buffer. Throws if the block has the wrong length.
 */
export function blockAs<T extends Typed>(block: Uint8Array | undefined, type: TypedClass<T>, count: number): T {
  if (!block || block.length !== count * type.BYTES_PER_ELEMENT) throw new SaveError('damaged', 'block size');
  const b = block.byteOffset % type.BYTES_PER_ELEMENT === 0 ? block : block.slice();
  return new type(b.buffer as ArrayBuffer, b.byteOffset, count);
}
