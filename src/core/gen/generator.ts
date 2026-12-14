import type { ContentRegistry } from '../data/registry';
import { characterHint } from '../data/registry';
import { LevelSchema, type Level, type LevelBlock, type LevelEnemy, type Terrain } from '../data/schemas';
import { Rng } from '../util/rng';
import { hintRadius } from '../sim/Simulation';

export interface GeneratorOptions {
  seed: number;
  /** 0 (trivial) .. 1 (brutal). */
  difficulty: number;
  /**
   * 0 (bare) .. 1 (packed): how much scenery to build (shields, stacks, spires, storeys, hills),
   * independent of the number of enemies. The campaign raises it on the way to each boss feast.
   * Defaults to a mid value that grows with difficulty.
   */
  richness?: number;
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
  richness: number;
  dims: Dims;
  material: () => string;
  /** Random enemy from the season cast; `steady` excludes round ones (they roll off ledges). */
  enemy: (steady?: boolean) => string;
  enemyHalfHeight: (type: string) => number;
  enemyHalfWidth: (type: string) => number;
  /** Surface the structure stands on: the ground, or the top of a hill. */
  base: number;
}

/** Arched tower: `floors` storeys of two pillars + a long plank, enemies inside and on top. */
const tower: Template = (ctx, left) => {
  const { rng, dims } = ctx;
  const floors = Math.min(
    4,
    rng.int(ctx.richness < 0.35 ? 1 : 2, 2 + Math.round(ctx.difficulty * 2) + (ctx.richness > 0.8 ? 1 : 0)),
  );
  const span = dims.plank.w;
  const cx = left + span / 2;
  const pillarOffset = span / 2 - dims.pillar.w / 2 - 2;
  const blocks: LevelBlock[] = [];
  const enemies: LevelEnemy[] = [];
  let base = ctx.base;
  for (let f = 0; f < floors; f++) {
    const mat = ctx.material();
    for (const dx of [-pillarOffset, pillarOffset]) {
      blocks.push({ block: `${mat}-pillar`, x: cx + dx, y: base - dims.pillar.h / 2, angle: 0 });
    }
    if (rng.chance(0.75 + ctx.difficulty * 0.2)) {
      const pair = rng.chance(0.3 + ctx.difficulty * 0.3);
      for (const dx of pair ? [-45, 45] : [0]) {
        const t = ctx.enemy(pair);
        // Wide figures (the ox) don't fit two to a storey: keep the first, centered.
        if (pair && ctx.enemyHalfWidth(t) > 34) {
          if (dx < 0) enemies.push({ type: t, x: cx, y: base - ctx.enemyHalfHeight(t), angle: 0 });
          break;
        }
        enemies.push({ type: t, x: cx + dx, y: base - ctx.enemyHalfHeight(t), angle: 0 });
      }
    }
    const plankY = base - dims.pillar.h - dims.plank.h / 2;
    blocks.push({ block: `${ctx.material()}-plank-long`, x: cx, y: plankY, angle: 0 });
    base = plankY - dims.plank.h / 2;
  }
  const topPair = rng.chance(0.4 + ctx.difficulty * 0.3);
  for (const dx of topPair ? [-55, 55] : [0]) {
    const t = ctx.enemy(topPair);
    enemies.push({ type: t, x: cx + dx, y: base - ctx.enemyHalfHeight(t), angle: 0 });
    // A spire at each end of the roof when a single, narrow figure leaves room for them.
    if (!topPair && ctx.enemyHalfWidth(t) <= 40 && rng.chance(0.3 + ctx.richness * 0.6)) {
      const capMat = ctx.material();
      for (const sx of [-1, 1]) {
        const tx = cx + sx * (span / 2 - dims.block.w / 2);
        blocks.push({ block: `${capMat}-triangle`, x: tx, y: base - dims.block.h / 2, angle: 0 });
      }
    }
  }
  return { blocks, enemies, width: span };
};

