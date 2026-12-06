// Mouse, pen and touch on the world, turned into what the page needs: clicks and drags for the tools, panning
// and zooming.
//
// With a mouse, the left button clicks, and drags where the tool takes drags (a road, the bulldozer's box);
// elsewhere a left drag pans, as do the right and middle buttons. A right click without a drag cancels.
// A finger taps like a click and always pans when it drags; two fingers pan and zoom in whole steps, so the
// picture is never scaled by a fraction.
import type { Tools } from './tools';

export interface PointerHost {
  readonly tools: Tools;
  /** A point in canvas pixels, as a world point in art pixels. */
  world(sx: number, sy: number): [number, number];
  /** Move the map by a distance in canvas pixels. */
  pan(dx: number, dy: number): void;
  /** One zoom step in (+1) or out (-1), keeping the canvas point (sx, sy) where it is. */
  zoom(dir: number, sx: number, sy: number): void;
  /** Canvas pixels per CSS pixel. */
  ratio(): number;
  /** A press of the main button at a canvas point, before any tool sees it. True if something took it (a bubble). */
  claim?(sx: number, sy: number): boolean;
}

export interface Pointer {
  /** Where the mouse or pen is over the world, in canvas pixels; null when it is elsewhere, or for a finger. */
  readonly hover: [number, number] | null;
}

/** How far a press may wander, in CSS pixels, and still count as a click. */
const SLOP = 5;
/** How much two fingers must spread or pinch to zoom one step. */
const PINCH_STEP = 1.45;

type Mode = 'idle' | 'click' | 'pan' | 'tool' | 'pinch';

export function attachPointer(surface: HTMLElement, host: PointerHost): Pointer {
  const pointer: { hover: [number, number] | null } = { hover: null };
  const touches = new Map<number, [number, number]>();
  let mode: Mode = 'idle';
  let button = 0;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let moved = false;
  let pinchDist = 0;

  const local = (e: PointerEvent): [number, number] => {
    const r = surface.getBoundingClientRect();
    const k = host.ratio();
    return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
  };
  const spread = (): { x: number; y: number; d: number } => {
    const [a, b] = [...touches.values()] as [[number, number], [number, number]];
    return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) };
  };

  surface.addEventListener('pointerdown', (e) => {
    const [sx, sy] = local(e);
    const touch = e.pointerType === 'touch';
    if (touch) {
      touches.set(e.pointerId, [sx, sy]);
      if (touches.size === 2) {
        // A second finger: the first one's tap is called off, and the two of them pan and zoom.
        mode = 'pinch';
        const s = spread();
        lastX = s.x;
        lastY = s.y;
        pinchDist = s.d;
        return;
      }
      if (touches.size > 2 || mode === 'pinch') return;
    } else {
      if (mode !== 'idle') return;
      pointer.hover = [sx, sy];
    }
    if (e.button === 0 && host.claim?.(sx, sy)) {
      // Taken: this press is over. A finger that took it does not count as one of a pinch.
      if (touch) touches.delete(e.pointerId);
      return;
    }
    surface.setPointerCapture(e.pointerId);
    host.tools.usingTouch(touch);
    button = e.button;
    startX = lastX = sx;
    startY = lastY = sy;
    moved = false;
    const [wx, wy] = host.world(sx, sy);
    if (button !== 0) mode = 'pan';
    else if (!touch && host.tools.grabs()) {
      mode = 'tool';
      host.tools.press(wx, wy);
    } else mode = 'click';
  });

  surface.addEventListener('pointermove', (e) => {
    const [sx, sy] = local(e);
    if (e.pointerType === 'touch') {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, [sx, sy]);
      if (mode === 'pinch') {
        if (touches.size < 2) return;
        const s = spread();
        host.pan(s.x - lastX, s.y - lastY);
        lastX = s.x;
        lastY = s.y;
        if (pinchDist > 0 && s.d / pinchDist > PINCH_STEP) {
          host.zoom(1, s.x, s.y);
          pinchDist = s.d;
        } else if (pinchDist > 0 && pinchDist / s.d > PINCH_STEP) {
          host.zoom(-1, s.x, s.y);
          pinchDist = s.d;
        }
        return;
      }
    } else pointer.hover = [sx, sy];
    if (mode === 'idle') return;
    if (!moved && Math.hypot(sx - startX, sy - startY) > SLOP * host.ratio()) moved = true;
    if (mode === 'click' && moved) mode = 'pan';
    // A drag pans by its whole length, the first few pixels included.
    if (mode === 'pan') {
      host.pan(sx - lastX, sy - lastY);
      lastX = sx;
      lastY = sy;
    }
  });

  const end = (e: PointerEvent, cancelled: boolean): void => {
    if (e.pointerType === 'touch') {
      if (!touches.delete(e.pointerId)) return;
      // After a pinch, nothing new starts until every finger is lifted.
      if (mode === 'pinch') {
        if (touches.size === 0) mode = 'idle';
        return;
      }
    }
    if (mode === 'idle') return;
    const [sx, sy] = local(e);
    const [wx, wy] = host.world(sx, sy);
    if (cancelled) {
      if (mode === 'tool') host.tools.abort();
    } else if (mode === 'click') host.tools.tap(wx, wy);
    else if (mode === 'tool') host.tools.release(wx, wy, moved);
    else if (mode === 'pan' && button === 2 && !moved) host.tools.cancel();
    mode = 'idle';
  };
  surface.addEventListener('pointerup', (e) => end(e, false));
  surface.addEventListener('pointercancel', (e) => end(e, true));
  surface.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch' || mode !== 'idle') return;
    pointer.hover = null;
    host.tools.leave();
  });
  surface.addEventListener('contextmenu', (e) => e.preventDefault());
  return pointer;
}
