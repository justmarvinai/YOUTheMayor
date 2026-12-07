// What the interface says about the buildings of ranks 2 to 4 (milestone M6): a School at Town says from when homes
// will want what it brings, a Windmill what it does for the fields, a Warehouse and a Trading Post what they add, and
// the ghost of a Fishing Hut away from the water why it cannot go there.
import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { BUILDINGS, buildingIndex } from '../../../src/data/buildings';
import { MATERIALS } from '../../../src/data/materials';
import { hasText } from '../../../src/data/strings';
import { City } from '../../../src/sim/city';
import { WATER } from '../../../src/sim/world/terrain';
import { hudModel, previewModel } from '../../../src/ui/hud/model';

const FISHING = buildingIndex('industry.fishing-hut');
const SELECT = { kind: 'select' } as const;

/** A test city at `rank` with coins and materials: the square from (2, 2) to (31, 31) is cleared to build on. */
function field(rank: number): City {
  const city = new City({ seed: 4242, test: true });
  for (let y = 2; y < 32; y++) for (let x = 2; x < 32; x++) city.world.setNature(x, y, 0);
  city.economy.coins = D(1e9);
  city.economy.setRank(rank);
  for (const m of MATERIALS) city.economy.stockpile.set(m, D(200));
  return city;
}

/** What the build bar's card of a building says. */
function about(city: City, name: string): readonly string[] {
  for (const g of hudModel(city, SELECT, false).tabs) for (const s of g.slots) if (s.name === name) return s.about;
  throw new Error(`${name} is not in the build bar`);
}

describe('the cards of ranks 2 to 4', () => {
  it('says what a School will bring from Borough on, and what it brings once there', () => {
    const city = field(3);
    expect(about(city, 'School')).toContain(
      'From Borough on, homes want Education: it brings it to those within 6 tiles.',
    );
    city.economy.setRank(4);
    expect(about(city, 'School')).toContain('Brings Education to the homes within 6 tiles.');
    expect(about(city, 'Bus Stop')).toContain('Brings Transit to the homes within 3 tiles.');
    // Before homes want anything at all, nothing is said about needs.
    const hamlet = field(1);
    expect(about(hamlet, 'Well').some((line) => line.includes('Water'))).toBe(false);
  });

  it('says what a Windmill does for the fields, and what a Warehouse and a Trading Post add', () => {
    const city = field(4);
    expect(about(city, 'Windmill')).toContain('Farm Fields within 4 tiles of it make about 47% more.');
    expect(about(city, 'Farm Field')).toContain('Up to 75% more with Windmills within 4 tiles.');
    expect(about(city, 'Quarry')).toContain('Up to 100% more with rocks within 3 tiles.');
    expect(about(city, 'Quarry')).toContain('Brickworks within 4 tiles of it make about 20% more.');
    expect(about(city, 'Warehouse')).toContain('Every material gets 50% more room in the stockpile.');
    expect(about(city, 'Trading Post')).toContain(
      'While the city has one, surplus sells for ×2 as much. A second one adds nothing.',
    );
    // A Lumber Camp tells of the Sawmills it helps, but a Quarry at Village not yet of the Brickworks of Town.
    const village = field(2);
    expect(about(village, 'Lumber Camp')).toContain('Sawmills within 4 tiles of it make about 20% more.');
    expect(about(village, 'Quarry').some((line) => line.includes('Brickworks'))).toBe(false);
  });

  it('has text for every bonus a building gives while owned, and for every kind of thing a synergy counts', () => {
    for (const d of BUILDINGS) {
      for (const c of d.owned ?? []) expect(hasText(`desc.owned.${c.stat}`), d.id).toBe(true);
      for (const s of d.synergies ?? [])
        for (const k of ['', '.one', '.count'])
          expect(hasText(`tag.${s.from}${k}`), `${d.id}: ${s.from}${k}`).toBe(true);
    }
  });
});

describe('the ghost of a building that needs the shore', () => {
  it('says why it cannot stand away from the water', () => {
    const city = field(3);
    let spot: [number, number] | null = null;
    for (let y = 4; y < 28 && !spot; y++)
      for (let x = 4; x < 28 && !spot; x++) {
        let dry = true;
        for (let j = -1; j < 3; j++)
          for (let i = -1; i < 3; i++) if (city.world.terr(x + i, y + j) === WATER) dry = false;
        if (dry) spot = [x, y];
      }
    const [x, y] = spot as [number, number];
    const p = previewModel(city, { def: FISHING, tx: x, ty: y, moving: -1, problem: 'shore' });
    expect(p).toMatchObject({
      headline: 'It has to stand by the water: beside a lake, a river or the sea.',
      icon: 'alert',
      problem: true,
    });
  });
});
