#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { blockJobs, buildBlocks } from './blocks.mjs';
import sharp from 'sharp';
import { sprite, trim } from './sprites.mjs';

process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
const {
  values: { only, force, prompt },
} = parseArgs({
  options: { only: { type: 'string' }, force: { type: 'boolean' }, prompt: { type: 'boolean' } },
});
const readJSON = (path) => JSON.parse(readFileSync(path, 'utf8'));
const { template, ...characters } = readJSON('assets/prompts/characters.json');
const sheets = readJSON('assets/prompts/sheets.json');
const prompts = { ...characters, ...readJSON('assets/prompts/scenery.json') };
const jobs = Object.keys(prompts).filter((key) => !only || key === only || key.startsWith(only + '/'));
const selectedBlocks = prompt
  ? []
  : blockJobs.filter((key) => !only || only === 'blocks' || only === key || key.startsWith(only + '/'));
if (!jobs.length && !selectedBlocks.length) throw Error('Unknown asset: ' + only);
const base = 'public/assets/characters';
const manifest = base + '/characters.json';
const catalog = existsSync(manifest) ? readJSON(manifest) : {};
const failures = [];
let written = 0;
let catalogChanged = false;

// Keep the same order for incremental exports and clean builds.
function saveCatalog() {
  const ordered = {};
  for (const key of Object.keys(characters)) {
    const [id, state] = key.split('/');
    const item = catalog[id];
    if (!item?.states[state]) continue;
    ordered[id] ??= { ...item, states: {} };
    ordered[id].states[state] = item.states[state];
  }
  // Keep any additional entries supplied outside this prompt set.
  for (const [id, item] of Object.entries(catalog)) {
    if (ordered[id]) Object.assign(ordered[id].states, item.states);
    else ordered[id] = item;
  }
  writeFileSync(manifest, JSON.stringify(ordered, null, 2) + '\n');
}

async function slingshot(raw, files) {
  const {
    data,
    info: { width, height },
  } = await sharp(await trim(raw))
    .resize(320, 480, { fit: 'contain', position: 'bottom', background: '#00000000' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const layers = [Buffer.alloc(data.length), Buffer.alloc(data.length)];
  // Put the right fork in front and keep the trunk behind the pig.
  for (let i = 0; i < width * height; i++) {
    const front = i % width >= width / 2 && Math.floor(i / width) < height * 0.56;
    data.copy(layers[Number(front)], 4 * i, 4 * i, 4 * i + 4);
  }
  for (const [index, file] of files.entries()) {
    if (force || !existsSync(file))
      await sharp(layers[index], { raw: { width, height, channels: 4 } })
        .png({ compressionLevel: 9 })
        .toFile(file);
  }
}

for (const key of jobs) {
  try {
    const sheet = key === 'style-reference' || key.startsWith('cast-');
    const world = key.startsWith('world-') || key.startsWith('results-');
    const sling = key === 'slingshot';
    const raw = 'assets/raw/' + key + '.png';
    const files = sling
      ? ['back', 'front'].map((layer) => 'public/assets/ui/slingshot-' + layer + '.png')
      : [
          sheet
            ? `assets/style/${key}.png`
            : (world ? 'public/assets/backgrounds' : base) + '/' + key + '.png',
        ];
    const out = files[0];
    const [id, state] = key.split('/');
    const request = {
      raw,
      reference: key === 'style-reference' ? null : `assets/style/${sheets[id] ?? 'style-reference'}.png`,
      transparent_background: !sheet && !world,
      prompt: state ? template.replace('{subject}', prompts[key]) : prompts[key],
    };
    if (prompt) {
      console.log(JSON.stringify(request));
      continue;
    }
    if (!force && files.every((file) => existsSync(file)) && (!state || catalog[id]?.states[state])) continue;
    if (!existsSync(raw)) throw Error('Missing built-in generation input: ' + JSON.stringify(request));
    mkdirSync(dirname(out), { recursive: true });
    if (sheet) copyFileSync(raw, out);
    else if (world)
      await sharp(raw)
        .resize(1920, 1080, { fit: 'cover' })
        .removeAlpha()
        .png({ compressionLevel: 9, palette: true, colours: 256, dither: 0.35 })
        .toFile(out);
    else if (sling) await slingshot(raw, files);
    else {
      const { png, entry } = await sprite(raw, id);
      writeFileSync(out, png);
      if (!catalog[id] || state === 'idle') catalog[id] = { ...entry, states: catalog[id]?.states ?? {} };
      catalog[id].states[state] = out.slice('public'.length);
      catalogChanged = true;
    }
    written++;
  } catch (error) {
    failures.push(key);
    console.error(key, error.message);
  }
}
if (catalogChanged) saveCatalog();
if (selectedBlocks.length) written += await buildBlocks(selectedBlocks, force, failures);
if (!prompt)
  console.log({
    written,
    skipped: jobs.length + selectedBlocks.length - written - failures.length,
    failures,
  });
if (failures.length) process.exitCode = 1;
