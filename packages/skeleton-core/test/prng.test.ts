import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/engine/prng.js';

describe('mulberry32', () => {
  it('reproduces the known sequence for seed 0', () => {
    const rng = mulberry32(0);
    expect(rng.next()).toBeCloseTo(0.26642920868471265, 15);
    expect(rng.next()).toBeCloseTo(0.0003297457005828619, 15);
    expect(rng.next()).toBeCloseTo(0.2232720274478197, 15);
    expect(rng.next()).toBeCloseTo(0.1462021479383111, 15);
    expect(rng.next()).toBeCloseTo(0.46732782293111086, 15);
  });

  it('reproduces the known sequence for seed 12345', () => {
    const rng = mulberry32(12345);
    expect(rng.next()).toBeCloseTo(0.9797282677609473, 15);
    expect(rng.next()).toBeCloseTo(0.3067522644996643, 15);
    expect(rng.next()).toBeCloseTo(0.484205421525985, 15);
    expect(rng.next()).toBeCloseTo(0.817934412509203, 15);
    expect(rng.next()).toBeCloseTo(0.5094283693470061, 15);
  });

  it('reproduces the known sequence for seed 42', () => {
    const rng = mulberry32(42);
    expect(rng.next()).toBeCloseTo(0.6011037519201636, 15);
    expect(rng.next()).toBeCloseTo(0.44829055899754167, 15);
    expect(rng.next()).toBeCloseTo(0.8524657934904099, 15);
    expect(rng.next()).toBeCloseTo(0.6697340414393693, 15);
    expect(rng.next()).toBeCloseTo(0.17481389874592423, 15);
  });

  it('yields values in [0, 1)', () => {
    const rng = mulberry32(999983);
    for (let i = 0; i < 10000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('produces independent streams for different seeds', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });

  it('restarts identically for the same seed', () => {
    const a = mulberry32(777);
    const b = mulberry32(777);
    for (let i = 0; i < 50; i++) expect(a.next()).toBe(b.next());
  });
});
