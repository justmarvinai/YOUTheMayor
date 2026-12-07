// The overlays (docs/UI_UX.md section 5): five ways to look at the whole city, from Town on. Each is a lens for the
// renderer (src/render/lens.ts): a veil over the city, the buildings it is about shown again under a tint, and for
// two of them tinted ground. Needs shows which homes one cover need reaches and how far its buildings reach;
// Synergy, which buildings get a bonus from their neighbours (the tools draw the lines of the selected one or the
// one in hand); Beauty, how pretty every tile is; Power, which buildings use power and which supply it;
// Productivity, how much each building's spot multiplies it.
//
// What a lens asks costs the size of a region and is asked again only when the economy's revision changes, so an
// overlay costs the same in a city of any size. Every colour comes with a pattern: what is missing is striped.
import { PAL, type Ramp } from '../art/palette';
import { BUILDINGS, type BuildingDef } from '../data/buildings';
import { COVER_NEEDS, meets, type NeedDef } from '../data/needs';
import type { Lens, LensTint } from '../render/lens';
import { opened } from '../sim/actions';
import type { City } from '../sim/city';

export const OVERLAYS = ['needs', 'synergy', 'beauty', 'power', 'productivity'] as const;
export type OverlayKind = (typeof OVERLAYS)[number];

/** How dark the veil over the city is while an overlay is on, and how much of its colour the city loses under it. */
export const VEIL = 0.45;
export const GREY = 0.8;
/** What has no colour of its own in an overlay: grey, with darker stripes. */
const MISSING: LensTint = { colour: PAL.stone[4] as string, alpha: 0.85, stripe: PAL.stone[2] as string };
/** A building shown in its own colours, under no tint. */
const PLAIN: LensTint = { colour: PAL.ink, alpha: 0 };
/** Covered, supplied, helped: green. */
const GOOD: LensTint = { colour: PAL.teal[4] as string, alpha: 0.8 };

/**
 * The Productivity overlay's steps, from a spot that adds nothing to one that doubles a building or more, and their
 * tints: grey, then dark and light teal, then amber and gold, so that the scale reads by lightness as well as hue.
 */
export const PRODUCTIVITY_STEPS = [1.25, 1.5, 2] as const;
export const PRODUCTIVITY_TINTS: readonly LensTint[] = [
  MISSING,
  { colour: PAL.teal[2] as string, alpha: 0.85 },
  { colour: PAL.teal[4] as string, alpha: 0.85 },
  { colour: PAL.gold[2] as string, alpha: 0.85 },
  { colour: PAL.gold[3] as string, alpha: 0.85 },
];

/** The Beauty overlay's steps of the bonus a spot gives, and their tints, softest first. */
export const BEAUTY_STEPS = [0.02, 0.1, 0.2, 0.3] as const;
const BEAUTY: readonly LensTint[] = [
  { colour: PAL.pink[1] as string, alpha: 0.32 },
  { colour: PAL.pink[2] as string, alpha: 0.36 },
  { colour: PAL.pink[3] as string, alpha: 0.4 },
  { colour: PAL.pink[4] as string, alpha: 0.46 },
];
/** The Beauty overlay's tints: its steps on the ground, then the decorations in their own colours. */
export const BEAUTY_TINTS: readonly LensTint[] = [...BEAUTY, PLAIN];

/** The Synergy overlay's tints: a building that gets a bonus, one that could but gets none, one that gives one. */
export const SYNERGY_TINTS: readonly LensTint[] = [{ colour: PAL.gold[3] as string, alpha: 0.8 }, MISSING, GOOD];

/** The Power overlay's tints: a building that uses power, the same while power is short, one that makes it. */
export const POWER_TINTS: readonly LensTint[] = [
  { colour: PAL.gold[3] as string, alpha: 0.8 },
  { colour: PAL.gold[3] as string, alpha: 0.85, stripe: PAL.gold[1] as string },
  { colour: PAL.glass[4] as string, alpha: 0.8 },
];

/** The ramp of a need's colour; the water ramp for a name the palette does not have. */
export function rampOf(need: NeedDef): Ramp {
  return (PAL as unknown as Record<string, Ramp | undefined>)[need.tint] ?? PAL.water;
}

/**
 * The colours of the Needs overlay for a need: homes it reaches and not, its buildings, their reach and its edge.
 * The reach and its edge are in the need's own colour; the rest are the same for every need.
 */
export function needTints(need: NeedDef): readonly LensTint[] {
  const ramp = rampOf(need);
  return [GOOD, MISSING, PLAIN, { colour: ramp[4] as string, alpha: 0.2 }, { colour: ramp[4] as string, alpha: 0.75 }];
}

/** Whether the city shows its overlays yet: from Town on (docs/CONTENT.md section 10). */
export const overlaysOpen = (city: City): boolean => opened(city, 'overlays');

/** The cover needs the Needs overlay can show: those homes want at the city's rank. */
export function overlayNeeds(city: City): NeedDef[] {
  return COVER_NEEDS.filter((n) => city.test || city.economy.needOpen(n));
}

