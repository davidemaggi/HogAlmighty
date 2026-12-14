/** Western (Gregorian) Easter Sunday — Anonymous Gregorian algorithm (Meeus/Jones/Butcher). */
export function easterSunday(year: number): { month: number; day: number } {
  if (!Number.isInteger(year) || year < 1583) throw new RangeError(`easterSunday: unsupported year ${year}`);
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

/** Add days to a month/day in a given year (UTC, no DST surprises). */
export function addDays(
  year: number,
  md: { month: number; day: number },
  days: number,
): { month: number; day: number } {
  const d = new Date(Date.UTC(year, md.month - 1, md.day + days));
  return { month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}
