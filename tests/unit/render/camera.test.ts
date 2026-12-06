import { describe, expect, it } from 'vitest';
import { type Camera, pan, screenToWorld, viewOf, ZOOMS, zoomAt, zoomIndex } from '../../../src/render/camera';

describe('camera', () => {
  it('keeps the scene on whole texels and whole screen pixels at every zoom', () => {
    for (const zoom of ZOOMS)
      for (const [x, y] of [
        [0, 0],
        [123.4, -987.6],
        [-50000.25, 70000.75],
      ] as const) {
        const v = viewOf({ x, y, zoom }, 1283, 797);
        const step = zoom >= 1 ? 1 : 1 / zoom;
        expect(v.step).toBe(step);
        expect(v.scale).toBe(Math.max(zoom, 1));
        for (const n of [v.originX, v.originY, v.screenX, v.screenY, v.width, v.height])
          expect(Number.isInteger(n)).toBe(true);
        // The origin lies on the grid of the reduced sprites, so they never shimmer while the camera moves.
        expect(Math.abs(v.originX % step)).toBe(0);
        expect(Math.abs(v.originY % step)).toBe(0);
        // The scene starts at or just before the screen's corner and covers all of it.
        expect(v.screenX).toBeLessThanOrEqual(0);
        expect(v.screenX).toBeGreaterThan(-v.scale);
        expect(v.screenX + v.width * v.scale).toBeGreaterThanOrEqual(1283);
        expect(v.screenY + v.height * v.scale).toBeGreaterThanOrEqual(797);
        // The world point of the scene's first texel really is where the screen starts.
        expect(v.originX).toBeLessThanOrEqual(v.x0);
        expect(v.originX + step).toBeGreaterThan(v.x0);
      }
  });

  it('puts the camera position in the middle of the screen', () => {
    const cam: Camera = { x: 400, y: -300, zoom: 3 };
    const [wx, wy] = screenToWorld(cam, 1000, 600, 500, 300);
    expect(wx).toBeCloseTo(400, 0);
    expect(wy).toBeCloseTo(-300, 0);
  });

  it('zooms towards the pointer and stops at both ends of the list', () => {
    const cam: Camera = { x: 1000, y: 2000, zoom: 2 };
    const before = screenToWorld(cam, 1280, 800, 900, 150);
    expect(zoomAt(cam, 1, 1280, 800, 900, 150)).toBe(true);
    expect(cam.zoom).toBe(3);
    const after = screenToWorld(cam, 1280, 800, 900, 150);
    // Within one art pixel: the view snaps to whole pixels.
    expect(Math.abs(after[0] - before[0])).toBeLessThan(1);
    expect(Math.abs(after[1] - before[1])).toBeLessThan(1);
    for (let i = 0; i < 40; i++) zoomAt(cam, -1, 1280, 800, 0, 0);
    expect(cam.zoom).toBe(ZOOMS[0]);
    expect(zoomAt(cam, -1, 1280, 800, 0, 0)).toBe(false);
    for (let i = 0; i < 40; i++) zoomAt(cam, 1, 1280, 800, 0, 0);
    expect(cam.zoom).toBe(ZOOMS[ZOOMS.length - 1]);
  });

  it('pans by screen pixels and finds the nearest zoom level', () => {
    const cam: Camera = { x: 0, y: 0, zoom: 4 };
    pan(cam, 40, -20);
    expect([cam.x, cam.y]).toEqual([-10, 5]);
    expect(ZOOMS[zoomIndex(2.4)]).toBe(2);
    expect(ZOOMS[zoomIndex(0.3)]).toBe(0.25);
    expect(ZOOMS[zoomIndex(100)]).toBe(16);
  });
});
