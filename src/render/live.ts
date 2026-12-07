// What moves in a frame (citizens, cars, boats, the blimp): instance lists that are filled anew every frame and
// drawn in the same passes as the regions, so moving things share the one shadow layer and sort against
// buildings and trees by the depth buffer. Positions are kept relative to a corner near the view, so they fit the
// 16-bit instance format wherever the camera is.
import { REGION_PX } from '../core/units';
import type { View } from './camera';
import { InstanceList, strength } from './instances';

/** Where moving things are drawn. Positions and sort lines are in art pixels. */
export interface LiveSink {
  /** A standing sprite with its anchor at (x, y), drawn in front of everything whose sort line is above `sort`. */
  object(x: number, y: number, sort: number, sprite: number): void;
  /** A shape in the shadow layer, anchored at (x, y). */
  shadow(x: number, y: number, sprite: number): void;
  /** A glow at night (headlights), centred at (x, y), at a strength from 0 to 1. */
  glow(x: number, y: number, sprite: number, power: number): void;
}

export class LiveLayer implements LiveSink {
  readonly objects = new InstanceList(512);
  readonly shadows = new InstanceList(512);
  readonly glows = new InstanceList(128);
  /** The corner the positions are relative to: a region corner at the view's top-left. */
  x = 0;
  y = 0;

  begin(view: View): void {
    this.x = Math.floor(view.x0 / REGION_PX) * REGION_PX;
    this.y = Math.floor(view.y0 / REGION_PX) * REGION_PX;
    this.objects.reset();
    this.shadows.reset();
    this.glows.reset();
  }

  object(x: number, y: number, sort: number, sprite: number): void {
    const px = Math.round(x) - this.x;
    const py = Math.round(y) - this.y;
    // The same tie-break as the regions: on one line, left before right.
    this.objects.push(px, py, Math.round(sort) - this.y, ((px >> 3) & 127) << 2, sprite);
  }

  shadow(x: number, y: number, sprite: number): void {
    this.shadows.push(Math.round(x) - this.x, Math.round(y) - this.y, 0, 0, sprite);
  }

  glow(x: number, y: number, sprite: number, power: number): void {
    this.glows.push(Math.round(x) - this.x, Math.round(y) - this.y, 0, 0, sprite, strength(power));
  }
}
