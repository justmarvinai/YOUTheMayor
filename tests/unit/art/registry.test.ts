// Rules from the art bible that can be checked by a machine, applied to every sprite in the registry.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildArt, SPRITE_ID } from '../../../src/art/registry';
import { TS } from '../../../src/core/units';

const art = buildArt();
const all = [...art.sprites.entries()];

describe('the sprite registry', () => {
  it('holds every sprite of the prototype, and the new art, under a stable, well-formed id', () => {
    // 224 from the prototype, then the 16 gravel path tiles and the 3 build-bar slots.
    expect(all.length).toBe(224 + 16 + 3);
    for (const [id] of all) expect(id).toMatch(SPRITE_ID);
    for (const id of ['home.cottage.v0', 'home.glass-tower.v2', 'industry.farm-field.lavender.s3', 'civic.town-hall'])
      expect(art.sprites.has(id), id).toBe(true);
    expect(art.sprites.get('road.asphalt.m15')).toBe(art.SPR.road[15]);
    expect(art.sprites.get('path.gravel.m05')).toBe(art.SPR.path[5]);
    expect([...art.glows.keys()]).toEqual(['fx.glow.s', 'fx.glow.m', 'fx.glow.l', 'fx.glow.red']);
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