/** Two bays sharing a middle pillar, a congregation inside and a bell-tower block on top. */
const chapel: Template = (ctx, left) => {
  const { rng, dims } = ctx;
  const span = dims.plank.w;
  const pw = dims.pillar.w;
  const blocks: LevelBlock[] = [];
  const enemies: LevelEnemy[] = [];
  const mat = ctx.material();
  for (const x of [left + pw / 2 + 2, left + span, left + 2 * span - pw / 2 - 2]) {
    blocks.push({ block: `${mat}-pillar`, x, y: ctx.base - dims.pillar.h / 2, angle: 0 });
  }
  for (const bay of [0, 1]) {
    const t = ctx.enemy();
    enemies.push({
      type: t,
      x: left + span / 2 + bay * span,
      y: ctx.base - ctx.enemyHalfHeight(t),
      angle: 0,
    });
  }
  const pillarXs = [left + pw / 2 + 2, left + span, left + 2 * span - pw / 2 - 2];
  const storeys = rng.chance(0.15 + ctx.difficulty * 0.3 + ctx.richness * 0.45) ? 2 : 1;
  let roof = ctx.base;
  for (let st = 0; st < storeys; st++) {
    if (st > 0) {
      // Upper gallery: pillars on the roof, a faithful in each bay now and then.
      const upMat = ctx.material();
      for (const x of pillarXs) {
        blocks.push({ block: `${upMat}-pillar`, x, y: roof - dims.pillar.h / 2, angle: 0 });
      }
      for (const bay of [0, 1]) {
        if (!rng.chance(0.5 + ctx.difficulty * 0.3)) continue;
        const t = ctx.enemy(true);
        enemies.push({
          type: t,
          x: left + span / 2 + bay * span,
          y: roof - ctx.enemyHalfHeight(t),
          angle: 0,
        });
      }
    }
    const roofMat = ctx.material();
    const plankY = roof - dims.pillar.h - dims.plank.h / 2;
    for (const bay of [0, 1]) {
      blocks.push({ block: `${roofMat}-plank-long`, x: left + span / 2 + bay * span, y: plankY, angle: 0 });
    }
    roof = plankY - dims.plank.h / 2;
  }
  // Bell tower in the middle, a faithful on each side of it.
  blocks.push({ block: `${ctx.material()}-block`, x: left + span, y: roof - dims.block.h / 2, angle: 0 });
  const towerTop = roof - dims.block.h;
  if (rng.chance(0.5)) {
    blocks.push({ block: `${mat}-triangle`, x: left + span, y: towerTop - dims.block.h / 2, angle: 0 });
  } else {
    const t = ctx.enemy(true);
    enemies.push({ type: t, x: left + span, y: towerTop - ctx.enemyHalfHeight(t), angle: 0 });
  }
  for (const x of [left + span / 2 - 10, left + 1.5 * span + 10]) {
    if (!rng.chance(0.6 + ctx.difficulty * 0.3)) continue;
    const t = ctx.enemy(true);
    enemies.push({ type: t, x, y: roof - ctx.enemyHalfHeight(t), angle: 0 });
  }
  return { blocks, enemies, width: 2 * span };
};

/** A little crowd on the ground sheltering behind a low wall. */
const crowd: Template = (ctx, left) => {
  const { rng, dims } = ctx;
  const w = dims.block.w;
  const h = dims.block.h;
  const blocks: LevelBlock[] = [];
  const enemies: LevelEnemy[] = [];
  const wallMat = ctx.material();
  const wallRows = rng.int(1, 2);
  for (let r = 0; r < wallRows; r++) {
    blocks.push({ block: `${wallMat}-block`, x: left + w / 2, y: ctx.base - h / 2 - r * h, angle: 0 });
  }
  const n = rng.int(2, 3 + Math.round(ctx.difficulty));
  let x = left + w + 30;
  for (let i = 0; i < n; i++) {
    const t = ctx.enemy();
    const hw = ctx.enemyHalfWidth(t);
    enemies.push({ type: t, x: x + hw, y: ctx.base - ctx.enemyHalfHeight(t), angle: 0 });
    x += 2 * hw + 24;
  }
  // A plank on two short columns behind them, with someone standing on it.
  const backMat = ctx.material();
  blocks.push({ block: `${backMat}-block`, x: x + w / 2, y: ctx.base - h / 2, angle: 0 });
  const t = ctx.enemy(true);
  enemies.push({ type: t, x: x + w / 2, y: ctx.base - h - ctx.enemyHalfHeight(t), angle: 0 });
  return { blocks, enemies, width: x + w - left };
};

