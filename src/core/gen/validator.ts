import type { ContentRegistry } from '../data/registry';
import { characterHint } from '../data/registry';
import type { Level, Terrain } from '../data/schemas';
import { createSimulation } from '../headless';
import { DEFAULT_SIM_CONFIG, type SimConfig } from '../sim/config';
import { hintRadius } from '../sim/Simulation';
import { predictTrajectory } from '../sim/trajectory';
import { distPointSegment, type Vec2 } from '../util/vec';
import { maxPigRadius } from './generator';

export interface ValidatorOptions {
  /** Seconds simulated with no input for the stability check. */
  seconds?: number;
  /** Max allowed drift of any body, px. */
  maxDisplacement?: number;
  /** Max allowed rotation of any body, radians. */
  maxRotation?: number;
  config?: Partial<SimConfig>;
}

export interface StabilityReport {
  ok: boolean;
  maxDisplacement: number;
  maxRotation: number;
  lost: number;
}

export interface ReachabilityReport {
  ok: boolean;
  enemies: Array<{ index: number; reachable: boolean; miss: number }>;
}

export interface ValidationReport {
  ok: boolean;
  problems: string[];
  stability: StabilityReport;
  reachability: ReachabilityReport;
}

/** Simulate with no input; reject levels whose structures move or break on their own. */
export async function checkStability(
  level: Level,
  reg: ContentRegistry,
  opts: ValidatorOptions = {},
): Promise<StabilityReport> {
  const seconds = opts.seconds ?? 5;
  const maxD = opts.maxDisplacement ?? 6;
  const maxR = opts.maxRotation ?? 0.06;
  const sim = await createSimulation(level, { registry: reg, config: opts.config });
  try {
    const initial = new Map([...sim.entities()].map((e) => [e.id, { x: e.x, y: e.y, angle: e.angle }]));
    sim.advance(Math.round(seconds / sim.config.dt));
    let maxDisplacement = 0;
    let maxRotation = 0;
    let lost = 0;
    for (const [id, start] of initial) {
      const e = sim.getEntity(id);
      if (!e || !e.alive) {
        lost++;
        continue;
      }
      maxDisplacement = Math.max(maxDisplacement, Math.hypot(e.x - start.x, e.y - start.y));
      maxRotation = Math.max(maxRotation, Math.abs(e.angle - start.angle));
    }
    return {
      ok: lost === 0 && maxDisplacement <= maxD && maxRotation <= maxR,
      maxDisplacement,
      maxRotation,
      lost,
    };
  } finally {
    sim.destroy();
  }
}

/** Liang–Barsky test of segment ab against a (possibly rotated) rectangle. */
function segmentHitsRect(a: Vec2, b: Vec2, r: Terrain): boolean {
  const c = Math.cos(-r.angle);
  const s = Math.sin(-r.angle);
  const toLocal = (p: Vec2) => ({
    x: (p.x - r.x) * c - (p.y - r.y) * s,
    y: (p.x - r.x) * s + (p.y - r.y) * c,
  });
  const p0 = toLocal(a);
  const p1 = toLocal(b);
  const hw = r.width / 2;
  const hh = r.height / 2;
  let t0 = 0;
  let t1 = 1;
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };
  return (
    clip(-dx, p0.x + hw) && clip(dx, hw - p0.x) && clip(-dy, p0.y + hh) && clip(dy, hh - p0.y) && t0 <= t1
  );
}

/**
 * An enemy is reachable if some sampled launch passes within (enemy radius + pig radius)
 * of it before touching the ground or static terrain. Destructible blocks don't block:
 * they can be smashed through.
 */
export function checkReachability(
  level: Level,
  reg: ContentRegistry,
  cfg: SimConfig = DEFAULT_SIM_CONFIG,
  samples: { angles?: number; powers?: readonly number[] } = {},
): ReachabilityReport {
  const angles = samples.angles ?? 120;
  const powers = samples.powers ?? [1, 0.85, 0.7, 0.55];
  const pigR = maxPigRadius(reg);
  const paths: Vec2[][] = [];
  for (const power of powers) {
    for (let i = 0; i <= angles; i++) {
      const a = (-85 + (115 * i) / angles) * (Math.PI / 180);
      const v = { x: Math.cos(a) * cfg.maxLaunchSpeed * power, y: Math.sin(a) * cfg.maxLaunchSpeed * power };
      const raw = predictTrajectory(level.slingshot, v, cfg, {
        steps: 60 * 8,
        stopWhen: (p) => p.y > level.groundY || p.x > level.bounds.width || p.x < 0,
      });
      // truncate at the first terrain hit
      const path: Vec2[] = [level.slingshot];
      for (const p of raw) {
        const prev = path[path.length - 1]!;
        if (level.terrain.some((t) => segmentHitsRect(prev, p, t))) break;
        path.push(p);
        if (p.y > level.groundY) break;
      }
      paths.push(path);
    }
  }
  const enemies = level.enemies.map((en, index) => {
    const type = reg.enemies.get(en.type);
    const r = type ? hintRadius(characterHint(reg, type.characterId)) : 20;
    const reach = r + pigR;
    let miss = Infinity;
    for (const path of paths) {
      for (let k = 1; k < path.length; k++) {
        miss = Math.min(miss, distPointSegment(en, path[k - 1]!, path[k]!));
        if (miss <= reach) break;
      }
      if (miss <= reach) break;
    }
    return { index, reachable: miss <= reach, miss };
  });
  return { ok: enemies.every((e) => e.reachable), enemies };
}

export async function validateLevel(
  level: Level,
  reg: ContentRegistry,
  opts: ValidatorOptions = {},
): Promise<ValidationReport> {
  const cfg = { ...DEFAULT_SIM_CONFIG, ...opts.config };
  const reachability = checkReachability(level, reg, cfg);
  const stability = await checkStability(level, reg, opts);
  const problems: string[] = [];
  if (!stability.ok) {
    problems.push(
      `unstable: drift ${stability.maxDisplacement.toFixed(1)}px, rotation ${stability.maxRotation.toFixed(3)}rad, ${stability.lost} lost`,
    );
  }
  for (const e of reachability.enemies) {
    if (!e.reachable) problems.push(`enemy ${e.index} unreachable (closest approach ${e.miss.toFixed(0)}px)`);
  }
  return { ok: problems.length === 0, problems, stability, reachability };
}
