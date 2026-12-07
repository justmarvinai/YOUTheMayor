// Citizens and traffic: the people and cars that make the city look lived in (docs/ARCHITECTURE.md section 5,
// "Cosmetic agents"). They are not simulated individuals. They appear around the camera in proportion to the
// population living there and to the roads, walk or drive along the road graph, go into buildings and are gone.
// Nothing depends on them and nothing of them is saved. Their randomness is a stream of their own, so the
// simulation's streams never see it.

import { FLEET_LOOKS, VEHICLE_SIZE, type VehicleKind } from '../art/sprites/fleet';
import { CHILD_LOOKS, FOLK_TALL } from '../art/sprites/folk';
import { cell } from '../core/grid';
import { hash2, mulberry32 } from '../core/rng';
import { CHUNK_TILES, REGION_TILES, TS } from '../core/units';
import { BUILDINGS, type BuildingDef, type Family } from '../data/buildings';
import type { World } from '../sim/world/world';
import { back, crossing, type Door, DRIVE, DX, DY, type Mode, RoadGraph, STROLL, WALK } from './roadgraph';

/** Where moving things are drawn: what the renderer offers. Positions are in art pixels. */
export interface LifeSink {
  /** A standing sprite with its anchor at (x, y), drawn in front of everything whose sort line is above `sort`. */
  object(x: number, y: number, sort: number, sprite: number): void;
  /** A shape in the shadow layer, anchored at (x, y). */
  shadow(x: number, y: number, sprite: number): void;
  /** A glow, shown at night only, centred at (x, y), at a strength from 0 to 1. */
  glow(x: number, y: number, sprite: number, power: number): void;
}

