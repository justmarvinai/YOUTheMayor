import { describe, expect, it } from 'vitest';
import { ATLAS_LEVELS, atlasRect, buildAtlas } from '../../../src/art/atlas';
import { LOD_LEVELS, LOD_MODES, levelSize, reduce, reduceLight } from '../../../src/art/lod';
import { Pix } from '../../../src/art/pix';
import { buildArt } from '../../../src/art/registry';
import { buildSpriteMap } from '../../../src/render/spritemap';
import { worldAtlasInputs } from '../../../src/render/worldatlas';

const art = buildArt();
const inputs = worldAtlasInputs(art);

describe('far-zoom sprites', () => {
  it('use only colours of the sprite they come from, at every level', () => {
    for (const id of [
      'home.cottage.v0',
      'home.glass-tower.v1',
      'civic.town-hall',
      'nature.tree.pine.v0',
      'road.asphalt.m15',
    ]) {
      const s = art.sprites.get(id);
      if (!s) throw new Error(id);
      const colours = new Set(s.p.d);
      for (let level = 1; level <= LOD_LEVELS; level++) {
        const small = reduce(s.p, 0, 0, level, LOD_MODES[level - 1] ?? 'plain');
        for (const c of small.d) expect(colours.has(c), `${id} level ${level}`).toBe(true);
        expect(small.w).toBe(Math.ceil(s.w / (1 << level)));
        expect(
          small.d.some((c) => c !== 0),
          `${id} level ${level} is not empty`,
        ).toBe(true);
      }
    }
  });

  it('keep the anchor on the block grid, so a sprite reduces the same wherever it stands', () => {
    expect(levelSize(6, 2, 0, 0, 1)).toMatchObject({ w: 3, h: 1, ax: 0, ay: 0 });
    expect(levelSize(6, 2, 3, 1, 1)).toMatchObject({ w: 4, h: 2, ax: 2, ay: 1 });
    expect(levelSize(22, 26, 11, 24, 3)).toMatchObject({ ax: 2, ay: 3 });
    // A line of six pixels. With the anchor on its first pixel it becomes three half-size pixels.
    const p = new Pix(6, 2).rect(0, 0, 6, 1, '#ffffff');
    const even = reduce(p, 0, 0, 1, 'plain', true);
    expect([even.w, even.get(0, 0) !== 0, even.get(1, 0) !== 0, even.get(2, 0) !== 0]).toEqual([3, true, true, true]);
    // With the anchor one pixel further in, the grid moves with it: the two ends are only a quarter covered.
    const shifted = reduce(p, 1, 0, 1, 'plain', true);
    expect(shifted.w).toBe(4);
    expect([shifted.get(0, 0), shifted.get(3, 0)]).toEqual([0, 0]);
    expect(shifted.get(1, 0)).not.toBe(0);
    expect(shifted.get(2, 0)).not.toBe(0);
  });

  it('keep the whole dark outline at half size, and only there', () => {
    const luma = (c: number): number => (c & 255) * 0.299 + ((c >>> 8) & 255) * 0.587 + ((c >>> 16) & 255) * 0.114;
    // The share of the rim that is as dark as an outline.
    const darkRim = (p: Pix): number => {
      let rim = 0;
      let dark = 0;
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) {
          if (!p.has(x, y) || (p.has(x - 1, y) && p.has(x + 1, y) && p.has(x, y - 1) && p.has(x, y + 1))) continue;
          rim++;
          if (luma(p.get(x, y)) < 70) dark++;
        }
      return dark / rim;
    };
    expect(LOD_MODES[0]).toBe('outline');
    let outlined = 0;
    let plainLoses = 0;
    // Every sprite the world draws, at the anchor the game reduces it with.
    for (const { id, p, ax, ay, mask } of inputs) {
      if (!p || mask || darkRim(p) < 1) continue;
      const half = reduce(p, ax, ay, 1, 'outline');
      // Some tiny parts (a frame of the town hall's flag) are too small to survive half size at all.
      if (!half.d.some((c) => c !== 0)) continue;
      outlined++;
      expect(darkRim(half), id).toBe(1);
      if (darkRim(reduce(p, ax, ay, 1, 'plain')) < 1) plainLoses++;
    }
    expect(outlined).toBeGreaterThan(50);
    // Counted like any other colour, the outline keeps most of the rim, but not all of it on every sprite.
    expect(plainLoses).toBeGreaterThan(0);
    // From a quarter on, an outline would swallow the sprite: votes are plain.
    expect(LOD_MODES.slice(1).every((m) => m === 'plain')).toBe(true);
  });

  it('light only where the small sprite has pixels', () => {
    const s = art.sprites.get('home.apartments.v0');
    if (!s?.emv) throw new Error('apartments');
    for (let level = 1; level <= LOD_LEVELS; level++) {
      const body = reduce(s.p, 0, 0, level, 'plain');
      const light = reduceLight(s.emv[0].p, body, 0, 0, level);
      expect([light.w, light.h]).toEqual([body.w, body.h]);
      light.d.forEach((c, i) => {
        if (c) expect(body.d[i]).not.toBe(0);
      });
    }
    // Half size keeps lit windows.
    const half = reduceLight(s.emv[0].p, reduce(s.p, 0, 0, 1, 'plain'), 0, 0, 1);
    expect(half.d.some((c) => c !== 0)).toBe(true);
  });
});

