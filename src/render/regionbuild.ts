// Turns one region of the world (64×64 tiles) into lists of sprite instances. This runs when a region first comes
// into view and again when something in it changes, never per frame; the GPU animates and sorts what it draws.
import { hexRgb } from '../core/color';
import { mod } from '../core/grid';
import { hash2 } from '../core/rng';
import { CHUNK_TILES, REGION_CHUNKS, REGION_TILES, TS } from '../core/units';
import { BUILDINGS, type BuildingDef } from '../data/buildings';
import { COVERS, coverDef, coverJoins } from '../data/covers';
import { CHUNK_AREA } from '../sim/world/chunk';
import { WATER } from '../sim/world/terrain';
import type { World } from '../sim/world/world';
import { FLAG_DETAIL, FLAG_GROW, FLAG_POP, FLAG_VARIANT, type InstanceList, POP_MS, strength } from './instances';
import { LENS_TINTS, type Lens, TINT_SHIFT } from './lens';
import { DUST, DUST_MS, PLUME, PUFF } from './particles';
import type { SpriteMap } from './spritemap';

export interface RegionLists {
  /** Roads, paths and water sparkle: flat on the ground, never overlapping, drawn without sorting. */
  flat: InstanceList;
  /** Shadow shapes. They are merged into one layer before they darken the ground. */
  shadows: InstanceList;
  /** Everything that stands: trees, lamps, buildings and their moving parts. Sorted by the depth buffer. */
  objects: InstanceList;
  /** Glows of lit windows and lamps. */
  glows: InstanceList;
  /** Traffic dots for far zoom, one per instance, in the format of the dot shader. */
  dots: InstanceList;
  /** Particle emitters: chimneys, and buildings put up a moment ago (particles.ts, EMITTER numbers each). */
  emitters: number[];
}

/**
 * How far anything in a region's lists may reach beyond the region itself, in art pixels: sideways and down
 * (wide footprints and shadows), and up (tall sprites). The renderer draws the regions within this distance of
 * the screen. tests/unit/render/regionbuild.test.ts checks every building against it.
 */
export const REACH = 64;
export const REACH_UP = 128;

// The tie-break of the sort: sprites on the same line are ordered left to right, and a building's moving
// parts (layer 1) come directly after the building itself.
const tie = (left: number, layer: number): number => (((left >> 3) & 127) << 2) | layer;

const WAVE_FPS10 = 9;
const SPEEDS = [22, 26, 30, 34, 38];
/** 1 for the cover codes cars drive on. */
const TRAFFIC = Uint8Array.from([0, ...COVERS.map((d) => (d.traffic ? 1 : 0))]);

/**
 * Fill `out` with the instances of region (rx, ry). All its chunks must exist; neighbouring chunks that do not
 * exist count as empty, which is true: a chunk without changes has no roads or paths.
 */
