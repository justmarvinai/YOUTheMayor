// Happiness and evolution in the interface (docs/UI_UX.md section 3): nothing of either before Village; then the
// citizens' happiness on a plate in the top bar with a face, a home's own happiness on its card as a factor of its
// rent, and its next tier with what it takes and an Evolve button that the tools carry out (undoable).
import { describe, expect, it } from 'vitest';
import type { Art } from '../../../src/art/registry';
import { D } from '../../../src/core/decimal';
import { buildingIndex } from '../../../src/data/buildings';
import { type Change, evolve, isProblem, type Problem, place } from '../../../src/sim/actions';
import { City } from '../../../src/sim/city';
import { cardModel, faceOf, hudModel } from '../../../src/ui/hud/model';
import { type Tone, Tools } from '../../../src/ui/tools';

const COTTAGE = buildingIndex('home.cottage');
const TOWNHOUSE = buildingIndex('home.townhouse');
const TOWER = buildingIndex('home.glass-tower');
const WELL = buildingIndex('civic.well');
const SELECT = { kind: 'select' } as const;

/** A test city at `rank` with plenty of coins: the square from (2, 2) to (31, 31) is cleared to build on. */
function field(rank: number): City {
  const city = new City({ seed: 4242, test: true });
  for (let y = 2; y < 32; y++) for (let x = 2; x < 32; x++) city.world.setNature(x, y, 0);
  city.economy.coins = D(1e9);
  city.economy.setRank(rank);
  return city;
}

function ok(r: Change | Problem): Change {
  if (isProblem(r)) throw new Error(`expected a change, got "${r}"`);
  return r;
}

/** Tools with a host that keeps what the status line was told. The tools never draw here, so they need no art. */
function toolsFor(city: City): { tools: Tools; said: [string, Tone][] } {
  const said: [string, Tone][] = [];
  const tools = new Tools({
    city: () => city,
    // Only drawing the overlay reads the art, and these tests never draw.
    art: {} as Art,
    say: (text, tone) => said.push([text, tone]),
    changed: () => {},
  });
  return { tools, said };
}

