// Life in the sky: cloud shadows that slide over everything, and gulls. In an endless world they repeat in
// large cells; every visible cell draws the same instances at its own place, so there is no seam and no end.
import { mod } from '../core/grid';
import { type InstanceList, strength } from './instances';
import type { SpriteMap } from './spritemap';

/** Size of one sky cell in art pixels. */
export const SKY_W = 4096;
export const SKY_H = 3072;
const CLOUDS = 20;
const FLOCKS = 12;

/** Cloud shadows, as flat-colour shapes at 8.5%. Positions are relative to the cell. */
export function fillClouds(out: InstanceList, sprites: SpriteMap, time: number): void {
  out.reset();
  for (let i = 0; i < CLOUDS; i++) {
    const x = Math.round(mod(i * 613 + time * (4 + (i % 3) * 1.6), SKY_W));
    const y = Math.round(mod(i * 397 + Math.sin(i * 2.1) * 90, SKY_H));
    out.push(x, y, 0, 0, sprites.cloud[i % 3] as number, strength(0.085));
  }
}

/** Gulls in loose flocks with their small shadows on the ground. `shadows` and `birds` are drawn separately. */
export function fillGulls(shadows: InstanceList, birds: InstanceList, sprites: SpriteMap, time: number): void {
  shadows.reset();
  birds.reset();
  for (let f = 0; f < FLOCKS; f++) {
    const bx = mod(f * 911 + time * (26 + (f % 5) * 3), SKY_W);
    const by = mod(f * 523 - time * (5 + (f % 5)), SKY_H);
    for (let k = 0; k < 3 + (f % 3); k++) {
      const x = Math.round(bx - k * 7 - (k % 2) * 3);
      const y = Math.round(by + (k % 2 ? k * 4 : -k * 3) + Math.sin(time * 1.3 + k) * 1.5);
      shadows.push(x + 4, y + 22, 0, 0, sprites.gullShadow, strength(0.22));
      birds.push(x, y, 0, 0, sprites.gull, 0, 4, 4, 70, (mod(k * 1.3 + f, 4) / 4) * 256);
    }
  }
}
