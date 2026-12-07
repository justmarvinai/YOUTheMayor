import { describe, expect, it } from 'vitest';
import { QUALITY_LEVELS, Quality, qualityFrom } from '../../../src/ui/quality';

/**
 * A machine: a frame takes as long as the slower of the graphics chip and the main thread, which spends `base`
 * milliseconds on everything else and `full` on what moves at the full budgets. What moves follows a new level
 * over about eight seconds, as people go in at their doors and others come out.
 */
interface Machine {
  gpu: number;
  base: number;
  full: number;
}

interface Run {
  /** The level after every second. */
  levels: number[];
  /** When the level changed, in seconds from the start. */
  changes: number[];
  /** The frame time at the end, in milliseconds. */
  frame: number;
}

function run(q: Quality, seconds: number, m: Machine, from = 0, at = { share: q.share }): Run {
  const out: Run = { levels: [], changes: [], frame: 0 };
  let t = 0;
  let next = 1;
  while (t < seconds) {
    const moving = m.full * at.share;
    const frame = Math.max(m.gpu, m.base + moving);
    if (q.count(frame, moving)) out.changes.push(from + t);
    t += frame / 1000;
    at.share += (q.share - at.share) * (1 - Math.exp(-frame / 8000));
    out.frame = frame;
    for (; next <= t; next++) out.levels.push(q.level);
  }
  return out;
}

describe('the automatic performance setting', () => {
  it('keeps the full budgets where the game runs fast', () => {
    const q = new Quality();
    expect(q.auto).toBe(true);
    const r = run(q, 600, { gpu: 6.9, base: 3, full: 1.5 });
    expect(r.changes).toEqual([]);
    expect(q.share).toBe(1);
  });

  it('keeps them where the frame is slow for another reason', () => {
    // A weak graphics chip or a display that shows 30 frames a second; and a machine without a graphics card,
    // as the stress city measured on the development machine (132 ms a frame, 0.9 ms of it for what moves).
    for (const m of [
      { gpu: 33.3, base: 6, full: 2 },
      { gpu: 132, base: 1, full: 0.9 },
    ]) {
      const q = new Quality();
      expect(run(q, 600, m).changes).toEqual([]);
      expect(q.level).toBe(0);
    }
  });

  it('steps down where what moves slows the game, no further than helps, and stays there', () => {
    const q = new Quality();
    const at = { share: 1 };
    // 24 ms a frame at the full budgets, 10 of them for what moves.
    const r = run(q, 600, { gpu: 8, base: 14, full: 10 }, 0, at);
    expect(q.share).toBe(0.5);
    expect(r.frame).toBeLessThan(20);
    expect(r.changes.length).toBe(2);
    // Not before the city has loaded and the frames have been slow for a while; then a change at a time.
    expect(r.changes[0]).toBeGreaterThanOrEqual(7);
    expect((r.changes[1] as number) - (r.changes[0] as number)).toBeGreaterThanOrEqual(15);
    expect(r.levels.slice(-300).every((l) => l === 2)).toBe(true);
  });

  it('goes all the way down when it must, and back up when what moves gets cheap', () => {
    const q = new Quality();
    const at = { share: 1 };
    run(q, 300, { gpu: 8, base: 12, full: 30 }, 0, at);
    expect(q.level).toBe(QUALITY_LEVELS.length - 1);
    // The camera goes to a quiet place: the budgets are no longer what holds the people back.
    const r = run(q, 300, { gpu: 8, base: 12, full: 1 }, 300, at);
    expect(q.level).toBe(0);
    expect(r.changes.length).toBe(QUALITY_LEVELS.length - 1);
    for (let i = 1; i < r.changes.length; i++)
      expect((r.changes[i] as number) - (r.changes[i - 1] as number)).toBeGreaterThanOrEqual(15);
  });

  it('steps back up when the game gets faster, but not into a step it would have to undo', () => {
    const q = new Quality();
    const at = { share: 1 };
    run(q, 300, { gpu: 8, base: 14, full: 10 }, 0, at);
    expect(q.level).toBe(2);
    // The rest of the frame gets cheaper (a smaller window, say): there is room for 70% but not for all.
    run(q, 300, { gpu: 8, base: 9, full: 10 }, 300, at);
    expect(q.level).toBe(1);
    const r = run(q, 600, { gpu: 8, base: 9, full: 10 }, 600, at);
    expect(r.changes).toEqual([]);
  });

  it('does not count a page that was hidden, nor a hitch', () => {
    const q = new Quality();
    for (let i = 0; i < 600; i++) expect(q.count(1000, 400)).toBe(false);
    expect(q.level).toBe(0);
    // The first frame counted is the first the smoothing sees.
    q.count(16, 1);
    expect(q.frameMs).toBe(16);
    expect(q.movingMs).toBe(1);
  });

  it('never moves from a fixed level', () => {
    const q = new Quality(0.5);
    expect(q.auto).toBe(false);
    expect(q.share).toBe(0.5);
    expect(run(q, 300, { gpu: 8, base: 12, full: 30 }).changes).toEqual([]);
    expect(run(q, 300, { gpu: 4, base: 2, full: 1 }).changes).toEqual([]);
    expect(q.share).toBe(0.5);
  });

  it('reads the setting from the address', () => {
    expect(qualityFrom('auto', true).auto).toBe(true);
    expect(qualityFrom(null, false).auto).toBe(true);
    expect(qualityFrom('', false).auto).toBe(true);
    // A test page keeps the full budgets, whatever machine it runs on.
    const test = qualityFrom(null, true);
    expect([test.auto, test.share]).toEqual([false, 1]);
    expect(qualityFrom('0.5', false).share).toBe(0.5);
    expect(qualityFrom('0.3', true).share).toBe(0.35);
    expect(qualityFrom('2', false).share).toBe(1);
    expect(qualityFrom('fast', false).auto).toBe(true);
  });
});
