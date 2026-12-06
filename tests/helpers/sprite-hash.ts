// Fingerprints of sprite pixels, for the test that stops art from changing by accident.
import type { Art } from '../../src/art/registry';
import type { Sprite } from '../../src/art/sprite';

/** FNV-1a over bytes, as 8 hex digits. Not cryptographic; it only has to notice a changed pixel. */
export function fnv1a(bytes: Uint8Array | Uint8ClampedArray): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i] as number;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

const pixels = (d: Uint32Array): string => fnv1a(new Uint8Array(d.buffer, d.byteOffset, d.byteLength));

/** One line per sprite: its size and a hash of each pixel layer it has. */
export function fingerprint(s: Sprite): string {
  const parts = [`${s.w}x${s.h}`, `px=${pixels(s.p.d)}`];
  if (s.emv) parts.push(`night=${pixels(s.emv[0].p.d)}/${pixels(s.emv[1].p.d)}`);
  if (s.emp) parts.push(`light=${pixels(s.emp.d)}`);
  if (s.shp) parts.push(`shadow=${s.shp.w}x${s.shp.h}:${pixels(s.shp.d)}`);
  return parts.join(' ');
}

/** Every sprite and glow in the registry, by id, in a stable order. */
export function fingerprintAll(art: Art): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of [...art.sprites.keys()].sort()) out[id] = fingerprint(art.sprites.get(id) as Sprite);
  for (const id of [...art.glows.keys()].sort()) {
    const g = art.glows.get(id);
    if (g) out[id] = `${g.w}x${g.h} rgba=${fnv1a(g.data)}`;
  }
  return out;
}
