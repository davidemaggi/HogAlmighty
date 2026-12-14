/** Texture keys shared by the loader, placeholder generator and views. */
export const charKey = (id: string, state: string): string => `char:${id}:${state}`;
export const blockKey = (id: string, state: string): string => `block:${id}:${state}`;
export const bgKey = (world: number): string => `bg:world-${world}`;
export const RESULTS_WIN = 'bg:results-win';
export const RESULTS_LOSE = 'bg:results-lose';
export const SLINGSHOT_BACK = 'ui:slingshot-back';
export const SLINGSHOT_FRONT = 'ui:slingshot-front';

export const ASSET_ROOT = 'assets';
export const CHARACTERS_JSON = `${ASSET_ROOT}/characters/characters.json`;
export const BLOCKS_JSON = `${ASSET_ROOT}/blocks/blocks.json`;
export const WORLD_COUNT = 5;
