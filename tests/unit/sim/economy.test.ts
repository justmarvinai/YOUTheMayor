import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { mulberry32 } from '../../../src/core/rng';
import { BUILDINGS, type BuildingDef, buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { ECONOMY } from '../../../src/data/economy';
import { bulldoze, type Change, isProblem, lay, type Problem, place } from '../../../src/sim/actions';
import { PointGrid } from '../../../src/sim/auras';
import { City } from '../../../src/sim/city';
import {
  beautyBonus,
  coinBase,
  type EconomyEvent,
  growthStage,
  milestonesAt,
  nextMilestone,
} from '../../../src/sim/economy';
import { Modifiers } from '../../../src/sim/modifiers';
import { Scheduler } from '../../../src/sim/scheduler';

const COTTAGE = buildingIndex('home.cottage');
const STALL = buildingIndex('shop.market-stall');
const FARM = buildingIndex('industry.farm-field');
const TOWER = buildingIndex('home.glass-tower');
const ROAD = coverCode('road.asphalt');
const HOUR = 3_600_000;

/**
 * A test city: all its land is open, and the dry square from (2, 2) to (31, 31) is cleared to build on, with a
 * border around it, so that no tree makes a spot prettier than its decorations do.
 */
function field(): City {
  const city = new City({ seed: 4242, test: true });
  for (let y = -2; y < 36; y++) for (let x = -2; x < 36; x++) city.world.setNature(x, y, 0);
  city.economy.coins = D(1e6);
  return city;
}

function ok(r: Change | Problem): Change {
  if (isProblem(r)) throw new Error(`expected a change, got "${r}"`);
  return r;
}

const def = (index: number): BuildingDef => BUILDINGS[index] as BuildingDef;
// What one Cottage and one Market Stall earn a second before any multiplier, read from the data, so that these
// tests check the rules and balancing the numbers does not move them.
const RENT = coinBase(def(COTTAGE));
const TAKINGS = coinBase(def(STALL));
const kinds = (events: readonly EconomyEvent[]): string[] => events.map((e) => e.kind);

describe('the curves', () => {
  it('count milestones come at 10, 25, 50 and so on to 500, then every 250', () => {
    expect([0, 9, 10, 24, 25, 499, 500, 749, 750, 1000].map(milestonesAt)).toEqual([0, 0, 1, 1, 2, 8, 9, 9, 10, 11]);
    expect([0, 10, 499, 500, 750].map(nextMilestone)).toEqual([10, 25, 500, 750, 1000]);
  });

  it('Beauty counts the first decorations most and never reaches its cap', () => {
    expect(beautyBonus(0)).toBe(0);
    expect(beautyBonus(8)).toBeCloseTo(0.5 * (1 - Math.exp(-1)), 12);
    const steps = [1, 2, 3, 4].map((p) => beautyBonus(p) - beautyBonus(p - 1));
    expect(steps.every((s, i) => i === 0 || s < (steps[i - 1] as number))).toBe(true);
    expect(beautyBonus(1000)).toBeLessThanOrEqual(ECONOMY.beauty.cap);
  });

  it('a crop goes through its stages and starts again', () => {
    const grow = { frames: 4, stageSeconds: 15 };
    expect([0, 14_999, 15_000, 45_000, 59_999, 60_000, -5].map((ms) => growthStage(grow, ms))).toEqual([
      0, 0, 1, 3, 3, 0, 0,
    ]);
  });
});

describe('prices', () => {
  it('grow with each building of a type; a refund is what the last one cost; land grows too', () => {
    const city = field();
    const eco = city.economy;
    expect(eco.price(COTTAGE).toNumber()).toBe(15);
    expect(eco.refund(COTTAGE).toNumber()).toBe(0);
    ok(place(city, COTTAGE, 4, 4, 0));
    ok(place(city, COTTAGE, 6, 4, 0));
    expect(eco.price(COTTAGE).toNumber()).toBeCloseTo(15 * 1.07 ** 2, 9);
    expect(eco.refund(COTTAGE).toNumber()).toBeCloseTo(15 * 1.07, 9);
    // A type without a price (not for sale yet) is free to the code that places it, and refunds nothing.
    expect(eco.price(TOWER).toNumber()).toBe(0);
    expect([0, 1, 2].map((n) => eco.landPrice(n).toNumber())).toEqual([500, 590, 500 * 1.18 ** 2]);
  });
});

describe('the economy', () => {
  it('collects rent from every citizen, a quarter more beside a road, and earns it tick by tick', () => {
    const city = field();
    const eco = city.economy;
    ok(place(city, COTTAGE, 4, 4, 0));
    const id = city.world.occupant(4, 4);
    expect(eco.population).toBe(4);
    expect(eco.income().toNumber()).toBeCloseTo(RENT, 12);
    ok(lay(city, ROAD, [[6, 5]]));
    expect(eco.terms(def(COTTAGE), 4, 4).road).toBe(0.25);
    expect(eco.incomeOf(id).toNumber()).toBeCloseTo(RENT * 1.25, 12);
    expect(eco.income().toNumber()).toBeCloseTo(RENT * 1.25, 12);
    const before = eco.coins;
    city.advance(10_000);
    expect(eco.coins.minus(before).toNumber()).toBeCloseTo(10 * RENT * 1.25, 9);
    expect(eco.earned.toNumber()).toBeCloseTo(10 * RENT * 1.25, 9);
    // A road that goes again takes its bonus with it.
    ok(bulldoze(city, 6, 5));
    expect(eco.incomeOf(id).toNumber()).toBeCloseTo(RENT, 12);
  });

  it('doubles a type at its count milestones and takes it back below them', () => {
    const city = field();
    const eco = city.economy;
    for (let i = 0; i < 9; i++) ok(place(city, COTTAGE, 4 + (i % 5) * 2, 4 + Math.floor(i / 5) * 2, 0));
    expect(eco.typeFactor(COTTAGE).toNumber()).toBe(1);
    eco.events.length = 0;
    ok(place(city, COTTAGE, 14, 6, 0));
    expect(eco.typeFactor(COTTAGE).toNumber()).toBe(2);
    expect(eco.events).toEqual([{ kind: 'milestone', def: COTTAGE, count: 10, entity: expect.any(Number) }]);
    expect(eco.income().toNumber()).toBeCloseTo(10 * RENT * 2, 12);
    ok(bulldoze(city, 4, 4));
    expect(eco.typeFactor(COTTAGE).toNumber()).toBe(1);
    expect(eco.income().toNumber()).toBeCloseTo(9 * RENT, 12);
  });

  it('a market stall gains customers from homes in reach, up to its cap, and doubles while it has Food', () => {
    const city = field();
    const eco = city.economy;
    ok(place(city, STALL, 20, 20, 0));
    const stall = city.world.occupant(20, 20);
    // Its reach is six tiles around its footprint: the squares from (14, 14) to (27, 27). A home counts on its
    // middle tile.
    ok(place(city, COTTAGE, 14, 14, 0));
    ok(place(city, COTTAGE, 26, 26, 0));
    ok(place(city, COTTAGE, 28, 20, 0));
    const t = eco.terms(def(STALL), 20, 20);
    expect([t.residents, t.customers]).toEqual([8, 0.1]);
    // No Food in the city: the stall earns its base.
    city.advance(100);
    expect(eco.supplied('food')).toBe(0);
    expect(eco.incomeOf(stall).toNumber()).toBeCloseTo(TAKINGS * 1.1, 12);
    // A field makes more than one stall sells: fully stocked from the next tick on.
    ok(place(city, FARM, 4, 28, 0));
    city.advance(100);
    expect(eco.supplied('food')).toBe(1);
    expect(eco.incomeOf(stall).toNumber()).toBeCloseTo(TAKINGS * 1.1 * 2, 12);
    // A tower of 150 is more customers than the cap allows.
    city.world.place(TOWER, 22, 14, 0);
    expect(eco.terms(def(STALL), 20, 20).customers).toBe(1);
    expect(eco.incomeOf(stall).toNumber()).toBeCloseTo(TAKINGS * 2 * 2, 12);
  });

  it('shares out Food that runs short, and a stall sells only what there is', () => {
    const city = field();
    const eco = city.economy;
    for (let i = 0; i < 5; i++) ok(place(city, STALL, 4 + i * 2, 4, 0));
    ok(place(city, FARM, 4, 10, 0));
    // One field makes 0.25 Food a second; five stalls want 0.5.
    city.advance(1000);
    expect(eco.supplied('food')).toBeCloseTo(0.5, 12);
    expect(eco.stockpile.get('food').toNumber()).toBe(0);
    expect(eco.income().toNumber()).toBeCloseTo(5 * TAKINGS * 1.5, 12);
  });

  it('keeps every sum as a full count would, whatever is built and taken away', () => {
    const city = field();
    const eco = city.economy;
    const rnd = mulberry32(5);
    const pick = (n: number): number => Math.floor(rnd() * n);
    for (let i = 0; i < 600; i++) {
      const x = 2 + pick(28);
      const y = 2 + pick(28);
      const r = rnd();
      if (r < 0.45) city.world.place(pick(BUILDINGS.length), x, y, 0);
      else if (r < 0.7) lay(city, ROAD, [[x, y]]);
      else bulldoze(city, x, y);
    }
    expect(city.world.entities.count).toBeGreaterThan(40);
    // One tick, so that how well the shops are stocked is current: a rebuild works it out at once.
    city.advance(100);
    const live = {
      count: Array.from(eco.count),
      sum: Array.from(eco.sumLocal),
      population: eco.population,
      income: eco.income().toNumber(),
    };
    eco.rebuild();
    expect(Array.from(eco.count)).toEqual(live.count);
    expect(eco.population).toBe(live.population);
    for (let d = 0; d < BUILDINGS.length; d++)
      expect(eco.sumLocal[d], BUILDINGS[d]?.id).toBeCloseTo(live.sum[d] as number, 9);
    expect(eco.income().toNumber()).toBeCloseTo(live.income, 9);
  });

  it('buys type upgrades once enough of the type stand, each doubling the type', () => {
    const city = field();
    const eco = city.economy;
    expect(eco.offered()).toEqual([]);
    ok(place(city, COTTAGE, 4, 4, 0));
    expect(eco.offered().map((u) => u.id)).toEqual(['home.cottage.1']);
    expect(eco.buyUpgrade('home.cottage.2')).toBe('nothing');
    eco.coins = D(149);
    expect(eco.buyUpgrade('home.cottage.1')).toBe('coins');
    eco.coins = D(150);
    expect(eco.buyUpgrade('home.cottage.1')).toBeNull();
    expect(eco.coins.toNumber()).toBe(0);
    expect(eco.income().toNumber()).toBeCloseTo(RENT * 2, 12);
    expect(eco.offered()).toEqual([]);
    expect(kinds(eco.events)).toContain('upgrade');
  });

  it('doubles everything with each City Rank', () => {
    const city = field();
    const eco = city.economy;
    ok(place(city, COTTAGE, 4, 4, 0));
    eco.setRank(3);
    expect(eco.mods.explain('output').find((l) => l.source === 'rank')?.value).toBe(4);
    // The citizens' happiness is the other part of the global multiplier, from Village on.
    const mood = eco.happiness().factor;
    const home = eco.homeMood(city.world.occupant(4, 4))?.factor as number;
    expect(eco.globalFactor().toNumber()).toBeCloseTo(4 * mood, 12);
    expect(eco.income().toNumber()).toBeCloseTo(RENT * 4 * mood * home, 12);
  });
});

describe('time', () => {
  it('an open game without input keeps full income for two hours, then earns the idle share', () => {
    const city = field();
    const eco = city.economy;
    ok(place(city, COTTAGE, 4, 4, 0));
    eco.attend(0);
    city.advance(2 * HOUR);
    let before = eco.coins;
    city.advance(1000);
    expect(eco.coins.minus(before).toNumber()).toBeCloseTo(RENT * ECONOMY.idle.rate, 9);
    eco.attend(city.world.now);
    before = eco.coins;
    city.advance(1000);
    expect(eco.coins.minus(before).toNumber()).toBeCloseTo(RENT, 9);
  });

  it('time away pays nothing for two hours, then the idle share, for at most seven days', () => {
    const city = field();
    const eco = city.economy;
    ok(place(city, COTTAGE, 4, 4, 0));
    expect(eco.away(2 * HOUR).coins.toNumber()).toBe(0);
    const hour = eco.away(3 * HOUR);
    expect(hour.countedMs).toBe(HOUR);
    expect(hour.coins.toNumber()).toBeCloseTo(3600 * 0.01 * RENT, 9);
    const month = eco.away(30 * 24 * HOUR);
    expect(month.countedMs).toBe(7 * 24 * HOUR);
    expect(month.coins.toNumber()).toBeCloseTo(7 * 24 * 3600 * 0.01 * RENT, 6);
  });

  it('Food made while away stocks the stalls as ticks would, and the rest is stored', () => {
    const city = field();
    const eco = city.economy;
    ok(place(city, STALL, 4, 4, 0));
    ok(place(city, FARM, 4, 10, 0));
    const r = eco.away(3 * HOUR);
    const seconds = 3600 * 0.01;
    expect(eco.supplied('food')).toBe(1);
    expect(r.food.toNumber()).toBeCloseTo((0.25 - 0.1) * seconds, 9);
    expect(r.coins.toNumber()).toBeCloseTo(TAKINGS * 2 * seconds, 9);
  });
});

describe('bubbles', () => {
  it('appear over buildings on screen while the player is here, pop for their value or burst for a quarter', () => {
    const city = field();
    const eco = city.economy;
    ok(place(city, COTTAGE, 4, 4, 0));
    const id = city.world.occupant(4, 4);
    eco.visible = [id];
    eco.attend(0);
    city.advance(ECONOMY.bubbles.every * 1000);
    expect(eco.bubbles.size).toBe(1);
    const b = [...eco.bubbles.values()][0];
    if (!b) throw new Error('no bubble');
    expect(b.entity).toBe(id);
    expect(b.value.toNumber()).toBeCloseTo(RENT * ECONOMY.bubbles.seconds, 12);
    // One bubble per building.
    city.advance(ECONOMY.bubbles.every * 1000);
    expect(eco.bubbles.size).toBe(1);
    const coins = eco.coins;
    expect(eco.pop(b.key)?.toNumber()).toBeCloseTo(RENT * ECONOMY.bubbles.seconds, 12);
    expect(eco.coins.minus(coins).toNumber()).toBeCloseTo(RENT * ECONOMY.bubbles.seconds, 9);
    expect(eco.pop(b.key)).toBeNull();
    // The next one is left alone and bursts by itself.
    city.advance(ECONOMY.bubbles.every * 1000);
    expect(eco.bubbles.size).toBe(1);
    eco.events.length = 0;
    eco.attend(city.world.now);
    city.advance(ECONOMY.bubbles.life * 1000);
    const burst = eco.events.find((e) => e.kind === 'burst');
    expect(burst && 'coins' in burst ? burst.coins.toNumber() : 0).toBeCloseTo(
      RENT * ECONOMY.bubbles.seconds * ECONOMY.bubbles.burst,
      12,
    );
  });

  it('never come while nobody is at the game, nor over buildings that earn nothing', () => {
    const city = field();
    const eco = city.economy;
    ok(place(city, COTTAGE, 4, 4, 0));
    eco.visible = [city.world.occupant(4, 4)];
    eco.attend(0);
    city.advance(4 * 60_000);
    eco.bubbles.clear();
    city.advance(60_000);
    expect(eco.bubbles.size).toBe(0);
    const tower = city.world.place(buildingIndex('power.wind-turbine'), 10, 10, 0);
    eco.visible = [tower];
    eco.attend(city.world.now);
    city.advance(60_000);
    expect(eco.bubbles.size).toBe(0);
  });

  it('go with their building', () => {
    const city = field();
    const eco = city.economy;
    ok(place(city, COTTAGE, 4, 4, 0));
    eco.visible = [city.world.occupant(4, 4)];
    eco.attend(0);
    city.advance(ECONOMY.bubbles.every * 1000);
    expect(eco.bubbles.size).toBe(1);
    ok(bulldoze(city, 4, 4));
    expect(eco.bubbles.size).toBe(0);
  });
});

describe('fields', () => {
  it('ripen in their last stage; a harvest by hand gives a cycle of Food on top and plants again', () => {
    const city = field();
    const eco = city.economy;
    ok(place(city, FARM, 4, 4, 0));
    const id = city.world.occupant(4, 4);
    expect(city.world.entities.planted[id]).toBe(0);
    expect(eco.stage(id)).toEqual({ stage: 0, ripe: false });
    expect(eco.harvest(id)).toBeNull();
    city.advance(45_000);
    expect(eco.stage(id)).toEqual({ stage: 3, ripe: true });
    const food = eco.stockpile.get('food');
    expect(eco.harvest(id)?.toNumber()).toBeCloseTo(0.25 * 60, 12);
    expect(eco.stockpile.get('food').minus(food).toNumber()).toBeCloseTo(15, 9);
    expect(city.world.entities.planted[id]).toBe(45_000);
    expect(eco.stage(id).ripe).toBe(false);
  });
});

describe('the stockpile of a city', () => {
  it('keeps all its Food as a Hamlet; from Village it has room for so much and sells the rest', () => {
    const city = field();
    const eco = city.economy;
    for (let i = 0; i < 4; i++) ok(place(city, FARM, 4 + i * 3, 4, 0));
    // Four fields make 1 Food a second. A Hamlet's stockpile has no limit.
    expect(eco.roomFor('food')).toBeNull();
    city.advance(600_000);
    expect(eco.stockpile.get('food').toNumber()).toBeCloseTo(600, 6);
    const coins = eco.coins;
    // A Village's stockpile has room for 500 Food: the 600 already made are 100 over, and the next tick sells them
    // for half their value of 1 coin, together with that tick's harvest. Every Village output is doubled.
    eco.setRank(2);
    expect(eco.roomFor('food')?.toNumber()).toBe(500);
    expect(eco.salePrice('food').toNumber()).toBe(0.5);
    city.advance(100);
    expect(eco.stockpile.get('food').toNumber()).toBe(500);
    const harvest = 2 * 0.1;
    expect(eco.coins.minus(coins).toNumber()).toBeCloseTo((100 + harvest) * 0.5, 9);
    // From then on the surplus sells as it is made, and the income says so: 2 Food a second for 1 coin (the
    // fields earn nothing else, and this city has no Town Hall).
    city.advance(1000);
    expect(eco.stockpile.flows[0]?.sold.toNumber()).toBeCloseTo(2, 9);
    expect(eco.income().toNumber()).toBeCloseTo(1, 9);
    // A better price and more room come from the one modifier system.
    eco.mods.set('test', [
      { stat: 'sale', op: 'mul', value: 2 },
      { stat: 'storage', op: 'add', value: 1 },
    ]);
    expect(eco.salePrice('food').toNumber()).toBe(1);
    expect(eco.roomFor('food')?.toNumber()).toBe(1000);
  });

  it('puts a harvest by hand into the stockpile, where the next tick sells what does not fit', () => {
    const city = field();
    const eco = city.economy;
    eco.setRank(2);
    ok(place(city, FARM, 4, 4, 0));
    const id = city.world.occupant(4, 4);
    eco.stockpile.set('food', D(495));
    city.advance(45_000);
    const before = eco.stockpile.get('food');
    expect(before.toNumber()).toBe(500);
    // A harvest of a cycle is 0.25 × 2 (Village) × 60 seconds = 30 Food.
    expect(eco.harvest(id)?.toNumber()).toBeCloseTo(30, 9);
    expect(eco.stockpile.get('food').toNumber()).toBeCloseTo(530, 9);
    const coins = eco.coins;
    city.advance(100);
    expect(eco.stockpile.get('food').toNumber()).toBe(500);
    // The tick's own harvest, 0.05, is over too.
    expect(eco.coins.minus(coins).toNumber()).toBeCloseTo((30 + 0.05) * 0.5, 9);
  });
});

describe('the scheduler', () => {
  it('fires timers on their tick, in order, also those further out than one turn of the wheel', () => {
    const s = new Scheduler();
    const fired: string[] = [];
    const log = (t: { kind: string }): void => void fired.push(`${t.kind}@${s.tick}`);
    s.at(5, 'a');
    s.in(3, 'b');
    s.at(5000, 'far');
    s.at(-2, 'past');
    expect(s.size).toBe(4);
    expect(s.all().map((t) => t.kind)).toEqual(['past', 'b', 'a', 'far']);
    s.advance(4, log);
    expect(fired).toEqual(['past@1', 'b@3']);
    s.advance(6000, log);
    expect(fired).toEqual(['past@1', 'b@3', 'a@5', 'far@5000']);
    expect(s.size).toBe(0);
  });
});

describe('point grids', () => {
  it('sum over windows that cross chunks, also at negative tiles, and come back to exactly zero', () => {
    const g = new PointGrid();
    g.add(-1, -1, 3);
    g.add(0, 0, 0.1);
    g.add(15, 16, 2);
    g.add(16, 16, 5);
    expect(g.sum(-1, -1, 16, 16)).toBeCloseTo(10.1, 12);
    expect(g.sum(0, 0, 15, 16)).toBeCloseTo(2.1, 12);
    expect(g.sum(16, 16, 16, 16)).toBe(5);
    expect(g.chunkCount).toBe(4);
    g.add(0, 0, -0.1);
    g.add(-1, -1, -3);
    expect(g.sum(-1, -1, 0, 0)).toBe(0);
  });
});

describe('modifiers', () => {
  it('multiply across sources and pool additions, and say where each comes from', () => {
    const m = new Modifiers();
    expect(m.factor('output').toNumber()).toBe(1);
    m.set('rank', [{ stat: 'output', op: 'mul', value: 4 }]);
    m.set('skill', [
      { stat: 'output', op: 'add', value: 0.1 },
      { stat: 'output', op: 'add', value: 0.15 },
    ]);
    expect(m.factor('output').toNumber()).toBeCloseTo(5, 12);
    const v = m.version;
    m.set('rank', [{ stat: 'output', op: 'mul', value: 4 }]);
    expect(m.version).toBe(v);
    expect(m.explain('output').map((l) => l.source)).toEqual(['rank', 'skill', 'skill']);
    m.set('rank', []);
    expect(m.has('rank')).toBe(false);
    expect(m.factor('output').toNumber()).toBeCloseTo(1.25, 12);
  });
});
