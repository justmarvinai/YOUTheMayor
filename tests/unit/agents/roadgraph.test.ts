import { describe, expect, it } from 'vitest';
import { back, crossing, type Door, DRIVE, LANE, RoadGraph, STROLL, WALK } from '../../../src/agents/roadgraph';
import { buildingIndex } from '../../../src/data/buildings';
import { coverCode } from '../../../src/data/covers';
import { mainland, NATURE_NONE, WATER } from '../../../src/sim/world/terrain';
import { World } from '../../../src/sim/world/world';

const ROAD = coverCode('road.asphalt');
const DIRT = coverCode('road.dirt');
const PATH = coverCode('path.gravel');
const COTTAGE = buildingIndex('home.cottage');
const [N, E, S, W] = [0, 1, 2, 3];

/** A world with a cleared, dry square around the origin to lay things on. */
function ground(): World {
  const w = new World(mainland(4242));
  for (let y = -12; y <= 12; y++)
    for (let x = -12; x <= 12; x++) {
      if (w.terr(x, y) === WATER) throw new Error('the test square must be dry');
      w.setNature(x, y, NATURE_NONE);
    }
  return w;
}

function lay(w: World, code: number, tiles: [number, number][]): void {
  for (const [x, y] of tiles) expect(w.setCover(x, y, code)).toBe(true);
}

const row = (x0: number, x1: number, y: number): [number, number][] =>
  Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);
const column = (x: number, y0: number, y1: number): [number, number][] =>
  Array.from({ length: y1 - y0 + 1 }, (_, i) => [x, y0 + i]);

describe('road graph', () => {
  it('lets people step from a road onto a path that runs into it, but keeps cars on the road', () => {
    const w = ground();
    lay(w, ROAD, row(0, 5, 0));
    lay(w, PATH, column(2, -3, -1));
    lay(w, DIRT, column(4, 1, 3));
    const g = new RoadGraph(w);
    expect(g.links(2, 0, WALK)).toBe((1 << N) | (1 << E) | (1 << W));
    expect(g.links(2, 0, DRIVE)).toBe((1 << E) | (1 << W));
    // A dirt track joins the road, but cars stay on asphalt.
    expect(g.links(4, 0, WALK)).toBe((1 << E) | (1 << S) | (1 << W));
    expect(g.links(4, 0, DRIVE)).toBe((1 << E) | (1 << W));
    expect(g.links(4, 1, DRIVE)).toBe(0);
    expect(g.links(0, 0, DRIVE)).toBe(1 << E);
    expect(g.links(9, 9, WALK)).toBe(0);
  });

  it('puts people on the pavement of a road and on the narrower way where two meet, and cars in a lane', () => {
    const w = ground();
    lay(w, ROAD, row(0, 5, 0));
    lay(w, PATH, column(2, -3, -1));
    const g = new RoadGraph(w);
    expect(g.edge(0, 0, 1, 0, WALK)).toBe(6);
    expect(g.edge(2, 0, 2, -1, WALK)).toBe(2);
    expect(g.edge(2, -1, 2, -2, WALK)).toBe(2);
    expect(g.edge(0, 0, 1, 0, DRIVE)).toBe(LANE);
  });

  it('finds the shortest route over the ways and none where the way does not go', () => {
    const w = ground();
    lay(w, ROAD, row(0, 5, 0));
    lay(w, PATH, column(2, -3, -1));
    const g = new RoadGraph(w);
    const at = (x: number, y: number) => (tx: number, ty: number) => tx === x && ty === y;
    expect(g.route(0, 0, WALK, 100, at(2, -3))).toEqual([E, E, N, N, N]);
    expect(g.route(0, 0, DRIVE, 100, at(2, -3))).toBeNull();
    expect(g.route(0, 0, DRIVE, 100, at(5, 0))).toEqual([E, E, E, E, E]);
    expect(g.route(5, 0, WALK, 100, at(5, 0))).toEqual([]);
    // Too far for the search.
    expect(g.route(0, 0, WALK, 4, at(2, -3))).toBeNull();
  });

  it('lets strollers cross open ground around buildings and trees, but not water', () => {
    const w = ground();
    expect(w.place(COTTAGE, 1, -1)).toBeGreaterThanOrEqual(0);
    w.setNature(0, 1, 1);
    const g = new RoadGraph(w);
    expect(g.passable(1, -1, STROLL)).toBe(false);
    expect(g.passable(0, 1, STROLL)).toBe(false);
    expect(g.passable(0, 2, STROLL)).toBe(true);
    // From the left of the cottage to its right: round its back, because the tree stands in the way in front.
    const steps = g.route(0, 0, STROLL, 400, (x, y) => x === 3 && y === 0);
    expect(steps).not.toBeNull();
    let x = 0;
    let y = 0;
    for (const d of steps as number[]) {
      x += [0, 1, 0, -1][d] as number;
      y += [-1, 0, 1, 0][d] as number;
      expect(g.passable(x, y, STROLL)).toBe(true);
    }
    expect([x, y]).toEqual([3, 0]);
    expect((steps as number[]).length).toBe(7);
    w.setNature(0, 1, NATURE_NONE);
    expect(g.route(0, 0, STROLL, 400, (x, y) => x === 3 && y === 0)?.length).toBe(5);
  });

  it('finds a door at the middle of the front, else along the sides, else at the back', () => {
    const w = ground();
    const id = w.place(COTTAGE, 0, -2);
    const g = new RoadGraph(w);
    const door: Door = { tx: 0, ty: 0, d: -1, o: 0 };
    expect(g.door(id, WALK, door)).toBe(false);
    // A cottage is two tiles wide: its door is on the line between them, the left edge of the right tile.
    expect(g.door(id, STROLL, door)).toBe(true);
    expect(door).toEqual({ tx: 1, ty: 0, d: N, o: -8 });
    lay(w, ROAD, [[0, 0]]);
    expect(g.door(id, WALK, door)).toBe(true);
    expect(door).toEqual({ tx: 0, ty: 0, d: N, o: 0 });
    lay(w, ROAD, [[1, 0]]);
    expect(g.door(id, DRIVE, door)).toBe(true);
    expect(door).toEqual({ tx: 1, ty: 0, d: N, o: -8 });
    const side = new World(mainland(4242));
    const id2 = side.place(COTTAGE, 0, -2);
    lay(side, PATH, [[2, -1]]);
    expect(new RoadGraph(side).door(id2, WALK, door)).toBe(true);
    expect(door).toEqual({ tx: 2, ty: -1, d: W, o: 0 });
    lay(side, PATH, [[0, -3]]);
    side.setCover(2, -1, 0);
    expect(new RoadGraph(side).door(id2, WALK, door)).toBe(true);
    expect(door).toEqual({ tx: 0, ty: -3, d: S, o: 0 });
  });
});

