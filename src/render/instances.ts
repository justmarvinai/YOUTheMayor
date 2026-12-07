// The instance format shared by every sprite batch: 20 bytes per sprite, written into a growing buffer.
//   0  int16 x, y          anchor in art pixels, relative to the region
//   4  int16 sort, tie     sort line relative to the region, and the tie-break
//   8  uint16 entry, flags atlas entry and flags
//  12  uint8 frames, cycle, fps×10, phase
//  16  uint32 birth        world time of placement in milliseconds, for the pop-in; of planting, for a crop
import type { GL } from './gl/gl';

export const INSTANCE_BYTES = 20;

/** The other light variant of the sprite is used at night. */
export const FLAG_VARIANT = 1;
/** Small things that are only drawn from zoom 2 upwards: lamps, sparkle, shadows of trees. */
export const FLAG_DETAIL = 2;
/** Plays the placement pop-in from its birth time. */
export const FLAG_POP = 4;
/** How long the pop-in lasts, in milliseconds (the sprite shader has the same number). */
export const POP_MS = 400;
/** A crop: `frames` growth stages of `cycle` seconds each, counted from its birth time (when it was planted). */
export const FLAG_GROW = 8;
/** Strength (of a glow, or of a flat-colour shape) goes into the high byte of the flags. */
export const strength = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255) << 8;

export class InstanceList {
  private i16: Int16Array;
  private u16: Uint16Array;
  private u8: Uint8Array;
  private u32: Uint32Array;
  count = 0;

  constructor(capacity = 256) {
    const buf = new ArrayBuffer(capacity * INSTANCE_BYTES);
    this.i16 = new Int16Array(buf);
    this.u16 = new Uint16Array(buf);
    this.u8 = new Uint8Array(buf);
    this.u32 = new Uint32Array(buf);
  }

  reset(): void {
    this.count = 0;
  }

  // One instance is eleven numbers. An object per sprite would be garbage for the collector.
  push(
    x: number,
    y: number,
    sort: number,
    tie: number,
    entry: number,
    flags = 0,
    frames = 0,
    cycle = 0,
    fps10 = 0,
    phase = 0,
    birth = 0,
  ): void {
    if ((this.count + 1) * INSTANCE_BYTES > this.u8.length) this.grow();
    const o = this.count * 10;
    this.i16[o] = x;
    this.i16[o + 1] = y;
    this.i16[o + 2] = sort;
    this.i16[o + 3] = tie;
    this.u16[o + 4] = entry;
    this.u16[o + 5] = flags;
    const b = this.count * INSTANCE_BYTES + 12;
    this.u8[b] = frames;
    this.u8[b + 1] = cycle;
    this.u8[b + 2] = fps10;
    this.u8[b + 3] = phase;
    this.u32[this.count * 5 + 4] = birth >>> 0;
    this.count++;
  }

  /** The bytes written so far. */
  bytes(): Uint8Array {
    return this.u8.subarray(0, this.count * INSTANCE_BYTES);
  }

  private grow(): void {
    const buf = new ArrayBuffer(this.u8.length * 2);
    new Uint8Array(buf).set(this.u8);
    this.i16 = new Int16Array(buf);
    this.u16 = new Uint16Array(buf);
    this.u8 = new Uint8Array(buf);
    this.u32 = new Uint32Array(buf);
  }
}

/** A list of instances on the GPU, ready to draw. */
export class Batch {
  readonly vao: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private readonly gl: GL;
  private capacity = 0;
  count = 0;

  constructor(gl: GL) {
    this.gl = gl;
    this.vao = gl.createVertexArray() as WebGLVertexArrayObject;
    this.buffer = gl.createBuffer() as WebGLBuffer;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const attribute = (index: number, size: number, type: number, offset: number): void => {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribIPointer(index, size, type, INSTANCE_BYTES, offset);
      gl.vertexAttribDivisor(index, 1);
    };
    attribute(0, 2, gl.SHORT, 0);
    attribute(1, 2, gl.SHORT, 4);
    attribute(2, 2, gl.UNSIGNED_SHORT, 8);
    attribute(3, 4, gl.UNSIGNED_BYTE, 12);
    attribute(4, 1, gl.UNSIGNED_INT, 16);
    gl.bindVertexArray(null);
  }

  /** Replace the contents. `dynamic` is for lists that change every frame. */
  set(list: InstanceList, dynamic = false): void {
    this.setBytes(list.bytes(), dynamic);
  }

  /** Replace the contents with instances that are already laid out as bytes. */
  setBytes(bytes: Uint8Array, dynamic = false): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    if (bytes.length > this.capacity) {
      gl.bufferData(gl.ARRAY_BUFFER, bytes, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      this.capacity = bytes.length;
    } else if (bytes.length) gl.bufferSubData(gl.ARRAY_BUFFER, 0, bytes);
    this.count = bytes.length / INSTANCE_BYTES;
  }

  dispose(): void {
    this.gl.deleteBuffer(this.buffer);
    this.gl.deleteVertexArray(this.vao);
  }
}

/** Bytes per box in a RectBatch: left, top, right, bottom as int32, then RGBA. */
const RECT_BYTES = 20;

/** Coloured boxes on the GPU: the overlay's tints and brackets. */
export class RectBatch {
  readonly vao: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private readonly gl: GL;
  private data = new ArrayBuffer(64 * RECT_BYTES);
  count = 0;

  constructor(gl: GL) {
    this.gl = gl;
    this.vao = gl.createVertexArray() as WebGLVertexArrayObject;
    this.buffer = gl.createBuffer() as WebGLBuffer;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribIPointer(0, 4, gl.INT, RECT_BYTES, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, RECT_BYTES, 16);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
  }

  /**
   * Replace the contents with boxes laid out as the overlay keeps them (`stride` numbers each: four edges, four
   * colour bytes), moved so that (baseX, baseY) becomes the origin.
   */
  set(boxes: readonly number[], stride: number, baseX: number, baseY: number): void {
    const n = boxes.length / stride;
    if (n * RECT_BYTES > this.data.byteLength) this.data = new ArrayBuffer(n * RECT_BYTES * 2);
    const i32 = new Int32Array(this.data);
    const u8 = new Uint8Array(this.data);
    for (let i = 0; i < n; i++) {
      const o = i * stride;
      const w = i * (RECT_BYTES / 4);
      i32[w] = (boxes[o] as number) - baseX;
      i32[w + 1] = (boxes[o + 1] as number) - baseY;
      i32[w + 2] = (boxes[o + 2] as number) - baseX;
      i32[w + 3] = (boxes[o + 3] as number) - baseY;
      for (let k = 0; k < 4; k++) u8[i * RECT_BYTES + 16 + k] = boxes[o + 4 + k] as number;
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(this.data, 0, n * RECT_BYTES), gl.DYNAMIC_DRAW);
    this.count = n;
  }

  dispose(): void {
    this.gl.deleteBuffer(this.buffer);
    this.gl.deleteVertexArray(this.vao);
  }
}
