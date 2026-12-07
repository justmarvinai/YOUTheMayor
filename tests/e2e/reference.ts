// A second renderer for the tests: the plainest possible painter's algorithm on the CPU. It paints the ground,
// then the flat sprites, then one layer of shadows, then every standing sprite from back to front. The real
// renderer does the same with atlas lookups in shaders, a stencil buffer and a depth buffer; the tests ask the
// page for its scene and compare it with this one, texel by texel.
import { type Atlas, atlasRect, buildAtlas } from '../../src/art/atlas';
import { type Art, buildArt } from '../../src/art/registry';
import { SHADOW_INK } from '../../src/art/sprite';
import { cell } from '../../src/core/grid';
import { CHUNK_PX, REGION_CHUNKS, REGION_PX } from '../../src/core/units';
import { paintGround } from '../../src/render/groundpaint';
import { FLAG_DETAIL, FLAG_GROW, INSTANCE_BYTES, InstanceList } from '../../src/render/instances';
import { buildRegion, type RegionLists } from '../../src/render/regionbuild';
import { buildSpriteMap, type SpriteMap } from '../../src/render/spritemap';
import { worldAtlasInputs } from '../../src/render/worldatlas';
import type { World } from '../../src/sim/world/world';

export interface SceneView {
  originX: number;
  originY: number;
  width: number;
  height: number;
  /** log2 of art pixels per texel. */
  level: number;
}

export interface Kit {
  art: Art;
  atlas: Atlas;
  sprites: SpriteMap;
}

let made: Kit | undefined;
/** The art, the atlas and the sprite map, made once. */
export function kit(): Kit {
  if (!made) {
    const art = buildArt();
    const atlas = buildAtlas(worldAtlasInputs(art));
    made = { art, atlas, sprites: buildSpriteMap(art, atlas) };
  }
  return made;
}

interface Instance {
  x: number;
  y: number;
  sort: number;
  tie: number;
  entry: number;
  flags: number;
  frames: number;
  cycle: number;
  fps10: number;
  phase: number;
  birth: number;
}

function read(list: InstanceList): Instance[] {
  const bytes = list.bytes();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return Array.from({ length: list.count }, (_, i) => {
    const o = i * INSTANCE_BYTES;
    return {
      x: view.getInt16(o, true),
      y: view.getInt16(o + 2, true),
      sort: view.getInt16(o + 4, true),
      tie: view.getInt16(o + 6, true),
      entry: view.getUint16(o + 8, true),
      flags: view.getUint16(o + 10, true),
      frames: view.getUint8(o + 12),
      cycle: view.getUint8(o + 13),
      fps10: view.getUint8(o + 14),
      phase: view.getUint8(o + 15),
      birth: view.getUint32(o + 16, true),
    };
  });
}

export interface Composed {
  /** RGBA bytes, top row first. */
  pixels: Uint8Array;
  /** 1 where a shadow darkens the ground. There the GPU's blending may round the other way. */
  shadowed: Uint8Array;
}

/**
 * The scene as it must look by day, without clouds and gulls. `detail` is what the renderer shows from zoom 2:
 * lamps, water sparkle and the shadows of trees. `time` is the animation time in seconds. Crops grow by the
 * world's clock, like on the GPU, and are drawn ripe when `still` (the pictures of far zooms).
 */
