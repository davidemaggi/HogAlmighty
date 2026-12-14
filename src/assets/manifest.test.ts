import { describe, expect, it } from 'vitest';
import characters from './__fixtures__/characters.json';
import charactersMixed from './__fixtures__/characters-mixed.json';
import blocks from './__fixtures__/blocks.json';
import { blockTextureChain, buildAssetManifest, characterTextureChain, pickTexture, placeholderKey } from '.';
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

  it('scales art-space physics hints to game size and strips the leading slash', () => {
    const m = buildAssetManifest({ characters });
    const pig = m.characters.get('pig-male');
    expect(pig?.width).toBeCloseTo(48);
    expect(pig?.hint.shape === 'circle' && pig.hint.radius).toBeCloseTo((105 * 48) / 256);
    expect(m.images).toContainEqual({ key: 'char:pig-male:idle', url: 'assets/characters/pig-male/idle.png' });
    expect(m.registryOverrides.characterHints?.['pig-male']).toEqual(pig?.hint);
  });

  it('drops invalid entries individually and keeps unknown (optional) ids at their own size', () => {
    const m = buildAssetManifest({ characters: charactersMixed });
    expect(m.characters.get('cherub')?.states).toEqual([]); // invalid entry → default
    expect(m.warnings.some((w) => w.includes('"cherub"'))).toBe(true);
    const man = m.characters.get('robed-man');
    expect(man?.hint).toEqual({ shape: 'capsule', width: 160 * (44 / 200), height: 380 * (44 / 200) });
    expect(m.characters.get('boss-magi')?.hint).toEqual({ shape: 'circle', radius: 120 });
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
