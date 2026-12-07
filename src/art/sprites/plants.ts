// The power plants of milestone M6 besides the Wind Turbine (docs/CONTENT.md section 5): the Hamster Wheel Station
// and the Water Wheel with their turning wheels, and the Solar Farm. New art, not in the prototype.
import { PAL } from '../palette';
import type { Pix } from '../pix';
import type { Sprite } from '../sprite';
import { stub, stubMini, stubSpin } from './stub';

/** Frames of the hamster's wheel and of the water wheel. */
export const WHEEL_FRAMES = 6;

/** The sprites of this file by id: the buildings, then the frames of their moving parts in a row. */
export function plantsSprites(): [string, Sprite][] {
  return [
    ['power.hamster-wheel', stub(2, 2, 14, PAL.mustard, { hub: [16, 16] })],
    ...Array.from({ length: WHEEL_FRAMES }, (_, k): [string, Sprite] => [
      `power.hamster-wheel.wheel.f${k}`,
      stubSpin(23, k, WHEEL_FRAMES, PAL.metal),
    ]),
    ['power.water-wheel', stub(2, 2, 12, PAL.slate, { hub: [10, 24] })],
    ...Array.from({ length: WHEEL_FRAMES }, (_, k): [string, Sprite] => [
      `power.water-wheel.wheel.f${k}`,
      stubSpin(21, k, WHEEL_FRAMES, PAL.wood),
    ]),
    ['power.solar-farm', stub(3, 2, 4, PAL.blue)],
  ];
}

/** The miniatures of this file's buildings, by name (`mini.<name>`). */
export function plantsMinis(): [string, Pix][] {
  return [
    ['hamster-wheel', stubMini(PAL.mustard)],
    ['water-wheel', stubMini(PAL.slate)],
    ['solar-farm', stubMini(PAL.blue)],
  ];
}
