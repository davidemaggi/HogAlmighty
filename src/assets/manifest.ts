import { z } from 'zod';
import { CHARACTER_STATES, DEFAULT_CHARACTER_HINTS, EXTRA_CHARACTER_STATES } from '../core/data/characters';
import { MATERIALS } from '../core/data/materials';
import type { RegistryOverrides } from '../core/data/registry';
import {
  BlockDefSchema,
  CharacterEntrySchema,
  type BlockDef,
  type CharacterEntry,
  type PhysicsHint,
} from '../core/data/schemas';
import { createLogger } from '../core/util/logger';
import {
  ASSET_ROOT,
  bgKey,
  bgVariantKey,
  BG_VARIANTS,
  blockKey,
  charKey,
  RESULTS_LOSE,
  RESULTS_WIN,
  SLINGSHOT_BACK,
  SLINGSHOT_FRONT,
  WORLD_COUNT,
} from './keys';

const log = createLogger('assets');

export interface LoadItem {
  key: string;
  url: string;
}

/** Everything the renderer needs to know about one character, in game pixels. */
export interface CharacterArt {
  id: string;
  /** Display size in the game world (uniformly scaled texture). */
  width: number;
  height: number;
  anchor: { x: number; y: number };
  /** Physics hint in game pixels. */
  hint: PhysicsHint;
  /** States that have a real file (others fall back, see `textureChain`). */
  states: readonly string[];
}

export interface AssetManifest {
  characters: ReadonlyMap<string, CharacterArt>;
  blocks: readonly BlockDef[];
  /** Images to attempt; any that fail fall back to placeholders. */
  images: readonly LoadItem[];
  registryOverrides: RegistryOverrides;
  warnings: readonly string[];
}

export interface ManifestInput {
  /** Parsed characters.json, or undefined when it failed to load. */
  characters?: unknown;
  /** Parsed blocks.json, or undefined when it failed to load. */
  blocks?: unknown;
}

/** Make a contract path (`/assets/x.png` or `assets/x.png`) relative to the app base. */
export function assetUrl(path: string): string {
  return path.replace(/^\.?\/+/, '');
}

/** Bounding box of a physics hint, in game pixels. */
export function hintBox(hint: PhysicsHint): { width: number; height: number } {
  return hint.shape === 'circle'
    ? { width: hint.radius * 2, height: hint.radius * 2 }
    : { width: hint.width, height: hint.height };
}

/**
 * Where to draw the art relative to the body centre (unrotated, game px):
 * the art's anchor point is pinned to the matching point of the physics box,
 * e.g. anchor (0.5, 1) puts the art's bottom edge on the bottom of the hitbox.
 */
export function anchorOffset(art: Pick<CharacterArt, 'anchor' | 'hint'>): { x: number; y: number } {
  const box = hintBox(art.hint);
  return { x: (art.anchor.x - 0.5) * box.width, y: (art.anchor.y - 0.5) * box.height };
}

/** Uniform texture → game scale (art is never stretched). */
function displayScale(id: string, entry: CharacterEntry): number {
  const game = DEFAULT_CHARACTER_HINTS[id];
  if (game) {
    return entry.physics.shape === 'circle' ? game.width / entry.width : game.height / entry.height;
  }
  // Unknown (optional) ids: assume the hitbox spans ~85% of the texture height.
  return hintBox(entry.physics).height / (entry.height * 0.85);
}

function parseCharacters(raw: unknown, warn: (m: string) => void): Map<string, CharacterEntry> {
  const out = new Map<string, CharacterEntry>();
  if (raw === undefined) {
    warn('characters.json missing; using placeholders and default physics');
    return out;
  }
  const file = z.record(z.string(), z.unknown()).safeParse(raw);
  if (!file.success) {
    warn('characters.json is not an object; ignored');
    return out;
  }
  for (const [id, entry] of Object.entries(file.data)) {
    const parsed = CharacterEntrySchema.safeParse(entry);
    if (!parsed.success) {
      warn(`characters.json "${id}" invalid (${parsed.error.issues.map((i) => i.path.join('.') || i.message).join(', ')}); ignored`);
      continue;
    }
    out.set(id, parsed.data);
  }
  return out;
}