describe('the way across a tile', () => {
  const run = (din: number, dout: number, oin: number, oout: number): number[][] => {
    const out: number[] = [];
    const n = crossing(din, dout, oin, oout, out);
    return Array.from({ length: n }, (_, i) => [out[i * 2] as number, out[i * 2 + 1] as number]);
  };

  it('keeps to the right going straight in each direction', () => {
    expect(run(E, E, 6, 6)).toEqual([
      [0, 14],
      [16, 14],
    ]);
    expect(run(W, W, 6, 6)).toEqual([
      [16, 2],
      [0, 2],
    ]);
    expect(run(N, N, 6, 6)).toEqual([
      [14, 16],
      [14, 0],
    ]);
    expect(run(S, S, 6, 6)).toEqual([
      [2, 0],
      [2, 16],
    ]);
  });

  it('turns right tightly and left widely, and moves between two offsets', () => {
    expect(run(E, S, 6, 6)).toEqual([
      [0, 14],
      [2, 14],
      [2, 16],
    ]);
    expect(run(E, N, 6, 6)).toEqual([
      [0, 14],
      [14, 14],
      [14, 0],
    ]);
    // Off a path (2 from the middle) onto a road going east (6 from the middle).
    expect(run(S, E, 2, 6)).toEqual([
      [6, 0],
      [6, 14],
      [16, 14],
    ]);
    // Up to a door in the middle of the north edge.
    expect(run(E, N, 6, 0)).toEqual([
      [0, 14],
      [8, 14],
      [8, 0],
    ]);
  });

  it('turns back round the far end of the tile', () => {
    expect(back(E)).toBe(W);
    expect(run(E, W, 6, 6)).toEqual([
      [0, 14],
      [14, 14],
      [14, 2],
      [0, 2],
    ]);
    expect(run(N, S, 2, 2)).toEqual([
      [10, 16],
      [10, 6],
      [6, 6],
      [6, 16],
    ]);
  });
});
