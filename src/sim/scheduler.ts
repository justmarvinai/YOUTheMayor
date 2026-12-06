// The simulation's timers (docs/ARCHITECTURE.md section 5): timed things are entries in a timer wheel, so nothing
// polls. A timer is plain data (a kind and two numbers), so a save can store timers and the handler for a kind
// lives with the system that owns it. The wheel holds one revolution of ticks; timers further out wait in a list
// that is looked at once per revolution.

export interface Timer {
  /** The tick it fires on. */
  readonly due: number;
  readonly kind: string;
  readonly a: number;
  readonly b: number;
}

/** Ticks in one revolution of the wheel: 102.4 seconds at 10 ticks a second. */
const SLOTS = 1024;

export class Scheduler {
  /** The last tick that has run. */
  tick = 0;
  private readonly slots: Timer[][] = Array.from({ length: SLOTS }, () => []);
  private later: Timer[] = [];
  private pending = 0;

  /** Timers waiting to fire. */
  get size(): number {
    return this.pending;
  }

  /** Fire `kind` with `a` and `b` on tick `due`; a tick that has passed fires on the next one. */
  at(due: number, kind: string, a = 0, b = 0): void {
    const t: Timer = { due: Math.max(this.tick + 1, Math.floor(due)), kind, a, b };
    if (t.due - this.tick < SLOTS) (this.slots[t.due % SLOTS] as Timer[]).push(t);
    else this.later.push(t);
    this.pending++;
  }

  /** Fire `kind` in so many ticks. */
  in(ticks: number, kind: string, a = 0, b = 0): void {
    this.at(this.tick + Math.max(1, Math.floor(ticks)), kind, a, b);
  }

  /** Run every tick up to and including `to`, calling `fire` for each timer that is due, in order of time. */
  advance(to: number, fire: (t: Timer) => void): void {
    while (this.tick < to) {
      const now = ++this.tick;
      if (now % SLOTS === 0 && this.later.length) {
        // A new revolution: what is due within it moves onto the wheel.
        const keep: Timer[] = [];
        for (const t of this.later) {
          if (t.due - now < SLOTS) (this.slots[t.due % SLOTS] as Timer[]).push(t);
          else keep.push(t);
        }
        this.later = keep;
      }
      const slot = this.slots[now % SLOTS] as Timer[];
      if (!slot.length) continue;
      const due: Timer[] = [];
      const rest: Timer[] = [];
      for (const t of slot) (t.due === now ? due : rest).push(t);
      this.slots[now % SLOTS] = rest;
      this.pending -= due.length;
      for (const t of due) fire(t);
    }
  }

  /** Every timer waiting, for a save. */
  all(): Timer[] {
    return [...this.slots.flat(), ...this.later].sort((a, b) => a.due - b.due);
  }

  clear(): void {
    for (const s of this.slots) s.length = 0;
    this.later = [];
    this.pending = 0;
  }
}
