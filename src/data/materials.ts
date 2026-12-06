// Materials (docs/CONTENT.md section 9). Milestone M4 has the first one, Food, which stocks the market stalls;
// the stockpile, the other materials and the City Ledger come with milestone M6.

export const MATERIALS = ['food'] as const;
export type MaterialId = (typeof MATERIALS)[number];
