import { describe, expect, it } from 'vitest';
import { MemoryStorage, PROGRESS_KEY, ProgressStore } from '.';
import { setLogLevel } from '../util/logger';

describe('ProgressStore', () => {
  it('starts empty and persists results across instances', () => {
    const storage = new MemoryStorage();
    const store = new ProgressStore(storage);
    expect(store.snapshot.clearedDays).toEqual([]);
    store.recordResult({ levelId: 'day-01-01', dayKey: '01-01', won: true, score: 31000, stars: 3 });
    const reloaded = new ProgressStore(storage);
    expect(reloaded.record('day-01-01')).toEqual({ stars: 3, bestScore: 31000, plays: 1 });
    expect([...reloaded.clearedDayKeys()]).toEqual(['01-01']);
  });

  it('keeps the best result and ignores losses for unlocks', () => {
    const store = new ProgressStore(new MemoryStorage());
    store.recordResult({ levelId: 'day-01-02', dayKey: '01-02', won: false, score: 9000, stars: 0 });
    expect(store.clearedDayKeys().size).toBe(0);
    store.recordResult({ levelId: 'day-01-02', dayKey: '01-02', won: true, score: 25000, stars: 2 });
    store.recordResult({ levelId: 'day-01-02', dayKey: '01-02', won: true, score: 12000, stars: 1 });
    expect(store.record('day-01-02')).toEqual({ stars: 2, bestScore: 25000, plays: 3 });
    expect(store.snapshot.clearedDays).toEqual(['01-02']);
  });

  it('records blessings only on wins', () => {
    const store = new ProgressStore(new MemoryStorage());
    store.recordResult({
      levelId: 'feast-christmas',
      dayKey: '12-25',
      won: false,
      score: 0,
      stars: 0,
      blessed: true,
    });
    expect(store.snapshot.blessedDays).toEqual([]);
    store.recordResult({
      levelId: 'feast-christmas',
      dayKey: '12-25',
      won: true,
      score: 1,
      stars: 1,
      blessed: true,
    });
    expect(store.snapshot.blessedDays).toEqual(['12-25']);
  });

  it('recovers from corrupt or mismatched data without throwing', () => {
    setLogLevel('error');
    for (const bad of [
      '{not json',
      JSON.stringify({ version: 99 }),
      JSON.stringify({ version: 1, levels: 5 }),
    ]) {
      const storage = new MemoryStorage();
      storage.set(PROGRESS_KEY, bad);
      const store = new ProgressStore(storage);
      expect(store.snapshot.levels).toEqual({});
      expect(storage.get(`${PROGRESS_KEY}:corrupt`)).toBe(bad);
    }
    setLogLevel('info');
  });

  it('resets', () => {
    const storage = new MemoryStorage();
    const store = new ProgressStore(storage);
    store.recordResult({ levelId: 'x', dayKey: '01-01', won: true, score: 1, stars: 1 });
    store.reset();
    expect(storage.get(PROGRESS_KEY)).toBeNull();
    expect(new ProgressStore(storage).snapshot.clearedDays).toEqual([]);
  });
});
