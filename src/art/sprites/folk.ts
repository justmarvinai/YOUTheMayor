// More townsfolk (milestone M5): adults in hats, children and workers in overalls. New art, built like the
// prototype's citizen (art bible section 11 and appendix C): string bitmaps on the 5-pixel body, two eye pixels,
// arms a darker mix of the shirt, three frames (standing, left foot lifted, right foot lifted), outline last.
import { mixHex } from '../../core/color';
import { PAL, type Ramp } from '../palette';
import { Pix } from '../pix';
import { type Sprite, spr } from '../sprite';

/** The colours of one person. */
export interface Look {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
}

const EYE = '#2a2238';
const INK = '#1c1830';
/** The legs in the three frames: a lifted foot loses its bottom pixel (art bible section 11). */
const LEGS = [
  [' P P ', ' P P '],
  [' P P ', ' P   '],
  [' P P ', '   P '],
];

/** The letters every person shares: hair, skin, chin shade, eyes, shirt and its darker arms, trousers. */
function palette(o: Look): Record<string, string> {
  return {
    H: o.hair,
    S: o.skin,
    s: mixHex(o.skin, '#5a2836', 0.25),
    e: EYE,
    B: o.shirt,
    a: mixHex(o.shirt, INK, 0.28),
    P: o.pants,
  };
}

/**
 * Three frames of a figure: rows above the legs, padded to `w` with a space each side as needed, then the legs.
 * Anchored at the middle of the feet, on the row under them.
 */
function frames(rows: readonly string[], pal: Record<string, string>, w: number): Sprite[] {
  return LEGS.map((legs) => {
    const all = rows.concat(legs.map((l) => l.padStart((w + 5) / 2, ' ').padEnd(w, ' ')));
    const p = new Pix(w + 2, all.length + 3);
    p.map(all, pal, 1, 2);
    p.outline(0.25);
    return spr(p, { ax: (w + 1) / 2, ay: all.length + 2 });
  });
}

// ── hats ──────────────────────────────────────────────────────────────────────────────
// A straw sun hat with a coloured band and a brim wider than the head; a flat cap, a little peak over the eyes; a
// knitted bobble hat with a white bobble. The hat takes the place of the top row of hair; hair shows at the sides.
export type HatStyle = 'sun' | 'cap' | 'bobble';

/** The rows of each hat, over the face; and the face under a hat, whose top row of hair the hat takes. */
const HAT_ROWS: Readonly<Record<HatStyle, readonly string[]>> = {
  sun: ['  lzl  ', '  TTt  ', 'lYYYYYy'],
  cap: [' hLLTt ', ' tTTTTt'],
  bobble: ['   w   ', ' hLLTt ', ' wwwww '],
};
const HAT_FACE = [' HSSSH ', ' SeSeS ', ' sSSSs ', ' aBBBa ', ' aBBBa ', ' SBBBS '];

export function hatted(o: Look, style: HatStyle, R: Ramp): Sprite[] {
  const pal = { ...palette(o), t: R[1] as string, T: R[2] as string, L: R[3] as string, h: R[4] as string, w: PAL.white[4] as string };
  const rows = HAT_ROWS[style].concat(HAT_FACE);
  if (style !== 'sun') return frames(rows, pal, 7);
  // The sun hat is straw.
  const S = PAL.sand;
  return frames(rows, { ...pal, y: S[1] as string, Y: S[2] as string, l: S[3] as string, z: S[4] as string }, 7);
}

// ── children ──────────────────────────────────────────────────────────────────────────
// Shorter: the same head on a short body, so the head is big for the figure. Two looks of hair: short, and
// bunches, a tuft at each side of the chin. Bunches out at the eyes read as the brim of a hat.
const CHILD_ROWS = [' HHH ', 'HeSeH', ' sSs ', 'aBBBa', 'SBBBS'];

export function child(o: Look, bunches: boolean): Sprite[] {
  const pal = palette(o);
  if (!bunches) return frames(CHILD_ROWS, pal, 5);
  // Bunches: a tuft of hair at each side of the chin, apart from the head.
  return frames(
    CHILD_ROWS.map((r, i) => (i === 2 ? `H${r}H` : ` ${r} `)),
    pal,
    7,
  );
}

// ── workers ───────────────────────────────────────────────────────────────────────────
// Overalls over a shirt: the shirt shows at the neck and the sleeves, the bib and the straps in the overall's
// colour, which runs down the legs. A hard hat (lit on its left, a darker brim) or bare hair. Wooden brown overalls
// were tried and gave up: on the darkest skin face and overalls ran together.
const workerRows = (hat: boolean): string[] =>
  (hat ? [' zYY ', 'qYYYy', 'HSSSH'] : ['HHHHH', 'HSSSH']).concat(['SeSeS', 'sSSSs', 'aOBOa', 'aOOOa', 'SoOoS']);

export function worker(o: Look, overalls: Ramp, hat: Ramp | null): Sprite[] {
  const pal = {
    ...palette(o),
    O: overalls[2] as string,
    o: overalls[1] as string,
    P: overalls[1] as string,
    y: hat?.[2] as string,
    Y: hat?.[3] as string,
    z: hat?.[4] as string,
    q: hat?.[1] as string,
  };
  return frames(workerRows(hat !== null), pal, 5);
}

/** The hats in the game: each style in three colours. */
const HATS: readonly [HatStyle, Ramp][] = [
  ['sun', PAL.red],
  ['sun', PAL.blue],
  ['sun', PAL.teal],
  ['cap', PAL.slate],
  ['cap', PAL.wood],
  ['cap', PAL.stone],
  ['bobble', PAL.red],
  ['bobble', PAL.teal],
  ['bobble', PAL.mustard],
];
/** Workers: overalls, and a hard hat or none. */
const CREWS: readonly [Ramp, Ramp | null][] = [
  [PAL.blue, PAL.mustard],
  [PAL.blue, PAL.white],
  [PAL.teal, PAL.mustard],
  [PAL.slate, null],
];
export const CHILD_LOOKS = 6;

/**
 * How far each new figure reaches above the row under its feet, outline included, in the order of its looks: a
 * click finds a citizen in that height, and the thought stands over it. The prototype's citizen reaches 10.
 */
const tall = (rows: readonly string[]): number => rows.length + LEGS[0].length + 1;
export const FOLK_TALL = {
  hat: HATS.map(([style]) => tall(HAT_ROWS[style].concat(HAT_FACE))),
  child: Array.from({ length: CHILD_LOOKS }, () => tall(CHILD_ROWS)),
  worker: CREWS.map(([, hat]) => tall(workerRows(hat !== null))),
};

/**
 * Every new person by id, three frames each after it (`.f0` to `.f2`): `people.hat.v<n>`, `people.child.v<n>` and
 * `people.worker.v<n>`. `look(i)` gives the colours of the i-th of each.
 */
export function folkSprites(look: (i: number) => Look): [string, Sprite[]][] {
  const out: [string, Sprite[]][] = [];
  HATS.forEach(([style, R], i) => {
    out.push([`people.hat.v${i}`, hatted(look(i * 3 + 1), style, R)]);
  });
  // Children's colours step by three: six skins, shirts and hairs that differ, and no grey hair.
  for (let i = 0; i < CHILD_LOOKS; i++) out.push([`people.child.v${i}`, child(look(i * 3 + 2), i % 2 === 1)]);
  CREWS.forEach(([suit, hat], i) => {
    out.push([`people.worker.v${i}`, worker(look(i * 3 + 6), suit, hat)]);
  });
  return out;
}
