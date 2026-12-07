// The overlays (docs/UI_UX.md section 5): what each one shows, the economy's questions behind them, the lists the
// renderer keeps of them region by region, and their legend. Everything an overlay asks costs the size of a region,
// so what is checked here is that those answers agree with what the economy works out for one building or one spot.
import { describe, expect, it } from 'vitest';
import { buildAtlas } from '../../../src/art/atlas';
import { buildArt } from '../../../src/art/registry';
import { D } from '../../../src/core/decimal';
import { REGION_TILES } from '../../../src/core/units';
import { BUILDINGS, type BuildingDef, buildingIndex } from '../../../src/data/buildings';
import { COVER_NEEDS, type NeedDef, needDef } from '../../../src/data/needs';
import { hasText } from '../../../src/data/strings';
import { InstanceList } from '../../../src/render/instances';
import { type Lens, TINT_SHIFT } from '../../../src/render/lens';
import { RECT_STRIDE } from '../../../src/render/overlay';
import { buildLens, type LensLists } from '../../../src/render/regionbuild';
import { buildSpriteMap } from '../../../src/render/spritemap';
import { worldAtlasInputs } from '../../../src/render/worldatlas';
import { bulldoze, type Change, isProblem, type Problem, place } from '../../../src/sim/actions';
import { City } from '../../../src/sim/city';
import { NATURE_TREE_FIRST } from '../../../src/sim/world/terrain';
import { legendModel, OVERLAY_ICONS } from '../../../src/ui/hud/legend';
import { hudModel } from '../../../src/ui/hud/model';
import {
  BEAUTY_STEPS,
  BEAUTY_TINTS,
  beautyStep,
  lensOf,
  OVERLAYS,
  overlayNeeds,
  overlaysOpen,
  PRODUCTIVITY_STEPS,
  PRODUCTIVITY_TINTS,
  productivityStep,
} from '../../../src/ui/lenses';

const COTTAGE = buildingIndex('home.cottage');
const BAKERY = buildingIndex('shop.bakery');
const FARM = buildingIndex('industry.farm-field');
const WELL = buildingIndex('civic.well');
const FLOWERS = buildingIndex('decor.flower-bed');
const TURBINE = buildingIndex('power.wind-turbine');
const WINDMILL = buildingIndex('industry.windmill');
const def = (index: number): BuildingDef => BUILDINGS[index] as BuildingDef;
const WATER = needDef('water') as NeedDef;

/** A test city at `rank` with plenty of coins: the square from (2, 2) to (31, 31) is cleared to build on. */
function field(rank: number, test = true): City {
  const city = new City({ seed: 4242, test });
  for (let y = 2; y < 32; y++) for (let x = 2; x < 32; x++) city.world.setNature(x, y, 0);
  city.economy.coins = D(1e9);
  city.economy.stockpile.set('wood', D(1000));
  city.economy.setRank(rank);
  return city;
}

function ok(r: Change | Problem): Change {
  if (isProblem(r)) throw new Error(`expected a change, got "${r}"`);
  return r;
}

/** Place and return the new building's id. */
function put(city: City, d: number, x: number, y: number): number {
  ok(place(city, d, x, y, 0));
  return city.world.occupant(x, y);
}

