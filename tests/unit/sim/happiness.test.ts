// Happiness and evolution (docs/ECONOMY.md section 4, docs/GDD.md section 6.6, milestone M6): a home is neutral
// until homes have needs; then every need it has met raises it, hunger and a brownout lower it, and its happiness
// scales its rent; the citizens' average scales everything the city earns and makes, from ×0.6 to ×2. A home with
// enough needs met evolves in place into the next tier for a fee, never evolves back, and gives back exactly what
// it cost when it is demolished.
import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { BUILDINGS, type BuildingDef, buildingIndex, EVOLVED_FROM, EVOLVES_TO } from '../../../src/data/buildings';
import { readCareer, writeCareer } from '../../../src/save/codec';
import {
  bulldoze,
  bulldozeArea,
  type Change,
  evolve,
  evolveProblem,
  History,
  isProblem,
  move,
  type Problem,
  place,
} from '../../../src/sim/actions';
import { currentCity, newCareer } from '../../../src/sim/career';
import { City, foundCity } from '../../../src/sim/city';
import { moodFactor } from '../../../src/sim/economy';

const COTTAGE = buildingIndex('home.cottage');
const TOWNHOUSE = buildingIndex('home.townhouse');
const APARTMENTS = buildingIndex('home.apartments');
const TOWER = buildingIndex('home.glass-tower');
const WELL = buildingIndex('civic.well');
const FOUNTAIN = buildingIndex('civic.fountain');
const FARM = buildingIndex('industry.farm-field');
const BAKERY = buildingIndex('shop.bakery');
const TURBINE = buildingIndex('power.wind-turbine');
const def = (index: number): BuildingDef => BUILDINGS[index] as BuildingDef;
const RENT = (index: number): number => (def(index).home?.citizens ?? 0) * (def(index).home?.rent ?? 0);

/** A test city at `rank` with plenty of everything: the square from (-2, -2) to (45, 45) is cleared to build on. */
function field(rank: number): City {
  const city = new City({ seed: 4242, test: true });
  for (let y = -2; y < 46; y++) for (let x = -2; x < 46; x++) city.world.setNature(x, y, 0);
  const eco = city.economy;
  eco.coins = D(1e9);
  eco.setRank(rank);
  for (const m of ['food', 'wood', 'planks', 'bricks', 'goods'] as const) eco.stockpile.set(m, D(1e4));
  return city;
}

function ok(r: Change | Problem): Change {
  if (isProblem(r)) throw new Error(`expected a change, got "${r}"`);
  return r;
}

/** The happiness of a home with `met` of its `open` needs met and no trouble. */
const happy = (met: number, open: number): number => 50 + (50 * met) / open;