/** The part of the world on screen, in art pixels. */
export interface LifeView {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The atlas entry of a sprite id. */
export type SpriteLookup = (id: string) => number;

/** How many people and cars may be about at once. The performance settings scale these. */
export interface LifeBudget {
  people: number;
  cars: number;
}

/** Tiles beyond the edge of the screen where agents still live, so they come into view and leave it. */
const MARGIN = 4;
/** The census covers this much more on every side, so a camera that moves a little needs no new one. */
const SLACK = 8;
/** At most this many buildings are looked at for a census. */
const CENSUS_MAX = 6000;
/**
 * People about for a population p around the camera: PEOPLE_PER_ROOT × √p, so a hamlet looks lively, plus a
 * share of p, so a city looks busy; but no more than one for every TILES_PER_PERSON tiles they can walk on.
 */
const PEOPLE_PER_ROOT = 1.6;
const PEOPLE_SHARE = 0.01;
const TILES_PER_PERSON = 2;
/** Cars in the same way, with no more than one for every TILES_PER_CAR tiles of road. */
const CARS_PER_ROOT = 0.6;
const CARS_SHARE = 0.004;
const TILES_PER_CAR = 10;
/** How long a trip lasts on average, in seconds: agents come out at the rate that keeps the numbers up. */
const TRIP_SECONDS = 15;
/** Agents that come out in one frame, at most. */
const SPAWNS_PER_FRAME = 4;
/** How far an agent looks for somewhere to go, in tiles searched. */
const ROUTE_LIMIT = 600;
/** Speeds in art pixels per second, and how much they vary. */
const WALK_SPEED = 10;
const WALK_SPREAD = 2.5;
const DRIVE_SPEED = 30;
const DRIVE_SPREAD = 6;
/** Step frames per second (art bible: two step frames and a standing one, 7 fps). */
const STEP_FPS = 7;
/** How many tiles someone wanders before looking for a door. */
const WANDER = { [WALK]: [6, 24], [STROLL]: [6, 24], [DRIVE]: [20, 60] } as const;
/** The chance, per tile, that someone who wanders stops for a moment. */
const PAUSE_CHANCE = 0.04;
/** A vehicle keeps this much room between itself and the one in front, in art pixels. */
const CAR_ROOM = 5;
/** Tiles ahead a vehicle looks for the one in front: as far as the longest two need between them. */
const CAR_REACH = 2;
/** Seconds a car waits for a busy junction before it goes anyway. */
const PATIENCE = 2.5;
/**
 * Seconds a car stands behind another before it squeezes past, and for how long it then ignores the cars in
 * front. A queue clears long before; this only unties a knot of cars that wait for each other.
 */
const STUCK = 6;
const SQUEEZE = 1;
/** The citizen looks of the art: people.citizen.v00 to v19, three frames each; they reach 10 rows above their feet. */
const LOOKS = 20;
const CITIZEN_TALL = 10;
/**
 * After them the looks of the new townsfolk: adults in hats, children and workers. A share of the people who come
 * out are children, and a share in hats; someone on the way to a works is dressed for it.
 */
const HAT0 = LOOKS;
const CHILD0 = HAT0 + FOLK_TALL.hat.length;
const WORKER0 = CHILD0 + CHILD_LOOKS;
const CHILD_SHARE = 0.12;
const HAT_SHARE = 0.22;
/** The family of buildings whose people go to work in overalls. */
const WORKS: Family = 'industry';
const CAR_COLOURS = ['red', 'blue', 'mustard', 'teal', 'white', 'purple', 'slate'] as const;
/** The vehicle views by direction: north (from behind), east, south (from the front), west. */
const CAR_VIEWS = ['u', 'r', 'd', 'l'] as const;

/** A kind of vehicle on the roads. Its sprites are `vehicle.<kind>.<look>.<view>`, its size is the art's. */
interface Vehicle {
  readonly kind: VehicleKind;
  readonly looks: readonly string[];
  /** Its speed as a share of a car's. */
  readonly pace: number;
  /**
   * How often it is chosen where it may come; and the most there may be of it, as a share of the vehicles wanted,
   * rounded down. The car is chosen whenever no other is.
   */
  readonly weight: number;
  readonly share: number;
  /**
   * The family of buildings it belongs to. Where no road leads in from out of sight it pulls out of one of them,
   * and at the end of its trip it goes into one; it only comes where one of them has its door on a road. Without
   * one it is a car: it pulls out of a home and goes into any building.
   */
  readonly family?: Family;
  /** It stops now and then where the door of a home is on its road, as a bus at its stops. */
  readonly stops?: boolean;
}

const VEHICLES: readonly Vehicle[] = [
  { kind: 'car', looks: CAR_COLOURS, pace: 1, weight: 1, share: 1 },
  // A van delivers to the shops and a lorry to the works.
  { kind: 'van', looks: FLEET_LOOKS.van, pace: 1, weight: 0.15, share: 0.15, family: 'shop' },
  { kind: 'truck', looks: FLEET_LOOKS.truck, pace: 0.8, weight: 0.12, share: 0.1, family: 'industry' },
  // The bus sets out from the Town Hall on a round of the town, stopping by the homes, and comes back to it.
  { kind: 'bus', looks: FLEET_LOOKS.bus, pace: 0.85, weight: 0.12, share: 1 / 12, family: 'civic', stops: true },
];
/** The kind of each vehicle by its `vk`: for tests and for the debug panel. */
export const VEHICLE_KINDS: readonly VehicleKind[] = VEHICLES.map((v) => v.kind);

/** Which of the townsfolk a person's look is. */
export function personKind(look: number): 'citizen' | 'hat' | 'child' | 'worker' {
  return look < HAT0 ? 'citizen' : look < CHILD0 ? 'hat' : look < WORKER0 ? 'child' : 'worker';
}

/** The chance that a bus stops by a home it passes, and for how long it stands, in seconds. */
const STOP_CHANCE = 0.35;
const STOP_SECONDS = [1.5, 3] as const;
const sizeOf = (a: Readonly<Agent>) => VEHICLE_SIZE[(VEHICLES[a.vk] as Vehicle).kind];
/**
 * How far a vehicle drives on past the edge of a building it goes into or comes out of: far enough to be out of
 * sight, a car 8 pixels.
 */
const deep = (a: Agent): number => Math.ceil(sizeOf(a).len / 2) + 1;

/** How many ways lead off a tile, from its links. */
function arms(links: number): number {
  return (links & 1) + ((links >> 1) & 1) + ((links >> 2) & 1) + ((links >> 3) & 1);
}

/** A person's look from one number in [0, 1): a child, an adult in a hat, or one of the citizens. */
function personLook(u: number): number {
  if (u < CHILD_SHARE) return CHILD0 + Math.floor((u / CHILD_SHARE) * CHILD_LOOKS);
  if (u < CHILD_SHARE + HAT_SHARE) return HAT0 + Math.floor(((u - CHILD_SHARE) / HAT_SHARE) * FOLK_TALL.hat.length);
  return Math.floor(((u - CHILD_SHARE - HAT_SHARE) / (1 - CHILD_SHARE - HAT_SHARE)) * LOOKS);
}

export const PERSON = 0;
export const CAR = 1;

/** One person or car. Agents live in a pool and are reused. */
export class Agent {
  kind = PERSON;
  mode: Mode = WALK;
  alive = false;
  /** The tile it is on, and the way across it: in towards `din`, out towards `dout`. */
  tx = 0;
  ty = 0;
  din = 0;
  dout = 0;
  /** The line across the tile in world pixels, its number of points, the segment it is on and how far along. */
  readonly pts: number[] = [0, 0, 0, 0, 0, 0, 0, 0];
  n = 0;
  seg = 0;
  along = 0;
  /** Distance to the right of the middle line at the edge it leaves the tile by. */
  out = 0;
  x = 0;
  y = 0;
  /** Which way it is heading: the unit vector of its segment. */
  hx = 1;
  hy = 0;
  /** +1 keeps to the right of the way, -1 to the left. Cars always keep right. */
  side = 1;
  /** Which of VEHICLES it is, for a vehicle. */
  vk = 0;
  /** The speed it likes, and (cars) the speed it has. */
  speed = WALK_SPEED;
  v = 0;
  /** Seconds a car has stood behind another; below zero while it squeezes past. */
  blocked = 0;
  /** Seconds a car has waited at the edge of a busy junction. */
  waited = 0;
  look = 0;
  phase = 0;
  /** The steps still to take, and the building to go into at the end of them, by its door. */
  readonly route: number[] = [];
  ri = 0;
  target = -1;
  targetDoor = 0;
  targetAt = 0;
  /** Tiles left to wander before looking for a door. */
  wander = 0;
  /** Seconds to stand still. */
  pause = 0;
  /** The tile's line ends inside a building: when it is walked, the agent has gone in. */
  entering = false;
  /** The home it came out of, or -1. */
  home = -1;
  /**
   * The sort line of the building a car drives into or comes out of, in world pixels, or NaN. While the car is
   * at it the car is drawn behind it, so the building hides the part that is inside, as if it were a garage.
   */
  gate = Number.NaN;
  /** For the name and the thought shown when it is clicked. */
  seed = 0;
  /** How often the mayor clicked it: each click brings another thought. */
  asked = 0;
  /** The next car in the same tile bucket this frame. */
  next: Agent | null = null;
}

/** A building agents go into: its door for the way they come. */
interface Entrance {
  id: number;
  d: number;
  o: number;
  family: Family;
}

/** A building agents come out of, at its door: a home by how many live there, any other as one. */
interface Home extends Entrance {
  citizens: number;
  mode: Mode;
  tx: number;
  ty: number;
}

export class Life {
  readonly graph: RoadGraph;
  readonly budget: LifeBudget = { people: 400, cars: 200 };
  /** The share of the budgets the performance setting allows (src/ui/quality.ts). */
  scale = 1;
  /** Agents that went into a building since the start: for tests. */
  entered = 0;
  /** The person the mayor is talking to, who stands still meanwhile; null for none. */
  private holding: Agent | null = null;
  private readonly world: World;
  private readonly rng: () => number;
  private readonly agents: Agent[] = [];
  private count = 0;
  private nPeople = 0;
  private nCars = 0;
  /** Vehicles about of each kind of VEHICLES. */
  private readonly nByKind: number[] = VEHICLES.map(() => 0);
  private clock = 0;
  /**
   * Atlas entries: [look][frame] for people, with how far each look reaches above the feet; [kind][look][direction]
   * for vehicles; their shadows, by kind from the side; and the headlight.
   */
  private readonly looks: number[][];
  private readonly tall: number[];
  private readonly carLooks: number[][][];
  private readonly personShadow: number;
  private readonly sideShadows: number[];
  private readonly endShadow: number;
  private readonly headlight: number;

