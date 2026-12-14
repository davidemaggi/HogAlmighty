import type { BodyHandle } from '../physics/types';
import type { BlockDef, EnemyType, Material, PigType } from '../data/schemas';
import type { BehaviorInstance } from './behaviors/types';

export type EntityKind = 'block' | 'enemy' | 'pig';

interface EntityBase {
  readonly id: number;
  readonly kind: EntityKind;
  body: BodyHandle | null;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  angularVelocity: number;
  hp: number;
  readonly maxHp: number;
  alive: boolean;
  /** Bounding radius in px, for area queries (explosions, validator). */
  readonly radius: number;
  behaviors: BehaviorInstance[];
}

export interface BlockEntity extends EntityBase {
  readonly kind: 'block';
  readonly def: BlockDef;
  readonly material: Material;
}

export interface EnemyEntity extends EntityBase {
  readonly kind: 'enemy';
  readonly type: EnemyType;
  readonly characterId: string;
}

export interface PigEntity extends EntityBase {
  readonly kind: 'pig';
  readonly type: PigType;
  readonly characterId: string;
  hasImpacted: boolean;
  abilityUsed: boolean;
}

export type Entity = BlockEntity | EnemyEntity | PigEntity;

export type BlockVisual = 'intact' | 'damaged' | 'broken';
export type CharacterVisual = 'idle' | 'damaged' | 'defeated';

/** Damage at or below half HP shows the "damaged" art. */
export const DAMAGED_FRACTION = 0.5;

export function blockVisual(e: BlockEntity): BlockVisual {
  if (!e.alive) return 'broken';
  return e.hp <= e.maxHp * DAMAGED_FRACTION ? 'damaged' : 'intact';
}

export function characterVisual(e: EnemyEntity | PigEntity): CharacterVisual {
  if (!e.alive) return 'defeated';
  return e.hp <= e.maxHp * DAMAGED_FRACTION ? 'damaged' : 'idle';
}
