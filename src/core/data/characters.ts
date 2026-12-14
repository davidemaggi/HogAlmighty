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
  // Second cast (nativity, apostles, clergy, saints). Until their art exists, enemies using them
  // borrow a stand-in sprite (see EnemyType.standIn).
  ox: { width: 84, height: 72, physics: { shape: 'capsule', width: 70, height: 66 } },
  donkey: { width: 70, height: 72, physics: { shape: 'capsule', width: 56, height: 66 } },
  'magi-melchior': { width: 48, height: 92, physics: { shape: 'capsule', width: 38, height: 86 } },
  'magi-caspar': { width: 48, height: 92, physics: { shape: 'capsule', width: 38, height: 86 } },
  'magi-balthazar': { width: 48, height: 92, physics: { shape: 'capsule', width: 38, height: 86 } },
  'saint-peter': { width: 50, height: 88, physics: { shape: 'capsule', width: 42, height: 84 } },
  'saint-paul': { width: 44, height: 86, physics: { shape: 'capsule', width: 36, height: 82 } },
  'saint-john': { width: 42, height: 82, physics: { shape: 'capsule', width: 34, height: 78 } },
  'saint-andrew': { width: 44, height: 84, physics: { shape: 'capsule', width: 36, height: 80 } },
  'saint-thomas': { width: 44, height: 84, physics: { shape: 'capsule', width: 36, height: 80 } },
  judas: { width: 40, height: 80, physics: { shape: 'capsule', width: 32, height: 76 } },
  'angel-harp': { width: 56, height: 80, physics: { shape: 'capsule', width: 36, height: 74 } },
  'angel-trumpet': { width: 56, height: 80, physics: { shape: 'capsule', width: 36, height: 74 } },
  pope: { width: 52, height: 100, physics: { shape: 'capsule', width: 42, height: 94 } },
  cardinal: { width: 48, height: 90, physics: { shape: 'capsule', width: 40, height: 86 } },
  bishop: { width: 46, height: 96, physics: { shape: 'capsule', width: 38, height: 90 } },
  priest: { width: 44, height: 84, physics: { shape: 'capsule', width: 36, height: 80 } },
  friar: { width: 46, height: 82, physics: { shape: 'capsule', width: 38, height: 78 } },
  monk: { width: 46, height: 82, physics: { shape: 'capsule', width: 38, height: 78 } },
  nun: { width: 42, height: 80, physics: { shape: 'capsule', width: 34, height: 76 } },
  'altar-boy': { width: 36, height: 64, physics: { shape: 'capsule', width: 30, height: 60 } },
  'saint-lucy': { width: 42, height: 82, physics: { shape: 'capsule', width: 34, height: 78 } },
  'saint-rita': { width: 42, height: 82, physics: { shape: 'capsule', width: 34, height: 78 } },
  'saint-sebastian': { width: 44, height: 86, physics: { shape: 'capsule', width: 36, height: 82 } },
};

export const CHARACTER_IDS = Object.keys(DEFAULT_CHARACTER_HINTS);

export const CHARACTER_STATES = ['idle', 'damaged', 'defeated'] as const;
export const EXTRA_CHARACTER_STATES: Readonly<Record<string, readonly string[]>> = {
  'boss-god': ['phase2-idle', 'phase3-idle'],
};
