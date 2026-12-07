// Which building is under a point of the world. As in the prototype, a building counts where its sprite has a
// pixel and anywhere on its footprint, so small sprites stay easy to hit; of several, the one drawn in front
// wins. Only the tiles a sprite can reach the point from are looked at (REACH, REACH_UP), so a click costs the
// same in a village and in a city of millions.
import type { Art } from '../art/registry';
import type { Sprite } from '../art/sprite';
import { TS } from '../core/units';
import { BUILDINGS, type BuildingDef } from '../data/buildings';
import type { World } from '../sim/world/world';
import { REACH, REACH_UP } from './regionbuild';

/** Whether a sprite drawn with its top-left corner at (left, top) has a pixel at the world point (wx, wy). */
function covers(s: Sprite, left: number, top: number, wx: number, wy: number): boolean {
  const lx = Math.floor(wx - left);
  const ly = Math.floor(wy - top);
  return lx >= 0 && ly >= 0 && lx < s.w && ly < s.h && s.p.has(lx, ly);
}

/**
 * The line a building is sorted by, in world art pixels: whatever stands lower is drawn in front of it. A flat one
 * (a field) counts a little higher, so that people at its lower edge are drawn on it.
 */
export function frontLine(world: World, id: number): number {
  const e = world.entities;
  const def = BUILDINGS[e.def[id] as number] as BuildingDef;
  return ((e.y[id] as number) + def.fh) * TS - (def.flat ? 6 : 0);
}

/** The entity id of the building at world art pixel (wx, wy), or -1. */
export function pickBuilding(world: World, art: Art, wx: number, wy: number): number {
  const e = world.entities;
  const tx0 = Math.floor((wx - REACH) / TS);
  const tx1 = Math.floor((wx + REACH) / TS);
  const ty0 = Math.floor((wy - REACH) / TS);
  const ty1 = Math.floor((wy + REACH_UP) / TS);
  const seen = new Set<number>();
  let best = -1;
  let bestSort = Number.NEGATIVE_INFINITY;
  let bestTie = Number.NEGATIVE_INFINITY;
  for (let ty = ty0; ty <= ty1; ty++)
    for (let tx = tx0; tx <= tx1; tx++) {
      const id = world.peekOccupant(tx, ty);
      if (id < 0 || seen.has(id)) continue;
      seen.add(id);
      const def = BUILDINGS[e.def[id] as number] as BuildingDef;
      const s = art.sprites.get(def.variants[(e.variant[id] as number) % def.variants.length] as string);
      if (!s) continue;
      const fx = (e.x[id] as number) * TS;
      const fy = (e.y[id] as number) * TS;
      const left = fx + (s.ax ?? 0);
      const top = fy + (s.ay ?? 0);
      let hit = wx >= fx && wx < fx + def.fw * TS && wy >= fy && wy < fy + def.fh * TS;
      hit ||= covers(s, left, top, wx, wy);
      for (const a of def.attach ?? []) {
        if (hit) break;
        const part = art.sprites.get(a.sprite);
        const at = s[a.point];
        if (part && at) hit = covers(part, left + at[0] + a.dx, top + at[1] + a.dy, wx, wy);
      }
      if (!hit) continue;
      // The same order as the depth buffer: the lower base line is in front, then the one further right.
      const sort = frontLine(world, id);
      if (sort > bestSort || (sort === bestSort && left > bestTie)) {
        best = id;
        bestSort = sort;
        bestTie = left;
      }
    }
  return best;
}
