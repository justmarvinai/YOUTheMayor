import { describe, expect, it } from 'vitest';
import { isNotch, type WheelInput, WheelZoom } from '../../../src/ui/wheel';

/** Feed events and return the steps they produce, in order. */
function run(events: WheelInput[]): number[] {
  const w = new WheelZoom();
  return events.map((e) => w.feed(e)).filter((s) => s !== 0);
}

/** `count` events of the same kind, `every` milliseconds apart. */
function series(count: number, every: number, e: Omit<WheelInput, 'timeStamp'>, start = 1000): WheelInput[] {
  return Array.from({ length: count }, (_, i) => ({ ...e, timeStamp: start + i * every }));
}

const mouse = (deltaY: number, wheelDeltaY = deltaY < 0 ? 120 : -120): Omit<WheelInput, 'timeStamp'> => ({
  deltaY,
  deltaMode: 0,
  ctrlKey: false,
  wheelDeltaY,
});

describe('wheel zoom', () => {
  it('turns every notch of a mouse wheel into exactly one step, whatever the browser reports', () => {
    const notches: [string, Omit<WheelInput, 'timeStamp'>][] = [
      ['Chrome on Windows', mouse(100)],
      ['Chrome on a 125% display', mouse(125)],
      ['Chrome on a 150% display', mouse(150)],
      ['Chrome on Linux', mouse(53)],
      ['Chrome on macOS', mouse(4)],
      ['Firefox, in lines', { deltaY: 3, deltaMode: 1, ctrlKey: false }],
      ['Safari', { deltaY: 4.000244140625, deltaMode: 0, ctrlKey: false }],
    ];
    for (const [name, notch] of notches) {
      // Slowly, one notch at a time, and quickly, as when the wheel is spun.
      for (const every of [400, 60])
        expect(run(series(6, every, notch)), `${name}, every ${every} ms`).toEqual([-1, -1, -1, -1, -1, -1]);
      expect(
        run(series(4, 80, { ...notch, deltaY: -notch.deltaY, wheelDeltaY: -(notch.wheelDeltaY ?? 0) })),
        name,
      ).toEqual([1, 1, 1, 1]);
    }
  });

  it('counts a notch that arrives twice within a few milliseconds once', () => {
    expect(run([...series(1, 0, mouse(100), 1000), ...series(1, 0, mouse(100), 1008)])).toEqual([-1]);
    // A turn of the wheel the other way is never swallowed.
    expect(run([...series(1, 0, mouse(100), 1000), ...series(1, 0, mouse(-100), 1008)])).toEqual([-1, 1]);
  });

  it('recognises a touchpad in Chrome even when one of its deltas looks like a notch', () => {
    expect(isNotch({ deltaY: 40, deltaMode: 0, ctrlKey: false, wheelDeltaY: -120 })).toBe(false);
    expect(isNotch({ deltaY: 100, deltaMode: 0, ctrlKey: false, wheelDeltaY: -120 })).toBe(true);
    expect(isNotch({ deltaY: 2.5, deltaMode: 0, ctrlKey: false })).toBe(false);
  });

  it('lets a touchpad swipe move a few steps, never faster than one per 140 ms', () => {
    // A swipe of 30 events, 16 ms apart, 20 pixels each: 600 pixels in half a second.
    const swipe = series(30, 16, { deltaY: 20, deltaMode: 0, ctrlKey: false, wheelDeltaY: -60 });
    const w = new WheelZoom();
    const times: number[] = [];
    for (const e of swipe) if (w.feed(e)) times.push(e.timeStamp);
    expect(times.length).toBeGreaterThanOrEqual(3);
    expect(times.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < times.length; i++)
      expect((times[i] as number) - (times[i - 1] as number)).toBeGreaterThanOrEqual(140);
    // The first step comes at once, so the zoom answers the fingers.
    expect(times[0]).toBeLessThanOrEqual(1016);
  });

  it('zooms in steps while pinching', () => {
    const pinch = series(20, 16, { deltaY: -3, deltaMode: 0, ctrlKey: true });
    const steps = run(pinch);
    expect(steps.length).toBeGreaterThanOrEqual(1);
    expect(steps.every((s) => s === 1)).toBe(true);
  });

  it('starts counting again after a pause or a change of direction', () => {
    const touch = { deltaMode: 0, ctrlKey: false } as const;
    // 100 pixels out, a pause, 20 pixels in: the 20 pixels start a new gesture and step at once.
    expect(run([...series(5, 16, { ...touch, deltaY: 20 }), ...series(1, 0, { ...touch, deltaY: -20 }, 2000)])).toEqual(
      [-1, 1],
    );
    // Without the pause, the same 20 pixels only cancel what was collected the other way.
    expect(run([...series(5, 16, { ...touch, deltaY: 20 }), ...series(1, 0, { ...touch, deltaY: -20 }, 1080)])).toEqual(
      [-1],
    );
    // Nothing at all for a delta of zero.
    expect(run(series(3, 100, { ...touch, deltaY: 0 }))).toEqual([]);
  });
});
