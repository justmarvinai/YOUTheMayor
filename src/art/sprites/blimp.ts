// The blimp that drifts over the city now and then (milestone M5). New art, drawn with the art bible's recipe for
// round things (section 3: stacked ellipses), for both directions, and lit from the top-left whichever way it flies.
import { GL, PAL } from '../palette';
import { Pix } from '../pix';
import { SHADOW_INK, type Sprite, spr } from '../sprite';

/** Frames of the spinning propeller. */
export const BLIMP_FRAMES = 3;
/** The aircraft beacon on top, and its light at night (art bible section 4, special colours). */
const BEACON = '#ff5a5a';
const BEACON_LIT = '#ff7a6a';

// ── blimp ─────────────────────────────────────────────────────────────────────────────
// Feature: a long white envelope, fuller at the nose, with red fins at the tail. 52×28, anchored at the middle of
// the envelope. Envelope: white, shaded as stacked teardrops; a red band along its side; a red nose cap.
// Gondola: slate under the front half, five windows; an engine at its back with a propeller (three frames).
// Night: the windows, and the red beacon on top. Details: the band, the nose cap, the beacon, the propeller.
// `face` is 1 when it flies right (east), -1 when it flies left; the light stays at the top-left either way.
export function blimp(face: 1 | -1, frame: number): Sprite {
  const NOSE = 19, TAIL = 29, B = 9, G = 16;
  const w = NOSE + TAIL + 4, h = 28, p = new Pix(w, h), W = PAL.white, R = PAL.red, S = PAL.slate, M = PAL.metal;
  // Centre of the envelope, and its half-lengths to the left and the right on screen.
  const cx = face > 0 ? 1.5 + TAIL : w - 2.5 - TAIL, cy = 12.5;
  const aL = face > 0 ? TAIL : NOSE, aR = face > 0 ? NOSE : TAIL;
  // Inside a teardrop around the centre moved by (ox, oy) and scaled by (k, kb); the tail end tapers to a point.
  const tear = (x: number, y: number, ox: number, oy: number, k: number, kb: number): boolean => {
    const dx = x - cx - ox, dy = (y - cy - oy) / (B * kb), tail = dx < 0 === face > 0;
    const u = Math.abs(dx) / ((dx < 0 ? aL : aR) * k);
    return (tail ? u ** 1.6 : u * u) + dy * dy <= 1;
  };
  // The tone of every envelope pixel: shade, base, lit, then a highlight; the lowest pixel of a column is darkest.
  const tone = (x: number, y: number): number => {
    if (!tear(x, y, 0, 0, 1, 1)) return -1;
    if (!tear(x, y + 1, 0, 0, 1, 1)) return 0;
    let t = 1;
    if (tear(x, y, -0.5, -1.2, 0.97, 0.84)) t = 2;
    if (tear(x, y, -3, -2.6, 0.74, 0.5)) t = 3;
    const hx = (x - (cx - aL * 0.32)) / (aL * 0.3), hy = (y - (cy - B * 0.62)) / 1.2;
    if (hx * hx + hy * hy <= 1) t = 4;
    return t;
  };
  const band = Math.floor(cy) + 2;
  const nose = (x: number): boolean => (face > 0 ? x > cx + NOSE - 3 : x < cx - NOSE + 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const t = tone(x, y);
      if (t < 0) continue;
      // The band runs along the lower side; the nose cap is red all over.
      const red = nose(x) || y === band || y === band + 1;
      p.px(x, y, (red ? R[Math.min(t + 1, 4)] : W[t]) as string);
    }
  // Fins at the tail, above and below: a straight trailing edge, then a leading edge that slopes back to the
  // envelope. Lit on the left and along the top; the lower fin is in the envelope's shade.
  const tip = face > 0 ? 1 : w - 2;
  const fins: [number, number, number][] = [];
  for (let u = 0; u < 12; u++) {
    const x = tip + face * u;
    let top = -1, bot = -1;
    for (let y = 0; y < h; y++) if (tone(x, y) >= 0) { if (top < 0) top = y; bot = y; }
    if (top < 0) continue;
    const reach = Math.floor(cy) - B + 1 + (u === 0 ? 1 : 0) + Math.max(0, u - 2);
    if (reach >= top) break;
    fins.push([x, reach, top - 1], [x, bot + 1, 2 * Math.floor(cy) + 1 - reach]);
  }
  const xs = fins.map((f) => f[0]), left = Math.min(...xs), right = Math.max(...xs);
  for (const [x, y0, y1] of fins) {
    const upper = y0 < cy, side = x === left ? 1 : x === right ? -1 : 0;
    for (let y = y0; y <= y1; y++) {
      const edge = upper ? y === y0 : y === y1;
      const t = upper ? (edge ? 4 : side > 0 ? 3 : side < 0 ? 1 : 2) : edge ? 0 : side > 0 ? 2 : 1;
      p.px(x, y, R[t] as string);
    }
  }
  // The gondola under the front half: a lit top, a row of windows, a slate body, a rounded keel.
  const gx = face > 0 ? TAIL : w - TAIL - G, gy = Math.floor(cy + B) + 1;
  p.hl(gx + 1, gy, G - 2, S[4] as string);
  p.rect(gx, gy + 1, G, 2, S[2] as string); p.vl(gx, gy + 1, 2, S[3] as string); p.vl(gx + G - 1, gy + 1, 2, S[1] as string);
  p.hl(gx + 1, gy + 3, G - 2, S[1] as string);
  for (let i = 0; i < (G - 1) / 3; i++) {
    const x = gx + 1 + i * 3;
    p.px(x, gy + 1, GL[3] as string); p.px(x + 1, gy + 1, GL[2] as string);
    p.em.push([x, gy + 1, 2, 1, 1]);
  }
  // The engine at the back of the gondola, and its propeller: long, short, a dot, as it turns.
  const ex = face > 0 ? gx - 2 : gx + G;
  p.rect(ex, gy + 1, 2, 2, M[3] as string); p.px(ex, gy + 1, M[4] as string); p.px(ex + 1, gy + 2, M[2] as string);
  const f = frame % BLIMP_FRAMES, px = face > 0 ? ex - 1 : ex + 2, half = [2, 1, 0][f] as number;
  p.vl(px, gy + 2 - half, half * 2 + 1, M[f === 0 ? 2 : 3] as string);
  // The beacon on top, red by day, lit at night.
  const bx = Math.round(cx);
  let by = 0;
  while (tone(bx, by) < 0 && by < h) by++;
  p.px(bx, by - 1, BEACON);
  p.em.push([bx, by - 1, 1, 1, BEACON_LIT]);
  p.outline(0.3);
  return spr(p, { ax: Math.floor(cx), ay: Math.floor(cy) });
}

/** The blimp's shadow on the ground: the envelope seen from above, flattened. Anchored at its middle. */
export function blimpShadow(): Pix {
  const p = new Pix(52, 11);
  p.ell(25.5, 5, 24.5, 4.4, SHADOW_INK);
  return p;
}
