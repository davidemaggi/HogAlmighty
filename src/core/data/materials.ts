import type { Material } from './schemas';

/**
 * Damage per contact = max(0, impulse × attacker multiplier − impactThreshold) × fragility.
 * Tuned on measured impulses (N·s): a pig hit is ~1.5 typical, ~4 solid, 8–20 at full speed;
 * a falling block ~1–5. So a solid hit breaks wood, almost anything breaks glass, stone takes
 * four or five good hits and metal shrugs off most of them.
 */
export const MATERIALS: readonly Material[] = [
  {
    id: 'wood',
    name: 'Wood',
    density: 1.0,
    friction: 0.7,
    restitution: 0.05,
    hp: 6,
    impactThreshold: 1.0,
    fragility: 1,
    score: 500,
    color: 0xb07a43,
  },
  {
    id: 'stone',
    name: 'Stone',
    density: 2.4,
    friction: 0.8,
    restitution: 0.02,
    hp: 25,
    impactThreshold: 2.5,
    fragility: 1,
    score: 1000,
    color: 0x8d8f98,
  },
  {
    id: 'glass',
    name: 'Glass',
    density: 0.9,
    friction: 0.4,
    restitution: 0.05,
    hp: 3,
    impactThreshold: 0.5,
    fragility: 1.5,
    score: 300,
    color: 0x9fd8f0,
  },
  {
    id: 'metal',
    name: 'Metal',
    density: 3.2,
    friction: 0.5,
    restitution: 0.05,
    hp: 80,
    impactThreshold: 5,
    fragility: 0.8,
    score: 1500,
    color: 0x5d6a78,
  },
];
