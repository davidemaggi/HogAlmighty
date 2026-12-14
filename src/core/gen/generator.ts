import type { ContentRegistry } from '../data/registry';
import { characterHint } from '../data/registry';
import { LevelSchema, type Level, type LevelBlock, type LevelEnemy } from '../data/schemas';
import { Rng } from '../util/rng';
import { hintRadius } from '../sim/Simulation';

export interface GeneratorOptions {
  seed: number;
  /** 0 (trivial) .. 1 (brutal). */
  difficulty: number;
  id?: string;
  name?: string;
  /** Campaign world for art/background purposes; 0 = procedural mode. */
  world?: number;
}

const GROUND_Y = 1080;
const HEIGHT = 1200;
const SLINGSHOT = { x: 320, y: 900 };

/** Pixel sizes for the canonical block ids the templates rely on. */
interface Dims {
  pillar: { w: number; h: number };
  plank: { w: number; h: number };
  block: { w: number; h: number };
}

interface Built {
  blocks: LevelBlock[];
  enemies: LevelEnemy[];
  width: number;
}

type Template = (ctx: TemplateCtx, left: number) => Built;

interface TemplateCtx {
  rng: Rng;
  difficulty: number;
  dims: Dims;
  material: () => string;
  enemy: () => string;
  enemyHalfHeight: (type: string) => number;
}

/** Arched tower: `floors` storeys of two pillars + a long plank, enemies inside and on top. */
const tower: Template = (ctx, left) => {
  const { rng, dims } = ctx;
  const floors = rng.int(1, 1 + Math.round(ctx.difficulty * 2));
  const span = dims.plank.w;
  const cx = left + span / 2;
  const pillarOffset = span / 2 - dims.pillar.w / 2 - 2;
  const blocks: LevelBlock[] = [];
  const enemies: LevelEnemy[] = [];
  let base = GROUND_Y;
  for (let f = 0; f < floors; f++) {
    const mat = ctx.material();
    for (const dx of [-pillarOffset, pillarOffset]) {
      blocks.push({ block: `${mat}-pillar`, x: cx + dx, y: base - dims.pillar.h / 2, angle: 0 });
    }
    if (rng.chance(0.5 + ctx.difficulty * 0.3)) {
      const t = ctx.enemy();
      enemies.push({ type: t, x: cx, y: base - ctx.enemyHalfHeight(t), angle: 0 });
    }
    const plankY = base - dims.pillar.h - dims.plank.h / 2;
    blocks.push({ block: `${ctx.material()}-plank-long`, x: cx, y: plankY, angle: 0 });
    base = plankY - dims.plank.h / 2;
  }
  const t = ctx.enemy();
  enemies.push({ type: t, x: cx, y: base - ctx.enemyHalfHeight(t), angle: 0 });
  return { blocks, enemies, width: span };
};

/** Single column of square blocks with an enemy on top. */
const column: Template = (ctx, left) => {
  const { rng, dims } = ctx;
  const n = rng.int(1, 2 + Math.round(ctx.difficulty * 3));
  const cx = left + dims.block.w / 2;
  const blocks: LevelBlock[] = [];
  let top = GROUND_Y;
  for (let i = 0; i < n; i++) {
    blocks.push({ block: `${ctx.material()}-block`, x: cx, y: top - dims.block.h / 2, angle: 0 });
    top -= dims.block.h;
  }
  const t = ctx.enemy();
  return {
    blocks,
    enemies: [{ type: t, x: cx, y: top - ctx.enemyHalfHeight(t), angle: 0 }],
    width: dims.block.w,
  };
};

/** Stepped pyramid of square blocks; enemy on top, sometimes on the shoulders. */
const pyramid: Template = (ctx, left) => {
  const { rng, dims } = ctx;
  const rows = rng.int(2, 3 + Math.round(ctx.difficulty));
  const mat = ctx.material();
  const blocks: LevelBlock[] = [];
  const enemies: LevelEnemy[] = [];
  const w = dims.block.w;
  const h = dims.block.h;
  for (let r = 0; r < rows; r++) {
    const count = rows - r;
    const rowLeft = left + (r * w) / 2;
    for (let i = 0; i < count; i++) {
      blocks.push({
        block: `${mat}-block`,
        x: rowLeft + w / 2 + i * w,
        y: GROUND_Y - h / 2 - r * h,
        angle: 0,
      });
    }
  }
  const t = ctx.enemy();
  enemies.push({
    type: t,
    x: left + (rows * w) / 2,
    y: GROUND_Y - rows * h - ctx.enemyHalfHeight(t),
    angle: 0,
  });
  if (rows >= 3 && rng.chance(ctx.difficulty)) {
    const s = 'cherub';
    enemies.push({ type: s, x: left + w / 2, y: GROUND_Y - h - ctx.enemyHalfHeight(s), angle: 0 });
  }
  return { blocks, enemies, width: rows * w };
};

