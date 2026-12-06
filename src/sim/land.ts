// Which land a city owns. Land comes in square plots; a plot can be bought when it touches owned land on a side.
// Ownership is a set of plot keys, so a question about one tile is one lookup however large the city is.

import { cell, packXY, unpackX, unpackY } from '../core/grid';
import { LAND } from '../data/land';

/** The plot a tile coordinate lies in (the same function for x and y). */
export const plotOf = (t: number): number => cell(t + LAND.offset, LAND.plotTiles);

/** The first tile of a plot (the same function for x and y). */
export const plotStart = (p: number): number => p * LAND.plotTiles - LAND.offset;

const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

export class Land {
  private readonly owned = new Set<number>();
  /** True for test cities: every tile counts as owned. Such a city is never saved. */
  readonly everywhere: boolean;
  /** Plots bought after the start. The price of the next one will depend on it. */
  bought = 0;

  constructor(everywhere = false) {
    this.everywhere = everywhere;
  }

  /** Number of plots owned. */
  get count(): number {
    return this.owned.size;
  }

  ownsPlot(px: number, py: number): boolean {
    return this.everywhere || this.owned.has(packXY(px, py));
  }

  owns(tx: number, ty: number): boolean {
    return this.everywhere || this.owned.has(packXY(plotOf(tx), plotOf(ty)));
  }

  /** True for all tiles of a rectangle. */
  ownsArea(tx: number, ty: number, w: number, h: number): boolean {
    if (this.everywhere) return true;
    for (let py = plotOf(ty); py <= plotOf(ty + h - 1); py++)
      for (let px = plotOf(tx); px <= plotOf(tx + w - 1); px++) if (!this.owned.has(packXY(px, py))) return false;
    return true;
  }

  /** A plot can be bought when it is not owned yet and shares a side with owned land. */
  forSale(px: number, py: number): boolean {
    if (this.ownsPlot(px, py)) return false;
    for (const [dx, dy] of SIDES) if (this.owned.has(packXY(px + dx, py + dy))) return true;
    return false;
  }

  /** Buy a plot. Returns false if it is not for sale. */
  buy(px: number, py: number): boolean {
    if (!this.forSale(px, py)) return false;
    this.owned.add(packXY(px, py));
    this.bought++;
    return true;
  }

  /** Give a plot without buying it: the starting land, or land from a save. */
  grant(px: number, py: number): void {
    this.owned.add(packXY(px, py));
  }

  /** Give the plot back. Only undo uses this, right after a purchase. */
  release(px: number, py: number): void {
    if (this.owned.delete(packXY(px, py))) this.bought = Math.max(0, this.bought - 1);
  }

  /** Every owned plot, for saving. */
  *plots(): Generator<[px: number, py: number]> {
    for (const key of this.owned) yield [unpackX(key), unpackY(key)];
  }
}
