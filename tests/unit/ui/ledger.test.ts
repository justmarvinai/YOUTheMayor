// The City Ledger (docs/UI_UX.md section 3): a line for each material the city has, makes or uses, amber while
// the buildings that use it want more than there is, with a hint that follows the chain down to what is missing.
// And the materials as the build bar and the selection card show them: a price beside the coins, a works' supply.
import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { buildingIndex } from '../../../src/data/buildings';
import type { MaterialId } from '../../../src/data/materials';
import { t } from '../../../src/data/strings';
import { type Change, isProblem, type Problem, place } from '../../../src/sim/actions';
import { City } from '../../../src/sim/city';
import { NATURE_TREE_FIRST } from '../../../src/sim/world/terrain';
import { small } from '../../../src/ui/fmt';
import { ledgerModel } from '../../../src/ui/hud/ledger';
import { cardModel, hudModel } from '../../../src/ui/hud/model';

const CAMP = buildingIndex('industry.lumber-camp');
const SAWMILL = buildingIndex('industry.sawmill');
const WORKSHOP = buildingIndex('industry.workshop');
const STORE = buildingIndex('shop.general-store');
const QUARRY = buildingIndex('industry.quarry');
const BRICKWORKS = buildingIndex('industry.brickworks');
const SELECT = { kind: 'select' } as const;

/** A test city at `rank` with plenty of coins: the dry square from (2, 2) to (31, 31) is cleared to build on. */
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

/**
 * Places buildings in rows of three from (5, 6), 9 tiles apart: inside the square, where no wild tree is in a camp's
 * reach, and none is near another for a synergy (the chain's synergies have tests of their own).
 */
function row(city: City, defs: readonly number[]): void {
  defs.forEach((d, k) => {
    ok(place(city, d, 5 + 9 * (k % 3), 6 + 9 * Math.floor(k / 3), 0));
  });
}

const line = (city: City, id: MaterialId) => ledgerModel(city.economy).lines.find((l) => l.id === id);

describe('the City Ledger', () => {
  it('shows only the materials the city has, makes or uses', () => {
    const city = field(3);
    expect(ledgerModel(city.economy)).toEqual({ lines: [], sales: '', short: 0, power: null });
    row(city, [CAMP]);
    city.advance(1000);
    expect(ledgerModel(city.economy).lines.map((l) => l.id)).toEqual(['wood']);
    // Something held counts too, even when nothing makes or uses it.
    city.economy.stockpile.set('bricks', D(5));
    expect(ledgerModel(city.economy).lines.map((l) => l.id)).toEqual(['wood', 'bricks']);
  });

  it('follows the chain down to what is missing, and says how many more to build', () => {
    const city = field(3);
    const eco = city.economy;
    // Just enough for two sawmills and a workshop: the stockpile starts empty.
    eco.stockpile.set('wood', D(42));
    eco.stockpile.set('planks', D(25));
    row(city, [CAMP, SAWMILL, SAWMILL, WORKSHOP]);
    city.advance(10_000);
    // One camp fells half the Wood two sawmills want, so they saw half their Planks, and the workshop gets half of
    // what it wants. Both lines are amber, and both point at the camp.
    const m = ledgerModel(eco);
    expect(m.lines.map((l) => [l.id, l.short])).toEqual([
      ['wood', true],
      ['planks', true],
      ['goods', false],
    ]);
    expect(m.short).toBe(2);
    expect(line(city, 'wood')?.hint).toBe('Build 1 more Lumber Camp.');
    expect(line(city, 'planks')?.hint).toBe('Short of Wood to make it: build 1 more Lumber Camp.');
    // The Goods have nowhere to go yet.
    expect(line(city, 'goods')?.hint).toBe(t('ledger.note.idle'));
    expect(line(city, 'goods')?.gaining).toBe(true);
    // The badge on the Ledger's button counts the same lines, and the power, which no plant supplies yet.
    expect(hudModel(city, SELECT, false)).toMatchObject({ ledgerShown: true, ledgerShort: 3 });
    // A third sawmill wants half again as much Wood: now it takes two more camps, in the plural.
    eco.stockpile.set('wood', D(23));
    ok(place(city, SAWMILL, 14, 15, 0));
    city.advance(1000);
    expect(line(city, 'wood')?.hint).toBe('Build 2 more Lumber Camps.');
    // With three camps the Wood is enough; the Planks are not, and now the sawmills are the ones to build.
    ok(place(city, CAMP, 23, 15, 0));
    ok(place(city, CAMP, 23, 24, 0));
    city.advance(1000);
    expect(line(city, 'wood')).toMatchObject({ short: false, hint: t('ledger.note.good') });
    expect(line(city, 'planks')).toMatchObject({ short: false });
  });

  it('asks for a Quarry when a Brickworks runs short of Stone, as for the first chain', () => {
    const city = field(3);
    const eco = city.economy;
    eco.stockpile.set('stone', D(25));
    row(city, [BRICKWORKS]);
    city.advance(10_000);
    expect(line(city, 'stone')).toMatchObject({ short: true, hint: 'Build 1 Quarry.' });
    // Bricks go into prices: nothing takes them yet, so their line is never amber.
    expect(line(city, 'bricks')).toMatchObject({ short: false, hint: t('ledger.note.idle') });
    ok(place(city, QUARRY, 14, 6, 0));
    city.advance(10_000);
    expect(line(city, 'stone')).toMatchObject({ short: false, hint: t('ledger.note.good') });
  });

  it('counts what one more would make where the city has its buildings of that type', () => {
    const city = field(3);
    const eco = city.economy;
    eco.stockpile.set('wood', D(65));
    row(city, [CAMP, SAWMILL, SAWMILL, SAWMILL]);
    city.advance(1000);
    expect(line(city, 'wood')?.hint).toBe('Build 2 more Lumber Camps.');
    // In a wood a camp fells more, so one more would do.
    for (let x = 2; x <= 9; x++) for (const y of [3, 4]) city.world.setNature(x, y, NATURE_TREE_FIRST);
    city.advance(1000);
    expect(eco.local[city.world.occupant(5, 6)]).toBeGreaterThan(1.5);
    expect(line(city, 'wood')?.hint).toBe('Build 1 more Lumber Camp.');
  });

  it('says when nothing in the city can make it yet, and at which rank that opens', () => {
    const city = field(2);
    city.economy.stockpile.set('planks', D(10));
    row(city, [STORE]);
    city.advance(1000);
    const m = ledgerModel(city.economy);
    expect(m.lines.map((l) => [l.id, l.short])).toEqual([['goods', true]]);
    expect(m.lines[0]?.hint).toBe('Nothing here makes it yet: Workshops open at Town.');
  });

  it('says how a material stands while there is enough: running down, or for how long', () => {
    const city = field(3);
    const eco = city.economy;
    eco.stockpile.set('wood', D(42));
    row(city, [CAMP, SAWMILL, SAWMILL]);
    // The sawmills want more Wood than the camp fells, and the stock makes up the rest while it lasts.
    eco.stockpile.set('wood', D(10));
    city.advance(100);
    expect(line(city, 'wood')).toMatchObject({ short: false, gaining: false, hint: t('ledger.note.soon') });
    eco.stockpile.set('wood', D(400));
    city.advance(100);
    const wood = line(city, 'wood');
    expect(wood?.short).toBe(false);
    expect(wood?.hint).toMatch(/^More is used than made: the stock lasts about \d+ minutes?\.$/);
    // The Planks have nowhere to go.
    expect(line(city, 'planks')?.hint).toBe(t('ledger.note.idle'));
  });

  it('says what the surplus sells for when the stockpile is full', () => {
    const city = field(2);
    const eco = city.economy;
    row(city, [CAMP]);
    const room = eco.roomFor('wood');
    if (!room) throw new Error('the stockpile has room at Village');
    eco.stockpile.set('wood', room);
    city.advance(1000);
    const m = ledgerModel(eco);
    // What the camp fells does not fit, and sells for half its worth.
    const sold = eco.stockpile.flows[1]?.sold ?? D(0);
    expect(sold.toNumber()).toBeCloseTo(0.5 * eco.globalFactor().toNumber(), 9);
    expect(eco.stockpile.sales.toNumber()).toBeCloseTo(sold.times(eco.salePrice('wood')).toNumber(), 9);
    expect(m.sales).toBe(t('ledger.sales', { coins: small(eco.stockpile.sales) }));
    expect(m.lines[0]).toMatchObject({ id: 'wood', fill: 1, short: false });
    expect(m.lines[0]?.hint).toBe(t('ledger.note.full', { coins: small(eco.stockpile.sales) }));
  });
});

