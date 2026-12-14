import { describe, expect, it } from 'vitest';
import { buildCampaign, DAYS_IN_MONTH, FEASTS, SAINTS, SEASONS } from '../campaign';
import { MemoryStorage, SETTINGS_KEY, SettingsStore } from '../persistence';
import { setLogLevel } from '../util/logger';
import { createTranslator, DEFAULT_LOCALE, isLocale, LOCALES, MESSAGES, MONTH_NAMES, WEEKDAY_SHORT } from '.';
import { SAINTS_IT } from './saints.it';

describe('i18n', () => {
  it('defaults to Italian', () => {
    expect(DEFAULT_LOCALE).toBe('it');
    expect(isLocale('en')).toBe(true);
    expect(isLocale('fr')).toBe(false);
  });

  it('has an Italian saint for every day, aligned with the English list', () => {
    expect(SAINTS_IT.map((m) => m.length)).toEqual([...DAYS_IN_MONTH]);
    expect(SAINTS_IT.map((m) => m.length)).toEqual(SAINTS.map((m) => m.length));
    for (const month of SAINTS_IT) for (const name of month) expect(name.trim()).not.toBe('');
  });

  it('translates every feast and season in every locale', () => {
    for (const locale of LOCALES) {
      const tr = createTranslator(locale);
      for (const feast of FEASTS) expect(MESSAGES[locale][`feast.${feast.id}` as never]).toBeTruthy();
      for (const season of SEASONS) expect(tr.seasonName(season.world)).not.toBe('');
      expect(MONTH_NAMES[locale]).toHaveLength(12);
      expect(WEEKDAY_SHORT[locale]).toHaveLength(7);
    }
  });

  it('fills placeholders and formats dates and numbers per locale', () => {
    const it_ = createTranslator('it');
    const en = createTranslator('en');
    expect(it_.t('hud.pigsLeft', { count: 3 })).toBe('Maiali rimasti: 3');
    expect(en.t('hud.pigsLeft', { count: 3 })).toBe('Pigs left: 3');
    expect(it_.date(12, 25)).toBe('25 dicembre');
    expect(en.date(12, 25)).toBe('December 25');
    expect(it_.number(40000)).toBe('40.000');
    expect(en.number(40000)).toBe('40,000');
  });

  it('localises day titles and blessings', () => {
    const days = buildCampaign({ year: 2026 });
    const jan17 = days.find((d) => d.key === '01-17')!;
    const christmas = days.find((d) => d.key === '12-25')!;
    const it_ = createTranslator('it');
    const en = createTranslator('en');
    expect(it_.dayTitle(jan17)).toBe("Sant'Antonio abate");
    expect(en.dayTitle(jan17)).toBe('St. Antony, Abbot');
    expect(it_.dayTitle(christmas)).toBe('Natale — Gesù Bambino');
    expect(it_.blessingBanner(christmas)).toBe('Oggi è Natale! I cieli ti guardano.');
    expect(en.blessingBanner(jan17)).toContain('St. Antony, Abbot');
  });
});

describe('SettingsStore', () => {
  it('starts with the default locale and persists changes', () => {
    const storage = new MemoryStorage();
    expect(new SettingsStore(storage).locale).toBe('it');
    new SettingsStore(storage).setLocale('en');
    expect(new SettingsStore(storage).locale).toBe('en');
  });

  it('keeps the audio preference and reads older saves without it as on', () => {
    const storage = new MemoryStorage();
    storage.set(SETTINGS_KEY, '{"version":1,"locale":"en"}');
    expect(new SettingsStore(storage).audio).toBe(true);
    new SettingsStore(storage).setAudio(false);
    const reloaded = new SettingsStore(storage);
    expect(reloaded.audio).toBe(false);
    expect(reloaded.locale).toBe('en');
  });

  it('falls back to defaults on bad data', () => {
    setLogLevel('silent');
    const storage = new MemoryStorage();
    storage.set(SETTINGS_KEY, '{"version":1,"locale":"klingon"}');
    expect(new SettingsStore(storage).locale).toBe('it');
    storage.set(SETTINGS_KEY, 'not json');
    expect(new SettingsStore(storage).locale).toBe('it');
  });
});