  // ── the census: what is around the camera ──
  private readonly censusAt = { x0: 0, y0: 0, x1: -1, y1: -1 };
  private censusRev = -1;
  /** Doors by tile (key relative to the census area): on ways, for strollers, and on roads. */
  private readonly walkDoors = new Map<number, Entrance>();
  private readonly strollDoors = new Map<number, Entrance>();
  private readonly driveDoors = new Map<number, Entrance>();
  private readonly homes: Home[] = [];
  /** Buildings whose door is on a road, by family, so that a vehicle can pull out of one: a car out of a home. */
  private readonly garages = new Map<Family, Home[]>();
  private pop = 0;
  /** Tiles people walk on and tiles cars drive on, inside the area, as keys. */
  private readonly ways: number[] = [];
  private readonly drives: number[] = [];
  private readonly found: number[] = [];
  private readonly door: Door = { tx: 0, ty: 0, d: 0, o: 0 };
  /** Cars by tile this frame: the first of each bucket. */
  private readonly buckets = new Map<number, Agent>();
  /** The area where agents live this frame, in tiles: the screen and a margin; and the screen itself. */
  private ax0 = 0;
  private ay0 = 0;
  private ax1 = -1;
  private ay1 = -1;
  private vx0 = 0;
  private vy0 = 0;
  private vx1 = -1;
  private vy1 = -1;
  private walkerDue = 0;
  private carDue = 0;
  /** Homes reached over open ground: strollers need no ways. */
  private strollers = 0;

  constructor(world: World, seed: number, sprite: SpriteLookup) {
    this.world = world;
    this.graph = new RoadGraph(world);
    this.rng = mulberry32(Math.floor(hash2(seed, 5, 77) * 4294967296));
    const frames = (id: string): number[] => [0, 1, 2].map((f) => sprite(`${id}.f${f}`));
    this.looks = [
      ...Array.from({ length: LOOKS }, (_, i) => frames(`people.citizen.v${String(i).padStart(2, '0')}`)),
      ...FOLK_TALL.hat.map((_, i) => frames(`people.hat.v${i}`)),
      ...FOLK_TALL.child.map((_, i) => frames(`people.child.v${i}`)),
      ...FOLK_TALL.worker.map((_, i) => frames(`people.worker.v${i}`)),
    ];
    this.tall = [
      ...this.looks.slice(0, LOOKS).map(() => CITIZEN_TALL),
      ...FOLK_TALL.hat,
      ...FOLK_TALL.child,
      ...FOLK_TALL.worker,
    ];
    this.carLooks = VEHICLES.map((k) =>
      k.looks.map((c) => CAR_VIEWS.map((v) => sprite(`vehicle.${k.kind}.${c}.${v}`))),
    );
    this.personShadow = sprite('people#shadow');
    this.sideShadows = VEHICLES.map((k) => sprite(`vehicle.${k.kind}.side#shadow`));
    this.endShadow = sprite('vehicle.car.end#shadow');
    this.headlight = sprite('fx.glow.s');
  }

  /** How many people and cars are about. */
  get people(): number {
    return this.nPeople;
  }

  get cars(): number {
    return this.nCars;
  }

  /** How many people the population and the ways around the camera call for. */
  get wantedPeople(): number {
    const byPeople = PEOPLE_PER_ROOT * Math.sqrt(this.pop) + PEOPLE_SHARE * this.pop;
    const room = (this.ways.length + this.strollers * 8) / TILES_PER_PERSON;
    return Math.min(this.most(PERSON), Math.round(Math.min(byPeople, room)));
  }

  /** How many cars the population and the roads around the camera call for. */
  get wantedCars(): number {
    const byPeople = CARS_PER_ROOT * Math.sqrt(this.pop) + CARS_SHARE * this.pop;
    return Math.min(this.most(CAR), Math.round(Math.min(byPeople, this.drives.length / TILES_PER_CAR)));
  }

  /** The most people or vehicles that may be about: the budget, scaled by the performance setting. */
  private most(kind: number): number {
    return Math.round((kind === PERSON ? this.budget.people : this.budget.cars) * this.scale);
  }

  /** Move everyone on by `dt` seconds, bring agents out where they are wanted and take away those out of sight. */
  update(dt: number, view: LifeView): void {
    this.clock += dt;
    this.vx0 = Math.floor(view.x0 / TS);
    this.vy0 = Math.floor(view.y0 / TS);
    this.vx1 = Math.floor(view.x1 / TS);
    this.vy1 = Math.floor(view.y1 / TS);
    this.ax0 = this.vx0 - MARGIN;
    this.ay0 = this.vy0 - MARGIN;
    this.ax1 = this.vx1 + MARGIN;
    this.ay1 = this.vy1 + MARGIN;
    this.census();
    this.bucketCars();

    for (let i = 0; i < this.count; ) {
      const a = this.agents[i] as Agent;
      if (this.move(a, dt) && a.tx >= this.ax0 && a.tx <= this.ax1 && a.ty >= this.ay0 && a.ty <= this.ay1) i++;
      else this.release(i);
    }

    // A place seen for the first time: people and cars are already out and about.
    const people = this.wantedPeople;
    if (this.nPeople < people * 0.5 && this.ways.length)
      for (let k = this.nPeople; k < people * 0.5; k++) if (!this.spawnOnWay(PERSON, false)) break;
    // Then as many come out as go in, about: a steady flow, a little random.
    this.walkerDue = this.nPeople < people ? this.walkerDue + (dt * people * (0.5 + this.rng())) / TRIP_SECONDS : 0;
    for (let k = 0; this.walkerDue >= 1 && k < SPAWNS_PER_FRAME && this.homes.length; k++, this.walkerDue--)
      this.spawnAtHome(PERSON);
    const cars = this.wantedCars;
    if (this.nCars < cars * 0.5 && this.drives.length)
      for (let k = this.nCars; k < cars * 0.5; k++) if (!this.spawnOnWay(CAR, false, this.vehicleKind())) break;
    this.carDue = this.nCars < cars ? this.carDue + (dt * cars * (0.5 + this.rng())) / TRIP_SECONDS : 0;
    for (let k = 0; this.carDue >= 1 && k < SPAWNS_PER_FRAME; k++, this.carDue--) {
      // Vehicles drive in from out of sight where the roads lead there, and otherwise pull out of a building of
      // theirs: a car out of a home.
      const vk = this.vehicleKind();
      if (!this.spawnOnWay(CAR, true, vk)) this.spawnAtHome(CAR, vk);
    }
  }

