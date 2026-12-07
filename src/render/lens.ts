// An overlay of the interface (docs/UI_UX.md section 5) as the renderer sees it: a veil over the city, and over the
// veil, region by region, boxes of tinted ground and the buildings the overlay is about, shown again in their own
// colours under a tint of their own. The interface decides what each overlay shows; the renderer keeps what it
// shows of each region and works it out again only when the region or the lens changes, as it does with its own
// lists, so an overlay costs the same in a city of any size.

/**
 * A colour of a lens and its opacity. On a building it takes the lightness of each pixel, so the building keeps its
 * shape. A striped tint has every fourth diagonal in `stripe`, so that it reads without its colour (docs/UI_UX.md:
 * colour always comes with a pattern).
 */
export interface LensTint {
  readonly colour: string;
  readonly alpha: number;
  readonly stripe?: string;
}

/** How many tints a lens can have: their index takes four bits of an instance's flags. */
export const LENS_TINTS = 16;
/** Where a building's tint sits in the flags of its instances. */
export const TINT_SHIFT = 4;

export interface Lens {
  /** Changes whenever anything the lens shows may have changed; the regions' lists are then worked out again. */
  readonly key: string;
  /** How dark the veil over the city is, 0 to 1. */
  readonly veil: number;
  /** How much of its colour the city loses under the veil, 0 to 1. */
  readonly grey: number;
  readonly tints: readonly LensTint[];
  /**
   * The tint of a building, or -1 to leave it under the veil. A tint with no opacity shows the building in its own
   * colours and nothing more.
   */
  tintOf(id: number): number;
  /** Tinted boxes, in art pixels (right and bottom edges excluded), for the tiles from (tx0, ty0) to (tx1, ty1). */
  tiles?(
    tx0: number,
    ty0: number,
    tx1: number,
    ty1: number,
    box: (x0: number, y0: number, x1: number, y1: number, tint: number) => void,
  ): void;
}
