import day0101 from './day-01-01.json';
import day0102 from './day-01-02.json';

/** Bundled hand-made levels, keyed by level id (raw JSON, parsed on load). */
export const HANDMADE_LEVELS: Readonly<Record<string, unknown>> = {
  'day-01-01': day0101,
  'day-01-02': day0102,
};
