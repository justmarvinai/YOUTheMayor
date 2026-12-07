// The save format: a career and its cities as data and blocks (format.ts). Buildings and road types are named by
// id through tables in the save, so the lists in src/data may grow and change order without breaking a save.
// Everything read back is checked, because a save file can come from anywhere. Older versions are brought up to
// this one by migrate.ts before they get here.
//
// What a city stores: its identity and seed, the time played and of day, where the camera was, its random
// streams, its land, every building (top-left tile, type, look, condition, when a field was planted), every chunk
// whose ground the player changed (cover and nature), and its economy (coins, Food, rank, upgrades). All other
// land comes back from the seed, and everything the economy works out (counts, multipliers) from the buildings.
//
// Version 2 (milestone M4) added the economy and the planting times. A farm field's look became its crop: version
// 1 counted its growth stages as looks. Version 3 (also M4) added when each city was last played, for idle income.

import { type Decimal, decimalFromSave, decimalToSave } from '../core/decimal';
import { MAX_CELL } from '../core/grid';
import { CHUNK_TILES } from '../core/units';
import { BUILDINGS, type BuildingDef, buildingIndex } from '../data/buildings';
import { COVERS, coverCode } from '../data/covers';
import { isMaterial, MATERIALS } from '../data/materials';
import { RANKS } from '../data/ranks';
import { upgradeDef } from '../data/upgrades';
import type { Career } from '../sim/career';
import { City } from '../sim/city';
import { CHUNK_AREA } from '../sim/world/chunk';
import { NATURE_ROCK } from '../sim/world/terrain';
import { blockAs, bytesOf, type SaveDoc, SaveError } from './format';

/** The version of the save format this file reads and writes. */
export const VERSION_4 = 4;

interface CityData {
  id: string;
  name: string;
  seed: number;
  theme: string;
  created: number;
  playMs: number;
  /** When the city was last played, in milliseconds since 1970; 0 if never. Time away is counted from it. */
  lastPlayed: number;
  day: number;
  view: { x: number; y: number; zoom: number } | null;
  random: { variants: number; bubbles: number };
  /** `materials` holds what the stockpile has of each material, by id; a material it has none of is left out. */
  economy: { coins: string; earned: string; rank: number; upgrades: string[]; materials: Record<string, string> };
  /** Owned plots: a block of px, py pairs. */
  land: { bought: number; count: number; plots: number };
  /**
   * One block per column. `def` indexes `defs`, the building ids of the game that wrote the save. `planted` is the
   * world time a field was planted (NaN for buildings that do not grow); the world's clock is the time played.
   */
  buildings: {
    count: number;
    defs: string[];
    x: number;
    y: number;
    def: number;
    variant: number;
    cond: number;
    planted: number;
  };
  /** Changed chunks: a block of x and one of y coordinates, then cover and nature, chunk after chunk. */
  ground: {
    count: number;
    chunkTiles: number;
    covers: string[];
    cx: number;
    cy: number;
    cover: number;
    nature: number;
  };
}

interface CareerData {
  id: string;
  created: number;
  /** When the save was written, in milliseconds since 1970. */
  saved: number;
  current: number;
  cities: CityData[];
}

/** The largest tile coordinate a save may hold: where chunk coordinates end (src/core/grid.ts). */
const MAX_TILE = MAX_CELL * CHUNK_TILES;

// ── writing ─────────────────────────────────────────────────────────────────────────────

export function writeCareer(career: Career, saved: number): SaveDoc {
  const blocks: Uint8Array[] = [];
  const add = (a: ArrayBufferView): number => blocks.push(bytesOf(a)) - 1;
  const data: CareerData = {
    id: career.id,
    created: career.created,
    saved,
    current: career.current,
    cities: career.cities.map((city) => writeCity(city, add)),
  };
  return { version: VERSION_4, data, blocks };
}

