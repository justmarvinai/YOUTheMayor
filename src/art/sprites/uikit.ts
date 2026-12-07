// Interface pieces that the prototype did not have, drawn to section 14 of the art bible with the colours of its
// panels. The build bar's slots are the first: a 12×12 inset nine-slice with a 3 px border.
import { PAL, type Ramp } from '../palette';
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

// ── the interface's game look (milestone M6) ───────────────────────────────────────────────

const INK = '#14111f';

/**
 * The ribbon a title is set on: a band in a ramp with its two ends folded back behind it, lit from the top left.
 * A nine-slice that only stretches across: 13 px ends and a 4 px middle. The band is rows 1 to `band`; with the
 * tails and the outline the ribbon is `band` + 6 rows tall.
 */
export function ribbon9(R: Ramp, band = 12): Pix {
  const h = band + 6, p = new Pix(30, h);
  // the tails: behind the band and 3 rows lower, in shade, with a notch cut into each outer end
  for (const x0 of [1, 21]) {
    p.rect(x0, 4, 8, band, R[1]); p.hl(x0, 4, 8, R[2]); p.hl(x0, band + 2, 8, R[0]); p.hl(x0, band + 3, 8, R[0]);
  }
  const mid = (band + 7) / 2, step = band / 12;
  for (let y = 4; y < band + 4; y++) {
    const n = 3 - Math.ceil((Math.abs(y - mid) - 0.5) / step);
    if (n > 0) { p.clr(1, y, n); p.clr(29 - n, y, n); }
  }
  // the folds where the band turns back: the dark inside of the ribbon under each end of the band
  p.rect(7, band + 1, 2, 2, R[0]); p.px(8, band + 3, R[0]); p.rect(21, band + 1, 2, 2, R[0]); p.px(21, band + 3, R[0]);
  // the band: two lit top rows, the body, two rows in shade; its left end lit, its right end in shade
  p.rect(7, 1, 16, band, R[2]); p.hl(7, 1, 16, R[3]); p.hl(7, 2, 16, R[3]); p.hl(7, band - 1, 16, R[1]); p.hl(7, band, 16, R[1]);
  p.vl(7, 1, band - 1, R[3]); p.vl(22, 2, band - 2, R[1]);
  p.outline();
  return p;
}

/**
 * The medal of the City Rank: a gold disc on two ribbon tails, 24×26. The rank's number is set on its face in
 * type, so the face is left plain: a rim lit on the top left, an inner ring, a bright spot.
 */
export function medal(face: Ramp, tail: Ramp): Pix {
  const p = new Pix(24, 26);
  // the tails hang from behind the disc, splayed a little, each with a notch at its end
  p.rect(5, 15, 5, 9, tail[3]); p.vl(9, 15, 9, tail[2]); p.hl(5, 15, 5, tail[2]);
  p.rect(14, 15, 5, 9, tail[2]); p.vl(18, 15, 9, tail[1]); p.hl(14, 15, 5, tail[1]);
  p.clr(7, 23); p.clr(6, 24, 3); p.clr(16, 23); p.clr(15, 24, 3);
  // the disc: a rim in shade, the lit rim, the face, an inner ring and a glint on the top left
  p.ell(11.5, 10.5, 10, 10, face[1]);
  p.ell(11, 10, 9.5, 9.5, face[4]);
  p.ell(11.5, 10.5, 8.6, 8.6, face[2]);
  p.ell(11.5, 10.5, 7.4, 7.4, face[3]);
  p.ell(11, 10, 6.2, 6.2, face[3]);
  p.px(6, 6, face[5]); p.px(7, 5, face[5]); p.px(5, 8, face[4]);
  p.outline();
  return p;
}

/** The patch of turf a build card's miniature stands on: an oval of grass with its edge in shade below, 30×9. */
export function plinth(): Pix {
  const p = new Pix(30, 9), G = PAL.grass, S = PAL.soil;
  p.ell(14.5, 4.6, 13.4, 3.4, S[1]);
  p.ell(14.5, 4.2, 13.4, 3.2, S[2]);
  p.ell(14.5, 3.4, 13.4, 3.0, G[3]);
  p.ell(13.5, 3.0, 10.5, 2.0, G[4]);
  p.hl(9, 2, 8, G[5]);
  p.outline();
  return p;
}

/**
 * A tall button for the panels and the bar at the top: the shape of section 14's button (two lit rows, the body,
 * a 3 px lip; pressed, 2 px lower and without the lip) at any height. At 13 rows it is the reference's button9.
 */
export function buttonTall(R: Ramp, pressed: boolean, h = 20): Pix {
  const p = new Pix(12, h), ink = '#15121f';
  const top = pressed ? 2 : 0;
  p.rect(0, top, 12, h - top, ink);
  p.rect(1, top + 1, 10, h - 2 - top, pressed ? R[2] : R[3]);
  if (!pressed) { p.hl(1, 1, 10, R[5]); p.hl(1, 2, 10, R[4]); p.rect(1, h - 4, 10, 3, R[1]); p.hl(1, h - 4, 10, R[2]); }
  else { p.hl(1, 3, 10, R[1]); p.hl(1, h - 2, 10, R[1]); }
  for (const [x, y] of [[0, top], [11, top], [0, h - 1], [11, h - 1]] as const) p.clr(x, y);
  return p;
}

/** The little plate a count sits on, on a panel button or a card: a rounded pill in a ramp, 8×10, lit on top. */
export function badge9(R: Ramp): Pix {
  const p = new Pix(8, 10);
  p.rect(0, 0, 8, 10, INK);
  p.rect(1, 1, 6, 8, R[3]); p.hl(1, 1, 6, R[4]); p.hl(1, 7, 6, R[2]); p.hl(1, 8, 6, R[1]);
  for (const [x, y] of [[0, 0], [7, 0], [0, 9], [7, 9]] as const) p.clr(x, y);
  return p;
}

/**
 * The plate a number sits in at the top of the screen: sunk like a slot (its lower wall catches the light), with
 * round ends, 10×10. Both slices stretch, so it takes any size.
 */
export function pill9(): Pix {
  const p = new Pix(10, 10);
  p.rect(0, 0, 10, 10, INK);
  p.rect(1, 1, 8, 8, '#1b192b'); p.hl(2, 8, 6, '#3a3760'); p.vl(8, 2, 6, '#3a3760'); p.px(7, 7, '#3a3760');
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [8, 0], [9, 0], [9, 1], [0, 8], [0, 9], [1, 9], [9, 8], [8, 9], [9, 9]] as const) p.clr(x, y);
  return p;
}
