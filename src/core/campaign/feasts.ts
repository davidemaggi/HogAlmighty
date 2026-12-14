import { addDays, easterSunday } from './easter';

export type FeastDate =
  | { kind: 'fixed'; month: number; day: number }
  /** Days relative to Easter Sunday (0 = Easter, 49 = Pentecost). */
  | { kind: 'easter'; offset: number };

export interface FeastDef {
  id: string;
  name: string;
  date: FeastDate;
  /** Character id of the boss fought on this feast (see docs/ASSET_CONTRACT.md). */
  bossId: string;
  /** Boss defined in the original 5-boss design (others are calendar additions). */
  core: boolean;
}

/** Boss feasts, in calendar order. Bosses themselves are not implemented yet. */
export const FEASTS: readonly FeastDef[] = [
  {
    id: 'epiphany',
    name: 'Epiphany — The Three Kings',
    date: { kind: 'fixed', month: 1, day: 6 },
    bossId: 'boss-magi',
    core: false,
  },
  {
    id: 'st-joseph',
    name: 'St. Joseph — The Carpenter',
    date: { kind: 'fixed', month: 3, day: 19 },
    bossId: 'boss-joseph',
    core: true,
  },
  {
    id: 'annunciation',
    name: 'Annunciation — The Angel',
    date: { kind: 'fixed', month: 3, day: 25 },
    bossId: 'boss-angel',
    core: true,
  },
  {
    id: 'easter',
    name: 'Easter — The Risen One',
    date: { kind: 'easter', offset: 0 },
    bossId: 'boss-jesus',
    core: true,
  },
  {
    id: 'pentecost',
    name: 'Pentecost — The Holy Spirit',
    date: { kind: 'easter', offset: 49 },
    bossId: 'boss-holy-spirit',
    core: false,
  },
  {
    id: 'assumption',
    name: 'Assumption — Mary',
    date: { kind: 'fixed', month: 8, day: 15 },
    bossId: 'boss-mary',
    core: true,
  },
  {
    id: 'all-saints',
    name: 'All Saints — The Gauntlet',
    date: { kind: 'fixed', month: 11, day: 1 },
    bossId: 'boss-all-saints',
    core: false,
  },
  {
    id: 'christmas',
    name: 'Christmas — Baby Jesus',
    date: { kind: 'fixed', month: 12, day: 25 },
    bossId: 'boss-jesus-child',
    core: false,
  },
  {
    id: 'judgment-night',
    name: 'St. Sylvester — Judgment Night',
    date: { kind: 'fixed', month: 12, day: 31 },
    bossId: 'boss-god',
    core: true,
  },
];

export function feastDate(feast: FeastDef, year: number): { month: number; day: number } {
  if (feast.date.kind === 'fixed') return { month: feast.date.month, day: feast.date.day };
  return addDays(year, easterSunday(year), feast.date.offset);
}
