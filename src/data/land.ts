// Land plots. A city owns a square of plots around its centre from the start and adds more one plot at a time.
// Plots get a price when coins exist (milestone M4); until then buying one is free.

export const LAND = {
  /** Tiles on each side of a plot. */
  plotTiles: 16,
  /**
   * The plot grid is shifted by half a plot, so that plot (0, 0) is centred on the town centre, tile (0, 0), and
   * the starting land lies evenly around the Town Hall.
   */
  offset: 8,
  /** A new city owns every plot this many plots or fewer from plot (0, 0): 1 is 3×3 plots, 48×48 tiles. */
  startRadius: 1,
} as const;
