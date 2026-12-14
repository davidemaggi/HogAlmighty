import { SEASONS, type CampaignDay } from '../campaign/calendar';
import { saintOf } from '../campaign/saints';
import { LOCALE_TAG, type Locale } from './locale';
import { MESSAGES, MONTH_NAMES, WEEKDAY_SHORT, type MessageKey } from './messages';
import { SAINTS_IT } from './saints.it';

export type Params = Readonly<Record<string, string | number>>;

export interface Translator {
  readonly locale: Locale;
  /** Message by key with `{param}` substitution. Falls back to English, then to the key. */
  t(key: MessageKey, params?: Params): string;
  /** Locale-aware thousands separators. */
  number(n: number): string;
  monthName(month: number): string;
  /** "6 gennaio" / "January 6". */
  date(month: number, day: number): string;
  /** Monday-first short weekday names. */
  weekdays(): readonly string[];
  saint(month: number, day: number): string;
  seasonName(world: number): string;
  feastName(feastId: string): string;
  /** Feast name without its boss epithet ("Natale"). */
  feastShortName(feastId: string): string;
  /** Feast name for feast days, otherwise the saint. */
  dayTitle(day: CampaignDay): string;
  /** Banner for playing a day on its real date. */
  blessingBanner(day: CampaignDay): string;
}

function fill(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

function lookup(locale: Locale, key: string): string | undefined {
  return (MESSAGES[locale] as Readonly<Record<string, string>>)[key];
}

export function createTranslator(locale: Locale): Translator {
  const numberFormat = new Intl.NumberFormat(LOCALE_TAG[locale]);
  const tr: Translator = {
    locale,
    t: (key, params) => fill(lookup(locale, key) ?? lookup('en', key) ?? key, params),
    number: (n) => numberFormat.format(n),
    monthName: (month) => MONTH_NAMES[locale][month - 1] ?? String(month),
    date: (month, day) =>
      locale === 'it' ? `${day} ${tr.monthName(month)}` : `${tr.monthName(month)} ${day}`,
    weekdays: () => WEEKDAY_SHORT[locale],
    saint: (month, day) =>
      (locale === 'it' ? SAINTS_IT[month - 1]?.[day - 1] : undefined) ?? saintOf(month, day),
    seasonName: (world) => {
      const season = SEASONS.find((s) => s.world === world);
      if (!season) return '';
      return lookup(locale, `season.${season.id}`) ?? season.name;
    },
    feastName: (feastId) => lookup(locale, `feast.${feastId}`) ?? lookup('en', `feast.${feastId}`) ?? feastId,
    feastShortName: (feastId) => tr.feastName(feastId).split(' — ')[0] ?? feastId,
    dayTitle: (day) => (day.feast ? tr.feastName(day.feast.id) : tr.saint(day.month, day.day)),
    blessingBanner: (day) =>
      day.feast
        ? tr.t('blessing.feast', { name: tr.feastShortName(day.feast.id) })
        : tr.t('blessing.saint', { name: tr.saint(day.month, day.day) }),
  };
  return tr;
}
