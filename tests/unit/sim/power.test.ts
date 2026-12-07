// Power (docs/GDD.md section 6.10, milestone M6): the city's power plants supply one number, and the buildings that
// use power make up to twice as much, as far as the supply covers what they want. A brownout comes only from a grid
// that is too small, never from having none; it never takes a building below what it made without power; and a city
// that was saved in one does not hear about it again when it is loaded.
import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { BUILDINGS, type BuildingDef, buildingIndex } from '../../../src/data/buildings';
import { ECONOMY } from '../../../src/data/economy';
import { MATERIALS } from '../../../src/data/materials';
import { readCareer, writeCareer } from '../../../src/save/codec';
import { bulldoze, type Change, isProblem, type Problem, place } from '../../../src/sim/actions';
import { currentCity, newCareer } from '../../../src/sim/career';
import { City, foundCity } from '../../../src/sim/city';
import type { EconomyEvent } from '../../../src/sim/economy';

const TURBINE = buildingIndex('power.wind-turbine');
const BAKERY = buildingIndex('shop.bakery');
const SAWMILL = buildingIndex('industry.sawmill');
const COTTAGE = buildingIndex('home.cottage');
const SUPPLY = (BUILDINGS[TURBINE] as BuildingDef).power?.supply as number;
const WOOD = MATERIALS.indexOf('wood');

/**
 * A test city at `rank`: all its land is open, the dry square from (2, 2) to (31, 31) is cleared to build on, and
 * the stockpile has the Wood that bakeries and sawmills cost.
 */
function field(rank: number): City {
  const city = new City({ seed: 4242, test: true });
  for (let y = 2; y < 32; y++) for (let x = 2; x < 32; x++) city.world.setNature(x, y, 0);
  city.economy.coins = D(1e9);
  city.economy.setRank(rank);
  city.economy.stockpile.set('wood', D(1e6));
  return city;
}

function ok(r: Change | Problem): Change {
  if (isProblem(r)) throw new Error(`expected a change, got "${r}"`);
  return r;
}

/** Puts up `n` bakeries in rows of nine from (3, 3), three tiles apart, from the `from`th place on. */
function bakeries(city: City, n: number, from = 0): void {
  for (let i = from; i < from + n; i++) ok(place(city, BAKERY, 3 + (i % 9) * 3, 3 + Math.floor(i / 9) * 3, 0));
}

/** Puts up `n` wind turbines in a row along y = 26. */
function turbines(city: City, n: number, from = 3): void {
  for (let i = 0; i < n; i++) ok(place(city, TURBINE, from + i * 3, 26, 0));
}

const brownouts = (city: City): EconomyEvent[] => city.economy.events.filter((e) => e.kind === 'brownout');