function parseBlocks(raw: unknown, warn: (m: string) => void): BlockDef[] {
  if (raw === undefined) {
    warn('blocks.json missing; using built-in blocks and placeholders');
    return [];
  }
  const list = Array.isArray(raw)
    ? raw
    : z.object({ blocks: z.array(z.unknown()) }).safeParse(raw).data?.blocks;
  if (!list) {
    warn('blocks.json must be an array or { blocks: [] }; ignored');
    return [];
  }
  const materials = new Set(MATERIALS.map((m) => m.id));
  const out: BlockDef[] = [];
  for (const [i, entry] of list.entries()) {
    const parsed = BlockDefSchema.safeParse(entry);
    if (!parsed.success) {
      warn(`blocks.json entry #${i} invalid; ignored`);
      continue;
    }
    if (!materials.has(parsed.data.material)) {
      warn(`blocks.json "${parsed.data.id}" uses unknown material "${parsed.data.material}"; ignored`);
      continue;
    }
    out.push(parsed.data);
  }
  return out;
}

/**
 * Validate the art agent's JSON files and turn them into a load list plus the
 * registry overrides. Never throws: anything wrong becomes a warning and a fallback.
 *
 * Units: characters.json `width`/`height` are texture pixels (density only);
 * `physics` is in game pixels and drives the simulation. The art is drawn at a
 * uniform scale that maps the texture onto the logical game size
 * (DEFAULT_CHARACTER_HINTS): by width for circles, by height for capsules.
 */
export function buildAssetManifest(input: ManifestInput): AssetManifest {
  const warnings: string[] = [];
  const warn = (m: string): void => {
    warnings.push(m);
    log.warn(m);
  };

  const entries = parseCharacters(input.characters, warn);
  const characters = new Map<string, CharacterArt>();
  const images: LoadItem[] = [];
  const hints: Record<string, PhysicsHint> = {};

  for (const [id, def] of Object.entries(DEFAULT_CHARACTER_HINTS)) {
    characters.set(id, { id, width: def.width, height: def.height, anchor: { x: 0.5, y: 0.5 }, hint: def.physics, states: [] });
  }
  for (const [id, entry] of entries) {
    const k = displayScale(id, entry);
    const known = new Set<string>([...CHARACTER_STATES, ...(EXTRA_CHARACTER_STATES[id] ?? [])]);
    const states: string[] = [];
    for (const [state, path] of Object.entries(entry.states)) {
      if (!known.has(state)) log.info(`characters.json "${id}" has extra state "${state}"`);
      images.push({ key: charKey(id, state), url: assetUrl(path) });
      states.push(state);
    }
    characters.set(id, {
      id,
      width: entry.width * k,
      height: entry.height * k,
      anchor: entry.anchor,
      hint: entry.physics,
      states,
    });
    hints[id] = entry.physics;
  }

  const blocks = parseBlocks(input.blocks, warn);
  for (const b of blocks) {
    for (const [state, path] of Object.entries(b.states)) {
      if (path) images.push({ key: blockKey(b.id, state), url: assetUrl(path) });
    }
  }
  for (let w = 1; w <= WORLD_COUNT; w++) {
    images.push({ key: bgKey(w), url: `${ASSET_ROOT}/backgrounds/world-${w}.png` });
    for (const v of BG_VARIANTS) {
      images.push({ key: bgVariantKey(w, v), url: `${ASSET_ROOT}/backgrounds/world-${w}-${v}.png` });
    }
  }
  images.push({ key: RESULTS_WIN, url: `${ASSET_ROOT}/backgrounds/results-win.png` });
  images.push({ key: RESULTS_LOSE, url: `${ASSET_ROOT}/backgrounds/results-lose.png` });
  images.push({ key: SLINGSHOT_BACK, url: `${ASSET_ROOT}/ui/slingshot-back.png` });
  images.push({ key: SLINGSHOT_FRONT, url: `${ASSET_ROOT}/ui/slingshot-front.png` });

  return {
    characters,
    blocks,
    images,
    registryOverrides: { blocks, characterHints: hints, availableArt: Object.keys(hints) },
    warnings,
  };
}

/**
 * Texture keys to try, best first, for a character state. The renderer picks
 * the first loaded one; the last entry is always a generated placeholder.
 */
export function characterTextureChain(id: string, state: string): string[] {
  const chain = [charKey(id, state)];
  if (state !== 'idle') chain.push(charKey(id, 'idle'));
  chain.push(placeholderKey(charKey(id, state)));
  return chain;
}

export function blockTextureChain(id: string, state: string): string[] {
  const chain = [blockKey(id, state)];
  if (state !== 'intact') chain.push(blockKey(id, 'intact'));
  chain.push(placeholderKey(blockKey(id, state)));
  return chain;
}

export const placeholderKey = (key: string): string => `ph:${key}`;

export function pickTexture(chain: readonly string[], exists: (key: string) => boolean): string {
  return chain.find(exists) ?? chain[chain.length - 1] ?? '__MISSING';
}
