// The ground painter: turns a square of terrain into pixels. Ported from renderChunk() in the art reference
// (docs/art/art-reference.js, part 5; section 9 of the art bible). The ground is painted per pixel from the
// smooth height field, so coasts are curves and not tile steps.
//
// At `step` 1 the output is the reference's, pixel for pixel (tests/unit/render/groundpaint.test.ts).
// Larger steps paint the same land for far zoom, where one texel covers `step` art pixels. They are painted
// natively instead of shrinking the close-up picture: the foam line, the wet sand and the grass lip stay one
// texel wide, where a shrunk picture would break them into dots.
//
// Pure code: no DOM, so it runs in a worker and in unit tests.
import { PAL } from '../art/palette';
import { ci } from '../core/color';
import { hash2 } from '../core/rng';
import { TS } from '../core/units';
import { T_DEEP, T_SAND, T_SHORE, T_WATER, type Terrain } from '../sim/world/terrain';

const G = PAL.grass.map(ci);
const W = PAL.water.map(ci);
const SD = PAL.sand.map(ci);
/** Flower colours. A drift of flowers uses two or three of them. */
const FL = [ci('#fdf6e3'), ci(PAL.mustard[4]), ci(PAL.pink[3]), ci(PAL.blue[4]), ci(PAL.red[3])];

/**
 * Paint `n`×`n` texels whose top-left corner is the art pixel (x0, y0). One texel covers `step` art pixels.
 * (x0, y0) must be a multiple of 16 × step, so neighbouring squares agree along their shared edge.
 * Returns packed ABGR pixels, row by row: the bytes are RGBA.
 */
export function paintGround(t: Terrain, x0: number, y0: number, n: number, step: number): Uint32Array {
  const B = 2;
  const N = n + B * 2;
  const S = 4;
  const GN = n / S + 3;
  const gh = new Float32Array(GN * GN);
  const gt = new Float32Array(GN * GN);
  const gf = new Float32Array(GN * GN);
  // Heights, grass tone and forest density are sampled on a coarse grid and interpolated in between.
  for (let j = 0; j < GN; j++)
    for (let i = 0; i < GN; i++) {
      const wx = x0 + (i - 1) * S * step;
      const wy = y0 + (j - 1) * S * step;
      gh[j * GN + i] = t.height(wx / TS, wy / TS);
      gt[j * GN + i] = t.tone(wx, wy);
      gf[j * GN + i] = t.forest(wx / TS, wy / TS);
    }
  const samp = (a: Float32Array, x: number, y: number): number => {
    const fx = x / S + 1;
    const fy = y / S + 1;
    const xi = fx | 0;
    const yi = fy | 0;
    const u = fx - xi;
    const v = fy - yi;
    const k = yi * GN + xi;
    return (
      ((a[k] as number) * (1 - u) + (a[k + 1] as number) * u) * (1 - v) +
      ((a[k + GN] as number) * (1 - u) + (a[k + GN + 1] as number) * u) * v
    );
  };

  // A class per texel, with a 2 texel border so every texel can look at its neighbours.
  // 0 deep water, 1 water, 2 shallows, 3 sand, 4 grass.
  const cls = new Uint8Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const h = samp(gh, i - B, j - B);
      cls[j * N + i] = h < T_DEEP ? 0 : h < T_WATER ? 1 : h < T_SHORE ? 2 : h < T_SAND ? 3 : 4;
    }

  const img = new Uint32Array(n * n);
  const tone = new Uint8Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = (y + B) * N + x + B;
      const c = cls[k] as number;
      const up = cls[k - N] as number;
      const dn = cls[k + N] as number;
      const lf = cls[k - 1] as number;
      const rt = cls[k + 1] as number;
      let col: number;
      if (c === 0) col = W[1] as number;
      else if (c === 1) col = W[2] as number;
      else if (c === 2) {
        col = W[3] as number;
        // Foam where shallows touch the beach, a lighter band one texel further out.
        if (up >= 3 || dn >= 3 || lf >= 3 || rt >= 3) col = W[5] as number;
        else if (
          (cls[k - 2 * N] as number) >= 3 ||
          (cls[k + 2 * N] as number) >= 3 ||
          (cls[k - 2] as number) >= 3 ||
          (cls[k + 2] as number) >= 3
        )
          col = W[4] as number;
      } else if (c === 3) {
        const r = hash2(x0 + x * step, y0 + y * step, 21 + t.salt);
        col = (r < 0.035 ? SD[3] : r > 0.985 ? SD[1] : SD[2]) as number;
        // Wet sand at the water, and a shaded strip just below a grass edge.
        if (up <= 2 || dn <= 2 || lf <= 2 || rt <= 2) col = SD[1] as number;
        else if (up === 4 || cls[k - 2 * N] === 4) col = SD[1] as number;
      } else {
        const tv = samp(gt, x, y);
        const f = samp(gf, x, y);
        let tn = tv > 0.57 ? 4 : tv < 0.43 ? 2 : 3;
        if (f > 0.6 && tn > 2) tn--;
        // The bottom edge of grass is a dark lip, the top edge is lit.
        if (dn < 4 || (cls[k + 2 * N] as number) < 4) tn = 1;
        else if (up < 4) tn = Math.min(5, tn + 1);
        tone[y * n + x] = tn;
        col = G[tn] as number;
      }
      img[y * n + x] = col;
    }

  if (step === 1) decals(t, x0, y0, n, img, tone);
  else if (step === 2) farDecals(t, x0, y0, n, img, tone);
  return img;
}