/** The step of a local multiplier in the Productivity overlay: 0 for a spot that adds nothing. */
export function productivityStep(local: number): number {
  if (local <= 1 + 1e-9) return 0;
  let k = 1;
  for (const s of PRODUCTIVITY_STEPS) if (local >= s) k++;
  return k;
}

/** The step of a Beauty bonus in the Beauty overlay, or -1 for too little to show. */
export function beautyStep(bonus: number): number {
  let k = -1;
  for (const s of BEAUTY_STEPS) if (bonus >= s) k++;
  return k;
}

/**
 * Boxes over runs of tiles with the same step in a row, the region's square of tiles at a time: few boxes, as most
 * rows are long runs. `step` gives the tint of the tile at (i, j) of the square, or -1 for none.
 */
function runs(
  tx0: number,
  ty0: number,
  w: number,
  h: number,
  step: (i: number, j: number) => number,
  box: (x0: number, y0: number, x1: number, y1: number, tint: number) => void,
): void {
  const T = 16;
  for (let j = 0; j < h; j++) {
    let start = 0;
    let current = step(0, j);
    for (let i = 1; i <= w; i++) {
      const k = i < w ? step(i, j) : -2;
      if (k === current) continue;
      if (current >= 0) box((tx0 + start) * T, (ty0 + j) * T, (tx0 + i) * T, (ty0 + j + 1) * T, current);
      start = i;
      current = k;
    }
  }
}

/**
 * The lens of an overlay over a city, for the renderer. `need` is the cover need the Needs overlay shows, the first
 * cover need if none is given.
 */
export function lensOf(city: City, kind: OverlayKind, need: NeedDef = COVER_NEEDS[0] as NeedDef): Lens {
  const eco = city.economy;
  const e = city.world.entities;
  const def = (id: number): BuildingDef => BUILDINGS[e.def[id] as number] as BuildingDef;
  const key = `${kind}:${eco.revision}`;
  switch (kind) {
    case 'needs': {
      const k = COVER_NEEDS.indexOf(need);
      const bit = 1 << k;
      return {
        key: `${key}:${need.id}`,
        veil: VEIL,
        grey: GREY,
        tints: needTints(need),
        tintOf: (id) => {
          const d = def(id);
          if (d.home) return eco.coverOf(id) & bit ? 0 : 1;
          return meets(need, d) ? 2 : -1;
        },
        tiles: (tx0, ty0, tx1, ty1, box) => {
          // The reach with a border of one tile, to find its edge.
          const w = tx1 - tx0 + 1;
          const h = ty1 - ty0 + 1;
          const W = w + 2;
          const reach = eco.reachRect(k, tx0 - 1, ty0 - 1, W, h + 2);
          const at = (i: number, j: number): boolean => (reach[(j + 1) * W + i + 1] as number) > 0;
          runs(tx0, ty0, w, h, (i, j) => (at(i, j) ? 3 : -1), box);
          // A line one pixel wide inside each side of a reached tile that faces one that is not reached.
          for (let j = 0; j < h; j++)
            for (let i = 0; i < w; i++) {
              if (!at(i, j)) continue;
              const x = (tx0 + i) * 16;
              const y = (ty0 + j) * 16;
              if (!at(i, j - 1)) box(x, y, x + 16, y + 1, 4);
              if (!at(i, j + 1)) box(x, y + 15, x + 16, y + 16, 4);
              if (!at(i - 1, j)) box(x, y, x + 1, y + 16, 4);
              if (!at(i + 1, j)) box(x + 15, y, x + 16, y + 16, 4);
            }
        },
      };
    }
    case 'synergy':
      return {
        key,
        veil: VEIL,
        grey: GREY,
        tints: SYNERGY_TINTS,
        tintOf: (id) => {
          const d = def(id);
          if (d.synergies?.length) return eco.synergyOf(id) > 0 ? 0 : 1;
          return eco.takesPart(e.def[id] as number) ? 2 : -1;
        },
      };
    case 'beauty':
      return {
        key,
        veil: VEIL,
        grey: GREY,
        tints: BEAUTY_TINTS,
        tintOf: (id) => (def(id).beauty ? BEAUTY.length : -1),
        tiles: (tx0, ty0, tx1, ty1, box) => {
          const w = tx1 - tx0 + 1;
          const h = ty1 - ty0 + 1;
          const field = eco.beautyRect(tx0, ty0, w, h);
          runs(tx0, ty0, w, h, (i, j) => beautyStep(field[j * w + i] as number), box);
        },
      };
    case 'power': {
      const short = eco.power().share < 1;
      return {
        key: `${key}:${short ? 'short' : 'full'}`,
        veil: VEIL,
        grey: GREY,
        tints: POWER_TINTS,
        tintOf: (id) => {
          const p = def(id).power;
          if (p?.supply) return 2;
          if (p?.use) return short ? 1 : 0;
          return -1;
        },
      };
    }
    case 'productivity':
      return {
        key,
        veil: VEIL,
        grey: GREY,
        tints: PRODUCTIVITY_TINTS,
        tintOf: (id) => {
          const local = eco.local[id] as number;
          return local > 0 ? productivityStep(local) : -1;
        },
      };
  }
}
