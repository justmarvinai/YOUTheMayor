// The economy's constants (docs/ECONOMY.md). Every number here is a starting value for balancing; the formulas
// that use them live in src/sim/economy.ts.

export const ECONOMY = {
  /** Coins a new city starts with. */
  startCoins: 60,
  /** Simulation ticks per second. */
  ticksPerSecond: 10,

  /**
   * Beauty: +cap × (1 − e^(−points ÷ scale)), so the first decorations count most and the total stays below cap.
   * Every tree or bush that grows by itself near a building is `nature` points, at most `natureMax` in all: a spot
   * in the woods is pretty, and decorations still make it prettier.
   */
  beauty: { cap: 0.5, scale: 8, nature: 0.5, natureMax: 4 },

  /**
   * Synergies (docs/ECONOMY.md section 3): each of a building's neighbour bonuses has a cap of its own, and all of
   * them together are at most +`cap`, so a tuned spot is better than a messy one but never ten times better.
   */
  synergy: { cap: 1.5 },

  /** Count milestones: ×factor at each of these counts of one type, then at every `every` after the last. */
  milestones: { at: [10, 25, 50, 100, 150, 200, 300, 400, 500], every: 250, factor: 2 },

  /** Each City Rank multiplies everything the city earns and makes by this. */
  rankFactor: 2,

  /**
   * Bonus bubbles over buildings on screen: worth `seconds` of the building's income; one appears every
   * `every` seconds while the player is at the game, at most `cap` at a time; a bubble nobody pops bursts by
   * itself after `life` seconds and pays `burst` of its value.
   */
  bubbles: { seconds: 30, every: 7, cap: 4, life: 30, burst: 0.25 },

  /** A ripe field harvested by hand gives this many times a cycle's harvest in all (docs/ECONOMY.md section 7). */
  handHarvest: 2,

  /**
   * Idle income (docs/ECONOMY.md section 9): `rate` of the active income, after `graceHours` away, counted for at
   * most `maxDays`. An open game without input keeps full income for `graceHours`, then drops to the same rate.
   */
  idle: { rate: 0.01, maxRate: 0.25, graceHours: 2, maxDays: 7 },

  /**
   * The stockpile (docs/ECONOMY.md section 6): what does not fit is sold by itself, for `sale` of its market value.
   * A trading post and later upgrades raise the share through the `sale` stat.
   */
  materials: { sale: 0.5 },

  /**
   * Power (docs/GDD.md section 6.10): below this share of the demand the city has a brownout, which deepens to the
   * full at no supply. A city without a power plant has no grid and no brownout.
   */
  power: { brownout: 0.5 },

  /**
   * Happiness (docs/ECONOMY.md section 4), 0 to 100 for each home once homes have needs: `neutral`, plus up to
   * `needs` as far as its open needs are met, less up to `hunger` while the citizens are short of Food and up to
   * `brownout` in a brownout. As a factor, for its rent and, from the citizens' average, for everything the city
   * earns and makes: ×1 at neutral, up to ×`cap` at 100, down to ×(1 − `low`) at 0.
   */
  happiness: { neutral: 50, needs: 50, hunger: 20, brownout: 10, cap: 2, low: 0.4 },

  /** Land plots cost base × growth ^ (plots bought). */
  land: { base: 500, growth: 1.18 },
} as const;
