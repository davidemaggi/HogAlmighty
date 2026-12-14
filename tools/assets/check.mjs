import sharp from 'sharp';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { trim } from './sprites.mjs';
process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
const base = 'public/assets';
const catalog = JSON.parse(readFileSync(base + '/characters/characters.json'));
const prompts = JSON.parse(readFileSync('assets/prompts/characters.json'));
const sheets = JSON.parse(readFileSync('assets/prompts/sheets.json'));
const casts = new Map(Object.values(sheets).map((name) => [name, []]));
for (const name of casts.keys()) {
  assert(
    readFileSync('assets/style/' + name + '.png').equals(readFileSync('assets/raw/' + name + '.png')),
    name,
  );
}
const keys = Object.keys(prompts).filter((k) => k.includes('/'));
const layers = [],
  missing = [];
for (const [i, key] of keys.entries()) {
  const [id, state] = key.split('/');
  const item = catalog[id];
  const file = base + '/characters/' + key + '.png';
  if (!existsSync(file)) {
    missing.push(key);
    continue;
  }
  assert.equal('public' + item.states[state], file);
  if (sheets[id]) {
    const landscape = id === 'ox' || id === 'donkey';
    assert.deepEqual([item.width, item.height], landscape ? [384, 256] : [256, 384], key);
    assert.deepEqual(item.anchor, { x: 0.5, y: 1 }, key);
    assert.equal(item.physics.shape, 'capsule', key);
    assert(item.physics.width > 0 && item.physics.height > 0, key);
  }
  const { width, height, hasAlpha } = await sharp(file).metadata();
  assert.deepEqual([width, height, hasAlpha], [item.width, item.height, true]);
  const alpha = await sharp(file).extractChannel('alpha').raw().toBuffer();
  assert(alpha.includes(255) && alpha[0] === 0 && alpha[width - 1] === 0, key);
  if (item.anchor.y === 1)
    assert(
      alpha.subarray(-width).some((a) => a > 8),
      key + ' bottom padding',
    );
  const input = await sharp(file)
    .resize(112, 132, { fit: 'contain', background: '#00000000' })
    .png()
    .toBuffer();
  const target = casts.get(sheets[id]) ?? layers;
  const index = sheets[id]
    ? Object.keys(sheets)
        .filter((k) => sheets[k] === sheets[id])
        .indexOf(id) *
        3 +
      ['idle', 'damaged', 'defeated'].indexOf(state)
    : i;
  target.push({ input, left: (index % 6) * 118, top: Math.floor(index / 6) * 138 });
}
for (const [name, items] of casts) {
  if (process.argv.includes('--preview') && items.length) {
    await sharp({ create: { width: 708, height: 828, channels: 3, background: '#bfced9' } })
      .composite(items)
      .png()
      .toFile('assets/style/' + name + '-preview.png');
  }
  assert.equal(items.length, 36, name);
}
for (const name of ['results-win', 'results-lose']) {
  const { width, height, hasAlpha } = await sharp(base + '/backgrounds/' + name + '.png').metadata();
  assert.deepEqual([width, height, hasAlpha], [1920, 1080, false], name);
}
const scenery = [];
for (let i = 0; i < 5; i++) {
  const bg = sharp(base + '/backgrounds/world-' + (i + 1) + '.png');
  const { width, height } = await bg.metadata();
  assert.deepEqual([width, height], [1920, 1080]);
  layers.push({ input: await bg.resize(320).png().toBuffer(), left: 720, top: i * 190 });
  for (const [column, variant] of ['b', 'c'].entries()) {
    const file = `${base}/backgrounds/world-${i + 1}-${variant}.png`;
    const image = sharp(file);
    const meta = await image.metadata();
    assert.deepEqual([meta.format, meta.width, meta.height, meta.hasAlpha], ['png', 1920, 1080, false], file);
    assert(statSync(file).size < 1_500_000, file + ' exceeds 1.5 MB');
    if (process.argv.includes('--preview')) {
      scenery.push({ input: await image.resize(480).png().toBuffer(), left: column * 486, top: i * 276 });
    }
  }
}
if (scenery.length) {
  await sharp({ create: { width: 966, height: 1374, channels: 3, background: '#fff9ed' } })
    .composite(scenery)
    .png()
    .toFile('assets/style/scenery-preview.png');
}
const original = await sharp(await trim('assets/raw/slingshot.png'))
  .resize(320, 480, { fit: 'contain', position: 'bottom', background: '#00000000' })
  .raw()
  .toBuffer();
const parts = await Promise.all(
  ['back', 'front'].map((name) =>
    sharp(base + '/ui/slingshot-' + name + '.png')
      .raw()
      .toBuffer(),
  ),
);
assert(
  original.every((v, i) => v === parts[0][i] + parts[1][i]),
  'Slingshot mismatch',
);
if (process.argv.includes('--preview')) {
  for (const [file, x, y, size] of [
    ['ui/slingshot-back', 310, 837, 84],
    ['characters/pig-male/idle', 318, 830, 68],
    ['ui/slingshot-front', 310, 837, 84],
  ]) {
    layers.push({
      input: await sharp(base + '/' + file + '.png')
        .resize(size)
        .png()
        .toBuffer(),
      left: x,
      top: y,
    });
  }
  await sharp({ create: { width: 1040, height: 970, channels: 3, background: '#bfced9' } })
    .composite(layers)
    .png()
    .toFile('assets/style/preview.png');
}
console.log(keys.length - missing.length, 'sprites, 17 backgrounds and split slingshot checked');
assert.deepEqual(missing, []);

const blocks = JSON.parse(readFileSync(base + '/blocks/blocks.json'));
assert.equal(new Set(blocks.map((b) => b.id)).size, 32);
const tiles = [];
for (const [i, b] of blocks.entries()) {
  const { id, widthPx, heightPx, states } = b;
  assert.deepEqual(Object.keys(states).sort(), ['broken', 'damaged', 'intact'], id);
  const versions = new Set();
  for (const [j, key] of ['intact', 'damaged', 'broken'].entries()) {
    const file = 'public' + states[key];
    const { width, height, format } = await sharp(file).metadata();
    assert.deepEqual([width, height, format], [widthPx, heightPx, 'png'], file);
    versions.add((await sharp(file).raw().toBuffer()).toString('base64'));
    const group = Math.floor(i / 8);
    const left = (group % 2) * 810 + [8, 236, 354, 386, 418, 496, 644, 722][i % 8];
    const top = (Math.floor(group / 2) * 3 + j) * 230 + Math.floor((230 - height) / 2);
    tiles.push({ input: file, left, top });
  }
  assert.equal(versions.size, 3, id);
}
if (process.argv.includes('--preview')) {
  await sharp({ create: { width: 1620, height: 1380, channels: 3, background: '#344456' } })
    .composite(tiles)
    .png()
    .toFile('assets/style/blocks.png');
}
console.log(blocks.length, 'blocks and', tiles.length, 'textures checked');
