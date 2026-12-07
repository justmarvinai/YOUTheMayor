// Power in the interface (docs/UI_UX.md): nothing of it before Town; then a plate in the top bar, a line on the
// card of every building that uses power, a card of its own for a plant, a line at the top of the City Ledger, and
// a word in the build bar on what a building supplies or uses.
import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { buildingIndex } from '../../../src/data/buildings';
import { t } from '../../../src/data/strings';
import { type Change, isProblem, type Problem, place } from '../../../src/sim/actions';
import { City, foundCity } from '../../../src/sim/city';
import { ledgerModel } from '../../../src/ui/hud/ledger';
import { cardModel, type HudModel, hudModel } from '../../../src/ui/hud/model';

const TURBINE = buildingIndex('power.wind-turbine');
const BAKERY = buildingIndex('shop.bakery');
const SELECT = { kind: 'select' } as const;

/** A test city at `rank`, cleared from (2, 2) to (31, 31), with the coins and the Wood to build. */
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

const slot = (m: HudModel, def: number) => m.tabs.flatMap((g) => g.slots).find((s) => s.key === `build:${def}`);

describe('power in the interface', () => {
  it('shows nothing of power before Town, and opens with it', () => {
    const city = foundCity({ seed: 77, id: 'city-1', created: 1000 });
    city.economy.setRank(2);
    let m = hudModel(city, SELECT, false);
    expect(m.power).toBeNull();
    expect(slot(m, BAKERY)?.about.join(' ')).not.toContain('power');
    expect(m.tabs.map((g) => g.tab)).not.toContain('power');
    city.economy.setRank(3);
    m = hudModel(city, SELECT, false);
    expect(m.power).toMatchObject({ supply: '0', demand: '0', short: false, brownout: false });
    expect(m.tabs.map((g) => g.tab)).toContain('power');
    expect(slot(m, BAKERY)?.about).toContain('Uses 1 power, and makes up to twice as much while the city has enough.');
    expect(slot(m, TURBINE)?.about).toContain('Supplies 10 power. Buildings that use power make up to twice as much.');
  });

  it('puts supply against demand in the top bar, with what to build while it is short', () => {
    const city = field(3);
    bakeries(city, 3);
    let p = hudModel(city, SELECT, false).power;
    expect(p).toMatchObject({ supply: '0', demand: '3', short: true, brownout: false });
    // None built yet: "build one", not "one more".
    expect(p?.tip).toBe(`Power: 0 supplied, 3 wanted. ${t('hud.power.none')} Build 1 Wind Turbine.`);
    ok(place(city, TURBINE, 3, 26, 0));
    p = hudModel(city, SELECT, false).power;
    expect(p).toMatchObject({ supply: '10', demand: '3', short: false, brownout: false });
    expect(p?.tip).toBe('Power: 10 supplied, 3 wanted. Buildings that use power make +100%.');
    bakeries(city, 22, 3);
    p = hudModel(city, SELECT, false).power;
    expect(p).toMatchObject({ supply: '10', demand: '25', short: true, brownout: true });
    expect(p?.tip).toBe(
      `Power: 10 supplied, 25 wanted. Buildings that use power make +40%. ${t('hud.power.brownout')} ` +
        'Build 2 more Wind Turbines.',
    );
  });

  it('gives the power a line at the top of the Ledger, and counts it in the badge while it is short', () => {
    const city = field(3);
    const eco = city.economy;
    // Before the grid opens there is no line; with it, a grid nothing uses yet is idle.
    expect(ledgerModel(eco).power).toBeNull();
    ok(place(city, TURBINE, 3, 26, 0));
    expect(ledgerModel(eco, true).power).toMatchObject({ short: false, hint: t('ledger.power.idle') });
    bakeries(city, 4);
    expect(ledgerModel(eco, true).power).toEqual({
      supply: '10',
      demand: '4',
      amount: '100% covered',
      net: '+6',
      short: false,
      hint: t('ledger.power.good'),
    });
    bakeries(city, 21, 4);
    const m = ledgerModel(eco, true);
    expect(m.power).toEqual({
      supply: '10',
      demand: '25',
      amount: '40% covered',
      net: '−15',
      short: true,
      hint: 'Brownout: lights flicker at night. Build 2 more Wind Turbines.',
    });
    // The bakeries want Food as well, and no farm grows it: two lines are short.
    expect(m.short).toBe(m.lines.filter((l) => l.short).length + 1);
    expect(hudModel(city, SELECT, false).ledgerShort).toBe(m.short);
  });

  it('tells on a card what power does for a building, and what a plant supplies', () => {
    const city = field(3);
    const eco = city.economy;
    bakeries(city, 1);
    const bakery = city.world.occupant(3, 3);
    const powerLine = () => cardModel(city, bakery)?.lines.find((l) => l.label === t('card.power'));
    expect(powerLine()).toMatchObject({ value: '×1', note: t('card.power.none'), factor: 1 });
    ok(place(city, TURBINE, 3, 26, 0));
    expect(powerLine()).toMatchObject({ value: '×2', note: '100% of what it wants', factor: 2 });
    // The card's factors still multiply to what the bakery earns.
    const card = cardModel(city, bakery);
    expect(card?.lines.reduce((p, l) => p * l.factor, 1)).toBeCloseTo(eco.incomeOf(bakery).toNumber(), 9);
    const plant = cardModel(city, city.world.occupant(3, 26));
    expect(plant).toMatchObject({ name: 'Wind Turbine', headline: 'Supplies 10 power', icon: 'bolt' });
    expect(plant?.lines.map((l) => [l.label, l.value, l.note])).toEqual([
      ['Base', '10', ''],
      ['Every Wind Turbine', '×1', expect.any(String)],
      ['The grid', '10/1', '100% covered'],
    ]);
    expect(plant?.lines.reduce((p, l) => p * l.factor, 1)).toBe(10);
  });
});