describe('materials in the build bar and on the card', () => {
  it('prices a building in materials as well as coins, and greys it out without them', () => {
    const city = field(2);
    const slot = () =>
      hudModel(city, SELECT, false)
        .tabs.flatMap((g) => g.slots)
        .find((s) => s.key === `build:${SAWMILL}`);
    expect(slot()).toMatchObject({ materials: [{ id: 'wood', icon: 'wood', amount: '20', short: true }] });
    expect(slot()?.affordable).toBe(false);
    expect(slot()?.about).toContain('Also takes 20 Wood from the stockpile.');
    city.economy.stockpile.set('wood', D(20));
    expect(slot()).toMatchObject({ affordable: true, materials: [{ short: false }] });
  });

  it("tells on a works' card what it makes, how well it is supplied, and what its spot adds", () => {
    const city = field(3);
    const eco = city.economy;
    eco.stockpile.set('wood', D(42));
    row(city, [CAMP, SAWMILL, SAWMILL]);
    for (let x = 2; x <= 9; x++) city.world.setNature(x, 3, NATURE_TREE_FIRST);
    city.advance(1000);
    const camp = cardModel(city, city.world.occupant(5, 6));
    expect(camp?.headline).toBe(
      t('card.makes', { value: small(eco.outputOf(city.world.occupant(5, 6))), material: 'Wood' }),
    );
    expect(camp?.lines.find((l) => l.label === 'This spot')?.note).toMatch(/^\d+ trees \+\d+%/);
    const saw = cardModel(city, city.world.occupant(14, 6));
    const supplied = saw?.lines.find((l) => l.label === 'Supplied');
    expect(supplied?.factor).toBeCloseTo(eco.paceOf(SAWMILL), 9);
    expect(supplied?.note).toMatch(/^Wood \d+%$/);
    // Beside the headline, what it makes; a home or a shop has the coin.
    expect([camp?.icon, saw?.icon]).toEqual(['wood', 'planks']);
    // One of a material that comes in pieces is named in the singular.
    const slot = hudModel(city, SELECT, false)
      .tabs.flatMap((g) => g.slots)
      .find((s) => s.key === `build:${SAWMILL}`);
    expect(eco.globalFactor().toNumber()).toBe(4);
    expect(slot?.about).toContain('Turns 2 Wood into 1 Plank a second.');
  });
});
