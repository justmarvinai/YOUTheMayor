// Fresh identities from the browser's random source: seeds for new worlds and ids for saves. These are inputs to
// the simulation, not part of it; once a city exists, everything it does follows from its seed and its streams.

/** A new world seed: a positive whole number below 2³¹, short enough to type and share. */
export function randomSeed(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] as number) >>> 1;
}

/** A new id for a career or a city, as 16 hexadecimal digits. */
export function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
}
