import { describe, expect, it } from 'vitest';
import { D } from '../../../src/core/decimal';
import { buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { MATERIALS } from '../../../src/data/materials';
import { MemoryStore } from '../../../src/platform/storage';
import { readCareer, writeCareer } from '../../../src/save/codec';
import { gzip, type Packer, packInPlace } from '../../../src/save/compress';
import { decodeDoc, encodeDoc, isContainer, type SaveDoc, SaveError } from '../../../src/save/format';
import { CURRENT_VERSION, migrate } from '../../../src/save/migrate';
import { KEPT, packCareer, SaveSlots, unpackCareer } from '../../../src/save/slots';
import { bulldoze, buy, lay, lStroke, pickVariant, place } from '../../../src/sim/actions';
import { type Career, currentCity, newCareer } from '../../../src/sim/career';
import { City, foundCity } from '../../../src/sim/city';
import { NATURE_TREE_FIRST } from '../../../src/sim/world/terrain';

/** A small town built the way a player builds: with the actions, then a couple of minutes of play. */
function town(seed = 77): Career {
  const city = foundCity({ seed, id: 'city-1', created: 1000 });
  const ok = (r: unknown): void => {
    if (typeof r === 'string') throw new Error(r);
  };
  city.economy.setRank(6);
  city.economy.coins = D(1e6);
  ok(place(city, buildingIndex('home.cottage'), 3, 3, 2));
  ok(place(city, buildingIndex('industry.farm-field'), -10, 4, 2));
  ok(lay(city, coverCode('road.asphalt'), lStroke(-4, 6, 12, 9)));
  ok(lay(city, coverCode('path.gravel'), lStroke(4, 7, 4, 12)));
  ok(buy(city, 2, 0));
  // Not for sale yet: put up the way a test scene does.
  city.world.place(buildingIndex('home.glass-tower'), 6, 2, 1);
  city.world.place(buildingIndex('power.wind-turbine'), 26, 2, 0);
  city.world.setNature(14, 14, NATURE_TREE_FIRST + 2);
  city.world.setNature(15, 14, NATURE_TREE_FIRST);
  ok(bulldoze(city, 15, 14));
  expect(city.economy.buyUpgrade('home.cottage.1')).toBeNull();
  city.advance(123_400);
  city.day = 0.62;
  city.view = { x: 40.5, y: -12, zoom: 3 };
  city.lastPlayed = Date.UTC(2026, 11, 6, 18, 30, 15, 250);
  city.random.variants.next();
  return newCareer(city, { id: 'career-1', created: 900 });
}

/** Everything a save must keep, as plain data. */
function snapshot(city: City): unknown {
  const e = city.world.entities;
  const buildings: number[][] = [];
  for (let id = 0; id < e.span; id++)
    if (e.alive(id))
      buildings.push([
        e.def[id] as number,
        e.x[id] as number,
        e.y[id] as number,
        e.variant[id] as number,
        e.cond[id] as number,
        Number.isNaN(e.planted[id]) ? -1 : (e.planted[id] as number),
      ]);
  const eco = city.economy;
  buildings.sort((a, b) => a.join(',').localeCompare(b.join(',')));
  const ground = [...city.world.editedChunks()]
    .map((c) => [c.cx, c.cy, Array.from(c.cover).join(''), Array.from(c.nature).join(',')])
    .sort((a, b) => String(a).localeCompare(String(b)));
  return {
    id: city.id,
    name: city.name,
    seed: city.seed,
    theme: city.theme,
    created: city.created,
    playMs: city.playMs,
    lastPlayed: city.lastPlayed,
    day: city.day,
    view: city.view,
    now: city.world.now,
    random: [city.random.variants.state, city.random.bubbles.state],
    economy: {
      coins: eco.coins.toString(),
      earned: eco.earned.toString(),
      materials: MATERIALS.map((m) => eco.stockpile.get(m).toString()),
      rank: eco.rank,
      upgrades: [...eco.upgrades].sort(),
      population: eco.population,
      count: Array.from(eco.count),
      income: eco.income().toString(),
    },
    plots: [...city.land.plots()].map(String).sort(),
    bought: city.land.bought,
    buildings,
    ground,
  };
}

const roundTrip = (career: Career): Career => readCareer(decodeDoc(encodeDoc(writeCareer(career, 5)))).career;

describe('the save format', () => {
  it('brings a town back exactly: buildings, roads, paths, felled trees, land, time, view, random state, economy', () => {
    const career = town();
    const eco = currentCity(career).economy;
    // The town has earned coins and stored Food in its two minutes, so there is an economy to keep.
    expect([eco.earned.gt(0), eco.stockpile.get('food').gt(0), eco.population]).toEqual([true, true, 4 + 150]);
    const back = roundTrip(career);
    expect(back.id).toBe('career-1');
    expect(back.created).toBe(900);
    expect(snapshot(currentCity(back))).toEqual(snapshot(currentCity(career)));
    // The random stream carries on with the very numbers it would have drawn.
    const def = { variants: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] } as unknown as Parameters<typeof pickVariant>[1];
    const a = Array.from({ length: 5 }, () => pickVariant(currentCity(career), def));
    const b = Array.from({ length: 5 }, () => pickVariant(currentCity(back), def));
    expect(b).toEqual(a);
  });

  it('packs with gzip and reads it back', async () => {
    const career = town();
    const file = await packCareer(career, packInPlace);
    expect([file[0], file[1]]).toEqual([0x1f, 0x8b]);
    const { career: back, lost } = await unpackCareer(file, packInPlace);
    expect(lost).toBe(0);
    expect(snapshot(currentCity(back))).toEqual(snapshot(currentCity(career)));
  });

  it('never saves a test city', () => {
    expect(() => writeCareer(newCareer(new City({ seed: 1, test: true })), 0)).toThrow();
  });

  it('refuses what is not a save, and says so for a damaged one', async () => {
    const bytes = encodeDoc(writeCareer(town(), 5));
    expect(isContainer(bytes)).toBe(true);
    const problem = async (b: Uint8Array): Promise<string> => {
      try {
        await unpackCareer(b, packInPlace);
        return 'loaded';
      } catch (e) {
        return e instanceof SaveError ? e.problem : String(e);
      }
    };
    expect(await problem(new TextEncoder().encode('Dear mayor, this is a letter.'))).toBe('not-a-save');
    expect(await problem(bytes.subarray(0, bytes.length - 40))).toBe('damaged');
    expect(await problem((await gzip(bytes)).subarray(0, 60))).toBe('damaged');
    // A building type this game does not know.
    const doc = decodeDoc(bytes);
    const data = structuredClone(doc.data) as { cities: { buildings: { defs: string[] } }[] };
    (data.cities[0] as { buildings: { defs: string[] } }).buildings.defs[0] = 'home.castle';
    expect(await problem(encodeDoc({ ...doc, data }))).toBe('damaged');
    // A block of the wrong size.
    const short = { ...doc, blocks: doc.blocks.map((b, i) => (i === 3 ? b.subarray(4) : b)) };
    expect(await problem(encodeDoc(short))).toBe('damaged');
  });
});

