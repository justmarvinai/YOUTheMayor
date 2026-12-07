// Rules from the art bible that can be checked by a machine, applied to every sprite in the registry.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildArt, SPRITE_ID } from '../../../src/art/registry';
import { FLEET_LOOKS, VEHICLE_SIZE } from '../../../src/art/sprites/fleet';
import { FOLK_TALL } from '../../../src/art/sprites/folk';
import { TS } from '../../../src/core/units';
import { BUILDINGS, DECOR_GROUPS } from '../../../src/data/buildings';
import { COVERS } from '../../../src/data/covers';
import { MATERIAL_DEFS } from '../../../src/data/materials';
import { NEEDS } from '../../../src/data/needs';

const art = buildArt();
const all = [...art.sprites.entries()];

describe('the sprite registry', () => {
  it('holds every sprite of the prototype, and the new art, under a stable, well-formed id', () => {
    // 224 from the prototype, then the 16 gravel path tiles and the 3 build-bar slots (M3), then the art of M4:
    // 8 looks of four buildings, 34 decorations, 16 dirt track tiles and 26 build-bar miniatures; then the two
    // puffs of a citizen's thought (M5), the boats (16 frames of rowing, 8 sailing boats, 4 fishing boats, 2 cargo
    // ships, 18 frames of foam) and 6 frames of the blimp; then 19 new townsfolk in 3 frames each (9 in hats, 6
    // children, 4 workers) and 9 bigger vehicles in 4 views each (3 buses, 3 vans, 3 lorries); then the interface's
    // game look (M6): 15 icons, the tall button in 5 ramps up and pressed, 3 ribbons, the medal, the plinth of a
    // build-bar card, 2 badges and the plate of a number; then the first production chain: the Lumber Camp, the
    // Sawmill and its blade in 3 frames, their 2 miniatures, and 7 icons (five materials, the Ledger, Industry); then
    // the icons of 2 needs (Water and Leisure); then happiness and evolution: 3 faces, the arrow's bubble and the
    // miniatures of the 3 tiers a cottage evolves into; then the icons of 2 overlays (Synergy and Productivity); then
    // the rest of M6's buildings: 6 of industry with the 8 frames of the windmill's sails, 5 services with the 4
    // frames of the playground, 3 power plants with 6 frames of each of two wheels, their 15 miniatures and the icons
    // of 3 needs (Education, Health and Transit).
    const m4 = 8 + 34 + 16 + 26;
    const m5 = 2 + 48 + 6 + 57 + 36;
    const rest = 6 + 8 + (5 + 4) + (3 + 12) + 15 + 3;
    const m6 = 15 + 10 + 3 + 1 + 1 + 2 + 1 + (2 + 3 + 2 + 7) + 2 + (3 + 1 + 3) + 2 + rest;
    expect(all.length).toBe(224 + 16 + 3 + m4 + m5 + m6);
    for (const id of ['icon.road', 'icon.gear', 'ui.tall.gold.pressed', 'ui.ribbon.big', 'ui.medal', 'ui.pill'])
      expect(art.sprites.has(id), id).toBe(true);
    for (const id of ['icon.happy', 'icon.content', 'icon.unhappy', 'bubble.up', 'mini.glass-tower'])
      expect(art.sprites.has(id), id).toBe(true);
    for (const [id] of all) expect(id).toMatch(SPRITE_ID);
    for (const id of ['home.cottage.v0', 'home.glass-tower.v2', 'industry.farm-field.lavender.s3', 'civic.town-hall'])
      expect(art.sprites.has(id), id).toBe(true);
    expect(art.sprites.get('road.asphalt.m15')).toBe(art.SPR.road[15]);
    expect(art.sprites.get('path.gravel.m05')).toBe(art.SPR.path[5]);
    expect(art.sprites.get('road.dirt.m10')).toBe(art.SPR.dirt[10]);
    // Every item of the build bar has its miniature.
    for (const id of ['mini.lemonade', 'mini.bakery', 'mini.store', 'mini.well', 'mini.dirt', 'mini.decor.duck-pond'])
      expect(art.sprites.get(id)?.p.w, id).toBe(24);
    for (const def of BUILDINGS) if (def.mini) expect(art.sprites.get(`mini.${def.mini}`)?.p.h, def.id).toBe(24);
    // Every material and every need has its icon, and every moving part its frames in a row.
    for (const m of Object.values(MATERIAL_DEFS)) expect(art.sprites.has(`icon.${m.icon}`), m.id).toBe(true);
    for (const n of NEEDS) expect(art.sprites.has(`icon.${n.icon}`), n.id).toBe(true);
    for (const def of BUILDINGS)
      for (const a of def.attach ?? []) {
        const first = a.sprite.replace(/\d+$/, '');
        const pad = a.sprite.length - first.length;
        for (let k = 0; k < a.frames; k++)
          expect(art.sprites.has(`${first}${String(k).padStart(pad, '0')}`), `${def.id} frame ${k}`).toBe(true);
      }
    expect([...art.glows.keys()]).toEqual(['fx.glow.s', 'fx.glow.m', 'fx.glow.l', 'fx.glow.red']);
    // Every boat and the blimp both ways, the same size each way; the animations in consecutive entries.
    for (const id of [
      'vehicle.boat.rowing.v0.r.f1',
      'vehicle.boat.sail.teal.l',
      'vehicle.ship.cargo.l',
      'sky.blimp.l.f2',
    ])
      expect(art.sprites.has(id), id).toBe(true);
    for (const [r, l] of [
      ['vehicle.boat.fishing.red.r', 'vehicle.boat.fishing.red.l'],
      ['vehicle.ship.cargo.r', 'vehicle.ship.cargo.l'],
      ['sky.blimp.r.f0', 'sky.blimp.l.f0'],
    ]) {
      const a = art.sprites.get(r as string);
      const b = art.sprites.get(l as string);
      expect([b?.p.w, b?.p.h, b?.ay], l).toEqual([a?.p.w, a?.p.h, a?.ay]);
    }
    const ids = [...art.sprites.keys()];
    for (const id of ['sky.blimp.r.f', 'fx.wake.m.l.f', 'vehicle.boat.rowing.v3.l.f', 'people.child.v2.f'])
      expect(ids.indexOf(`${id}1`) - ids.indexOf(`${id}0`), id).toBe(1);
  });

  it('draws every vehicle at the size the traffic reckons with, and every new figure as tall', () => {
    for (const [kind, size] of Object.entries(VEHICLE_SIZE)) {
      const looks = kind === 'car' ? ['red', 'slate'] : FLEET_LOOKS[kind as keyof typeof FLEET_LOOKS];
      for (const look of looks) {
        const id = `vehicle.${kind}.${look}`;
        const [r, l, d, u] = (['r', 'l', 'd', 'u'] as const).map((v) => art.sprites.get(`${id}.${v}`));
        // From the side its length and height with the outline, standing on the row under its wheels; the other
        // way the same; from an end as wide as a car, so it keeps to its lane.
        expect([r?.p.w, r?.p.h, r?.ay], id).toEqual([size.len + 2, size.side + 4, size.side + 2]);
        expect([l?.p.w, l?.p.h, l?.ay, l?.ax], id).toEqual([r?.p.w, r?.p.h, r?.ay, r?.ax]);
        for (const e of [d, u]) expect([e?.p.w, e?.p.h, e?.ay], id).toEqual([9, size.end + 3, size.end + 1]);
      }
    }
    // The top row of every figure (its outline) is as far above the anchor as the agents think.
    const top = (id: string): number => {
      const s = art.sprites.get(id);
      if (!s) throw new Error(id);
      for (let y = 0; y < s.p.h; y++) for (let x = 0; x < s.p.w; x++) if (s.p.get(x, y)) return (s.ay ?? 0) - y;
      return 0;
    };
    expect(top('people.citizen.v00.f0')).toBe(10);
    for (const [kind, heights] of Object.entries(FOLK_TALL))
      for (const [i, h] of heights.entries())
        for (const f of [0, 1, 2]) expect(top(`people.${kind}.v${i}.f${f}`), `${kind} ${i}`).toBe(h);
    // A child is shorter than a grown-up, a hat taller.
    expect(Math.max(...FOLK_TALL.child)).toBeLessThan(10);
    expect(Math.min(...FOLK_TALL.hat)).toBeGreaterThan(10);
  });

  it('has a 24×24 miniature for everything the build bar offers, and every decoration is in a sub-category', () => {
    for (const d of [...BUILDINGS.filter((b) => b.cost), ...COVERS]) {
      const mini = art.sprites.get(`mini.${d.mini}`);
      expect([mini?.p.w, mini?.p.h], d.id).toEqual([24, 24]);
    }
    const decor = BUILDINGS.filter((d) => d.family === 'decor');
    for (const d of decor) expect(DECOR_GROUPS, d.id).toContain(d.group);
    for (const g of DECOR_GROUPS)
      expect(
        decor.some((d) => d.group === g),
        g,
      ).toBe(true);
  });

  it('returns the same registry on every call', () => {
    expect(buildArt()).toBe(art);
  });

  it('rule 6: sprite pixels are fully opaque or empty', () => {
    for (const [id, s] of all)
      for (const layer of [s.p, s.shp, s.emp, s.emv?.[0].p, s.emv?.[1].p]) {
        if (!layer) continue;
        const bad = layer.d.findIndex((v) => v !== 0 && v >>> 24 !== 255);
        expect(bad, `${id} has a half-transparent pixel`).toBe(-1);
      }
  });

  it('rule 8: a building is exactly as wide as its footprint and sits on its bottom edge', () => {
    const buildings = all.filter(([, s]) => s.fw !== undefined);
    expect(buildings.length).toBeGreaterThan(30);
    for (const [id, s] of buildings) {
      expect(s.w, `${id}: width`).toBe((s.fw as number) * TS);
      expect(s.ax, `${id}: ax`).toBe(0);
      expect((s.ay as number) + s.h, `${id}: bottom edge`).toBe((s.fh as number) * TS);
    }
  });

  it('rule 9: every building with windows has its two night variants', () => {
    for (const [id, s] of all) {
      if (s.fw === undefined || s.p.em.length === 0) continue;
      expect(s.emv, `${id} has windows but no night layer`).toBeDefined();
      expect(s.emv?.[0].pts.length, `${id}: lit windows`).toBeGreaterThan(0);
    }
    // The broken workshop is dark on purpose.
    expect(art.SPR.workshopBroken.emv).toBeUndefined();
  });

  it('gives free objects a ground shadow and an anchor', () => {
    for (const s of [...art.SPR.trees, ...art.SPR.bush, art.SPR.rock, art.SPR.lamp]) {
      expect(s.shp).toBeTruthy();
      expect(s.shx).toBeTypeOf('number');
      expect(s.ax).toBeTypeOf('number');
    }
  });
});

describe('determinism', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it('rule 2: drawing the art never calls Math.random()', async () => {
    vi.resetModules();
    const random = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random() was called while drawing sprites');
    });
    const fresh = await import('../../../src/art/registry');
    const again = fresh.buildArt();
    expect(random).not.toHaveBeenCalled();
    expect(again).not.toBe(art);
    for (const [id, s] of again.sprites) expect(s.p.d, id).toEqual(art.sprites.get(id)?.p.d);
  });
});
