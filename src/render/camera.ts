// The camera, and the arithmetic that keeps every pixel crisp. Nothing here touches the GPU, so it can be tested.
//
// Zoom is the number of screen pixels per art pixel and comes from a fixed list. From 1 upwards the scene is
// drawn at one texel per art pixel and enlarged by a whole number. Below 1 it is drawn with smaller sprites,
// one texel per 2, 4, 8 or 16 art pixels, and shown without enlarging. Either way nothing is ever resampled.

export const ZOOMS = [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16] as const;

/** Index of the zoom level in ZOOMS that is nearest to `zoom`. */
export function zoomIndex(zoom: number): number {
  let best = 0;
  for (let i = 1; i < ZOOMS.length; i++)
    if (
      Math.abs(Math.log(ZOOMS[i] as number) - Math.log(zoom)) <
      Math.abs(Math.log(ZOOMS[best] as number) - Math.log(zoom))
    )
      best = i;
  return best;
}

export interface Camera {
  /** Centre of the view in art pixels. Fractions are fine; the view snaps. */
  x: number;
  y: number;
  /** A value from ZOOMS. */
  zoom: number;
}

export interface View {
  zoom: number;
  /** Screen pixels per scene texel: the zoom, or 1 when zoomed out. */
  scale: number;
  /** Art pixels per scene texel: 1, or 2, 4, 8, 16 when zoomed out. */
  step: number;
  /** Which sprite set to draw: log2 of `step`. */
  level: number;
  /** Size of the scene in texels. */
  width: number;
  height: number;
  /** World position of the scene's top-left texel, in art pixels. Always a multiple of `step`. */
  originX: number;
  originY: number;
  /** Where the scene's top-left corner goes on screen, in screen pixels. Zero or slightly negative. */
  screenX: number;
  screenY: number;
  /** The visible part of the world in art pixels. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Work out what is drawn where for a camera and a canvas size in screen pixels. */
export function viewOf(cam: Camera, screenW: number, screenH: number): View {
  const zoom = cam.zoom;
  const scale = Math.max(zoom, 1);
  const step = zoom >= 1 ? 1 : Math.round(1 / zoom);
  // Screen position of world point 0, rounded once. Everything else follows from it in whole numbers.
  const ox = Math.round(screenW / 2 - cam.x * zoom);
  const oy = Math.round(screenH / 2 - cam.y * zoom);
  // The first texel that is at least partly on screen.
  const i0 = Math.floor(-ox / scale);
  const j0 = Math.floor(-oy / scale);
  const screenX = ox + i0 * scale;
  const screenY = oy + j0 * scale;
  return {
    zoom,
    scale,
    step,
    level: Math.log2(step),
    width: Math.ceil((screenW - screenX) / scale),
    height: Math.ceil((screenH - screenY) / scale),
    originX: i0 * step,
    originY: j0 * step,
    screenX,
    screenY,
    x0: -ox / zoom,
    y0: -oy / zoom,
    x1: (screenW - ox) / zoom,
    y1: (screenH - oy) / zoom,
  };
}

/** The world position under a screen point. */
export function screenToWorld(cam: Camera, screenW: number, screenH: number, sx: number, sy: number): [number, number] {
  const ox = Math.round(screenW / 2 - cam.x * cam.zoom);
  const oy = Math.round(screenH / 2 - cam.y * cam.zoom);
  return [(sx - ox) / cam.zoom, (sy - oy) / cam.zoom];
}

/** The screen position of a world point: the inverse of screenToWorld. */
export function worldToScreen(cam: Camera, screenW: number, screenH: number, wx: number, wy: number): [number, number] {
  const ox = Math.round(screenW / 2 - cam.x * cam.zoom);
  const oy = Math.round(screenH / 2 - cam.y * cam.zoom);
  return [ox + wx * cam.zoom, oy + wy * cam.zoom];
}

/** Move the camera by a distance in screen pixels (dragging the map). */
export function pan(cam: Camera, dx: number, dy: number): void {
  cam.x -= dx / cam.zoom;
  cam.y -= dy / cam.zoom;
}

/**
 * Step the zoom in (+1) or out (-1), keeping the world point under the screen point (sx, sy) where it is.
 * Returns false at either end of the list.
 */
export function zoomAt(cam: Camera, dir: number, screenW: number, screenH: number, sx: number, sy: number): boolean {
  const at = zoomIndex(cam.zoom) + Math.sign(dir);
  const next = ZOOMS[at];
  if (next === undefined) return false;
  const wx = cam.x + (sx - screenW / 2) / cam.zoom;
  const wy = cam.y + (sy - screenH / 2) / cam.zoom;
  cam.zoom = next;
  cam.x = wx - (sx - screenW / 2) / next;
  cam.y = wy - (sy - screenH / 2) / next;
  return true;
}