// Small decals: grass tufts, flowers. Up to four per tile, only where the surrounding pixels share one tone.
function decals(t: Terrain, x0: number, y0: number, n: number, img: Uint32Array, tone: Uint8Array): void {
  const put = (x: number, y: number, v: number): void => {
    if (x >= 0 && y >= 0 && x < n && y < n) img[y * n + x] = v;
  };
  const tn = (x: number, y: number): number => (x >= 0 && y >= 0 && x < n && y < n ? (tone[y * n + x] as number) : 0);
  const tiles = n / TS;
  for (let ty = 0; ty < tiles; ty++)
    for (let tx = 0; tx < tiles; tx++) {
      const gx = x0 / TS + tx;
      const gy = y0 / TS + ty;
      const meadow = t.meadow(gx, gy);
      for (let i = 0; i < 4; i++) {
        const x = tx * TS + ((hash2(gx, gy, 100 + i + t.salt) * 14) | 0);
        const y = ty * TS + 2 + ((hash2(gx, gy, 110 + i + t.salt) * 13) | 0);
        const t0 = tn(x, y);
        const r = hash2(gx, gy, 120 + i + t.salt);
        if (t0 < 2 || tn(x + 2, y) !== t0 || tn(x + 1, y - 1) !== t0 || tn(x, y + 1) !== t0) continue;
        const lighter = G[t0 + 1] as number;
        const darker = G[t0 - 1] as number;
        if (meadow > 0.58 && r < 0.6) {
          // Flower colour is tied to a 2×2 tile area, so flowers form drifts.
          const fc = FL[((hash2(gx >> 1, gy >> 1, 130 + t.salt) * 5 + i * 0.6) % 5) | 0] as number;
          if (r < 0.2 && tn(x - 1, y) === t0 && tn(x + 1, y) === t0) {
            put(x - 1, y, fc);
            put(x + 1, y, fc);
            put(x, y - 1, fc);
            put(x, y + 1, fc);
            put(x, y, (FL[1] === fc ? FL[4] : FL[1]) as number);
            put(x, y + 2, darker);
          } else {
            put(x, y, fc);
            put(x, y + 1, darker);
          }
        } else if (r < 0.45) {
          put(x, y, lighter);
          put(x + 1, y - 1, lighter);
          put(x + 2, y, lighter);
        } else if (r < 0.7) {
          put(x, y, darker);
          put(x + 1, y, darker);
          put(x + 1, y - 1, G[Math.min(t0 + 1, 5)] as number);
        }
      }
    }
}

// At half size a tuft or a flower is a single texel. Two per tile keep the meadow's grain without noise.
function farDecals(t: Terrain, x0: number, y0: number, n: number, img: Uint32Array, tone: Uint8Array): void {
  const tile = TS / 2;
  const tiles = n / tile;
  for (let ty = 0; ty < tiles; ty++)
    for (let tx = 0; tx < tiles; tx++) {
      const gx = x0 / TS + tx;
      const gy = y0 / TS + ty;
      const meadow = t.meadow(gx, gy);
      for (let i = 0; i < 2; i++) {
        const x = tx * tile + ((hash2(gx, gy, 100 + i + t.salt) * tile) | 0);
        const y = ty * tile + ((hash2(gx, gy, 110 + i + t.salt) * tile) | 0);
        const k = y * n + x;
        const t0 = tone[k] as number;
        const r = hash2(gx, gy, 120 + i + t.salt);
        if (t0 < 2 || x + 1 >= n || tone[k + 1] !== t0 || x < 1 || tone[k - 1] !== t0) continue;
        if (meadow > 0.58 && r < 0.6)
          img[k] = FL[((hash2(gx >> 1, gy >> 1, 130 + t.salt) * 5 + i * 0.6) % 5) | 0] as number;
        else if (r < 0.45) img[k] = G[t0 + 1] as number;
        else if (r < 0.7) img[k] = G[t0 - 1] as number;
      }
    }
}
