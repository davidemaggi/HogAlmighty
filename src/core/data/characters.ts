import type { PhysicsHint } from './schemas';

/** Physics/size defaults for every character id in the asset contract. */
export const DEFAULT_CHARACTER_HINTS: Readonly<
  Record<string, { width: number; height: number; physics: PhysicsHint }>
> = {
  'pig-male': { width: 48, height: 48, physics: { shape: 'circle', radius: 22 } },
  'pig-female': { width: 48, height: 48, physics: { shape: 'circle', radius: 22 } },
  hog: { width: 54, height: 54, physics: { shape: 'circle', radius: 25 } },
  boar: { width: 66, height: 66, physics: { shape: 'circle', radius: 30 } },
  'robed-man': { width: 44, height: 84, physics: { shape: 'capsule', width: 36, height: 80 } },
  'robed-woman': { width: 42, height: 80, physics: { shape: 'capsule', width: 34, height: 76 } },
  cherub: { width: 44, height: 44, physics: { shape: 'circle', radius: 20 } },
  'boss-angel': { width: 90, height: 120, physics: { shape: 'capsule', width: 60, height: 110 } },
  'boss-joseph': { width: 70, height: 130, physics: { shape: 'capsule', width: 50, height: 120 } },
  'boss-mary': { width: 70, height: 130, physics: { shape: 'capsule', width: 50, height: 120 } },
  'boss-jesus': { width: 70, height: 130, physics: { shape: 'capsule', width: 50, height: 120 } },
  'boss-god': { width: 160, height: 180, physics: { shape: 'circle', radius: 80 } },
};

export const CHARACTER_IDS = Object.keys(DEFAULT_CHARACTER_HINTS);

export const CHARACTER_STATES = ['idle', 'damaged', 'defeated'] as const;
export const EXTRA_CHARACTER_STATES: Readonly<Record<string, readonly string[]>> = {
  'boss-god': ['phase2-idle', 'phase3-idle'],
};
