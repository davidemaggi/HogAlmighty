// Original scores and synthesis, released under CC0 1.0. No external samples.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const rate = 44100;
const tau = Math.PI * 2;
const dir = fileURLToPath(new URL('../../public/assets/audio/', import.meta.url));
mkdirSync(dir, { recursive: true });

// Each string is a bar of scale degrees. A dash sustains the previous note.
const scores = {
  menu: {
    tonic: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    bpm: 96,
    bass: '1645255116434251',
    tune: [
      '3-5-8-75',
      '6-3-1-23',
      '4-6-5-43',
      '2---5-67',
      '6-4-2-34',
      '5-2-7-65',
      '2-345-72',
      '3---1---',
      '8-7-5-35',
      '6-8-9-86',
      '4-6-8-76',
      '5---3-23',
      '4-3-4-68',
      '9-8-6-42',
      '5-432-72',
      '1---.---',
    ],
  },
  game: {
    tonic: 62,
    scale: [0, 2, 3, 5, 7, 9, 10],
    bpm: 120,
    bass: '174151711734475134671751',
    tune: [
      '1-35-4',
      '2-7-52',
      '4-64-2',
      '3--1--',
      '2-45-7',
      '8-53-1',
      '2-4327',
      '1--.35',
      '8-78-5',
      '7-52-4',
      '5-37-5',
      '6--4--',
      '8-64-2',
      '7-54-2',
      '5-7245',
      '3--1--',
      '5-37-8',
      '6-84-5',
      '6-43-1',
      '2--7--',
      '8-53-1',
      '2-47-5',
      '2-5427',
      '1--.35',
    ],
  },
};

function render(id, score) {
  const { tonic, scale, bpm, bass, tune } = score;
  const beat = 30 / bpm,
    bar = tune[0].length;
  const frames = Math.round(tune.length * bar * beat * rate);
  const mix = new Float32Array(frames * 2);
  function note(at, degree, steps, level, pan, voice) {
    const n = degree - 1;
    const midi = tonic + scale[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7);
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const start = Math.round(at * beat * rate);
    const organ = voice === 'organ',
      drum = voice === 'drum';
    const duration = drum ? 0.24 : steps * beat + (organ ? 0.1 : 0.23);
    const left = Math.sqrt(1 - pan),
      right = Math.sqrt(1 + pan);
    for (let i = 0; i < duration * rate; i++) {
      const t = i / rate,
        p = tau * hz * t;
      let v;
      if (drum) {
        v = Math.sin(tau * (87 * t + 1.6 * (1 - Math.exp(-45 * t)))) * Math.exp(-20 * t);
      } else if (organ) {
        const q = p + 0.045 * Math.sin(tau * 4.8 * t);
        v = (Math.sin(q) + 0.26 * Math.sin(2 * q) + 0.15 * Math.sin(3 * q)) * Math.min(1, t / 0.042);
      } else {
        // Paired strings with a slightly detuned course and faster decay in the upper partials.
        v =
          (Math.sin(p) +
            0.55 * Math.sin(1.002 * p) +
            Math.exp(-4 * t) *
              (0.55 * Math.sin(2 * p) + 0.32 * Math.sin(3.002 * p) + 0.11 * Math.sin(5.01 * p))) *
          Math.exp(-3.7 * t) *
          Math.min(1, t / 0.003);
      }
      const k = 2 * ((i + start) % frames);
      const value = v * level * Math.min(1, (duration - t) / (organ ? 0.13 : 0.06));
      mix[k] += value * left;
      mix[k + 1] += value * right;
    }
  }
  for (const [b, phrase] of tune.entries()) {
    const at = b * bar,
      root = Number(bass[b]);
    const variation = Math.floor(b / 8);
    const down = root > 4 ? root - 14 : root - 7;
    note(at, down - 7, bar / 2, 0.48, -0.05, 'bass');
    note(at + bar / 2, down - 3, bar / 2, 0.31, 0.08, 'bass');
    for (const d of [0, 2, 4]) note(at, down + d, bar, 0.074, 0.28, 'organ');
    for (let j = 1; j < bar; j += 2) {
      note(at + j + 0.025, down + [4, 7, 9, 7][(j - 1) / 2], 1.3, 0.19, -0.52, 'lute');
    }
    if (id === 'game' || variation === 1) {
      note(at, 1, 1, 0.45, 0, 'drum');
      note(at + bar / 2, 1, 1, 0.24, 0, 'drum');
    }
    for (const m of phrase.matchAll(/([1-9])-*/g)) {
      const d = Number(m[1]),
        len = m[0].length;
      const start = at + m.index;
      note(start, d, len, 0.39, 0.19, 'lute');
      if (variation === 1 || len >= 3) note(start, d, len, 0.18, -0.18, 'organ');
      if (variation === 2 && m.index === 0) note(start + 0.02, d - 2, len, 0.14, 0.46, 'lute');
    }
  }
  // Circular room reflections preserve note tails across the loop boundary.
  const dry = mix.slice();
  for (const [delay, gain] of [
    [0.037, 0.158],
    [0.076, 0.112],
    [0.133, 0.07],
    [0.237, 0.06],
    [0.352, 0.035],
  ]) {
    const shift = Math.round(rate * delay) * 2;
    for (let i = 0; i < mix.length; i++) mix[(i + shift) % mix.length] += dry[i ^ 1] * gain;
  }
  let peak = 0;
  for (const v of mix) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < mix.length; i++) mix[i] *= 0.65 / peak;
  return mix;
}

for (const [id, score] of Object.entries(scores)) {
  if (id === 'menu' && !process.argv.includes('--menu')) continue;
  const path = dir + 'music-' + id + '.mp3';
  if (existsSync(path) && !process.argv.includes('--force')) continue;
  const samples = render(id, score);
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'f32le',
      '-ar',
      String(rate),
      '-ac',
      '2',
      '-i',
      'pipe:0',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '160k',
      '-metadata',
      'copyright=CC0 1.0',
      path,
    ],
    { input: Buffer.from(samples.buffer) },
  );
  console.log(id, samples.length / (rate * 2), 'seconds');
}
