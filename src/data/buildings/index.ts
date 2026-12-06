// Building definitions. For now this is only what the world and the renderer need to place and draw the
// prototype's buildings: footprint, sprites, moving parts. Costs, production and unlocks arrive with the economy.
// Systems never name a building; they read these records.

/** A sprite that is drawn on top of a building at one of its attachment points and plays in a loop. */
export interface Attachment {
  /** Id of the first frame. The other frames follow it in the sprite registry. */
  readonly sprite: string;
  readonly frames: number;
  /** Frames per second. */
  readonly fps: number;
  /** Which attachment point of the building sprite it hangs on. */
  readonly point: 'hub' | 'flag';
  /** Offset of the attachment's top-left corner from that point, in art pixels. */
  readonly dx: number;
  readonly dy: number;
}

export interface BuildingDef {
  readonly id: string;
  /** Footprint in tiles. */
  readonly fw: number;
  readonly fh: number;
  /** One sprite id per look. A building stores which one it uses. */
  readonly variants: readonly string[];
  /** The building sprite itself plays these frames in a loop (the fountain's water). */
  readonly anim?: { readonly frames: number; readonly fps: number };
  readonly attach?: readonly Attachment[];
  /** Lies flat on the ground (fields), so people and cars at its lower edge are drawn in front of it. */
  readonly flat?: boolean;
  /** Can be moved but never demolished: the Town Hall. */
  readonly permanent?: boolean;
}

const ids = (prefix: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${prefix}${i}`);

export const BUILDINGS: readonly BuildingDef[] = [
  { id: 'home.cottage', fw: 2, fh: 2, variants: ids('home.cottage.v', 5) },
  { id: 'home.townhouse', fw: 2, fh: 2, variants: ids('home.townhouse.v', 4) },
  { id: 'home.apartments', fw: 2, fh: 2, variants: ids('home.apartments.v', 4) },
  { id: 'home.glass-tower', fw: 2, fh: 2, variants: ids('home.glass-tower.v', 3) },
  {
    id: 'industry.farm-field',
    fw: 3,
    fh: 2,
    flat: true,
    variants: ['wheat', 'pumpkins', 'lavender'].flatMap((crop) => ids(`industry.farm-field.${crop}.s`, 4)),
  },
  { id: 'industry.workshop', fw: 3, fh: 2, variants: ['industry.workshop'] },
  { id: 'shop.market-stall', fw: 2, fh: 2, variants: ['shop.market-stall'] },
  { id: 'shop.bank', fw: 3, fh: 2, variants: ['shop.bank'] },
  {
    id: 'civic.town-hall',
    fw: 4,
    fh: 3,
    permanent: true,
    variants: ['civic.town-hall'],
    attach: [{ sprite: 'civic.town-hall.flag.f0', frames: 4, fps: 6, point: 'flag', dx: 0, dy: -1 }],
  },
  { id: 'civic.fountain', fw: 2, fh: 2, variants: ['civic.fountain.f0'], anim: { frames: 3, fps: 5 } },
  {
    id: 'power.wind-turbine',
    fw: 2,
    fh: 2,
    variants: ['power.wind-turbine'],
    attach: [{ sprite: 'power.wind-turbine.rotor.f00', frames: 12, fps: 10, point: 'hub', dx: -16, dy: -16 }],
  },
];

const byId = new Map(BUILDINGS.map((d, i) => [d.id, i]));

/** The index of a definition in BUILDINGS. Entities store this number. */
export function buildingIndex(id: string): number {
  const i = byId.get(id);
  if (i === undefined) throw new Error(`Unknown building: ${id}`);
  return i;
}
