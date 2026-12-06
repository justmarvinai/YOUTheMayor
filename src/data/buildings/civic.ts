// Civic buildings (docs/CONTENT.md section 4). The Town Hall comes with every city and collects a small tax, so
// a city always has some income. Needs and protection arrive with milestones M6 and M7.
import type { BuildingDef } from '.';

export const CIVIC: readonly BuildingDef[] = [
  {
    id: 'civic.town-hall',
    family: 'civic',
    theme: 'classic',
    rank: 1,
    fw: 4,
    fh: 3,
    permanent: true,
    variants: ['civic.town-hall'],
    attach: [{ sprite: 'civic.town-hall.flag.f0', frames: 4, fps: 6, point: 'flag', dx: 0, dy: -1 }],
    coins: 0.2,
  },
  {
    id: 'civic.fountain',
    mini: 'fountain',
    family: 'civic',
    theme: 'classic',
    rank: 2,
    fw: 2,
    fh: 2,
    variants: ['civic.fountain.f0'],
    anim: { frames: 3, fps: 5 },
  },
];