/** Single column of square blocks with an enemy on top. */
const column: Template = (ctx, left) => {
  const { rng, dims } = ctx;
  const n = rng.int(1, 2 + Math.round(ctx.difficulty * 3));
  const cx = left + dims.block.w / 2;
  const blocks: LevelBlock[] = [];
  let top = ctx.base;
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
  const rows = rng.int(ctx.richness < 0.35 ? 2 : 3, 3 + Math.round(ctx.difficulty * 2));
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
        y: ctx.base - h / 2 - r * h,
        angle: 0,
      });
    }
  }
  const t = ctx.enemy();
  enemies.push({
    type: t,
    x: left + (rows * w) / 2,
    y: ctx.base - rows * h - ctx.enemyHalfHeight(t),
    angle: 0,
  });
  // Someone on the ground at the foot of the pyramid, right side.
  if (rows >= 3 && rng.chance(ctx.difficulty)) {
    const s = ctx.enemy();
    enemies.push({
      type: s,
      x: left + rows * w + 20 + ctx.enemyHalfWidth(s),
      y: ctx.base - ctx.enemyHalfHeight(s),
      angle: 0,
    });
  }
  return { blocks, enemies, width: rows * w + (enemies.length > 1 ? 100 : 0) };
};

const TEMPLATES: ReadonlyArray<{ fn: Template; weight: number }> = [
  { fn: tower, weight: 3 },
  { fn: chapel, weight: 2 },
  { fn: crowd, weight: 2 },
  { fn: column, weight: 1 },
  { fn: pyramid, weight: 2 },
];

type Weighted = { id: string; weight: number };

/**
 * Who stands in the levels of each season. Everyone shares the robed faithful and cherubs; each
 * season adds its own cast. World 0 (Endless Purgatory) gets everybody.
 */
const SEASON_CASTS: Readonly<Record<number, readonly Weighted[]>> = {
  // Winter, the pearly gates: angels, saints and the high clergy.
  1: [
    { id: 'angel-harp', weight: 2 },
    { id: 'angel-trumpet', weight: 2 },
    { id: 'pope', weight: 1 },
    { id: 'cardinal', weight: 1.5 },
    { id: 'bishop', weight: 1.5 },
    { id: 'monk', weight: 1.5 },
    { id: 'saint-sebastian', weight: 1 },
    { id: 'magi-melchior', weight: 0.5 },
    { id: 'magi-caspar', weight: 0.5 },
    { id: 'magi-balthazar', weight: 0.5 },
  ],
  // Spring, Lent and Easter in Nazareth: apostles, Judas, the village and its animals.
  2: [
    { id: 'saint-peter', weight: 1.5 },
    { id: 'saint-john', weight: 1.5 },
    { id: 'saint-andrew', weight: 1 },
    { id: 'saint-thomas', weight: 1.5 },
    { id: 'judas', weight: 1.5 },
    { id: 'priest', weight: 1 },
    { id: 'donkey', weight: 1 },
  ],
  // Summer at the moonlit shrine: parish life.
  3: [
    { id: 'priest', weight: 2 },
    { id: 'friar', weight: 2 },
    { id: 'nun', weight: 2 },
    { id: 'monk', weight: 1.5 },
    { id: 'altar-boy', weight: 2 },
    { id: 'bishop', weight: 1 },
    { id: 'saint-rita', weight: 1 },
  ],
  // Autumn on the Sea of Galilee, then All Saints.
  4: [
    { id: 'saint-peter', weight: 2 },
    { id: 'saint-andrew', weight: 2 },
    { id: 'saint-paul', weight: 1.5 },
    { id: 'saint-lucy', weight: 1 },
    { id: 'saint-rita', weight: 1 },
    { id: 'saint-sebastian', weight: 1 },
    { id: 'cardinal', weight: 1 },
  ],
  // Advent: the nativity.
  5: [
    { id: 'ox', weight: 2 },
    { id: 'donkey', weight: 2 },
    { id: 'magi-melchior', weight: 1.5 },
    { id: 'magi-caspar', weight: 1.5 },
    { id: 'magi-balthazar', weight: 1.5 },
    { id: 'angel-harp', weight: 1.5 },
    { id: 'angel-trumpet', weight: 1.5 },
    { id: 'saint-lucy', weight: 1 },
  ],
};

