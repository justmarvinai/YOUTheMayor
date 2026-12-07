// The citizens' needs in the interface (docs/UI_UX.md section 3): nothing of them before Village; then a row of
// needs on a home's card, a card of its own for a building that serves one, a word in the build bar on what it
// brings, and the citizens' meals in the City Ledger.
import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { buildingIndex } from '../../../src/data/buildings';
import { COVER_NEEDS, NEEDS } from '../../../src/data/needs';
import { hasText, t } from '../../../src/data/strings';
import { type Change, isProblem, type Problem, place } from '../../../src/sim/actions';
import { City } from '../../../src/sim/city';
import { perSecond } from '../../../src/ui/fmt';
import { ledgerModel, shortHint } from '../../../src/ui/hud/ledger';
import { cardModel, type HudModel, hudModel } from '../../../src/ui/hud/model';

const COTTAGE = buildingIndex('home.cottage');
const WELL = buildingIndex('civic.well');
const FOUNTAIN = buildingIndex('civic.fountain');
const TURBINE = buildingIndex('power.wind-turbine');
const SELECT = { kind: 'select' } as const;

/** A test city at `rank` with plenty of coins: the square from (2, 2) to (31, 31) is cleared to build on. */
function field(rank: number): City {
  const city = new City({ seed: 4242, test: true });
  for (let y = 2; y < 32; y++) for (let x = 2; x < 32; x++) city.world.setNature(x, y, 0);
  city.economy.coins = D(1e9);
  city.economy.setRank(rank);
  city.economy.stockpile.set('wood', D(1e4));
  return city;
}

function ok(r: Change | Problem): Change {
  if (isProblem(r)) throw new Error(`expected a change, got "${r}"`);
  return r;
}

const slot = (m: HudModel, def: number) => m.tabs.flatMap((g) => g.slots).find((s) => s.key === `build:${def}`);
const needsAt = (city: City, x: number, y: number) => cardModel(city, city.world.occupant(x, y))?.needs;
const food = (city: City) => ledgerModel(city.economy).lines.find((l) => l.id === 'food');