  draw(sink: LifeSink): void {
    for (let i = 0; i < this.count; i++) {
      const a = this.agents[i] as Agent;
      const x = Math.round(a.x);
      if (a.kind === PERSON) {
        const y = Math.round(a.y);
        const frame = a.pause > 0 || a === this.holding ? 0 : 1 + (Math.floor(this.clock * STEP_FPS + a.phase) & 1);
        sink.shadow(x, y, this.personShadow);
        // One line lower than the feet, so someone at a building's front edge is drawn in front of it.
        sink.object(x, y, y + 1, (this.looks[a.look] as number[])[frame] as number);
        continue;
      }
      const dir = Math.abs(a.hx) >= Math.abs(a.hy) ? (a.hx >= 0 ? 1 : 3) : a.hy >= 0 ? 2 : 0;
      const sideways = dir === 1 || dir === 3;
      const size = sizeOf(a);
      // The line is the middle of the vehicle seen from above: its wheels are a little below it from the side,
      // and from the front or back the sprite (anchored at its bottom) is centred on it.
      const y = Math.round(a.y) + (sideways ? 2 : Math.ceil(size.end / 2));
      // Its top row reaching over a building's edge: a car stands 8 rows over its anchor from the side, 10 from an end.
      const top = sideways ? size.side + 2 : size.end + 1;
      const sort = y - top < a.gate ? Math.min(y + 2, a.gate - 1) : y + 2;
      sink.shadow(x, y, sideways ? (this.sideShadows[a.vk] as number) : this.endShadow);
      sink.object(x, y, sort, ((this.carLooks[a.vk] as number[][])[a.look] as number[])[dir] as number);
      // No headlights from inside a building. From the side they shine a little ahead of the nose; ahead of the
      // front, on the road; and from behind, over the roof.
      const bx = a.tx * TS;
      const by = a.ty * TS;
      if (a.x >= bx && a.x <= bx + TS && a.y >= by && a.y <= by + TS) {
        const gx = sideways ? x + (DX[dir] as number) * (size.len / 2 + 1.5) : x;
        const gy = sideways ? y - 3 : dir === 2 ? y + 4 : y - top;
        sink.glow(gx, gy, this.headlight, 0.6);
      }
    }
  }

  /** For tests: every agent. */
  each(fn: (a: Readonly<Agent>) => void): void {
    for (let i = 0; i < this.count; i++) fn(this.agents[i] as Agent);
  }

  /**
   * The person drawn at the world point (wx, wy), or null; the one in front where several overlap. `slop` widens
   * every figure by that many art pixels on each side, so that a small one is easy to hit from far out.
   */
  personAt(wx: number, wy: number, slop = 0): Agent | null {
    let best: Agent | null = null;
    let front = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < this.count; i++) {
      const a = this.agents[i] as Agent;
      if (a.kind !== PERSON) continue;
      const x = Math.round(a.x);
      const y = Math.round(a.y);
      // The figure with its outline: seven pixels wide around x, from its top down to the feet.
      const top = y - (this.tall[a.look] as number);
      if (wx < x - 3 - slop || wx >= x + 4 + slop || wy < top - slop || wy >= y + 1 + slop) continue;
      if (y > front) {
        best = a;
        front = y;
      }
    }
    return best;
  }

  /** How many rows a person's figure reaches above the point they stand on: a child less, a hat more. */
  tallOf(a: Readonly<Agent>): number {
    return a.kind === PERSON ? (this.tall[a.look] as number) : 0;
  }

  /** Stop a person to talk to them, or let them go on with null. They stand until let go, or until out of sight. */
  hold(a: Agent | null): void {
    this.holding = a?.alive && a.kind === PERSON ? a : null;
  }

  /** The person the mayor is talking to; null when none, or when they have gone out of sight. */
  get held(): Readonly<Agent> | null {
    return this.holding;
  }

  // ── moving ──────────────────────────────────────────────────────────────────────────────

  /** Move an agent on. False when it is gone: into a building, or off every way. */
  private move(a: Agent, dt: number): boolean {
    if (a === this.holding) return true;
    if (a.pause > 0) {
      a.pause -= dt;
      return true;
    }
    let dist = a.kind === CAR ? this.drive(a, dt) : a.speed * dt;
    while (dist > 0) {
      const p = a.pts;
      const i = a.seg * 2;
      const ax = p[i] as number;
      const ay = p[i + 1] as number;
      const bx = p[i + 2] as number;
      const by = p[i + 3] as number;
      const len = Math.hypot(bx - ax, by - ay);
      if (len > 0) {
        a.hx = (bx - ax) / len;
        a.hy = (by - ay) / len;
      }
      if (a.along + dist < len) {
        a.along += dist;
        const k = a.along / len;
        a.x = ax + (bx - ax) * k;
        a.y = ay + (by - ay) * k;
        return true;
      }
      a.x = bx;
      a.y = by;
      if (a.seg + 2 >= a.n && a.kind === CAR && !a.entering && this.junctionBusy(a)) {
        // Wait at the edge for the junction to clear, but not for ever.
        a.along = len;
        a.v = 0;
        a.waited += dt;
        return true;
      }
      dist -= len - a.along;
      a.along = 0;
      if (++a.seg < a.n - 1) continue;
      // The edge of the tile.
      if (a.entering) {
        this.entered++;
        return false;
      }
      a.tx += DX[a.dout] as number;
      a.ty += DY[a.dout] as number;
      a.din = a.dout;
      a.waited = 0;
      a.gate = Number.NaN;
      if (!this.next(a, a.out)) return false;
      if (a.pause > 0) return true;
    }
    return true;
  }

