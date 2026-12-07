// Civic buildings (docs/CONTENT.md section 4). The Town Hall comes with every city and collects a small tax, so
// a city always has some income. The others meet a need of the homes around them (milestone M6) and later protect
// them from the matching trouble (M7). The Well and the Fountain gave Beauty before needs existed, and keep it
// (docs/DECISIONS.md, decision 51).
import type { BuildingDef } from '.';
import { ids } from './homes';

export const CIVIC: readonly BuildingDef[] = [
  {
    id: 'civic.town-hall',
    family: 'civic',
    theme: 'classic',
    rank: 1,
    fw: 4,
    fh: 3,
    door: true,
    permanent: true,
    variants: ['civic.town-hall'],
    attach: [{ sprite: 'civic.town-hall.flag.f0', frames: 4, fps: 6, point: 'flag', dx: 0, dy: -1 }],
    coins: 0.1,
  },
  {
    id: 'civic.well',
    mini: 'well',
    family: 'civic',
    theme: 'classic',
    rank: 1,
    fw: 1,
    fh: 1,
    variants: ids('civic.well.v', 2),
    cost: { base: 40, growth: 1.12 },
    beauty: { points: 3, radius: 3 },
    serves: { needs: ['water'], radius: 4 },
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
    cost: { base: 300, growth: 1.12 },
    beauty: { points: 6, radius: 3 },
    serves: { needs: ['leisure'], radius: 6 },
  },
];