describe('what the overlays ask the economy', () => {
  it('works out the Beauty of every tile of a rectangle as terms does for a building on that tile', () => {
    const city = field(3);
    const eco = city.economy;
    put(city, FLOWERS, 10, 10);
    put(city, FLOWERS, 12, 11);
    put(city, FLOWERS, 20, 8);
    // Trees that grow by themselves count too, up to their limit.
    for (let i = 0; i < 6; i++) city.world.setNature(5 + i, 20, NATURE_TREE_FIRST);
    const one = { ...def(FLOWERS), fw: 1, fh: 1 };
    const x0 = 3;
    const y0 = 5;
    const w = 22;
    const h = 20;
    const field_ = eco.beautyRect(x0, y0, w, h);
    expect(field_.length).toBe(w * h);
    let pretty = 0;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const want = eco.terms(one, x0 + i, y0 + j).beauty;
        expect(field_[j * w + i]).toBeCloseTo(want, 6);
        if (want > 0) pretty++;
      }
    expect(pretty).toBeGreaterThan(50);
  });

  it('says which tiles a Well reaches, and the homes there have Water', () => {
    const city = field(2);
    const eco = city.economy;
    const k = COVER_NEEDS.indexOf(WATER);
    put(city, WELL, 15, 15);
    // The Well reaches 4 tiles round its one tile: a square of 9 by 9.
    const reach = eco.reachRect(k, 5, 5, 21, 21);
    let reached = 0;
    for (let j = 0; j < 21; j++)
      for (let i = 0; i < 21; i++) {
        const x = 5 + i;
        const y = 5 + j;
        const inside = Math.abs(x - 15) <= 4 && Math.abs(y - 15) <= 4;
        expect((reach[j * 21 + i] as number) > 0, `tile ${x}, ${y}`).toBe(inside);
        if (inside) reached++;
      }
    expect(reached).toBe(81);
    // Another Well over part of the same tiles: there they are reached twice.
    put(city, WELL, 18, 15);
    expect(eco.reachRect(k, 16, 15, 1, 1)[0]).toBe(2);
    const near = put(city, COTTAGE, 12, 12);
    const far = put(city, COTTAGE, 26, 26);
    expect(eco.coverOf(near) & (1 << k)).toBeTruthy();
    expect(eco.coverOf(far) & (1 << k)).toBe(0);
  });

  it('gives each building its synergies as terms does, and says who takes part', () => {
    const city = field(2);
    const eco = city.economy;
    const bakery = put(city, BAKERY, 10, 10);
    expect(eco.synergyOf(bakery)).toBe(0);
    put(city, FARM, 13, 10);
    put(city, FARM, 6, 13);
    expect(eco.synergyOf(bakery)).toBeCloseTo(eco.terms(def(BAKERY), 10, 10).synergy, 12);
    expect(eco.synergyOf(bakery)).toBeGreaterThan(0.3);
    const cottage = put(city, COTTAGE, 20, 20);
    expect(eco.synergyOf(cottage)).toBe(0);
    expect(eco.takesPart(BAKERY)).toBe(true);
    expect(eco.takesPart(FARM)).toBe(true);
    expect(eco.takesPart(COTTAGE)).toBe(false);
    expect(eco.takesPart(FLOWERS)).toBe(false);
  });

  it('links a building to what it counts and to what counts it, by the middle of each footprint', () => {
    const city = field(2);
    const eco = city.economy;
    const bakery = put(city, BAKERY, 10, 10);
    const east = put(city, FARM, 13, 10);
    const south = put(city, FARM, 6, 13);
    const away = put(city, FARM, 20, 20);
    const l = eco.links(BAKERY, 10, 10);
    expect([...l.from].sort()).toEqual([east, south].sort());
    expect(l.from).not.toContain(away);
    expect(l.to).toEqual([]);
    // A farm field is counted by the bakery near it, and by none far away.
    expect(eco.links(FARM, 13, 10).to).toEqual([bakery]);
    expect(eco.links(FARM, 20, 20).to).toEqual([]);
    // A building in hand somewhere else: the farms near the new spot, and never the building being moved.
    expect(eco.links(BAKERY, 17, 18, bakery).from).toEqual([away]);
    expect(eco.links(FARM, 13, 10, bakery).to).toEqual([]);
  });

  it('counts a revision for every change an overlay could show', () => {
    const city = field(2);
    const eco = city.economy;
    let was = eco.revision;
    const step = (what: string): void => {
      expect(eco.revision, what).toBeGreaterThan(was);
      was = eco.revision;
    };
    put(city, COTTAGE, 10, 10);
    step('placed');
    ok(bulldoze(city, 10, 10));
    step('demolished');
    eco.setRank(3);
    step('a new rank');
  });
});

