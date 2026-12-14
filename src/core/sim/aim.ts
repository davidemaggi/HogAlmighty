import type { SimConfig } from './config';
import { predictTrajectory, pullForVelocity } from './trajectory';
import type { Vec2 } from '../util/vec';
import { distPointSegment } from '../util/vec';

export interface AimSolution {
  pull: Vec2;
  /** Closest approach of the ballistic path to the target, px. */
  miss: number;
  /** Index of the closest sample (≈ flight time in steps). */
  steps: number;
}

/**
 * Search launch angles/powers for the shot whose ballistic path passes closest to `target`.
 * Deterministic grid search; ignores obstacles (callers check those separately).
 */
export function aimAt(
  origin: Vec2,
  target: Vec2,
  cfg: SimConfig,
  opts: {
    angles?: number;
    powers?: readonly number[];
    maxSteps?: number;
    floorY?: number;
    /** Launch elevation range in degrees (negative = upwards, screen space). Default −80..30. */
    angleRange?: readonly [number, number];
  } = {},
): AimSolution {
  const angles = opts.angles ?? 90;
  const powers = opts.powers ?? [1, 0.9, 0.8, 0.7, 0.6, 0.5];
  const maxSteps = opts.maxSteps ?? 600;
  let best: AimSolution = { pull: { x: -cfg.maxPull, y: 0 }, miss: Infinity, steps: 0 };
  for (const power of powers) {
    for (let i = 0; i <= angles; i++) {
      const [lo, hi] = opts.angleRange ?? [-80, 30];
      const a = (lo + ((hi - lo) * i) / angles) * (Math.PI / 180);
      const speed = cfg.maxLaunchSpeed * power;
      const v = { x: Math.cos(a) * speed, y: Math.sin(a) * speed };
      const path = predictTrajectory(origin, v, cfg, {
        steps: maxSteps,
        stopWhen: (p) => p.y > (opts.floorY ?? Infinity) || p.x > target.x + 400,
      });
      let prev = origin;
      for (let s = 0; s < path.length; s++) {
        const p = path[s]!;
        const d = distPointSegment(target, prev, p);
        if (d < best.miss) best = { pull: pullForVelocity(v, cfg), miss: d, steps: s };
        prev = p;
      }
    }
  }
  return best;
}
