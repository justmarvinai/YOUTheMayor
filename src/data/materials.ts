// Materials (docs/CONTENT.md section 9, docs/ECONOMY.md section 6). One shared stockpile holds them; producers put
// them in, processors turn them into others, shops sell them. The stockpile has room for so much of each, and
// what does not fit is sold by itself. Milestone M6 has the six materials of Ranks 1 to 4; Ore, Steel, Glass,
// Tech and Stardust come with their buildings.
//
// Names come from the string table as `material.<id>`.

export const MATERIALS = ['food', 'wood', 'stone', 'planks', 'bricks', 'goods'] as const;
export type MaterialId = (typeof MATERIALS)[number];

export interface MaterialDef {
  readonly id: MaterialId;
  /** Its tier, 1 to 5: raw materials are 1, what is made of them is higher. Processing runs tier by tier. */
  readonly tier: number;
  /** Coins one unit is worth on the market. Surplus sells for a share of it (ECONOMY.materials.sale). */
  readonly value: number;
  /** Room in the stockpile without warehouses. */
  readonly storage: number;
  /** Its icon: the name of an `icon.*` sprite. */
  readonly icon: string;
}

export const MATERIAL_DEFS: Readonly<Record<MaterialId, MaterialDef>> = {
  food: { id: 'food', tier: 1, value: 1, storage: 500, icon: 'wheat' },
  wood: { id: 'wood', tier: 1, value: 1, storage: 500, icon: 'wood' },
  stone: { id: 'stone', tier: 1, value: 1, storage: 500, icon: 'stone' },
  planks: { id: 'planks', tier: 2, value: 3, storage: 300, icon: 'planks' },
  bricks: { id: 'bricks', tier: 2, value: 3, storage: 300, icon: 'bricks' },
  goods: { id: 'goods', tier: 3, value: 8, storage: 200, icon: 'goods' },
};

/** Amounts of materials, by id; a material that is not named is none. */
export type Amounts = Readonly<Partial<Record<MaterialId, number>>>;

/** Whether a string names a material of this game. */
export const isMaterial = (id: string): id is MaterialId => (MATERIALS as readonly string[]).includes(id);
