/**
 * mulberry32 seeded PRNG — the only randomness source in this package.
 * See .kiro/steering/determinism.md: no ambient entropy or wall-clock
 * time anywhere in this package.
 */

export interface Rng {
  /** Next float in [0, 1). */
  next(): number;
}

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return {
    next(): number {
      a = (a + 0x6d2b79f5) | 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}