  /** How far a car gets this frame: up to its speed, braking for the car in front. */
  private drive(a: Agent, dt: number): number {
    let stop = false;
    if (a.blocked < 0) a.blocked = Math.min(0, a.blocked + dt);
    else if (this.carAhead(a)) {
      a.blocked += dt;
      if (a.blocked > STUCK) a.blocked = -SQUEEZE;
      else stop = true;
    } else a.blocked = 0;
    a.v += ((stop ? 0 : a.speed) - a.v) * Math.min(1, dt * (stop ? 10 : 2.5));
    return a.v * dt;
  }

  /**
   * Whether another vehicle is close in front of this one in its lane: nearer, centre to centre, than half the
   * length of each and some room. It looks in the tiles ahead, and one to each side for a bend.
   */
  private carAhead(a: Agent): boolean {
    const along = Math.abs(a.hx) >= Math.abs(a.hy);
    const fx = along ? (a.hx >= 0 ? 1 : -1) : 0;
    const fy = along ? 0 : a.hy >= 0 ? 1 : -1;
    const half = sizeOf(a).len / 2 + CAR_ROOM;
    for (let k = -1; k <= CAR_REACH; k++)
      for (let s = -1; s <= 1; s++) {
        const key = this.key(a.tx + fx * k + fy * s, a.ty + fy * k + fx * s);
        for (let b: Agent | null | undefined = this.buckets.get(key); b; b = b.next) {
          if (b === a || !b.alive) continue;
          const gap = half + sizeOf(b).len / 2;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const ahead = dx * a.hx + dy * a.hy;
          if (ahead <= 0 || ahead >= gap || Math.abs(dx * a.hy - dy * a.hx) >= 3) continue;
          // Two that each have the other in front, crossing in a junction: one of them goes first.
          const behind = -(dx * b.hx + dy * b.hy);
          if (behind > 0 && behind < gap && Math.abs(dx * b.hy - dy * b.hx) < 3 && a.seed < b.seed) continue;
          return true;
        }
      }
    return false;
  }

  /** Whether the junction a car is about to drive onto has a car crossing it. */
  private junctionBusy(a: Agent): boolean {
    if (a.waited >= PATIENCE) return false;
    const nx = a.tx + (DX[a.dout] as number);
    const ny = a.ty + (DY[a.dout] as number);
    // Fewer than three arms is no junction.
    if (arms(this.graph.links(nx, ny, DRIVE)) < 3) return false;
    for (let b: Agent | null | undefined = this.buckets.get(this.key(nx, ny)); b; b = b.next)
      if (b !== a && b.alive && b.hx * a.hx + b.hy * a.hy < 0.7) return true;
    return false;
  }

  /** Sort the cars into buckets by tile, for the checks between cars. */
  private bucketCars(): void {
    this.buckets.clear();
    for (let i = 0; i < this.count; i++) {
      const a = this.agents[i] as Agent;
      if (a.kind !== CAR) continue;
      const k = this.key(a.tx, a.ty);
      a.next = this.buckets.get(k) ?? null;
      this.buckets.set(k, a);
    }
  }

  /**
   * Decide where an agent that has just come onto its tile goes next, and lay its line across the tile. `oin`
   * is where it came in. False if it has nowhere to go.
   */
  private next(a: Agent, oin: number): boolean {
    const g = this.graph;
    const links = g.links(a.tx, a.ty, a.mode);
    let d = -1;
    if (a.ri < a.route.length) {
      const step = a.route[a.ri] as number;
      if (links & (1 << step)) {
        a.ri++;
        d = step;
      } else {
        // The way changed under the route.
        a.route.length = 0;
        a.target = -1;
      }
    } else if (a.target >= 0) {
      if (this.world.entities.alive(a.target)) return this.goIn(a, a.target, a.targetDoor, oin, a.targetAt);
      a.target = -1;
    }
    if (d < 0) {
      if (a.wander <= 0) {
        if (this.findDoor(a, false)) return this.next(a, oin);
        // No door in reach. Out of sight a vehicle drives on out of town; the rest wander before looking again.
        if (a.kind === CAR && !this.inSight(a.tx, a.ty)) return false;
        this.wanderFor(a);
      }
      a.wander--;
      d = this.pickTurn(links, a.din);
      if (d < 0) {
        // Nowhere to go: back in at home if it is right here, else gone.
        if (a.home >= 0 && this.world.entities.alive(a.home) && a.route.length === 0) {
          const dh = back(a.din);
          if (this.world.peekOccupant(a.tx + (DX[dh] as number), a.ty + (DY[dh] as number)) === a.home)
            return this.goIn(a, a.home, dh, oin, 0);
        }
        return false;
      }
      if (a.kind === PERSON && a.wander > 0 && this.rng() < PAUSE_CHANCE) a.pause = 1 + this.rng() * 2.5;
    }
    // A bus stops by a home's door now and then, where the road runs on and not in a junction.
    const stop = a.kind === CAR && (VEHICLES[a.vk] as Vehicle).stops && arms(links) < 3;
    if (stop && this.driveDoors.get(this.key(a.tx, a.ty))?.family === 'home' && this.rng() < STOP_CHANCE) {
      a.pause = STOP_SECONDS[0] + this.rng() * (STOP_SECONDS[1] - STOP_SECONDS[0]);
      a.v = 0;
    }
    a.dout = d;
    const out = a.side * g.edge(a.tx, a.ty, a.tx + (DX[d] as number), a.ty + (DY[d] as number), a.mode);
    this.lay(a, oin, out);
    return true;
  }

