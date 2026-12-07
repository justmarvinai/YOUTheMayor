// The second chain and the trade of milestone M6 (docs/CONTENT.md section 3): the Quarry, the Fishing Hut, the
// Windmill with its sails, the Brickworks, the Warehouse and the Trading Post. New art, not in the prototype.
import { PAL } from '../palette';
import type { Pix } from '../pix';
import type { Sprite } from '../sprite';
import { stub, stubMini, stubSpin } from './stub';

/** Frames of the windmill's sails. */
export const SAIL_FRAMES = 8;

/** The sprites of this file by id: the buildings, then the frames of their moving parts in a row. */
export function worksSprites(): [string, Sprite][] {
  return [
    ['industry.quarry', stub(3, 3, 8, PAL.stone)],
    ['industry.fishing-hut', stub(2, 2, 12, PAL.teal, { smoke: [8, 4] })],
    ['industry.windmill', stub(2, 2, 26, PAL.red, { hub: [16, 12] })],
    ...Array.from({ length: SAIL_FRAMES }, (_, k): [string, Sprite] => [
      `industry.windmill.sails.f${k}`,
      stubSpin(31, k, SAIL_FRAMES, PAL.wood),
    ]),
    ['industry.brickworks', stub(3, 2, 18, PAL.brick, { smoke: [8, 2] })],
    ['industry.warehouse', stub(3, 2, 12, PAL.metal)],
    ['industry.trading-post', stub(2, 2, 14, PAL.mustard)],
  ];
}

/** The miniatures of this file's buildings, by name (`mini.<name>`). */
export function worksMinis(): [string, Pix][] {
  return [
    ['quarry', stubMini(PAL.stone)],
    ['fishing-hut', stubMini(PAL.teal)],
    ['windmill', stubMini(PAL.red)],
    ['brickworks', stubMini(PAL.brick)],
    ['warehouse', stubMini(PAL.metal)],
    ['trading-post', stubMini(PAL.mustard)],
  ];
}
