import type { Material } from './schemas';

/**
 * Blocks break after a number of blows. A blow is any impact above `impactThreshold`; a hard one
 * counts as several (one more per `heavyImpulse` above the threshold), so a boar at full speed
 * can split stone in one go while settling and light bumps never count.
 */

export const MATERIALS: readonly Material[] = [
  {
    id: 'wood',
    name: 'Wood',
    density: 1.0,
    friction: 0.7,
    restitution: 0.05,
    hits: 1,
    impactThreshold: 3.0,
    heavyImpulse: 6,
    score: 500,
    color: 0xb07a43,
  },
  {
    id: 'stone',
    name: 'Stone',
    density: 2.4,
    friction: 0.8,
    restitution: 0.02,
    hits: 5,
    impactThreshold: 3.5,
    heavyImpulse: 4,
    score: 1000,
    color: 0x8d8f98,
  },
  {
    id: 'glass',
    name: 'Glass',
    density: 0.9,
    friction: 0.4,
    restitution: 0.05,
    hits: 2,
    impactThreshold: 1.2,
    heavyImpulse: 2.5,
    score: 300,
    color: 0x9fd8f0,
  },
  {
    id: 'metal',
    name: 'Metal',
    density: 3.2,
    friction: 0.5,
    restitution: 0.05,
    hits: 8,
    impactThreshold: 5,
    heavyImpulse: 5,
    score: 1500,
    color: 0x5d6a78,
  },
];