export function buildRegion(world: World, rx: number, ry: number, sprites: SpriteMap, out: RegionLists): void {
  out.flat.reset();
  out.shadows.reset();
  out.objects.reset();
  out.glows.reset();
  out.dots.reset();
  out.emitters.length = 0;
  const tx0 = rx * REGION_TILES;
  const ty0 = ry * REGION_TILES;

  // Cover codes of the region with a one-tile border, so masks and runs need no further lookups.
  const W = REGION_TILES + 2;
  const cover = new Uint8Array(W * W);
  for (let cj = -1; cj <= REGION_CHUNKS; cj++)
    for (let ci = -1; ci <= REGION_CHUNKS; ci++) {
      const c = world.peek(rx * REGION_CHUNKS + ci, ry * REGION_CHUNKS + cj);
      if (!c) continue;
      for (let k = 0; k < CHUNK_AREA; k++) {
        const code = c.cover[k] as number;
        if (code === 0) continue;
        const x = ci * CHUNK_TILES + (k % CHUNK_TILES) + 1;
        const y = cj * CHUNK_TILES + ((k / CHUNK_TILES) | 0) + 1;
        if (x >= 0 && y >= 0 && x < W && y < W) cover[y * W + x] = code;
      }
    }

  for (let cj = 0; cj < REGION_CHUNKS; cj++)
    for (let ci = 0; ci < REGION_CHUNKS; ci++) {
      const c = world.peek(rx * REGION_CHUNKS + ci, ry * REGION_CHUNKS + cj);
      if (!c) continue;
      for (let k = 0; k < CHUNK_AREA; k++) {
        const lx = ci * CHUNK_TILES + (k % CHUNK_TILES);
        const ly = cj * CHUNK_TILES + ((k / CHUNK_TILES) | 0);
        const tx = tx0 + lx;
        const ty = ty0 + ly;
        const px = lx * TS;
        const py = ly * TS;

        if (c.terr[k] === WATER) {
          // Sparkle on 22% of the water tiles: five frames in a cycle of seven steps, each tile at its own phase.
          const h = hash2(tx, ty, 9);
          if (h < 0.22) {
            const phase = (((h * 40) % 7) / 7) * 256;
            out.flat.push(
              px + (((h * 977) % 8) | 0),
              py + (((h * 331) % 13) | 0),
              0,
              0,
              sprites.wave,
              FLAG_DETAIL,
              5,
              7,
              WAVE_FPS10,
              phase,
            );
          }
          continue;
        }

        const r = (ly + 1) * W + lx + 1;
        const code = cover[r] as number;
        if (code) {
          const m =
            (coverJoins(code, cover[r - W] as number) ? 1 : 0) |
            (coverJoins(code, cover[r + 1] as number) ? 2 : 0) |
            (coverJoins(code, cover[r + W] as number) ? 4 : 0) |
            (coverJoins(code, cover[r - 1] as number) ? 8 : 0);
          const tiles = sprites.cover[code];
          if (tiles) out.flat.push(px, py, 0, 0, tiles[m] as number);
          // A lamp on every fourth tile of a straight street.
          if (coverDef(code)?.lamps && (m === 5 || m === 10) && mod(tx * 3 + ty * 5, 4) === 0) {
            const lampX = m === 5 ? px + 1 : px + 8;
            const lampY = m === 5 ? py + 9 : py + 2;
            const lamp = sprites.lamp;
            out.objects.push(lampX, lampY, lampY, tie(lampX - lamp.ax, 0), lamp.sprite, FLAG_DETAIL);
            out.shadows.push(lampX, lampY, 0, 0, lamp.shadow, FLAG_DETAIL);
            out.glows.push(lampX - lamp.ax + 3, lampY - lamp.ay + 4, 0, 0, sprites.glowM, FLAG_DETAIL | strength(0.7));
          }
          continue;
        }

        const n = c.nature[k] as number;
        if (n) {
          const look = sprites.nature[n];
          if (!look) continue;
          const wx = px + 8 + (((hash2(tx, ty, 14) * 7) | 0) - 3);
          const wy = py + 13 + ((hash2(tx, ty, 15) * 3) | 0);
          out.objects.push(wx, wy, wy, tie(wx - look.ax, 0), look.sprite);
          // As in the reference, the shadows of trees, bushes and rocks are left out at zoom 1.
          out.shadows.push(wx, wy, 0, 0, look.shadow, FLAG_DETAIL);
        }
      }
    }

  const e = world.entities;
  for (const id of world.entitiesIn(rx, ry)) {
    const defIndex = e.def[id] as number;
    const def = BUILDINGS[defIndex] as BuildingDef;
    const looks = sprites.buildings[defIndex] as (typeof sprites.buildings)[number];
    const look = looks[(e.variant[id] as number) % looks.length] as (typeof looks)[number];
    const px = ((e.x[id] as number) - tx0) * TS;
    const py = ((e.y[id] as number) - ty0) * TS;
    const born = e.born[id] as number;
    const variant = id & 1;
    pushBuilding(world, id, tx0, ty0, sprites, out.objects);
    if (look.shadow >= 0) out.shadows.push(px, py, 0, 0, look.shadow);
    if (def.smoke && look.smoke) {
      const sx = px + look.smoke[0];
      const sy = py + look.smoke[1];
      const seed = (hash2(tx0 * TS + sx, ty0 * TS + sy, 60) * 0x7fffffff) | 0;
      out.emitters.push(def.smoke === 'plume' ? PLUME : PUFF, sx, sy, seed, 0);
    }
    // A building put up a moment ago throws up dust (one that was loaded or generated was born at -Infinity).
    if (world.now - born < DUST_MS) out.emitters.push(DUST, px, py + def.fh * TS, def.fw * TS, born);
    const lights = look.lights?.[variant];
    if (lights) {
      const sx = px + look.x;
      const sy = py + look.y;
      if (lights.many)
        for (let q = 0; q < 3; q++)
          out.glows.push(
            Math.floor(sx + look.w / 2),
            Math.floor(sy + look.h * (0.3 + q * 0.26)),
            0,
            0,
            sprites.glowL,
            strength(0.34),
          );
      else
        for (const [lx, ly] of lights.points)
          out.glows.push(sx + Math.round(lx), sy + Math.round(ly), 0, 0, sprites.glowS, strength(0.5));
    }
  }

  // Traffic for far zoom: dots along every straight run of a cover that cars drive on, one lane each way.
  const runs = (vertical: boolean): void => {
    for (let a = 0; a < REGION_TILES; a++) {
      let start = -1;
      for (let b = 0; b <= REGION_TILES; b++) {
        const on =
          b < REGION_TILES && TRAFFIC[cover[vertical ? (b + 1) * W + a + 1 : (a + 1) * W + b + 1] as number] === 1;
        if (on && start < 0) start = b;
        if (on || start < 0) continue;
        const len = b - start;
        if (len >= 3) {
          const count = Math.max(1, Math.round(len / 7));
          for (let lane = 0; lane < 2; lane++)
            for (let i = 0; i < count; i++) {
              const h = hash2(tx0 + a * 64 + start, ty0 + i * 2 + lane, vertical ? 21 : 22);
              // Drive on the right: eastbound and northbound cars keep to the far side of the centre line.
              const side = (vertical ? lane === 0 : lane === 1) ? 9 : 4;
              const x = vertical ? a * TS + side : start * TS;
              const y = vertical ? start * TS : a * TS + side;
              const dir = (vertical ? 2 : 0) + lane;
              out.dots.push(x, y, len * TS, dir, 0, 0, SPEEDS[(h * 5) | 0] as number, (h * 4099) & 255, (h * 131) & 7);
            }
        }
        start = -1;
      }
    }
  };
  runs(false);
  runs(true);
}

