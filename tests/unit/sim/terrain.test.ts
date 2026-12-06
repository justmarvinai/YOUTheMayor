import { describe, expect, it } from 'vitest';
import { GRASS, mainland, natureAt, tileClass, WATER } from '../../../src/sim/world/terrain';
import { PROTOTYPE_MAP, prototypeIsland } from '../../helpers/prototype-terrain';
import { loadReference } from '../../helpers/reference';

describe('terrain', () => {
  it('gives the prototype island the tile classes and trees of the art reference', () => {
    const ref = loadReference();
    ref.genTerrain();
    const island = prototypeIsland();
    const N = PROTOTYPE_MAP;
    // The reference plants a few trees by hand around its old town; those tiles are not from the generator.
    const c = N >> 1;
    const byHand = new Set(
      [
        [c + 3, c - 3],
        [c + 4, c - 2],
        [c - 5, c - 2],
        [c - 6, c - 4],
        [c + 8, c + 2],
        [c - 9, c + 4],
        [c - 10, c + 3],
        [c + 9, c - 2],
        [c + 6, c - 4],
        [c - 5, c + 3],
        [c + 8, c - 3],
      ].map(([x, y]) => (y as number) * N + (x as number)),
    );
    let trees = 0;
    for (let ty = 0; ty < N; ty++)
      for (let tx = 0; tx < N; tx++) {
        const i = ty * N + tx;
        const cls = tileClass(island, tx, ty);
        expect(cls, `class at ${tx},${ty}`).toBe(ref.terr[i]);
        // The reference leaves the outermost ring of its map bare.
        if (tx === 0 || ty === 0 || tx === N - 1 || ty === N - 1 || byHand.has(i)) continue;
        const nature = cls === GRASS ? natureAt(island, tx, ty) : 0;
        expect(nature, `nature at ${tx},${ty}`).toBe(ref.tree[i]);
        if (nature) trees++;
      }
    expect(trees).toBeGreaterThan(1000);
  });

  it('keeps the land around the town centre dry and clear, whatever the seed', () => {
    for (const seed of [1, 2, 3, 99, 4242, 123456789]) {
      const land = mainland(seed);
      // A 16×16 tile square at the centre: room for the Town Hall and the first streets.
      for (let ty = -8; ty < 8; ty++)
        for (let tx = -8; tx < 8; tx++) {
          expect(tileClass(land, tx, ty), `seed ${seed} at ${tx},${ty}`).toBe(GRASS);
          if (Math.hypot(tx, ty) < 5) expect(natureAt(land, tx, ty)).toBe(0);
        }
    }
  });

  it('is mostly land, with water in reach', () => {
    const land = mainland(4242);
    let water = 0;
    let total = 0;
    for (let ty = -1500; ty < 1500; ty += 7)
      for (let tx = -1500; tx < 1500; tx += 7) {
        total++;
        if (tileClass(land, tx, ty) === WATER) water++;
      }
    const share = water / total;
    expect(share).toBeGreaterThan(0.08);
    expect(share).toBeLessThan(0.4);
  });

  it('works the same at negative and very large coordinates', () => {
    const land = mainland(5);
    for (const [tx, ty] of [
      [-1, -1],
      [-1000000, 2000000],
      [400000000, -400000000],
    ] as const) {
      const h = land.height(tx, ty);
      expect(Number.isFinite(h)).toBe(true);
      expect(land.height(tx, ty)).toBe(h);
    }
  });
});