const TEMPLATES: ReadonlyArray<{ fn: Template; weight: number }> = [
  { fn: tower, weight: 3 },
  { fn: column, weight: 2 },
  { fn: pyramid, weight: 2 },
];

function weighted<T extends { weight: number }>(rng: Rng, items: readonly T[]): T {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let r = rng.range(0, total);
  for (const it of items) {
    r -= it.weight;
    if (r < 0) return it;
  }
  return items[items.length - 1]!;
}

function dimsFrom(reg: ContentRegistry): Dims {
  const get = (id: string) => {
    const b = reg.blocks.get(id);
    if (!b) throw new Error(`Generator needs block "${id}" in the catalog`);
    return { w: b.widthPx, h: b.heightPx };
  };
  return { pillar: get('wood-pillar'), plank: get('wood-plank-long'), block: get('wood-block') };
}

/**
 * Pure, deterministic: the same options always yield the same level.
 * The output is not guaranteed to be valid — run it through `validateLevel`
 * (or use `generateValidLevel`).
 */
export function generateLevel(opts: GeneratorOptions, reg: ContentRegistry): Level {
  const difficulty = Math.min(1, Math.max(0, opts.difficulty));
  const rng = new Rng(opts.seed);
  const dims = dimsFrom(reg);

  const materials = [
    { id: 'wood', weight: 4 },
    { id: 'glass', weight: 2 + difficulty },
    { id: 'stone', weight: difficulty * 3 },
    { id: 'metal', weight: Math.max(0, difficulty - 0.5) * 3 },
  ].filter((m) => m.weight > 0);
  const enemyTypes = [
    { id: 'robed-man', weight: 3 },
    { id: 'robed-woman', weight: 3 },
    { id: 'cherub', weight: 1 + difficulty * 2 },
  ];

  const ctx: TemplateCtx = {
    rng,
    difficulty,
    dims,
    material: () => weighted(rng, materials).id,
    enemy: () => weighted(rng, enemyTypes).id,
    enemyHalfHeight: (type) => {
      const e = reg.enemies.get(type);
      const hint = characterHint(reg, e?.characterId ?? type);
      return hint.shape === 'circle' ? hint.radius : hint.height / 2;
    },
  };

  const structureCount = rng.int(1, 2 + Math.round(difficulty * 2));
  const blocks: LevelBlock[] = [];
  const enemies: LevelEnemy[] = [];
  let x = rng.int(1300, 1500);
  for (let i = 0; i < structureCount; i++) {
    const built = weighted(rng, TEMPLATES).fn(ctx, x);
    blocks.push(...built.blocks);
    enemies.push(...built.enemies);
    x += built.width + rng.int(140, 320);
  }
  const width = Math.max(2400, x + 300);

  // Pigs: enough to clear the level plus slack that shrinks with difficulty.
  const pigCount = Math.max(
    2,
    Math.min(6, enemies.length + (difficulty < 0.5 ? 2 : 1) - Math.floor(enemies.length / 4)),
  );
  const pigPool = [
    { id: 'pig', weight: 4 },
    { id: 'hog', weight: difficulty > 0.1 ? 2 : 0 },
    { id: 'boar', weight: difficulty > 0.25 ? 1 + difficulty * 2 : 0 },
  ].filter((p) => p.weight > 0);
  const pigs = Array.from({ length: pigCount }, (_, i) => (i === 0 ? 'pig' : weighted(rng, pigPool).id));

  const enemyScore = enemies.reduce((s, e) => s + (reg.enemies.get(e.type)?.score ?? 0), 0);
  const blockScore = blocks.reduce((s, b) => {
    const def = reg.blocks.get(b.block);
    return s + (def ? (reg.materials.get(def.material)?.score ?? 0) : 0);
  }, 0);

  return LevelSchema.parse({
    version: 1,
    id: opts.id ?? `gen-${opts.seed >>> 0}`,
    name: opts.name ?? `Purgatory #${opts.seed >>> 0}`,
    world: opts.world ?? 0,
    // par: every enemy, half the blocks, one spare pig
    parScore: Math.round((enemyScore + blockScore * 0.5 + 10_000) / 100) * 100,
    seed: opts.seed >>> 0,
    bounds: { width, height: HEIGHT },
    groundY: GROUND_Y,
    slingshot: SLINGSHOT,
    pigs,
    blocks,
    enemies,
  });
}

/** Max character radius used for reachability tolerances. */
export function maxPigRadius(reg: ContentRegistry): number {
  let r = 0;
  for (const p of reg.pigs.values())
    for (const c of p.characterIds) r = Math.max(r, hintRadius(characterHint(reg, c)));
  return r;
}
