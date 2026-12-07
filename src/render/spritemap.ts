// Where the renderer finds its sprites in the atlas: the entry number for every road piece, tree and building
// look, with the few measurements needed to place shadows, lights and moving parts. Built once at start.
import type { Atlas } from '../art/atlas';
import type { Art } from '../art/registry';
import type { Sprite } from '../art/sprite';
import { BUILDINGS } from '../data/buildings';
import { COVERS } from '../data/covers';

export interface FreeLook {
  sprite: number;
  shadow: number;
  /** Anchor inside the sprite. */
  ax: number;
  ay: number;
}

export interface LightSpec {
  /** More than nine lit windows: three large glows instead of one per window. */
  many: boolean;
  /** Centres of the lit windows, relative to the sprite's top-left corner. */
  points: readonly (readonly [number, number])[];
}

export interface AttachLook {
  sprite: number;
  /** Top-left corner of the attachment relative to the footprint's top-left corner, in art pixels. */
  x: number;
  y: number;
  frames: number;
  fps10: number;
}

export interface BuildingLook {
  sprite: number;
  /** -1 if the building casts no shadow. */
  shadow: number;
  /** Top-left corner of the sprite relative to the footprint's top-left corner, and its size. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The two night variants, or null if nothing lights up. */
  lights: readonly [LightSpec, LightSpec] | null;
  attach: readonly AttachLook[];
  /** The top of its chimney relative to the footprint's top-left corner, or null. */
  smoke: readonly [number, number] | null;
}

export interface SpriteMap {
  /** [cover code][auto-tile mask]. Index 0 (bare ground) is unused. */
  cover: readonly (readonly number[] | undefined)[];
  /** First frame of the water sparkle. */
  wave: number;
  lamp: FreeLook;
  /** By NATURE_ code; index 0 is unused. */
  nature: readonly (FreeLook | undefined)[];
  glowS: number;
  glowM: number;
  glowL: number;
  cloud: readonly number[];
  /** First frame of the gull. */
  gull: number;
  gullShadow: number;
  /** [definition][variant] */
  buildings: readonly (readonly BuildingLook[])[];
}

export function buildSpriteMap(art: Art, atlas: Atlas): SpriteMap {
  const entry = (id: string): number => {
    const i = atlas.index.get(id);
    if (i === undefined) throw new Error(`Sprite is not in the atlas: ${id}`);
    return i;
  };
  const sprite = (id: string): Sprite => {
    const s = art.sprites.get(id);
    if (!s) throw new Error(`Unknown sprite: ${id}`);
    return s;
  };
  const free = (id: string): FreeLook => ({
    sprite: entry(id),
    shadow: entry(`${id}#shadow`),
    ax: sprite(id).ax ?? 0,
    ay: sprite(id).ay ?? 0,
  });
  const pad = (n: number): string => String(n).padStart(2, '0');

  const natureIds = [
    'nature.tree.round.v0',
    'nature.tree.round.v1',
    'nature.tree.pine.v0',
    'nature.tree.pine.v1',
    'nature.tree.blossom',
    'nature.tree.autumn',
    'nature.tree.fruit',
    'nature.bush.v0',
    'nature.bush.v1',
    'nature.bush.v2',
    'nature.rock',
  ];

  const buildings = BUILDINGS.map((def) =>
    def.variants.map((id): BuildingLook => {
      const s = sprite(id);
      const x = s.ax ?? 0;
      const y = s.ay ?? 0;
      return {
        sprite: entry(id),
        shadow: s.shp ? entry(`${id}#shadow`) : -1,
        x,
        y,
        w: s.w,
        h: s.h,
        lights: s.emv
          ? (s.emv.map((e) => ({ many: e.pts.length > 9, points: e.pts })) as unknown as [LightSpec, LightSpec])
          : null,
        attach: (def.attach ?? []).map((a) => {
          const at = s[a.point] as [number, number];
          return {
            sprite: entry(a.sprite),
            x: x + at[0] + a.dx,
            y: y + at[1] + a.dy,
            frames: a.frames,
            fps10: a.fps * 10,
          };
        }),
        smoke: s.smoke ? [x + s.smoke[0], y + s.smoke[1]] : null,
      };
    }),
  );

  return {
    cover: [undefined, ...COVERS.map((d) => Array.from({ length: 16 }, (_, m) => entry(`${d.tiles}${pad(m)}`)))],
    wave: entry('fx.wave.f0'),
    lamp: free('decor.lamp-post'),
    nature: [undefined, ...natureIds.map(free)],
    glowS: entry('fx.glow.s'),
    glowM: entry('fx.glow.m'),
    glowL: entry('fx.glow.l'),
    cloud: [0, 1, 2].map((i) => entry(`sky.cloud-shadow.v${i}`)),
    gull: entry('sky.gull.f0'),
    gullShadow: entry('sky.gull#shadow'),
    buildings,
  };
}