describe('power', () => {
  it('adds up what the plants supply and what the buildings that use power want', () => {
    const city = field(3);
    const eco = city.economy;
    expect(eco.power()).toEqual({ supply: 0, demand: 0, share: 0, brownout: 0 });
    // A bakery wants power; without a plant nothing is covered, and that is no brownout: there is no grid at all.
    bakeries(city, 1);
    expect(eco.power()).toEqual({ supply: 0, demand: 1, share: 0, brownout: 0 });
    turbines(city, 1);
    expect(eco.power()).toEqual({ supply: SUPPLY, demand: 1, share: 1, brownout: 0 });
    ok(place(city, SAWMILL, 20, 20, 0));
    expect(eco.power().demand).toBe(3);
    // What makes a turbine's type make more makes it supply more: every bonus is a stat.
    eco.mods.set('test', [{ stat: 'output.power.wind-turbine', op: 'mul', value: 2 }]);
    expect(eco.power().supply).toBe(2 * SUPPLY);
  });

  it('doubles what a building that uses power makes while the supply covers it, and leaves the rest alone', () => {
    const city = field(3);
    const eco = city.economy;
    bakeries(city, 1);
    ok(place(city, COTTAGE, 20, 3, 0));
    const bakery = city.world.occupant(3, 3);
    const cottage = city.world.occupant(20, 3);
    // Power is a need of the citizens too, so their happiness changes with it: leave it out of the comparison.
    const plain = (id: number, home = 1): number => eco.incomeOf(id).toNumber() / eco.globalFactor().toNumber() / home;
    const homeMood = (): number => eco.homeMood(cottage)?.factor as number;
    const before = [plain(bakery), plain(cottage, homeMood())];
    expect([eco.powerFactor(BAKERY), eco.powerFactor(COTTAGE)]).toEqual([1, 1]);
    turbines(city, 1);
    expect([eco.powerFactor(BAKERY), eco.powerFactor(COTTAGE)]).toEqual([2, 1]);
    expect(plain(bakery)).toBeCloseTo(2 * (before[0] as number), 9);
    expect(plain(cottage, homeMood())).toBeCloseTo(before[1] as number, 12);
  });

  it('runs a works twice as fast: it takes twice as much and makes twice as much', () => {
    const city = field(3);
    const eco = city.economy;
    ok(place(city, SAWMILL, 6, 10, 0));
    const saw = city.world.occupant(6, 10);
    city.advance(1000);
    const made = eco.outputOf(saw).toNumber();
    const used = (eco.stockpile.flows[WOOD] as (typeof eco.stockpile.flows)[number]).used.toNumber();
    turbines(city, 1);
    city.advance(1000);
    expect(eco.outputOf(saw).toNumber()).toBeCloseTo(2 * made, 9);
    expect((eco.stockpile.flows[WOOD] as (typeof eco.stockpile.flows)[number]).used.toNumber()).toBeCloseTo(
      2 * used,
      9,
    );
  });

  it('covers a share of the demand; below half of it is a brownout, which never costs what power gave', () => {
    const city = field(3);
    const eco = city.economy;
    turbines(city, 1);
    bakeries(city, 15);
    // 10 of 15: two thirds covered, and the bakeries make two thirds more.
    expect(eco.power().share).toBeCloseTo(2 / 3, 9);
    expect(eco.power().brownout).toBe(0);
    expect(eco.powerFactor(BAKERY)).toBeCloseTo(5 / 3, 9);
    // 10 of 25: less than half, a brownout of a fifth of its full depth. They still make more than with no power.
    bakeries(city, 10, 15);
    expect(eco.power().share).toBeCloseTo(0.4, 9);
    expect(eco.power().brownout).toBeCloseTo(1 - 0.4 / ECONOMY.power.brownout, 9);
    expect(eco.powerFactor(BAKERY)).toBeCloseTo(1.4, 9);
    // Without the plant there is no grid, so no brownout either: everything is as it was before power came.
    ok(bulldoze(city, 3, 26));
    expect(eco.power()).toEqual({ supply: 0, demand: 25, share: 0, brownout: 0 });
    expect(eco.powerFactor(BAKERY)).toBe(1);
  });

  it('says when a brownout starts and when it is over, once each', () => {
    const city = field(3);
    turbines(city, 1);
    bakeries(city, 25);
    city.advance(1000);
    expect(brownouts(city)).toEqual([{ kind: 'brownout', on: true }]);
    city.advance(1000);
    expect(brownouts(city)).toHaveLength(1);
    turbines(city, 2, 6);
    city.advance(1000);
    expect(brownouts(city)).toEqual([
      { kind: 'brownout', on: true },
      { kind: 'brownout', on: false },
    ]);
  });

  it('does not tell a city loaded in a brownout about it again', () => {
    const city = foundCity({ seed: 77, id: 'city-1', created: 1000 });
    city.economy.setRank(3);
    // Put up the way a test scene does, wherever the ground is dry: a turbine and 25 bakeries.
    const put = [TURBINE, ...Array<number>(25).fill(BAKERY)];
    for (let y = 0; put.length && y < 300; y += 3)
      for (let x = 0; put.length && x < 300; x += 3) if (city.world.place(put[0] as number, x, y, 0) >= 0) put.shift();
    expect(put).toEqual([]);
    expect(city.economy.power().brownout).toBeGreaterThan(0);
    const back = currentCity(readCareer(writeCareer(newCareer(city, { id: 'career-1', created: 900 }), 0)).career);
    expect(back.economy.power().brownout).toBeCloseTo(city.economy.power().brownout, 9);
    back.advance(1000);
    expect(brownouts(back)).toEqual([]);
  });
});
