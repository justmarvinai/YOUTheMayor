// Power (docs/CONTENT.md section 5). Power arrives at Town rank (milestone M6).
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
  },
];
