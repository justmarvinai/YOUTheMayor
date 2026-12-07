import { describe, expect, it } from 'vitest';
import { D, type Decimal } from '../../../src/core/decimal';
import { MATERIALS, type MaterialId } from '../../../src/data/materials';
import { MATERIAL_INDEX, Stockpile, type Work } from '../../../src/sim/stockpile';

const at = (m: MaterialId): number => MATERIAL_INDEX.get(m) as number;
const work = (def: number, takes: [MaterialId, number][], gives: [MaterialId, number][], coins = 0): Work => ({
  def,
  takes: takes.map(([m, r]) => [at(m), D(r)]),
  gives: gives.map(([m, r]) => [at(m), D(r)]),
  coins: D(coins),
});
const none: Decimal[] = MATERIALS.map(() => D(0));
const rooms = (n: number): Decimal[] => MATERIALS.map(() => D(n));
const amounts = (s: Stockpile): Record<string, number> =>
  Object.fromEntries(MATERIALS.map((m) => [m, s.get(m).toNumber()]).filter(([, v]) => v !== 0));

describe('the stockpile', () => {
  it('fills from its producers and, without room, keeps everything', () => {
    const s = new Stockpile(4);
    const coins = s.run([[work(0, [], [['wood', 2]])]], 10, null, none);
    expect(amounts(s)).toEqual({ wood: 20 });
    expect(coins.toNumber()).toBe(0);
    expect(s.flows[at('wood')]?.made.toNumber()).toBe(2);
  });

  it('runs a chain from the bottom up in one run, each stage on what the one before made', () => {
    const s = new Stockpile(4);
    // A camp makes 2 Wood a second, a sawmill turns 2 Wood into 1 Plank, a workshop 1 Plank into 0.5 Goods.
    const stages = [
      [work(0, [], [['wood', 2]])],
      [work(1, [['wood', 2]], [['planks', 1]])],
      [work(2, [['planks', 1]], [['goods', 0.5]])],
    ];
    s.run(stages, 4, null, none);
    expect(amounts(s)).toEqual({ goods: 2 });
    expect([...s.pace.slice(0, 3)]).toEqual([1, 1, 1]);
    const flow = (m: MaterialId): [number, number] => [
      s.flows[at(m)]?.made.toNumber() ?? -1,
      s.flows[at(m)]?.used.toNumber() ?? -1,
    ];
    expect([flow('wood'), flow('planks'), flow('goods')]).toEqual([
      [2, 2],
      [1, 1],
      [0.5, 0],
    ]);
  });

  it('counts a chain that makes exactly what it uses as fully supplied, whatever the rounding', () => {
    const s = new Stockpile(4);
    // The camps fell 0.6 Wood a second and the sawmill wants 0.6. A Decimal divides by multiplying with the
    // inverse, so even an amount divided by itself can come out a hair below 1.
    const x = D(0.6).times(0.1);
    expect(x.div(x).toNumber()).toBeLessThan(1);
    for (let k = 0; k < 10; k++)
      s.run([[work(0, [], [['wood', 0.6]])], [work(1, [['wood', 0.6]], [['planks', 0.3]])]], 0.1, null, none);
    expect(s.supplied[at('wood')]).toBe(1);
    expect(s.pace[1]).toBe(1);
  });

  it('slows a works to the pace its scarcest input allows, and never stops another', () => {
    const s = new Stockpile(4);
    // Stone runs short (1 of the 4 the brickworks wants), Wood does not: the sawmill runs at full pace.
    const stages = [
      [
        work(
          0,
          [],
          [
            ['wood', 2],
            ['stone', 1],
          ],
        ),
      ],
      [
        work(1, [['wood', 2]], [['planks', 1]]),
        work(
          2,
          [
            ['stone', 4],
            ['wood', 0],
          ],
          [['bricks', 2]],
        ),
      ],
    ];
    s.run(stages, 1, null, none);
    expect(s.pace[1]).toBe(1);
    expect(s.pace[2]).toBe(0.25);
    expect(s.supplied[at('stone')]).toBe(0.25);
    expect(amounts(s)).toEqual({ planks: 1, bricks: 0.5 });
  });

  it('shares what runs short in proportion between the works that want it', () => {
    const s = new Stockpile(4);
    s.set('food', D(10));
    // Two shops want 30 Food in all over the 10 seconds and there are 10 in store and 10 made: two thirds each.
    const stages = [[work(0, [], [['food', 1]])], [work(1, [['food', 1]], [], 5), work(2, [['food', 2]], [], 7)]];
    const coins = s.run(stages, 10, null, none);
    expect(s.pace[1]).toBeCloseTo(2 / 3, 12);
    expect(s.pace[2]).toBeCloseTo(2 / 3, 12);
    expect(s.get('food').toNumber()).toBeCloseTo(0, 9);
    // Each shop earns its stock bonus for the share of the time it had Food.
    expect(coins.toNumber()).toBeCloseTo((5 + 7) * 10 * (2 / 3), 9);
  });

  it('sells what does not fit in its room, and says how much a second', () => {
    const s = new Stockpile(4);
    s.set('food', D(450));
    const price = MATERIALS.map((m) => D(m === 'food' ? 0.5 : 1.5));
    const coins = s.run([[work(0, [], [['food', 10]])]], 10, rooms(500), price);
    expect(s.get('food').toNumber()).toBe(500);
    // 450 + 100 made is 50 over: sold for 0.5 each.
    expect(coins.toNumber()).toBe(25);
    expect(s.flows[at('food')]?.sold.toNumber()).toBe(5);
    expect(s.sales.toNumber()).toBe(2.5);
  });

  it('comes out the same over one long run as over many ticks, once it is steady', () => {
    const stages = [
      [
        work(
          0,
          [],
          [
            ['wood', 3],
            ['food', 1],
          ],
        ),
      ],
      [work(1, [['wood', 2]], [['planks', 1]]), work(2, [['food', 0.5]], [], 2)],
      [work(3, [['planks', 1]], [['goods', 0.25]])],
    ];
    const price = MATERIALS.map(() => D(0.5));
    const long = new Stockpile(4);
    const ticks = new Stockpile(4);
    const a = long.run(stages, 600, rooms(1e9), price);
    let b = D(0);
    for (let i = 0; i < 6000; i++) b = b.plus(ticks.run(stages, 0.1, rooms(1e9), price));
    for (const m of MATERIALS) expect(ticks.get(m).toNumber()).toBeCloseTo(long.get(m).toNumber(), 6);
    expect(b.toNumber()).toBeCloseTo(a.toNumber(), 6);
  });

  it('works everything out on a dry run and leaves the amounts as they are', () => {
    const s = new Stockpile(4);
    s.set('food', D(1));
    s.run([[], [work(1, [['food', 20]], [], 1)]], 0.1, null, none, true);
    expect(s.pace[1]).toBe(0.5);
    expect(s.get('food').toNumber()).toBe(1);
  });
});
