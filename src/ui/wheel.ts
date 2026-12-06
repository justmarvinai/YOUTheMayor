// Turns wheel events into whole zoom steps: one notch of a mouse wheel is always exactly one step.
//
// Browsers report a notch very differently: 100 pixels (Chrome on Windows), 100 times the display scale (125, 150),
// 3 lines (Firefox), 4.000244140625 pixels (Safari), 4 pixels with a wheelDelta of 120 (Chrome on macOS).
// Counting pixels therefore made one notch two or three steps on some machines and skipped zoom levels.
// So notches are recognised and counted one by one. Touchpads and pinching send streams of small deltas; those
// are collected, with a short pause between steps, so a swipe moves a few steps and not to the end of the list.

export interface WheelInput {
  deltaY: number;
  deltaMode: number;
  ctrlKey: boolean;
  /** Milliseconds, as `Event.timeStamp`. */
  timeStamp: number;
  /** Non-standard, but sent by Chrome, Edge and Safari: 120 per notch of a mouse wheel. */
  wheelDeltaY?: number;
}

/** Quiet time that ends a gesture, in milliseconds. */
const GAP = 160;
/** A notch that arrives twice within this many milliseconds is one notch. */
const ECHO = 30;
/** Continuous scrolling: pixels before the first step of a gesture, and for every further step. */
const FIRST = 16;
const NEXT = 110;
/** Continuous scrolling: least time between two steps, in milliseconds. */
const PAUSE = 140;
/** Pinching sends much smaller numbers than scrolling for the same movement of the fingers. */
const PINCH = 4;

/** Whether an event is one notch of a mouse wheel rather than part of a stream from a touchpad. */
export function isNotch(e: Omit<WheelInput, 'timeStamp'>): boolean {
  if (e.ctrlKey) return false;
  if (e.deltaMode !== 0) return true;
  const w = e.wheelDeltaY;
  // Chrome and Edge: 120 per notch. A touchpad in Chrome sends exactly -3 times deltaY, which can also be 120.
  if (w && w % 120 === 0 && w !== -3 * e.deltaY) return true;
  // Safari: 4.000244140625 pixels per notch.
  return Math.abs(e.deltaY) % 4.000244140625 === 0;
}

export class WheelZoom {
  private acc = 0;
  private lastEvent = Number.NEGATIVE_INFINITY;
  private lastStep = Number.NEGATIVE_INFINITY;
  private stepDir = 0;
  private gestureSteps = 0;
  /** Whether the current gesture comes from a mouse wheel. Decided by its first event, kept to its end. */
  private notches = false;

  /** One wheel event. Returns 1 to zoom in by one step, -1 to zoom out by one step, or 0. */
  feed(e: WheelInput): -1 | 0 | 1 {
    if (e.deltaY === 0) return 0;
    const dir = e.deltaY < 0 ? 1 : -1;
    const now = e.timeStamp;
    if (now - this.lastEvent > GAP) {
      this.notches = isNotch(e);
      this.acc = 0;
      this.gestureSteps = 0;
    }
    this.lastEvent = now;

    if (this.notches) {
      if (dir === this.stepDir && now - this.lastStep < ECHO) return 0;
      return this.step(dir, now);
    }

    // A turn of direction starts the count again.
    if (this.acc !== 0 && Math.sign(this.acc) !== -dir) this.acc = 0;
    this.acc += e.ctrlKey ? e.deltaY * PINCH : e.deltaY;
    const need = this.gestureSteps === 0 ? FIRST : NEXT;
    if (Math.abs(this.acc) < need || now - this.lastStep < PAUSE) return 0;
    this.acc = 0;
    return this.step(dir, now);
  }

  private step(dir: -1 | 1, now: number): -1 | 1 {
    this.lastStep = now;
    this.stepDir = dir;
    this.gestureSteps++;
    return dir;
  }
}
