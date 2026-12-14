import type { ContentRegistry } from '../data/registry';
import type { Level } from '../data/schemas';
import { createLogger } from '../util/logger';
import { Rng } from '../util/rng';
import { generateLevel, type GeneratorOptions } from './generator';
import { validateLevel, type ValidatorOptions } from './validator';

export * from './generator';
export * from './validator';

const log = createLogger('gen');

/**
 * Generate candidates (seed-derived sub-seeds) until one validates.
 * Deterministic: the same seed always returns the same level.
 */
export async function generateValidLevel(
  opts: GeneratorOptions,
  reg: ContentRegistry,
  validator: ValidatorOptions & { maxAttempts?: number } = {},
): Promise<Level> {
  const maxAttempts = validator.maxAttempts ?? 12;
  const seeds = new Rng(opts.seed);
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const subSeed = attempt === 0 ? opts.seed >>> 0 : seeds.nextUint32();
    const level = generateLevel({ ...opts, seed: subSeed, id: opts.id ?? `gen-${opts.seed >>> 0}` }, reg);
    const report = await validateLevel(level, reg, validator);
    if (report.ok) return level;
    log.debug(`seed ${opts.seed} attempt ${attempt} rejected: ${report.problems.join('; ')}`);
  }
  throw new Error(`No valid level for seed ${opts.seed} after ${maxAttempts} attempts`);
}