  /** Lay the line from where the agent came in to the door of building `id` on the tile's edge in direction `d`. */
  private goIn(a: Agent, id: number, d: number, oin: number, at: number): boolean {
    a.dout = d;
    a.entering = true;
    this.lay(a, oin, at);
    if (a.kind === CAR) {
      // A car drives on into it, out of sight.
      const k = (a.n - 1) * 2;
      a.pts[k] = (a.pts[k] as number) + (DX[d] as number) * deep(a);
      a.pts[k + 1] = (a.pts[k + 1] as number) + (DY[d] as number) * deep(a);
      a.gate = this.sortLine(id);
    }
    return true;
  }

  /** The line a building sorts by: the bottom edge of its footprint, in world pixels. */
  private sortLine(id: number): number {
    const e = this.world.entities;
    return ((e.y[id] as number) + (BUILDINGS[e.def[id] as number] as BuildingDef).fh) * TS;
  }

  private lay(a: Agent, oin: number, out: number): void {
    a.n = crossing(a.din, a.dout, oin, out, a.pts);
    const bx = a.tx * TS;
    const by = a.ty * TS;
    for (let k = 0; k < a.n; k++) {
      a.pts[k * 2] = (a.pts[k * 2] as number) + bx;
      a.pts[k * 2 + 1] = (a.pts[k * 2 + 1] as number) + by;
    }
    a.seg = 0;
    a.along = 0;
    a.out = out;
  }

  /** A random way on, not back the way it came unless there is no other. -1 if there is no way at all. */
  private pickTurn(links: number, din: number): number {
    const fwd = links & ~(1 << back(din));
    const m = fwd || links;
    if (!m) return -1;
    let n = 0;
    for (let d = 0; d < 4; d++) if (m & (1 << d)) n++;
    let k = Math.floor(this.rng() * n);
    for (let d = 0; d < 4; d++) if (m & (1 << d) && k-- === 0) return d;
    return -1;
  }

  private wanderFor(a: Agent): void {
    const [lo, hi] = WANDER[a.mode];
    a.wander = lo + Math.floor(this.rng() * (hi - lo));
  }

  /**
   * Plan a way from where the agent is to the door of a building around it. Someone who has just come out goes
   * somewhere else than home, and not always to the nearest door; someone who has wandered goes in at the
   * nearest door, home included. False if none is in reach.
   */
  private findDoor(a: Agent, first: boolean): boolean {
    if (!this.walkDoors.size && !this.strollDoors.size) return false;
    // A van goes to a shop, a lorry to a works, the bus back to the Town Hall.
    const family = a.kind === CAR ? (VEHICLES[a.vk] as Vehicle).family : undefined;
    let hit: Entrance | undefined;
    const steps = this.graph.route(a.tx, a.ty, a.mode, ROUTE_LIMIT, (x, y) => {
      if (x === a.tx && y === a.ty) return false;
      const v = this.doorAt(x, y, a.mode);
      if (!v || (family && v.family !== family)) return false;
      if (first && (v.id === a.home || this.rng() > 0.4)) return false;
      hit = v;
      return true;
    });
    if (!steps || !hit) return false;
    a.route.length = 0;
    for (const s of steps) a.route.push(s);
    a.ri = 0;
    a.target = hit.id;
    a.targetDoor = hit.d;
    a.targetAt = hit.o;
    return true;
  }

  /** The door on a tile for an agent moving in `mode`: a stroller can reach the doors on ways as well. */
  private doorAt(x: number, y: number, mode: Mode): Entrance | undefined {
    const k = this.key(x, y);
    if (k < 0) return undefined;
    if (mode === DRIVE) return this.driveDoors.get(k);
    return (mode === STROLL ? this.strollDoors.get(k) : undefined) ?? this.walkDoors.get(k);
  }

  // ── coming and going ────────────────────────────────────────────────────────────────────

  /** An agent from the pool, set up as a person or as a vehicle of kind `vk`; undefined over the budget. */
  private take(kind: number, vk = 0): Agent | undefined {
    if ((kind === PERSON ? this.nPeople : this.nCars) >= this.most(kind)) return undefined;
    let a = this.agents[this.count];
    if (!a) {
      a = new Agent();
      this.agents.push(a);
    }
    this.count++;
    if (kind === PERSON) this.nPeople++;
    else {
      this.nCars++;
      this.nByKind[vk] = (this.nByKind[vk] as number) + 1;
    }
    const r = this.rng;
    const vehicle = VEHICLES[vk] as Vehicle;
    a.kind = kind;
    a.alive = true;
    a.vk = kind === CAR ? vk : 0;
    a.side = kind === CAR || r() < 0.5 ? 1 : -1;
    a.speed =
      kind === CAR
        ? (DRIVE_SPEED + (r() * 2 - 1) * DRIVE_SPREAD) * vehicle.pace
        : WALK_SPEED + (r() * 2 - 1) * WALK_SPREAD;
    a.v = a.speed;
    a.blocked = 0;
    a.waited = 0;
    a.look = kind === CAR ? Math.floor(r() * vehicle.looks.length) : personLook(r());
    a.phase = r() * 2;
    a.seed = Math.floor(r() * 4294967296);
    a.asked = 0;
    a.route.length = 0;
    a.ri = 0;
    a.target = -1;
    a.pause = 0;
    a.entering = false;
    a.home = -1;
    a.gate = Number.NaN;
    a.mode = kind === CAR ? DRIVE : WALK;
    this.wanderFor(a);
    return a;
  }

