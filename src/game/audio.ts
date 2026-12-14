import type { SettingsStore } from '../core/persistence';
import { createLogger } from '../core/util/logger';
import { ASSET_ROOT } from '../assets';

/**
 * Sound effects and music. Everything is synthesised with Web Audio, so the game has sound with
 * no files at all. If a file named after a sound exists in `assets/audio/` (`<id>.mp3`, `.ogg`
 * or `.wav`), it replaces the synthesised version. Music tracks are `music-menu` and `music-game`.
 *
 * Browsers only allow audio after a user gesture: the context is created on the first click/key.
 */

const log = createLogger('audio');

export type SoundId =
  'stretch' | 'launch' | 'grunt' | 'hit' | 'break' | 'enemy' | 'boom' | 'alleluia' | 'win' | 'lose';
export type MusicId = 'menu' | 'game';

const SOUND_IDS: readonly SoundId[] = [
  'stretch',
  'launch',
  'grunt',
  'hit',
  'break',
  'enemy',
  'boom',
  'alleluia',
  'win',
  'lose',
];
const MUSIC_IDS: readonly MusicId[] = ['menu', 'game'];
const EXTENSIONS = ['mp3', 'ogg', 'wav'];
/** Recorded music through the music bus ends up about as loud as the synth track at this gain. */
const FILE_MUSIC_GAIN = 2.2;

export interface PlayOptions {
  /** 0..1, meaning depends on the sound (pull strength, impact size). */
  intensity?: number;
  /** Material id for `break`. */
  material?: string;
}

/** Small deterministic PRNG for sound variation (gameplay RNG is untouched). */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const midi = (n: number): number => 440 * 2 ** ((n - 69) / 12);

class AudioDirector {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private noise!: AudioBuffer;
  private readonly files = new Map<string, AudioBuffer>();
  private readonly rand = lcg(0x5eed);
  private wantedMusic: MusicId | null = null;
  private playingMusic: MusicId | null = null;
  private fileMusic: AudioBufferSourceNode | null = null;
  private sequencer: Sequencer | null = null;
  private readonly lastPlayed = new Map<SoundId, number>();
  private unlockedAt = -1;
  private readonly unlockListeners = new Set<() => void>();

  constructor(private readonly store: SettingsStore | null) {}

  get enabled(): boolean {
    return this.store?.audio ?? true;
  }

  /** True once a user gesture has created the audio context (browsers block sound before that). */
  get unlocked(): boolean {
    return this.ctx !== null;
  }

  /** True during the gesture that unlocked audio (so a speaker tap then means "on", not "toggle"). */
  get justUnlocked(): boolean {
    return this.unlockedAt >= 0 && performance.now() - this.unlockedAt < 700;
  }

  /** Runs `cb` once audio is unlocked (immediately if it already is). Returns an unsubscribe. */
  onUnlock(cb: () => void): () => void {
    if (this.unlocked) {
      cb();
      return () => undefined;
    }
    this.unlockListeners.add(cb);
    return () => this.unlockListeners.delete(cb);
  }

