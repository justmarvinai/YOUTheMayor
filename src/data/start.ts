// What a new city starts with.

export const START = {
  /** Buildings that stand when the city is founded, by top-left tile. The Town Hall is centred on tile (0, 0). */
  buildings: [{ id: 'civic.town-hall', x: -2, y: -2 }],
  /** Time of day when a city is founded, from 0 to 1: late morning. */
  day: 0.3,
  /** Where the camera looks first, in tiles: the square in front of the Town Hall. */
  camera: { x: 0, y: 1 },
  /** The two halves of generated city names. Each is a string key holding a list separated by spaces. */
  names: { first: 'city.names.first', last: 'city.names.last' },
} as const;
