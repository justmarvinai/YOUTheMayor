import { describe, expect, it } from 'vitest';
import { type Agent, CAR, Life, type LifeSink, PERSON, personKind, VEHICLE_KINDS } from '../../../src/agents/life';
import { DRIVE, STROLL, WALK } from '../../../src/agents/roadgraph';
import { VEHICLE_SIZE } from '../../../src/art/sprites/fleet';
import { TS } from '../../../src/core/units';
import { buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { mainland, NATURE_NONE, WATER } from '../../../src/sim/world/terrain';
import { World } from '../../../src/sim/world/world';

const ROAD = coverCode('road.asphalt');
const PATH = coverCode('path.gravel');
const COTTAGE = buildingIndex('home.cottage');
const BAKERY = buildingIndex('shop.bakery');
const STORE = buildingIndex('shop.general-store');
const FLATS = buildingIndex('home.apartments');
const WORKSHOP = buildingIndex('industry.workshop');
const TOWN_HALL = buildingIndex('civic.town-hall');
/** The screen: 40 × 30 tiles around the origin. */
const VIEW = { x0: -20 * TS, y0: -12 * TS, x1: 20 * TS, y1: 18 * TS };
const sprite = (): number => 0;

/** Ground around the origin with every tree cleared. The town on it is dry (the pond lies further out). */
function ground(): World {
  const w = new World(mainland(4242));
  for (let y = -16; y <= 22; y++)
    for (let x = -24; x <= 24; x++) if (w.terr(x, y) !== WATER) w.setNature(x, y, NATURE_NONE);
  return w;
}

/** Two streets with cottages and two shops, and a path between them. */
function town(): World {
  const w = ground();
  for (let x = -14; x <= 14; x++) {
    expect(w.setCover(x, 1, ROAD)).toBe(true);
    expect(w.setCover(x, 8, ROAD)).toBe(true);
  }
  for (let y = 2; y <= 7; y++) expect(w.setCover(-7, y, ROAD)).toBe(true);
  for (let y = 2; y <= 7; y++) expect(w.setCover(5, y, PATH)).toBe(true);
  for (const x of [-12, -9, -4, 0, 3, 8]) expect(w.place(COTTAGE, x, -1)).toBeGreaterThanOrEqual(0);
  expect(w.place(BAKERY, 1, 6)).toBeGreaterThanOrEqual(0);
  expect(w.place(STORE, -4, 6)).toBeGreaterThanOrEqual(0);
  return w;
}

/**
 * A bigger town: four streets joined at both ends and in the middle, blocks of flats along them, two shops, a
 * works and the Town Hall. Some 1,300 people live there, enough for twenty vehicles at once.
 */
function city(): { w: World; shops: number[]; works: number; hall: number } {
  const w = ground();
  for (const y of [-10, -3, 4, 10]) for (let x = -18; x <= 18; x++) expect(w.setCover(x, y, ROAD)).toBe(true);
  for (const x of [-18, 0, 18]) for (let y = -9; y <= 9; y++) if (y !== -3 && y !== 4) w.setCover(x, y, ROAD);
  for (const y of [-10, -3, 4, 10])
    for (const x of [-16, -12, -8, -4, 3, 7, 11, 15]) expect(w.place(FLATS, x, y - 2)).toBeGreaterThanOrEqual(0);
  const shops = [w.place(BAKERY, -12, -9), w.place(STORE, 6, 5)];
  const works = w.place(WORKSHOP, -10, 5);
  const hall = w.place(TOWN_HALL, -6, 5);
  for (const id of [...shops, works, hall]) expect(id).toBeGreaterThanOrEqual(0);
  return { w, shops, works, hall };
}

/** Run for some seconds at 30 frames a second, calling `check` on every frame. */
function run(life: Life, seconds: number, check?: () => void): void {
  for (let i = 0; i < seconds * 30; i++) {
    life.update(1 / 30, VIEW);
    check?.();
  }
}

describe('traffic', () => {
  it('drives on the roads only, in the right-hand lane, as many cars as the people and the roads call for', () => {
    const w = town();
    const life = new Life(w, 21, sprite);
    life.update(1 / 30, VIEW);
    // √24 × 0.6 = 2.9: three cars, which the 64 tiles of road allow.
    expect(life.wantedCars).toBe(3);
    let most = 0;
    let lanes = 0;
    run(life, 90, () => {
      most = Math.max(most, life.cars);
      life.each((a) => {
        if (a.kind !== CAR) return;
        expect(a.mode).toBe(DRIVE);
        expect(life.graph.passable(a.tx, a.ty, DRIVE)).toBe(true);
        // On a straight stretch of the streets at y = 1 and y = 8: east on the south side, west on the north.
        if ((a.ty === 1 || a.ty === 8) && a.din === a.dout && a.din % 2 === 1 && !a.entering && a.tx !== -7) {
          if (life.graph.links(a.tx, a.ty, DRIVE) !== 0b1010) return;
          expect(a.y - (a.ty * TS + 8)).toBeCloseTo(a.din === 1 ? 2.5 : -2.5, 5);
          lanes++;
        }
      });
    });
    expect(most).toBe(3);
    expect(lanes).toBeGreaterThan(100);
  });

  it('keeps its distance from the car in front', () => {
    // One long road with a dead end at each end and many cars on it.
    const w = ground();
    for (let x = -20; x <= 20; x++) expect(w.setCover(x, 3, ROAD)).toBe(true);
    for (let x = -18; x <= 18; x += 3) expect(w.place(COTTAGE, x, 1)).toBeGreaterThanOrEqual(0);
    const life = new Life(w, 4, sprite);
    life.budget.cars = 12;
    let close = 0;
    let pairs = 0;
    run(life, 60, () => {
      const cars: { x: number; y: number; hx: number; hy: number }[] = [];
      life.each((a) => {
        if (a.kind === CAR && !a.entering) cars.push({ x: a.x, y: a.y, hx: a.hx, hy: a.hy });
      });
      for (const a of cars)
        for (const b of cars) {
          if (a === b || Math.abs(a.y - b.y) > 0.5 || a.hx * b.hx < 0.9) continue;
          pairs++;
          if (Math.abs(a.x - b.x) < 12) close++;
        }
    });
    expect(pairs).toBeGreaterThan(100);
    expect(close / pairs).toBeLessThan(0.02);
  });

  it('drives into a building and out of one past its edge, drawn behind it like into a garage', () => {
    const w = town();
    const life = new Life(w, 21, sprite);
    let inside = 0;
    const sorts: number[] = [];
    const sink: LifeSink = { object: (_x, _y, sort) => sorts.push(sort), shadow: () => {}, glow: () => {} };
    run(life, 120, () => {
      sorts.length = 0;
      life.draw(sink);
      let i = 0;
      life.each((a) => {
        const sort = sorts[i++] as number;
        if (a.kind !== CAR) return;
        if (a.x >= a.tx * TS && a.x <= a.tx * TS + TS && a.y >= a.ty * TS && a.y <= a.ty * TS + TS) return;
        // Off its road tile, so inside a building: behind the building's sort line.
        inside++;
        expect(Number.isNaN(a.gate)).toBe(false);
        expect(sort).toBeLessThan(a.gate);
      });
    });
    expect(inside).toBeGreaterThan(10);
  });

  it('draws a car with its shadow and a headlight in front of it', () => {
    const w = town();
    const life = new Life(w, 21, sprite);
    run(life, 2);
    const calls: string[] = [];
    const sink: LifeSink = {
      object: () => calls.push('object'),
      shadow: () => calls.push('shadow'),
      glow: () => calls.push('glow'),
    };
    life.draw(sink);
    expect(calls.filter((c) => c === 'glow').length).toBe(life.cars);
    expect(calls.filter((c) => c === 'object').length).toBe(life.cars + life.people);
    expect(calls.filter((c) => c === 'shadow').length).toBe(life.cars + life.people);
  });
});

describe('bigger vehicles', () => {
  it('bring vans to the shops, lorries to the works and the bus round the town, each to its share', () => {
    const { w, shops, works, hall } = city();
    const life = new Life(w, 31, sprite);
    life.update(1 / 30, VIEW);
    expect(life.wantedCars).toBe(20);
    const seen = new Set<string>();
    const went = { van: 0, truck: 0, bus: 0 };
    let stops = 0;
    run(life, 240, () => {
      const n = { car: 0, van: 0, truck: 0, bus: 0 };
      life.each((a) => {
        if (a.kind !== CAR) return;
        const kind = VEHICLE_KINDS[a.vk] as keyof typeof n;
        n[kind]++;
        seen.add(kind);
        expect(life.graph.passable(a.tx, a.ty, DRIVE)).toBe(true);
        // The bus stops by the homes now and then.
        if (kind === 'bus' && a.pause > 0) stops++;
        if (!a.entering) return;
        if (kind === 'van') {
          expect(shops).toContain(a.target);
          went.van++;
        }
        if (kind === 'truck') {
          expect(a.target).toBe(works);
          went.truck++;
        }
        if (kind === 'bus') {
          expect(a.target).toBe(hall);
          went.bus++;
        }
      });
      // A share of the twenty each: three vans, two lorries, one bus.
      expect(n.van).toBeLessThanOrEqual(3);
      expect(n.truck).toBeLessThanOrEqual(2);
      expect(n.bus).toBeLessThanOrEqual(1);
      expect(n.car + n.van + n.truck + n.bus).toBeLessThanOrEqual(20);
    });
    expect([...seen].sort()).toEqual(['bus', 'car', 'truck', 'van']);
    expect(went.van).toBeGreaterThan(0);
    expect(went.truck).toBeGreaterThan(0);
    expect(went.bus).toBeGreaterThan(0);
    expect(stops).toBeGreaterThan(0);
  });

  it('keep the room their length needs from the one in front', () => {
    const { w } = city();
    const life = new Life(w, 32, sprite);
    let close = 0;
    let pairs = 0;
    let long = 0;
    run(life, 120, () => {
      const all: { x: number; y: number; hx: number; len: number }[] = [];
      life.each((a) => {
        if (a.kind === CAR && !a.entering && Math.abs(a.hy) < 0.1)
          all.push({ x: a.x, y: a.y, hx: a.hx, len: VEHICLE_SIZE[VEHICLE_KINDS[a.vk] as 'car'].len });
      });
      for (const a of all)
        for (const b of all) {
          if (a === b || Math.abs(a.y - b.y) > 0.5 || a.hx * b.hx < 0.9) continue;
          if (Math.abs(a.x - b.x) > 40) continue;
          pairs++;
          if (a.len > TS || b.len > TS) long++;
          // Overlapping, bumper to bumper.
          if (Math.abs(a.x - b.x) < (a.len + b.len) / 2) close++;
        }
    });
    expect(pairs).toBeGreaterThan(50);
    expect(long).toBeGreaterThan(0);
    expect(close / pairs).toBeLessThan(0.03);
  });

  it('leave a village alone: no vans, lorries or buses where only a few cars are wanted', () => {
    const w = town();
    const life = new Life(w, 21, sprite);
    run(life, 120, () => {
      life.each((a) => {
        if (a.kind === CAR) expect(VEHICLE_KINDS[a.vk]).toBe('car');
      });
    });
  });
});

describe('citizens', () => {
  it('come out as the population calls for, stay on the ways and go into buildings', () => {
    const w = town();
    const life = new Life(w, 7, sprite);
    life.update(1 / 30, VIEW);
    // Six cottages of four: 24 people, about 1.6 × √24 out at once.
    expect(life.wantedPeople).toBe(8);
    let most = 0;
    run(life, 90, () => {
      most = Math.max(most, life.people);
      life.each((a) => {
        if (a.kind !== PERSON) return;
        expect(a.mode).toBe(WALK);
        expect(life.graph.passable(a.tx, a.ty, WALK)).toBe(true);
        expect(a.x).toBeGreaterThanOrEqual(a.tx * TS);
        expect(a.x).toBeLessThanOrEqual(a.tx * TS + TS);
        expect(a.y).toBeGreaterThanOrEqual(a.ty * TS);
        expect(a.y).toBeLessThanOrEqual(a.ty * TS + TS);
      });
    });
    expect(most).toBe(8);
    expect(life.people).toBeGreaterThan(3);
    expect(life.entered).toBeGreaterThan(5);
  });

  it('keep to one side of a road: on its pavements, never in the middle of a straight stretch', () => {
    const w = town();
    const life = new Life(w, 11, sprite);
    run(life, 60, () =>
      life.each((a) => {
        // Straight along the road at y = 1, away from junctions, doors and the path.
        if (a.kind !== PERSON || a.ty !== 1 || a.din !== a.dout || a.din % 2 === 0 || a.entering) return;
        if ([-7, 5, -11, -8, -3, 1, 4, 9].includes(a.tx)) return;
        expect(Math.abs(a.y - (a.ty * TS + 8))).toBeCloseTo(6, 5);
      }),
    );
  });

  it('stroll across open ground in a hamlet without ways', () => {
    const w = ground();
    for (const x of [-6, -2, 2, 6]) expect(w.place(COTTAGE, x, 0)).toBeGreaterThanOrEqual(0);
    const life = new Life(w, 3, sprite);
    let seen = 0;
    run(life, 60, () => {
      seen = Math.max(seen, life.people);
      life.each((a) => {
        if (a.kind !== PERSON) return;
        expect(a.mode).toBe(STROLL);
        expect(life.graph.passable(a.tx, a.ty, STROLL)).toBe(true);
      });
    });
    expect(seen).toBeGreaterThan(2);
    expect(life.entered).toBeGreaterThan(2);
    // No roads, no cars.
    expect(life.cars).toBe(0);
  });

  it('are gone when the camera leaves, and keep to the budget', () => {
    const w = town();
    const life = new Life(w, 7, sprite);
    run(life, 10);
    expect(life.people).toBeGreaterThan(0);
    life.update(1 / 30, { x0: 5000 * TS, y0: 0, x1: 5040 * TS, y1: 30 * TS });
    expect(life.people).toBe(0);
    life.budget.people = 3;
    let most = 0;
    run(life, 30, () => {
      most = Math.max(most, life.people);
    });
    expect(most).toBe(3);
  });

  it('keep to the share of the budgets the performance setting allows; nobody over it vanishes', () => {
    const life = new Life(town(), 7, sprite);
    life.budget.people = 10;
    life.budget.cars = 4;
    run(life, 20);
    const people = life.people;
    expect(people).toBeGreaterThanOrEqual(7);
    expect(life.cars).toBe(3);
    life.scale = 0.5;
    expect([life.wantedPeople, life.wantedCars]).toEqual([5, 2]);
    // Those over the new budget go in at their doors as their trips end, not all at once.
    run(life, 1);
    expect(life.people).toBeGreaterThan(5);
    run(life, 30);
    let most = 0;
    let cars = 0;
    run(life, 30, () => {
      most = Math.max(most, life.people);
      cars = Math.max(cars, life.cars);
    });
    expect(most).toBe(5);
    expect(cars).toBe(2);
  });

  it('do the same with the same seed', () => {
    const trace = (seed: number): number[] => {
      const life = new Life(town(), seed, sprite);
      run(life, 20);
      const out: number[] = [];
      life.each((a) => out.push(a.x, a.y));
      return out;
    };
    expect(trace(5)).toEqual(trace(5));
    expect(trace(5)).not.toEqual(trace(6));
  });
});

describe('a place seen for the first time', () => {
  it('has its people and cars about at once, on screen as well as beyond its edge', () => {
    const { w } = city();
    const life = new Life(w, 9, sprite);
    // The western part of the town on screen; a strip of the rest lies in the area just beyond the edge.
    const view = { x0: -20 * TS, y0: -12 * TS, x1: 2 * TS, y1: 12 * TS };
    life.update(1 / 30, view);
    const inView = (a: Readonly<Agent>): boolean => a.x >= view.x0 && a.x < view.x1 && a.y >= view.y0 && a.y < view.y1;
    for (const kind of [PERSON, CAR]) {
      let all = 0;
      let seen = 0;
      life.each((a) => {
        if (a.kind !== kind) return;
        all++;
        if (inView(a)) seen++;
      });
      expect(all).toBeGreaterThan(kind === PERSON ? 30 : 6);
      // Most of the ways around are on screen, and so are most of those about.
      expect(seen / all).toBeGreaterThan(0.6);
    }
  });
});

describe('townsfolk', () => {
  it('are now and then children or in hats, and in overalls on the way to a works', () => {
    const { w, works } = city();
    const life = new Life(w, 33, sprite);
    const kinds = new Map<number, string>();
    let workers = 0;
    run(life, 120, () => {
      life.each((a) => {
        if (a.kind !== PERSON) return;
        const kind = personKind(a.look);
        kinds.set(a.seed, kind);
        if (kind === 'worker') {
          // Only someone who set out for the works.
          expect(a.target).toBe(works);
          workers++;
        }
      });
    });
    const n = { citizen: 0, hat: 0, child: 0, worker: 0 };
    for (const k of kinds.values()) n[k as keyof typeof n]++;
    const all = kinds.size;
    expect(all).toBeGreaterThan(200);
    expect(n.child / all).toBeGreaterThan(0.06);
    expect(n.child / all).toBeLessThan(0.2);
    expect(n.hat / all).toBeGreaterThan(0.12);
    expect(n.hat / all).toBeLessThan(0.32);
    expect(n.worker).toBeGreaterThan(0);
    expect(workers).toBeGreaterThan(0);
  });
});

describe('talking to a citizen', () => {
  it('finds the person drawn at a point, the one in front where they overlap, and no car', () => {
    const w = town();
    const life = new Life(w, 7, sprite);
    run(life, 10);
    const people: Agent[] = [];
    const cars: Agent[] = [];
    life.each((a) => (a.kind === PERSON ? people : cars).push(a as Agent));
    expect(people.length).toBeGreaterThan(2);
    for (const a of people) {
      const x = Math.round(a.x);
      const y = Math.round(a.y);
      // Anywhere on the figure, up to the top of its head or hat: the one found stands there too, and in front of
      // this one or as far forward.
      const tall = life.tallOf(a);
      expect(tall).toBeGreaterThanOrEqual(8);
      expect(tall).toBeLessThanOrEqual(12);
      for (const [dx, dy] of [
        [0, -5],
        [-3, -tall],
        [3, 0],
      ] as const) {
        const hit = life.personAt(x + dx, y + dy);
        expect(hit).not.toBeNull();
        expect(Math.round((hit as Agent).y)).toBeGreaterThanOrEqual(y);
        expect(Math.abs(Math.round((hit as Agent).x) - x)).toBeLessThanOrEqual(6);
      }
      if (life.personAt(x + 6, y - 5) === null) expect(life.personAt(x + 6, y - 5, 3)).not.toBeNull();
    }
    for (const c of cars) expect(life.personAt(Math.round(c.x), Math.round(c.y) - 3)?.kind ?? PERSON).toBe(PERSON);
    expect(life.personAt(5000 * TS, 0)).toBeNull();
  });

  it('holds the person the mayor talks to still while the others walk on, and lets go when they leave', () => {
    const w = town();
    const life = new Life(w, 7, sprite);
    run(life, 10);
    let who: Agent | undefined;
    life.each((a) => {
      if (!who && a.kind === PERSON) who = a as Agent;
    });
    const held = who as Agent;
    life.hold(held);
    expect(life.held).toBe(held);
    const at = [held.x, held.y];
    const others = new Map<Agent, number[]>();
    life.each((a) => {
      if (a !== held) others.set(a as Agent, [a.x, a.y]);
    });
    run(life, 5);
    expect([held.x, held.y]).toEqual(at);
    expect(held.alive).toBe(true);
    let moved = 0;
    for (const [a, p] of others) if (a.alive && (a.x !== p[0] || a.y !== p[1])) moved++;
    expect(moved).toBeGreaterThan(0);
    // Let go, they walk on.
    life.hold(null);
    expect(life.held).toBeNull();
    run(life, 3);
    expect(held.alive && held.x === at[0] && held.y === at[1]).toBe(false);
    // Held again, then the camera leaves: they are gone, and nobody is held.
    let next: Agent | undefined;
    life.each((a) => {
      if (!next && a.kind === PERSON) next = a as Agent;
    });
    life.hold(next as Agent);
    life.update(1 / 30, { x0: 5000 * TS, y0: 0, x1: 5040 * TS, y1: 30 * TS });
    expect(life.held).toBeNull();
    // A car is never held.
    run(life, 1);
    life.update(1 / 30, VIEW);
    let car: Agent | undefined;
    run(life, 10);
    life.each((a) => {
      if (!car && a.kind === CAR) car = a as Agent;
    });
    life.hold(car as Agent);
    expect(life.held).toBeNull();
  });
});