describe('happiness', () => {
  it('turns into a factor: ×1 at neutral, ×2 at full, ×0.6 at none, evenly between', () => {
    expect(moodFactor(50)).toBe(1);
    expect(moodFactor(100)).toBe(2);
    expect(moodFactor(75)).toBe(1.5);
    expect(moodFactor(25)).toBeCloseTo(0.8, 12);
    expect(moodFactor(0)).toBeCloseTo(0.6, 12);
    // The skill tree will raise the cap.
    expect(moodFactor(100, 3)).toBe(3);
  });

  it('is neutral while homes have no needs, and changes nothing', () => {
    const city = field(1);
    const eco = city.economy;
    ok(place(city, COTTAGE, 10, 10, 0));
    ok(place(city, FARM, 20, 10, 0));
    city.advance(1000);
    expect(eco.happiness()).toEqual({ open: false, value: 50, factor: 1, needs: 0, hunger: 0, brownout: 0 });
    expect(eco.homeMood(city.world.occupant(10, 10))).toMatchObject({ value: 50, factor: 1, met: 0, open: 0 });
    expect(eco.homeMood(city.world.occupant(20, 10))).toBeNull();
    expect(eco.mods.has('happiness')).toBe(false);
    expect(eco.globalFactor().toNumber()).toBe(1);
  });

  it('rises with every need a home has met, and its rent with it', () => {
    const city = field(2);
    const eco = city.economy;
    ok(place(city, COTTAGE, 10, 10, 0));
    const home = city.world.occupant(10, 10);
    city.advance(1000);
    // Food from the stockpile; no Water, no Leisure.
    expect(eco.homeMood(home)).toMatchObject({ met: 1, open: 3, hunger: 0, brownout: 0 });
    expect(eco.homeMood(home)?.value).toBeCloseTo(happy(1, 3), 9);
    // A Well brings Water.
    ok(place(city, WELL, 13, 13, 0));
    expect(eco.homeMood(home)?.value).toBeCloseTo(happy(2, 3), 9);
    expect(eco.needsMet(home)).toBe(2);
    // A Fountain brings Leisure: all three met.
    ok(place(city, FOUNTAIN, 6, 13, 0));
    expect(eco.homeMood(home)).toMatchObject({ value: 100, factor: 2, met: 3, open: 3, needs: 50 });
    // Its rent doubles with its happiness, and with one home the city's happiness is the same: everything ×2 more.
    expect(eco.happiness()).toMatchObject({ open: true, value: 100, factor: 2 });
    expect(eco.globalFactor().toNumber()).toBe(2 * 2);
    expect(eco.incomeOf(home).toNumber()).toBeCloseTo(RENT(COTTAGE) * (eco.local[home] as number) * 2 * 2 * 2, 12);
    // Taking the Well away takes its Water.
    ok(bulldoze(city, 13, 13));
    expect(eco.homeMood(home)?.value).toBeCloseTo(happy(2, 3), 9);
  });

  it('is the average of the citizens, not of the homes', () => {
    const city = field(2);
    const eco = city.economy;
    // A Townhouse of 12 citizens with Water, a Cottage of 4 without.
    expect(city.world.place(TOWNHOUSE, 10, 10, 0)).toBeGreaterThanOrEqual(0);
    ok(place(city, COTTAGE, 30, 30, 0));
    ok(place(city, WELL, 13, 13, 0));
    city.advance(1000);
    const value = (12 * happy(2, 3) + 4 * happy(1, 3)) / 16;
    expect(eco.happiness().value).toBeCloseTo(value, 9);
    expect(eco.happiness().factor).toBeCloseTo(moodFactor(value), 12);
    expect(eco.happiness().needs).toBeCloseTo(value - 50, 9);
    expect(eco.globalFactor().toNumber()).toBeCloseTo(2 * moodFactor(value), 12);
  });

  it('falls with hunger and a brownout, and never takes the city below ×0.6', () => {
    const city = field(3);
    const eco = city.economy;
    eco.stockpile.set('food', D(0));
    eco.stockpile.set('goods', D(0));
    ok(place(city, COTTAGE, 10, 10, 0));
    ok(place(city, BAKERY, 20, 10, 0));
    ok(place(city, TURBINE, 30, 10, 0));
    // A turbine that supplies a fifth of what the bakery wants: a brownout of depth 1 − 0.2 ÷ 0.5.
    eco.mods.set('test', [{ stat: 'output.power.wind-turbine', op: 'mul', value: 0.02 }]);
    city.advance(1000);
    const p = eco.power();
    expect(p.share).toBeCloseTo(0.2, 12);
    const mood = eco.happiness();
    expect(mood.hunger).toBe(20);
    expect(mood.brownout).toBeCloseTo(10 * p.brownout, 12);
    expect(mood.brownout).toBeCloseTo(6, 12);
    // Of five needs only a fifth of Power is met: 50 + 50 × 0.2 ÷ 5 − 20 − 6.
    expect(mood.value).toBeCloseTo(50 + 2 - 20 - 6, 9);
    expect(mood.factor).toBeLessThan(1);
    expect(mood.factor).toBeGreaterThanOrEqual(0.6);
    expect(eco.homeMood(city.world.occupant(10, 10))).toMatchObject({ met: 0, open: 5, hunger: 20 });
    // Food again: the hunger is gone at the next tick.
    eco.stockpile.set('food', D(100));
    city.advance(200);
    expect(eco.happiness().hunger).toBe(0);
    expect(eco.happiness().value).toBeCloseTo(50 + (50 * 1.2) / 5 - 6, 9);
  });

  it('pays the rent of every home by its own happiness, worked out from the rows, as home by home', () => {
    const city = field(2);
    const eco = city.economy;
    for (let i = 0; i < 36; i++) ok(place(city, COTTAGE, (i % 6) * 6, Math.floor(i / 6) * 6, 0));
    ok(place(city, WELL, 8, 8, 0));
    ok(place(city, WELL, 28, 26, 0));
    ok(place(city, FOUNTAIN, 15, 15, 0));
    expect(city.world.place(TOWNHOUSE, 40, 40, 1)).toBeGreaterThanOrEqual(0);
    const byHomes = (): number => {
      const e = city.world.entities;
      let sum = 0;
      for (let id = 0; id < e.span; id++) if (e.alive(id)) sum += eco.incomeOf(id).toNumber();
      return sum;
    };
    city.advance(1000);
    // The homes have different sets of needs, so different happiness.
    const moods = new Set<number>();
    const e = city.world.entities;
    for (let id = 0; id < e.span; id++)
      if (e.alive(id) && def(e.def[id] as number).home) moods.add(eco.homeMood(id)?.value ?? 0);
    expect(moods.size).toBeGreaterThanOrEqual(3);
    expect(eco.income().toNumber()).toBeCloseTo(byHomes(), 9);
    // The same after the needs change: a Well goes, the Fountain moves.
    ok(bulldoze(city, 8, 8));
    ok(move(city, city.world.occupant(15, 15), 22, 8));
    expect(eco.income().toNumber()).toBeCloseTo(byHomes(), 9);
    // And after working everything out again from scratch, as loading does.
    const [value, income] = [eco.happiness().value, eco.income().toNumber()];
    eco.suspend();
    eco.rebuild();
    expect(eco.happiness().value).toBeCloseTo(value, 12);
    expect(eco.income().toNumber()).toBeCloseTo(income, 9);
  });

  it('opens with the needs: a rank up is felt at once', () => {
    const city = field(1);
    const eco = city.economy;
    ok(place(city, COTTAGE, 10, 10, 0));
    ok(place(city, WELL, 13, 13, 0));
    city.advance(1000);
    expect(eco.happiness().open).toBe(false);
    eco.setRank(2);
    expect(eco.happiness()).toMatchObject({ open: true });
    expect(eco.happiness().value).toBeCloseTo(happy(2, 3), 9);
  });
});

