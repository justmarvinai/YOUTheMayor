// biome-ignore lint/complexity/useMathMinMax: kept exactly as the art reference wrote it, so the two never drift
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
