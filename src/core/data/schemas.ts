import { z } from 'zod';

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'ids are kebab-case: [a-z0-9-]');
const finite = z.number();
const positive = z.number().positive();

/* ----------------------------------------------------------------- Materials */

export const MaterialSchema = z.object({
  id,
  name: z.string(),
  /** Box2D density (kg/m²). */
  density: positive,
  friction: z.number().min(0),
  restitution: z.number().min(0).max(1),
  /** Blows before the block breaks. */
  hits: z.number().int().positive(),
  /** Impulses (N·s) below this are bumps, not blows: they do nothing. */
  impactThreshold: z.number().min(0),
  /** Every further `heavyImpulse` N·s above the threshold counts as one more blow. */
  heavyImpulse: positive,
  /** Points awarded when a block of this material is destroyed. */
  score: z.number().int().min(0),
  /** Placeholder fill colour (0xRRGGBB). */
  color: z.number().int().min(0).max(0xffffff),
});
export type Material = z.infer<typeof MaterialSchema>;

/* -------------------------------------------------------------- Block catalog */

export const BlockShapeSchema = z.enum(['rect', 'circle', 'triangle']);
export type BlockShape = z.infer<typeof BlockShapeSchema>;

export const BlockVisualStateSchema = z.enum(['intact', 'damaged', 'broken']);
export type BlockVisualState = z.infer<typeof BlockVisualStateSchema>;

/** One entry of public/assets/blocks/blocks.json (see docs/ASSET_CONTRACT.md). */
export const BlockDefSchema = z.object({
  id,
  material: id,
  shape: BlockShapeSchema,
  widthPx: positive,
  heightPx: positive,
  states: z.partialRecord(BlockVisualStateSchema, z.string().min(1)).default({}),
});
export type BlockDef = z.infer<typeof BlockDefSchema>;

/** blocks.json may be a bare array or `{ blocks: [...] }`. */
export const BlocksFileSchema = z
  .union([z.array(BlockDefSchema), z.object({ blocks: z.array(BlockDefSchema) })])
  .transform((v) => (Array.isArray(v) ? v : v.blocks));

/* ----------------------------------------------------------------- Characters */

export const PhysicsHintSchema = z.discriminatedUnion('shape', [
  z.object({ shape: z.literal('circle'), radius: positive }),
  z.object({ shape: z.literal('capsule'), width: positive, height: positive }),
]);
export type PhysicsHint = z.infer<typeof PhysicsHintSchema>;

export const CharacterEntrySchema = z.object({
  width: positive,
  height: positive,
  anchor: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).default({ x: 0.5, y: 0.5 }),
  physics: PhysicsHintSchema,
  states: z.record(z.string(), z.string().min(1)).default({}),
});
export type CharacterEntry = z.infer<typeof CharacterEntrySchema>;

/** public/assets/characters/characters.json: id → entry. */
export const CharactersFileSchema = z.record(id, CharacterEntrySchema);
export type CharactersFile = z.infer<typeof CharactersFileSchema>;

/* ------------------------------------------------------------ Entity types */

export const BehaviorRefSchema = z.object({
  id,
  params: z.record(z.string(), z.unknown()).default({}),
});
export type BehaviorRef = z.infer<typeof BehaviorRefSchema>;

export const PigTypeSchema = z.object({
  id,
  name: z.string(),
  /** Cosmetic variants; one is picked deterministically per launch. */
  characterIds: z.array(id).min(1),
  density: positive,
  friction: z.number().min(0),
  restitution: z.number().min(0).max(1),
  /** Damage dealt is multiplied by this (heavy pigs hit harder). */
  impactMultiplier: positive.default(1),
  behaviors: z.array(BehaviorRefSchema).default([]),
  description: z.string().default(''),
});
export type PigType = z.infer<typeof PigTypeSchema>;

export const EnemyTypeSchema = z.object({
  id,
  name: z.string(),
  characterId: id,
  /** Character drawn (and sized) instead while `characterId` has no art yet. */
  standIn: id.optional(),
  hp: positive,
  impactThreshold: z.number().min(0),
  density: positive,
  friction: z.number().min(0),
  restitution: z.number().min(0).max(1),
  score: z.number().int().min(0),
  /** 0 = ignores gravity, 1 = normal. */
  gravityScale: z.number().default(1),
  behaviors: z.array(BehaviorRefSchema).default([]),
});
export type EnemyType = z.infer<typeof EnemyTypeSchema>;

/* -------------------------------------------------------------------- Levels */

const point = z.object({ x: finite, y: finite });

export const LevelBlockSchema = z.object({
  block: id,
  x: finite,
  y: finite,
  /** Radians, clockwise (screen space, y down). */
  angle: finite.default(0),
});
export type LevelBlock = z.infer<typeof LevelBlockSchema>;

export const LevelEnemySchema = z.object({ type: id, x: finite, y: finite, angle: finite.default(0) });
export type LevelEnemy = z.infer<typeof LevelEnemySchema>;

export const TerrainSchema = z.object({
  x: finite,
  y: finite,
  width: positive,
  height: positive,
  angle: finite.default(0),
});
export type Terrain = z.infer<typeof TerrainSchema>;

/**
 * Shared format for hand-made and generated levels. All units are pixels,
 * y points down, positions are shape centres.
 */
export const LevelSchema = z
  .object({
    version: z.literal(1),
    id: z.string().min(1),
    name: z.string().min(1),
    /** 1..5 for campaign worlds, 0 for procedurally generated levels. */
    world: z.number().int().min(0).max(5),
    parScore: z.number().int().min(0),
    seed: z.number().int().optional(),
    bounds: z.object({ width: positive, height: positive }),
    /** Top surface of the implicit ground spanning the whole level. */
    groundY: finite,
    slingshot: point,
    pigs: z.array(id).min(1),
    blocks: z.array(LevelBlockSchema).default([]),
    enemies: z.array(LevelEnemySchema).min(1),
    terrain: z.array(TerrainSchema).default([]),
    water: z.object({ y: finite }).optional(),
  })
  .superRefine((lvl, ctx) => {
    const inside = (p: { x: number; y: number }) =>
      p.x >= 0 && p.x <= lvl.bounds.width && p.y >= 0 && p.y <= lvl.bounds.height;
    if (!inside(lvl.slingshot))
      ctx.addIssue({ code: 'custom', path: ['slingshot'], message: 'slingshot outside bounds' });
    if (lvl.groundY <= 0 || lvl.groundY > lvl.bounds.height)
      ctx.addIssue({ code: 'custom', path: ['groundY'], message: 'groundY outside bounds' });
    lvl.enemies.forEach((e, i) => {
      if (!inside(e)) ctx.addIssue({ code: 'custom', path: ['enemies', i], message: 'enemy outside bounds' });
    });
    lvl.blocks.forEach((b, i) => {
      if (!inside(b)) ctx.addIssue({ code: 'custom', path: ['blocks', i], message: 'block outside bounds' });
    });
  });
export type Level = z.infer<typeof LevelSchema>;
export type LevelInput = z.input<typeof LevelSchema>;

/** Format zod issues into one readable line per issue. */
export function formatZodError(error: z.ZodError): string {
  return error.issues.map((i) => `${i.path.join('.') || '<root>'}: ${i.message}`).join('; ');
}
