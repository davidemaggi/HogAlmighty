import { describe, expect, it } from 'vitest';
import {
  buildCampaign,
  CAMPAIGN_LENGTH,
  dayForDate,
  dayRichness,
  easterSunday,
  FEASTS,
  feastDate,
  isCampaignComplete,
  isUnlocked,
  resolveDayLevel,
  SAINTS,
  DAYS_IN_MONTH,
  todayBlessing,
  unlockedThrough,
} from '.';
import { createContentRegistry } from '../data/registry';
import { HANDMADE_LEVELS } from '../../levels';

describe('easter computus', () => {
  it.each([
    [2024, 3, 31],
    [2025, 4, 20],
    [2026, 4, 5],
    [2027, 3, 28],
    [2038, 4, 25],
    [2285, 3, 22],
  ])('Easter %i is %i/%i', (year, month, day) => {
    expect(easterSunday(year)).toEqual({ month, day });
  });

  it('places Pentecost 49 days after Easter', () => {
    const pentecost = FEASTS.find((f) => f.id === 'pentecost');
    expect(pentecost && feastDate(pentecost, 2026)).toEqual({ month: 5, day: 24 });
  });
});

describe('saints', () => {
  it('has exactly one non-empty name per day of a leap year', () => {
    expect(SAINTS.map((m) => m.length)).toEqual([...DAYS_IN_MONTH]);
    expect(SAINTS.flat().every((s) => s.trim().length > 0)).toBe(true);
  });
});

describe('calendar campaign', () => {
  const days = buildCampaign({ year: 2026 });

  it('has 366 days with unique keys and level ids', () => {
    expect(days).toHaveLength(CAMPAIGN_LENGTH);
    expect(new Set(days.map((d) => d.key)).size).toBe(CAMPAIGN_LENGTH);
    expect(new Set(days.map((d) => d.levelId)).size).toBe(CAMPAIGN_LENGTH);
    expect(days[0]?.key).toBe('01-01');
    expect(days[365]?.key).toBe('12-31');
  });

  it('maps seasons to worlds', () => {
    const world = (key: string) => days.find((d) => d.key === key)?.world;
    expect([world('01-15'), world('04-01'), world('07-01'), world('10-31'), world('12-24')]).toEqual([
      1, 2, 3, 4, 5,
    ]);
  });

  it('puts boss feasts on their dates, moving with Easter', () => {
    const byId = (y: number, id: string) => buildCampaign({ year: y }).find((d) => d.feast?.id === id)?.key;
    expect(byId(2026, 'easter')).toBe('04-05');
    expect(byId(2027, 'easter')).toBe('03-28');
    expect(byId(2026, 'christmas')).toBe('12-25');
    expect(byId(2026, 'all-saints')).toBe('11-01');
    const christmas = days.find((d) => d.key === '12-25');
    expect(christmas?.levelId).toBe('feast-christmas');
    expect(christmas?.feast?.bossId).toBe('boss-jesus-child');
    expect(days.filter((d) => d.feast)).toHaveLength(FEASTS.length);
  });

  it('transfers a fixed feast that collides with Easter', () => {
    // Easter falls on 25 March in 2035: the Annunciation moves to the 26th.
    const c2035 = buildCampaign({ year: 2035 });
    expect(c2035.find((d) => d.feast?.id === 'easter')?.key).toBe('03-25');
    expect(c2035.find((d) => d.feast?.id === 'annunciation')?.key).toBe('03-26');
    for (let y = 1900; y <= 2300; y++) {
      const c = buildCampaign({ year: y });
      expect(c.filter((d) => d.feast)).toHaveLength(FEASTS.length);
    }
  });

  it('uses hand-made tutorials and seeded generation elsewhere', () => {
    expect(days[0]?.source).toEqual({ kind: 'handmade', levelId: 'day-01-01' });
    const d = days[100];
    expect(d?.source.kind).toBe('generated');
    // Same seed every year.
    expect(buildCampaign({ year: 2031 })[100]?.source).toEqual(d?.source);
  });

  it('ramps difficulty over the year', () => {
    const diff = (i: number) => {
      const s = days[i]?.source;
      return s?.kind === 'generated' ? s.difficulty : NaN;
    };
    expect(diff(10)).toBeLessThan(diff(180));
    expect(diff(180)).toBeLessThan(diff(360));
  });

  it('unlocks in sequence and allows replaying earlier days', () => {
    expect(unlockedThrough(days, new Set())).toBe(0);
    const cleared = new Set(['01-01', '01-02', '01-03']);
    expect(unlockedThrough(days, cleared)).toBe(3);
    expect(isUnlocked(days[1]!, days, cleared)).toBe(true);
    expect(isUnlocked(days[3]!, days, cleared)).toBe(true);
    expect(isUnlocked(days[4]!, days, cleared)).toBe(false);
    expect(isCampaignComplete(days, cleared)).toBe(false);
    expect(isCampaignComplete(days, new Set(days.map((d) => d.key)))).toBe(true);
  });

  it('blesses the real day only', () => {
    const today = new Date(2026, 11, 25, 10);
    const slot = dayForDate(days, today);
    expect(slot?.key).toBe('12-25');
    expect(todayBlessing(slot!, today)?.scoreMultiplier).toBe(2);
    expect(todayBlessing(days[0]!, today)).toBeUndefined();
  });

  it('resolves hand-made and generated day levels deterministically', async () => {
    const reg = createContentRegistry();
    const tutorial = await resolveDayLevel(days[0]!, reg, HANDMADE_LEVELS);
    expect(tutorial.id).toBe('day-01-01');
    const a = await resolveDayLevel(days[45]!, reg, HANDMADE_LEVELS);
    const b = await resolveDayLevel(days[45]!, reg, HANDMADE_LEVELS);
    expect(a).toEqual(b);
    expect(a.id).toBe(days[45]?.levelId);
    expect(a.name).toBe(days[45]?.saint);
    expect(a.world).toBe(1);
  });
});

describe('scenery richness', () => {
  it('builds up towards each boss feast and starts bare after it', () => {
    expect(dayRichness(10, [5, 20])).toBeCloseTo(0.1 + 0.9 * (5 / 15));
    expect(dayRichness(20, [5, 20])).toBe(1);
    expect(dayRichness(6, [5, 20])).toBeLessThan(dayRichness(19, [5, 20]));

    const days = buildCampaign({ year: 2026 });
    const feast = days.find((d) => d.feast && d.index > 30)!;
    const before = days[feast.index - 1]!.source;
    const after = days[feast.index + 1]!.source;
    expect(feast.source).toMatchObject({ kind: 'generated', richness: 1 });
    expect(before.kind === 'generated' && after.kind === 'generated').toBe(true);
    if (before.kind === 'generated' && after.kind === 'generated') {
      expect(before.richness).toBeGreaterThan(0.8);
      expect(after.richness).toBeLessThan(0.3);
    }
  });
});
