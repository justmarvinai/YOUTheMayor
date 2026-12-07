// Rules from the art bible that can be checked by a machine, applied to every sprite in the registry.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildArt, SPRITE_ID } from '../../../src/art/registry';
import { TS } from '../../../src/core/units';
import { BUILDINGS, DECOR_GROUPS } from '../../../src/data/buildings';
import { COVERS } from '../../../src/data/covers';

const art = buildArt();
const all = [...art.sprites.entries()];

describe('the sprite registry', () => {
  it('holds every sprite of the prototype, and the new art, under a stable, well-formed id', () => {
    // 224 from the prototype, then the 16 gravel path tiles and the 3 build-bar slots (M3), then the art of M4:
    // 8 looks of four buildings, 34 decorations, 16 dirt track tiles and 26 build-bar miniatures; then the two
    // puffs of a citizen's thought (M5), the boats (16 frames of rowing, 8 sailing boats, 4 fishing boats, 2 cargo
    // ships, 18 frames of foam) and 6 frames of the blimp.
    expect(all.length).toBe(224 + 16 + 3 + 8 + 34 + 16 + 26 + 2 + 48 + 6);
    for (const [id] of all) expect(id).toMatch(SPRITE_ID);
    for (const id of ['home.cottage.v0', 'home.glass-tower.v2', 'industry.farm-field.lavender.s3', 'civic.town-hall'])
      expect(art.sprites.has(id), id).toBe(true);
    expect(art.sprites.get('road.asphalt.m15')).toBe(art.SPR.road[15]);
    expect(art.sprites.get('path.gravel.m05')).toBe(art.SPR.path[5]);
    expect(art.sprites.get('road.dirt.m10')).toBe(art.SPR.dirt[10]);
    // Every item of the build bar has its miniature.
    for (const id of ['mini.lemonade', 'mini.bakery', 'mini.store', 'mini.well', 'mini.dirt', 'mini.decor.duck-pond'])
      expect(art.sprites.get(id)?.p.w, id).toBe(24);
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
    for (const id of ['sky.blimp.r.f', 'fx.wake.m.l.f', 'vehicle.boat.rowing.v3.l.f'])
      expect(ids.indexOf(`${id}1`) - ids.indexOf(`${id}0`), id).toBe(1);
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