describe('the steps of the scales', () => {
  it('puts a local multiplier on the Productivity scale', () => {
    expect(productivityStep(1)).toBe(0);
    expect(productivityStep(1.01)).toBe(1);
    expect(productivityStep(PRODUCTIVITY_STEPS[0])).toBe(2);
    expect(productivityStep(1.49)).toBe(2);
    expect(productivityStep(PRODUCTIVITY_STEPS[1])).toBe(3);
    expect(productivityStep(PRODUCTIVITY_STEPS[2])).toBe(4);
    expect(productivityStep(9)).toBe(PRODUCTIVITY_TINTS.length - 1);
  });

  it('puts a Beauty bonus on the Beauty scale, and too little on none', () => {
    expect(beautyStep(0)).toBe(-1);
    expect(beautyStep(0.019)).toBe(-1);
    expect(beautyStep(BEAUTY_STEPS[0])).toBe(0);
    expect(beautyStep(0.15)).toBe(1);
    expect(beautyStep(0.5)).toBe(BEAUTY_STEPS.length - 1);
  });
});

describe('the lenses', () => {
  it('opens the overlays at Town, and in a test city at once', () => {
    expect(overlaysOpen(field(2, false))).toBe(false);
    expect(overlaysOpen(field(3, false))).toBe(true);
    expect(overlaysOpen(field(1))).toBe(true);
    expect(hudModel(field(2, false), { kind: 'select' }, false, D(0)).overlays).toBe(false);
    expect(hudModel(field(3, false), { kind: 'select' }, false, D(0)).overlays).toBe(true);
    // The Needs overlay shows the cover needs homes want at the city's rank.
    expect(overlayNeeds(field(3, false)).map((n) => n.id)).toEqual(['water', 'leisure']);
  });

  it('shows homes with a need in green, those without in grey, and what brings it in its own colours', () => {
    const city = field(2);
    const well = put(city, WELL, 15, 15);
    const near = put(city, COTTAGE, 12, 12);
    const far = put(city, COTTAGE, 26, 26);
    const bakery = put(city, BAKERY, 4, 4);
    const lens = lensOf(city, 'needs', WATER);
    expect(lens.tintOf(near)).toBe(0);
    expect(lens.tintOf(far)).toBe(1);
    expect(lens.tintOf(well)).toBe(2);
    expect(lens.tints[2]?.alpha).toBe(0);
    expect(lens.tintOf(bakery)).toBe(-1);
    expect(lens.key).toContain('water');
    // A change to the city makes a new key, so the renderer works its lists out again.
    put(city, COTTAGE, 20, 4);
    expect(lensOf(city, 'needs', WATER).key).not.toBe(lens.key);
  });

  it('tints the tiles a need reaches, with a line along the edge of the reach', () => {
    const city = field(2);
    put(city, WELL, 15, 15);
    const lens = lensOf(city, 'needs', WATER);
    const fill = new Set<string>();
    let edge = 0;
    lens.tiles?.(0, 0, 63, 63, (x0, y0, x1, y1, tint) => {
      if (tint === 3) {
        // Runs of whole tiles along a row.
        expect(y1 - y0).toBe(16);
        expect((x1 - x0) % 16).toBe(0);
        for (let x = x0; x < x1; x += 16) fill.add(`${x / 16},${y0 / 16}`);
      } else {
        expect(tint).toBe(4);
        expect(Math.min(x1 - x0, y1 - y0)).toBe(1);
        edge++;
      }
    });
    expect(fill.size).toBe(81);
    for (let y = 11; y <= 19; y++) for (let x = 11; x <= 19; x++) expect(fill.has(`${x},${y}`)).toBe(true);
    // Nine tiles along each of the four sides.
    expect(edge).toBe(36);
  });

  it('shows who gets a synergy bonus, who could, and who gives one', () => {
    const city = field(3);
    const bakery = put(city, BAKERY, 10, 10);
    const lonely = put(city, BAKERY, 24, 24);
    const farm = put(city, FARM, 13, 10);
    const mill = put(city, WINDMILL, 30, 4);
    const cottage = put(city, COTTAGE, 4, 20);
    const lens = lensOf(city, 'synergy');
    expect(lens.tintOf(bakery)).toBe(0);
    expect(lens.tintOf(lonely)).toBe(1);
    // The field helps the Bakery, but what it could get itself from a Windmill comes first, as for a Sawmill by its
    // Lumber Camps; the Windmill only gives.
    expect(lens.tintOf(farm)).toBe(1);
    expect(lens.tintOf(mill)).toBe(2);
    expect(lens.tintOf(cottage)).toBe(-1);
    expect(lens.tiles).toBeUndefined();
  });

  it('heats the ground by Beauty and shows decorations in their own colours', () => {
    const city = field(3);
    const flowers = put(city, FLOWERS, 10, 10);
    const cottage = put(city, COTTAGE, 20, 20);
    const lens = lensOf(city, 'beauty');
    expect(lens.tintOf(flowers)).toBe(BEAUTY_TINTS.length - 1);
    expect(lens.tints[lens.tintOf(flowers)]?.alpha).toBe(0);
    expect(lens.tintOf(cottage)).toBe(-1);
    const field_ = city.economy.beautyRect(0, 0, 64, 64);
    const seen = new Map<string, number>();
    lens.tiles?.(0, 0, 63, 63, (x0, y0, x1, _y1, tint) => {
      for (let x = x0; x < x1; x += 16) seen.set(`${x / 16},${y0 / 16}`, tint);
    });
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++) {
        const step = beautyStep(field_[y * 64 + x] as number);
        expect(seen.get(`${x},${y}`) ?? -1, `tile ${x}, ${y}`).toBe(step);
      }
    expect(seen.size).toBeGreaterThan(0);
  });

  it('shows what uses power, striped while power is short, and what makes it', () => {
    const city = field(3);
    const bakery = put(city, BAKERY, 10, 10);
    const cottage = put(city, COTTAGE, 20, 20);
    const short = lensOf(city, 'power');
    expect(short.tintOf(bakery)).toBe(1);
    expect(short.tints[1]?.stripe).toBeDefined();
    expect(short.tintOf(cottage)).toBe(-1);
    const turbine = put(city, TURBINE, 4, 20);
    const supplied = lensOf(city, 'power');
    expect(supplied.tintOf(bakery)).toBe(0);
    expect(supplied.tintOf(turbine)).toBe(2);
    expect(supplied.key).not.toBe(short.key);
  });

  it('colours each building by its spot on the Productivity scale', () => {
    const city = field(2);
    const eco = city.economy;
    const bakery = put(city, BAKERY, 10, 10);
    put(city, FARM, 13, 10);
    put(city, FARM, 6, 13);
    const flowers = put(city, FLOWERS, 20, 20);
    const lens = lensOf(city, 'productivity');
    expect(lens.tintOf(bakery)).toBe(productivityStep(eco.local[bakery] as number));
    expect(lens.tintOf(bakery)).toBeGreaterThan(0);
    expect(lens.tintOf(flowers)).toBe(-1);
  });

  it('pairs every colour that marks something missing with a pattern', () => {
    const city = field(3);
    const missing = [
      lensOf(city, 'needs', WATER).tints[1],
      lensOf(city, 'synergy').tints[1],
      lensOf(city, 'productivity').tints[0],
    ];
    for (const k of missing) expect(k?.stripe).toBeDefined();
  });
});

