// The bigger vehicles of the town (milestone M5): a bus, a delivery van and a lorry. New art, built like the
// prototype's car (art bible section 11): a side view, flipped for the other direction, and a view from the front
// and from behind, whose outer columns are a step darker than the middle. Headlights `warm[4]`, tail lights red.
// From the front and behind every vehicle is as wide as a car, so it keeps to its lane; a long one shows more roof.
import { GL, PAL, type Ramp, ST } from '../palette';
import { Pix } from '../pix';
import { type Sprite, spr } from '../sprite';
import type { CarSet } from './vehicles';

const INK = '#1c1830';
const TAIL = '#e0443f';

/** The letters every vehicle shares: body ramp, glass, tyres and hubs, lights, chrome. */
function letters(B: Ramp): Record<string, string> {
  return {
    L: B[4] as string,
    B: B[3] as string,
    D: B[2] as string,
    d: B[1] as string,
    W: (B[5] ?? B[4]) as string,
    G: GL[1] as string,
    g: GL[3] as string,
    k: INK,
    t: ST[2] as string,
    h: PAL.warm[4] as string,
    r: TAIL,
    c: ST[5] as string,
  };
}

/** The four views from their rows: the side view faces right, the other way is its mirror. */
function views(side: readonly string[], down: readonly string[], up: readonly string[], pal: Record<string, string>): CarSet {
  const sw = (side[0] as string).length, sh = side.length, ew = (down[0] as string).length;
  const s = new Pix(sw + 2, sh + 4).map(side, pal, 1, 2).outline(0.3);
  const end = (rows: readonly string[]): Sprite => {
    const p = new Pix(ew + 2, rows.length + 3).map(rows, pal, 1, 1).outline(0.3);
    return spr(p, { ax: (ew + 1) / 2, ay: rows.length + 1 });
  };
  const ax = (sw + 1) / 2;
  return { r: spr(s, { ax, ay: sh + 2 }), l: spr(s.flipX(), { ax, ay: sh + 2 }), d: end(down), u: end(up) };
}

// ── bus ───────────────────────────────────────────────────────────────────────────────
// Feature: long, a band of windows from end to end, a tall windscreen. 23×9 from the side. Body: the look's ramp,
// a white stripe under the windows; the door is two panes of glass between the front wheel and the windscreen. From the front: a lit
// destination sign over the windscreen; a long roof, seen from above.
export function busSprites(B: Ramp): CarSet {
  const pal = { ...letters(B), s: PAL.white[3] as string, y: PAL.warm[3] as string };
  return views(
    [
      ' LLLLLLLLLLLLLLLLLLLLL ',
      'LBBBBBBBBBBBBBBBBBBBBBL',
      'BgGDgGDgGDgGDgGDgGDgggg',
      'BGGDGGDGGDGGDGGDGGDGGGG',
      'sssssssssssssssssGGsGGG',
      'DDDDDDDDDDDDDDDDDGGDDDD',
      'rDDDDDDDDDDDDDDDDGGDDDh',
      'dddddddddddddddddddddDc',
      '  kkt         kkt      ',
    ],
    [
      ' LLLLL ',
      'BWWWWWB',
      'BWWWWWB',
      'BWWWWWB',
      'BWWWWWB',
      'ByyyyyB',
      'BgggggB',
      'BGGGGGB',
      'BGGGGGB',
      'sssssss',
      'hDDDDDh',
      'kDcccDk',
    ],
    [
      ' LLLLL ',
      'BWWWWWB',
      'BWWWWWB',
      'BWWWWWB',
      'BWWWWWB',
      'BLLLLLB',
      'BgggggB',
      'BGGGGGB',
      'sssssss',
      'BDDDDDB',
      'rDDDDDr',
      'kDdddDk',
    ],
    pal,
  );
}

// ── delivery van ──────────────────────────────────────────────────────────────────────
// Feature: a tall box with a short sloping nose and one window at the front. 15×7 from the side. Body: white, a
// stripe in the firm's colour along the box, a parcel on it. From behind: two doors and the stripe.
export function vanSprites(stripe: Ramp): CarSet {
  const W = PAL.white;
  const pal = { ...letters(W), S: stripe[3] as string, Z: stripe[2] as string, p: PAL.wood[4] as string, q: PAL.wood[3] as string };
  return views(
    [
      ' LLLLLLLLLL    ',
      'LBBBBBBBBBBLL  ',
      'BBBBBBBBBBBgGL ',
      'SSSSSSSSSSBGGGL',
      'DDDpqDDDDDDDDDh',
      'cdddddddddddddc',
      ' kkt      kkt  ',
    ],
    [
      ' LLLLL ',
      'BWWWWWB',
      'BWWWWWB',
      'BLLLLLB',
      'BgggggB',
      'BGGGGGB',
      'SSSSSSS',
      'hDDDDDh',
      'kDcccDk',
    ],
    [
      ' LLLLL ',
      'BWWWWWB',
      'BWWWWWB',
      'BLLLLLB',
      'BBBdBBB',
      'BBBdBBB',
      'SSSZSSS',
      'rDDdDDr',
      'kDdddDk',
    ],
    pal,
  );
}

