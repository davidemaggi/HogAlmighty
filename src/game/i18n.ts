import {
  createTranslator,
  DEFAULT_LOCALE,
  type Locale,
  type MessageKey,
  type Params,
  type Translator,
} from '../core/i18n';
import type { SettingsStore } from '../core/persistence';

let settings: SettingsStore | null = null;
let current: Translator = createTranslator(DEFAULT_LOCALE);

function apply(locale: Locale): void {
  current = createTranslator(locale);
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
}

/** Called once at startup with the persisted settings. */
export function initI18n(store: SettingsStore): void {
  settings = store;
  apply(store.locale);
}

/** Switch language and remember it. Scenes must be restarted to redraw their text. */
export function setLocale(locale: Locale): void {
  settings?.setLocale(locale);
  apply(locale);
}

export function i18n(): Translator {
  return current;
}

export function t(key: MessageKey, params?: Params): string {
  return current.t(key, params);
}
