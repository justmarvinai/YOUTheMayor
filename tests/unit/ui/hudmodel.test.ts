import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { BUILDINGS, buildingIndex, FAMILIES } from '../../../src/data/buildings';
import { COVERS, coverCode } from '../../../src/data/covers';
import { RANKS } from '../../../src/data/ranks';
import { en } from '../../../src/data/strings/en';
import { UPGRADES } from '../../../src/data/upgrades';
import { type Change, isProblem, lay, type Problem, place } from '../../../src/sim/actions';
import { City } from '../../../src/sim/city';
import { cardModel, hudModel, rankBanner, TABS, toolKey } from '../../../src/ui/hud/model';

const COTTAGE = buildingIndex('home.cottage');
const STALL = buildingIndex('shop.market-stall');
const FARM = buildingIndex('industry.farm-field');
const HALL = buildingIndex('civic.town-hall');
const ROAD = coverCode('road.asphalt');
const SELECT = { kind: 'select' } as const;

/** A test city with a cleared square from (2, 2) to (31, 31) and the coins of a new city. */
function field(): City {
  const city = new City({ seed: 4242, test: true });
  for (let y = 2; y < 32; y++) for (let x = 2; x < 32; x++) city.world.setNature(x, y, 0);
  return city;
}

function ok(r: Change | Problem): Change {
  if (isProblem(r)) throw new Error(`expected a change, got "${r}"`);
  return r;
}

