import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const zip = 'assets/vendor/kenney-physics/kenney_physics-assets.zip';
const root = 'public/assets/blocks';
const states = ['intact', 'damaged', 'broken'];
// Each triple indexes intact, chipped and shattered artwork in the original ZIP.
// The solid rectangular groups are ordered square, wide, long.
const sources = {
  wood: { rect: [10, 13, 45], triangle: [54, 5, 43], circle: [0, 6, 44] },
  stone: { rect: [11, 14, 46], triangle: [0, 6, 44], circle: [1, 7, 45] },
  glass: { rect: [12, 15, 47], triangle: [1, 7, 45], circle: [2, 8, 46] },
  metal: { rect: [11, 14, 49], triangle: [0, 6, 44], circle: [1, 7, 45] },
};
const shapes = [
  ['plank-long', 220, 24, 'rect', 2],
  ['plank-short', 110, 24, 'rect', 1],
  ['pillar', 24, 110, 'rect', 1],
  ['pillar-tall', 24, 220, 'rect', 2],
  ['block', 70, 70, 'rect', 0],
  ['wide', 140, 70, 'rect', 1],
  ['triangle', 70, 70, 'triangle', 0],
  ['ball', 70, 70, 'circle', 0],
];
const blocks = Object.keys(sources).flatMap((material) =>
  shapes.map(([suffix, widthPx, heightPx, shape, offset]) => {
    const id = material + '-' + suffix;
    return { id, material, widthPx, heightPx, shape, offset };
  }),
);
export const blockJobs = blocks.flatMap(({ id }) => states.map((state) => id + '/' + state));

export async function buildBlocks(jobs, force, failures) {
  mkdirSync(root, { recursive: true });
  const manifest = root + '/blocks.json';
  const previous = existsSync(manifest) ? readFileSync(manifest, 'utf8') : '';
  const entries = new Map((previous ? JSON.parse(previous) : []).map((b) => [b.id, b]));
  let written = 0;
  for (const { offset, ...block } of blocks) {
    const { id, material, widthPx, heightPx, shape } = block;
    for (const [index, state] of states.entries()) {
      const key = id + '/' + state;
      if (!jobs.includes(key)) continue;
      const file = root + '/' + id + '-' + state + '.png';
      const url = file.slice('public'.length);
      const paths = entries.get(id)?.states ?? {};
      if (!force && existsSync(file) && paths[state] === url) continue;
      try {
        const name = material[0].toUpperCase() + material.slice(1);
        const number = String(sources[material][shape][index] + offset).padStart(3, '0');
        const src = execFileSync('unzip', ['-p', zip, `PNG/${name} elements/element${name}${number}.png`]);
        const image = sharp(src);
        const { width, height } = await image.metadata();
        if (width === widthPx && height === heightPx) writeFileSync(file, src);
        else {
          if (heightPx > widthPx) image.rotate(90);
          await image.resize(widthPx, heightPx, { fit: 'fill' }).png({ compressionLevel: 9 }).toFile(file);
        }
        entries.set(id, { ...block, states: { ...paths, [state]: url } });
        written++;
      } catch (error) {
        failures.push(key);
        console.error(key, error.message);
      }
    }
  }
  const json = JSON.stringify(blocks.map(({ id }) => entries.get(id)).filter(Boolean), null, 2) + '\n';
  if (entries.size && json !== previous) writeFileSync(manifest, json);
  return written;
}