  private release(i: number): void {
    const last = this.count - 1;
    const a = this.agents[i] as Agent;
    a.alive = false;
    if (a === this.holding) this.holding = null;
    if (a.kind === PERSON) this.nPeople--;
    else {
      this.nCars--;
      this.nByKind[a.vk] = (this.nByKind[a.vk] as number) - 1;
    }
    this.agents[i] = this.agents[last] as Agent;
    this.agents[last] = a;
    this.count--;
  }

  /**
   * Someone comes out of the door of a home, chosen by how many live there; a vehicle of kind `vk` out of a
   * building of its family whose door is on a road, a car out of a home.
   */
  private spawnAtHome(kind: number, vk = 0): void {
    const list = kind === CAR ? this.garages.get((VEHICLES[vk] as Vehicle).family ?? 'home') : this.homes;
    if (!list?.length) return;
    let total = 0;
    for (const h of list) total += h.citizens;
    let pick = this.rng() * total;
    let home = list[0] as Home;
    for (const h of list) {
      pick -= h.citizens;
      if (pick < 0) {
        home = h;
        break;
      }
    }
    if (home.tx < this.ax0 || home.tx > this.ax1 || home.ty < this.ay0 || home.ty > this.ay1) return;
    const a = this.take(kind, vk);
    if (!a) return;
    a.mode = kind === CAR ? DRIVE : home.mode;
    a.home = home.id;
    a.tx = home.tx;
    a.ty = home.ty;
    a.din = back(home.d);
    // Most people go somewhere; the others, and most cars, wander first.
    if (this.rng() < (kind === CAR ? 0.25 : 0.7)) this.findDoor(a, true);
    // Someone on the way to a works goes in overalls; the door hides the change.
    if (kind === PERSON && a.target >= 0 && this.familyOf(a.target) === WORKS)
      a.look = WORKER0 + (a.seed % FOLK_TALL.worker.length);
    // Out of the door: the right of the way out is the left of the way in.
    if (!this.next(a, -home.o)) {
      this.release(this.count - 1);
      return;
    }
    if (kind === CAR) {
      // A car comes out from inside, where the building hides it.
      a.pts[0] = (a.pts[0] as number) - (DX[a.din] as number) * deep(a);
      a.pts[1] = (a.pts[1] as number) - (DY[a.din] as number) * deep(a);
      a.gate = this.sortLine(home.id);
      a.v = 0;
    }
    a.x = a.pts[0] as number;
    a.y = a.pts[1] as number;
  }

  /**
   * Someone already on their way: on a random way tile (a road for a car), out of sight if possible, or only out
   * of sight with `hidden`. False if no agent could be placed.
   */
  private spawnOnWay(kind: number, hidden: boolean, vk = 0): boolean {
    const tiles = kind === CAR ? this.drives : this.ways;
    const mode = kind === CAR ? DRIVE : WALK;
    const n = tiles.length;
    if (!n) return false;
    let key = -1;
    let out = false;
    // Out of sight where it must be, as long as one of a few tiles tried is; anywhere in the area for a place seen
    // for the first time, so that what is on screen has its people already about.
    for (let tries = 0; tries < (hidden ? 8 : 1) && !out; tries++) {
      key = tiles[Math.floor(this.rng() * n)] as number;
      const [x, y] = this.unkey(key);
      out = x < this.vx0 || x > this.vx1 || y < this.vy0 || y > this.vy1;
    }
    if (hidden && !out) return false;
    const [tx, ty] = this.unkey(key);
    const links = this.graph.links(tx, ty, mode);
    if (!links) return true;
    // Not onto another vehicle.
    if (kind === CAR && !this.roomFor(tx, ty, vk)) return true;
    const a = this.take(kind, vk);
    if (!a) return false;
    a.mode = mode;
    a.tx = tx;
    a.ty = ty;
    // Came in from one of the linked sides.
    let from = -1;
    for (let d = 0, k = Math.floor(this.rng() * 4); d < 4 && from < 0; d++)
      if (links & (1 << ((k + d) & 3))) from = (k + d) & 3;
    a.din = back(from);
    const oin = a.side * this.graph.edge(tx, ty, tx + (DX[from] as number), ty + (DY[from] as number), mode);
    if (!this.next(a, oin)) {
      this.release(this.count - 1);
      return true;
    }
    // Somewhere along the first part of the line.
    const p = a.pts;
    const len = Math.hypot((p[2] as number) - (p[0] as number), (p[3] as number) - (p[1] as number));
    a.along = this.rng() * len * 0.9;
    const k = len > 0 ? a.along / len : 0;
    a.x = (p[0] as number) + ((p[2] as number) - (p[0] as number)) * k;
    a.y = (p[1] as number) + ((p[3] as number) - (p[1] as number)) * k;
    if (len > 0) {
      a.hx = ((p[2] as number) - (p[0] as number)) / len;
      a.hy = ((p[3] as number) - (p[1] as number)) / len;
    }
    if (kind === CAR) {
      a.next = this.buckets.get(key) ?? null;
      this.buckets.set(key, a);
    }
    return true;
  }

  /**
   * Which kind of vehicle comes: by weight among those not too many already, and with somewhere to go; a car
   * when none of the others may come (and then without drawing a number, so a village's cars are as they were).
   */
  private vehicleKind(): number {
    const wanted = this.wantedCars;
    let total = 0;
    for (let i = 1; i < VEHICLES.length; i++) if (this.mayCome(i, wanted)) total += (VEHICLES[i] as Vehicle).weight;
    if (total === 0) return 0;
    let pick = this.rng() * (total + (VEHICLES[0] as Vehicle).weight);
    for (let i = 1; i < VEHICLES.length; i++) {
      if (!this.mayCome(i, wanted)) continue;
      pick -= (VEHICLES[i] as Vehicle).weight;
      if (pick < 0) return i;
    }
    return 0;
  }

  private mayCome(i: number, wanted: number): boolean {
    const k = VEHICLES[i] as Vehicle;
    if ((this.nByKind[i] as number) >= Math.floor(k.share * wanted)) return false;
    return !k.family || this.garages.has(k.family);
  }

