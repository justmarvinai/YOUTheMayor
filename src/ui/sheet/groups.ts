// What goes on the two sheets of the development page.
import type { Art, SpriteSet } from '../../art/registry';
import type { Sprite } from '../../art/sprite';
import { type StringKey, t } from '../../data/strings';
import { itemOf, type SheetGroup, type SheetItem } from './contact';

/** The prototype's own sheet: the same groups in the same order as spriteSheet() in the art reference. */
export function referenceGroups(SPR: SpriteSet): SheetGroup[] {
  const list = (title: StringKey | undefined, sprites: Sprite[]): SheetGroup => ({
    title: title && t(title),
    items: sprites.map((s) => itemOf(s)),
  });
  return [
    list('sheet.homes', [...SPR.house[1], ...SPR.house[2]]),
    list(undefined, [...SPR.house[3], ...SPR.house[4]]),
    list('sheet.civic', [
      SPR.hall,
      SPR.bank,
      SPR.workshop,
      SPR.workshopBroken,
      SPR.market,
      ...SPR.fountain,
      SPR.turbine,
    ]),
    list('sheet.farm', [
      ...(SPR.farm[0] as Sprite[]),
      ...(SPR.farm[1] as Sprite[]).slice(3),
      ...(SPR.farm[2] as Sprite[]).slice(3),
    ]),
    list('sheet.nature', [
      ...SPR.trees,
      ...SPR.bush,
      SPR.rock,
      SPR.lamp,
      ...SPR.road.filter((_, i) => [5, 10, 15, 6, 7, 3].includes(i)),
      ...SPR.people.slice(0, 10).map((f) => f[0] as Sprite),
      ...SPR.cars.slice(0, 5).flatMap((c) => [c.r, c.d, c.u]),
      ...Object.values(SPR.bubble),
      ...Object.values(SPR.icon),
    ]),
  ];
}

const FAMILIES = [
  'home',
  'shop',
  'industry',
  'civic',
  'power',
  'nature',
  'road',
  'path',
  'decor',
  'people',
  'vehicle',
  'bubble',
  'icon',
  'mini',
  'fx',
  'sky',
  'ui',
] as const;

// Cloud shadows are solid ink masks that the game lays over the city very faintly. Shown solid they look like
// holes in the sheet, so they are shown at the strength of a ground shadow, where the shape can still be judged.
const MASK_ALPHA = 0.27;

/** Every sprite and glow in the registry as sheet items, in registry order. */
export function registryItems(art: Art): (SheetItem & { id: string })[] {
  const items: (SheetItem & { id: string })[] = [];
  for (const [id, s] of art.sprites)
    items.push({ ...itemOf(s, id), id, alpha: id.startsWith('sky.cloud-shadow.') ? MASK_ALPHA : undefined });
  for (const [id, glow] of art.glows) items.push({ id, w: glow.w, h: glow.h, canvas: () => glow.c });
  return items;
}

/** Every sprite and glow in the registry, grouped by the first word of its id. */
export function registryGroups(art: Art): SheetGroup[] {
  const byFamily = new Map<string, SheetItem[]>();
  for (const item of registryItems(art)) {
    const family = item.id.slice(0, item.id.indexOf('.'));
    const items = byFamily.get(family);
    if (items) items.push(item);
    else byFamily.set(family, [item]);
  }

  const unknown = [...byFamily.keys()].filter((f) => !(FAMILIES as readonly string[]).includes(f));
  if (unknown.length) throw new Error(`Sprite families without a place on the sheet: ${unknown.join(', ')}`);
  return FAMILIES.filter((f) => byFamily.has(f)).map((f) => ({
    title: t(`registry.family.${f}`),
    items: byFamily.get(f) as SheetItem[],
  }));
}
