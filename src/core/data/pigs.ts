import type { PigTypeSchema } from './schemas';
import type { z } from 'zod';

export const PIG_TYPES: readonly z.input<typeof PigTypeSchema>[] = [
  {
    id: 'pig',
    name: 'Pig',
    characterIds: ['pig-male', 'pig-female'],
    density: 3,
    friction: 0.6,
    restitution: 0.25,
    description: 'Basic projectile. Faith not included.',
  },
  {
    id: 'hog',
    name: 'Hog',
    characterIds: ['hog'],
    density: 3,
    friction: 0.5,
    restitution: 0.2,
    behaviors: [{ id: 'dash', params: { speedMultiplier: 1.9, minSpeed: 1400 } }],
    description: 'Tap in flight to dash forward.',
  },
  {
    id: 'boar',
    name: 'Boar',
    characterIds: ['boar'],
    density: 5,
    friction: 0.7,
    restitution: 0.1,
    impactMultiplier: 1.4,
    behaviors: [{ id: 'explode', params: { radius: 180, impulse: 9, damage: 120, fuseAfterImpact: 1.2 } }],
    description: 'Heavy. Tap to detonate, or it goes off shortly after impact.',
  },
];