function writeCity(city: City, add: (a: ArrayBufferView) => number): CityData {
  if (city.test) throw new Error('A test city is never saved');
  const plots: number[] = [];
  for (const [px, py] of city.land.plots()) plots.push(px, py);

  const e = city.world.entities;
  const n = e.count;
  const x = new Int32Array(n);
  const y = new Int32Array(n);
  const def = new Uint16Array(n);
  const variant = new Uint8Array(n);
  const cond = new Uint8Array(n);
  const planted = new Float64Array(n);
  let k = 0;
  for (let id = 0; id < e.span; id++) {
    if (!e.alive(id)) continue;
    x[k] = e.x[id] as number;
    y[k] = e.y[id] as number;
    def[k] = e.def[id] as number;
    variant[k] = e.variant[id] as number;
    cond[k] = e.cond[id] as number;
    planted[k] = e.planted[id] as number;
    k++;
  }
  const eco = city.economy;

  const chunks = [...city.world.editedChunks()];
  const m = chunks.length;
  const cx = new Int32Array(m);
  const cy = new Int32Array(m);
  const cover = new Uint8Array(m * CHUNK_AREA);
  const nature = new Uint8Array(m * CHUNK_AREA);
  chunks.forEach((c, i) => {
    cx[i] = c.cx;
    cy[i] = c.cy;
    cover.set(c.cover, i * CHUNK_AREA);
    nature.set(c.nature, i * CHUNK_AREA);
  });

  return {
    id: city.id,
    name: city.name,
    seed: city.seed,
    theme: city.theme,
    created: city.created,
    playMs: city.playMs,
    lastPlayed: city.lastPlayed,
    day: city.day,
    view: city.view ? { x: city.view.x, y: city.view.y, zoom: city.view.zoom } : null,
    random: { variants: city.random.variants.state, bubbles: city.random.bubbles.state },
    economy: {
      coins: decimalToSave(eco.coins),
      earned: decimalToSave(eco.earned),
      rank: eco.rank,
      upgrades: [...eco.upgrades],
      materials: Object.fromEntries(
        MATERIALS.filter((m) => eco.stockpile.get(m).gt(0)).map((m) => [m, decimalToSave(eco.stockpile.get(m))]),
      ),
    },
    land: { bought: city.land.bought, count: plots.length / 2, plots: add(Int32Array.from(plots)) },
    buildings: {
      count: n,
      defs: BUILDINGS.map((d) => d.id),
      x: add(x),
      y: add(y),
      def: add(def),
      variant: add(variant),
      cond: add(cond),
      planted: add(planted),
    },
    ground: {
      count: m,
      chunkTiles: CHUNK_TILES,
      // A chunk stores cover codes, which are positions in COVERS counted from 1: this table names them.
      covers: COVERS.map((d) => d.id),
      cx: add(cx),
      cy: add(cy),
      cover: add(cover),
      nature: add(nature),
    },
  };
}

// ── reading ─────────────────────────────────────────────────────────────────────────────

const bad = (what: string): SaveError => new SaveError('damaged', what);

function obj(v: unknown, what: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw bad(what);
  return v as Record<string, unknown>;
}

function list(v: unknown, what: string): unknown[] {
  if (!Array.isArray(v)) throw bad(what);
  return v;
}

function num(v: unknown, what: string, lo = Number.NEGATIVE_INFINITY, hi = Number.POSITIVE_INFINITY): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) throw bad(what);
  return v;
}

function int(v: unknown, what: string, lo = Number.MIN_SAFE_INTEGER, hi = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isInteger(v)) throw bad(what);
  return num(v, what, lo, hi);
}

function str(v: unknown, what: string, max = 200): string {
  if (typeof v !== 'string' || v.length > max) throw bad(what);
  return v;
}

export interface ReadCareer {
  career: Career;
  /** When the save was written, in milliseconds since 1970. */
  saved: number;
  /** Buildings that could not be put back because another stood in the way. Zero for any save the game wrote. */
  lost: number;
}

export function readCareer(doc: SaveDoc): ReadCareer {
  if (doc.version !== VERSION_4) throw bad(`version ${doc.version}`);
  const d = obj(doc.data, 'career');
  let lost = 0;
  const cities = list(d.cities, 'cities').map((c, i) => {
    const r = readCity(obj(c, `city ${i}`), doc.blocks);
    lost += r.lost;
    return r.city;
  });
  if (cities.length === 0) throw bad('no city');
  const career: Career = {
    id: str(d.id, 'career id', 64),
    created: num(d.created, 'career created'),
    cities,
    current: int(d.current, 'current city', 0, cities.length - 1),
  };
  return { career, saved: num(d.saved, 'saved'), lost };
}