export function castFor(world: number, difficulty: number): Weighted[] {
  const shared: Weighted[] = [
    { id: 'robed-man', weight: 3 },
    { id: 'robed-woman', weight: 3 },
    { id: 'cherub', weight: 1 + difficulty * 2 },
  ];
  const own = SEASON_CASTS[world];
  if (own) return [...shared, ...own];
  const all = new Map<string, number>();
  for (const list of Object.values(SEASON_CASTS))
    for (const e of list) all.set(e.id, (all.get(e.id) ?? 0) + e.weight / 2);
  return [...shared, ...[...all].map(([id, weight]) => ({ id, weight }))];
}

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
  const richness = Math.min(1, Math.max(0, opts.richness ?? 0.4 + 0.5 * difficulty));
  const rng = new Rng(opts.seed);
  const dims = dimsFrom(reg);

  const materials = [
    { id: 'wood', weight: 4 },
    { id: 'glass', weight: 2 + difficulty },
    { id: 'stone', weight: difficulty * 3 },
    { id: 'metal', weight: Math.max(0, difficulty - 0.5) * 3 },
  ].filter((m) => m.weight > 0);
  const enemyTypes = castFor(opts.world ?? 0, difficulty).filter((e) => reg.enemies.has(e.id));
  const steadyTypes = enemyTypes.filter((e) => {
    const type = reg.enemies.get(e.id);
    return characterHint(reg, type?.characterId ?? e.id).shape !== 'circle';
  });

  const ctx: TemplateCtx = {
    rng,
    difficulty,
    richness,
    dims,
    material: () => weighted(rng, materials).id,
    enemy: (steady = false) => weighted(rng, steady ? steadyTypes : enemyTypes).id,
    enemyHalfHeight: (type) => {
      const e = reg.enemies.get(type);
      const hint = characterHint(reg, e?.characterId ?? type);
      return hint.shape === 'circle' ? hint.radius : hint.height / 2;
    },
    enemyHalfWidth: (type) => {
      const e = reg.enemies.get(type);
      const hint = characterHint(reg, e?.characterId ?? type);
      return hint.shape === 'circle' ? hint.radius : hint.width / 2;
    },
    base: GROUND_Y,
  };

  // Packed days (close to a boss) sometimes get one more structure.
  const structureCount =
    rng.int(2, 2 + Math.round(difficulty * 1.5)) + (rng.chance(Math.max(0, richness - 0.7)) ? 1 : 0);
  const blocks: LevelBlock[] = [];
  const enemies: LevelEnemy[] = [];
  let x = rng.int(1050, 1200);
  const bw = dims.block.w;
  const bh = dims.block.h;
  const terrain: Terrain[] = [];
  for (let i = 0; i < structureCount; i++) {
    // Sometimes the structure stands on a hill: a plateau with a ramp on each side.
    const hill = rng.chance(0.05 + difficulty * 0.15 + richness * 0.5) ? rng.int(2, 4) * 30 : 0;
    const run = Math.round(hill / Math.tan(HILL_SLOPE));
    const rampStart = x;
    x += run;
    const plateauLeft = x;
    if (hill) x += 20;
    ctx.base = GROUND_Y - hill;
    // A shield of blocks in front of the structure, to knock through first.
    if (rng.chance(0.05 + difficulty * 0.25 + richness * 0.55)) {
      const mat = ctx.material();
      const rows = rng.int(1, 2);
      for (let r = 0; r < rows; r++) {
        blocks.push({ block: `${mat}-block`, x: x + bw / 2, y: ctx.base - bh / 2 - r * bh, angle: 0 });
      }
      x += bw + 40;
    }
    const built = weighted(rng, TEMPLATES).fn(ctx, x);
    blocks.push(...built.blocks);
    enemies.push(...built.enemies);
    let end = x + built.width;
    if (hill) {
      const plateauRight = end + 20;
      terrain.push(
        ramp(rampStart, GROUND_Y, plateauLeft, GROUND_Y - hill),
        {
          x: (plateauLeft + plateauRight) / 2,
          y: GROUND_Y - hill + (hill + 40) / 2,
          width: plateauRight - plateauLeft,
          height: hill + 40,
          angle: 0,
        },
        ramp(plateauRight, GROUND_Y - hill, plateauRight + run, GROUND_Y),
      );
      end = plateauRight + run;
    }
    ctx.base = GROUND_Y;
    // A ramp already opens up space, so the gap after a hill is shorter.
    const gap = hill ? rng.int(90, 170) : rng.int(170, 300);
    const mid = end + gap / 2;
    if (i < structureCount - 1 && rng.chance(0.35 + difficulty * 0.3)) {
      // Someone loitering on the ground between structures.
      const t = ctx.enemy();
      enemies.push({ type: t, x: mid, y: GROUND_Y - ctx.enemyHalfHeight(t), angle: 0 });
    } else if (rng.chance(richness * 0.9)) {
      // Otherwise a little stack of blocks with a triangle on top, so the gap isn't empty.
      const mat = ctx.material();
      const n = rng.int(1, 2);
      for (let r = 0; r < n; r++) {
        blocks.push({ block: `${mat}-block`, x: mid, y: GROUND_Y - bh / 2 - r * bh, angle: 0 });
      }
      blocks.push({ block: `${ctx.material()}-triangle`, x: mid, y: GROUND_Y - bh / 2 - n * bh, angle: 0 });
    }
    x = end + gap;
  }
  const width = Math.max(2400, x + 300);

  // Pigs: enough to clear the level plus slack that shrinks with difficulty.
  const pigCount = Math.max(
    2,
    Math.min(7, enemies.length + (difficulty < 0.5 ? 2 : 1) - Math.floor(enemies.length / 3)),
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
    terrain,
  });
}

/** Slope of generated hills (radians). Gentle enough that pigs roll up and blocks stay put. */
const HILL_SLOPE = (28 * Math.PI) / 180;

/**
 * Static box whose top edge runs from (x0, y0) to (x1, y1), thick enough that its lower corners
 * stay buried below the higher end, so the slope meets the ground and the plateau without a lip.
 */
function ramp(x0: number, y0: number, x1: number, y1: number): Terrain {
  const angle = Math.atan2(y1 - y0, x1 - x0);
  const length = Math.hypot(x1 - x0, y1 - y0);
  const thick = Math.abs(y1 - y0) / Math.cos(angle) + 30;
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  return {
    x: (x0 + x1) / 2 + (nx * thick) / 2,
    y: (y0 + y1) / 2 + (ny * thick) / 2,
    width: length,
    height: thick,
    angle,
  };
}

/** Max character radius used for reachability tolerances. */
export function maxPigRadius(reg: ContentRegistry): number {
  let r = 0;
  for (const p of reg.pigs.values())
    for (const c of p.characterIds) r = Math.max(r, hintRadius(characterHint(reg, c)));
  return r;
}
