import { beforeAll, describe, expect, it } from 'vitest';
import { createContentRegistry } from '../data/registry';
import { LevelSchema, type Level } from '../data/schemas';
import { setLogLevel } from '../util/logger';
import {
  castFor,
  generateLevel,
  generateValidLevel,
  checkReachability,
  checkStability,
  validateLevel,
} from './index';

beforeAll(() => setLogLevel('silent'));
const reg = createContentRegistry();

const base = (over: Partial<Level>): Level =>
  LevelSchema.parse({
    version: 1,
    id: 'fixture',
    name: 'Fixture',
    world: 0,
    parScore: 0,
    bounds: { width: 2400, height: 1200 },
    groundY: 1080,
    slingshot: { x: 320, y: 900 },
    pigs: ['pig'],
    blocks: [],
    enemies: [{ type: 'robed-man', x: 1500, y: 1040 }],
    ...over,
  });

describe('generateLevel', () => {
  it('is deterministic: same seed → identical level', () => {
    for (const seed of [1, 42, 0xdeadbeef]) {
      expect(generateLevel({ seed, difficulty: 0.5 }, reg)).toEqual(
        generateLevel({ seed, difficulty: 0.5 }, reg),
      );
    }
  });

  it('different seeds produce different levels', () => {
    const a = JSON.stringify(generateLevel({ seed: 1, difficulty: 0.5 }, reg));
    const b = JSON.stringify(generateLevel({ seed: 2, difficulty: 0.5 }, reg));
    expect(a).not.toBe(b);
  });

  it('produces schema-valid levels that only reference known content', () => {
    for (let seed = 0; seed < 50; seed++) {
      const lvl = generateLevel({ seed, difficulty: (seed % 10) / 9 }, reg);
      expect(LevelSchema.safeParse(lvl).success).toBe(true);
      for (const b of lvl.blocks) expect(reg.blocks.has(b.block)).toBe(true);
      for (const e of lvl.enemies) expect(reg.enemies.has(e.type)).toBe(true);
      for (const p of lvl.pigs) expect(reg.pigs.has(p)).toBe(true);
      expect(lvl.pigs.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('scales with difficulty', () => {
    const avg = (d: number, f: (l: Level) => number) =>
      Array.from({ length: 30 }, (_, s) => f(generateLevel({ seed: s, difficulty: d }, reg))).reduce(
        (a, b) => a + b,
      ) / 30;
    expect(avg(1, (l) => l.blocks.length)).toBeGreaterThan(avg(0, (l) => l.blocks.length));
  });
});

describe('validator', () => {
  it('accepts a resting structure', async () => {
    const lvl = base({
      blocks: [
        { block: 'wood-block', x: 1500, y: 1045, angle: 0 },
        { block: 'wood-block', x: 1500, y: 975, angle: 0 },
      ],
      enemies: [{ type: 'robed-man', x: 1500, y: 900, angle: 0 }],
    });
    const report = await validateLevel(lvl, reg);
    expect(report.problems).toEqual([]);
    expect(report.ok).toBe(true);
  });

  it('rejects structures that collapse on their own', async () => {
    const lvl = base({
      blocks: [
        // a long plank balanced on its tip of a single pillar, far off-centre
        { block: 'wood-pillar', x: 1500, y: 1025, angle: 0 },
        { block: 'wood-plank-long', x: 1590, y: 958, angle: 0 },
      ],
    });
    const report = await checkStability(lvl, reg);
    expect(report.ok).toBe(false);
    expect(report.maxDisplacement + report.maxRotation * 100).toBeGreaterThan(6);
  });

  it('rejects floating blocks', async () => {
    const lvl = base({ blocks: [{ block: 'stone-block', x: 1700, y: 600, angle: 0 }] });
    expect((await checkStability(lvl, reg)).ok).toBe(false);
  });

  it('flags enemies hidden behind static terrain as unreachable', () => {
    const hidden = base({
      enemies: [{ type: 'robed-man', x: 1500, y: 1040, angle: 0 }],
      // a tall wall plus a roof: no ballistic path can reach the pocket
      terrain: [
        { x: 1400, y: 680, width: 40, height: 800, angle: 0 },
        { x: 1550, y: 960, width: 400, height: 30, angle: 0 },
      ],
    });
    const r = checkReachability(hidden, reg);
    expect(r.ok).toBe(false);
    expect(r.enemies[0]!.reachable).toBe(false);
  });

  it('flags enemies out of launch range', () => {
    const far = base({
      bounds: { width: 9000, height: 1200 },
      enemies: [{ type: 'robed-man', x: 8800, y: 1040, angle: 0 }],
    });
    expect(checkReachability(far, reg).ok).toBe(false);
  });

  it('generateValidLevel is deterministic and passes validation', async () => {
    for (const seed of [7, 99, 2024]) {
      const a = await generateValidLevel({ seed, difficulty: 0.6 }, reg);
      const b = await generateValidLevel({ seed, difficulty: 0.6 }, reg);
      expect(a).toEqual(b);
      expect((await validateLevel(a, reg)).ok).toBe(true);
    }
  });

  it('most raw generated levels are already valid (generator quality)', async () => {
    let ok = 0;
    const n = 20;
    for (let seed = 100; seed < 100 + n; seed++) {
      if ((await validateLevel(generateLevel({ seed, difficulty: (seed % 5) / 4 }, reg), reg)).ok) ok++;
    }
    expect(ok / n).toBeGreaterThanOrEqual(0.8);
  });
});

describe('season casts', () => {
  it('only reference enemies the catalog knows', () => {
    for (const world of [0, 1, 2, 3, 4, 5])
      for (const { id } of castFor(world, 0.5))
        expect(reg.enemies.has(id), `${id} (world ${world})`).toBe(true);
  });

  it('put each season cast in its levels', () => {
    const seen = new Set<string>();
    for (let s = 1; s <= 10; s++)
      for (const e of generateLevel({ seed: s, difficulty: 0.6, world: 5 }, reg).enemies) seen.add(e.type);
    expect([...seen].some((id) => ['ox', 'donkey', 'magi-melchior', 'magi-caspar'].includes(id))).toBe(true);
  });

  it('draws characters without art as their stand-in', () => {
    const withArt = createContentRegistry({ availableArt: ['robed-man', 'robed-woman', 'cherub', 'pope'] });
    expect(withArt.enemies.get('pope')?.characterId).toBe('pope');
    expect(withArt.enemies.get('cardinal')?.characterId).toBe('robed-man');
    expect(withArt.enemies.get('nun')?.characterId).toBe('robed-woman');
    // Without the art list (headless), every enemy keeps its own character.
    expect(reg.enemies.get('cardinal')?.characterId).toBe('cardinal');
  });
});

describe('richness', () => {
  it('builds more scenery on rich days with the same seeds', () => {
    const reg = createContentRegistry();
    const count = (richness: number) =>
      Array.from({ length: 12 }, (_, i) =>
        generateLevel({ seed: 900 + i, difficulty: 0.5, world: 2, richness }, reg),
      ).reduce((n, l) => n + l.blocks.length, 0);
    expect(count(1)).toBeGreaterThan(count(0.1) * 1.3);
  });
});