describe("the renderer's lists of a lens", () => {
  const art = buildArt();
  const sprites = buildSpriteMap(art, buildAtlas(worldAtlasInputs(art)));

  it('lists the buildings the lens is about, back to front, with their tint in the flags, and its boxes', () => {
    const city = field(2);
    const lower = put(city, COTTAGE, 4, 20);
    const upper = put(city, COTTAGE, 20, 4);
    put(city, BAKERY, 10, 10);
    const lens: Lens = {
      key: 'test',
      veil: 0.5,
      grey: 0.5,
      tints: [
        { colour: '#ff0000', alpha: 0.5 },
        { colour: '#00ff00', alpha: 1 },
      ],
      tintOf: (id) => (id === lower ? 0 : id === upper ? 1 : -1),
      tiles: (tx0, ty0, _tx1, _ty1, box) => box(tx0 * 16, ty0 * 16, tx0 * 16 + 32, ty0 * 16 + 16, 1),
    };
    const out: LensLists = { objects: new InstanceList(), boxes: [] };
    buildLens(city.world, 0, 0, sprites, lens, out);
    expect(out.objects.count).toBeGreaterThanOrEqual(2);
    const bytes = out.objects.bytes();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const flags = Array.from({ length: out.objects.count }, (_, i) => view.getUint16(i * 20 + 10, true));
    const tints = flags.map((f) => (f >> TINT_SHIFT) & 15);
    // The upper cottage stands further back, so it comes first; the bakery is not listed.
    expect(tints[0]).toBe(1);
    expect(tints[tints.length - 1]).toBe(0);
    expect(out.boxes.length).toBe(RECT_STRIDE);
    expect(out.boxes).toEqual([0, 0, 32, 16, 0, 255, 0, 255]);
    // A region the city has nothing in lists nothing but its boxes.
    buildLens(city.world, 5, 5, sprites, lens, out);
    expect(out.objects.count).toBe(0);
    expect(out.boxes.slice(0, 2)).toEqual([5 * REGION_TILES * 16, 5 * REGION_TILES * 16]);
  });
});

