// The plate beside the ghost (docs/UI_UX.md principle 4): what the building in hand would do at the spot under the
// ghost, before the click. The tools say which building would go where; the model says what it would do there, with
// each bonus the spot gives and those it could give, and says nothing where the red ghost says it all.
import { describe, expect, it } from 'vitest';
import type { Art } from '../../../src/art/registry';
import { D } from '../../../src/core/decimal';
import { TS } from '../../../src/core/units';
import { BUILDINGS, type BuildingDef, buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { t } from '../../../src/data/strings';
import { type Change, isProblem, lay, type Problem, place } from '../../../src/sim/actions';
import { City } from '../../../src/sim/city';
import { small } from '../../../src/ui/fmt';
import { faceOf, previewModel } from '../../../src/ui/hud/model';
import { type GhostSpot, Tools } from '../../../src/ui/tools';

const COTTAGE = buildingIndex('home.cottage');
const BAKERY = buildingIndex('shop.bakery');
const FARM = buildingIndex('industry.farm-field');
const WELL = buildingIndex('civic.well');
const FLOWERS = buildingIndex('decor.flower-bed');
const TURBINE = buildingIndex('power.wind-turbine');
const ROAD = coverCode('road.asphalt');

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

/** A new building of type `def` with its corner at (tx, ty), as the build tool's ghost would put it. */
const spot = (def: number, tx: number, ty: number): GhostSpot => ({ def, tx, ty, moving: -1, problem: null });

/** Two farm fields, a road along y = 7 and two cottages above it: a village to put a bakery in. */
function village(): City {
  const city = field(2);
  city.economy.stockpile.set('wood', D(100));
  ok(place(city, FARM, 3, 8, 0));
  ok(place(city, FARM, 3, 10, 0));
  ok(
    lay(
      city,
      ROAD,
      Array.from({ length: 20 }, (_, i): [number, number] => [2 + i, 7]),
    ),
  );
  ok(place(city, COTTAGE, 8, 5, 0));
  ok(place(city, COTTAGE, 11, 5, 0));
  city.advance(1000);
  return city;
}

describe('the plate beside the ghost', () => {
  it('says what a bakery would earn there, with each bonus the spot gives it', () => {
    const city = village();
    const p = previewModel(city, spot(BAKERY, 8, 8));
    const value = small(city.economy.preview(BAKERY, 8, 8).coins);
    expect(p).toMatchObject({ headline: t('preview.earns', { value }), icon: 'coin', problem: false, now: '' });
    expect(p?.lines.map((l) => l.text)).toEqual([
      t('card.spot.synergy', { things: t('tag.farm.count', { count: '2' }), value: '32' }),
      t('preview.road', { value: '25' }),
      expect.stringMatching(/^Customers \+\d+%$/),
    ]);
    expect(p?.lines.every((l) => l.good)).toBe(true);
    // It earns what the plate said once it stands there.
    ok(place(city, BAKERY, 8, 8, 0));
    expect(small(city.economy.incomeOf(city.world.occupant(8, 8)))).toBe(value);
  });

  it('says, dim, what it could have and has not: the fields, a road and customers near it', () => {
    const city = village();
    const bakery = BUILDINGS[BAKERY] as BuildingDef;
    const p = previewModel(city, spot(BAKERY, 24, 24));
    expect(p?.lines).toEqual([
      { text: t('preview.hint.synergy', { things: t('tag.farm'), radius: 4, cap: '50' }), good: false },
      { text: t('preview.hint.road', { value: '25' }), good: false },
      {
        text: t('preview.hint.customers', {
          radius: bakery.customers?.radius ?? 0,
          cap: String(Math.round((bakery.customers?.cap ?? 0) * 100)),
        }),
        good: false,
      },
    ]);
  });

  it("shows a home's needs there and how happy it would be", () => {
    const city = field(2);
    city.economy.stockpile.set('food', D(100));
    ok(place(city, WELL, 10, 10, 0));
    city.advance(1000);
    const near = previewModel(city, spot(COTTAGE, 11, 11));
    const value = city.economy.preview(COTTAGE, 11, 11).home?.value ?? 0;
    expect(near?.needs?.chips.map((c) => [c.id, c.met])).toEqual([
      ['water', 1],
      ['leisure', 0],
      ['food', 1],
    ]);
    expect(near?.needs).toMatchObject({ count: '2 of 3 met', face: faceOf(value) });
    // Far from the Well, only Food: a less happy home that earns less.
    const far = previewModel(city, spot(COTTAGE, 25, 25));
    expect(far?.needs?.count).toBe('1 of 3 met');
    expect(far?.headline).not.toBe(near?.headline);
  });

  it('says whom a Well would reach, what a decoration would make prettier, and whom a field would help', () => {
    const city = village();
    expect(previewModel(city, spot(WELL, 10, 3))).toMatchObject({
      headline: t('preview.serves', { needs: t('need.water'), homes: '2' }),
      icon: 'water',
      lines: [
        {
          text: t('preview.reach', { citizens: '8', radius: (BUILDINGS[WELL] as BuildingDef).serves?.radius ?? 0 }),
          good: true,
        },
        expect.objectContaining({ text: t('preview.pretty', { count: '2' }) }),
      ],
    });
    expect(previewModel(city, spot(FLOWERS, 10, 4))).toMatchObject({
      headline: t('preview.pretty', { count: '2' }),
      icon: 'decor',
      lines: [],
    });
    // A field with no bakery near it says what would make use of it; one beside a bakery helps it.
    expect(previewModel(city, spot(FARM, 3, 12))?.lines.at(-1)).toEqual({
      text: t('preview.hint.boosts', { names: t('building.shop.bakery.many'), radius: 4 }),
      good: false,
    });
    ok(place(city, BAKERY, 8, 8, 0));
    expect(previewModel(city, spot(FARM, 3, 12))?.lines.at(-1)).toEqual({
      text: t('preview.boosts.one'),
      good: true,
    });
  });

  it('says nothing on a spot that is taken or for a building no spot changes, and why off its land', () => {
    const city = village();
    expect(previewModel(city, { ...spot(BAKERY, 8, 5), problem: 'blocked' })).toBeNull();
    city.economy.setRank(3);
    expect(previewModel(city, spot(TURBINE, 20, 20))).toBeNull();
    // Off the city's land (a test city owns all of it, so the tools' answer is given here).
    expect(previewModel(city, { ...spot(BAKERY, 400, 400), problem: 'land' })).toEqual({
      headline: t('problem.land'),
      icon: 'alert',
      problem: true,
      now: '',
      lines: [],
      needs: null,
    });
  });

  it('comes from the ghost of the tools, and for a building being moved also says what it does where it stands', () => {
    const city = village();
    const tools = new Tools({
      city: () => city,
      // Only drawing and picking read the art, and this test does neither.
      art: {} as Art,
      say: () => {},
      changed: () => {},
    });
    expect(tools.ghostSpot()).toBeNull();
    // The pointer is in the middle of the ghost's footprint.
    const over = (tx: number, ty: number, fw: number, fh: number): [number, number] => [
      (tx + fw / 2) * TS,
      (ty + fh / 2) * TS,
    ];
    tools.set({ kind: 'build', def: BAKERY });
    tools.point(...over(8, 8, 2, 2));
    expect(tools.ghostSpot()).toEqual({ def: BAKERY, tx: 8, ty: 8, moving: -1, problem: null });
    tools.point(...over(8, 5, 2, 2));
    expect(tools.ghostSpot()?.problem).toBe('blocked');
    // Lift the cottage beside the road and hold it away from it: it would earn less there.
    const id = city.world.occupant(11, 5);
    tools.lift(id);
    tools.point(...over(14, 2, 2, 2));
    const ghost = tools.ghostSpot() as GhostSpot;
    expect(ghost).toEqual({ def: COTTAGE, tx: 14, ty: 2, moving: id, problem: null });
    const p = previewModel(city, ghost);
    expect(p?.now).toBe(t('preview.now', { value: small(city.economy.incomeOf(id)) }));
    expect(p?.lines[0]).toEqual({ text: t('preview.hint.road', { value: '25' }), good: false });
    tools.set({ kind: 'select' });
    expect(tools.ghostSpot()).toBeNull();
  });
});
