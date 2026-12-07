// Interface pieces that the prototype did not have, drawn to section 14 of the art bible with the colours of its
// panels. The build bar's slots are the first: a 12×12 inset nine-slice with a 3 px border.
import { Pix } from '../pix';

/** The colours of a slot: outline, the walls in shadow (top, left), the lit walls (bottom, right), the floor. */
export interface SlotColours {
  readonly ink: string;
  readonly shade: string;
  readonly lit: string;
  readonly floor: string;
}

export const SLOT: SlotColours = { ink: '#14111f', shade: '#14111f', lit: '#4d4a78', floor: '#1b192b' };
export const SLOT_HOVER: SlotColours = { ink: '#14111f', shade: '#14111f', lit: '#6f6a9c', floor: '#27243a' };
export const SLOT_SELECTED: SlotColours = { ink: '#14111f', shade: '#b56a1c', lit: '#ffe680', floor: '#27243a' };

/** A build-bar slot: sunk into the panel, so the light from the top left falls on its lower and right walls. */
export function slot9(c: SlotColours): Pix {
  const p = new Pix(12, 12);
  p.rect(0, 0, 12, 12, c.ink);
  p.rect(1, 1, 10, 10, c.floor);
  p.hl(1, 10, 10, c.lit); p.vl(10, 1, 10, c.lit);
  p.hl(1, 1, 10, c.shade); p.vl(1, 1, 10, c.shade);
  for (const [x, y] of [[0, 0], [11, 0], [0, 11], [11, 11]] as const) p.clr(x, y);
  return p;
}

/**
 * A puff of the trail that leads from a thought bubble's panel to whoever thinks it: the big one goes by the panel,
 * the small one by the thinker. In the panel's colours, lit from the top left like its frame.
 */
export function thoughtPuff(cols: readonly string[], big: boolean): Pix {  // cols: [outline, light, mid, dark, inner, fill]
  const [K, L, M, D] = cols;
  // Shaded as a little ball in the colours of the frame, so the puffs read as part of the panel's rim.
  const rows = big
    ? ['..KKK..', '.KLLMK.', 'KLLMMDK', 'KLMMMDK', 'KMMMDDK', '.KDDDK.', '..KKK..']
    : ['.KK.', 'KLMK', 'KMDK', '.KK.'];
  const p = new Pix((rows[0] as string).length, rows.length);
  p.map(rows, { K, L, M, D });
  return p;
}