  /** Whether a vehicle of kind `vk` can come onto a tile: no other on it, and none near it if either is long. */
  private roomFor(tx: number, ty: number, vk: number): boolean {
    const long = VEHICLE_SIZE[(VEHICLES[vk] as Vehicle).kind].len > TS;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++)
        for (let b: Agent | null | undefined = this.buckets.get(this.key(tx + i, ty + j)); b; b = b.next) {
          if (!b.alive) continue;
          if ((i === 0 && j === 0) || long || sizeOf(b).len > TS) return false;
        }
    return true;
  }

  private inSight(tx: number, ty: number): boolean {
    return tx >= this.vx0 && tx <= this.vx1 && ty >= this.vy0 && ty <= this.vy1;
  }

  private familyOf(id: number): Family {
    return (BUILDINGS[this.world.entities.def[id] as number] as BuildingDef).family;
  }

  // ── the census ──────────────────────────────────────────────────────────────────────────

  /** Look again at what is around the camera when the camera has left the area of the last look, or it changed. */
  private census(): void {
    const c = this.censusAt;
    const rev = this.revision(c.x0, c.y0, c.x1, c.y1);
    const inside = this.ax0 >= c.x0 && this.ay0 >= c.y0 && this.ax1 <= c.x1 && this.ay1 <= c.y1;
    if (inside && rev === this.censusRev) {
      this.listWays(false);
      return;
    }
    c.x0 = this.ax0 - SLACK;
    c.y0 = this.ay0 - SLACK;
    c.x1 = this.ax1 + SLACK;
    c.y1 = this.ay1 + SLACK;
    this.censusRev = this.revision(c.x0, c.y0, c.x1, c.y1);

    const w = this.world;
    const e = w.entities;
    const g = this.graph;
    const d = this.door;
    this.walkDoors.clear();
    this.strollDoors.clear();
    this.driveDoors.clear();
    this.homes.length = 0;
    this.garages.clear();
    this.pop = 0;
    this.strollers = 0;
    // A building whose top-left tile lies a little outside can still reach in.
    for (const id of w.entitiesInRect(c.x0 - 4, c.y0 - 4, c.x1, c.y1, this.found, CENSUS_MAX)) {
      const def = BUILDINGS[e.def[id] as number] as BuildingDef;
      if (!def.door) continue;
      let mode: Mode = WALK;
      if (!g.door(id, WALK, d)) {
        if (!g.door(id, STROLL, d)) continue;
        mode = STROLL;
      }
      const k = this.key(d.tx, d.ty);
      if (k < 0) continue;
      const entrance = { id, d: d.d, o: d.o, family: def.family };
      const doors = mode === WALK ? this.walkDoors : this.strollDoors;
      if (!doors.has(k)) doors.set(k, entrance);
      const road = mode === WALK && g.passable(d.tx, d.ty, DRIVE);
      if (road && !this.driveDoors.has(k)) this.driveDoors.set(k, entrance);
      const home: Home = { ...entrance, citizens: def.home?.citizens ?? 1, mode, tx: d.tx, ty: d.ty };
      if (def.home) {
        this.homes.push(home);
        if (mode === STROLL) this.strollers++;
        this.pop += def.home.citizens;
      }
      if (road) {
        const list = this.garages.get(def.family);
        if (list) list.push(home);
        else this.garages.set(def.family, [home]);
      }
    }
    this.listWays(true);
  }

  /**
   * The ways inside the area, from the chunks that exist (a chunk nobody changed has none). Done again when the
   * area moved, which is cheap: it reads the chunks' own arrays.
   */
  private listWays(force: boolean): void {
    if (!force && this.lastArea[0] === this.ax0 && this.lastArea[1] === this.ay0 && this.lastArea[2] === this.ax1)
      if (this.lastArea[3] === this.ay1) return;
    this.lastArea = [this.ax0, this.ay0, this.ax1, this.ay1];
    const w = this.world;
    this.ways.length = 0;
    this.drives.length = 0;
    for (let cy = cell(this.ay0, CHUNK_TILES); cy <= cell(this.ay1, CHUNK_TILES); cy++)
      for (let cx = cell(this.ax0, CHUNK_TILES); cx <= cell(this.ax1, CHUNK_TILES); cx++) {
        const ch = w.peek(cx, cy);
        if (!ch) continue;
        for (let k = 0; k < CHUNK_TILES * CHUNK_TILES; k++) {
          if (!ch.cover[k]) continue;
          const tx = cx * CHUNK_TILES + (k % CHUNK_TILES);
          const ty = cy * CHUNK_TILES + Math.floor(k / CHUNK_TILES);
          if (tx < this.ax0 || tx > this.ax1 || ty < this.ay0 || ty > this.ay1) continue;
          const key = this.key(tx, ty);
          this.ways.push(key);
          if (this.graph.passable(tx, ty, DRIVE)) this.drives.push(key);
        }
      }
  }

  private lastArea = [0, 0, -1, -1];

  /** A number that changes when anything in the regions under a rectangle of tiles changes. */
  private revision(x0: number, y0: number, x1: number, y1: number): number {
    let h = 0;
    for (let ry = cell(y0, REGION_TILES); ry <= cell(y1, REGION_TILES); ry++)
      for (let rx = cell(x0, REGION_TILES); rx <= cell(x1, REGION_TILES); rx++)
        h = (Math.imul(h, 31) + this.world.revision(rx, ry)) | 0;
    return h;
  }

  /** A tile of the census area as a small number, or -1 outside it. */
  private key(x: number, y: number): number {
    const c = this.censusAt;
    if (x < c.x0 || x > c.x1 || y < c.y0 || y > c.y1) return -1;
    return (y - c.y0) * (c.x1 - c.x0 + 1) + (x - c.x0);
  }

  private unkey(k: number): [number, number] {
    const c = this.censusAt;
    const w = c.x1 - c.x0 + 1;
    return [c.x0 + (k % w), c.y0 + Math.floor(k / w)];
  }
}
