// A mayor's career: what one save holds. It has a list of cities; 0.0.1 always has exactly one, and the Prestige
// update adds more without changing the save format. Mayor-level state (level, skill tree, achievements, settings)
// joins it in later milestones.
import { newId } from '../core/ids';
import type { City } from './city';

export interface Career {
  readonly id: string;
  /** When the career began, in milliseconds since 1970. */
  readonly created: number;
  readonly cities: City[];
  /** The index of the city being played. */
  current: number;
}

export function newCareer(city: City, init: { id?: string; created?: number } = {}): Career {
  return { id: init.id ?? newId(), created: init.created ?? Date.now(), cities: [city], current: 0 };
}

/** The city being played. */
export function currentCity(career: Career): City {
  const city = career.cities[career.current];
  if (!city) throw new Error('A career without a current city');
  return city;
}