// ── lorry ─────────────────────────────────────────────────────────────────────────────
// Feature: a cab at the front and a tall cargo box behind it, three wheels a side. 21×9 from the side. Cab: the
// look's ramp; box: white or wood. From the front the box shows over the cab's roof.
export function truckSprites(cab: Ramp, box: Ramp): CarSet {
  const pal = { ...letters(cab), X: box[3] as string, x: box[2] as string, Q: box[4] as string, q: box[1] as string };
  return views(
    [
      'QQQQQQQQQQQQQQ       ',
      'XXXXXXXXXXXXXX  LLLL ',
      'XXXXXXXXXXXXXX LgGGL ',
      'XxxxxxxxxxxxxX BGGGBL',
      'XxxxxxxxxxxxxX BBBBBB',
      'qqqqqqqqqqqqqq DDDDDh',
      'ddddddddddddddddddddc',
      ' kkt kkt       kkt   ',
    ],
    [
      ' QQQQQ ',
      'XQQQQQX',
      'XQQQQQX',
      'XXXXXXX',
      'BLLLLLB',
      'BgggggB',
      'BGGGGGB',
      'BBBBBBB',
      'hDcccDh',
      'kDDDDDk',
    ],
    [
      ' QQQQQ ',
      'XQQQQQX',
      'XQQQQQX',
      'XxxqxxX',
      'XxxqxxX',
      'XxxqxxX',
      'XxxqxxX',
      'qqqqqqq',
      'rDDDDDr',
      'kDdddDk',
    ],
    pal,
  );
}

/** The size of every vehicle in art pixels, outline left out (every one is 7 wide from an end). */
export interface VehicleSize {
  /** From the side: its length and its height. */
  readonly len: number;
  readonly side: number;
  /** From the front and from behind: its height. */
  readonly end: number;
}

/**
 * The vehicles by kind and their sizes. The traffic keeps its distances by them and the world atlas lays a shadow
 * as long as each; a unit test holds them to the sprites. The car is the prototype's (vehicles.ts).
 */
export const VEHICLE_SIZE = {
  car: { len: 13, side: 6, end: 9 },
  van: { len: 15, side: 7, end: 9 },
  truck: { len: 21, side: 8, end: 10 },
  bus: { len: 23, side: 9, end: 12 },
} as const satisfies Record<string, VehicleSize>;
export type VehicleKind = keyof typeof VEHICLE_SIZE;

/** The looks of the bigger vehicles: a bus or a van in a colour; a lorry by its cab, with a white or a wooden box. */
const BUSES: readonly [string, Ramp][] = [
  ['mustard', PAL.mustard],
  ['red', PAL.red],
  ['teal', PAL.teal],
];
const VANS: readonly [string, Ramp][] = [
  ['red', PAL.red],
  ['blue', PAL.blue],
  ['teal', PAL.teal],
];
const LORRIES: readonly [string, Ramp, Ramp][] = [
  ['red', PAL.red, PAL.white],
  ['blue', PAL.blue, PAL.wood],
  ['mustard', PAL.mustard, PAL.white],
];
export const FLEET_LOOKS: Readonly<Record<Exclude<VehicleKind, 'car'>, readonly string[]>> = {
  van: VANS.map(([n]) => n),
  truck: LORRIES.map(([n]) => n),
  bus: BUSES.map(([n]) => n),
};

/** Every bigger vehicle by id, in its four views: `vehicle.<kind>.<look>.<r|l|d|u>`. */
export function fleetSprites(): [string, CarSet][] {
  return [
    ...BUSES.map(([n, R]): [string, CarSet] => [`vehicle.bus.${n}`, busSprites(R)]),
    ...VANS.map(([n, R]): [string, CarSet] => [`vehicle.van.${n}`, vanSprites(R)]),
    ...LORRIES.map(([n, cab, box]): [string, CarSet] => [`vehicle.truck.${n}`, truckSprites(cab, box)]),
  ];
}
