import { createLogger } from '../util/logger';
import { MATERIALS } from './materials';
import { DEFAULT_BLOCKS } from './blocks';
import { DEFAULT_CHARACTER_HINTS } from './characters';
import { PIG_TYPES } from './pigs';
import { ENEMY_TYPES } from './enemies';
import {
  EnemyTypeSchema,
  MaterialSchema,
  PigTypeSchema,
  type BlockDef,
  type EnemyType,
  type Level,
  type Material,
  type PhysicsHint,
  type PigType,
} from './schemas';

const log = createLogger('registry');

/** Everything the simulation needs to know about content, independent of art. */
export interface ContentRegistry {
  materials: ReadonlyMap<string, Material>;
  blocks: ReadonlyMap<string, BlockDef>;
  pigs: ReadonlyMap<string, PigType>;
  enemies: ReadonlyMap<string, EnemyType>;
  /** Physics hints by character id (from characters.json when available, defaults otherwise). */
  characterHints: ReadonlyMap<string, PhysicsHint>;
}

export interface RegistryOverrides {
  /** Validated entries from blocks.json; override defaults by id. */
  blocks?: readonly BlockDef[];
  /** Physics hints from characters.json; override defaults by id. */
  characterHints?: Readonly<Record<string, PhysicsHint>>;
  /** Extra content (mods, tests). Validated here. */
  pigs?: readonly unknown[];
  enemies?: readonly unknown[];
  materials?: readonly unknown[];
  /**
   * Character ids that have art (the keys of characters.json). When given, enemies whose
   * character is missing but whose `standIn` is present use the stand-in instead.
   */
  availableArt?: readonly string[];
}

function byId<T extends { id: string }>(items: Iterable<T>): Map<string, T> {
  const m = new Map<string, T>();
  for (const it of items) m.set(it.id, it);
  return m;
}

export function createContentRegistry(overrides: RegistryOverrides = {}): ContentRegistry {
  const materials = byId([...MATERIALS, ...(overrides.materials ?? []).map((m) => MaterialSchema.parse(m))]);
  const pigs = byId([...PIG_TYPES, ...(overrides.pigs ?? [])].map((p) => PigTypeSchema.parse(p)));
  const art = overrides.availableArt ? new Set(overrides.availableArt) : null;
  const enemies = byId(
    [...ENEMY_TYPES, ...(overrides.enemies ?? [])].map((raw) => {
      const e = EnemyTypeSchema.parse(raw);
      if (art && e.standIn && !art.has(e.characterId) && art.has(e.standIn)) {
        log.debug(`enemy "${e.id}" has no art yet; drawn as "${e.standIn}"`);
        return { ...e, characterId: e.standIn };
      }
      return e;
    }),
  );

  const blocks = byId(DEFAULT_BLOCKS);
  for (const b of overrides.blocks ?? []) {
    if (!materials.has(b.material)) {
      log.warn(`blocks.json entry "${b.id}" uses unknown material "${b.material}"; ignored`);
      continue;
    }
    const prev = blocks.get(b.id);
    if (prev && (prev.shape !== b.shape || prev.widthPx !== b.widthPx || prev.heightPx !== b.heightPx)) {
      log.info(
        `blocks.json overrides geometry of "${b.id}" (${prev.widthPx}x${prev.heightPx} → ${b.widthPx}x${b.heightPx})`,
      );
    }
    blocks.set(b.id, b);
  }

  const characterHints = new Map<string, PhysicsHint>();
  for (const [cid, d] of Object.entries(DEFAULT_CHARACTER_HINTS)) characterHints.set(cid, d.physics);
  for (const [cid, h] of Object.entries(overrides.characterHints ?? {})) characterHints.set(cid, h);

  return { materials, blocks, pigs, enemies, characterHints };
}

/** Fallback hint for a character id nobody described. */
export const FALLBACK_HINT: PhysicsHint = { shape: 'circle', radius: 22 };

export function characterHint(reg: ContentRegistry, characterId: string): PhysicsHint {
  return reg.characterHints.get(characterId) ?? FALLBACK_HINT;
}

/** Referential checks a zod schema can't do: ids must exist in the registry. */
export function checkLevelReferences(level: Level, reg: ContentRegistry): string[] {
  const errors: string[] = [];
  level.pigs.forEach((p, i) => {
    if (!reg.pigs.has(p)) errors.push(`pigs.${i}: unknown pig type "${p}"`);
  });
  level.blocks.forEach((b, i) => {
    if (!reg.blocks.has(b.block)) errors.push(`blocks.${i}: unknown block "${b.block}"`);
  });
  level.enemies.forEach((e, i) => {
    if (!reg.enemies.has(e.type)) errors.push(`enemies.${i}: unknown enemy type "${e.type}"`);
  });
  return errors;
}
