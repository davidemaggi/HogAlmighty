export type Stars = 0 | 1 | 2 | 3;

/** 0 on defeat; on victory 1 star, 2 at 60% of par, 3 at par or better. */
export function computeStars(score: number, parScore: number, won: boolean): Stars {
  if (!won) return 0;
  if (parScore <= 0 || score >= parScore) return 3;
  if (score >= parScore * 0.6) return 2;
  return 1;
}

/**
 * Impact impulse (N·s) for two bodies closing at `approachSpeed` m/s:
 * speed × reduced mass. Static bodies have infinite mass (mass 0 here).
 */
export function impactImpulse(approachSpeed: number, massA: number, massB: number): number {
  const a = massA > 0 ? massA : Infinity;
  const b = massB > 0 ? massB : Infinity;
  if (a === Infinity && b === Infinity) return 0;
  const reduced = a === Infinity ? b : b === Infinity ? a : (a * b) / (a + b);
  return approachSpeed * reduced;
}

/**
 * Blows a block takes from one impact: 0 below the threshold, then 1 plus one per `heavyImpulse`
 * above it.
 */
export function blowsFromImpulse(
  impulse: number,
  threshold: number,
  heavyImpulse: number,
  attackerMultiplier = 1,
): number {
  const i = impulse * attackerMultiplier;
  if (i < threshold) return 0;
  return 1 + Math.floor((i - threshold) / heavyImpulse);
}

/** Damage taken by an enemy from an impulse, after its threshold and fragility. */
export function impactDamage(
  impulse: number,
  threshold: number,
  fragility: number,
  attackerMultiplier = 1,
): number {
  return Math.max(0, impulse * attackerMultiplier - threshold) * fragility;
}