describe('world atlas', () => {
  it('packs every sprite at every level without overlap, and the table matches the pixels', () => {
    {
      const atlas = buildAtlas(inputs);
      expect(atlas.entries).toBe(inputs.length);
      expect(atlas.height).toBeLessThanOrEqual(1024);
      const owner = new Int32Array(atlas.width * atlas.height).fill(-1);
      for (let e = 0; e < atlas.entries; e++)
        for (let level = 0; level < ATLAS_LEVELS; level++) {
          const r = atlasRect(atlas, e, level);
          expect(r.x + r.w).toBeLessThanOrEqual(atlas.width);
          expect(r.y + r.h).toBeLessThanOrEqual(atlas.height);
          for (let y = r.y; y < r.y + r.h; y++)
            for (let x = r.x; x < r.x + r.w; x++) {
              if (owner[y * atlas.width + x] !== -1)
                throw new Error(`${inputs[e]?.id} level ${level} overlaps another sprite`);
              owner[y * atlas.width + x] = e;
            }
        }
      // Level 0 is the sprite itself.
      const id = 'civic.town-hall';
      const s = art.sprites.get(id);
      const r = atlasRect(atlas, atlas.index.get(id) as number, 0);
      const pixels = new Uint32Array(atlas.colour.buffer);
      expect([r.w, r.h, r.ox, r.oy]).toEqual([s?.w, s?.h, s?.ax, s?.ay]);
      for (let y = 0; y < r.h; y++)
        for (let x = 0; x < r.w; x++) expect(pixels[(r.y + y) * atlas.width + r.x + x]).toBe(s?.p.d[y * r.w + x]);
      // Its lit windows sit at the same place in the night images.
      const night = new Uint32Array(atlas.night[1].buffer);
      const lit = s?.emv?.[1].p;
      for (let y = 0; y < r.h; y++)
        for (let x = 0; x < r.w; x++) expect(night[(r.y + y) * atlas.width + r.x + x]).toBe(lit?.d[y * r.w + x]);
    }
  });

  it('keeps animation frames next to each other, because the shader adds the frame to the entry', () => {
    const atlas = buildAtlas(inputs);
    const first = (id: string): number => atlas.index.get(id) as number;
    for (let f = 0; f < 12; f++)
      expect(first(`power.wind-turbine.rotor.f${String(f).padStart(2, '0')}`)).toBe(
        first('power.wind-turbine.rotor.f00') + f,
      );
    for (let f = 0; f < 5; f++) expect(first(`fx.wave.f${f}`)).toBe(first('fx.wave.f0') + f);
    for (let f = 0; f < 4; f++) expect(first(`sky.gull.f${f}`)).toBe(first('sky.gull.f0') + f);
    for (let f = 0; f < 4; f++) expect(first(`civic.town-hall.flag.f${f}`)).toBe(first('civic.town-hall.flag.f0') + f);
    for (let f = 0; f < 3; f++) expect(first(`civic.fountain.f${f}`)).toBe(first('civic.fountain.f0') + f);
  });

  it('gives the renderer an entry for everything it draws', () => {
    const atlas = buildAtlas(inputs);
    const map = buildSpriteMap(art, atlas);
    expect(map.cover[0]).toBeUndefined();
    for (const tiles of map.cover.slice(1)) expect(tiles).toHaveLength(16);
    expect(map.nature.slice(1).every((n) => n !== undefined)).toBe(true);
    for (const looks of map.buildings) for (const look of looks) expect(look.sprite).toBeGreaterThanOrEqual(0);
    // The town hall and the flag pole carry a flag, the turbine a rotor, the sawmill its blade, the windmill its sails,
    // and the hamster's wheel and the water wheel turn.
    expect(map.buildings.flat().filter((l) => l.attach.length).length).toBe(7);
  });
});
