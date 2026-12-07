// City Ranks (docs/CONTENT.md section 10). Each needs a population and a building or two; reaching it is
// celebrated, doubles everything the city earns and makes, and unlocks the buildings of that rank.
// Names come from the string table as `rank.<id>`.

export interface RankDef {
  readonly id: string;
  /** Citizens the city needs. */
  readonly population: number;
  /** Buildings the city needs, by id. */
  readonly needs: readonly { readonly building: string; readonly count: number }[];
  /** What else opens at this rank, as string keys (`unlock.<id>`). Buildings are found from their own rank. */
  readonly opens: readonly string[];
}

export const RANKS: readonly RankDef[] = [
  { id: 'hamlet', population: 0, needs: [], opens: [] },
  {
    id: 'village',
    population: 50,
    needs: [{ building: 'shop.market-stall', count: 1 }],
    opens: ['stockpile', 'ledger', 'land', 'needs'],
  },
  { id: 'town', population: 250, needs: [{ building: 'civic.fountain', count: 1 }], opens: ['power', 'overlays'] },
  { id: 'borough', population: 1_000, needs: [{ building: 'civic.school', count: 1 }], opens: ['new-needs'] },
  { id: 'city', population: 5_000, needs: [], opens: [] },
  { id: 'big-city', population: 25_000, needs: [], opens: [] },
  { id: 'metropolis', population: 100_000, needs: [], opens: [] },
  { id: 'megacity', population: 500_000, needs: [], opens: [] },
  { id: 'megalopolis', population: 2_500_000, needs: [], opens: [] },
  { id: 'gigalopolis', population: 25_000_000, needs: [], opens: [] },
  { id: 'ecumenopolis', population: 500_000_000, needs: [], opens: [] },
  { id: 'absolute-madness', population: 10_000_000_000, needs: [], opens: [] },
];

/** The definition of a rank, counted from 1. */
export const rankDef = (rank: number): RankDef | undefined => RANKS[rank - 1];
