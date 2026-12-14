import { createContentRegistry, type ContentRegistry } from './data/registry';
import { parseLevel } from './data/level';
import { createBox2DWorld } from './physics/box2d';
import { DEFAULT_SIM_CONFIG } from './sim/config';
import { Simulation, type SimulationOptions } from './sim/Simulation';

/** Headless helper: build a simulation with a fresh Box2D world. Used by tests, validator and tools. */
export async function createSimulation(
  /** Raw level data; validated here. */
  level: unknown,
  opts: SimulationOptions & { registry?: ContentRegistry } = {},
): Promise<Simulation> {
  const registry = opts.registry ?? createContentRegistry();
  const parsed = parseLevel(level, registry);
  const cfg = { ...DEFAULT_SIM_CONFIG, ...opts.config };
  const world = await createBox2DWorld({ pixelsPerMeter: cfg.pixelsPerMeter, gravity: cfg.gravity });
  return new Simulation(parsed, registry, world, opts);
}

/** Run until the sim leaves the 'flying' phase (or the step budget is exhausted). */
export function runTurn(sim: Simulation, maxSteps = 60 * 30): void {
  for (let i = 0; i < maxSteps && sim.phase === 'flying'; i++) sim.step();
}
