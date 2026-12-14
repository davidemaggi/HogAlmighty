import { DAYS_IN_MONTH, saintOf } from './saints';
import { FEASTS, feastDate, type FeastDef } from './feasts';
import { hashString } from '../util/rng';

/**
 * The campaign is the calendar: 366 day slots (a leap year, so 29 Feb always exists),
 * unlocked in sequence from 1 January. Each slot is named after its saint; boss feasts
 * replace the slot they fall on (movable feasts move with the year).
 */

export type DayKey = `${string}-${string}`; // 'MM-DD'

export type DaySource =
  | { kind: 'handmade'; levelId: string }
  | { kind: 'generated'; seed: number; difficulty: number; richness: number };

export interface CampaignDay {
  /** 0..365 position in the campaign. */
  index: number;
  key: DayKey;
  month: number;
  day: number;
  /** Progress/score key: `day-MM-DD`, or `feast-{id}` on boss days. */
  levelId: string;
  title: string;
  /** Saint of the day (kept even when a feast takes the slot). */
  saint: string;
  /** Season world 1..5 (matches background art `world-N`). */
  world: number;
  feast?: FeastDef;
  source: DaySource;
}

export interface Season {
  world: number;
  id: string;
  name: string;
  months: readonly number[];
}

export const SEASONS: readonly Season[] = [
  { world: 1, id: 'winter', name: 'Winter of Penance', months: [1, 2] },
  { world: 2, id: 'spring', name: 'Spring of Lent', months: [3, 4, 5] },
  { world: 3, id: 'summer', name: 'Ordinary Summer', months: [6, 7, 8] },
  { world: 4, id: 'autumn', name: 'Autumn of Souls', months: [9, 10, 11] },
  { world: 5, id: 'advent', name: 'Advent', months: [12] },
];

export const CAMPAIGN_LENGTH = 366;
/** Year whose feast dates shape the scenery build-up (see `dayRichness`). */
const RICHNESS_REFERENCE_YEAR = 2026;

/** Hand-made levels that override generated days, keyed by `MM-DD`. */
export const DEFAULT_HANDMADE: Readonly<Record<string, string>> = {
  '01-01': 'day-01-01',
  '01-02': 'day-01-02',
};