export function compose(world: World, k: Kit, view: SceneView, detail: boolean, time = 0, still = false): Composed {
  const { atlas, sprites } = k;
  const { width, height, level } = view;
  const step = 1 << level;
  const out = new Uint32Array(width * height);
  const atlasPixels = new Uint32Array(atlas.colour.buffer, atlas.colour.byteOffset, atlas.colour.byteLength >> 2);

  // Ground, chunk by chunk.
  const x1 = view.originX + width * step - 1;
  const y1 = view.originY + height * step - 1;
  const size = CHUNK_PX / step;
  for (let cy = cell(view.originY, CHUNK_PX); cy <= cell(y1, CHUNK_PX); cy++)
    for (let cx = cell(view.originX, CHUNK_PX); cx <= cell(x1, CHUNK_PX); cx++) {
      const ground = paintGround(world.terrain, cx * CHUNK_PX, cy * CHUNK_PX, size, step);
      const ox = (cx * CHUNK_PX - view.originX) / step;
      const oy = (cy * CHUNK_PX - view.originY) / step;
      for (let y = Math.max(0, -oy); y < size && oy + y < height; y++)
        for (let x = Math.max(0, -ox); x < size && ox + x < width; x++)
          out[(oy + y) * width + ox + x] = ground[y * size + x] as number;
    }

  // The lists of every region that can reach into the view. One region more on every side is plenty.
  const lists: { rx: number; ry: number; lists: RegionLists }[] = [];
  for (let ry = cell(view.originY, REGION_PX) - 1; ry <= cell(y1, REGION_PX) + 1; ry++)
    for (let rx = cell(view.originX, REGION_PX) - 1; rx <= cell(x1, REGION_PX) + 1; rx++) {
      for (let j = 0; j < REGION_CHUNKS; j++)
        for (let i = 0; i < REGION_CHUNKS; i++) world.chunk(rx * REGION_CHUNKS + i, ry * REGION_CHUNKS + j);
      const l: RegionLists = {
        flat: new InstanceList(),
        shadows: new InstanceList(),
        objects: new InstanceList(),
        glows: new InstanceList(),
        dots: new InstanceList(),
        emitters: [],
      };
      buildRegion(world, rx, ry, sprites, l);
      lists.push({ rx, ry, lists: l });
    }

  // One sprite: `put` is called for every texel of the scene that one of its solid pixels covers.
  const draw = (rx: number, ry: number, it: Instance, put: (at: number, colour: number) => void): void => {
    if (it.flags & FLAG_DETAIL && !detail) return;
    let entry = it.entry;
    if (it.flags & FLAG_GROW) {
      // The shader's sum, in the same 32-bit whole numbers.
      const age = ((world.now >>> 0) - it.birth) >>> 0;
      entry += still ? it.frames - 1 : Math.floor(age / (it.cycle * 1000)) % it.frames;
    } else if (it.frames > 1) {
      const frame = Math.floor((time * it.fps10 * 0.1 + (it.phase * it.cycle) / 256) % it.cycle);
      if (frame >= it.frames) return;
      entry += frame;
    }
    const r = atlasRect(atlas, entry, level);
    const px = (it.x >> level) + r.ox + ((rx * REGION_PX - view.originX) >> level);
    const py = (it.y >> level) + r.oy + ((ry * REGION_PX - view.originY) >> level);
    for (let j = 0; j < r.h; j++) {
      const y = py + j;
      if (y < 0 || y >= height) continue;
      for (let i = 0; i < r.w; i++) {
        const x = px + i;
        if (x < 0 || x >= width) continue;
        const c = atlasPixels[(r.y + j) * atlas.width + r.x + i] as number;
        if (c >>> 24 >= 128) put(y * width + x, c);
      }
    }
  };

  for (const r of lists)
    for (const it of read(r.lists.flat))
      draw(r.rx, r.ry, it, (at, c) => {
        out[at] = c;
      });

  const shadowed = new Uint8Array(width * height);
  for (const r of lists)
    for (const it of read(r.lists.shadows))
      draw(r.rx, r.ry, it, (at) => {
        shadowed[at] = 1;
      });
  const ink = Number.parseInt(SHADOW_INK.slice(1), 16);
  const mix = (dst: number, src: number): number => Math.round(src * 0.27 + dst * 0.73);
  for (let at = 0; at < out.length; at++) {
    if (!shadowed[at]) continue;
    const c = out[at] as number;
    out[at] =
      0xff000000 |
      (mix((c >>> 16) & 255, ink & 255) << 16) |
      (mix((c >>> 8) & 255, (ink >>> 8) & 255) << 8) |
      mix(c & 255, (ink >>> 16) & 255);
  }

  // Standing sprites, back to front: by the line they stand on, then by the tie-break. This is the order the
  // depth buffer must reproduce.
  const standing: { rx: number; ry: number; it: Instance; key: number }[] = [];
  for (const r of lists)
    for (const it of read(r.lists.objects))
      standing.push({ rx: r.rx, ry: r.ry, it, key: (it.sort + r.ry * REGION_PX - view.originY) * 512 + it.tie });
  standing.sort((a, b) => a.key - b.key);
  for (const s of standing)
    draw(s.rx, s.ry, s.it, (at, c) => {
      out[at] = c;
    });

  return { pixels: new Uint8Array(out.buffer), shadowed };
}

/** Number of texels where two scenes differ, and the first few places, for the failure message. */
export function difference(
  got: Uint8Array,
  want: Composed,
  width: number,
): { count: number; first: { x: number; y: number; got: string; want: string }[] } {
  const hex = (p: Uint8Array, o: number): string =>
    `#${[p[o], p[o + 1], p[o + 2]].map((v) => (v as number).toString(16).padStart(2, '0')).join('')}`;
  let count = 0;
  const first: { x: number; y: number; got: string; want: string }[] = [];
  for (let at = 0; at < want.shadowed.length; at++) {
    const o = at * 4;
    const slack = want.shadowed[at] ? 1 : 0;
    let same = true;
    for (let c = 0; c < 3; c++)
      if (Math.abs((got[o + c] as number) - (want.pixels[o + c] as number)) > slack) same = false;
    if (same) continue;
    count++;
    if (first.length < 8)
      first.push({ x: at % width, y: (at / width) | 0, got: hex(got, o), want: hex(want.pixels, o) });
  }
  return { count, first };
}
