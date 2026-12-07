// Homes (docs/CONTENT.md section 1). The evolution line has no price: a Cottage is bought, and the tiers above it
// come by evolving in place once needs exist (milestone M6).
import type { BuildingDef } from '.';

export const ids = (prefix: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${prefix}${i}`);

export const HOMES: readonly BuildingDef[] = [
  {
    id: 'home.cottage',
    mini: 'house',
    family: 'home',
    theme: 'classic',
    rank: 1,
    fw: 2,
    fh: 2,
    door: true,
    smoke: 'puff',
    variants: ids('home.cottage.v', 5),
    cost: { base: 15, growth: 1.07 },
    home: { citizens: 4, rent: 0.02 },
  },
  {
    id: 'home.townhouse',
    family: 'home',
    theme: 'classic',
    rank: 2,
    fw: 2,
    fh: 2,
    door: true,
    smoke: 'puff',
    variants: ids('home.townhouse.v', 4),
    home: { citizens: 12, rent: 0.025 },
  },
  {
    id: 'home.apartments',
    family: 'home',
    theme: 'classic',
    rank: 4,
    fw: 2,
    fh: 2,
    door: true,
    variants: ids('home.apartments.v', 4),
    home: { citizens: 40, rent: 0.03 },
  },
  {
    id: 'home.glass-tower',
    family: 'home',
    theme: 'classic',
    rank: 6,
    fw: 2,
    fh: 2,
    door: true,
    variants: ids('home.glass-tower.v', 3),
    home: { citizens: 150, rent: 0.035 },
  },
];
