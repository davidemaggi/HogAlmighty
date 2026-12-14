export const LOCALES = ['it', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

/** Italian is the default until the player picks otherwise. */
export const DEFAULT_LOCALE: Locale = 'it';

/** BCP 47 tags for number formatting. */
export const LOCALE_TAG: Readonly<Record<Locale, string>> = { it: 'it-IT', en: 'en-GB' };

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}
