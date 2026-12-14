import { describe, expect, it } from 'vitest';
import characters from './__fixtures__/characters.json';
import charactersMixed from './__fixtures__/characters-mixed.json';
import blocks from './__fixtures__/blocks.json';
import { anchorOffset, pickBackground, blockTextureChain, buildAssetManifest, characterTextureChain, pickTexture, placeholderKey } from '.';
import { createContentRegistry } from '../core/data/registry';
import { setLogLevel } from '../core/util/logger';
import { createSimulation } from '../core/headless';
import day0101 from '../levels/day-01-01.json';

setLogLevel('error');

describe('asset manifest', () => {
  it('works with no asset files at all', () => {
    const m = buildAssetManifest({});
    expect(m.warnings.length).toBe(2);
    expect(m.characters.get('pig-male')?.hint).toEqual({ shape: 'circle', radius: 22 });
    // Backgrounds + slingshot are still attempted (and fall back if missing).
    expect(m.images.map((i) => i.key)).toContain('bg:world-1');
    expect(m.images.map((i) => i.key)).toContain('ui:slingshot-front');
  });

  it('uses game-pixel physics hints as-is and scales textures uniformly to game size', () => {
    const m = buildAssetManifest({ characters });
    const pig = m.characters.get('pig-male');
    expect(pig?.hint).toEqual(characters['pig-male'].physics);
    expect(pig?.width).toBeCloseTo(48); // 256 px texture drawn at the logical 48 px
    expect(pig?.height).toBeCloseTo(48);
    expect(m.images).toContainEqual({ key: 'char:pig-male:idle', url: 'assets/characters/pig-male/idle.png' });
    expect(m.registryOverrides.characterHints?.['pig-male']).toEqual(pig?.hint);
  });

  it('drops invalid entries individually and pins bottom-anchored art to the hitbox', () => {
    const m = buildAssetManifest({ characters: charactersMixed });
    expect(m.characters.get('cherub')?.states).toEqual([]); // invalid entry → default
    expect(m.warnings.some((w) => w.includes('"cherub"'))).toBe(true);
    const man = m.characters.get('robed-man')!;
    expect(man.hint).toEqual({ shape: 'capsule', width: 28, height: 80 });
    // Capsules scale by height: 384 px → 84 px, aspect preserved.
    expect(man.height).toBeCloseTo(84);
    expect(man.width).toBeCloseTo(56);
    expect(anchorOffset(man)).toEqual({ x: 0, y: 40 });
    // Unknown optional ids: hitbox ≈ 85% of the drawn height.
    expect(m.characters.get('boss-magi')?.height).toBeCloseTo(102 / 0.85);
  });

  it('validates blocks.json per entry and rejects unknown materials', () => {
    const m = buildAssetManifest({ blocks });
    expect(m.blocks.map((b) => b.id)).toEqual(['wood-plank-long', 'stone-block']);
    expect(m.warnings.some((w) => w.includes('#2'))).toBe(true);
    expect(m.warnings.some((w) => w.includes('gold'))).toBe(true);
    expect(m.images).toContainEqual({ key: 'block:wood-plank-long:damaged', url: 'assets/blocks/wood-plank-long/damaged.png' });
    expect(buildAssetManifest({ blocks: blocks.blocks }).blocks).toHaveLength(2);
  });

  it('never throws on garbage', () => {
    for (const junk of [null, 42, 'x', [1, 2], { blocks: 'no' }]) {
      expect(() => buildAssetManifest({ characters: junk, blocks: junk })).not.toThrow();
    }
  });

  it('feeds a registry that the simulation accepts', async () => {
    const m = buildAssetManifest({ characters, blocks });
    const registry = createContentRegistry(m.registryOverrides);
    const sim = await createSimulation(day0101, { registry });
    expect(sim.enemiesAlive()).toBe(2);
    sim.destroy();
  });

  it('falls back through texture chains', () => {
    const chain = characterTextureChain('boar', 'damaged');
    expect(chain).toEqual(['char:boar:damaged', 'char:boar:idle', placeholderKey('char:boar:damaged')]);
    expect(pickTexture(chain, (k) => k === 'char:boar:idle')).toBe('char:boar:idle');
    expect(pickTexture(blockTextureChain('glass-block', 'broken'), () => false)).toBe('ph:block:glass-block:broken');
  });
});

describe('season background variants', () => {
  it('loads the variants and picks one per level, falling back to what exists', () => {
    const urls = buildAssetManifest({ characters, blocks }).images.map((i) => i.url);
    expect(urls).toContain('assets/backgrounds/world-3-b.png');
    expect(urls).toContain('assets/backgrounds/world-3-c.png');

    const all = () => true;
    const ids = Array.from({ length: 40 }, (_, i) => `day-${i}`);
    const picked = new Set(ids.map((id) => pickBackground(2, id, all)));
    expect(picked).toEqual(new Set(['bg:world-2', 'bg:world-2-b', 'bg:world-2-c']));
    expect(pickBackground(2, 'day-7', all)).toBe(pickBackground(2, 'day-7', all));

    expect(pickBackground(2, 'day-7', (k) => k === 'bg:world-2')).toBe('bg:world-2');
    expect(pickBackground(2, 'day-7', () => false)).toBeUndefined();
  });
});