function readCity(c: Record<string, unknown>, blocks: readonly Uint8Array[]): { city: City; lost: number } {
  const block = (v: unknown, what: string): Uint8Array | undefined => blocks[int(v, what, 0, blocks.length - 1)];
  const city = new City({
    seed: int(c.seed, 'seed', -(2 ** 31), 2 ** 31 - 1),
    id: str(c.id, 'city id', 64),
    name: str(c.name, 'city name', 64),
    theme: str(c.theme, 'theme', 32),
    created: num(c.created, 'city created'),
  });
  city.playMs = num(c.playMs, 'time played', 0);
  // The world's clock is the time played, so planting times stay true from one visit to the next.
  city.world.now = city.playMs;
  city.lastPlayed = num(c.lastPlayed, 'last played', 0);
  city.day = num(c.day, 'time of day', 0, 1);
  if (c.view !== null && c.view !== undefined) {
    const v = obj(c.view, 'view');
    const far = MAX_TILE * 16;
    city.view = { x: num(v.x, 'view', -far, far), y: num(v.y, 'view', -far, far), zoom: num(v.zoom, 'zoom', 0, 64) };
  }
  const random = obj(c.random, 'random');
  city.random.variants.state = int(random.variants, 'random', -(2 ** 31), 2 ** 31 - 1);
  city.random.bubbles.state = int(random.bubbles, 'random', -(2 ** 31), 2 ** 31 - 1);
  // The economy works itself out once, after everything stands again.
  city.economy.suspend();

  // The ground first, then what stands on it.
  const g = obj(c.ground, 'ground');
  const chunks = int(g.count, 'chunks', 0);
  if (g.chunkTiles !== CHUNK_TILES) throw bad('chunk size');
  const covers = list(g.covers, 'road types').map((id, i) => {
    try {
      return coverCode(str(id, `road type ${i}`, 64));
    } catch {
      throw bad(`road type ${String(id)}`);
    }
  });
  const cx = blockAs(block(g.cx, 'chunk x'), Int32Array, chunks);
  const cy = blockAs(block(g.cy, 'chunk y'), Int32Array, chunks);
  const cover = blockAs(block(g.cover, 'cover'), Uint8Array, chunks * CHUNK_AREA);
  const nature = blockAs(block(g.nature, 'nature'), Uint8Array, chunks * CHUNK_AREA);
  const coverHere = new Uint8Array(CHUNK_AREA);
  for (let i = 0; i < chunks; i++) {
    const x = cx[i] as number;
    const y = cy[i] as number;
    if (Math.abs(x) > MAX_CELL || Math.abs(y) > MAX_CELL) throw bad('chunk position');
    const at = i * CHUNK_AREA;
    for (let k = 0; k < CHUNK_AREA; k++) {
      const code = cover[at + k] as number;
      if (code > covers.length) throw bad('cover code');
      coverHere[k] = code === 0 ? 0 : (covers[code - 1] as number);
      if ((nature[at + k] as number) > NATURE_ROCK) throw bad('nature code');
    }
    city.world.restoreChunk(x, y, coverHere, nature.subarray(at, at + CHUNK_AREA));
  }

  const b = obj(c.buildings, 'buildings');
  const count = int(b.count, 'building count', 0);
  const defs = list(b.defs, 'building types').map((id, i) => {
    try {
      return buildingIndex(str(id, `building type ${i}`, 64));
    } catch {
      throw bad(`building type ${String(id)}`);
    }
  });
  const bx = blockAs(block(b.x, 'building x'), Int32Array, count);
  const by = blockAs(block(b.y, 'building y'), Int32Array, count);
  const def = blockAs(block(b.def, 'building type'), Uint16Array, count);
  const variant = blockAs(block(b.variant, 'look'), Uint8Array, count);
  const cond = blockAs(block(b.cond, 'condition'), Uint8Array, count);
  const planted = blockAs(block(b.planted, 'planted'), Float64Array, count);
  const e = city.world.entities;
  let lost = 0;
  for (let i = 0; i < count; i++) {
    const x = bx[i] as number;
    const y = by[i] as number;
    const d = def[i] as number;
    if (Math.abs(x) > MAX_TILE || Math.abs(y) > MAX_TILE || d >= defs.length) throw bad('building');
    const index = defs[d] as number;
    const bdef = BUILDINGS[index] as BuildingDef;
    const id = city.world.restore(index, x, y, (variant[i] as number) % bdef.variants.length, cond[i] as number);
    if (id < 0) {
      lost++;
      continue;
    }
    // A field without a valid planting time (a save from before fields grew) gets one when the economy rebuilds.
    const p = planted[i] as number;
    if (bdef.grow && Number.isFinite(p) && p <= city.world.now) e.planted[id] = Math.floor(p);
  }

  const land = obj(c.land, 'land');
  const plots = int(land.count, 'plot count', 0);
  const p = blockAs(block(land.plots, 'plots'), Int32Array, plots * 2);
  for (let i = 0; i < plots; i++) {
    const px = p[i * 2] as number;
    const py = p[i * 2 + 1] as number;
    if (Math.abs(px) > MAX_CELL || Math.abs(py) > MAX_CELL) throw bad('plot');
    city.land.grant(px, py);
  }
  city.land.bought = int(land.bought, 'plots bought', 0);

  const eco = city.economy;
  const money = obj(c.economy, 'economy');
  const amount = (v: unknown, what: string): Decimal => {
    const d = decimalFromSave(v);
    if (!d || d.lt(0)) throw bad(what);
    return d;
  };
  eco.coins = amount(money.coins, 'coins');
  eco.earned = amount(money.earned, 'coins earned');
  // A material this game does not know is left out.
  for (const [id, v] of Object.entries(obj(money.materials, 'materials')))
    if (isMaterial(id)) eco.stockpile.set(id, amount(v, id));
  eco.setRank(int(money.rank, 'rank', 1, RANKS.length));
  for (const id of list(money.upgrades, 'upgrades')) {
    // An upgrade this game does not know (from a newer one) is left out; the coins it cost are not refunded.
    const u = upgradeDef(str(id, 'upgrade', 64));
    if (u) eco.applyUpgrade(u);
  }
  eco.rebuild();
  eco.attend(city.world.now);
  return { city, lost };
}
