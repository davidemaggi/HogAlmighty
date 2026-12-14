import type { Rng } from '../../util/rng';
import type { Logger } from '../../util/logger';
import type { Entity } from '../entities';
import type { SimConfig } from '../config';

export interface ImpactInfo {
  other: Entity | null;
  /** N·s */
  impulse: number;
  x: number;
  y: number;
}

/** The subset of the simulation behaviors may touch. Keeps hooks decoupled from internals. */
export interface SimulationApi {
  readonly config: Readonly<SimConfig>;
  readonly rng: Rng;
  readonly log: Logger;
  /** Seconds since level start. */
  readonly time: number;
  readonly turn: number;
  setVelocity(e: Entity, vx: number, vy: number): void;
  applyImpulse(e: Entity, ix: number, iy: number): void;
  /** Radial physics impulse + damage with linear falloff. */
  explode(source: Entity | null, x: number, y: number, radius: number, impulse: number, damage: number): void;
  damage(target: Entity, amount: number, source: Entity | null): void;
  /** Remove an entity without awarding score (e.g. a pig that exploded). */
  remove(e: Entity): void;
  entitiesWithin(x: number, y: number, radius: number): Entity[];
  /** Fire a named event for views (particles, sounds, banners). */
  fx(name: string, data: Record<string, unknown>): void;
}

export interface BehaviorContext<P = Record<string, unknown>> {
  sim: SimulationApi;
  self: Entity;
  params: P;
}

/**
 * Lifecycle hooks. All optional. `onTap` returns true if it consumed the tap.
 * `isBusy` keeps the current turn from ending (e.g. a lit fuse).
 */
export interface Behavior<P = Record<string, unknown>> {
  onLaunch?(ctx: BehaviorContext<P>): void;
  onTap?(ctx: BehaviorContext<P>): boolean;
  onImpact?(ctx: BehaviorContext<P>, info: ImpactInfo): void;
  onDamage?(ctx: BehaviorContext<P>, amount: number, source: Entity | null): void;
  onDefeat?(ctx: BehaviorContext<P>): void;
  onTurnStart?(ctx: BehaviorContext<P>): void;
  onTurnEnd?(ctx: BehaviorContext<P>): void;
  onUpdate?(ctx: BehaviorContext<P>, dt: number): void;
  isBusy?(ctx: BehaviorContext<P>): boolean;
}

export interface BehaviorInstance {
  readonly id: string;
  readonly behavior: Behavior<unknown>;
  readonly params: unknown;
}

/**
 * A behavior definition: validates params once, then hooks receive typed params.
 * `create()` runs once per entity, so closures can hold per-instance state.
 */
export interface BehaviorDefinition<P> {
  id: string;
  parseParams(raw: Record<string, unknown>): P;
  create(): Behavior<P>;
}
