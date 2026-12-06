// The time of day: the tint that is multiplied over the world, and how much night there is.
// Ported unchanged from the art reference (docs/art/art-reference.js, part 6; section 13 of the art bible).
import { hexRgb } from '../core/color';

const SKY: readonly (readonly [number, string])[] = [
  [0, '#ffd9c2'],
  [0.06, '#ffffff'],
  [0.58, '#ffffff'],
  [0.66, '#ffc79e'],
  [0.72, '#b58ad0'],
  [0.78, '#5a66b8'],
  [0.93, '#5a66b8'],
  [0.97, '#a989c9'],
  [1, '#ffd9c2'],
];

/** The colour everything is multiplied by at time `day` (0 to 1, 0 is sunrise), as red, green, blue from 0 to 1. */
export function skyTint(day: number): [number, number, number] {
  for (let i = 1; i < SKY.length; i++) {
    const [t1, c1] = SKY[i] as (typeof SKY)[number];
    if (day <= t1) {
      const [t0, c0] = SKY[i - 1] as (typeof SKY)[number];
      const a = hexRgb(c0);
      const b = hexRgb(c1);
      const k = (day - t0) / (t1 - t0);
      // Rounded per channel like the reference's mixHex, so the tint is one of 256 steps and never drifts.
      return [0, 1, 2].map((n) => Math.round((a[n] as number) + ((b[n] as number) - (a[n] as number)) * k) / 255) as [
        number,
        number,
        number,
      ];
    }
  }
  return [1, 1, 1];
}

/** How much night there is, 0 to 1: it falls at dusk (0.66 to 0.78) and lifts before sunrise (0.93 to 1). */
export function nightAmount(day: number): number {
  return day < 0.66 ? 0 : day < 0.78 ? (day - 0.66) / 0.12 : day < 0.93 ? 1 : (1 - day) / 0.07;
}
