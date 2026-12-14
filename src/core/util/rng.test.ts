import { describe, expect, it } from 'vitest';
import { Rng, hashString } from './rng';

describe('Rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng(1234);
    const b = new Rng(1234);
    const seqA = Array.from({ length: 100 }, () => a.nextUint32());
    const seqB = Array.from({ length: 100 }, () => b.nextUint32());
    expect(seqA).toEqual(seqB);
  });

  it('differs across seeds and accepts string seeds', () => {
    expect(new Rng(1).next()).not.toBe(new Rng(2).next());
    expect(new Rng('purgatory').next()).toBe(new Rng(hashString('purgatory')).next());
  });

  it('stays within ranges and is roughly uniform', () => {
    const r = new Rng(42);
    const buckets = [0, 0, 0, 0];
    for (let i = 0; i < 40_000; i++) {
      const v = r.int(0, 3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(3);
      buckets[v]!++;
    }
    for (const b of buckets) expect(b).toBeGreaterThan(9_000);
    for (let i = 0; i < 1000; i++) {
      const f = r.range(-2, 5);
      expect(f).toBeGreaterThanOrEqual(-2);
      expect(f).toBeLessThan(5);
    }
  });

  it('restores state snapshots', () => {
    const r = new Rng(7);
    r.next();
    const snap = r.getState();
    const expected = [r.next(), r.next()];
    r.setState(snap);
    expect([r.next(), r.next()]).toEqual(expected);
  });

  it('rejects invalid arguments', () => {
    const r = new Rng(1);
    expect(() => r.int(5, 1)).toThrow(RangeError);
    expect(() => r.pick([])).toThrow(RangeError);
  });
});
