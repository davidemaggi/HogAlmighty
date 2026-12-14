/** Texture keys shared by the loader, placeholder generator and views. */
export const charKey = (id: string, state: string): string => `char:${id}:${state}`;
export const blockKey = (id: string, state: string): string => `block:${id}:${state}`;
export const bgKey = (world: number): string => `bg:world-${world}`;
/** Extra backgrounds per season, on top of `world-{n}.png` (optional, files `world-{n}-{v}.png`). */
export const BG_VARIANTS = ['b', 'c'] as const;
export const bgVariantKey = (world: number, variant: string): string => `bg:world-${world}-${variant}`;

/**
 * Background for a level: the season's base painting or one of its variants, chosen from the level
 * id so a day always shows the same place. Only keys that `exists` accepts are candidates, so a
 * missing variant simply falls back to the others. Returns undefined when nothing is loaded.
 */
export function pickBackground(
  world: number,
  levelId: string,
  exists: (key: string) => boolean,
): string | undefined {
  const candidates = [bgKey(world), ...BG_VARIANTS.map((v) => bgVariantKey(world, v))].filter(exists);
  if (candidates.length === 0) return undefined;
  let h = 2166136261;
  for (let i = 0; i < levelId.length; i++) h = Math.imul(h ^ levelId.charCodeAt(i), 16777619);
  return candidates[(h >>> 0) % candidates.length];
}
export const RESULTS_WIN = 'bg:results-win';
export const RESULTS_LOSE = 'bg:results-lose';
export const SLINGSHOT_BACK = 'ui:slingshot-back';
export const SLINGSHOT_FRONT = 'ui:slingshot-front';

export const ASSET_ROOT = 'assets';
export const CHARACTERS_JSON = `${ASSET_ROOT}/characters/characters.json`;
export const BLOCKS_JSON = `${ASSET_ROOT}/blocks/blocks.json`;
export const WORLD_COUNT = 5;
