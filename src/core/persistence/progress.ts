import { z } from 'zod';
import { createLogger } from '../util/logger';
import type { StorageBackend } from './storage';

const log = createLogger('progress');

export const PROGRESS_KEY = 'hog-almighty:progress';

const LevelRecordSchema = z.object({
  stars: z.number().int().min(0).max(3),
  bestScore: z.number().int().min(0),
  plays: z.number().int().min(0).default(0),
});
export type LevelRecord = z.infer<typeof LevelRecordSchema>;

export const ProgressSchema = z.object({
  version: z.literal(1),
  /** Calendar day keys (`MM-DD`) that have been won at least once. */
  clearedDays: z.array(z.string()).default([]),
  /** Results keyed by level id (`day-03-19`, `feast-easter`, `gen-123`). */
  levels: z.record(z.string(), LevelRecordSchema).default({}),
  /** Day keys whose real-date blessing has been earned. */
  blessedDays: z.array(z.string()).default([]),
});
export type Progress = z.infer<typeof ProgressSchema>;

export function emptyProgress(): Progress {
  return { version: 1, clearedDays: [], levels: {}, blessedDays: [] };
}

export interface LevelResultInput {
  levelId: string;
  /** Calendar slot, when the level was played from the campaign. */
  dayKey?: string;
  won: boolean;
  score: number;
  stars: number;
  /** Earned the "played on the real day" blessing. */
  blessed?: boolean;
}

/** Versioned, validated progress. Corrupt data is logged and replaced, never fatal. */
export class ProgressStore {
  private progress: Progress;

  constructor(private readonly storage: StorageBackend) {
    this.progress = this.load();
  }

  private load(): Progress {
    const raw = this.storage.get(PROGRESS_KEY);
    if (raw === null) return emptyProgress();
    try {
      const parsed = ProgressSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
      log.warn('stored progress is invalid; starting fresh', parsed.error.issues);
    } catch (err) {
      log.warn('stored progress is not JSON; starting fresh', err);
    }
    this.storage.set(`${PROGRESS_KEY}:corrupt`, raw);
    return emptyProgress();
  }

  private save(): void {
    this.storage.set(PROGRESS_KEY, JSON.stringify(this.progress));
  }

  get snapshot(): Readonly<Progress> {
    return this.progress;
  }

  clearedDayKeys(): ReadonlySet<string> {
    return new Set(this.progress.clearedDays);
  }

  record(levelId: string): LevelRecord | undefined {
    return this.progress.levels[levelId];
  }

  /** Record a finished attempt; keeps the best score and star count. */
  recordResult(result: LevelResultInput): LevelRecord {
    const prev = this.progress.levels[result.levelId] ?? { stars: 0, bestScore: 0, plays: 0 };
    const next: LevelRecord = {
      stars: Math.max(prev.stars, result.won ? Math.round(result.stars) : 0),
      bestScore: Math.max(prev.bestScore, result.won ? Math.round(result.score) : 0),
      plays: prev.plays + 1,
    };
    this.progress.levels[result.levelId] = next;
    if (result.won && result.dayKey && !this.progress.clearedDays.includes(result.dayKey)) {
      this.progress.clearedDays.push(result.dayKey);
    }
    if (result.won && result.blessed && result.dayKey && !this.progress.blessedDays.includes(result.dayKey)) {
      this.progress.blessedDays.push(result.dayKey);
    }
    this.save();
    return next;
  }

  reset(): void {
    this.progress = emptyProgress();
    this.storage.remove(PROGRESS_KEY);
  }
}
