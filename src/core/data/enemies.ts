import type { EnemyTypeSchema } from './schemas';
import type { z } from 'zod';

export const ENEMY_TYPES: readonly z.input<typeof EnemyTypeSchema>[] = [
  {
    id: 'robed-man',
    name: 'Robed Man',
    characterId: 'robed-man',
    hp: 5,
    impactThreshold: 0.4,
    density: 1,
    friction: 0.7,
    restitution: 0.05,
    score: 5000,
  },
  {
    id: 'robed-woman',
    name: 'Robed Woman',
    characterId: 'robed-woman',
    hp: 4.5,
    impactThreshold: 0.4,
    density: 1,
    friction: 0.7,
    restitution: 0.05,
    score: 5000,
  },
  // Flying cherubs are out of scope for now: gravityScale stays 1 until a "float" behavior exists.
  {
    id: 'cherub',
    name: 'Cherub',
    characterId: 'cherub',
    hp: 3,
    impactThreshold: 0.3,
    density: 0.6,
    friction: 0.5,
    restitution: 0.2,
    score: 3000,
  },
];
