import { z } from 'zod';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '../i18n/locale';
import { createLogger } from '../util/logger';
import type { StorageBackend } from './storage';

const log = createLogger('settings');

export const SETTINGS_KEY = 'hog-almighty:settings';

export const SettingsSchema = z.object({
  version: z.literal(1),
  locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
});
export type Settings = z.infer<typeof SettingsSchema>;

export function defaultSettings(): Settings {
  return { version: 1, locale: DEFAULT_LOCALE };
}

/** Player preferences (language for now). Bad or missing data falls back to defaults. */
export class SettingsStore {
  private data: Settings;

  constructor(private readonly storage: StorageBackend) {
    this.data = this.load();
  }

  get locale(): Locale {
    return this.data.locale;
  }

  setLocale(locale: Locale): void {
    this.data = { ...this.data, locale };
    this.storage.set(SETTINGS_KEY, JSON.stringify(this.data));
  }

  private load(): Settings {
    const raw = this.storage.get(SETTINGS_KEY);
    if (raw === null) return defaultSettings();
    try {
      const parsed = SettingsSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
      log.warn('invalid settings; using defaults');
    } catch {
      log.warn('unreadable settings; using defaults');
    }
    return defaultSettings();
  }
}