describe('the legend', () => {
  it('has a name, an icon and a line for every overlay', () => {
    const city = field(3);
    put(city, WELL, 15, 15);
    put(city, COTTAGE, 12, 12);
    for (const kind of OVERLAYS) {
      const l = legendModel(city, kind, 'water');
      expect(hasText(`overlay.${kind}`), kind).toBe(true);
      expect(l.icon).toBe(OVERLAY_ICONS[kind]);
      expect(l.lines.length, kind).toBeGreaterThan(0);
      expect(l.about, kind).not.toBe('');
      for (const line of l.lines) expect(!!line.swatch !== !!line.icon, `${kind}: ${line.text}`).toBe(true);
    }
    expect(art().sprites.get(`icon.${OVERLAY_ICONS.synergy}`)).toBeDefined();
    expect(art().sprites.get(`icon.${OVERLAY_ICONS.productivity}`)).toBeDefined();
  });

  it('counts the homes with the need and without it, and lets the player choose the need', () => {
    const city = field(3);
    put(city, WELL, 15, 15);
    put(city, COTTAGE, 12, 12);
    put(city, COTTAGE, 16, 12);
    put(city, COTTAGE, 26, 26);
    const l = legendModel(city, 'needs', 'water');
    expect(l.lines[0]?.count).toBe('2');
    expect(l.lines[1]?.count).toBe('1');
    expect(l.needs.map((n) => [n.id, n.on])).toEqual([
      ['water', true],
      ['leisure', false],
      ['education', false],
      ['health', false],
      ['transit', false],
    ]);
    expect(legendModel(city, 'needs', 'leisure').lines[0]?.count).toBe('0');
    expect(legendModel(city, 'needs', 'leisure').needs.find((n) => n.on)?.id).toBe('leisure');
  });

  it('says how the power stands and what it adds', () => {
    const city = field(3);
    put(city, BAKERY, 10, 10);
    put(city, TURBINE, 4, 20);
    const l = legendModel(city, 'power', '');
    expect(l.lines.map((x) => x.count)).toEqual(['1', '1']);
    expect(l.note).toContain('×2');
  });
});

let built: ReturnType<typeof buildArt> | undefined;
function art(): ReturnType<typeof buildArt> {
  built ??= buildArt();
  return built;
}