  setEnabled(on: boolean): void {
    this.store?.setAudio(on);
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.05);
    if (on) this.music(this.wantedMusic);
  }

  /** Create/resume the context. Must run inside a user gesture. */
  unlock(): void {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch (err) {
        log.warn('Web Audio unavailable', err);
        return;
      }
      const ctx = this.ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = this.enabled ? 0.9 : 0;
      this.master.connect(comp);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.8;
      this.sfxBus.connect(this.master);
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.32;
      this.musicBus.connect(this.master);
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      const r = lcg(7);
      for (let i = 0; i < data.length; i++) data[i] = r() * 2 - 1;
      this.unlockedAt = performance.now();
      for (const cb of this.unlockListeners) cb();
      this.unlockListeners.clear();
      void this.loadFiles().then(() => {
        // A music file may have arrived after the synth track started.
        const m = this.playingMusic;
        if (m && this.files.has(`music-${m}`)) {
          this.playingMusic = null;
          this.music(m);
        }
      });
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined);
    this.music(this.wantedMusic);
  }

  /** Pause everything while the tab/app is in the background (phones keep playing otherwise). */
  setHidden(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend().catch(() => undefined);
    else void this.ctx.resume().catch(() => undefined);
  }

  play(id: SoundId, opts: PlayOptions = {}): void {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || ctx.state !== 'running') return;
    // Avoid machine-gun repeats of the same sound.
    const now = ctx.currentTime;
    const minGap = id === 'hit' || id === 'break' ? 0.06 : id === 'stretch' ? 0.09 : 0.02;
    if (now - (this.lastPlayed.get(id) ?? -1) < minGap) return;
    this.lastPlayed.set(id, now);

    if (this.playFile(id, now)) return;
    const t = now + 0.005;
    const k = Math.max(0, Math.min(1, opts.intensity ?? 0.5));
    switch (id) {
      case 'stretch':
        return this.stretch(t, k);
      case 'launch':
        return this.launch(t, k);
      case 'grunt':
        return this.grunt(t);
      case 'hit':
        return this.hit(t, k);
      case 'break':
        return this.breakSound(t, opts.material);
      case 'enemy':
        return this.choir(t, [67, 71, 74], 'a', 0.55, 0.12);
      case 'boom':
        return this.boom(t);
      case 'alleluia':
        return this.alleluia(t);
      case 'win':
        return this.win(t);
      case 'lose':
        return this.lose(t);
    }
  }

  private playFile(id: SoundId, at: number): boolean {
    const file = this.files.get(id);
    if (!file) return false;
    const src = this.ctx!.createBufferSource();
    src.buffer = file;
    if (id === 'grunt') src.playbackRate.value = 0.9 + this.rand() * 0.25;
    src.connect(this.sfxBus);
    src.start(at);
    return true;
  }

  /** Switch background music (null = silence). Safe to call before unlock. */
  music(id: MusicId | null): void {
    this.wantedMusic = id;
    const ctx = this.ctx;
    if (!ctx || !this.enabled) {
      this.stopMusic();
      return;
    }
    if (this.playingMusic === id) return;
    this.stopMusic();
    this.playingMusic = id;
    if (!id) return;
    const file = this.files.get(`music-${id}`);
    if (file) {
      const src = ctx.createBufferSource();
      src.buffer = file;
      src.loop = true;
      // The bus level suits the quiet synth track; recorded music needs more.
      const gain = ctx.createGain();
      gain.gain.value = FILE_MUSIC_GAIN;
      src.connect(gain).connect(this.musicBus);
      src.start();
      this.fileMusic = src;
    } else {
      this.sequencer = new Sequencer(this, id);
    }
  }

  private stopMusic(): void {
    this.fileMusic?.stop();
    this.fileMusic = null;
    this.sequencer?.stop();
    this.sequencer = null;
    this.playingMusic = null;
  }

  private async loadFiles(): Promise<void> {
    const ctx = this.ctx!;
    const ids = [...SOUND_IDS, ...MUSIC_IDS.map((m) => `music-${m}`)];
    await Promise.all(
      ids.map(async (id) => {
        for (const ext of EXTENSIONS) {
          try {
            const res = await fetch(`${ASSET_ROOT}/audio/${id}.${ext}`);
            const type = res.headers.get('content-type') ?? '';
            if (!res.ok || type.includes('text/html')) continue;
            this.files.set(id, await ctx.decodeAudioData(await res.arrayBuffer()));
            log.info(`audio file ${id}.${ext} replaces the synthesised sound`);
            return;
          } catch {
            // Missing or undecodable: keep the synthesised sound.
          }
        }
      }),
    );
  }

  /* ------------------------------------------------------- synth building blocks */

  /** Gain node with an attack/decay envelope, connected to `dest`. */
  env(t: number, attack: number, peak: number, decay: number, dest: AudioNode): GainNode {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(dest);
    return g;
  }

  tone(type: OscillatorType, freq: number, t: number, dur: number, dest: AudioNode): OscillatorNode {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  noiseBurst(t: number, dur: number, dest: AudioNode, offset = 0): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.connect(dest);
    src.start(t, offset % 0.9);
    src.stop(t + dur + 0.05);
    return src;
  }

  filter(type: BiquadFilterType, freq: number, q: number, dest: AudioNode): BiquadFilterNode {
    const f = this.ctx!.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(dest);
    return f;
  }

  get musicOut(): AudioNode {
    return this.musicBus;
  }

  get now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  /* --------------------------------------------------------------- sound design */

  /** Rubber band creak: rising pitch with pull strength. */
  private stretch(t: number, k: number): void {
    const out = this.env(t, 0.01, 0.16, 0.18, this.sfxBus);
    const lp = this.filter('lowpass', 1400, 2, out);
    const o = this.tone('triangle', 160 + k * 260, t, 0.2, lp);
    o.frequency.exponentialRampToValueAtTime(220 + k * 380, t + 0.18);
    const creak = this.env(t, 0.005, 0.08, 0.12, this.sfxBus);
    this.noiseBurst(t, 0.14, this.filter('bandpass', 900 + k * 900, 9, creak), this.rand());
  }

  /** Slingshot release: elastic twang plus a whoosh. */
  private launch(t: number, k: number): void {
    const out = this.env(t, 0.004, 0.45, 0.32, this.sfxBus);
    const o = this.tone('sine', 380 + k * 120, t, 0.35, out);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.3);
    const twang = this.env(t, 0.003, 0.12, 0.25, this.sfxBus);
    this.tone('sawtooth', 190, t, 0.3, this.filter('lowpass', 900, 6, twang));
    const whoosh = this.env(t + 0.03, 0.08, 0.22, 0.35, this.sfxBus);
    const bp = this.filter('bandpass', 500, 1.5, whoosh);
    bp.frequency.exponentialRampToValueAtTime(2600, t + 0.4);
    this.noiseBurst(t + 0.03, 0.45, bp, this.rand());
  }

  /** Oink: nasal sawtooth with a pitch hump and a snorting 30 Hz flutter. */
  private grunt(t: number): void {
    const base = 150 + this.rand() * 70;
    const dur = 0.22 + this.rand() * 0.12;
    const out = this.env(t, 0.02, 0.4, dur, this.sfxBus);
    const flutter = this.ctx!.createGain();
    flutter.gain.value = 0.6;
    const lfo = this.tone('square', 28 + this.rand() * 10, t, dur + 0.05, this.ctx!.createGain());
    const depth = this.ctx!.createGain();
    depth.gain.value = 0.4;
    lfo.disconnect();
    lfo.connect(depth).connect(flutter.gain);
    flutter.connect(out);
    const formant = this.filter('bandpass', 1000, 3.5, flutter);
    const nasal = this.filter('peaking', 2400, 4, formant);
    nasal.gain.value = 8;
    const o = this.tone('sawtooth', base, t, dur + 0.05, this.filter('lowpass', 2600, 1, nasal));
    o.frequency.linearRampToValueAtTime(base * 1.45, t + dur * 0.35);
    o.frequency.exponentialRampToValueAtTime(base * 0.75, t + dur);
    const snort = this.env(t, 0.01, 0.12, 0.12, this.sfxBus);
    this.noiseBurst(t, 0.14, this.filter('bandpass', 700, 2, snort), this.rand());
  }

  private hit(t: number, k: number): void {
    const out = this.env(t, 0.003, 0.2 + k * 0.3, 0.16, this.sfxBus);
    const o = this.tone('sine', 150, t, 0.2, out);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.15);
    const knock = this.env(t, 0.002, 0.15, 0.06, this.sfxBus);
    this.noiseBurst(t, 0.08, this.filter('lowpass', 500, 1, knock), this.rand());
  }

  private breakSound(t: number, material = 'wood'): void {
    if (material === 'glass') {
      const out = this.env(t, 0.002, 0.25, 0.25, this.sfxBus);
      this.noiseBurst(t, 0.3, this.filter('highpass', 3500, 1, out), this.rand());
      for (let i = 0; i < 4; i++) {
        const ti = t + i * 0.035 + this.rand() * 0.02;
        const ping = this.env(ti, 0.002, 0.07, 0.3, this.sfxBus);
        this.tone('sine', 2200 + this.rand() * 2600, ti, 0.35, ping);
      }
      return;
    }
    const metal = material === 'metal';
    const stone = material === 'stone';
    const out = this.env(t, 0.003, 0.35, stone ? 0.35 : 0.22, this.sfxBus);
    this.noiseBurst(t, 0.4, this.filter('bandpass', stone ? 380 : metal ? 1800 : 850, 1.2, out), this.rand());
    if (metal) {
      const clang = this.env(t, 0.002, 0.12, 0.6, this.sfxBus);
      this.tone('square', 523, t, 0.6, this.filter('bandpass', 1600, 12, clang));
    } else {
      const crack = this.env(t, 0.002, 0.25, 0.1, this.sfxBus);
      const o = this.tone('triangle', stone ? 110 : 240, t, 0.12, crack);
      o.frequency.exponentialRampToValueAtTime(60, t + 0.1);
    }
  }

  private boom(t: number): void {
    const out = this.env(t, 0.005, 0.9, 1.0, this.sfxBus);
    const lp = this.filter('lowpass', 900, 0.7, out);
    lp.frequency.exponentialRampToValueAtTime(90, t + 0.9);
    this.noiseBurst(t, 1.1, lp, this.rand());
    const sub = this.env(t, 0.005, 0.7, 0.6, this.sfxBus);
    const o = this.tone('sine', 90, t, 0.7, sub);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.6);
  }

  /**
   * Choir chord singing a vowel: detuned sawtooth voices through vowel formant filters, with
   * vibrato. Used for "ah" stings and the alleluia.
   */
  choir(t: number, notes: number[], vowel: Vowel, dur: number, peak: number, dest?: AudioNode): void {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.12, dur * 0.3));
    out.gain.setValueAtTime(peak, t + dur * 0.7);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    out.connect(dest ?? this.sfxBus);
    const formants = FORMANTS[vowel].map(([f, gain]) => {
      const bp = this.filter('bandpass', f, 9, out);
      const g = ctx.createGain();
      g.gain.value = gain;
      g.connect(bp);
      return g;
    });
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.2;
    const vibDepth = ctx.createGain();
    vibDepth.gain.value = 6;
    vib.connect(vibDepth);
    vib.start(t);
    vib.stop(t + dur + 0.1);
    for (const n of notes) {
      for (const detune of [-9, 0, 8]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = midi(n);
        o.detune.value = detune;
        vibDepth.connect(o.detune);
        for (const f of formants) o.connect(f);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
    }
  }

  /** "Al-le-lu-ia": four sung chords, the last one held. */
  private alleluia(t: number): void {
    const syllables: [number[], Vowel, number][] = [
      [[60, 64, 67, 72], 'a', 0.32],
      [[60, 65, 69, 72], 'e', 0.32],
      [[59, 62, 67, 74], 'u', 0.42],
      [[60, 64, 67, 76], 'a', 1.8],
    ];
    let at = t;
    for (const [notes, vowel, dur] of syllables) {
      this.choir(at, notes, vowel, dur + 0.08, 0.16);
      at += dur;
    }
  }

  /** Brass voice: sawtooth through a lowpass that opens on the attack. */
  brass(t: number, note: number, dur: number, peak: number, dest?: AudioNode): void {
    const out = this.env(t, 0.03, peak, dur, dest ?? this.sfxBus);
    const lp = this.filter('lowpass', 500, 2, out);
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.exponentialRampToValueAtTime(3200, t + 0.06);
    lp.frequency.exponentialRampToValueAtTime(1400, t + dur);
    this.tone('sawtooth', midi(note), t, dur, lp);
    this.tone('sawtooth', midi(note) * 1.004, t, dur, lp);
  }

  /** Angelic trumpets, then the alleluia. */
  private win(t: number): void {
    const fanfare: [number, number, number][] = [
      [67, 0, 0.14],
      [72, 0.16, 0.14],
      [76, 0.32, 0.14],
      [79, 0.48, 0.7],
      [76, 1.2, 0.14],
      [79, 1.36, 0.9],
    ];
    for (const [note, at, dur] of fanfare) {
      this.brass(t + at, note, dur, 0.22);
      this.brass(t + at, note - 12, dur, 0.12);
    }
    const choirAt = t + 2.2;
    if (!this.playFile('alleluia', choirAt)) this.alleluia(choirAt);
  }

  /** Sad trombone over a low organ chord. */
  private lose(t: number): void {
    const notes = [58, 57, 56];
    notes.forEach((n, i) => this.brass(t + i * 0.45, n - 12, 0.4, 0.25));
    const last = t + notes.length * 0.45;
    const out = this.env(last, 0.05, 0.25, 1.4, this.sfxBus);
    const lp = this.filter('lowpass', 900, 3, out);
    const o = this.tone('sawtooth', midi(43), last, 1.5, lp);
    const wobble = this.ctx!.createOscillator();
    wobble.frequency.value = 6;
    const depth = this.ctx!.createGain();
    depth.gain.value = 30;
    wobble.connect(depth).connect(o.detune);
    wobble.start(last);
    wobble.stop(last + 1.5);
    this.organ(t, [45, 52, 57, 60], 2.6, 0.06, this.sfxBus);
  }

  /** Organ chord: sine partials, slow attack. */
  organ(t: number, notes: number[], dur: number, peak: number, dest: AudioNode): void {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(peak, t + 0.08);
    out.gain.setValueAtTime(peak, t + dur * 0.8);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    out.connect(dest);
    for (const n of notes) {
      for (const [mult, g] of [
        [1, 1],
        [2, 0.45],
        [3, 0.2],
        [4, 0.12],
      ] as const) {
        const gain = ctx.createGain();
        gain.gain.value = g;
        gain.connect(out);
        this.tone('sine', midi(n) * mult, t, dur, gain);
      }
    }
  }

  /** Plucked string (lute-ish). */
  pluck(t: number, note: number, peak: number, dest: AudioNode): void {
    const out = this.env(t, 0.004, peak, 0.5, dest);
    const lp = this.filter('lowpass', 2600, 1, out);
    lp.frequency.exponentialRampToValueAtTime(700, t + 0.4);
    this.tone('triangle', midi(note), t, 0.55, lp);
    this.tone('sawtooth', midi(note), t, 0.12, this.env(t, 0.002, peak * 0.25, 0.1, dest));
  }

  tambourine(t: number, peak: number, dest: AudioNode): void {
    const out = this.env(t, 0.002, peak, 0.09, dest);
    this.noiseBurst(t, 0.12, this.filter('highpass', 6500, 1, out), this.rand());
  }

  drum(t: number, peak: number, dest: AudioNode): void {
    const out = this.env(t, 0.003, peak, 0.25, dest);
    const o = this.tone('sine', 110, t, 0.3, out);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.2);
  }
}