describe('needs in the interface', () => {
  it('shows nothing of needs before Village, and every need homes want from its rank on', () => {
    const city = field(1);
    ok(place(city, COTTAGE, 10, 10, 0));
    expect(needsAt(city, 10, 10)).toBeNull();
    expect(slot(hudModel(city, SELECT, false), WELL)?.about.join(' ')).not.toContain('Brings');
    city.economy.setRank(2);
    expect(needsAt(city, 10, 10)?.chips.map((c) => c.id)).toEqual(['water', 'leisure', 'food']);
    const m = hudModel(city, SELECT, false);
    expect(slot(m, WELL)?.about).toContain('Brings Water to the homes within 4 tiles.');
    expect(slot(m, FOUNTAIN)?.about).toContain('Brings Leisure to the homes within 6 tiles.');
    city.economy.setRank(3);
    const chips = needsAt(city, 10, 10)?.chips ?? [];
    expect(chips.map((c) => [c.id, c.icon, c.name])).toEqual([
      ['water', 'water', 'Water'],
      ['leisure', 'leisure', 'Leisure'],
      ['food', 'wheat', 'Food'],
      ['power', 'bolt', 'Power'],
      ['goods', 'goods', 'Goods'],
    ]);
    // Only homes have needs.
    ok(place(city, WELL, 20, 20, 0));
    expect(needsAt(city, 20, 20)).toBeNull();
  });

  it("puts a home's needs on its card: which are met, and what would bring the others", () => {
    const city = field(2);
    const eco = city.economy;
    ok(place(city, WELL, 16, 16, 0));
    // One cottage where the Well reaches (x and y from 12 to 20), one beyond it.
    ok(place(city, COTTAGE, 11, 15, 0));
    ok(place(city, COTTAGE, 24, 16, 0));
    eco.stockpile.set('food', D(100));
    city.advance(1000);
    const near = needsAt(city, 11, 15);
    expect(near?.chips.map((c) => [c.id, c.met, c.tip])).toEqual([
      ['water', 1, 'Water: met.'],
      [
        'leisure',
        0,
        'Leisure: not met. Fountains within 6 tiles or Parks within 4 tiles or Playgrounds within 5 tiles bring it.',
      ],
      ['food', 1, 'Food: met.'],
    ]);
    expect(near?.count).toBe('2 of 3 met');
    const far = needsAt(city, 24, 16);
    expect(far?.chips[0]).toMatchObject({ met: 0, tip: 'Water: not met. Wells within 4 tiles bring it.' });
    expect(far?.count).toBe('1 of 3 met');
    // With the Food gone, the citizens have none of what they eat, and the tip says what to build.
    eco.stockpile.set('food', D(0));
    city.advance(1000);
    expect(needsAt(city, 11, 15)?.chips[2]).toEqual({
      id: 'food',
      icon: 'wheat',
      name: 'Food',
      met: 0,
      tip: `Food: the citizens have 0% of what they use. ${shortHint(eco, 'food')}`,
    });
    expect(needsAt(city, 11, 15)?.count).toBe('1 of 3 met');
  });

  it('tells at Town how far the grid and the Goods meet the needs', () => {
    const city = field(3);
    const eco = city.economy;
    ok(place(city, COTTAGE, 10, 10, 0));
    city.advance(1000);
    let chips = needsAt(city, 10, 10)?.chips ?? [];
    expect(chips[3]).toMatchObject({ id: 'power', met: 0, tip: 'Power: no power plant yet. Build 1 Wind Turbine.' });
    expect(chips[4]).toMatchObject({ id: 'goods', met: 0 });
    expect(chips[4]?.tip).toBe(`Goods: the citizens have 0% of what they use. ${shortHint(eco, 'goods')}`);
    ok(place(city, TURBINE, 20, 20, 0));
    eco.stockpile.set('goods', D(50));
    city.advance(1000);
    chips = needsAt(city, 10, 10)?.chips ?? [];
    expect(chips.slice(3).map((c) => [c.met, c.tip])).toEqual([
      [1, 'Power: met.'],
      [1, 'Goods: met.'],
    ]);
  });

  it('gives a building that serves a need a card of its own: whom it reaches, and its Beauty', () => {
    const city = field(1);
    ok(place(city, WELL, 16, 16, 0));
    const well = city.world.occupant(16, 16);
    // Before Village a Well is only pretty.
    expect(cardModel(city, well)).toMatchObject({ headline: 'Adds 3 Beauty for buildings within 3 tiles.', notes: [] });
    city.economy.setRank(2);
    expect(cardModel(city, well)).toMatchObject({
      headline: 'Water for 0 homes',
      icon: 'water',
      lit: true,
      notes: ['Reaches the homes within 4 tiles: 0 citizens.', 'Adds 3 Beauty for buildings within 3 tiles.'],
    });
    ok(place(city, COTTAGE, 11, 15, 0));
    expect(cardModel(city, well)?.headline).toBe('Water for 1 home');
    ok(place(city, COTTAGE, 19, 19, 0));
    ok(place(city, COTTAGE, 24, 24, 0));
    const card = cardModel(city, well);
    expect(card?.headline).toBe('Water for 2 homes');
    expect(card?.notes[0]).toBe('Reaches the homes within 4 tiles: 8 citizens.');
    expect(card?.lines).toEqual([]);
  });

  it("shows the citizens' meals in the Ledger, and says when they go hungry", () => {
    const city = field(1);
    const eco = city.economy;
    for (let i = 0; i < 5; i++) ok(place(city, COTTAGE, 4 + i * 3, 4, 0));
    eco.stockpile.set('food', D(100));
    city.advance(1000);
    // A Hamlet's citizens do not eat yet.
    expect(food(city)?.eaten).toBe('');
    eco.setRank(2);
    city.advance(1000);
    // Five cottages of four citizens.
    const meals = t('ledger.eaten', { amount: perSecond(D(20 * 0.005)) });
    expect(food(city)).toMatchObject({ short: false, eaten: meals });
    eco.stockpile.set('food', D(0));
    city.advance(1000);
    expect(food(city)).toMatchObject({ short: true, eaten: meals });
    expect(food(city)?.hint).toBe(`The citizens are going hungry. ${shortHint(eco, 'food')}`);
    // Going short of Goods at Town is a need that is not met, not hunger.
    eco.setRank(3);
    city.advance(1000);
    const goods = ledgerModel(eco).lines.find((l) => l.id === 'goods');
    expect(goods).toMatchObject({ short: true, hint: shortHint(eco, 'goods') });
    expect(goods?.eaten).toBe(t('ledger.eaten', { amount: perSecond(D(20 * 0.002)) }));
  });

  it('has a hint for every cover need, and news for every need that hurts (the icons: the registry test)', () => {
    for (const need of NEEDS)
      if (need.eats?.hurts) {
        expect(hasText(`news.short.${need.id}`), need.id).toBe(true);
        expect(hasText(`news.short.${need.id}.over`), need.id).toBe(true);
      }
    for (const need of COVER_NEEDS) expect(hasText(`thought.hint.need.${need.id}`), need.id).toBe(true);
  });
});
