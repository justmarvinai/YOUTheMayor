// Power (docs/CONTENT.md section 5). Power arrives at Town rank (milestone M6): the city's power plants supply one
// number, and the buildings that use power make up to twice as much as the supply covers of what they want.
//
// Each kind of plant has its own price, which grows with how many of that kind the city owns, so a city does best
// with a mix: the Hamster Wheel is cheap and small, the Water Wheel gives the most for its price but needs a shore,
// and the Solar Farm of Borough gives the most of all.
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
  {
    id: 'power.hamster-wheel',
    mini: 'hamster-wheel',
    family: 'power',
    theme: 'classic',
    rank: 3,
    fw: 2,
    fh: 2,
    variants: ['power.hamster-wheel'],
    // The wheel turns round its axle (the `hub` point), with the hamster running at the bottom of it.
    attach: [{ sprite: 'power.hamster-wheel.wheel.f0', frames: 6, fps: 10, point: 'hub', dx: -11, dy: -11 }],
    cost: { base: 350, growth: 1.12 },
    power: { supply: 6 },
  },
  {
    id: 'power.water-wheel',
    mini: 'water-wheel',
    family: 'power',
    theme: 'classic',
    rank: 3,
    fw: 2,
    fh: 2,
    site: 'shore',
    variants: ['power.water-wheel'],
    attach: [{ sprite: 'power.water-wheel.wheel.f0', frames: 6, fps: 6, point: 'hub', dx: -10, dy: -10 }],
    cost: { base: 500, growth: 1.12, materials: { planks: 10 } },
    power: { supply: 12 },
  },
  {
    id: 'power.solar-farm',
    mini: 'solar-farm',
    family: 'power',
    theme: 'classic',
    rank: 4,
    fw: 3,
    fh: 2,
    variants: ['power.solar-farm'],
    cost: { base: 2_500, growth: 1.12, materials: { bricks: 10 } },
    power: { supply: 25 },
  },
];
