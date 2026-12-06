// A cache of equally sized square pictures in one array texture: ground chunks, or the far-zoom pictures of
// regions. One texture means one draw call for all of them. The number of layers is the memory limit; when all
// are taken, the picture that was not looked at for the longest time makes room.
import { type GL, nearestTexture } from './gl';

export class LayerCache {
  readonly texture: WebGLTexture;
  readonly size: number;
  readonly layers: number;
  private readonly gl: GL;
  private readonly keyOf: Float64Array;
  private readonly usedAt: Int32Array;
  private readonly layerOf = new Map<number, number>();
  /** A number the owner may attach to a layer, for example the revision it was drawn from. */
  readonly stamp: Float64Array;

  constructor(gl: GL, size: number, layers: number) {
    this.gl = gl;
    this.size = size;
    this.layers = layers;
    this.keyOf = new Float64Array(layers).fill(Number.NaN);
    this.usedAt = new Int32Array(layers).fill(-1);
    this.stamp = new Float64Array(layers);
    this.texture = nearestTexture(gl, gl.TEXTURE_2D_ARRAY);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, size, size, layers);
  }

  /** Bytes of GPU memory the cache holds. */
  get bytes(): number {
    return this.size * this.size * 4 * this.layers;
  }

  /** How many pictures are stored. */
  get count(): number {
    return this.layerOf.size;
  }

  /** The layer that holds a picture, or -1. Looking it up marks it as used in this frame. */
  get(key: number, frame: number): number {
    const layer = this.layerOf.get(key);
    if (layer === undefined) return -1;
    this.usedAt[layer] = frame;
    return layer;
  }

  /** The layer of a picture without marking it as used. */
  peek(key: number): number {
    return this.layerOf.get(key) ?? -1;
  }

  /**
   * A layer for a new picture: a free one, or the one unused for longest. Returns -1 if every layer was used
   * in this very frame; then the cache is simply too small for what is on screen.
   */
  claim(key: number, frame: number): number {
    let layer = this.layerOf.get(key);
    if (layer === undefined) {
      let oldest = frame;
      layer = -1;
      for (let i = 0; i < this.layers; i++) {
        const used = this.usedAt[i] as number;
        if (used < oldest) {
          oldest = used;
          layer = i;
          if (used < 0) break;
        }
      }
      if (layer < 0) return -1;
      const old = this.keyOf[layer] as number;
      if (!Number.isNaN(old)) this.layerOf.delete(old);
      this.keyOf[layer] = key;
      this.layerOf.set(key, layer);
    }
    this.usedAt[layer] = frame;
    return layer;
  }

  /** Forget a picture. */
  drop(key: number): void {
    const layer = this.layerOf.get(key);
    if (layer === undefined) return;
    this.layerOf.delete(key);
    this.keyOf[layer] = Number.NaN;
    this.usedAt[layer] = -1;
  }

  /** Store RGBA pixels in a layer. */
  upload(layer: number, pixels: Uint8Array): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texture);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, this.size, this.size, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  }

  dispose(): void {
    this.gl.deleteTexture(this.texture);
  }
}
