import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import sharp from 'sharp'

process.chdir(fileURLToPath(new URL('../../', import.meta.url)))
const { values: { only, force } } = parseArgs({
  options: { only: { type: 'string' }, force: { type: 'boolean' } }
})
const readJSON = path => JSON.parse(readFileSync(path, 'utf8'))
const { template, ...prompts } = readJSON('assets/prompts/characters.json')
const jobs = Object.keys(prompts).filter(key => !only || key === only || key.startsWith(only + '/'))
if (!jobs.length) throw Error('Unknown asset: ' + only)
const base = 'public/assets/characters'
const manifest = base + '/characters.json'
const catalog = existsSync(manifest) ? readJSON(manifest) : {}
const failures = []
let written = 0

// Use coverage-weighted area for a circle that discounts ears and tail.
async function measure(image) {
  const { data, info: { width, height } } = await image.extractChannel('alpha').raw().toBuffer({ resolveWithObject: true })
  let area = 0, x = 0, y = 0
  for (let i = 0; i < data.length; i++) {
    const weight = data[i] / 255
    area += weight
    x += (i % width + 0.5) * weight
    y += (Math.floor(i / width) + 0.5) * weight
  }
  if (!area || area >= width * height || !data.includes(255)) throw Error('Invalid alpha')
  return { x: x / area, y: y / area, radius: Math.round(Math.sqrt(area / Math.PI)) }
}

async function makePig(raw, out) {
  const source = sharp(raw)
  if (!(await source.metadata()).hasAlpha) throw Error('Missing transparency')
  const trimmed = await source.trim({ background: '#00000000', threshold: 8 }).png().toBuffer()
  const { x, y } = await measure(sharp(trimmed))
  const { width, height } = await sharp(trimmed).metadata()
  const scale = 125 / Math.max(x, width - x, y, height - y)
  const w = Math.round(width * scale), h = Math.round(height * scale)
  const left = Math.round(128 - x * scale), top = Math.round(128 - y * scale)
  const png = await sharp(trimmed).resize(w, h, { fit: 'fill' })
    .extend({ left, top, right: 256 - w - left, bottom: 256 - h - top, background: '#00000000' })
    .png({ compressionLevel: 9 }).toBuffer()
  const result = await measure(sharp(png))
  if (Math.hypot(result.x - 128, result.y - 128) > 1) throw Error('Off-center pig')
  writeFileSync(out, png)
  return { shape: 'circle', radius: result.radius }
}

for (const key of jobs) {
  try {
    const sheet = key === 'style-reference'
    const raw = 'assets/raw/' + key + '.png'
    const out = sheet ? 'assets/style/style-reference.png' : base + '/' + key + '.png'
    const [id, state] = key.split('/')
    if (!force && existsSync(out) && (sheet || catalog[id]?.states[state])) continue
    if (!existsSync(raw)) {
      const prompt = sheet ? prompts[key] : template.replace('{subject}', prompts[key])
      throw Error('Generate ' + raw + (sheet ? '' : ' using assets/style/style-reference.png with transparent alpha') + '\n' + prompt)
    }
    mkdirSync(dirname(out), { recursive: true })
    if (sheet) copyFileSync(raw, out)
    else {
      const physics = await makePig(raw, out)
      const entry = catalog[id] ??= { width: 256, height: 256, anchor: { x: 0.5, y: 0.5 }, physics, states: {} }
      if (state === 'idle') entry.physics = physics
      entry.states[state] = out.slice('public'.length)
      writeFileSync(manifest, JSON.stringify(catalog, null, 2) + '\n')
    }
    written++
  } catch (error) {
    failures.push(key)
    console.error(key, error.message)
  }
}
console.log({ written, skipped: jobs.length - written - failures.length, failures })
if (failures.length) process.exitCode = 1
