// Which sprites go into the world atlas, and with which anchor.
//   buildings          anchor = top-left corner of the footprint
//   free objects       anchor = their own anchor point (a tree's foot)
//   everything else    anchor = their top-left corner
// Shadows and glows get entries of their own: '<sprite id>#shadow', 'fx.glow.s'.
import type { AtlasInput } from '../art/atlas';
import { Pix } from '../art/pix';
import type { Art } from '../art/registry';
import { SHADOW_INK } from '../art/sprite';
import { blimpShadow } from '../art/sprites/blimp';
import { VEHICLE_SIZE } from '../art/sprites/fleet';

/** Interface art is drawn by the browser, not by the world renderer. */
const SKIP = /^ui\./;

export function worldAtlasInputs(art: Art): AtlasInput[] {
  const inputs: AtlasInput[] = [];
  for (const [id, s] of art.sprites) {
    if (SKIP.test(id)) continue;
    const building = s.fw !== undefined;
    const ax = building ? -(s.ax ?? 0) : (s.ax ?? 0);
    const ay = building ? -(s.ay ?? 0) : (s.ay ?? 0);
    // A lamp's lantern shines in both night variants; windows differ between them.
    const lit = s.emv ? ([s.emv[0].p, s.emv[1].p] as const) : s.emp ? ([s.emp, s.emp] as const) : undefined;
    inputs.push({ id, p: s.p, ax, ay, lit, mask: id.startsWith('sky.cloud-shadow') });
  }
  for (const [id, s] of art.sprites) {
    if (SKIP.test(id) || !s.shp) continue;
    // Building shadows are drawn from the footprint corner, the others relative to the object's anchor.
    const building = s.fw !== undefined;
    inputs.push({
      id: `${id}#shadow`,
      p: s.shp,
      ax: building ? 0 : -(s.shx ?? 0),
      ay: building ? 0 : -(s.shy ?? 0),
      mask: true,
    });
  }
  // The reference draws a three-pixel line under every gull as its shadow on the ground.
  inputs.push({ id: 'sky.gull#shadow', p: new Pix(3, 1).rect(0, 0, 3, 1, SHADOW_INK), ax: 0, ay: 0, mask: true });
  // The blimp's shadow, anchored at its middle: it falls far below the blimp, which flies high.
  const blimp = blimpShadow();
  inputs.push({ id: 'sky.blimp#shadow', p: blimp, ax: blimp.w >> 1, ay: blimp.h >> 1, mask: true });
  // And a flat box under every person and vehicle: 5×2 under the feet; under a vehicle seen from the side as long
  // as it is and a pixel on towards the bottom right, 4 deep, from 2 above the wheels; under one seen from an end
  // as wide as it is, a pixel to the right.
  const box = (id: string, w: number, h: number, ax: number, ay: number): void => {
    inputs.push({ id, p: new Pix(w, h).rect(0, 0, w, h, SHADOW_INK), ax, ay, mask: true });
  };
  box('people#shadow', 5, 2, 2, 1);
  for (const [kind, size] of Object.entries(VEHICLE_SIZE))
    box(`vehicle.${kind}.side#shadow`, size.len, 4, (size.len - 3) >> 1, 2);
  box('vehicle.car.end#shadow', 7, 4, 2, 2);
  for (const [id, g] of art.glows) {
    const r = (g.w - 1) / 2;
    inputs.push({ id, rgba: { data: g.data, w: g.w, h: g.h }, ax: r, ay: r });
  }
  return inputs;
}
