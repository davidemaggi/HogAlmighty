import sharp from 'sharp';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { trim } from './sprites.mjs';
process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
const base = 'public/assets';
const catalog = JSON.parse(readFileSync(base + '/characters/characters.json'));
const prompts = JSON.parse(readFileSync('assets/prompts/characters.json'));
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
  layers.push({ input, left: (i % 6) * 118, top: Math.floor(i / 6) * 138 });
}
for (let i = 0; i < 5; i++) {
  const bg = sharp(base + '/backgrounds/world-' + (i + 1) + '.png');
  const { width, height } = await bg.metadata();
  assert.deepEqual([width, height], [1920, 1080]);
  layers.push({ input: await bg.resize(320).png().toBuffer(), left: 720, top: i * 190 });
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
console.log(keys.length - missing.length, 'sprites, 5 backgrounds and split slingshot checked');
assert.deepEqual(missing, []);
