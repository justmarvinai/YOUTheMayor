// Power (docs/CONTENT.md section 5). Power arrives at Town rank (milestone M6): the city's power plants supply one
// number, and the buildings that use power make up to twice as much as the supply covers of what they want.
import type { BuildingDef } from '.';

export const POWER: readonly BuildingDef[] = [
  {
    id: 'power.wind-turbine',
    mini: 'turbine',
    family: 'power',
    theme: 'classic',
    rank: 3,
    fw: 2,
    fh: 2,
    variants: ['power.wind-turbine'],
    attach: [{ sprite: 'power.wind-turbine.rotor.f00', frames: 12, fps: 10, point: 'hub', dx: -16, dy: -16 }],
    cost: { base: 600, growth: 1.12 },
    power: { supply: 10 },
  },
];
