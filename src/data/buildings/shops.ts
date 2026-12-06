// Shops (docs/CONTENT.md section 2): coins, more with residents nearby. A Market Stall sells produce, so it is
// stocked while the city has Food.
import type { BuildingDef } from '.';

export const SHOPS: readonly BuildingDef[] = [
  {
    id: 'shop.market-stall',
    mini: 'market',
    family: 'shop',
    theme: 'classic',
    rank: 1,
    fw: 2,
    fh: 2,
    variants: ['shop.market-stall'],
    cost: { base: 90, growth: 1.07 },
    coins: 0.8,
    customers: { radius: 6, per: 4, step: 0.05, cap: 1 },
    stock: { material: 'food', use: 0.1 },
  },
  {
    id: 'shop.bank',
    mini: 'bank',
    family: 'shop',
    theme: 'classic',
    rank: 5,
    fw: 3,
    fh: 2,
    variants: ['shop.bank'],
  },
];