type Vowel = 'a' | 'e' | 'u';
/** Rough choir formants (frequency, relative gain). */
const FORMANTS: Record<Vowel, [number, number][]> = {
  a: [
    [800, 1],
    [1150, 0.6],
    [2900, 0.25],
  ],
  e: [
    [400, 1],
    [1700, 0.5],
    [2600, 0.25],
  ],
  u: [
    [350, 1],
    [600, 0.45],
    [2400, 0.1],
  ],
};

/**
 * Background music: a little sacred-dance loop in D dorian (organ, lute, frame drum and
 * tambourine), scheduled ahead with a look-ahead timer.
 */
class Sequencer {
  private step = 0;
  private nextTime: number;
  private readonly timer: ReturnType<typeof setInterval>;
  private readonly stepDur: number;
  private readonly song: Song;

  constructor(
    private readonly a: AudioDirector,
    id: MusicId,
  ) {
    this.song = SONGS[id];
    this.stepDur = 60 / this.song.bpm / 2; // eighth notes
    this.nextTime = a.now + 0.1;
    this.timer = setInterval(() => this.schedule(), 50);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  private schedule(): void {
    while (this.nextTime < this.a.now + 0.25) {
      this.playStep(this.step, this.nextTime);
      this.step++;
      this.nextTime += this.stepDur;
    }
  }

  private playStep(step: number, t: number): void {
    const s = this.song;
    const out = this.a.musicOut;
    const barLen = 8;
    const bar = Math.floor(step / barLen) % s.chords.length;
    const pos = step % barLen;
    const chord = s.chords[bar]!;
    if (pos === 0)
      this.a.organ(
        t,
        chord.map((n) => n + 50),
        this.stepDur * barLen,
        0.05,
        out,
      );
    if (pos === 0 || pos === 4) this.a.pluck(t, chord[0]! + 38, 0.22, out);
    if (pos === 0 || (s.busy && pos === 5)) this.a.drum(t, 0.35, out);
    if (pos % 2 === 1) this.a.tambourine(t, s.busy ? 0.08 : 0.05, out);
    const phrase = s.melody[Math.floor(step / (barLen * s.chords.length)) % s.melody.length]!;
    const note = phrase[bar]?.[pos];
    if (note !== undefined && note !== null) this.a.pluck(t, note + 62, 0.2, out);
  }
}

interface Song {
  bpm: number;
  busy: boolean;
  /** One chord per bar, semitones above D. */
  chords: number[][];
  /** Phrases: per bar, 8 eighth notes (semitones above D4, null = rest). */
  melody: (number | null)[][][];
}

const _ = null;
const SONGS: Record<MusicId, Song> = {
  menu: {
    bpm: 104,
    busy: true,
    chords: [
      [0, 3, 7],
      [-2, 2, 5],
      [0, 3, 7],
      [7, 10, 14],
    ],
    melody: [
      [
        [0, _, 3, 5, 7, _, 5, 3],
        [2, _, 5, 3, 2, _, 0, _],
        [0, 3, 5, 7, 10, 9, 7, 5],
        [7, _, 5, _, 4, _, _, _],
      ],
      [
        [12, _, 10, 9, 7, _, 9, 10],
        [9, _, 7, 5, 2, _, _, _],
        [3, 5, 7, 5, 3, 2, 0, 3],
        [2, _, -3, _, 0, _, _, _],
      ],
    ],
  },
  game: {
    bpm: 92,
    busy: false,
    chords: [
      [0, 3, 7],
      [5, 9, 12],
      [-2, 2, 5],
      [0, 3, 7],
    ],
    melody: [
      [
        [0, _, _, 3, 2, _, 0, _],
        [5, _, 3, _, 2, _, _, _],
        [-2, _, 0, 2, 3, _, 2, _],
        [0, _, _, _, _, _, _, _],
      ],
      [
        [7, _, 5, _, 3, _, 5, _],
        [9, _, 7, _, 5, _, _, _],
        [2, _, 3, 5, 3, 2, 0, _],
        [0, _, _, _, -5, _, _, _],
      ],
    ],
  },
};

let director = new AudioDirector(null);

/** Called once at startup with the persisted settings; unlocks on the first gesture. */
export function initAudio(store: SettingsStore): void {
  director = new AudioDirector(store);
  if (typeof window === 'undefined') return;
  const unlock = (): void => director.unlock();
  // iOS Safari only unlocks audio inside touchend/click, others accept pointerdown.
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock);
  document.addEventListener('visibilitychange', () => director.setHidden(document.hidden));
}

export function audio(): AudioDirector {
  return director;
}
