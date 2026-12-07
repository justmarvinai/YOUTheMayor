// Industry (docs/CONTENT.md section 3). A farm field's look is its crop; its four growth stages follow the crop's
// first sprite in the registry and are drawn by the GPU from the time it was planted.
import type { BuildingDef } from '.';

export const INDUSTRY: readonly BuildingDef[] = [
  {
    id: 'industry.farm-field',
    mini: 'farm',
    family: 'industry',
    theme: 'classic',
    rank: 1,
    fw: 3,
    fh: 2,
    flat: true,
    variants: ['wheat', 'pumpkins', 'lavender'].map((crop) => `industry.farm-field.${crop}.s0`),
    grow: { frames: 4, stageSeconds: 15 },
    cost: { base: 45, growth: 1.07 },
    makes: { material: 'food', perSecond: 0.25 },
  },
  {
    id: 'industry.workshop',
    mini: 'workshop',
    family: 'industry',
    theme: 'classic',
    rank: 3,
    fw: 3,
    fh: 2,
    door: true,
    smoke: 'plume',
    variants: ['industry.workshop'],
  },
];
