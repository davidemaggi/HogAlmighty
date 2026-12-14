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
  ...secondCast(),
];

type EnemyInput = z.input<typeof EnemyTypeSchema>;

/**
 * Nativity, apostles, clergy and saints. Tougher ranks score more. Each one has a stand-in from
 * the first cast so the game looks right before its own art is delivered.
 */
function secondCast(): EnemyInput[] {
  const person = (
    id: string,
    name: string,
    standIn: string,
    hp: number,
    score: number,
    extra: Partial<EnemyInput> = {},
  ): EnemyInput => ({
    id,
    name,
    characterId: id,
    standIn,
    hp,
    impactThreshold: 0.4,
    density: 1,
    friction: 0.7,
    restitution: 0.05,
    score,
    ...extra,
  });
  const man = 'robed-man';
  const woman = 'robed-woman';
  return [
    person('ox', 'Ox', man, 8, 6000, { density: 1.6, impactThreshold: 0.6 }),
    person('donkey', 'Donkey', man, 6, 5000, { density: 1.3, impactThreshold: 0.5 }),
    person('magi-melchior', 'Melchior', man, 6, 6000),
    person('magi-caspar', 'Caspar', man, 6, 6000),
    person('magi-balthazar', 'Balthazar', man, 6, 6000),
    person('saint-peter', 'Saint Peter', man, 7, 7000, { density: 1.3 }),
    person('saint-paul', 'Saint Paul', man, 6, 6000),
    person('saint-john', 'Saint John', man, 5, 5500),
    person('saint-andrew', 'Saint Andrew', man, 5.5, 5500),
    person('saint-thomas', 'Saint Thomas', man, 5.5, 5500),
    person('judas', 'Judas', man, 4, 4000, { impactThreshold: 0.3 }),
    person('angel-harp', 'Harp Angel', 'cherub', 3.5, 3500, { density: 0.7, impactThreshold: 0.3 }),
    person('angel-trumpet', 'Trumpet Angel', 'cherub', 3.5, 3500, { density: 0.7, impactThreshold: 0.3 }),
    person('pope', 'Pope', man, 9, 9000, { density: 1.4, impactThreshold: 0.6 }),
    person('cardinal', 'Cardinal', man, 7, 7000, { density: 1.2, impactThreshold: 0.5 }),
    person('bishop', 'Bishop', man, 6, 6000, { density: 1.1 }),
    person('priest', 'Priest', man, 5, 5000),
    person('friar', 'Friar', man, 5, 5000),
    person('monk', 'Monk', man, 5.5, 5000, { density: 1.1 }),
    person('nun', 'Nun', woman, 4.5, 5000),
    person('altar-boy', 'Altar Boy', 'cherub', 2.5, 2500, { density: 0.8, impactThreshold: 0.3 }),
    person('saint-lucy', 'Saint Lucy', woman, 5, 5500),
    person('saint-rita', 'Saint Rita', woman, 5, 5500),
    person('saint-sebastian', 'Saint Sebastian', man, 5.5, 5500),
  ];
}
