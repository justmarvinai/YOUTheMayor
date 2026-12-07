// Needs (docs/GDD.md section 6.6, milestone M6): a building that serves a cover need brings it to the homes with a
// tile within its radius, and the city keeps how many citizens have each need without counting homes one by one.
// Citizens eat what their supply needs ask of the stockpile from the rank those needs open at; going short of Food
// is news when it starts and when it ends, never on loading, and nobody eats while nobody is at the game.
import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { mulberry32 } from '../../../src/core/rng';
import { BUILDINGS, type BuildingDef, buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { COVER_NEEDS, coverBit, meets, NEEDS, type NeedDef, needDef } from '../../../src/data/needs';
import { RANKS } from '../../../src/data/ranks';
import { hasText } from '../../../src/data/strings';
import { readCareer, writeCareer } from '../../../src/save/codec';
import { bulldoze, type Change, History, isProblem, lay, move, type Problem, place } from '../../../src/sim/actions';
import { CoverGrid } from '../../../src/sim/auras';
import { currentCity, newCareer } from '../../../src/sim/career';
import { City, foundCity } from '../../../src/sim/city';
import type { Economy, EconomyEvent } from '../../../src/sim/economy';

const COTTAGE = buildingIndex('home.cottage');
const WELL = buildingIndex('civic.well');
const FOUNTAIN = buildingIndex('civic.fountain');
const FARM = buildingIndex('industry.farm-field');
const STALL = buildingIndex('shop.market-stall');
const SCHOOL = buildingIndex('civic.school');
const CLINIC = buildingIndex('civic.clinic');
const BUS_STOP = buildingIndex('civic.bus-stop');
const ROAD = coverCode('road.asphalt');
const WATER = coverBit('water');
const LEISURE = coverBit('leisure');
const FOOD = needDef('food') as NeedDef;
const GOODS = needDef('goods') as NeedDef;
const POWER = needDef('power') as NeedDef;
const def = (index: number): BuildingDef => BUILDINGS[index] as BuildingDef;
const CITIZENS = def(COTTAGE).home?.citizens as number;
const EATS = FOOD.eats?.perCitizen as number;

/** A test city at `rank`: all its land is open, and the square from (-2, -2) to (35, 35) is cleared to build on. */
function field(rank: number): City {
  const city = new City({ seed: 4242, test: true });
  for (let y = -2; y < 36; y++) for (let x = -2; x < 36; x++) city.world.setNature(x, y, 0);
  city.economy.coins = D(1e9);
  city.economy.setRank(rank);
  return city;
}

function ok(r: Change | Problem): Change {
  if (isProblem(r)) throw new Error(`expected a change, got "${r}"`);
  return r;
}

/** Whether the home on a tile has a cover need. */
const has = (city: City, x: number, y: number, bit: number): boolean =>
  (city.economy.coverOf(city.world.occupant(x, y)) & (1 << bit)) !== 0;

const covered = (eco: Economy, bit: number): [number, number] => [
  eco.coveredHomes[bit] as number,
  eco.coveredCitizens[bit] as number,
];

const shorts = (city: City): EconomyEvent[] => city.economy.events.filter((e) => e.kind === 'short');

describe('the needs as data', () => {
  it('names every need, opens each with a building that meets it, and serves only cover needs', () => {
    for (const need of NEEDS) {
      expect(hasText(`need.${need.id}`), need.id).toBe(true);
      expect(need.rank, need.id).toBeGreaterThanOrEqual(2);
      expect(need.rank, need.id).toBeLessThanOrEqual(RANKS.length);
      // Something the city can build by the need's rank meets it.
      expect(
        BUILDINGS.some((d) => d.cost && d.rank <= need.rank && meets(need, d)),
        need.id,
      ).toBe(true);
      if (need.kind === 'cover') expect(need.eats, need.id).toBeUndefined();
      else if (need.eats) expect(need.eats.perCitizen).toBeGreaterThan(0);
    }
    // A home keeps its cover needs as the bits of one 32-bit number.
    expect(COVER_NEEDS.length).toBeLessThanOrEqual(32);
    for (const d of BUILDINGS)
      for (const id of d.serves?.needs ?? []) expect(needDef(id)?.kind, `${d.id} serves ${id}`).toBe('cover');
    expect(def(WELL).serves).toEqual({ needs: ['water'], radius: 4 });
    expect(def(FOUNTAIN).serves).toEqual({ needs: ['leisure'], radius: 6 });
  });
});

describe('cover grids', () => {
  it('count the sources over a stamp, across chunks and at negative tiles, and come back to zero', () => {
    const g = new CoverGrid();
    g.stamp(-20, -3, 17, 40, 1);
    g.stamp(0, 0, 3, 3, 1);
    expect([g.at(-20, -3), g.at(17, 40), g.at(2, 2), g.at(-21, 0), g.at(18, 0)]).toEqual([1, 1, 2, 0, 0]);
    expect(g.any(18, 41, 30, 50)).toBe(false);
    expect(g.any(17, 40, 30, 50)).toBe(true);
    g.stamp(-20, -3, 17, 40, -1);
    expect(g.any(-20, -3, -1, 40)).toBe(false);
    expect(g.any(3, 3, 9, 9)).toBe(true);
    g.stamp(0, 0, 3, 3, -1);
    expect(g.any(-100, -100, 100, 100)).toBe(false);
  });
});

describe('cover needs', () => {
  it('a Well brings Water to the homes with a tile within four tiles of it, and takes it away again', () => {
    const city = field(2);
    const eco = city.economy;
    // Cottages around the spot where the Well will stand, at (16, 16): the Well reaches x and y from 12 to 20.
    const homes = [
      [10, 10], // its lower right tile (11, 11) is five tiles away: no Water
      [11, 15], // (12, 15) and (12, 16) are four tiles to the left: Water
      [19, 19], // its top left tile is three tiles away: Water
      [21, 16], // five tiles to the right: no Water
    ] as const;
    for (const [x, y] of homes) ok(place(city, COTTAGE, x, y, 0));
    expect(covered(eco, WATER)).toEqual([0, 0]);
    expect(homes.map(([x, y]) => has(city, x, y, WATER))).toEqual([false, false, false, false]);
    const well = ok(place(city, WELL, 16, 16, 0));
    expect(homes.map(([x, y]) => has(city, x, y, WATER))).toEqual([false, true, true, false]);
    expect(covered(eco, WATER)).toEqual([2, 2 * CITIZENS]);
    expect(covered(eco, LEISURE)).toEqual([0, 0]);
    // A home built where the Well reaches has Water from the start.
    ok(place(city, COTTAGE, 14, 18, 0));
    expect(has(city, 14, 18, WATER)).toBe(true);
    expect(covered(eco, WATER)).toEqual([3, 3 * CITIZENS]);
    // Undoing the Well takes it away from all of them.
    const history = new History();
    history.push(well);
    expect(history.undo(city)).toBeNull();
    expect(covered(eco, WATER)).toEqual([0, 0]);
    expect(has(city, 14, 18, WATER)).toBe(false);
  });

  it('keeps a need while any building that serves it still reaches the home', () => {
    const city = field(2);
    const eco = city.economy;
    ok(place(city, COTTAGE, 10, 10, 0));
    ok(place(city, WELL, 7, 10, 0));
    ok(place(city, WELL, 15, 10, 0));
    ok(place(city, FOUNTAIN, 10, 17, 0));
    expect([has(city, 10, 10, WATER), has(city, 10, 10, LEISURE)]).toEqual([true, true]);
    ok(bulldoze(city, 7, 10));
    expect(has(city, 10, 10, WATER)).toBe(true);
    ok(bulldoze(city, 15, 10));
    expect(has(city, 10, 10, WATER)).toBe(false);
    expect(covered(eco, WATER)).toEqual([0, 0]);
    expect(covered(eco, LEISURE)).toEqual([1, CITIZENS]);
    // Moving the home out of the Fountain's reach (x 4 to 17, y 11 to 24) takes its Leisure with it.
    const home = city.world.occupant(10, 10);
    ok(move(city, home, 24, 3));
    expect(covered(eco, LEISURE)).toEqual([0, 0]);
    ok(move(city, city.world.occupant(24, 3), 12, 10));
    expect(covered(eco, LEISURE)).toEqual([1, CITIZENS]);
  });

  it('counts the same after any mix of building, moving and demolishing as a count from scratch', () => {
    const city = field(4);
    const eco = city.economy;
    const rnd = mulberry32(17);
    const pick = (n: number): number => Math.floor(rnd() * n);
    const kinds = [COTTAGE, COTTAGE, COTTAGE, COTTAGE, WELL, FOUNTAIN, SCHOOL, CLINIC, BUS_STOP, FARM, STALL];
    for (let i = 0; i < 700; i++) {
      const x = 2 + pick(30);
      const y = 2 + pick(30);
      const r = rnd();
      if (r < 0.5) city.world.place(kinds[pick(kinds.length)] as number, x, y, 0);
      else if (r < 0.6) lay(city, ROAD, [[x, y]]);
      else if (r < 0.75) {
        const id = city.world.occupant(x, y);
        if (id >= 0) move(city, id, 2 + pick(30), 2 + pick(30));
      } else bulldoze(city, x, y);
    }
    const homes: number[] = [];
    const e = city.world.entities;
    for (let id = 0; id < e.span; id++) if (e.alive(id) && def(e.def[id] as number).home) homes.push(id);
    expect(homes.length).toBeGreaterThan(20);
    const live = {
      homes: Array.from(eco.coveredHomes),
      citizens: Array.from(eco.coveredCitizens),
      bits: homes.map((id) => eco.coverOf(id)),
    };
    expect(live.homes.every((n) => n > 0)).toBe(true);
    eco.rebuild();
    expect(Array.from(eco.coveredHomes)).toEqual(live.homes);
    expect(Array.from(eco.coveredCitizens)).toEqual(live.citizens);
    expect(homes.map((id) => eco.coverOf(id))).toEqual(live.bits);
  });
});

describe('supply needs', () => {
  it('citizens eat Food from Village on, beside the stalls, as much a citizen at any rank', () => {
    const city = field(1);
    const eco = city.economy;
    for (let i = 0; i < 5; i++) ok(place(city, COTTAGE, 4 + i * 3, 4, 0));
    ok(place(city, FARM, 4, 10, 0));
    // A Hamlet's citizens want nothing yet: the Food piles up.
    expect(eco.eaten(FOOD).toNumber()).toBe(0);
    expect(eco.touches('food')).toBe(true);
    city.advance(10_000);
    expect(eco.stockpile.get('food').toNumber()).toBeCloseTo(0.25 * 10, 9);
    // At Village they eat 20 citizens × 0.005 = 0.1 Food a second; the field makes 0.5 now, twice as much, and more
    // again as happy as its citizens are.
    eco.setRank(2);
    expect(eco.eaten(FOOD).toNumber()).toBeCloseTo(5 * CITIZENS * EATS, 12);
    expect(eco.demand('food').toNumber()).toBeCloseTo(5 * CITIZENS * EATS, 12);
    city.advance(10_000);
    const flow = eco.stockpile.flows[0];
    expect(flow?.made.toNumber()).toBeCloseTo(0.5 * eco.happiness().factor, 9);
    expect(flow?.used.toNumber()).toBeCloseTo(5 * CITIZENS * EATS, 9);
    expect(eco.supplyShare(FOOD)).toBe(1);
    // What a citizen eats does not grow with the rank's multiplier.
    eco.setRank(4);
    expect(eco.eaten(FOOD).toNumber()).toBeCloseTo(5 * CITIZENS * EATS, 12);
    // Goods open at Town; Power is met as far as the grid covers its demand, and not at all without a plant.
    expect(eco.eaten(GOODS).toNumber()).toBeCloseTo(5 * CITIZENS * (GOODS.eats?.perCitizen as number), 12);
    expect(eco.supplyShare(POWER)).toBe(0);
    ok(place(city, buildingIndex('power.wind-turbine'), 20, 20, 0));
    expect(eco.supplyShare(POWER)).toBe(1);
  });

  it('shares out Food that runs short with the stalls, and says once when the citizens go hungry and once when not', () => {
    const city = field(2);
    const eco = city.economy;
    // 50 cottages, 200 citizens: 1 Food a second. Two stalls want 0.2. One field makes 0.5.
    for (let i = 0; i < 50; i++) ok(place(city, COTTAGE, 2 + (i % 10) * 3, 2 + Math.floor(i / 10) * 3, 0));
    ok(place(city, STALL, 2, 17, 0));
    ok(place(city, STALL, 5, 17, 0));
    ok(place(city, FARM, 2, 21, 0));
    city.advance(1000);
    // What the field makes, a little under 0.5 now that the citizens are hungry, of the 1.2 wanted: every eater gets
    // the same share.
    const made = eco.stockpile.flows[0]?.made.toNumber() as number;
    expect(made).toBeLessThan(0.5);
    expect(eco.supplyShare(FOOD)).toBeCloseTo(made / 1.2, 9);
    expect(eco.supplied('food')).toBeCloseTo(made / 1.2, 9);
    expect(shorts(city)).toEqual([{ kind: 'short', need: 'food', on: true }]);
    city.advance(1000);
    expect(shorts(city)).toHaveLength(1);
    // Two more fields, 1.5 a second: enough for all, and the news says so once.
    ok(place(city, FARM, 6, 21, 0));
    ok(place(city, FARM, 10, 21, 0));
    city.advance(1000);
    expect(eco.supplyShare(FOOD)).toBe(1);
    expect(shorts(city)).toEqual([
      { kind: 'short', need: 'food', on: true },
      { kind: 'short', need: 'food', on: false },
    ]);
    // Going short of Goods is not trouble: no news.
    eco.setRank(3);
    city.advance(1000);
    expect(eco.supplyShare(GOODS)).toBe(0);
    expect(shorts(city)).toHaveLength(2);
  });

  it('feeds nobody while nobody is at the game, so a stock never runs out behind the player', () => {
    const city = field(2);
    const eco = city.economy;
    // Two cottages, 8 citizens: 0.04 Food a second, 288 in two hours. The stockpile has room for 500.
    for (let i = 0; i < 2; i++) ok(place(city, COTTAGE, 2 + i * 3, 2, 0));
    eco.stockpile.set('food', D(400));
    // Away for 3 hours: one hour counts, at the idle share. Nothing is made and nothing is eaten.
    eco.away(3 * 3_600_000);
    expect(eco.stockpile.get('food').toNumber()).toBe(400);
    // An open game without input keeps going for two hours; from then on it is as if nobody were there.
    eco.attend(0);
    city.advance(2 * 3_600_000);
    const left = eco.stockpile.get('food').toNumber();
    expect(left).toBeCloseTo(400 - 2 * 3600 * 2 * CITIZENS * EATS, 6);
    expect(left).toBeGreaterThan(0);
    city.advance(3_600_000);
    expect(eco.stockpile.get('food').toNumber()).toBeCloseTo(left, 9);
    expect(shorts(city)).toEqual([]);
  });

  it('does not tell a city loaded while short of Food about it again', () => {
    const city = foundCity({ seed: 77, id: 'city-1', created: 1000 });
    city.economy.setRank(2);
    const put = Array<number>(30).fill(COTTAGE);
    for (let y = 0; put.length && y < 300; y += 3)
      for (let x = 0; put.length && x < 300; x += 3) if (city.world.place(put[0] as number, x, y, 0) >= 0) put.shift();
    expect(put).toEqual([]);
    city.economy.stockpile.set('food', D(0));
    city.advance(1000);
    expect(shorts(city)).toEqual([{ kind: 'short', need: 'food', on: true }]);
    const back = currentCity(readCareer(writeCareer(newCareer(city, { id: 'career-1', created: 900 }), 0)).career);
    expect(back.economy.supplyShare(FOOD)).toBe(0);
    back.advance(1000);
    expect(shorts(back)).toEqual([]);
  });
});