/**
 * Put a building's sprite and its moving parts into `objects` as a region's lists draw it. A lens draws the same
 * instances again, so that the depth test lets through exactly what the scene shows of the building; `flags` go
 * on each of them (a lens's tint).
 */
export function pushBuilding(
  world: World,
  id: number,
  tx0: number,
  ty0: number,
  sprites: SpriteMap,
  objects: InstanceList,
  flags = 0,
): void {
  const e = world.entities;
  const defIndex = e.def[id] as number;
  const def = BUILDINGS[defIndex] as BuildingDef;
  const looks = sprites.buildings[defIndex] as (typeof sprites.buildings)[number];
  const look = looks[(e.variant[id] as number) % looks.length] as (typeof looks)[number];
  const px = ((e.x[id] as number) - tx0) * TS;
  const py = ((e.y[id] as number) - ty0) * TS;
  const sort = py + def.fh * TS - (def.flat ? 6 : 0);
  const born = e.born[id] as number;
  const variant = id & 1;
  // Only a building put up a moment ago bounces into place; a later rebuild of its region must not start it again.
  const pop = world.now - born < POP_MS;
  const anim = def.anim;
  const grow = def.grow;
  if (grow) {
    // A crop is drawn at its growth stage, which the GPU works out from when it was planted. Only the place in
    // the growth cycle matters, so the latest time with the same place goes in: it keeps the difference small
    // for the GPU's 32-bit clock. It is a whole number of cycles after the planting, so it stays a whole
    // millisecond and the GPU sees exactly the stage the economy does.
    const planted = e.planted[id] as number;
    const cycle = grow.frames * grow.stageSeconds * 1000;
    const sown = Number.isFinite(planted)
      ? planted + Math.floor(Math.max(0, world.now - planted) / cycle) * cycle
      : Math.floor(world.now);
    objects.push(
      px,
      py,
      sort,
      tie(px + look.x, 0),
      look.sprite,
      (variant * FLAG_VARIANT) | FLAG_GROW | (pop ? FLAG_POP : 0) | flags,
      grow.frames,
      grow.stageSeconds,
      0,
      0,
      sown,
    );
  } else
    objects.push(
      px,
      py,
      sort,
      tie(px + look.x, 0),
      look.sprite,
      (variant * FLAG_VARIANT) | (pop ? FLAG_POP : 0) | flags,
      anim?.frames ?? 0,
      anim?.frames ?? 0,
      (anim?.fps ?? 0) * 10,
      0,
      pop ? born : 0,
    );
  for (const a of look.attach)
    objects.push(
      px + a.x,
      py + a.y,
      sort,
      tie(px + look.x, 1),
      a.sprite,
      flags,
      a.frames,
      a.frames,
      a.fps10,
      (id * 67) & 255,
    );
}

/** What a lens draws of a region: buildings again with their tint, and tinted boxes (RECT_STRIDE numbers each). */
export interface LensLists {
  objects: InstanceList;
  boxes: number[];
}

/**
 * Fill `out` with what `lens` shows of region (rx, ry): the buildings it is about, back to front, for far zoom,
 * where nothing sorts them, and the boxes it tints. Like the region's own lists it is built when the region or the
 * lens changes, never per frame.
 */
export function buildLens(world: World, rx: number, ry: number, sprites: SpriteMap, lens: Lens, out: LensLists): void {
  out.objects.reset();
  out.boxes.length = 0;
  const tx0 = rx * REGION_TILES;
  const ty0 = ry * REGION_TILES;
  const e = world.entities;
  const shown: number[] = [];
  const tints: number[] = [];
  for (const id of world.entitiesIn(rx, ry)) {
    const tint = lens.tintOf(id);
    if (tint < 0 || tint >= LENS_TINTS) continue;
    shown.push(id);
    tints[id] = tint;
  }
  const bottom = (id: number): number => (e.y[id] as number) + (BUILDINGS[e.def[id] as number] as BuildingDef).fh;
  shown.sort((a, b) => bottom(a) - bottom(b) || (e.x[a] as number) - (e.x[b] as number));
  for (const id of shown) pushBuilding(world, id, tx0, ty0, sprites, out.objects, (tints[id] as number) << TINT_SHIFT);
  if (!lens.tiles) return;
  const rgba = lens.tints.map((k) => [...hexRgb(k.colour), Math.round(Math.min(1, Math.max(0, k.alpha)) * 255)]);
  lens.tiles(tx0, ty0, tx0 + REGION_TILES - 1, ty0 + REGION_TILES - 1, (x0, y0, x1, y1, tint) => {
    const c = rgba[tint];
    if (c) out.boxes.push(x0, y0, x1, y1, c[0] as number, c[1] as number, c[2] as number, c[3] as number);
  });
}
