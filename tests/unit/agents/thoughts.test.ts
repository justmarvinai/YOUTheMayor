import { describe, expect, it } from 'vitest';
import { citizenName, type Thinker, thought, thoughtKey, wants } from '../../../src/agents/thoughts';
import { BUILDINGS, buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { hasText, type StringKey, t } from '../../../src/data/strings';
import { en } from '../../../src/data/strings/en';
import { City } from '../../../src/sim/city';

const COTTAGE = buildingIndex('home.cottage');
const LEMONADE = buildingIndex('shop.lemonade-stand');
const BAKERY = buildingIndex('shop.bakery');
const WORKSHOP = buildingIndex('industry.workshop');
const HALL = buildingIndex('civic.town-hall');
const FLOWERS = buildingIndex('decor.flower-bed');
const WELL = buildingIndex('civic.well');
const FOUNTAIN = buildingIndex('civic.fountain');
const ROAD = coverCode('road.asphalt');
const PATH = coverCode('path.gravel');

/** A test city with the square from (2, 2) to (31, 31) cleared, and a cottage at (10, 10) alone in it. */
function hamlet(): { city: City; home: number } {
  const city = new City({ seed: 4242, test: true });
  for (let y = 2; y < 32; y++) for (let x = 2; x < 32; x++) city.world.setNature(x, y, 0);
  const home = city.world.place(COTTAGE, 10, 10);
  expect(home).toBeGreaterThanOrEqual(0);
  return { city, home };
}

/** The same, with everything a home could want: a road at the door, flowers beside it, a stand down the road. */
function pleasant(): { city: City; home: number } {
  const h = hamlet();
  for (let x = 6; x <= 16; x++) expect(h.city.world.setCover(x, 12, ROAD)).toBe(true);
  expect(h.city.world.place(FLOWERS, 12, 10)).toBeGreaterThanOrEqual(0);
  expect(h.city.world.place(LEMONADE, 14, 11)).toBeGreaterThanOrEqual(0);
  return h;
}

const someone = (over: Partial<Thinker> = {}): Thinker => ({
  seed: 1,
  asked: 0,
  strolling: false,
  home: -1,
  target: -1,
  ...over,
});

/** How often each thought comes up over many askings, as shares. */
function shares(city: City, who: Partial<Thinker>, n = 1000): Map<StringKey, number> {
  const out = new Map<StringKey, number>();
  for (let asked = 0; asked < n; asked++) {
    const key = thoughtKey(city, someone({ ...who, asked, seed: 77 + asked * 13 }));
    out.set(key, (out.get(key) ?? 0) + 1 / n);
  }
  return out;
}

describe('a citizen', () => {
  it('has a first and a last name from the lists, the same for the same seed', () => {
    const first = new Set(t('citizen.names.first').split(' '));
    const last = new Set(t('citizen.names.last').split(' '));
    const names = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const seed = (i * 2654435761) % 4294967296;
      const [a, b, ...rest] = citizenName(seed).split(' ');
      expect(first.has(a as string)).toBe(true);
      expect(last.has(b as string)).toBe(true);
      expect(rest).toEqual([]);
      names.add(citizenName(seed));
    }
    expect(citizenName(123456789)).toBe(citizenName(123456789));
    expect(names.size).toBeGreaterThan(250);
  });

  it('wants what their home is short of: a way to the door, something pretty, a shop near', () => {
    const { city, home } = hamlet();
    expect(wants(city, someone({ home, strolling: true }))).toEqual([
      'thought.hint.way',
      'thought.hint.beauty',
      'thought.hint.shop',
    ]);
    // Flowers beside the cottage and a bakery down the lane: only the way is wanting.
    expect(city.world.place(FLOWERS, 12, 10)).toBeGreaterThanOrEqual(0);
    expect(city.world.place(BAKERY, 14, 10)).toBeGreaterThanOrEqual(0);
    expect(wants(city, someone({ home, strolling: true }))).toEqual(['thought.hint.way']);
    // Someone met on a road, from no home in particular, wants nothing.
    expect(wants(city, someone())).toEqual([]);
  });

  it('on a path, would like a road, which pays more rent; on a road, wants nothing', () => {
    const { city, home } = pleasant();
    for (let x = 6; x <= 16; x++) expect(city.world.setCover(x, 12, PATH)).toBe(true);
    expect(wants(city, someone({ home }))).toEqual(['thought.hint.road']);
    for (let x = 6; x <= 16; x++) expect(city.world.setCover(x, 12, ROAD)).toBe(true);
    expect(wants(city, someone({ home }))).toEqual([]);
  });

  it('from Village, wants Water and Leisure while nothing near the home brings them', () => {
    const { city, home } = pleasant();
    const needs = () => wants(city, someone({ home })).filter((k) => k.startsWith('thought.hint.need.'));
    expect(needs()).toEqual([]);
    city.economy.setRank(2);
    expect(needs()).toEqual(['thought.hint.need.water', 'thought.hint.need.leisure']);
    expect(city.world.place(WELL, 14, 8)).toBeGreaterThanOrEqual(0);
    expect(needs()).toEqual(['thought.hint.need.leisure']);
    expect(city.world.place(FOUNTAIN, 6, 8)).toBeGreaterThanOrEqual(0);
    expect(needs()).toEqual([]);
  });

  it('is hungry when the market stalls run short of Food', () => {
    const { city } = hamlet();
    expect(wants(city, someone())).toEqual([]);
    city.economy.stockpile.supplied[0] = 0.4;
    expect(wants(city, someone())).toEqual(['thought.hint.food']);
  });

  it('says a hint more often than not, else where they are going, else something about the day or the town', () => {
    const { city, home } = hamlet();
    const bakery = city.world.place(BAKERY, 14, 10);
    const s = shares(city, { home, strolling: true, target: bakery });
    const hints = (s.get('thought.hint.way') ?? 0) + (s.get('thought.hint.beauty') ?? 0);
    expect(hints).toBeGreaterThan(0.5);
    expect(hints).toBeLessThan(0.7);
    // Both of the hints come up, and no other.
    expect(s.get('thought.hint.way')).toBeGreaterThan(0.2);
    expect(s.get('thought.hint.beauty')).toBeGreaterThan(0.2);
    expect(s.has('thought.hint.shop')).toBe(false);
    expect(s.get('thought.to.shop.bakery')).toBeGreaterThan(0.15);
    expect(s.get('thought.town')).toBeGreaterThan(0.03);
    // Late morning.
    city.day = 0.1;
    expect(shares(city, { home, strolling: true }).get('thought.time.morning')).toBeGreaterThan(0.1);
    city.day = 0.85;
    expect(shares(city, {}).get('thought.time.night')).toBeGreaterThan(0.3);
  });

  it("tells where they are going: the building's own line, else its family's; home, or a visit", () => {
    const { city, home } = pleasant();
    const other = city.world.place(COTTAGE, 20, 10);
    const workshop = city.world.place(WORKSHOP, 20, 20);
    const hall = city.world.place(HALL, 4, 20);
    const lemonade = city.world.peekOccupant(14, 11);
    const errand = (target: number): StringKey | undefined => {
      const s = shares(city, { home, target }, 200);
      return [...s.keys()].find((k) => k.startsWith('thought.to.'));
    };
    expect(errand(home)).toBe('thought.to.home');
    expect(errand(other)).toBe('thought.to.visit');
    expect(errand(workshop)).toBe('thought.to.industry.workshop');
    expect(errand(lemonade)).toBe('thought.to.shop.lemonade-stand');
    expect(errand(hall)).toBe('thought.to.civic');
    // Gone: then they think of something else.
    city.world.remove(workshop);
    expect(errand(workshop)).toBeUndefined();
  });

  it('thinks a line of its thought, filled in, the same when asked the same', () => {
    const { city, home } = hamlet();
    const who = someone({ home, strolling: true, seed: 5, asked: 3 });
    const line = thought(city, who);
    expect(t(thoughtKey(city, who), { city: city.name }).split('|')).toContain(line);
    expect(thought(city, who)).toBe(line);
    expect(line).not.toMatch(/[{}|]/);
  });
});

describe('thoughts in the data', () => {
  it('every building people go into has a line, its own or its family’s', () => {
    for (const d of BUILDINGS)
      if (d.door && !d.home)
        expect(hasText(`thought.to.${d.id}`) || hasText(`thought.to.${d.family}`), d.id).toBe(true);
  });

  it('every line is short enough for the bubble, and fills in only the city', () => {
    const keys = Object.keys(en).filter((k) => k.startsWith('thought.'));
    expect(keys.length).toBeGreaterThan(20);
    for (const k of keys)
      for (const line of t(k as StringKey, { city: 'Maplebrook' }).split('|')) {
        expect(line.length, line).toBeGreaterThan(10);
        expect(line.length, line).toBeLessThanOrEqual(80);
        expect(line, line).not.toMatch(/[{}]/);
      }
  });
});
