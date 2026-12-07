// A city: one place the mayor rules. A career holds a list of them (the second comes with Prestige, after 0.0.1).
// Everything about a city lives in this object, so the simulation takes it as an argument and keeps no global
// state of its own.

import { newId } from '../core/ids';
import { hash2, Stream } from '../core/rng';
import { buildingIndex } from '../data/buildings';
import { LAND } from '../data/land';
import { START } from '../data/start';
import { type StringKey, t } from '../data/strings';
import { type AwayEarnings, Economy } from './economy';
import { Land } from './land';
import { mainland } from './world/terrain';
import { World } from './world/world';

/** The theme of all content in 0.0.1. */
export const THEME_CLASSIC = 'classic';

/** A pause between two frames from this long on counts as time away. */
const AWAY_GAP_MS = 1000;

export interface CityInit {
  seed: number;
  id?: string;
  name?: string;
  theme?: string;
  /** When the city was founded, in milliseconds since 1970. */
  created?: number;
  /** A test city: all land is open and it is never saved. */
  test?: boolean;
}

export class City {
  readonly id: string;
  name: string;
  readonly seed: number;
  readonly theme: string;
  readonly world: World;
  readonly land: Land;
  /** The named random streams of the simulation, saved with the city. */
  readonly random: { variants: Stream; bubbles: Stream };
  /** Coins, Food, rank, upgrades and everything they are worked out from. */
  readonly economy: Economy;
  readonly created: number;
  /** Time played in this city, in milliseconds. The world's clock runs with it. */
  playMs = 0;
  /** Milliseconds of play not yet turned into a simulation tick. */
  private pending = 0;
  /**
   * When the city was last played, as wall-clock time in milliseconds since 1970; 0 if it never was. Time away is
   * counted from it, and a save keeps it, so a city that waits in its slot while another is played keeps its own.
   */
  lastPlayed = 0;
  /** Time of day, 0 to 1. */
  day: number = START.day;
  /**
   * Where the camera looked when the city was last played, in art pixels, and its zoom; null for a new city.
   * Not part of the simulation: the page keeps it up to date and a save carries it, so a city opens where it was
   * left.
   */
  view: { x: number; y: number; zoom: number } | null = null;

  constructor(init: CityInit) {
    this.seed = init.seed | 0;
    this.id = init.id ?? newId();
    this.name = init.name ?? cityName(this.seed);
    this.theme = init.theme ?? THEME_CLASSIC;
    this.created = init.created ?? Date.now();
    this.world = new World(mainland(this.seed));
    this.land = new Land(init.test ?? false);
    this.random = {
      variants: new Stream(hash2(this.seed, 1, 9) * 4294967296),
      bubbles: new Stream(hash2(this.seed, 2, 9) * 4294967296),
    };
    this.economy = new Economy(this.world, this.random.bubbles);
    this.world.listener = this.economy;
  }

  /** Let `ms` of play pass: the clocks move, and the economy ticks ten times per second of it. */
  advance(ms: number): void {
    this.playMs += ms;
    this.world.now += ms;
    this.pending += ms;
    while (this.pending >= Economy.TICK_MS) {
      this.pending -= Economy.TICK_MS;
      this.economy.tick();
    }
  }

  /**
   * The city is being played at wall-clock time `now`. Time since it was last played that no frame covered (the
   * game closed, the tab hidden, the computer asleep) is time away, and is paid as one closed-form step
   * (docs/ECONOMY.md section 9). Returns that step, or null if there was no time away. Call it before `advance`.
   */
  resume(now: number): AwayEarnings | null {
    const last = this.lastPlayed;
    this.lastPlayed = now;
    // Frames come many times a second; a gap of a whole second is the game not being played.
    if (last <= 0 || now - last < AWAY_GAP_MS) return null;
    return this.economy.away(now - last);
  }

  /** Test cities (the stress city, the reference scenes) are never saved and may be built on anywhere. */
  get test(): boolean {
    return this.land.everywhere;
  }
}

/** A new city as a player gets it: the starting land around the town centre, and the Town Hall on it. */
export function foundCity(init: Omit<CityInit, 'test'>): City {
  const city = new City(init);
  const r = LAND.startRadius;
  for (let py = -r; py <= r; py++) for (let px = -r; px <= r; px++) city.land.grant(px, py);
  for (const b of START.buildings) city.world.place(buildingIndex(b.id), b.x, b.y, 0, Number.NEGATIVE_INFINITY);
  return city;
}

/** A generated name such as "Maplebrook", the same for the same seed. */
export function cityName(seed: number): string {
  const first = t(START.names.first as StringKey).split(' ');
  const last = t(START.names.last as StringKey).split(' ');
  const a = first[Math.floor(hash2(seed, 0, 31) * first.length)] as string;
  const b = last[Math.floor(hash2(seed, 1, 31) * last.length)] as string;
  return a + b;
}
