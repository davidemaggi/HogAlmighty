import sharp from 'sharp';

const clear = '#00000000';
// Same logical canvas sizes as the simulation defaults, independent of texture density.
const sizes = {
  'pig-male': [48, 48],
  'pig-female': [48, 48],
  hog: [54, 54],
  boar: [66, 66],
  'robed-man': [44, 84],
  'robed-woman': [42, 80],
  cherub: [44, 44],
  'boss-angel': [90, 120],
  'boss-joseph': [70, 130],
  'boss-mary': [70, 130],
  'boss-jesus': [70, 130],
  'boss-god': [160, 180],
};

// Ignore faint alpha noise while preserving antialiasing and detached halos.
export async function trim(file) {
  const image = sharp(file);
  if (!(await image.metadata()).hasAlpha) throw Error('Missing alpha');
  const {
    data,
    info: { width, height },
  } = await image.toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  let left = width,
    top = height,
    right = -1,
    bottom = -1;
  for (let i = 0; i < width * height; i++) {
    const a = 4 * i + 3;
    if (data[a] >= 248) data[a] = 255;
    if (data[a] < 32) {
      data[a] = 0;
      continue;
    }
    const x = i % width,
      y = Math.floor(i / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (right < left || (!left && !top && right === width - 1 && bottom === height - 1))
    throw Error('Check alpha bounds');
  return sharp(data, { raw: { width, height, channels: 4 } })
    .extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
    .png()
    .toBuffer();
}

async function measure(png) {
  const {
    data,
    info: { width, height },
  } = await sharp(png).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
  let area = 0,
    x = 0,
    y = 0,
    rows = 0;
  for (let j = 0; j < height; j++) {
    let filled = 0;
    for (let i = 0; i < width; i++) {
      const weight = data[j * width + i] / 255;
      filled += weight;
      x += (i + 0.5) * weight;
      y += (j + 0.5) * weight;
    }
    if (filled > 1) rows++;
    area += filled;
  }
  if (!area || !data.includes(255) || !data.includes(0)) throw Error('Invalid alpha');
  return { x: x / area, y: y / area, area, rows, width, height };
}

export async function sprite(file, id) {
  const [gameW, gameH] = sizes[id];
  const pig = gameW === gameH && id !== 'cherub';
  const width = id.startsWith('boss-') ? 512 : 256,
    height = pig ? 256 : width * 1.5;
  const cropped = await trim(file);
  const m = await measure(cropped);
  const scale = pig
    ? 125 / Math.max(m.x, m.width - m.x, m.y, m.height - m.y)
    : Math.min((width - 4) / m.width, (height - 4) / m.height);
  const w = Math.round(m.width * scale),
    h = Math.round(m.height * scale);
  const left = Math.round(pig ? 128 - m.x * scale : (width - w) / 2),
    top = pig ? Math.round(128 - m.y * scale) : height - h;
  const png = await sharp(cropped)
    .resize(w, h, { fit: 'fill' })
    .extend({ left, top, right: width - w - left, bottom: height - h - top, background: clear })
    .png({ compressionLevel: 9 })
    .toBuffer();
  const a = await measure(png);
  if (pig && Math.hypot(a.x - 128, a.y - 128) > 1) throw Error('Off-center pig');
  // Equivalent-area circle. For capsules use mean occupied row width to discount wings and outstretched arms.
  const circle = pig || id === 'cherub' || id === 'boss-god';
  const radius = Math.sqrt(a.area / Math.PI);
  const mean = a.area / a.rows;
  const physics = circle
    ? { shape: 'circle', radius: Math.round((radius * gameW) / width) }
    : {
        shape: 'capsule',
        width: Math.round((mean * gameH) / height),
        height: Math.round((a.rows * gameH) / height),
      };
  return { png, entry: { width, height, anchor: { x: 0.5, y: pig ? 0.5 : 1 }, physics } };
}
