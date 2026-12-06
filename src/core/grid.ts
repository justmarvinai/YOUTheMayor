// Helpers for a world without edges: coordinates are signed, so division and remainder must round toward
// minus infinity, and a pair of coordinates must fit in one number to be a fast Map key.

/** Remainder that is never negative: mod(-1, 16) is 15. */
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** Which cell of size `n` a coordinate falls in: cell(-1, 16) is -1. */
export const cell = (a: number, n: number): number => Math.floor(a / n);

const BIAS = 2 ** 25;
const SPAN = 2 ** 26;

/**
 * The largest chunk or region coordinate in either direction. Two of them must fit in the 53 exact bits of a
 * number. In tiles this is half a billion in every direction: not a design limit, just where numbers end.
 */
export const MAX_CELL = BIAS - 1;

/** Pack two signed cell coordinates into one number. */
export const packXY = (x: number, y: number): number => (x + BIAS) * SPAN + (y + BIAS);
export const unpackX = (key: number): number => Math.floor(key / SPAN) - BIAS;
export const unpackY = (key: number): number => (key % SPAN) - BIAS;
