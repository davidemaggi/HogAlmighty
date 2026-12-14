import { z } from 'zod';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '../i18n/locale';
import { createLogger } from '../util/logger';
import type { StorageBackend } from './storage';

const log = createLogger('settings');

export const SETTINGS_KEY = 'hog-almighty:settings';

export const SettingsSchema = z.object({
  version: z.literal(1),
  locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
  /** Sound effects and music on/off. Missing in older saves → on. */
  audio: z.boolean().default(true),
});
export type Settings = z.infer<typeof SettingsSchema>;

export function defaultSettings(): Settings {
  return { version: 1, locale: DEFAULT_LOCALE, audio: true };
}

/** Player preferences (language, audio). Bad or missing data falls back to defaults. */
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
    this.save();
  }

  get audio(): boolean {
    return this.data.audio;
  }

  setAudio(on: boolean): void {
    this.data = { ...this.data, audio: on };
    this.save();
  }

  private save(): void {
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