describe('the HUD model', () => {
  it('shows a new city what a Hamlet can build, what it costs, and the way to Village', () => {
    const city = field();
    const m = hudModel(city, SELECT, false);
    expect(m.title).toBe(`${city.name}, a Hamlet`);
    expect(m.coins).toBe('60');
    expect(m.tabs.map((g) => g.tab)).toEqual(['roads', 'home', 'shop', 'industry', 'civic', 'decor']);
    const slot = (tab: string, i = 0) => m.tabs.find((g) => g.tab === tab)?.slots[i];
    expect(slot('home')).toMatchObject({ name: 'Cottage', price: '15', count: 0, affordable: true, mini: 'house' });
    expect(slot('shop')).toMatchObject({ name: 'Lemonade Stand', price: '30', affordable: true, mini: 'lemonade' });
    expect(slot('shop', 1)).toMatchObject({ name: 'Market Stall', price: '90', affordable: false });
    expect(slot('roads')).toMatchObject({ name: 'Road', price: '4', perTile: true, affordable: true });
    expect(slot('roads', 1)).toMatchObject({ name: 'Dirt Track', price: '1', perTile: true, mini: 'dirt' });
    expect(m.tabs.find((g) => g.tab === 'roads')?.slots).toHaveLength(2);
    // The Hamlet's decorations: rustic and cheap, each under its sub-category, each saying what its Beauty does.
    const decor = m.tabs.find((g) => g.tab === 'decor')?.slots ?? [];
    const groups = decor.map((s) => s.group);
    expect([...new Set(groups)]).toEqual(['garden', 'park', 'farm']);
    expect(groups.filter((g) => g === 'garden')).toHaveLength(6);
    expect(decor[0]).toMatchObject({ name: 'Garden Tree', price: '20', mini: 'decor.tree' });
    expect(decor[0]?.about).toContain('Adds 2 Beauty for buildings within 3 tiles. Beauty raises what they earn.');
    // Nothing sells or grows yet, so no material is on show.
    expect(m.materials).toEqual([]);
    expect(m.goal).toMatchObject({
      name: 'Village',
      citizens: { have: '0', need: '50', done: false },
      needs: [{ text: 'Market Stall: 0 of 1', done: false }],
      opens:
        'Opens Bakery, General Store, Lumber Camp, Quarry, Sawmill, Fishing Hut, Fountain, Park, Playground, ' +
        "9 new decorations, Gravel Path, the stockpile, the City Ledger, land plots and the citizens' needs",
      // The plate shows the first three, what is new besides buildings first, and counts the rest; the whole list
      // is in its tip.
      opensShort: 'Opens the stockpile, the City Ledger, land plots and 12 more',
      progress: 0,
      ready: false,
    });
    // The medal and the ribbon: the rank's number and name, and the city's name.
    expect([m.rank, m.rankName, m.city]).toEqual([1, 'Hamlet', city.name]);
    expect(m.active).toBe('select');
    expect(m.canUndo).toBe(false);
  });

  it('marks the tool in hand, counts what stands and prices the next one', () => {
    const city = field();
    city.economy.coins = D(1000);
    ok(place(city, COTTAGE, 4, 4, 0));
    ok(place(city, COTTAGE, 6, 4, 0));
    const tool = { kind: 'build', def: COTTAGE } as const;
    const m = hudModel(city, tool, true);
    const cottage = m.tabs.find((g) => g.tab === 'home')?.slots[0];
    expect(cottage?.key).toBe(toolKey(tool));
    expect(m.active).toBe(cottage?.key);
    // 15 × 1.07² = 17.17: a price is rounded up, never down.
    expect(cottage).toMatchObject({ count: 2, price: '18' });
    expect(m.population).toBe('8');
    expect(m.canUndo).toBe(true);
  });

  it("explains a building's income: the card's factors multiply to what it earns", () => {
    const city = field();
    city.economy.coins = D(1e6);
    ok(
      lay(
        city,
        ROAD,
        Array.from({ length: 20 }, (_, i) => [4 + i, 8] as const),
      ),
    );
    for (let i = 0; i < 4; i++) ok(place(city, COTTAGE, 4 + i * 2, 6, 0));
    ok(place(city, STALL, 14, 6, 0));
    ok(place(city, FARM, 4, 9, 0));
    city.advance(1000);
    const e = city.world.entities;
    const ids = [...Array(e.count).keys()].filter((id) => e.alive(id));
    const stall = ids.find((id) => e.def[id] === STALL) as number;
    const card = cardModel(city, stall);
    expect(card?.name).toBe('Market Stall');
    expect(card?.lines.map((l) => l.label)).toEqual(['Base', 'Every Market Stall', 'This spot', 'Food', 'The city']);
    const product = card?.lines.reduce((p, l) => p * l.factor, 1) ?? 0;
    expect(product).toBeCloseTo(city.economy.incomeOf(stall).toNumber(), 9);
    expect(card?.headline).toBe(
      `Earns ${city.economy
        .incomeOf(stall)
        .toNumber()
        .toPrecision(3)
        .replace(/\.?0+$/, '')} a second`,
    );
    expect(card?.lines[2]?.note).toContain('road +25%');
    expect(card?.demolish).toBe('Demolish +90');

    for (const id of ids) {
      const c = cardModel(city, id);
      const def = BUILDINGS[e.def[id] as number];
      expect(c).not.toBeNull();
      // The Town Hall can never be demolished, so its card offers no such button.
      if (e.def[id] === HALL) expect(c?.demolish).toBeNull();
      if (def?.grow) expect(c?.field?.text).toMatch(/^Growing: stage 1 of 4\.$/);
      if (def?.home || def?.coins) {
        const p = c?.lines.reduce((acc, l) => acc * l.factor, 1) ?? 0;
        expect(p).toBeCloseTo(city.economy.incomeOf(id).toNumber(), 9);
      }
    }
    // Food is on show now: the field grows it and the stall sells it. A Hamlet's stockpile has no room yet.
    const food = hudModel(city, SELECT, false).materials;
    expect(food.map((x) => [x.id, x.icon, x.fill])).toEqual([['food', 'wheat', null]]);
    expect(food[0]?.tip).toMatch(/^Food\. Made [\d.]+ a second, used [\d.]+ a second\./);
  });

  it('offers the next rank once the city has what it needs, and moves on to the one after', () => {
    const city = field();
    city.economy.coins = D(1e6);
    for (let i = 0; i < 13; i++) ok(place(city, COTTAGE, 4 + (i % 10) * 2, 4 + Math.floor(i / 10) * 2, 0));
    let goal = hudModel(city, SELECT, false).goal;
    expect(goal?.citizens.done).toBe(true);
    expect(goal?.ready).toBe(false);
    expect(goal?.progress).toBeCloseTo(0.5, 9);
    ok(place(city, STALL, 4, 10, 0));
    goal = hudModel(city, SELECT, false).goal;
    expect(goal?.ready).toBe(true);
    expect(goal?.progress).toBe(1);
    expect(city.economy.claimRank()).toBe(true);
    const m = hudModel(city, SELECT, false);
    expect(m.title).toBe(`${city.name}, a Village`);
    expect(m.goal?.name).toBe('Town');
    expect(m.tabs.find((g) => g.tab === 'roads')?.slots.map((s) => s.name)).toEqual([
      'Road',
      'Dirt Track',
      'Gravel Path',
    ]);
  });

  it('offers upgrades cheapest first, says what each does, and counts those the city can pay for', () => {
    const city = field();
    let m = hudModel(city, SELECT, false);
    // Nothing is on offer before the city owns any of an upgraded type, so the button stays away.
    expect(m.upgrades).toEqual([]);
    expect(m.upgradesShown).toBe(false);
    city.economy.coins = D(1000);
    ok(place(city, FARM, 10, 4, 0));
    ok(place(city, COTTAGE, 4, 4, 0));
    city.economy.coins = D(200);
    m = hudModel(city, SELECT, false);
    expect(m.upgrades.map((u) => u.name)).toEqual(['Window Boxes', 'Scarecrows']);
    expect(m.upgrades[0]).toMatchObject({
      id: 'home.cottage.1',
      effect: 'Every Cottage earns ×2.',
      price: '150',
      affordable: true,
      mini: 'house',
    });
    expect(m.upgrades[1]).toMatchObject({ effect: 'Every Farm Field makes ×2 as much.', affordable: false });
    expect(m.upgradesShown).toBe(true);
    expect(m.upgradesReady).toBe(1);
    // Bought, it goes; the next tier waits until there are five cottages. The button stays.
    expect(city.economy.buyUpgrade('home.cottage.1')).toBeNull();
    m = hudModel(city, SELECT, false);
    expect(m.upgrades.map((u) => u.id)).toEqual(['industry.farm-field.1']);
    expect(m.upgradesReady).toBe(0);
    expect(m.upgradesShown).toBe(true);
  });

  it('holds back coins that are still flying to the counter', () => {
    const city = field();
    expect(hudModel(city, SELECT, false).coins).toBe('60');
    expect(hudModel(city, SELECT, false, D(12)).coins).toBe('48');
    expect(hudModel(city, SELECT, false, D(100)).coins).toBe('0');
  });

  it('celebrates a new rank with its name, what it multiplies and what it opens', () => {
    const city = field();
    const b = rankBanner(city, 2);
    expect(b.title).toBe(`${city.name} is now a Village!`);
    expect(b.boost).toBe('Everything the city earns and grows is now multiplied by 2.');
    expect(b.opens).toMatch(/^New: .*Gravel Path.*, land plots and the citizens' needs\.$/);
    // Borough names its new needs after its buildings; a rank that opens nothing new says nothing about it.
    expect(rankBanner(city, 4).opens).toBe(
      'New: Warehouse, Trading Post, Water Tower, Solar Farm and three new needs: Education, Health and Transit.',
    );
    expect(rankBanner(city, 5).opens).toBe('');
    // At Town the plate says first that Borough brings new needs, so the mayor can get ready for them.
    city.economy.setRank(3);
    expect(hudModel(city, SELECT, false).goal?.opensShort).toBe(
      'Opens three new needs, Warehouse, Trading Post and 2 more',
    );
  });

  it('finds every name it builds at run time in the string table', () => {
    const keys = new Set(Object.keys(en));
    const missing = [
      ...BUILDINGS.map((d) => `building.${d.id}`),
      ...COVERS.map((d) => `cover.${d.id}`),
      ...RANKS.map((r) => `rank.${r.id}`),
      ...RANKS.flatMap((r) => r.opens.map((k) => `unlock.${k}`)),
      ...TABS.map((tab) => `tab.${tab}`),
      ...UPGRADES.map((u) => `upgrade.${u.id}`),
    ].filter((k) => !keys.has(k));
    expect(missing).toEqual([]);
    expect(TABS).toEqual(['roads', ...FAMILIES]);
  });
});
