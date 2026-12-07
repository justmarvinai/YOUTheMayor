// Industry (docs/CONTENT.md section 3). A farm field's look is its crop; its four growth stages follow the crop's
// first sprite in the registry and are drawn by the GPU from the time it was planted.
//
// The first chain (milestone M6): a Lumber Camp fells Wood, faster among trees; a Sawmill turns Wood into Planks;
// a Workshop turns Planks into Goods, which the General Store sells. A building that takes something runs at the
// pace the scarcest of it allows (docs/ECONOMY.md section 6). The works use power from Town; the field and the camp
// never do. Each link of the chain works a little better near the one before it (a short haul), and a Bakery near
// the fields: optional bonuses, never a rule (docs/GDD.md section 6.5).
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
    recipe: { gives: { food: 0.25 } },
    tags: ['farm'],
  },
  {
    id: 'industry.lumber-camp',
    mini: 'lumber-camp',
    family: 'industry',
    theme: 'classic',
    rank: 2,
    fw: 3,
    fh: 2,
    door: true,
    smoke: 'puff',
    variants: ['industry.lumber-camp'],
    cost: { base: 150, growth: 1.07 },
    recipe: { gives: { wood: 0.5 } },
    // In a forest it fells twice as much; in an open meadow a planted grove helps it as much as the forest would.
    synergies: [{ from: 'tree', radius: 3, each: 0.08, cap: 1 }],
    tags: ['lumber'],
  },
  {
    id: 'industry.sawmill',
    mini: 'sawmill',
    family: 'industry',
    theme: 'classic',
    rank: 2,
    fw: 3,
    fh: 2,
    door: true,
    variants: ['industry.sawmill'],
    // The blade turns in the open door: its sprite's lower edge sits on the saw bench.
    attach: [{ sprite: 'industry.sawmill.blade.f0', frames: 3, fps: 12, point: 'hub', dx: -9, dy: -9 }],
    cost: { base: 350, growth: 1.12, materials: { wood: 20 } },
    recipe: { takes: { wood: 0.5 }, gives: { planks: 0.25 } },
    power: { use: 2 },
    synergies: [{ from: 'lumber', radius: 4, each: 0.25, cap: 0.5 }],
    tags: ['sawmill'],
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
    cost: { base: 1_500, growth: 1.12, materials: { planks: 25 } },
    recipe: { takes: { planks: 0.5 }, gives: { goods: 0.2 } },
    power: { use: 3 },
    synergies: [{ from: 'sawmill', radius: 4, each: 0.25, cap: 0.5 }],
  },
];