export function dayKey(month: number, day: number): DayKey {
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function worldOfMonth(month: number): number {
  const season = SEASONS.find((s) => s.months.includes(month));
  if (!season) throw new RangeError(`Invalid month ${month}`);
  return season.world;
}

/** Difficulty ramps across the year; boss days get a bump. */
export function dayDifficulty(index: number, isFeast = false): number {
  const base = 0.05 + 0.85 * (index / (CAMPAIGN_LENGTH - 1));
  return Math.min(1, base + (isFeast ? 0.1 : 0));
}

/** Seed for a generated day: stable for everyone, every year. */
export function daySeed(levelId: string): number {
  return hashString(`hog-almighty:${levelId}`);
}

export interface CampaignOptions {
  /** Year used to place movable feasts (Easter, Pentecost). */
  year: number;
  handmade?: Readonly<Record<string, string>>;
}

export function buildCampaign(opts: CampaignOptions): CampaignDay[] {
  const handmade = opts.handmade ?? DEFAULT_HANDMADE;
  const feastsByKey = new Map<string, FeastDef>();
  // Movable feasts are placed first; a fixed feast they collide with is transferred
  // to the next free day (as the liturgy does, e.g. the Annunciation when Easter is 25 Mar 2035).
  const ordered = [...FEASTS].sort(
    (a, b) => Number(a.date.kind !== 'easter') - Number(b.date.kind !== 'easter'),
  );
  for (const feast of ordered) {
    let d = feastDate(feast, opts.year);
    let key = dayKey(d.month, d.day);
    while (feastsByKey.has(key)) {
      if (d.month === 12 && d.day === 31)
        throw new Error(`No free day for feast ${feast.id} in ${opts.year}`);
      d =
        d.day < (DAYS_IN_MONTH[d.month - 1] ?? 0)
          ? { month: d.month, day: d.day + 1 }
          : { month: d.month + 1, day: 1 };
      key = dayKey(d.month, d.day);
    }
    feastsByKey.set(key, feast);
  }

  const days: CampaignDay[] = [];
  for (let m = 1; m <= 12; m++) {
    const len = DAYS_IN_MONTH[m - 1] ?? 0;
    for (let d = 1; d <= len; d++) {
      const index = days.length;
      const key = dayKey(m, d);
      const saint = saintOf(m, d);
      const feast = feastsByKey.get(key);
      const levelId = feast ? `feast-${feast.id}` : `day-${key}`;
      const handmadeId = handmade[key];
      const source: DaySource =
        handmadeId && !feast
          ? { kind: 'handmade', levelId: handmadeId }
          : {
              kind: 'generated',
              seed: daySeed(levelId),
              difficulty: dayDifficulty(index, !!feast),
              richness: 0,
            };
      days.push({
        index,
        key,
        month: m,
        day: d,
        levelId,
        title: feast ? feast.name : saint,
        saint,
        world: worldOfMonth(m),
        ...(feast ? { feast } : {}),
        source,
      });
    }
  }
  // Scenery builds up on the way to each boss feast, then starts bare again. Feast positions come
  // from a fixed reference year so a day's level stays the same every year (movable feasts are
  // a few days off in other years); the feast days themselves are always the richest.
  const feastIdx = FEASTS.map((f) => {
    const d = feastDate(f, RICHNESS_REFERENCE_YEAR);
    return DAYS_IN_MONTH.slice(0, d.month - 1).reduce((a, b) => a + b, 0) + d.day - 1;
  });
  for (const day of days) {
    if (day.source.kind !== 'generated') continue;
    day.source.richness = day.feast ? 1 : dayRichness(day.index, feastIdx);
  }
  return days;
}

/**
 * 0.1 the day after a feast (or on 1 January) rising to 1 on the next feast; days after the last
 * feast of the year keep rising towards the end of the calendar.
 */
export function dayRichness(index: number, feastIndices: readonly number[]): number {
  if (feastIndices.includes(index)) return 1;
  const prev = Math.max(-1, ...feastIndices.filter((f) => f < index));
  const next = Math.min(CAMPAIGN_LENGTH, ...feastIndices.filter((f) => f > index));
  const t = (index - prev) / (next - prev);
  return 0.1 + 0.9 * t;
}

/**
 * Sequential unlock: everything up to one past the furthest cleared day is playable,
 * so replaying older days is always allowed. Keyed by `MM-DD` so movable feasts
 * changing a slot's level id between years never re-lock progress.
 */
export function unlockedThrough(days: readonly CampaignDay[], clearedKeys: ReadonlySet<string>): number {
  let furthest = -1;
  for (const d of days) if (clearedKeys.has(d.key)) furthest = d.index;
  return Math.min(days.length - 1, furthest + 1);
}

export function isUnlocked(
  day: CampaignDay,
  days: readonly CampaignDay[],
  clearedKeys: ReadonlySet<string>,
): boolean {
  return day.index <= unlockedThrough(days, clearedKeys);
}

export function isCampaignComplete(days: readonly CampaignDay[], clearedKeys: ReadonlySet<string>): boolean {
  return days.every((d) => clearedKeys.has(d.key));
}

/** The calendar slot for a real date (local time). */
export function dayForDate(days: readonly CampaignDay[], date: Date): CampaignDay | undefined {
  const key = dayKey(date.getMonth() + 1, date.getDate());
  return days.find((d) => d.key === key);
}

/** "Played on the real day" easter egg. More effects can hang off this later. */
export interface TodayBlessing {
  banner: string;
  scoreMultiplier: number;
}

export const TODAY_SCORE_MULTIPLIER = 2;

export function todayBlessing(day: CampaignDay, now: Date): TodayBlessing | undefined {
  if (dayKey(now.getMonth() + 1, now.getDate()) !== day.key) return undefined;
  const banner = day.feast
    ? `Today is ${day.feast.name.split(' — ')[0]}! The heavens are watching.`
    : `Today is the feast of ${day.saint}! Double blessings.`;
  return { banner, scoreMultiplier: TODAY_SCORE_MULTIPLIER };
}
