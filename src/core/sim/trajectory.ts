import type { SimConfig } from './config';
import { clamp, len, type Vec2 } from '../util/vec';

/** Clamp a drag vector (drag point − anchor) to the allowed pull radius. */
export function clampPull(pull: Vec2, cfg: Pick<SimConfig, 'maxPull'>): Vec2 {
  const l = len(pull);
  if (l <= cfg.maxPull || l === 0) return { x: pull.x, y: pull.y };
  const k = cfg.maxPull / l;
  return { x: pull.x * k, y: pull.y * k };
}

/** Launch velocity (px/s) for a pull vector: opposite direction, linear in pull length. */
export function launchVelocity(pull: Vec2, cfg: Pick<SimConfig, 'maxPull' | 'maxLaunchSpeed'>): Vec2 {
  const p = clampPull(pull, cfg);
  const k = cfg.maxLaunchSpeed / cfg.maxPull;
  return { x: -p.x * k, y: -p.y * k };
}

/** Inverse of launchVelocity (used by the validator to sample shots). */
export function pullForVelocity(v: Vec2, cfg: Pick<SimConfig, 'maxPull' | 'maxLaunchSpeed'>): Vec2 {
  const k = cfg.maxPull / cfg.maxLaunchSpeed;
  return { x: -v.x * k, y: -v.y * k };
}

/**
 * Ballistic path with the same semi-implicit Euler sub-stepping Box2D uses,
 * so the preview matches the real flight until the first contact.
 * Returns one point per `sampleEvery` steps.
 */
export function predictTrajectory(
  origin: Vec2,
  velocity: Vec2,
  cfg: Pick<SimConfig, 'dt' | 'subSteps' | 'gravity'>,
  opts: { steps: number; sampleEvery?: number; stopWhen?: (p: Vec2) => boolean },
): Vec2[] {
  const h = cfg.dt / cfg.subSteps;
  const every = Math.max(1, opts.sampleEvery ?? 1);
  let { x, y } = origin;
  let vx = velocity.x;
  let vy = velocity.y;
  const out: Vec2[] = [];
  for (let s = 1; s <= opts.steps; s++) {
    for (let i = 0; i < cfg.subSteps; i++) {
      vx += cfg.gravity.x * h;
      vy += cfg.gravity.y * h;
      x += vx * h;
      y += vy * h;
    }
    if (s % every === 0) {
      const p = { x, y };
      out.push(p);
      if (opts.stopWhen?.(p)) break;
    }
  }
  return out;
}

export function pullStrength(pull: Vec2, cfg: Pick<SimConfig, 'maxPull'>): number {
  return clamp(len(pull) / cfg.maxPull, 0, 1);
}