describe('happiness and evolution in the interface', () => {
  it('shows nothing of either at Hamlet', () => {
    const city = field(1);
    ok(place(city, COTTAGE, 10, 10, 0));
    const id = city.world.occupant(10, 10);
    city.advance(1000);
    expect(hudModel(city, SELECT, false).mood).toBeNull();
    const card = cardModel(city, id);
    expect(card?.lines.map((l) => l.label)).toEqual(['Base', 'Every Cottage', 'This spot', 'The city']);
    expect(card?.lines.at(-1)?.note).toBe('Hamlet');
    expect(card?.evolve).toBeNull();
  });

  it('puts the citizens’ happiness on a plate with a face, and says where it comes from', () => {
    const city = field(2);
    ok(place(city, COTTAGE, 10, 10, 0));
    // No Food: the citizens go hungry, and none of their needs is met.
    city.advance(1000);
    expect(hudModel(city, SELECT, false).mood).toEqual({
      value: '30',
      face: 'unhappy',
      tip:
        'Happiness: 30 of 100. Everything the city earns and makes ×0.84. From 50: needs met +0, hunger −20. ' +
        "Homes are happier with more of their needs met: a home's card shows which.",
    });
    // With Food in store, one of their three needs is met in full.
    city.economy.stockpile.set('food', D(100));
    city.advance(1000);
    const mood = hudModel(city, SELECT, false).mood;
    expect(mood).toMatchObject({ value: '67', face: 'content' });
    expect(mood?.tip).toContain('×1.33');
    expect(mood?.tip).toContain('From 50: needs met +17.');
    expect([faceOf(75), faceOf(74.9), faceOf(40), faceOf(39.9)]).toEqual(['happy', 'content', 'content', 'unhappy']);
  });

  it("puts a home's happiness on its card, as a factor of its rent that the other factors multiply with", () => {
    const city = field(2);
    ok(place(city, COTTAGE, 10, 10, 0));
    const id = city.world.occupant(10, 10);
    city.economy.stockpile.set('food', D(100));
    city.advance(1000);
    const card = cardModel(city, id);
    expect(card?.lines.map((l) => l.label)).toEqual(['Base', 'Every Cottage', 'This spot', 'Happiness', 'The city']);
    expect(card?.lines[3]).toMatchObject({ value: '×1.33', note: '67 of 100: needs met +17' });
    expect(card?.lines[4]?.note).toBe('Village, happiness ×1.33');
    const product = card?.lines.reduce((p, l) => p * l.factor, 1) ?? 0;
    expect(product).toBeCloseTo(city.economy.incomeOf(id).toNumber(), 9);
    expect(card?.needs).toMatchObject({ face: 'content', mood: 'Happiness 67 of 100' });
  });

  it("shows a home's next tier on its card: what it gains, what it takes, and what is missing", () => {
    const city = field(2);
    const eco = city.economy;
    ok(place(city, COTTAGE, 11, 15, 0));
    const id = city.world.occupant(11, 15);
    eco.stockpile.set('food', D(100));
    eco.stockpile.set('wood', D(5));
    city.advance(1000);
    expect(cardModel(city, id)?.evolve).toEqual({
      name: 'Townhouse',
      mini: 'townhouse',
      title: 'Next: Townhouse',
      gain: '12 citizens instead of 4',
      locked: false,
      needs: '1 of 2 needs met in full',
      needsDone: false,
      price: '100',
      coinsShort: false,
      materials: [{ id: 'wood', icon: 'wood', amount: '10', short: true }],
      ready: false,
      why: 'It evolves with 2 of its needs met in full: 1 now.',
    });
    // A Well brings Water: two of its needs are met in full. Then only the Wood is missing.
    ok(place(city, WELL, 16, 16, 0));
    city.advance(1000);
    expect(cardModel(city, id)?.evolve).toMatchObject({
      needs: '2 of 2 needs met in full',
      needsDone: true,
      ready: false,
      why: 'Not enough in the stockpile: it takes 10 Wood.',
    });
    eco.stockpile.set('wood', D(50));
    expect(cardModel(city, id)?.evolve).toMatchObject({ ready: true, why: '' });
    eco.coins = D(10);
    expect(cardModel(city, id)?.evolve).toMatchObject({ ready: false, coinsShort: true, why: 'Not enough coins.' });
  });

  it('says when a tier comes with a later rank, and nothing past the top tier', () => {
    const city = field(2);
    // The tiers above the cottage are not for sale: they come by evolution, so they are put in the world directly.
    city.world.place(TOWNHOUSE, 10, 10, 0, city.world.now);
    city.world.place(TOWER, 20, 20, 0, city.world.now);
    expect(cardModel(city, city.world.occupant(10, 10))?.evolve).toMatchObject({
      name: 'Apartments',
      title: 'Next: Apartments, once the city is a Borough',
      gain: '40 citizens instead of 12',
      locked: true,
      ready: false,
    });
    expect(cardModel(city, city.world.occupant(20, 20))?.evolve).toBeNull();
  });

  it('evolves a home with the tools: the selection follows it, the news goes out, and undo takes it back', () => {
    const city = field(2);
    const eco = city.economy;
    ok(place(city, COTTAGE, 11, 15, 0));
    ok(place(city, WELL, 16, 16, 0));
    eco.stockpile.set('food', D(100));
    eco.stockpile.set('wood', D(50));
    city.advance(1000);
    const id = city.world.occupant(11, 15);
    const { tools, said } = toolsFor(city);
    tools.selected = id;
    eco.events.length = 0;
    const coins = eco.coins;
    tools.evolve(id);
    const now = city.world.occupant(11, 15);
    expect(city.world.entities.def[now]).toBe(TOWNHOUSE);
    expect(tools.selected).toBe(now);
    expect(tools.history.size).toBe(1);
    expect(coins.minus(eco.coins).toNumber()).toBe(100);
    expect(eco.events).toEqual([{ kind: 'evolve', entity: now, from: COTTAGE, to: TOWNHOUSE }]);
    expect(said.filter(([, tone]) => tone === 'problem')).toEqual([]);
    tools.undo();
    expect(city.world.entities.def[city.world.occupant(11, 15)]).toBe(COTTAGE);
    expect(eco.coins.toNumber()).toBe(coins.toNumber());
  });

  it('says what is missing when a home cannot evolve', () => {
    const city = field(2);
    const eco = city.economy;
    ok(place(city, COTTAGE, 11, 15, 0));
    ok(place(city, WELL, 16, 16, 0));
    eco.stockpile.set('food', D(100));
    eco.stockpile.set('wood', D(3));
    city.advance(1000);
    const id = city.world.occupant(11, 15);
    const { tools, said } = toolsFor(city);
    tools.evolve(id);
    expect(said.at(-1)).toEqual(['Not enough in the stockpile: it takes 10 Wood.', 'problem']);
    eco.stockpile.set('wood', D(50));
    eco.coins = D(1);
    tools.evolve(id);
    expect(said.at(-1)).toEqual(['Not enough coins.', 'problem']);
    expect(city.world.entities.def[city.world.occupant(11, 15)]).toBe(COTTAGE);
    expect(isProblem(evolve(city, id))).toBe(true);
  });
});
