import type { BlockDef, BlockShape } from './schemas';

/**
 * Built-in block catalog: the canonical ids levels use. public/assets/blocks/blocks.json
 * may override sizes/art per id or add new ids; anything missing falls back to these.
 */
const SHAPES: ReadonlyArray<{ suffix: string; shape: BlockShape; w: number; h: number }> = [
  { suffix: 'plank-long', shape: 'rect', w: 220, h: 24 },
  { suffix: 'plank-short', shape: 'rect', w: 110, h: 24 },
  { suffix: 'pillar', shape: 'rect', w: 24, h: 110 },
  { suffix: 'pillar-tall', shape: 'rect', w: 24, h: 220 },
  { suffix: 'block', shape: 'rect', w: 70, h: 70 },
  { suffix: 'wide', shape: 'rect', w: 140, h: 70 },
  { suffix: 'triangle', shape: 'triangle', w: 70, h: 70 },
  { suffix: 'ball', shape: 'circle', w: 70, h: 70 },
];

const MATERIAL_IDS = ['wood', 'stone', 'glass', 'metal'] as const;

export const DEFAULT_BLOCKS: readonly BlockDef[] = MATERIAL_IDS.flatMap((material) =>
  SHAPES.map(({ suffix, shape, w, h }) => ({
    id: `${material}-${suffix}`,
    material,
    shape,
    widthPx: w,
    heightPx: h,
    states: {},
  })),
);