describe('evolving a home', () => {
  it('follows the tiers in the data: each evolves from the one before, from Village on', () => {
    expect([EVOLVES_TO[COTTAGE], EVOLVES_TO[TOWNHOUSE], EVOLVES_TO[APARTMENTS], EVOLVES_TO[TOWER]]).toEqual([
      TOWNHOUSE,
      APARTMENTS,
      TOWER,
      -1,
    ]);
    expect([EVOLVED_FROM[TOWNHOUSE], EVOLVED_FROM[APARTMENTS], EVOLVED_FROM[TOWER]]).toEqual([
      COTTAGE,
      TOWNHOUSE,
      APARTMENTS,
    ]);
    expect(EVOLVED_FROM[COTTAGE]).toBe(-1);
    for (const d of BUILDINGS)
      if (d.evolve) {
        const from = def(EVOLVED_FROM[buildingIndex(d.id)] as number);
        // In place: every tier has the footprint of the one it evolves from, holds more citizens and is not bought.
        expect([d.fw, d.fh], d.id).toEqual([from.fw, from.fh]);
        expect(d.home?.citizens, d.id).toBeGreaterThan(from.home?.citizens ?? 0);
        expect(d.cost, d.id).toBeUndefined();
        expect(d.rank, d.id).toBeGreaterThanOrEqual(from.rank);
      }
  });

  it('evolves a Cottage with two needs met into a Townhouse, in place, for its fee', () => {
    const city = field(2);
    const eco = city.economy;
    ok(place(city, COTTAGE, 10, 10, 3));
    const id = city.world.occupant(10, 10);
    city.advance(1000);
    expect(evolveProblem(city, id)).toBe('needs');
    ok(place(city, WELL, 13, 13, 0));
    expect(evolveProblem(city, id)).toBeNull();
    expect(eco.evolveFee(TOWNHOUSE).toNumber()).toBe(100);
    expect(eco.evolveBill(TOWNHOUSE).map(([m, a]) => [m, a.toNumber()])).toEqual([['wood', 10]]);
    const [coins, wood] = [eco.coins, eco.stockpile.get('wood').toNumber()];
    const r = ok(evolve(city, id));
    const now = city.world.occupant(10, 10);
    const e = city.world.entities;
    expect([e.def[now], e.x[now], e.y[now]]).toEqual([TOWNHOUSE, 10, 10]);
    expect(e.variant[now]).toBeLessThan(def(TOWNHOUSE).variants.length);
    expect(coins.minus(eco.coins).toNumber()).toBe(100);
    expect(eco.stockpile.get('wood').toNumber()).toBe(wood - 10);
    expect(eco.population).toBe(12);
    expect([eco.count[COTTAGE], eco.count[TOWNHOUSE]]).toEqual([0, 1]);
    // The record undo needs: the Cottage that was, the Townhouse that is, and what it cost.
    expect(r.removed).toEqual([{ def: COTTAGE, x: 10, y: 10, variant: 3, cond: 0 }]);
    expect(r.added.map((a) => [a.def, a.x, a.y])).toEqual([[TOWNHOUSE, 10, 10]]);
    expect([r.paid.toNumber(), r.stock.map(([m, a]) => [m, a.toNumber()])]).toEqual([100, [['wood', 10]]]);
    // The next one costs more, the way the next of a building does.
    expect(eco.evolveFee(TOWNHOUSE).toNumber()).toBeCloseTo(107, 9);
    // It keeps its needs, and its happiness with them.
    expect(eco.needsMet(now)).toBe(2);
  });

  it('needs the rank of the next tier, enough needs, coins and materials; and only homes evolve', () => {
    const city = field(1);
    const eco = city.economy;
    ok(place(city, COTTAGE, 10, 10, 0));
    ok(place(city, WELL, 13, 13, 0));
    const id = city.world.occupant(10, 10);
    city.advance(1000);
    expect(evolveProblem(city, id)).toBe('locked');
    eco.setRank(2);
    expect(evolveProblem(city, id)).toBeNull();
    eco.coins = D(99);
    expect(evolve(city, id)).toBe('coins');
    eco.coins = D(1e9);
    eco.stockpile.set('wood', D(9));
    expect(evolve(city, id)).toBe('materials');
    expect(city.world.entities.def[id]).toBe(COTTAGE);
    eco.stockpile.set('wood', D(10));
    ok(evolve(city, id));
    // A Townhouse becomes Apartments only at Borough; a Glass Tower is the top; a Well is no home.
    expect(evolveProblem(city, city.world.occupant(10, 10))).toBe('locked');
    expect(city.world.place(TOWER, 30, 30, 0)).toBeGreaterThanOrEqual(0);
    expect(evolveProblem(city, city.world.occupant(30, 30))).toBe('nothing');
    expect(evolveProblem(city, city.world.occupant(13, 13))).toBe('nothing');
    expect(evolveProblem(city, -1)).toBe('nothing');
  });

  it('never evolves back: a home keeps its tier when its needs go', () => {
    const city = field(2);
    ok(place(city, COTTAGE, 10, 10, 0));
    ok(place(city, WELL, 13, 13, 0));
    city.advance(1000);
    ok(evolve(city, city.world.occupant(10, 10)));
    ok(bulldoze(city, 13, 13));
    city.economy.stockpile.set('food', D(0));
    city.advance(5000);
    expect(city.world.entities.def[city.world.occupant(10, 10)]).toBe(TOWNHOUSE);
    expect(city.economy.population).toBe(12);
  });

  it('gives back the fee and its way there when demolished, so that building, evolving and demolishing is neutral', () => {
    const city = field(2);
    const eco = city.economy;
    const history = new History();
    ok(place(city, WELL, 13, 13, 0));
    const start = [eco.coins.toString(), eco.stockpile.get('wood').toString()];
    const now = (): string[] => [eco.coins.toString(), eco.stockpile.get('wood').toString()];
    history.push(ok(place(city, COTTAGE, 10, 10, 0)));
    history.push(ok(evolve(city, city.world.occupant(10, 10))));
    // What the last evolution cost, and what one more Cottage costs now.
    expect(eco.refund(TOWNHOUSE).toNumber()).toBe(100 + 15);
    expect(eco.materialRefund(TOWNHOUSE).map(([m, a]) => [m, a.toNumber()])).toEqual([['wood', 10]]);
    const demolished = ok(bulldoze(city, 10, 10));
    expect(now()).toEqual(start);
    expect(demolished.paid.toNumber()).toBe(-115);
    // Undo, three times over: the Townhouse comes back for what it gave, then the Cottage for the fee, then nothing.
    history.push(demolished);
    expect(history.undo(city)).toBeNull();
    expect(city.world.entities.def[city.world.occupant(10, 10)]).toBe(TOWNHOUSE);
    expect(history.undo(city)).toBeNull();
    expect(city.world.entities.def[city.world.occupant(10, 10)]).toBe(COTTAGE);
    expect(eco.population).toBe(4);
    expect(history.undo(city)).toBeNull();
    expect(city.world.occupant(10, 10)).toBe(-1);
    expect(now()).toEqual(start);
  });

  it('stays neutral when Cottages were built since: the refund counts what the way there costs now', () => {
    const city = field(2);
    const eco = city.economy;
    ok(place(city, WELL, 13, 13, 0));
    ok(place(city, COTTAGE, 10, 10, 0));
    ok(evolve(city, city.world.occupant(10, 10)));
    for (let i = 0; i < 4; i++) ok(place(city, COTTAGE, 30, i * 3, 0));
    const before = [eco.coins.toString(), eco.stockpile.get('wood').toString()];
    expect(eco.refund(TOWNHOUSE).toNumber()).toBeCloseTo(100 + 15 * 1.07 ** 4, 9);
    ok(bulldoze(city, 10, 10));
    ok(place(city, COTTAGE, 10, 10, 0));
    ok(evolve(city, city.world.occupant(10, 10)));
    expect([eco.coins.toString(), eco.stockpile.get('wood').toString()]).toEqual(before);
  });

  it('gives back every tier on the way up: Apartments return their fee, the Townhouse fee and a Cottage', () => {
    const city = field(4);
    const eco = city.economy;
    // Water, Leisure, Food, Power and Goods: all five open needs.
    ok(place(city, WELL, 13, 13, 0));
    ok(place(city, FOUNTAIN, 6, 13, 0));
    ok(place(city, TURBINE, 30, 30, 0));
    ok(place(city, COTTAGE, 10, 10, 0));
    city.advance(1000);
    expect(eco.needsMet(city.world.occupant(10, 10))).toBe(5);
    const stock = (): string[] => ['wood', 'planks'].map((m) => eco.stockpile.get(m as 'wood').toString());
    const [coins, start] = [eco.coins, stock()];
    ok(evolve(city, city.world.occupant(10, 10)));
    ok(evolve(city, city.world.occupant(10, 10)));
    expect(city.world.entities.def[city.world.occupant(10, 10)]).toBe(APARTMENTS);
    expect(eco.population).toBe(40);
    expect(eco.refund(APARTMENTS).toNumber()).toBe(2000 + 100 + 15);
    expect(eco.materialRefund(APARTMENTS).map(([m, a]) => [m, a.toNumber()])).toEqual([
      ['planks', 20],
      ['wood', 10],
    ]);
    const area = ok(bulldozeArea(city, 9, 9, 12, 12));
    expect(area.removed.map((r) => r.def)).toEqual([APARTMENTS]);
    // Both fees come back, and the price of the Cottage it began as.
    expect(eco.coins.minus(coins).toNumber()).toBe(15);
    expect(stock()).toEqual(start);
  });

  it('is kept by a save: the tier is the building', () => {
    const city = foundCity({ seed: 9, id: 'city-1', created: 1 });
    const eco = city.economy;
    eco.coins = D(1e9);
    eco.setRank(2);
    eco.stockpile.set('wood', D(100));
    eco.stockpile.set('food', D(100));
    ok(place(city, COTTAGE, 3, 3, 0));
    ok(place(city, WELL, 6, 6, 0));
    city.advance(1000);
    ok(evolve(city, city.world.occupant(3, 3)));
    const back = currentCity(readCareer(writeCareer(newCareer(city, { id: 'c', created: 0 }), 1)).career);
    expect(back.world.entities.def[back.world.occupant(3, 3)]).toBe(TOWNHOUSE);
    expect(back.economy.population).toBe(eco.population);
    expect(back.economy.evolveFee(TOWNHOUSE).toString()).toBe(eco.evolveFee(TOWNHOUSE).toString());
  });
});
