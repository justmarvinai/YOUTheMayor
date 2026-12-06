// The core helpers were ported from the art reference. They must return exactly what the reference returns,
// because every sprite and, later, the terrain depend on them.
import { describe, expect, it } from 'vitest';
import { ci, hexRgb, mixHex, rgbHex } from '../../../src/core/color';
import { clamp, lerp } from '../../../src/core/math';
import { fbm, hash2, mulberry32, vnoise } from '../../../src/core/rng';
import { loadReference } from '../../helpers/reference';

const ref = loadReference();

describe('core helpers match docs/art/art-reference.js', () => {
  it('hash2', () => {
    for (let x = -40; x < 40; x += 3)
      for (let y = -40; y < 40; y += 7)
        for (const s of [0, 1, 7, 91, 4242, -5]) expect(hash2(x, y, s)).toBe(ref.hash2(x, y, s));
    expect(hash2(1.9, 2.2, 3)).toBe(ref.hash2(1.9, 2.2, 3));
    const v = hash2(12, 34, 56);
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  });

  it('mulberry32 gives the same sequence for the same seed', () => {
    for (const seed of [0, 1, 11, 23, 37, 123456789, -1]) {
      const a = mulberry32(seed);
      const b = ref.mulberry32(seed);
      for (let i = 0; i < 50; i++) expect(a()).toBe(b());
    }
  });

  it('vnoise and fbm', () => {
    for (let i = 0; i < 60; i++) {
      const x = i * 0.37 - 5;
      const y = i * 0.91 + 2;
      expect(vnoise(x, y, 4242)).toBe(ref.vnoise(x, y, 4242));
      expect(fbm(x / 3, y / 3, 4292, 3)).toBe(ref.fbm(x / 3, y / 3, 4292, 3));
    }
  });

  it('colour helpers', () => {
    for (const c of ['#000000', '#ffffff', '#1c1830', '#f9c846', '#58a34f', '#0180ff']) {
      expect(ci(c)).toBe(ref.ci(c));
      expect(hexRgb(c)).toEqual(ref.hexRgb(c));
      expect(rgbHex(...hexRgb(c))).toBe(c);
    }
    expect(rgbHex(12.4, 200.5, 7.6)).toBe(ref.rgbHex(12.4, 200.5, 7.6));
    for (const t of [0, 0.25, 0.28, 0.5, 1])
      expect(mixHex('#bf3f40', '#1c1830', t)).toBe(ref.mixHex('#bf3f40', '#1c1830', t));
  });

  it('packs colours as opaque little-endian RGBA', () => {
    const bytes = new Uint8Array(new Uint32Array([ci('#112233')]).buffer);
    expect(Array.from(bytes)).toEqual([0x11, 0x22, 0x33, 0xff]);
  });

  it('clamp and lerp', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
  });
});