describe('migrations', () => {
  const doc = (version: number): SaveDoc => ({ version, data: { steps: [] as number[] }, blocks: [] });
  const step =
    (from: number) =>
    (d: SaveDoc): SaveDoc => ({
      version: from + 1,
      data: { steps: [...(d.data as { steps: number[] }).steps, from] },
      blocks: d.blocks,
    });

  it('run one after the other up to the current version', () => {
    const done = migrate(doc(1), { 1: step(1), 2: step(2) }, 3);
    expect(done.version).toBe(3);
    expect(done.data).toEqual({ steps: [1, 2] });
    expect(migrate(doc(3), {}, 3).version).toBe(3);
  });

  it('refuse a save from a newer game and one older than every migration', () => {
    const problem = (fn: () => unknown): string => {
      try {
        fn();
        return 'migrated';
      } catch (e) {
        return e instanceof SaveError ? e.problem : String(e);
      }
    };
    expect(problem(() => migrate(doc(CURRENT_VERSION + 1)))).toBe('newer');
    expect(problem(() => migrate(doc(1), { 2: step(2) }, 3))).toBe('older');
    expect(CURRENT_VERSION).toBe(4);
  });
});

describe('save slots', () => {
  it('keep the last three saves of a slot and load the newest', async () => {
    const store = new MemoryStore();
    const slots = await SaveSlots.open(store, packInPlace);
    expect(slots.list()).toEqual([null, null, null]);
    expect(slots.last).toBe(0);
    expect(await slots.load(1)).toBeNull();

    const career = town();
    const city = currentCity(career);
    for (let i = 1; i <= 4; i++) {
      city.playMs = i * 1000;
      await slots.save(2, career);
      await new Promise((r) => setTimeout(r, 2));
    }
    expect([...store.records.keys()].filter((k) => k.startsWith('slot2.')).length).toBe(KEPT);
    expect(slots.last).toBe(2);
    expect(slots.list()[1]).toMatchObject({ city: city.name, playMs: 4000, buildings: city.world.entities.count });
    const loaded = await slots.load(2);
    expect(loaded?.older).toBe(0);
    expect(currentCity(loaded?.career as Career).playMs).toBe(4000);

    // The index survives a new start, and a lost index is rebuilt from the saves themselves.
    expect((await SaveSlots.open(store, packInPlace)).list()).toEqual(slots.list());
    store.records.delete('meta');
    const rebuilt = await SaveSlots.open(store, packInPlace);
    expect(rebuilt.last).toBe(2);
    expect(rebuilt.list()[1]?.playMs).toBe(4000);
  });

  it('fall back to the save before when the newest cannot be read', async () => {
    const store = new MemoryStore();
    const slots = await SaveSlots.open(store, packInPlace);
    const career = town();
    currentCity(career).playMs = 1;
    await slots.save(1, career);
    await new Promise((r) => setTimeout(r, 2));
    currentCity(career).playMs = 2;
    await slots.save(1, career);
    store.records.set('slot1.1', new Uint8Array([0x1f, 0x8b, 8, 0, 1, 2, 3]));
    const loaded = await slots.load(1);
    expect(loaded?.older).toBe(1);
    expect(currentCity(loaded?.career as Career).playMs).toBe(1);

    // Another city in the same slot never falls back to the one before it.
    await new Promise((r) => setTimeout(r, 2));
    await slots.save(1, newCareer(currentCity(town(78)), { id: 'career-2' }));
    store.records.set('slot1.2', new Uint8Array([0x1f, 0x8b, 8, 0, 1, 2, 3]));
    await expect(slots.load(1)).rejects.toMatchObject({ problem: 'damaged' });
  });

  it('store a closing save unpacked at once, and drop a slower older save that finishes after it', async () => {
    const store = new MemoryStore();
    let release: () => void = () => undefined;
    const slow: Packer = {
      gzip: (b) =>
        new Promise((resolve) => {
          release = () => void gzip(b).then(resolve);
        }),
      gunzip: packInPlace.gunzip,
    };
    const slots = await SaveSlots.open(store, slow);
    const career = town();
    currentCity(career).playMs = 1;
    const first = slots.save(1, career);
    currentCity(career).playMs = 2;
    await slots.save(1, career, true);
    expect(isContainer(store.records.get('slot1.0') as Uint8Array)).toBe(true);
    release();
    await first;
    expect([...store.records.keys()].filter((k) => k.startsWith('slot1.'))).toEqual(['slot1.0']);
    expect(currentCity((await slots.load(1))?.career as Career).playMs).toBe(2);
  });

  it('wipe a slot, give its newest save as a file, and refuse to play a save from a newer game', async () => {
    const store = new MemoryStore();
    const slots = await SaveSlots.open(store, packInPlace);
    const career = town();
    await slots.save(1, career, true);
    const file = await slots.file(1);
    expect([file?.[0], file?.[1]]).toEqual([0x1f, 0x8b]);
    expect(snapshot(currentCity((await unpackCareer(file as Uint8Array, packInPlace)).career))).toEqual(
      snapshot(currentCity(career)),
    );
    await slots.wipe(1);
    expect(slots.list()[0]).toBeNull();
    expect([...store.records.keys()]).toEqual(['meta']);

    await slots.save(3, career);
    const meta = store.records.get('meta') as { slots: { version: number }[][] };
    (meta.slots[2]?.[0] as { version: number }).version = CURRENT_VERSION + 1;
    const reopened = await SaveSlots.open(store, packInPlace);
    await expect(reopened.load(3)).rejects.toMatchObject({ problem: 'newer' });
  });
});
