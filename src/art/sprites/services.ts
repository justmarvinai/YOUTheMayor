// The services of milestone M6 (docs/CONTENT.md section 4): the Park, the Playground with its swing, the School, the
// Clinic, the Bus Stop and the Water Tower. New art, not in the prototype.
import { PAL } from '../palette';
import type { Pix } from '../pix';
import type { Sprite } from '../sprite';
import { stub, stubMini } from './stub';

/** Frames of the playground's swing. */
export const SWING_FRAMES = 4;

/** The sprites of this file by id: the buildings, then the frames of their animations in a row. */
export function servicesSprites(): [string, Sprite][] {
  return [
    ['civic.park', stub(2, 2, 4, PAL.leaf)],
    ...Array.from({ length: SWING_FRAMES }, (_, k): [string, Sprite] => [
      `civic.playground.f${k}`,
      stub(2, 2, 6 + k, PAL.autumn),
    ]),
    ['civic.school', stub(3, 2, 22, PAL.red)],
    ['civic.clinic', stub(2, 2, 16, PAL.leaf)],
    ['civic.bus-stop', stub(1, 1, 10, PAL.teal)],
    ['civic.water-tower', stub(2, 2, 30, PAL.blue)],
  ];
}

/** The miniatures of this file's buildings, by name (`mini.<name>`). */
export function servicesMinis(): [string, Pix][] {
  return [
    ['park', stubMini(PAL.leaf)],
    ['playground', stubMini(PAL.autumn)],
    ['school', stubMini(PAL.red)],
    ['clinic', stubMini(PAL.leaf)],
    ['bus-stop', stubMini(PAL.teal)],
    ['water-tower', stubMini(PAL.blue)],
  ];
}
