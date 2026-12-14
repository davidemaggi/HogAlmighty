import type { BehaviorRef } from '../../data/schemas';
import type { BehaviorDefinition, BehaviorInstance } from './types';
import { dashBehavior } from './dash';
import { explodeBehavior } from './explode';

/**
 * Behavior registry. New pig/enemy/boss abilities are added by registering a definition
 * here (or passing a custom registry to the Simulation) and referencing its id from data.
 */
export class BehaviorRegistry {
  private readonly defs = new Map<string, BehaviorDefinition<unknown>>();

  register<P>(def: BehaviorDefinition<P>): this {
    if (this.defs.has(def.id)) throw new Error(`Behavior "${def.id}" already registered`);
    this.defs.set(def.id, def as BehaviorDefinition<unknown>);
    return this;
  }

  has(id: string): boolean {
    return this.defs.has(id);
  }

  instantiate(ref: BehaviorRef): BehaviorInstance {
    const def = this.defs.get(ref.id);
    if (!def) throw new Error(`Unknown behavior "${ref.id}"`);
    return { id: ref.id, behavior: def.create(), params: def.parseParams(ref.params) };
  }
}

export function createDefaultBehaviorRegistry(): BehaviorRegistry {
  return new BehaviorRegistry().register(dashBehavior).register(explodeBehavior);
}
